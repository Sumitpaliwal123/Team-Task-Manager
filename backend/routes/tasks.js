const router = require('express').Router();
const { Op } = require('sequelize');
const { body, validationResult } = require('express-validator');
const { Task, User, Project } = require('../models');
const { auth } = require('../middleware/auth');
const { getAccessibleProjectIds, getProjectAccess, isUserInProject } = require('../utils/access');

const TASK_STATUSES = ['todo', 'in-progress', 'review', 'done'];
const TASK_PRIORITIES = ['low', 'medium', 'high', 'critical'];

const buildTaskScope = async (user) => {
  if (user.role === 'admin') {
    return {};
  }

  const accessibleProjectIds = await getAccessibleProjectIds(user);
  return {
    [Op.or]: [
      { creatorId: user.id },
      { assigneeId: user.id },
      { projectId: { [Op.in]: accessibleProjectIds } }
    ]
  };
};

// GET /api/tasks - all tasks for current user
router.get('/', auth, async (req, res) => {
  try {
    const where = await buildTaskScope(req.user);
    const { status, priority, projectId } = req.query;
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (projectId) {
      const access = await getProjectAccess(projectId, req.user);
      if (!access.project) return res.status(404).json({ message: 'Project not found' });
      if (!access.canAccess) return res.status(403).json({ message: 'Not authorized to view tasks for this project' });
      where.projectId = projectId;
    }

    const tasks = await Task.findAll({
      where,
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'creator', attributes: ['id', 'name'] },
        { model: Project, as: 'project', attributes: ['id', 'name', 'color'] }
      ],
      order: [['dueDate', 'ASC NULLS LAST'], ['createdAt', 'DESC']]
    });
    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/tasks/dashboard
router.get('/dashboard', auth, async (req, res) => {
  try {
    const now = new Date();
    const baseWhere = await buildTaskScope(req.user);

    const [total, todo, inProgress, done, overdue] = await Promise.all([
      Task.count({ where: baseWhere }),
      Task.count({ where: { ...baseWhere, status: 'todo' } }),
      Task.count({ where: { ...baseWhere, status: 'in-progress' } }),
      Task.count({ where: { ...baseWhere, status: 'done' } }),
      Task.count({ where: { ...baseWhere, dueDate: { [Op.lt]: now }, status: { [Op.ne]: 'done' } } })
    ]);

    const recentTasks = await Task.findAll({
      where: baseWhere,
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name'] },
        { model: Project, as: 'project', attributes: ['id', 'name', 'color'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: 8
    });

    const overdueTasks = await Task.findAll({
      where: { ...baseWhere, dueDate: { [Op.lt]: now }, status: { [Op.ne]: 'done' } },
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name'] },
        { model: Project, as: 'project', attributes: ['id', 'name', 'color'] }
      ],
      order: [['dueDate', 'ASC']],
      limit: 5
    });

    res.json({ stats: { total, todo, inProgress, done, overdue }, recentTasks, overdueTasks });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/tasks
router.post('/', auth, [
  body('title').trim().isLength({ min: 2 }).withMessage('Task title must be at least 2 characters'),
  body('projectId').notEmpty().withMessage('Project is required'),
  body('status').optional().isIn(TASK_STATUSES).withMessage('Invalid task status'),
  body('priority').optional().isIn(TASK_PRIORITIES).withMessage('Invalid task priority'),
  body('dueDate').optional({ values: 'falsy' }).isISO8601().withMessage('Due date must be a valid date')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const { title, description, status, priority, dueDate, projectId, assigneeId, tags } = req.body;
    const access = await getProjectAccess(projectId, req.user);
    if (!access.project) return res.status(404).json({ message: 'Project not found' });
    if (!access.canAccess) return res.status(403).json({ message: 'Not authorized to create tasks in this project' });
    if (assigneeId && !(await isUserInProject(projectId, assigneeId))) {
      return res.status(400).json({ message: 'Assignee must be a member of the project' });
    }

    const task = await Task.create({ title, description, status, priority, dueDate, projectId, assigneeId, tags, creatorId: req.user.id });
    const full = await Task.findByPk(task.id, {
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'creator', attributes: ['id', 'name'] },
        { model: Project, as: 'project', attributes: ['id', 'name', 'color'] }
      ]
    });
    res.status(201).json({ task: full });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/tasks/:id
router.put('/:id', auth, [
  body('title').optional().trim().isLength({ min: 2 }).withMessage('Task title must be at least 2 characters'),
  body('status').optional().isIn(TASK_STATUSES).withMessage('Invalid task status'),
  body('priority').optional().isIn(TASK_PRIORITIES).withMessage('Invalid task priority'),
  body('dueDate').optional({ values: 'falsy' }).isISO8601().withMessage('Due date must be a valid date')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const access = await getProjectAccess(task.projectId, req.user);
    if (!access.canAccess) return res.status(403).json({ message: 'Not authorized' });

    const isCreator = task.creatorId === req.user.id;
    const isAssignee = task.assigneeId === req.user.id;
    const canFullyEdit = req.user.role === 'admin' || isCreator || access.canManage;

    if (!canFullyEdit && !isAssignee) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (!canFullyEdit) {
      const allowedKeys = ['status'];
      const requestedKeys = Object.keys(req.body);
      const hasDisallowedField = requestedKeys.some((key) => !allowedKeys.includes(key));
      if (hasDisallowedField) {
        return res.status(403).json({ message: 'Assignees can only update task status' });
      }
    }

    if (req.body.assigneeId && !(await isUserInProject(task.projectId, req.body.assigneeId))) {
      return res.status(400).json({ message: 'Assignee must be a member of the project' });
    }

    await task.update(req.body);
    const full = await Task.findByPk(task.id, {
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'creator', attributes: ['id', 'name'] },
        { model: Project, as: 'project', attributes: ['id', 'name', 'color'] }
      ]
    });
    res.json({ task: full });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const access = await getProjectAccess(task.projectId, req.user);
    const canDelete = access.canManage || task.creatorId === req.user.id;
    if (!canDelete) return res.status(403).json({ message: 'Not authorized' });

    await task.destroy();
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
