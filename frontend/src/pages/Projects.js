import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { format } from 'date-fns';
import './Projects.css';

const COLORS = ['#bf6c3d', '#6f8f73', '#3f6f8f', '#c49842', '#b35746', '#b86d38', '#8f6ea5', '#4f7a59'];

const toProjectForm = (project) => ({
  name: project?.name || '',
  description: project?.description || '',
  color: project?.color || '#bf6c3d',
  dueDate: project?.dueDate ? String(project.dueDate).slice(0, 10) : ''
});

const normalizeProjectPayload = (form) => ({
  name: form.name.trim(),
  description: form.description?.trim() || '',
  color: form.color,
  dueDate: form.dueDate || null
});

const normalizeProjectResponse = (project) => ({
  ...project,
  tasks: project.tasks || [],
  members: project.members || []
});

function ProjectModal({ onClose, onSave, initial }) {
  const [form, setForm] = useState(() => toProjectForm(initial));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await onSave(normalizeProjectPayload(form));
      onClose();
    } catch (err) {
      const validationMessage = err.response?.data?.errors?.[0]?.msg;
      setError(validationMessage || err.response?.data?.message || 'Unable to save project');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal project-modal-shell">
        <div className="modal-header">
          <h2 style={{ fontFamily: 'var(--font-head)', fontSize: 22 }}>{initial ? 'Edit project' : 'New project'}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {error && <div className="project-form-error">{error}</div>}
            <div className="form-group">
              <label className="form-label">Project Name</label>
              <input
                className="form-input"
                placeholder="Launch website refresh"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                className="form-input"
                placeholder="What is the team delivering here?"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Color</label>
              <div className="color-picker">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`color-dot ${form.color === color ? 'selected' : ''}`}
                    style={{ background: color }}
                    onClick={() => setForm({ ...form, color })}
                  />
                ))}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Due Date</label>
              <input
                className="form-input"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <div className="spinner" /> : (initial ? 'Save Changes' : 'Create Project')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editProject, setEditProject] = useState(null);
  const { isAdmin, user } = useAuth();

  const load = () => api.get('/projects').then((response) => setProjects(response.data.projects)).finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const handleCreate = (form) => api.post('/projects', form).then((response) => {
    const createdProject = normalizeProjectResponse(response.data.project);
    setProjects((currentProjects) => [createdProject, ...currentProjects]);
    return load();
  });
  const handleEdit = (form) => api.put(`/projects/${editProject.id}`, form).then(() => {
    load();
    setEditProject(null);
  });

  const handleDelete = async (id) => {
    if (!window.confirm('Delete project and all tasks?')) return;
    await api.delete(`/projects/${id}`);
    load();
  };

  const getProgress = (tasks) => {
    if (!tasks?.length) return 0;
    return Math.round((tasks.filter((task) => task.status === 'done').length / tasks.length) * 100);
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" style={{ width: 32, height: 32 }} /></div>;
  }

  return (
    <div className="fade-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="text-muted text-sm">{projects.length} project{projects.length !== 1 ? 's' : ''}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ New Project</button>
      </div>

      {projects.length === 0 ? (
        <div className="empty-state card">
          <div className="icon">P</div>
          <p>No projects yet. Create your first one.</p>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ New Project</button>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => {
            const progress = getProgress(project.tasks);
            const canEdit = isAdmin || project.ownerId === user?.id;

            return (
              <div key={project.id} className="project-card">
                <div className="project-bar" style={{ background: project.color }} />
                <div className="project-card-body">
                  <div className="project-card-header">
                    <Link to={`/projects/${project.id}`} className="project-name">{project.name}</Link>
                    <span className={`badge badge-${project.status}`}>{project.status}</span>
                  </div>
                  {project.description && <p className="project-desc">{project.description}</p>}

                  <div className="project-progress">
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: `${progress}%`, background: project.color }} />
                    </div>
                    <span className="progress-label">{progress}%</span>
                  </div>

                  <div className="project-meta">
                    <div className="project-tasks-count">
                      <span style={{ color: project.color }}>Active</span> {project.tasks?.length || 0} tasks
                    </div>
                    {project.dueDate && <span className="text-muted text-sm">Due {format(new Date(project.dueDate), 'MMM d, yyyy')}</span>}
                  </div>

                  <div className="project-footer">
                    <div className="member-avatars">
                      {project.members?.slice(0, 4).map((member) => (
                        <div
                          key={member.id}
                          className="avatar avatar-sm"
                          title={member.name}
                          style={{ background: `hsl(${member.name.charCodeAt(0) * 5}, 60%, 40%)` }}
                        >
                          {member.name.slice(0, 2).toUpperCase()}
                        </div>
                      ))}
                      {project.members?.length > 4 && <div className="avatar avatar-sm" style={{ background: 'var(--surface-soft)', color: 'var(--text)' }}>+{project.members.length - 4}</div>}
                    </div>
                    {canEdit && (
                      <div className="project-actions">
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditProject(project)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(project.id)}>Delete</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && <ProjectModal onClose={() => setShowModal(false)} onSave={handleCreate} />}
      {editProject && <ProjectModal onClose={() => setEditProject(null)} onSave={handleEdit} initial={editProject} />}
    </div>
  );
}
