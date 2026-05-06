const { DataTypes } = require('sequelize');

module.exports = (sequelize) => sequelize.define('Project', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT, defaultValue: '' },
  status: { type: DataTypes.ENUM('active', 'completed', 'on-hold'), defaultValue: 'active' },
  color: { type: DataTypes.STRING, defaultValue: '#6366f1' },
  dueDate: { type: DataTypes.DATE, defaultValue: null },
  ownerId: { type: DataTypes.UUID, allowNull: false }
}, {
  timestamps: true
});
