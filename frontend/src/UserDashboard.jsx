import { useState } from 'react';
import './UserDashboard.css';

const API_BASE = window.location.origin === 'http://localhost:5173' 
  ? 'http://127.0.0.1:4444' 
  : window.location.origin;

export default function UserDashboard() {
  const [patientName, setPatientName] = useState('');
  const [appointments, setAppointments] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Filter state for user appointments
  const [statusFilter, setStatusFilter] = useState('all'); // all, active, canceled

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!patientName.trim()) return;
    
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/appointments/patient/${encodeURIComponent(patientName.trim())}`);
      if (res.ok) {
        const data = await res.json();
        setAppointments(data);
        setStatusFilter('all'); // reset filter when new data loads
      } else {
        const errorData = await res.json();
        setError(errorData.detail || "Failed to fetch appointments.");
      }
    } catch (err) {
      console.error(err);
      setError("Network error. Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (isoStr) => {
    const d = new Date(isoStr);
    return d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) 
      + ' at ' 
      + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="user-dashboard-container">
      {!appointments ? (
        <div className="user-search-card" style={{marginTop: '10vh'}}>
          <h2 className="user-search-title">Patient Portal</h2>
          <p className="user-search-desc">Enter your full name to view all your past and upcoming appointments with Quaid-e-Azam Hospital.</p>
          
          <form onSubmit={handleSearch} className="patient-search-form">
            <input 
              type="text" 
              className="patient-search-input"
              placeholder="e.g., Jane Doe"
              value={patientName}
              onChange={e => setPatientName(e.target.value)}
              autoFocus
            />
            <button type="submit" className="search-btn" disabled={loading || !patientName.trim()}>
              {loading ? 'Searching...' : 'Find Appointments'}
            </button>
          </form>
          {error && <p style={{color: 'var(--accent-rose)', marginTop: '16px', fontSize: '14px', animation: 'fadeIn 0.3s forwards'}}>{error}</p>}
        </div>
      ) : (
        <div className="results-section">
          {/* Patient Header */}
          <div className="patient-profile-header">
            <div className="patient-avatar">
              {patientName.charAt(0).toUpperCase()}
            </div>
            <div className="patient-welcome">
              <h3>Hello, {patientName}</h3>
              <p>Welcome to your personal appointment records.</p>
            </div>
            <div style={{marginLeft: 'auto'}}>
               <button className="search-btn" onClick={() => setAppointments(null)}>Look up another patient</button>
            </div>
          </div>

          {/* Patient Stats */}
          {(() => {
            const active = appointments.filter(a => !a.canceled).length;
            const canceled = appointments.filter(a => a.canceled).length;
            return (
              <div className="patient-stats-row">
                <div className="patient-stat">
                  <div className="stat-val" style={{color: 'var(--accent-violet)'}}>{appointments.length}</div>
                  <div className="stat-label">Total Visits</div>
                </div>
                <div className="patient-stat">
                  <div className="stat-val" style={{color: 'var(--accent-emerald)'}}>{active}</div>
                  <div className="stat-label">Active Bookings</div>
                </div>
                <div className="patient-stat">
                  <div className="stat-val" style={{color: 'var(--accent-rose)'}}>{canceled}</div>
                  <div className="stat-label">Canceled</div>
                </div>
              </div>
            );
          })()}

          {/* Filters */}
          <div className="patient-filters">
            <button className={`p-filter-btn ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>All Appointments</button>
            <button className={`p-filter-btn ${statusFilter === 'active' ? 'active' : ''}`} onClick={() => setStatusFilter('active')}>Active Only</button>
            <button className={`p-filter-btn ${statusFilter === 'canceled' ? 'active' : ''}`} onClick={() => setStatusFilter('canceled')}>Canceled Only</button>
          </div>

          {/* List */}
          {appointments.length === 0 ? (
            <div style={{textAlign: 'center', padding: '40px', color: 'var(--text-muted)'}}>
              No appointments found for "{patientName}".
            </div>
          ) : (
            <div className="patient-appointments-list">
              {appointments
                 .filter(apt => statusFilter === 'all' ? true : statusFilter === 'active' ? !apt.canceled : apt.canceled)
                 .map(apt => (
                <div key={apt.id} className={`patient-appointment-card ${apt.canceled ? 'canceled' : 'active'}`}>
                  <div className="apt-details">
                    <h4>Appointment #{apt.id}</h4>
                    <div className="apt-meta">
                      <span><strong>Date & Time:</strong> {formatDate(apt.start_time)}</span>
                      <span><strong>Reason:</strong> {apt.reason || 'General Consultation'}</span>
                    </div>
                  </div>
                  <div className={`apt-status ${apt.canceled ? 'canceled' : 'active'}`}>
                    {apt.canceled ? 'Canceled' : 'Active'}
                  </div>
                </div>
              ))}
              {appointments.filter(apt => statusFilter === 'all' ? true : statusFilter === 'active' ? !apt.canceled : apt.canceled).length === 0 && (
                <div style={{textAlign: 'center', padding: '40px', color: 'var(--text-muted)'}}>
                  No appointments match the selected filter.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
