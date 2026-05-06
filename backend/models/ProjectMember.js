const { DataTypes } = require('sequelize');

module.exports = (sequelize) => sequelize.define('ProjectMember', {
  role: { type: DataTypes.ENUM('admin', 'member'), defaultValue: 'member' }
}, { timestamps: true });
