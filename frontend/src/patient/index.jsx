import { useState, useEffect } from 'react';
import PatientAuth from './PatientAuth';
import PatientPortal from './PatientPortal';

export default function PatientApp() {
  const [authData, setAuthData] = useState(null);

  // Auto-login from simplest localStorage persistence
  useEffect(() => {
    const saved = localStorage.getItem('clara_patient_auth');
    if (saved) {
      try {
        setAuthData(JSON.parse(saved));
      } catch (e) {
        // failed parse
      }
    }
  }, []);

  const handleLogin = (data) => {
    localStorage.setItem('clara_patient_auth', JSON.stringify(data));
    setAuthData(data);
  };

  const handleLogout = () => {
    localStorage.removeItem('clara_patient_auth');
    setAuthData(null);
  };

  if (!authData) {
    return <PatientAuth onLogin={handleLogin} />;
  }

  return <PatientPortal authData={authData} onLogout={handleLogout} />;
}
