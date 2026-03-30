import { useState, useCallback, useMemo, useEffect } from 'react'
import {
  LiveKitRoom,
  useLocalParticipant,
  useTracks,
  AudioTrack,
} from '@livekit/components-react'
import { Track } from 'livekit-client'
import '@livekit/components-styles'
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import AdminDashboard from './AdminDashboard'
import PatientPortal from './patient/PatientPortal'
import GlobalAuth from './auth/GlobalAuth'
import './index.css'

const API_BASE = window.location.origin === 'http://localhost:5173' 
  ? 'http://127.0.0.1:4444' 
  : window.location.origin

// ── Icons ──────────────────────────────────────────────────────────────────
const MicIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Z"/>
    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
    <line x1="12" x2="12" y1="19" y2="22"/>
  </svg>
)

const PhoneOffIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
    <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 21 21 0 0 1-19-19 2 2 0 0 1 2-2.18h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/>
    <line x1="2" y1="2" x2="22" y2="22"/>
  </svg>
)

const SpinnerIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="animate-spin">
    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
  </svg>
)

// ── Call Interface Component ───────────────────────────────────────────────
function CallInterface({ onDisconnect }) {
  const { localParticipant } = useLocalParticipant()
  
  // Track remote audio (Clara's voice)
  const tracks = useTracks([Track.Source.Microphone])
  // const remoteAudioTrack = tracks.find(t => t.participant.identity !== localParticipant?.identity)

  return (
    <div className="voice-orb-section">
      <div className="voice-orb-wrapper">
        <div className={`orb-ring active`} />
        
        <button
          className={`voice-btn recording`}
          onClick={onDisconnect}
          title="End Call"
        >
          <PhoneOffIcon />
        </button>
      </div>

      <div className="voice-visualizer active">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="voice-bar" />
        ))}
      </div>

      <p className="voice-orb-label">
        <strong>Clara is Listening...</strong> Just start talking
      </p>

      <div className="status-chip">
        <div className="dot recording" />
        Live Real-Time Call Active
      </div>
    </div>
  )
}

function RemoteAudioRenderer() {
  const { localParticipant } = useLocalParticipant()
  const tracks = useTracks([Track.Source.Microphone])
  
  return (
    <>
      {tracks
        .filter((t) => t.participant.identity !== localParticipant?.identity)
        .map((t) => (
          <AudioTrack key={t.publication.trackSid} trackRef={t} />
        ))}
    </>
  )
}

// ── Main App Component ─────────────────────────────────────────────────────
function AgentView({ startCall, isConnecting, connectionData, setConnectionData, error }) {
  return (
    <>
      <section className="hero">
        <div className="hero-tag">
          <span className="pulse-dot"></span>
          Quaid-e-Azam International Hospital
        </div>
        <h1 className="hero-title">Meet <span className="gradient-text">Clara</span><br />Your Medical Voice Assistant</h1>
        <p className="hero-subtitle">Experience the future of healthcare communication. Speak naturally to Clara to instantly book appointments, check doctor availability, or get medical triage assistance without ever pressing a button.</p>
        <div className="trust-badges">
          <span><span style={{color: 'var(--accent-emerald)'}}>✓</span> 24/7 Availability</span>
          <span><span style={{color: 'var(--accent-emerald)'}}>✓</span> HIPAA Compliant Privacy</span>
          <span><span style={{color: 'var(--accent-emerald)'}}>✓</span> Real-Time Updates</span>
        </div>
      </section>

      <div className="chat-container">
        {!connectionData ? (
          <div className="voice-orb-section">
            <div className="voice-orb-wrapper">
              <button 
                className={`voice-btn ${isConnecting ? 'processing' : ''}`}
                onClick={startCall}
                disabled={isConnecting}
              >
                {isConnecting ? <SpinnerIcon /> : <MicIcon />}
              </button>
            </div>
            <p className="voice-orb-label">
              <strong>Click to Start Call</strong>
            </p>
          </div>
        ) : (
          <LiveKitRoom
            video={false}
            audio={true}
            token={connectionData.token}
            serverUrl={connectionData.server_url}
            onDisconnected={() => setConnectionData(null)}
            connect={true}
          >
            <CallInterface onDisconnect={() => setConnectionData(null)} />
            <RemoteAudioRenderer />
          </LiveKitRoom>
        )}

        {error && <div className="toast show">{error}</div>}

        <div className="features-section">
          <div className="feature-card">
            <div className="feature-icon cyan">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            </div>
            <h3 className="feature-title">Smart Booking</h3>
            <p className="feature-desc">Instantly schedule or modify your hospital visits in real time just by asking Clara.</p>
          </div>
          <div className="feature-card">
             <div className="feature-icon violet">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg>
             </div>
            <h3 className="feature-title">Symptom Triage</h3>
            <p className="feature-desc">Describe your symptoms naturally and get immediate, intelligent routing to the right department.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon emerald">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            </div>
            <h3 className="feature-title">Secure & Confidential</h3>
            <p className="feature-desc">Your medical data and voice consultations are fully encrypted end-to-end to ensure privacy.</p>
          </div>
        </div>
      </div>
    </>
  );
}

function Layout({ children, onLogout, patientName }) {
  const location = useLocation();
  const isAgentView = location.pathname === '/';
  
  return (
    <div className="app" style={{ position: 'relative', zIndex: 1 }}>
      <nav className="navbar">
        <div className="navbar-content">
          <Link to="/" className="logo" style={{textDecoration: 'none'}}>
            <div className="logo-icon">⚕️</div>
            <div className="logo-text">
              <span className="logo-title">Clara</span>
              <span className="logo-subtitle">Quaid-e-Azam Hospital</span>
            </div>
          </Link>
          <div className="nav-actions" style={{display: 'flex', alignItems: 'center', gap: '16px'}}>
            <Link to="/" className={`nav-btn ${isAgentView ? 'active' : ''}`} style={{textDecoration: 'none', display: 'inline-block'}}>
              Voice Agent
            </Link>
            <Link to="/patient" className={`nav-btn ${location.pathname === '/patient' ? 'active' : ''}`} style={{textDecoration: 'none', display: 'inline-block'}}>
              Patient Portal
            </Link>
            
            {/* Profile Bubble on Navbar */}
            {patientName && (
              <div style={{display: 'flex', alignItems: 'center', gap: '12px', paddingLeft: '20px', borderLeft: '1px solid rgba(255,255,255,0.1)'}}>
                <div style={{width: '32px', height: '32px', borderRadius: '50%', background: 'var(--gradient-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700, fontSize: '14px'}}>
                  {patientName.charAt(0).toUpperCase()}
                </div>
                <button onClick={onLogout} style={{background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '13px', fontWeight: 600}}>Log Out</button>
              </div>
            )}
          </div>
        </div>
      </nav>

      <main className="main" style={{maxWidth: !isAgentView ? '100%' : '1100px'}}>
        {children}
      </main>

      <footer className="footer">
        <p><strong>Clara</strong> · Real-Time Voice AI · Quaid-e-Azam International Hospital</p>
      </footer>
    </div>
  );
}

export default function App() {
  const [connectionData, setConnectionData] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [globalAuthData, setGlobalAuthData] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem('clara_patient_auth');
    if (saved) {
      try {
        setGlobalAuthData(JSON.parse(saved));
      } catch (err) {
         console.warn("Auth data invalid", err);
      }
    }
  }, []);

  const handleLogin = (data) => {
    localStorage.setItem('clara_patient_auth', JSON.stringify(data));
    setGlobalAuthData(data);
  };

  const handleLogout = () => {
    localStorage.removeItem('clara_patient_auth');
    setGlobalAuthData(null);
  };

  const startCall = async () => {
    setIsConnecting(true)
    setError(null)
    try {
      const resp = await fetch(`${API_BASE}/get-token`)
      if (!resp.ok) throw new Error("Failed to get connection token")
      const data = await resp.json()
      setConnectionData(data)
    } catch (err) {
      console.error(err);
      setError("Could not connect to Clara. Make sure backend is running.")
    } finally {
      setIsConnecting(false)
    }
  }

  return (
    <BrowserRouter>
      {/* Global Background (only here once!) */}
      <div className="app-bg" style={{ zIndex: 0 }}>
        <div className="bg-orb bg-orb-1" />
        <div className="bg-orb bg-orb-2" />
        <div className="bg-grid" />
      </div>

      <Routes>
        <Route path="/admin" element={<AdminDashboard />} />
        
        <Route path="/*" element={
          !globalAuthData ? (
            <GlobalAuth onLogin={handleLogin} />
          ) : (
            <Layout onLogout={handleLogout} patientName={globalAuthData.patient_name}>
              <Routes>
                <Route path="/" element={
                  <AgentView 
                    startCall={startCall}
                    isConnecting={isConnecting}
                    connectionData={connectionData}
                    setConnectionData={setConnectionData}
                    error={error}
                  />
                } />
                <Route path="/patient" element={<PatientPortal authData={globalAuthData} onLogout={handleLogout} />} />
              </Routes>
            </Layout>
          )
        } />
      </Routes>
    </BrowserRouter>
  )
}
