import React, { useState } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Layout.css';

const navItems = [
  { path: '/dashboard', eyebrow: 'Overview', label: 'Dashboard' },
  { path: '/projects', eyebrow: 'Portfolio', label: 'Projects' },
  { path: '/tasks', eyebrow: 'Execution', label: 'My Tasks' },
  { path: '/team', eyebrow: 'People', label: 'Team' },
];

const routeTitles = {
  '/dashboard': { title: 'Team pulse', subtitle: 'Track delivery, overdue work, and what needs attention next.' },
  '/projects': { title: 'Project space', subtitle: 'Keep every project organized with owners, timelines, and members.' },
  '/tasks': { title: 'Work queue', subtitle: 'Review assigned work and move tasks forward without losing context.' },
  '/team': { title: 'People and roles', subtitle: 'Manage collaborators and permissions across the workspace.' },
};

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = user?.name?.split(' ').map((name) => name[0]).join('').toUpperCase().slice(0, 2);
  const routeMeta = routeTitles[location.pathname] || {
    title: 'TaskFlow workspace',
    subtitle: 'Plan projects, coordinate tasks, and keep the team moving.'
  };

  return (
    <div className="layout">
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <div className="brand-mark">TF</div>
          <div>
            <div className="logo-text">TaskFlow</div>
            <div className="logo-subtext">Team task manager</div>
          </div>
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="nav-copy">
                <span className="nav-eyebrow">{item.eyebrow}</span>
                <span>{item.label}</span>
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="avatar" style={{ background: isAdmin ? 'var(--accent)' : 'var(--blue)' }}>{initials}</div>
            <div className="user-details">
              <div className="user-name">{user?.name}</div>
              <div className="user-role-line">
                <span className={`badge badge-${user?.role}`}>{user?.role}</span>
              </div>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout} title="Logout">Log out</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>Menu</button>
          <div className="topbar-copy">
            <div className="topbar-title">{routeMeta.title}</div>
            <div className="topbar-subtitle">{routeMeta.subtitle}</div>
          </div>
          <div className="topbar-right">
            <div className="topbar-role">{isAdmin ? 'Admin workspace' : 'Member workspace'}</div>
            <div className="avatar avatar-sm" style={{ background: isAdmin ? 'var(--accent)' : 'var(--blue)' }}>{initials}</div>
          </div>
        </header>
        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
