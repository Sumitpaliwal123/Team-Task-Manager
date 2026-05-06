const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const { User } = require('../models');
const { auth, isAdmin } = require('../middleware/auth');

// GET /api/users - admin or for project member assignment
router.get('/', auth, async (req, res) => {
  try {
    const users = await User.findAll({ attributes: { exclude: ['password'] }, order: [['name', 'ASC']] });
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/users/:id/role - admin only
router.put('/:id/role', auth, isAdmin, [
  body('role').isIn(['admin', 'member']).withMessage('Invalid role')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.id === req.user.id && req.body.role !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin access' });
    }

    if (user.role === 'admin' && req.body.role !== 'admin') {
      const adminCount = await User.count({ where: { role: 'admin' } });
      if (adminCount <= 1) {
        return res.status(400).json({ message: 'At least one admin is required' });
      }
    }

    await user.update({ role: req.body.role });
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
