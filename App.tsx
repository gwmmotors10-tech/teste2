
import React, { useState, useEffect, useRef } from 'react';
import { User, ChatMessage } from './types';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import BoxRepair from './components/BoxRepair';
import FastRepair from './components/FastRepair';
import Reworkers from './components/Reworkers';
import SupplyParts from './components/SupplyParts';
import KPI from './components/KPI';
import History from './components/History';
import Andon from './components/Andon';
import UserManagement from './components/UserManagement';
import { db } from './services/supabase';
import { LogOut, Bell, User as UserIcon, MessageSquare, X, Send, Camera, Save } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState('DASHBOARD');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [chatRecipient, setChatRecipient] = useState<string>(''); 
  const [usersList, setUsersList] = useState<User[]>([]);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ fullName: '', photoUrl: '' });
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isChatOpen) {
      db.getUsers().then(setUsersList);
      refreshMessages();
      const interval = setInterval(refreshMessages, 3000);
      return () => clearInterval(interval);
    }
  }, [isChatOpen, chatRecipient]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const refreshMessages = async () => {
    if (!currentUser) return;
    const allMsgs = await db.getMessages();
    const visible = allMsgs.filter(m => 
      !m.recipientId || m.recipientId === currentUser.id || m.userId === currentUser.id
    );
    setChatMessages(visible);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !currentUser) return;
    await db.sendMessage(currentUser, newMessage, chatRecipient || undefined);
    setNewMessage('');
    refreshMessages();
  };

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    setProfileForm({ fullName: user.fullName, photoUrl: user.photoUrl || '' });
    setCurrentView('DASHBOARD');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCurrentView('LOGIN');
    setIsChatOpen(false);
  };

  const handleSaveProfile = async () => {
    if (!currentUser) return;
    const updatedUser = { ...currentUser, fullName: profileForm.fullName, photoUrl: profileForm.photoUrl };
    await db.updateUser(updatedUser);
    setCurrentUser(updatedUser);
    setIsProfileOpen(false);
  };

  const renderView = () => {
    if (!currentUser) return null;
    switch (currentView) {
      case 'BOX_REPAIR': return <BoxRepair user={currentUser} onBack={() => setCurrentView('DASHBOARD')} />;
      case 'PARKING': return <BoxRepair user={currentUser} onBack={() => setCurrentView('DASHBOARD')} mode="PARKING" />;
      case 'FAST_REPAIR': return <FastRepair user={currentUser} onBack={() => setCurrentView('DASHBOARD')} />;
      case 'REWORKERS': return <Reworkers user={currentUser} onBack={() => setCurrentView('DASHBOARD')} />;
      case 'SUPPLY_PARTS': return <SupplyParts user={currentUser} onBack={() => setCurrentView('DASHBOARD')} />;
      case 'KPI': return <KPI user={currentUser} onBack={() => setCurrentView('DASHBOARD')} />;
      case 'ANDON': return <Andon user={currentUser} onBack={() => setCurrentView('DASHBOARD')} />;
      case 'HISTORY': return <History user={currentUser} onBack={() => setCurrentView('DASHBOARD')} />;
      case 'USER_MANAGEMENT': return <UserManagement user={currentUser} onBack={() => setCurrentView('DASHBOARD')} />;
      default: return <Dashboard user={currentUser} onNavigate={setCurrentView} />;
    }
  };

  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="h-screen w-screen bg-slate-950 text-slate-100 flex flex-col font-sans overflow-hidden">
      <header className="h-16 border-b border-slate-800 bg-slate-900/95 backdrop-blur-md flex items-center justify-between px-6 shrink-0 z-50 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="bg-slate-800 p-2 rounded-lg">
            <h1 className="text-lg font-black tracking-tight text-white leading-tight uppercase italic">
              GWM <span className="text-blue-500">VTS</span>
            </h1>
          </div>
          <div className="hidden md:block">
            <span className="text-xs text-slate-500 block uppercase font-bold tracking-widest">Vehicle Traceability System</span>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 pl-6 border-l border-slate-800">
            <div className="text-right hidden md:block cursor-pointer" onClick={() => setIsProfileOpen(true)}>
              <p className="text-sm font-bold text-slate-200 hover:text-blue-400 transition">{currentUser.fullName}</p>
              <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{currentUser.role}</p>
            </div>
            <div 
              onClick={() => setIsProfileOpen(true)}
              className="w-10 h-10 rounded-xl bg-slate-800 overflow-hidden border border-slate-700 flex items-center justify-center cursor-pointer hover:border-blue-500 transition shadow-lg"
            >
              {currentUser.photoUrl ? (
                <img src={currentUser.photoUrl} alt="User" className="w-full h-full object-cover" />
              ) : (
                <UserIcon size={20} className="text-slate-400" />
              )}
            </div>
            <button 
              onClick={handleLogout}
              className="ml-2 p-2 hover:bg-red-500/20 rounded-lg text-slate-500 hover:text-red-500 transition"
              title="Logout"
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 relative bg-slate-950 overflow-hidden">
         <div className="h-full w-full overflow-y-auto px-6 py-4">
            {renderView()}
         </div>
      </main>

      {/* Floating Chat */}
      <div className={`fixed bottom-6 right-6 z-50 flex flex-col items-end pointer-events-none`}>
        {isChatOpen && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl w-80 h-[28rem] mb-4 flex flex-col pointer-events-auto overflow-hidden animate-in slide-in-from-bottom-5 duration-300">
             <div className="p-4 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
                <h3 className="font-black text-xs uppercase tracking-widest flex items-center gap-2"><MessageSquare size={16} /> Team Chat</h3>
                <button onClick={() => setIsChatOpen(false)} className="hover:text-red-400 transition"><X size={18} /></button>
             </div>
             <div className="flex-1 overflow-auto p-4 space-y-4 bg-slate-900/50 custom-scrollbar">
                {chatMessages.map(msg => (
                  <div key={msg.id} className={`flex flex-col ${msg.userId === currentUser.id ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl p-3 text-sm shadow-lg ${msg.userId === currentUser.id ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-slate-800 text-slate-200 rounded-tl-none'}`}>
                       {msg.userId !== currentUser.id && <span className="text-[10px] font-black text-slate-400 mb-1 block uppercase tracking-tighter">{msg.userName}</span>}
                       {msg.text}
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef}></div>
             </div>
             <form onSubmit={handleSendMessage} className="p-3 bg-slate-800 border-t border-slate-700 flex gap-2">
                <input 
                  className="flex-1 bg-slate-950 rounded-xl px-4 py-2 text-xs outline-none border border-slate-700 focus:border-blue-500 text-white" 
                  placeholder="Type a message..."
                  value={newMessage}
                  onChange={e => setNewMessage(e.target.value)}
                />
                <button type="submit" className="bg-blue-600 p-2.5 rounded-xl text-white hover:bg-blue-700">
                   <Send size={16} />
                </button>
             </form>
          </div>
        )}
        <button onClick={() => setIsChatOpen(!isChatOpen)} className="bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-2xl shadow-2xl pointer-events-auto transition-all hover:scale-110 active:scale-95 shadow-blue-500/40 relative">
          <MessageSquare size={24} />
        </button>
      </div>

      {isProfileOpen && (
        <div className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center backdrop-blur-sm p-6">
           <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 w-full max-w-sm shadow-2xl space-y-8 animate-in zoom-in-95 duration-200">
              <div className="flex justify-between items-center">
                 <h3 className="text-2xl font-black uppercase tracking-tighter text-white">Edit Profile</h3>
                 <button onClick={() => setIsProfileOpen(false)} className="text-slate-500 hover:text-red-400 transition"><X size={24}/></button>
              </div>
              <div className="space-y-6">
                 <div className="flex flex-col items-center">
                    <div className="w-28 h-28 rounded-3xl bg-slate-800 border-2 border-slate-700 overflow-hidden mb-3 relative group shadow-2xl">
                        {profileForm.photoUrl ? <img src={profileForm.photoUrl} className="w-full h-full object-cover" alt="Profile" /> : <UserIcon className="w-full h-full p-6 text-slate-600" />}
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition duration-300">
                           <Camera size={28} className="text-white" />
                        </div>
                    </div>
                 </div>
                 <div className="space-y-4">
                    <input className="w-full bg-slate-950 p-4 rounded-2xl border border-slate-800 text-white font-bold" value={profileForm.fullName} onChange={e => setProfileForm({...profileForm, fullName: e.target.value})} placeholder="Full Name" />
                    <input className="w-full bg-slate-950 p-4 rounded-2xl border border-slate-800 text-white text-xs" value={profileForm.photoUrl} onChange={e => setProfileForm({...profileForm, photoUrl: e.target.value})} placeholder="Photo URL" />
                 </div>
                 <button onClick={handleSaveProfile} className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-2">
                    <Save size={18} /> Save Identity
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
