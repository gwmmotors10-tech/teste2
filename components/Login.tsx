
import React, { useState } from 'react';
import { User } from '../types';
import { db } from '../services/supabase';
import { Lock, User as UserIcon, AlertCircle, Loader2 } from 'lucide-react';

interface LoginProps {
  onLogin: (user: User) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [loading, setLoading] = useState(false);

  const [regUser, setRegUser] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regName, setRegName] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { user, error: loginError } = await db.login(username, password);
    setLoading(false);
    
    if (user) {
      onLogin(user);
    } else {
      setError(loginError || 'Invalid credentials or user does not exist.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regUser.length < 3 || regPass.length < 6) {
      setError('Username 3+ chars, Password 6+ chars.');
      return;
    }
    
    setLoading(true);
    const { success, error: regError } = await db.register({
      username: regUser,
      password: regPass,
      fullName: regName,
      role: 'Visitor',
      permissions: []
    });
    setLoading(false);

    if (success) {
      alert('Registration successful! Please login.');
      setMode('LOGIN');
    } else {
      setError(regError || 'Registration failed.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-slate-950">
      <div className="absolute inset-0 z-0">
        <img 
          src="https://wallpapers.com/images/featured/haval-089etj9zc9genyvy.jpg" 
          className="w-full h-full object-cover opacity-20 blur-sm grayscale"
          alt="Login Background"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-950/80 to-blue-900/20"></div>
      </div>
      
      <div className="relative z-10 w-full max-w-md bg-slate-900/60 backdrop-blur-2xl p-10 rounded-[2.5rem] shadow-2xl border border-slate-700/50 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-5xl font-black text-white tracking-tighter italic uppercase italic leading-none">
            GWM <span className="text-blue-500">VTS</span>
          </h1>
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.3em]">Vehicle Traceability System (车辆追溯系统)</p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-4 rounded-2xl flex items-center gap-3 text-xs font-bold animate-pulse">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {mode === 'LOGIN' ? (
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-4">
              <div>
                <label className="text-slate-500 text-[10px] uppercase font-black tracking-widest mb-2 block">Identity (用户名)</label>
                <div className="relative">
                  <UserIcon className="absolute left-4 top-4 text-slate-600" size={20} />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl py-4 pl-12 pr-4 text-white font-bold outline-none focus:border-blue-500 transition-all shadow-inner"
                    placeholder="Enter login ID"
                  />
                </div>
              </div>
              <div>
                <label className="text-slate-500 text-[10px] uppercase font-black tracking-widest mb-2 block">Security Token (密码)</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-4 text-slate-600" size={20} />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl py-4 pl-12 pr-4 text-white font-bold outline-none focus:border-blue-500 transition-all shadow-inner"
                    placeholder="Enter passphrase"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-4">
              <button 
                type="submit" 
                disabled={loading} 
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-5 rounded-2xl transition-all shadow-xl shadow-blue-500/20 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 uppercase tracking-widest text-sm"
              >
                {loading ? <Loader2 className="animate-spin" size={20}/> : 'Authenticate System Access'}
              </button>
              
              <button 
                type="button" 
                onClick={() => setMode('REGISTER')}
                className="w-full text-slate-500 hover:text-white transition-colors py-2 text-[10px] font-black uppercase tracking-widest"
              >
                Initialize New Node Account
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4 animate-in slide-in-from-right-10 duration-300">
            <h3 className="text-white text-xl font-black mb-6 uppercase tracking-tighter">System Registration</h3>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Full Operator Name"
                required
                value={regName}
                onChange={e => setRegName(e.target.value)}
                className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl p-4 text-white font-bold outline-none focus:border-blue-500"
              />
              <input
                type="text"
                placeholder="Desired Username"
                required
                value={regUser}
                onChange={e => setRegUser(e.target.value)}
                className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl p-4 text-white font-bold outline-none focus:border-blue-500"
              />
              <input
                type="password"
                placeholder="Secure Password"
                required
                value={regPass}
                onChange={e => setRegPass(e.target.value)}
                className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl p-4 text-white font-bold outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex gap-4 pt-6">
              <button type="button" onClick={() => setMode('LOGIN')} className="flex-1 bg-slate-800 py-4 rounded-2xl text-slate-400 font-bold uppercase text-[10px] tracking-widest hover:bg-slate-700 transition">Return</button>
              <button type="submit" disabled={loading} className="flex-1 bg-blue-600 py-4 rounded-2xl text-white font-black uppercase text-[10px] tracking-widest shadow-xl shadow-blue-500/20 active:scale-95 disabled:opacity-50">
                {loading ? <Loader2 className="animate-spin inline mr-2"/> : 'Register Node'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
