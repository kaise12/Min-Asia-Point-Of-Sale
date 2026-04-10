// src/pages/Login.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store';

function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  // Dynamic API URL so it never breaks if your router changes your IP again!
  const API_URL = `http://${window.location.hostname}:5001/api`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok) {
        login(data.user, data.token);
        navigate('/');
      } else {
        setError(data.error || 'Invalid credentials');
      }
    } catch (err) {
      setError('Connection failed. Is the server running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F1F4F9] p-6">
      {/* Background Decorative Element */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#0B356F] via-[#C19A27] to-[#0B356F]"></div>
      
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-10">
          <img 
            src="/MinAsiaLogo.png" 
            alt="Min Asia Logo" 
            className="w-32 h-32 mx-auto mb-4 object-contain drop-shadow-sm" 
          />
          <h1 className="text-2xl font-black text-[#0B356F] tracking-tight">MIN ASIA DRESSING PLANT CORP.</h1>
          <p className="text-[#C19A27] font-bold uppercase tracking-[0.2em] text-[15px]">Cafeteria POS System</p>
        </div>

        {/* Login Card */}
        <div className="bg-white p-10 rounded-3xl shadow-[0_10px_40px_rgba(11,53,111,0.08)] border border-gray-100 relative overflow-hidden">
          <form onSubmit={handleSubmit} className="space-y-6 relative z-10">
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase mb-2 tracking-widest">Employee Username</label>
              <input 
                type="text" 
                value={username} 
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="off"
                className="w-full bg-gray-50 border-2 border-gray-100 focus:border-[#0B356F] focus:bg-white p-4 rounded-xl outline-none transition-all font-bold text-gray-800"
                placeholder="Username"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase mb-2 tracking-widest">Password</label>
              <input 
                // CHROME BYPASS: Changed type to "text", added WebkitTextSecurity, and autoComplete off
                type="text" 
                style={{ WebkitTextSecurity: 'disc' }}
                autoComplete="off"
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-gray-50 border-2 border-gray-100 focus:border-[#0B356F] focus:bg-white p-4 rounded-xl outline-none transition-all font-bold text-gray-800"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 p-4 rounded-xl text-xs font-bold border border-red-100 text-center">
                {error}
              </div>
            )}

            <button 
              type="submit" 
              disabled={loading}
              className={`w-full py-4 rounded-xl font-black text-sm tracking-widest uppercase transition-all active:scale-95 shadow-lg shadow-blue-900/10 ${
                loading ? 'bg-gray-400' : 'bg-[#0B356F] hover:bg-[#082a5a] text-white'
              }`}
            >
              {loading ? 'Authenticating...' : 'Access Terminal'}
            </button>
          </form>
        </div>
        
        <p className="text-center mt-8 text-gray-400 text-[10px] font-bold uppercase tracking-widest">
          Secure Internal Access &bull; Min Asia Dressing Plant Corp. © 2026
        </p>
        <p className="text-center mt-8 text-[#0B356F]-400 text-[10px] font-bold uppercase tracking-widest">
          Powered By: Reiem Digitals 
        </p>
      </div>
    </div>
  );
}

export default Login;