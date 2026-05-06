import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { format, isPast } from 'date-fns';
import './Dashboard.css';

const StatCard = ({ label, value, color, accent, note }) => (
  <div className="stat-card" style={{ '--stat-color': color, '--stat-accent': accent }}>
    <div className="stat-label">{label}</div>
    <div className="stat-value">{value}</div>
    <div className="stat-note">{note}</div>
  </div>
);

const statusColors = { todo: 'badge-todo', 'in-progress': 'badge-in-progress', review: 'badge-review', done: 'badge-done' };
const priorityColors = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high', critical: 'badge-critical' };

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/tasks/dashboard').then((response) => setData(response.data)).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" style={{ width: 32, height: 32 }} /></div>;
  }

  const { stats, recentTasks, overdueTasks } = data || {};

  return (
    <div className="dashboard fade-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="text-muted text-sm">Welcome back, {user?.name}. Here is the latest view of your workspace.</p>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard label="Total Tasks" value={stats?.total || 0} color="var(--surface-strong)" accent="var(--accent)" note="Everything currently in motion" />
        <StatCard label="In Progress" value={stats?.inProgress || 0} color="var(--surface-strong)" accent="var(--yellow)" note="Active work underway" />
        <StatCard label="Completed" value={stats?.done || 0} color="var(--surface-strong)" accent="var(--green)" note="Tasks already delivered" />
        <StatCard label="Overdue" value={stats?.overdue || 0} color="var(--surface-strong)" accent="var(--red)" note="Items needing attention now" />
      </div>

      <div className="dash-grid">
        <div>
          <div className="section-header">
            <h2 className="section-title">Recent tasks</h2>
            <Link to="/tasks" className="btn btn-ghost btn-sm">View all</Link>
          </div>
          {recentTasks?.length === 0 ? (
            <div className="card empty-state"><div className="icon">T</div><p>No tasks yet</p></div>
          ) : (
            <div className="task-list">
              {recentTasks?.map((task) => (
                <Link to={`/projects/${task.project?.id}`} key={task.id} className="task-item">
                  <div className="task-item-left">
                    <div className="task-dot" style={{ background: task.project?.color || 'var(--accent)' }} />
                    <div>
                      <div className="task-title">{task.title}</div>
                      <div className="task-meta">
                        <span style={{ color: task.project?.color }}>{task.project?.name}</span>
                        {task.dueDate && (
                          <span className={isPast(new Date(task.dueDate)) && task.status !== 'done' ? 'overdue-text' : 'text-muted'}>
                            {format(new Date(task.dueDate), 'MMM d')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="task-item-right">
                    <span className={`badge ${statusColors[task.status]}`}>{task.status}</span>
                    {task.assignee && <div className="avatar avatar-sm">{task.assignee.name.slice(0, 2).toUpperCase()}</div>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="section-header">
            <h2 className="section-title">Overdue items</h2>
          </div>
          {overdueTasks?.length === 0 ? (
            <div className="card dashboard-success">
              <div className="dashboard-success-mark">OK</div>
              <p>All caught up.</p>
            </div>
          ) : (
            <div className="task-list">
              {overdueTasks?.map((task) => (
                <Link to={`/projects/${task.project?.id}`} key={task.id} className="task-item overdue">
                  <div className="task-item-left">
                    <div className="task-dot" style={{ background: 'var(--red)' }} />
                    <div>
                      <div className="task-title">{task.title}</div>
                      <div className="task-meta">
                        <span style={{ color: task.project?.color }}>{task.project?.name}</span>
                        <span className="overdue-text">{format(new Date(task.dueDate), 'MMM d, yyyy')}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`badge ${priorityColors[task.priority]}`}>{task.priority}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
