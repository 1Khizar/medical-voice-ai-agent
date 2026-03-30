import { useState } from 'react';
import '../UserDashboard.css';

const API_BASE = window.location.origin === 'http://localhost:5173' 
  ? 'http://127.0.0.1:4444' 
  : window.location.origin;

export default function PatientAuth({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [patientName, setPatientName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!patientName.trim() || !password.trim()) return;
    
    setLoading(true);
    setError(null);
    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register';
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_name: patientName.trim(), password: password.trim() })
      });
      
      const data = await res.json();
      if (res.ok) {
        if (!isLogin) {
          // auto login after register
          const loginRes = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ patient_name: patientName.trim(), password: password.trim() })
          });
          if (loginRes.ok) {
             const loginData = await loginRes.json();
             onLogin(loginData);
          } else {
             setIsLogin(true);
             setError("Registered successfully! Please log in.");
          }
        } else {
          onLogin(data); // data has access_token and patient_name
        }
      } else {
        setError(data.detail || "Authentication failed.");
      }
    } catch (err) {
      console.error(err);
      setError("Network error. Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="user-dashboard-container">
      <div className="auth-container">
        <div style={{display: 'flex', justifyContent: 'center', marginBottom: '20px'}}>
          <div style={{width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(0, 229, 160, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 20px rgba(0,229,160,0.2)'}}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="var(--accent-emerald)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          </div>
        </div>
        
        <h2 className="auth-title">{isLogin ? 'Patient Login' : 'Secure Registration'}</h2>
        <p className="auth-desc">
          {isLogin ? 'Enter your credentials to access your E-Medical Records.' : 'Create an encrypted account to manage your Quaid-e-Azam hospital visits.'}
        </p>
        
        <form onSubmit={handleSubmit} style={{display: 'flex', flexDirection: 'column'}}>
          <div style={{position: 'relative'}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{position: 'absolute', top: '15px', left: '16px'}}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            <input 
              type="text" 
              className="auth-input"
              placeholder="Full Patient Legal Name"
              value={patientName}
              onChange={e => setPatientName(e.target.value)}
              style={{paddingLeft: '46px'}}
              required
              autoFocus
            />
          </div>
          
          <div style={{position: 'relative'}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{position: 'absolute', top: '15px', left: '16px'}}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            <input 
              type="password" 
              className="auth-input"
              placeholder="Secure Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={{paddingLeft: '46px'}}
              required
            />
          </div>

          <button type="submit" className="auth-btn" disabled={loading || !patientName.trim() || !password.trim()}>
            {loading ? 'Authenticating...' : (isLogin ? 'Access Dashboard' : 'Generate Secure ID')}
          </button>
        </form>

        {error && (
          <div style={{marginTop: '20px', padding: '12px', background: 'rgba(255, 77, 109, 0.1)', border: '1px solid rgba(255, 77, 109, 0.3)', borderRadius: 'var(--radius-sm)', color: 'var(--accent-rose)', fontSize: '14px', textAlign: 'center'}}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{marginRight: '6px', verticalAlign: 'middle'}}><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            {error}
          </div>
        )}
        
        <div style={{marginTop: '30px', fontSize: '14px', color: 'var(--text-secondary)', textAlign: 'center', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '20px'}}>
          {isLogin ? "New to the Quaid-e-Azam portal? " : "Already have a registered ID? "}
          <button 
             onClick={() => { setIsLogin(!isLogin); setError(null); }}
             style={{background: 'none', border: 'none', color: 'var(--accent-cyan)', cursor: 'pointer', fontWeight: 'bold', textDecoration: 'underline'}}
          >
            {isLogin ? 'Register Here' : 'Log In Securely'}
          </button>
        </div>
      </div>
    </div>
  );
}
