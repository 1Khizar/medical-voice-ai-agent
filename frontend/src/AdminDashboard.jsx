import { useState, useEffect, useMemo } from 'react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import './AdminDashboard.css';

const API_BASE = window.location.origin === 'http://localhost:5173' 
  ? 'http://127.0.0.1:4444' 
  : window.location.origin;

// ── Icons ──────────────────────────────────────────────────────────────────
const EditIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20h9"></path>
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
  </svg>
);

const TrashIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
    <line x1="10" y1="11" x2="10" y2="17"></line>
    <line x1="14" y1="11" x2="14" y2="17"></line>
  </svg>
);

const RefreshIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M23 4v6h-6"></path>
    <path d="M1 20v-6h6"></path>
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
  </svg>
);

const UserGroupIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
    <circle cx="9" cy="7" r="4"></circle>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
  </svg>
);

const CalendarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
    <line x1="16" y1="2" x2="16" y2="6"></line>
    <line x1="8" y1="2" x2="8" y2="6"></line>
    <line x1="3" y1="10" x2="21" y2="10"></line>
  </svg>
);

export default function AdminDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingApt, setEditingApt] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); 
  const [filterDate, setFilterDate] = useState('');
  
  const [showCharts, setShowCharts] = useState(true);
  const [activeView, setActiveView] = useState('appointments'); // 'appointments' or 'users'
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null); // for "know about user" details modal

  const handleLogin = (e) => {
    e.preventDefault();
    if (password === 'admin123') {
      setIsAuthenticated(true);
      fetchAppointments();
      fetchUsers();
    } else {
      alert('Invalid admin password.');
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_BASE}/admin/users`);
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } catch (err) {
      console.error("Failed to fetch users:", err);
    }
  };

  const fetchUserDetails = async (userId) => {
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedUser(data);
      }
    } catch (err) {
      console.error("Failed to fetch user details:", err);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm("Are you sure you want to remove this user? All their login access will be revoked.")) return;
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}`, { method: 'DELETE' });
      if (res.ok) {
        setUsers(users.filter(u => u.id !== userId));
        alert("User removed successfully.");
      }
    } catch (err) {
      console.error("Failed to delete user:", err);
    }
  };

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/appointments`);
      const data = await res.json();
      // Safety check: ensure we got an array
      setAppointments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Permanently delete this record?")) return;
    try {
      const res = await fetch(`${API_BASE}/admin/appointments/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setAppointments(appointments.filter(a => a.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/admin/appointments/${editingApt.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_name: editingApt.patient_name,
          reason: editingApt.reason,
          start_time: new Date(editingApt.start_time).toISOString(),
          canceled: editingApt.canceled
        })
      });

      if (res.ok) {
        const updated = await res.json();
        setAppointments(appointments.map(a => a.id === updated.id ? updated : a));
        setEditingApt(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const formatDate = (isoStr) => {
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return 'Invalid Date';
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' · ' + 
             d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return 'N/A';
    }
  };
  
  const filteredAppointments = useMemo(() => {
    if (!Array.isArray(appointments)) return [];
    return appointments.filter(apt => {
      const searchMatch = !searchTerm || 
        (apt.patient_name && apt.patient_name.toLowerCase().includes(searchTerm.toLowerCase())) || 
        (apt.reason && apt.reason.toLowerCase().includes(searchTerm.toLowerCase()));
      const statusMatch = filterStatus === 'all' || 
        (filterStatus === 'active' && !apt.canceled) || 
        (filterStatus === 'canceled' && apt.canceled);
      const dateMatch = !filterDate || (apt.start_time && new Date(apt.start_time).toISOString().split('T')[0] === filterDate);
      
      return searchMatch && statusMatch && dateMatch;
    });
  }, [appointments, searchTerm, filterStatus, filterDate]);

  const chartData = useMemo(() => {
    if (!Array.isArray(appointments)) return [];
    const countsByDate = {};
    appointments.forEach(apt => {
      if (!apt.start_time) return;
      const d = new Date(apt.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      if (!countsByDate[d]) {
        countsByDate[d] = { date: d, Active: 0, Canceled: 0 };
      }
      if (apt.canceled) countsByDate[d].Canceled += 1;
      else countsByDate[d].Active += 1;
    });
    return Object.values(countsByDate).slice(-7); 
  }, [appointments]);

  const stats = {
    total: Array.isArray(appointments) ? appointments.length : 0,
    active: Array.isArray(appointments) ? appointments.filter(a => !a.canceled).length : 0,
    canceled: Array.isArray(appointments) ? appointments.filter(a => a.canceled).length : 0
  };

  if (!isAuthenticated) {
    return (
      <div className="login-container" style={{ position: 'relative', zIndex: 100, background: '#f8fafc' }}>
        <div className="login-box">
          <div style={{width: '64px', height: '64px', background: 'var(--gradient-primary, #0ea5e9)', borderRadius: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', fontSize: '32px', boxShadow: '0 8px 16px rgba(14, 165, 233, 0.2)'}}>
            🔒
          </div>
          <h1 className="login-title">Control Center</h1>
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{textAlign: 'left'}}>
              <label style={{fontSize: '12px', fontWeight: 800, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase', marginBottom: '8px', display: 'block'}}>Master Password</label>
              <input 
                type="password" 
                className="filter-input" 
                style={{width: '100%', padding: '16px'}}
                placeholder="••••••••" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                required
              />
            </div>
            <button className="btn-primary" type="submit" style={{padding: '16px', background: 'var(--gradient-primary, #0ea5e9)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer'}}>Authorize Access</button>
          </form>
          <p style={{ marginTop: '24px', fontSize: '13px', color: '#64748b', background: '#f8fafc', padding: '12px', borderRadius: '10px' }}>
            Demo key: <strong style={{color: '#0ea5e9'}}>admin123</strong>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-container" style={{ position: 'relative', zIndex: 100 }}>
      <header className="admin-header">
        <div>
          <h1 className="admin-title">
            {activeView === 'appointments' ? 'Appointments Dashboard' : 'User Management'}
          </h1>
          <p style={{color: 'var(--text-secondary, #475569)', fontSize: '15px', marginTop: '4px'}}>
            {activeView === 'appointments' 
              ? 'Manage appointments and analyze hospital throughput.' 
              : 'View registered patients and manage their accounts.'}
          </p>
        </div>
        <div style={{display: 'flex', gap: '12px', alignItems: 'center'}}>
          <div className="view-switcher" style={{background: '#f1f5f9', padding: '4px', borderRadius: '10px', display: 'flex', marginRight: '12px'}}>
            <button 
              className={`switcher-btn ${activeView === 'appointments' ? 'active' : ''}`}
              onClick={() => setActiveView('appointments')}
              style={{padding: '8px 16px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: activeView === 'appointments' ? 'white' : 'transparent', fontWeight: 600, boxShadow: activeView === 'appointments' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none', color: activeView === 'appointments' ? '#0ea5e9' : '#64748b'}}
            >
              Appointments
            </button>
            <button 
              className={`switcher-btn ${activeView === 'users' ? 'active' : ''}`}
              onClick={() => setActiveView('users')}
              style={{padding: '8px 16px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: activeView === 'users' ? 'white' : 'transparent', fontWeight: 600, boxShadow: activeView === 'users' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none', color: activeView === 'users' ? '#0ea5e9' : '#64748b'}}
            >
              Users
            </button>
          </div>
          {activeView === 'appointments' && (
            <button className="btn-secondary" onClick={() => setShowCharts(!showCharts)}>
              {showCharts ? 'Hide Analytics' : 'Health Analytics'}
            </button>
          )}
          <button className="btn-primary" onClick={() => activeView === 'appointments' ? fetchAppointments() : fetchUsers()} style={{display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--gradient-primary, #0ea5e9)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer', padding: '10px 20px'}}>
            <RefreshIcon />
            Sync
          </button>
        </div>
      </header>

      {activeView === 'appointments' ? (
        <>
          {showCharts && chartData.length > 0 && (
            <section className="admin-charts-section">
              <div className="chart-card">
                <h3 className="chart-title">Patient Volume (Daily)</h3>
                <div style={{ height: '320px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} dy={10} />
                      <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip 
                        cursor={{fill: '#f8fafc'}}
                        contentStyle={{ border: 'none', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', fontSize: '13px' }}
                      />
                      <Bar dataKey="Active" fill="#0ea5e9" radius={[6, 6, 0, 0]} barSize={40} />
                      <Bar dataKey="Canceled" fill="#e2e8f0" radius={[6, 6, 0, 0]} barSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="chart-card">
                <h3 className="chart-title">Status Breakdown</h3>
                <div style={{ height: '320px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Active', value: stats.active }, 
                          { name: 'Canceled', value: stats.canceled }
                        ]}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        dataKey="value"
                        label
                      >
                        <Cell fill="#0ea5e9" />
                        <Cell fill="#f43f5e" />
                      </Pie>
                      <Tooltip />
                      <Legend verticalAlign="bottom" height={36}/>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>
          )}

          <div className="admin-filters">
            <div className="filter-group">
              <label>Query Registry</label>
              <input 
                type="text" 
                placeholder="Search by name or reason..." 
                className="filter-input"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="filter-group">
              <label>Filter Date</label>
              <input type="date" className="filter-input" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
            </div>
            <div className="filter-group">
              <label>Status Filter</label>
              <select className="filter-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="all">Every Record</option>
                <option value="active">Active Consultations</option>
                <option value="canceled">Canceled Sessions</option>
              </select>
            </div>
          </div>

          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Patient Identity</th>
                  <th>Reason for Visit</th>
                  <th>Date & Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(loading ? [] : filteredAppointments).map((apt) => (
                  <tr key={apt.id}>
                    <td style={{ color: '#94a3b8', fontSize: '13px' }}>#{apt.id}</td>
                    <td><strong style={{color: '#0f172a'}}>{apt.patient_name}</strong></td>
                    <td><span style={{color: '#64748b'}}>{apt.reason || 'Not specified'}</span></td>
                    <td>{formatDate(apt.start_time)}</td>
                    <td>
                      <span className={`status-badge ${apt.canceled ? 'canceled' : 'active'}`}>
                        {apt.canceled ? 'Canceled' : 'Active'}
                      </span>
                    </td>
                    <td>
                      <div style={{display: 'flex', gap: '8px'}}>
                        <button className="btn-icon-small" onClick={() => setEditingApt(apt)}><EditIcon /></button>
                        <button className="btn-icon-small delete" onClick={() => handleDelete(apt.id)}><TrashIcon /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredAppointments.length === 0 && !loading && (
              <div style={{ padding: '80px', textAlign: 'center', color: '#94a3b8' }}>No clinical records found.</div>
            )}
          </div>
        </>
      ) : (
        <div className="users-section">
           <div className="users-grid" style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '24px', animation: 'fadeIn 0.5s ease-out'}}>
             {users.map((user, idx) => (
               <div key={user.id} className="premium-user-card" style={{animationDelay: `${idx * 0.05}s`}}>
                  <div className="p-card-header">
                    <div className="p-card-avatar" style={{background: `hsl(${(user.id * 137.5) % 360}, 70%, 60%)`}}>
                      {user.patient_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="p-card-id">USR-{user.id}</div>
                  </div>
                  <div className="p-card-body">
                    <h3 className="p-card-name">{user.patient_name}</h3>
                    <p className="p-card-desc">Verified Patient Account</p>
                  </div>
                  <div className="p-card-actions">
                    <button className="p-action-btn primary" onClick={() => fetchUserDetails(user.id)}>
                       Know More
                    </button>
                    <button className="p-action-btn icon-only delete" onClick={() => handleDeleteUser(user.id)} title="Remove User Account">
                       <TrashIcon />
                    </button>
                  </div>
               </div>
             ))}
           </div>
           {users.length === 0 && (
             <div className="empty-state-card">
                <div style={{fontSize: '48px', marginBottom: '16px'}}>👥</div>
                <h3>No Users Registered</h3>
                <p>New users will appear here once they register via the patient portal.</p>
             </div>
           )}
        </div>
      )}

      {editingApt && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 className="modal-header">Update Record #{editingApt.id}</h3>
            <form onSubmit={handleEditSave} style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
              <div className="filter-group">
                <label>Patient Name</label>
                <input type="text" className="filter-input" value={editingApt.patient_name} required onChange={e => setEditingApt({...editingApt, patient_name: e.target.value})} />
              </div>
              <div className="filter-group">
                <label>Reason</label>
                <input type="text" className="filter-input" value={editingApt.reason || ''} onChange={e => setEditingApt({...editingApt, reason: e.target.value})} />
              </div>
              <div className="filter-group">
                <label>Start Time</label>
                <input type="datetime-local" className="filter-input" value={new Date(editingApt.start_time).toISOString().slice(0,16)} required onChange={e => setEditingApt({...editingApt, start_time: e.target.value})} />
              </div>
              <div className="filter-group">
                <label>Status</label>
                <select className="filter-select" value={editingApt.canceled ? "true" : "false"} onChange={e => setEditingApt({...editingApt, canceled: e.target.value === "true"})}>
                  <option value="false">Active (Confirmed)</option>
                  <option value="true">Canceled (Terminated)</option>
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setEditingApt(null)}>Dismiss</button>
                <button type="submit" className="btn-primary" style={{background: 'var(--gradient-primary, #0ea5e9)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 'bold', padding: '10px 20px'}}>Update Entry</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedUser && (
        <div className="modal-overlay">
          <div className="modal-content premium-modal">
            <div className="modal-header-premium">
               <div className="p-card-avatar" style={{background: `hsl(${(selectedUser.id * 137.5) % 360}, 70%, 60%)`, width: '48px', height: '48px', fontSize: '20px'}}>
                  {selectedUser.patient_name.charAt(0).toUpperCase()}
               </div>
               <div>
                  <h3 className="modal-title">{selectedUser.patient_name}</h3>
                  <p className="modal-subtitle">Patient ID: USR-{selectedUser.id}</p>
               </div>
               <button className="modal-close-btn" onClick={() => setSelectedUser(null)}>✕</button>
            </div>
            <div className="modal-body-premium">
              <div className="patient-insight-row">
                 <div className="insight-card">
                    <span className="insight-label">Visits</span>
                    <span className="insight-value">{selectedUser.appointments.length}</span>
                 </div>
                 <div className="insight-card">
                    <span className="insight-label">Active</span>
                    <span className="insight-value" style={{color: '#10b981'}}>{selectedUser.appointments.filter(a => !a.canceled).length}</span>
                 </div>
                 <div className="insight-card">
                    <span className="insight-label">Canceled</span>
                    <span className="insight-value" style={{color: '#f43f5e'}}>{selectedUser.appointments.filter(a => a.canceled).length}</span>
                 </div>
              </div>

              <h4 className="modal-section-title">Encounter History</h4>
              <div className="history-timeline">
                {selectedUser.appointments.length === 0 ? (
                  <div className="empty-history">No clinical encounters recorded yet.</div>
                ) : (
                  selectedUser.appointments.map((apt, idx) => (
                    <div key={apt.id} className="timeline-item">
                       <div className="timeline-marker"></div>
                       <div className="timeline-content">
                          <div className="timeline-header">
                             <span className="timeline-reason">{apt.reason || 'General Consultation'}</span>
                             <span className={`status-pill ${apt.canceled ? 'canceled' : 'active'}`}>
                                {apt.canceled ? 'Canceled' : 'Active'}
                             </span>
                          </div>
                          <p className="timeline-date">{formatDate(apt.start_time)}</p>
                       </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
