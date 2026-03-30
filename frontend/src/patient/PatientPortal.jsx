import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import '../UserDashboard.css';

const API_BASE = window.location.origin === 'http://localhost:5173' 
  ? 'http://127.0.0.1:4444' 
  : window.location.origin;

export default function PatientPortal({ authData, onLogout }) {
  const [appointments, setAppointments] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        const res = await fetch(`${API_BASE}/appointments/patient/${encodeURIComponent(authData.patient_name)}`);
        if (res.ok) {
          const data = await res.json();
          setAppointments(data);
        } else {
          setError("Failed to fetch your appointments.");
        }
      } catch (err) {
        setError("Network error.");
      } finally {
        setLoading(false);
      }
    };
    fetchAppointments();
  }, [authData.patient_name]);

  const formatDate = (isoStr) => {
    const d = new Date(isoStr);
    return d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) 
      + ' at ' 
      + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
     return <div style={{textAlign: 'center', padding: '100px', color: 'var(--text-secondary)'}}>Loading secure portal...</div>;
  }
  if (error) {
     return <div style={{textAlign: 'center', padding: '100px', color: 'var(--accent-rose)'}}>{error}</div>;
  }

  const active = appointments.filter(a => !a.canceled).length;
  const canceled = appointments.filter(a => a.canceled).length;

  return (
    <div className="user-dashboard-container">
      
      {/* Patient Header */}
      <div className="patient-profile-header">
        <div className="patient-avatar">
          {authData.patient_name.charAt(0).toUpperCase()}
        </div>
        <div className="patient-welcome">
          <h3>Welcome, {authData.patient_name}</h3>
          <p>This is your personal secure medical dashboard. View, filter, and track all your hospital records in one place.</p>
        </div>
        <div style={{marginLeft: 'auto', display: 'flex', gap: '12px'}}>
          <Link to="/" style={{textDecoration: 'none'}}>
            <button className="search-btn" style={{background: 'var(--accent-emerald)', color: '#000', border: 'none', fontWeight: 700}}>
              New Voice Booking
            </button>
          </Link>
          <button className="search-btn" onClick={onLogout} style={{color: 'var(--accent-rose)', borderColor: 'rgba(255, 77, 109, 0.4)'}}>Security Sign Out</button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="patient-stats-row">
        <div className="patient-stat">
          <div className="stat-val" style={{color: 'var(--accent-emerald)'}}>{active}</div>
          <div className="stat-label">Active Upcoming Bookings</div>
        </div>
        <div className="patient-stat">
          <div className="stat-val" style={{color: 'var(--accent-rose)'}}>{canceled}</div>
          <div className="stat-label">Canceled / Missed</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="patient-filters">
        <button className={`p-filter-btn ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>View All Records</button>
        <button className={`p-filter-btn ${statusFilter === 'active' ? 'active' : ''}`} onClick={() => setStatusFilter('active')}>Active Needs Only</button>
        <button className={`p-filter-btn ${statusFilter === 'canceled' ? 'active' : ''}`} onClick={() => setStatusFilter('canceled')}>View Canceled</button>
      </div>

      {/* Appointments List */}
      {appointments.length === 0 ? (
        <div style={{textAlign: 'center', padding: '40px', color: 'var(--text-secondary)'}}>
          <h2 style={{fontFamily: 'var(--font-display)', color: 'white', marginBottom: '10px'}}>No Appointments Yet</h2>
          <p>You have not booked any appointments with Quaid-e-Azam Hospital. Use the Clara Voice AI to schedule one!</p>
        </div>
      ) : (
        <div className="patient-appointments-list">
          {appointments
            .filter(apt => statusFilter === 'all' ? true : statusFilter === 'active' ? !apt.canceled : apt.canceled)
            .map(apt => (
            <div key={apt.id} className={`patient-appointment-card ${apt.canceled ? 'canceled' : 'active'}`}>
              <div className="apt-details">
                <h4>{apt.reason || 'General Consultation'}</h4>
                <div className="apt-meta">
                  <span style={{color: 'white'}}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent-cyan)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                    {formatDate(apt.start_time)}
                  </span>
                  <span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>
                    Record Ref: #{apt.id}
                  </span>
                </div>
              </div>
              <div className={`apt-status ${apt.canceled ? 'canceled' : 'active'}`}>
                {apt.canceled ? 'Canceled' : 'Active'}
              </div>
            </div>
          ))}
          {appointments.filter(apt => statusFilter === 'all' ? true : statusFilter === 'active' ? !apt.canceled : apt.canceled).length === 0 && (
            <div style={{textAlign: 'center', padding: '40px', color: 'var(--text-secondary)'}}>
              No appointments match the current filter.
            </div>
          )}
        </div>
      )}

    </div>
  );
}
