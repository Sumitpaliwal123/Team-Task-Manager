import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { format, isPast } from 'date-fns';
import './ProjectDetail.css';

const STATUSES = ['todo', 'in-progress', 'review', 'done'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];

function TaskModal({ onClose, onSave, initial, members }) {
  const [form, setForm] = useState(initial || { title: '', description: '', status: 'todo', priority: 'medium', dueDate: '', assigneeId: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await onSave(form);
      onClose();
    } catch (err) {
      alert(err.response?.data?.message || 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 style={{ fontFamily: 'var(--font-head)', fontSize: 22 }}>{initial ? 'Edit task' : 'New task'}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label">Title</label>
              <input className="form-input" placeholder="Prepare launch deck" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-input" placeholder="Add details, context, or acceptance notes." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Priority</label>
                <select className="form-input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                  {PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Assign To</label>
                <select className="form-input" value={form.assigneeId || ''} onChange={(e) => setForm({ ...form, assigneeId: e.target.value || null })}>
                  <option value="">Unassigned</option>
                  {members?.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Due Date</label>
                <input className="form-input" type="date" value={form.dueDate || ''} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <div className="spinner" /> : (initial ? 'Save Changes' : 'Create Task')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AddMemberModal({ onClose, onAdd, existingIds }) {
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState('');

  useEffect(() => {
    api.get('/users').then((response) => setUsers(response.data.users.filter((user) => !existingIds.includes(user.id))));
  }, [existingIds]);

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 style={{ fontFamily: 'var(--font-head)', fontSize: 22 }}>Add member</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Select User</label>
            <select className="form-input" value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Choose user...</option>
              {users.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}
            </select>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!selected} onClick={() => { onAdd(selected); onClose(); }}>Add Member</button>
        </div>
      </div>
    </div>
  );
}

const priorityColors = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high', critical: 'badge-critical' };

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [taskModal, setTaskModal] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [memberModal, setMemberModal] = useState(false);
  const [activeStatus, setActiveStatus] = useState('all');

  const load = () => api.get(`/projects/${id}`).then((response) => setProject(response.data.project)).catch(() => navigate('/projects')).finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, [id]);

  const handleCreateTask = (form) => api.post('/tasks', { ...form, projectId: id }).then(load);
  const handleEditTask = (form) => api.put(`/tasks/${editTask.id}`, form).then(() => {
    load();
    setEditTask(null);
  });

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Delete task?')) return;
    await api.delete(`/tasks/${taskId}`);
    load();
  };

  const handleAddMember = (userId) => api.post(`/projects/${id}/members`, { userId }).then(load);

  const handleRemoveMember = async (userId) => {
    if (!window.confirm('Remove member?')) return;
    await api.delete(`/projects/${id}/members/${userId}`);
    load();
  };

  const handleStatusChange = (taskId, status) => api.put(`/tasks/${taskId}`, { status }).then(load);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" style={{ width: 32, height: 32 }} /></div>;
  if (!project) return null;

  const canManage = isAdmin || project.ownerId === user?.id;
  const tasks = project.tasks || [];
  const filtered = activeStatus === 'all' ? tasks : tasks.filter((task) => task.status === activeStatus);

  return (
    <div className="fade-up">
      <div className="project-detail-header">
        <div className="project-detail-title-row">
          <div className="project-color-dot" style={{ background: project.color }} />
          <h1 className="page-title">{project.name}</h1>
          <span className={`badge badge-${project.status}`}>{project.status}</span>
        </div>
        {project.description && <p className="text-muted project-detail-description">{project.description}</p>}
        <div className="project-detail-actions">
          <button className="btn btn-primary" onClick={() => setTaskModal(true)}>+ Add Task</button>
          {canManage && <button className="btn btn-ghost" onClick={() => setMemberModal(true)}>+ Add Member</button>}
        </div>
      </div>

      <div className="members-section">
        <div className="section-title section-title-sm">Team members</div>
        <div className="members-list">
          {project.members?.map((member) => (
            <div key={member.id} className="member-chip">
              <div className="avatar avatar-sm" style={{ background: `hsl(${member.name.charCodeAt(0) * 5}, 60%, 40%)` }}>
                {member.name.slice(0, 2).toUpperCase()}
              </div>
              <span>{member.name}</span>
              <span className={`badge badge-${member.ProjectMember?.role || 'member'}`} style={{ fontSize: 10 }}>{member.ProjectMember?.role || 'member'}</span>
              {canManage && member.id !== project.ownerId && (
                <button className="remove-member" onClick={() => handleRemoveMember(member.id)}>Remove</button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="status-filters">
        {['all', ...STATUSES].map((status) => (
          <button key={status} className={`filter-btn ${activeStatus === status ? 'active' : ''}`} onClick={() => setActiveStatus(status)}>
            {status} <span className="filter-count">{status === 'all' ? tasks.length : tasks.filter((task) => task.status === status).length}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state card"><div className="icon">T</div><p>No tasks found</p></div>
      ) : (
        <div className="task-board">
          {filtered.map((task) => {
            const isOverdue = task.dueDate && isPast(new Date(task.dueDate)) && task.status !== 'done';
            const canEdit = isAdmin || task.creatorId === user?.id || task.assigneeId === user?.id;

            return (
              <div key={task.id} className={`task-card ${isOverdue ? 'task-overdue' : ''}`}>
                <div className="task-card-header">
                  <div className="task-card-title">{task.title}</div>
                  <div className="task-card-badges">
                    <span className={`badge ${priorityColors[task.priority]}`}>{task.priority}</span>
                  </div>
                </div>
                {task.description && <p className="task-card-desc">{task.description}</p>}
                <div className="task-card-footer">
                  <div className="flex-center gap-2">
                    <select className="status-select" value={task.status} onChange={(e) => handleStatusChange(task.id, e.target.value)} disabled={!canEdit}>
                      {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                    {task.dueDate && (
                      <span className={`text-sm ${isOverdue ? 'overdue-text' : 'text-muted'}`}>
                        {format(new Date(task.dueDate), 'MMM d')}
                      </span>
                    )}
                  </div>
                  <div className="flex-center gap-2">
                    {task.assignee && (
                      <div className="avatar avatar-sm" title={task.assignee.name} style={{ background: `hsl(${task.assignee.name.charCodeAt(0) * 5}, 60%, 40%)` }}>
                        {task.assignee.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    {canEdit && (
                      <>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditTask(task)}>Edit</button>
                        {(isAdmin || task.creatorId === user?.id) && <button className="btn btn-danger btn-sm" onClick={() => handleDeleteTask(task.id)}>Delete</button>}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {taskModal && <TaskModal onClose={() => setTaskModal(false)} onSave={handleCreateTask} members={project.members} />}
      {editTask && <TaskModal onClose={() => setEditTask(null)} onSave={handleEditTask} initial={editTask} members={project.members} />}
      {memberModal && <AddMemberModal onClose={() => setMemberModal(false)} onAdd={handleAddMember} existingIds={project.members?.map((member) => member.id) || []} />}
    </div>
  );
}
