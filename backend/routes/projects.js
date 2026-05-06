const router = require('express').Router();
const { Op } = require('sequelize');
const { body, validationResult } = require('express-validator');
const { Project, User, Task, ProjectMember } = require('../models');
const { auth } = require('../middleware/auth');
const { getAccessibleProjectIds, getProjectAccess } = require('../utils/access');

// GET /api/projects - list projects for user
router.get('/', auth, async (req, res) => {
  try {
    const where = {};
    if (req.user.role !== 'admin') {
      const accessibleProjectIds = await getAccessibleProjectIds(req.user);
      where[Op.or] = [
        { ownerId: req.user.id },
        { id: { [Op.in]: accessibleProjectIds } }
      ];
    }

    const projects = await Project.findAll({
      where,
      include: [
        { model: User, as: 'owner', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'members', attributes: ['id', 'name', 'email'], through: { attributes: ['role'] } },
        { model: Task, as: 'tasks', attributes: ['id', 'status'] }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.json({ projects });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/projects
router.post('/', auth, [
  body('name').trim().isLength({ min: 2 }).withMessage('Project name must be at least 2 characters'),
  body('description').optional().trim()
    .isLength({ max: 1000 }).withMessage('Description is too long'),
  body('dueDate').optional({ values: 'falsy' }).isISO8601().withMessage('Due date must be a valid date'),
  body('status').optional().isIn(['active', 'completed', 'on-hold']).withMessage('Invalid project status')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const { name, description, color, dueDate } = req.body;
    const project = await Project.create({ name, description, color, dueDate, ownerId: req.user.id });
    await ProjectMember.create({ projectId: project.id, userId: req.user.id, role: 'admin' });
    const full = await Project.findByPk(project.id, {
      include: [
        { model: User, as: 'owner', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'members', attributes: ['id', 'name', 'email'], through: { attributes: ['role'] } }
      ]
    });
    res.status(201).json({ project: full });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/projects/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const access = await getProjectAccess(req.params.id, req.user);
    if (!access.project) return res.status(404).json({ message: 'Project not found' });
    if (!access.canAccess) return res.status(403).json({ message: 'Not authorized to view this project' });

    const project = await Project.findByPk(req.params.id, {
      include: [
        { model: User, as: 'owner', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'members', attributes: ['id', 'name', 'email'], through: { attributes: ['role'] } },
        { model: Task, as: 'tasks', include: [
          { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
          { model: User, as: 'creator', attributes: ['id', 'name'] }
        ]}
      ]
    });
    res.json({ project });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/projects/:id
router.put('/:id', auth, [
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Project name must be at least 2 characters'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description is too long'),
  body('status').optional().isIn(['active', 'completed', 'on-hold']).withMessage('Invalid project status'),
  body('dueDate').optional({ values: 'falsy' }).isISO8601().withMessage('Due date must be a valid date')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const access = await getProjectAccess(req.params.id, req.user);
    if (!access.project) return res.status(404).json({ message: 'Project not found' });
    if (!access.canManage) return res.status(403).json({ message: 'Not authorized' });

    const project = access.project;
    await project.update(req.body);
    res.json({ project });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/projects/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    const access = await getProjectAccess(req.params.id, req.user);
    if (!access.project) return res.status(404).json({ message: 'Project not found' });
    if (!access.canManage) return res.status(403).json({ message: 'Not authorized' });

    const project = access.project;
    await Task.destroy({ where: { projectId: project.id } });
    await ProjectMember.destroy({ where: { projectId: project.id } });
    await project.destroy();
    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/projects/:id/members
router.post('/:id/members', auth, [
  body('userId').notEmpty().withMessage('User is required'),
  body('role').optional().isIn(['admin', 'member']).withMessage('Invalid member role')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const access = await getProjectAccess(req.params.id, req.user);
    if (!access.project) return res.status(404).json({ message: 'Project not found' });
    if (!access.canManage) return res.status(403).json({ message: 'Not authorized' });

    const project = access.project;
    const { userId, role } = req.body;
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    const [member, created] = await ProjectMember.findOrCreate({
      where: { projectId: project.id, userId },
      defaults: { role: role || 'member' }
    });
    if (!created) await member.update({ role: role || 'member' });
    res.json({ message: 'Member added', member });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/projects/:id/members/:userId
router.delete('/:id/members/:userId', auth, async (req, res) => {
  try {
    const access = await getProjectAccess(req.params.id, req.user);
    if (!access.project) return res.status(404).json({ message: 'Project not found' });
    if (!access.canManage) return res.status(403).json({ message: 'Not authorized' });

    const project = access.project;
    if (project.ownerId === req.params.userId) {
      return res.status(400).json({ message: 'Project owner cannot be removed' });
    }

    await ProjectMember.destroy({ where: { projectId: project.id, userId: req.params.userId } });
    res.json({ message: 'Member removed' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
