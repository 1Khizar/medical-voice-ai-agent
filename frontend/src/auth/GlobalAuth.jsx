import { useState } from 'react';
import '../UserDashboard.css';

const API_BASE = window.location.origin === 'http://localhost:5173' 
  ? 'http://127.0.0.1:4444' 
  : window.location.origin;

export default function GlobalAuth({ onLogin }) {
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
          onLogin(data);
        }
      } else {
        setError(data.detail || "Authentication failed.");
      }
    } catch (err) {
      setError("Network error. Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="user-dashboard-container" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', position: 'relative', zIndex: 10 }}>
        
        <div className="auth-container" style={{ margin: '0', background: 'var(--bg-card)', backdropFilter: 'blur(32px)', border: '1px solid rgba(14, 165, 233, 0.15)', boxShadow: 'var(--shadow-card)', padding: '48px 40px' }}>
          {/* Top Branding */}
          <div style={{textAlign: 'center', marginBottom: '36px'}}>
            <div style={{display: 'inline-flex', flexDirection: 'column', alignItems: 'center'}}>
              <div style={{width: '72px', height: '72px', background: 'var(--gradient-primary)', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '36px', boxShadow: 'var(--shadow-glow-cyan)', marginBottom: '16px'}}>
                ⚕️
              </div>
              <div>
                <h1 style={{fontSize: '32px', fontFamily: 'var(--font-display)', color: 'var(--text-primary)', margin: 0, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1}}>Clara AI</h1>
                <p style={{color: 'var(--accent-cyan)', margin: '4px 0 0', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.25em', fontWeight: 700}}>Medical Concierge</p>
              </div>
            </div>
          </div>

          <div style={{textAlign: 'center', marginBottom: '32px'}}>
            <h2 className="auth-title" style={{fontSize: '22px', color: 'var(--text-primary)', fontWeight: 700, marginBottom: '8px'}}>{isLogin ? 'Patient Access' : 'New Registration'}</h2>
            <p className="auth-desc" style={{fontSize: '15px', color: 'var(--text-secondary)', maxWidth: '320px', margin: '0 auto', lineHeight: 1.5}}>
              {isLogin ? 'Please enter your secure credentials to access your hospital records.' : 'Create your encrypted health ID to begin your consultation.'}
            </p>
          </div>
          
          <form onSubmit={handleSubmit} style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
            <div style={{position: 'relative'}}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-cyan)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{position: 'absolute', top: '14px', left: '16px', opacity: 0.8}}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <input 
                type="text" 
                className="auth-input"
                placeholder="Full Legal Name"
                value={patientName}
                onChange={e => setPatientName(e.target.value)}
                style={{paddingLeft: '52px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', color: 'var(--text-primary)', fontSize: '16px', borderRadius: '14px'}}
                required
                autoFocus
              />
            </div>
            
            <div style={{position: 'relative', marginBottom: '16px'}}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-cyan)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{position: 'absolute', top: '14px', left: '16px', opacity: 0.8}}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
              <input 
                type="password" 
                className="auth-input"
                placeholder="Secure Access Code"
                value={password}
                onChange={e => setPassword(e.target.value)}
                style={{paddingLeft: '52px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', color: 'var(--text-primary)', fontSize: '16px', borderRadius: '14px'}}
                required
              />
            </div>

            <button type="submit" className="auth-btn" disabled={loading || !patientName.trim() || !password.trim()} style={{padding: '16px', borderRadius: '14px', fontSize: '16px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px'}}>
              {loading ? (
                <>
                  <svg className="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
                  Initializing...
                </>
              ) : (isLogin ? 'Sign In Securely' : 'Generate Hospital ID')}
            </button>
          </form>

          {error && (
            <div style={{marginTop: '20px', padding: '12px', background: 'rgba(244, 63, 94, 0.05)', border: '1px solid rgba(244, 63, 94, 0.2)', borderRadius: '12px', color: 'var(--accent-rose)', fontSize: '14px', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', fontWeight: 500}}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
              {error}
            </div>
          )}
          
          <div style={{marginTop: '36px', fontSize: '14px', color: 'var(--text-secondary)', textAlign: 'center', borderTop: '1px solid #e2e8f0', paddingTop: '24px'}}>
            {isLogin ? "Visiting Quaid-e-Azam for the first time? " : "Already registered with our system? "}
            <button 
               onClick={() => { setIsLogin(!isLogin); setError(null); }}
               type="button"
               style={{background: 'none', border: 'none', color: 'var(--accent-cyan)', cursor: 'pointer', fontWeight: 800, textDecoration: 'none', padding: '4px 8px'}}
            >
              {isLogin ? 'Register Now' : 'Sign In'}
            </button>
          </div>
        </div>

      </div>
  );
}
