import React, { useEffect, useState } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import './Team.css';

export default function Team() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const { isAdmin, user: me } = useAuth();

  const load = () => api.get('/users').then(r => setUsers(r.data.users)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const handleRoleChange = async (userId, role) => {
    if (!window.confirm(`Change role to ${role}?`)) return;
    await api.put(`/users/${userId}/role`, { role });
    load();
  };

  if (loading) return <div style={{display:'flex',justifyContent:'center',padding:60}}><div className="spinner" style={{width:32,height:32}}/></div>;

  return (
    <div className="fade-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Team</h1>
          <p className="text-muted text-sm">{users.length} member{users.length!==1?'s':''}</p>
        </div>
      </div>

      <div className="team-grid">
        {users.map(u => (
          <div key={u.id} className={`team-card ${u.id === me?.id ? 'is-me' : ''}`}>
            <div className="team-avatar" style={{background: u.role==='admin' ? 'var(--accent)' : `hsl(${u.name.charCodeAt(0)*5},60%,40%)`}}>
              {u.name.split(' ').map(n=>n[0]).join('').toUpperCase().slice(0,2)}
            </div>
            <div className="team-info">
              <div className="team-name">{u.name} {u.id === me?.id && <span className="you-badge">you</span>}</div>
              <div className="team-email text-muted text-sm">{u.email}</div>
            </div>
            <div className="team-role">
              {isAdmin && u.id !== me?.id ? (
                <select className="role-select" value={u.role} onChange={e => handleRoleChange(u.id, e.target.value)}>
                  <option value="member">member</option>
                  <option value="admin">admin</option>
                </select>
              ) : (
                <span className={`badge badge-${u.role}`}>{u.role}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {!isAdmin && (
        <div className="team-note card" style={{marginTop:20}}>
          <p className="text-muted text-sm">Only admins can change user roles. Contact your admin to update permissions.</p>
        </div>
      )}
    </div>
  );
}
