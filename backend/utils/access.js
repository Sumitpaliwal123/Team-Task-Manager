const { Project, ProjectMember } = require('../models');

const getProjectAccess = async (projectId, user) => {
  const project = await Project.findByPk(projectId);
  if (!project) {
    return { project: null, membership: null, canAccess: false, canManage: false };
  }

  if (user.role === 'admin') {
    return { project, membership: null, canAccess: true, canManage: true };
  }

  if (project.ownerId === user.id) {
    return { project, membership: null, canAccess: true, canManage: true };
  }

  const membership = await ProjectMember.findOne({
    where: { projectId: project.id, userId: user.id }
  });

  return {
    project,
    membership,
    canAccess: Boolean(membership),
    canManage: membership?.role === 'admin'
  };
};

const getAccessibleProjectIds = async (user) => {
  if (user.role === 'admin') {
    return null;
  }

  const memberships = await ProjectMember.findAll({
    where: { userId: user.id },
    attributes: ['projectId']
  });

  return [...new Set(memberships.map((membership) => membership.projectId))];
};

const isUserInProject = async (projectId, userId) => {
  const project = await Project.findByPk(projectId, { attributes: ['id', 'ownerId'] });
  if (!project) {
    return false;
  }

  if (project.ownerId === userId) {
    return true;
  }

  const membership = await ProjectMember.findOne({
    where: { projectId, userId },
    attributes: ['projectId']
  });

  return Boolean(membership);
};

module.exports = {
  getProjectAccess,
  getAccessibleProjectIds,
  isUserInProject
};
