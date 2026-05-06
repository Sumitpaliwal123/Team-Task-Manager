import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { format, isPast } from 'date-fns';
import './Tasks.css';

const statusColors = { todo:'badge-todo','in-progress':'badge-in-progress',review:'badge-review',done:'badge-done' };
const priorityColors = { low:'badge-low',medium:'badge-medium',high:'badge-high',critical:'badge-critical' };

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', priority: '' });
  const { user } = useAuth();

  const load = () => {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.priority) params.set('priority', filters.priority);
    api.get(`/tasks?${params}`).then(r => setTasks(r.data.tasks)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filters]);

  const handleStatusChange = async (taskId, status) => {
    await api.put(`/tasks/${taskId}`, { status });
    load();
  };

  const grouped = {
    todo: tasks.filter(t => t.status === 'todo'),
    'in-progress': tasks.filter(t => t.status === 'in-progress'),
    review: tasks.filter(t => t.status === 'review'),
    done: tasks.filter(t => t.status === 'done'),
  };

  if (loading) return <div style={{display:'flex',justifyContent:'center',padding:60}}><div className="spinner" style={{width:32,height:32}}/></div>;

  return (
    <div className="fade-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Tasks</h1>
          <p className="text-muted text-sm">{tasks.length} tasks across all projects</p>
        </div>
        <div className="task-filters">
          <select className="form-input" style={{width:140}} value={filters.status} onChange={e => setFilters({...filters, status: e.target.value})}>
            <option value="">All statuses</option>
            <option value="todo">Todo</option>
            <option value="in-progress">In Progress</option>
            <option value="review">Review</option>
            <option value="done">Done</option>
          </select>
          <select className="form-input" style={{width:140}} value={filters.priority} onChange={e => setFilters({...filters, priority: e.target.value})}>
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
      </div>

      {filters.status ? (
        /* Flat list when filtered */
        <div className="tasks-table">
          <div className="table-header">
            <span>Task</span><span>Project</span><span>Priority</span><span>Status</span><span>Due</span><span>Assignee</span>
          </div>
          {tasks.length === 0 ? (
            <div className="empty-state" style={{padding:40}}><div className="icon">◎</div><p>No tasks match filters</p></div>
          ) : tasks.map(task => {
            const isOverdue = task.dueDate && isPast(new Date(task.dueDate)) && task.status !== 'done';
            return (
              <div key={task.id} className={`table-row ${isOverdue ? 'row-overdue' : ''}`}>
                <div className="row-title">{task.title}</div>
                <Link to={`/projects/${task.project?.id}`} className="row-project" style={{color: task.project?.color}}>
                  {task.project?.name}
                </Link>
                <span className={`badge ${priorityColors[task.priority]}`}>{task.priority}</span>
                <select className="status-select-sm" value={task.status}
                  onChange={e => handleStatusChange(task.id, e.target.value)}>
                  {['todo','in-progress','review','done'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <span className={`text-sm ${isOverdue ? 'overdue-text' : 'text-muted'}`}>
                  {task.dueDate ? format(new Date(task.dueDate), 'MMM d') : '—'}
                </span>
                <div>{task.assignee ? <div className="avatar avatar-sm" style={{background:`hsl(${task.assignee.name.charCodeAt(0)*5},60%,40%)`}}>{task.assignee.name.slice(0,2).toUpperCase()}</div> : <span className="text-muted text-sm">—</span>}</div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Kanban-style columns */
        <div className="kanban">
          {Object.entries(grouped).map(([status, statusTasks]) => (
            <div key={status} className="kanban-col">
              <div className="kanban-col-header">
                <span className={`badge ${statusColors[status]}`}>{status}</span>
                <span className="kanban-count">{statusTasks.length}</span>
              </div>
              <div className="kanban-tasks">
                {statusTasks.length === 0 ? (
                  <div style={{textAlign:'center',padding:'24px 0',color:'var(--text2)',fontSize:13}}>Empty</div>
                ) : statusTasks.map(task => {
                  const isOverdue = task.dueDate && isPast(new Date(task.dueDate)) && task.status !== 'done';
                  return (
                    <Link to={`/projects/${task.project?.id}`} key={task.id} className={`kanban-task ${isOverdue?'task-overdue':''}`}>
                      <div className="kanban-task-title">{task.title}</div>
                      <div className="kanban-task-meta">
                        <span style={{color: task.project?.color, fontSize:12}}>{task.project?.name}</span>
                        <span className={`badge ${priorityColors[task.priority]}`} style={{fontSize:11}}>{task.priority}</span>
                      </div>
                      <div className="kanban-task-footer">
                        {task.dueDate && <span className={`text-sm ${isOverdue?'overdue-text':'text-muted'}`}>{format(new Date(task.dueDate),'MMM d')}</span>}
                        {task.assignee && <div className="avatar avatar-sm" style={{background:`hsl(${task.assignee.name.charCodeAt(0)*5},60%,40%)`}}>{task.assignee.name.slice(0,2).toUpperCase()}</div>}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
