
import React, { useState, useEffect } from 'react';
import { User, ALL_PERMISSIONS, Role } from '../types';
import { db } from '../services/supabase';
import { ArrowLeft, Check, X, Download, Trash2, KeyRound, ShieldAlert, Users, UserCog } from 'lucide-react';

interface Props {
  user: User;
  onBack: () => void;
}

export default function UserManagement({ user, onBack }: Props) {
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { refreshUsers(); }, []);

  const refreshUsers = async () => {
    setLoading(true);
    const data = await db.getUsers();
    setUsers(data);
    setLoading(false);
  };

  if (user.role !== 'Admin') {
    return (
        <div className="flex flex-col items-center justify-center py-40 gap-6">
            <ShieldAlert size={80} className="text-red-500 opacity-20" />
            <h2 className="text-4xl font-black uppercase tracking-tighter text-slate-700">Access Denied</h2>
            <button onClick={onBack} className="bg-slate-800 px-8 py-3 rounded-2xl font-black uppercase text-xs">Return to Node</button>
        </div>
    );
  }

  const togglePermission = async (perm: string) => {
    if (!selectedUser) return;
    const current = selectedUser.permissions;
    const updated = current.includes(perm) 
      ? current.filter(p => p !== perm)
      : [...current, perm];
    const newUser = { ...selectedUser, permissions: updated };
    await db.updateUser(newUser);
    setSelectedUser(newUser);
    refreshUsers();
  };

  const handleRoleChange = async (role: string) => {
     if(!selectedUser) return;
     const newUser = { ...selectedUser, role: role as Role };
     await db.updateUser(newUser);
     setSelectedUser(newUser);
     refreshUsers();
  };

  return (
    <div className="flex flex-col gap-8 py-4">
      <div className="flex justify-between items-center bg-slate-900 p-8 rounded-[2.5rem] border border-slate-800 shadow-2xl">
        <div className="flex items-center gap-6">
          <button onClick={onBack} className="p-4 bg-slate-800 rounded-2xl hover:bg-slate-700 transition shadow-lg active:scale-95"><ArrowLeft size={24} /></button>
          <div>
            <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic">Network Topology</h2>
            <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">Node Administration & Protocol Management</p>
          </div>
        </div>
        <button onClick={() => db.exportData(users, 'Network_Node_Manifest')} className="bg-emerald-600 px-8 py-4 rounded-2xl font-black text-white text-xs uppercase tracking-widest shadow-xl shadow-emerald-500/20 transition active:scale-95 flex items-center gap-2">
           <Download size={18} /> Export Protocol
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         {/* User List Panel */}
         <div className="bg-slate-900 border border-slate-800 rounded-[3rem] overflow-hidden flex flex-col h-[750px] shadow-2xl">
            <div className="p-8 bg-slate-800 font-black uppercase tracking-widest text-xs flex items-center gap-3 italic">
               <Users size={18} className="text-blue-500" /> Authorized Network Nodes
            </div>
            <div className="flex-1 overflow-auto p-4 space-y-3 custom-scrollbar">
               {loading ? (
                 <div className="text-center py-20 opacity-10 font-black uppercase tracking-widest">Querying Nodes...</div>
               ) : users.map(u => (
                 <div 
                   key={u.id} 
                   onClick={() => setSelectedUser(u)}
                   className={`p-6 rounded-[1.5rem] cursor-pointer border transition-all duration-300 ${selectedUser?.id === u.id ? 'bg-blue-600/10 border-blue-500 shadow-xl' : 'bg-slate-950 border-slate-800 hover:border-slate-600'}`}
                 >
                    <div className="font-black text-lg text-white tracking-tighter uppercase">{u.fullName}</div>
                    <div className="text-[10px] text-slate-500 font-black uppercase tracking-widest mt-1">Role: {u.role}</div>
                 </div>
               ))}
            </div>
         </div>

         {/* Permission Control Panel */}
         <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-[3rem] p-10 flex flex-col h-[750px] shadow-2xl overflow-hidden">
            {selectedUser ? (
               <div className="flex flex-col h-full animate-in fade-in duration-300">
                  <div className="flex justify-between items-start mb-10 border-b border-slate-800 pb-10">
                     <div className="flex items-center gap-6">
                        <div className="w-24 h-24 rounded-3xl bg-slate-800 border-2 border-slate-700 flex items-center justify-center font-black text-4xl text-blue-500 shadow-xl">
                            {selectedUser.fullName.slice(0,2).toUpperCase()}
                        </div>
                        <div>
                           <h3 className="text-3xl font-black text-white uppercase tracking-tighter italic">{selectedUser.fullName}</h3>
                           <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">Node ID: <span className="text-slate-300 font-mono tracking-normal">{selectedUser.username}</span></p>
                        </div>
                     </div>
                     <div className="flex flex-col gap-4 min-w-[200px]">
                         <label className="text-[10px] text-slate-500 font-black uppercase tracking-widest block">Operational Rank</label>
                         <select 
                           value={selectedUser.role} 
                           onChange={(e) => handleRoleChange(e.target.value)}
                           className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white font-black uppercase tracking-widest outline-none focus:border-blue-500 shadow-inner cursor-pointer"
                         >
                           <option value="Visitor">Visitor</option>
                           <option value="Reworker">Reworker</option>
                           <option value="Team Leader">Team Leader</option>
                           <option value="Supervisor">Supervisor</option>
                           <option value="Manager">Manager</option>
                           <option value="Admin">Admin</option>
                         </select>
                     </div>
                  </div>

                  <div className="flex-1 flex flex-col min-h-0">
                      <h4 className="font-black text-xs uppercase tracking-[0.3em] mb-6 text-slate-500 flex items-center gap-2">
                        <UserCog size={16} /> Node Protocol Authorization
                      </h4>
                      <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 overflow-y-auto pr-4 custom-scrollbar">
                        {ALL_PERMISSIONS.map(perm => {
                           const has = selectedUser.permissions.includes(perm);
                           return (
                             <button
                               key={perm}
                               onClick={() => togglePermission(perm)}
                               className={`
                                 flex items-center justify-between p-4 rounded-2xl border text-[10px] font-black uppercase tracking-widest transition-all
                                 ${has ? 'bg-emerald-600/10 border-emerald-500 text-emerald-500 shadow-lg' : 'bg-slate-950 border-slate-800 text-slate-700 hover:border-slate-700'}
                               `}
                             >
                               {perm}
                               {has ? <Check size={16} strokeWidth={3} /> : <X size={16} strokeWidth={3} />}
                             </button>
                           );
                        })}
                      </div>
                  </div>
                  
                  <div className="mt-8 pt-8 border-t border-slate-800 flex justify-end gap-4">
                     <button className="bg-slate-800 px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-white transition active:scale-95">Reset Credentials</button>
                     <button className="bg-red-600/10 border border-red-600 text-red-600 px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-red-600 hover:text-white transition active:scale-95">Decommission Node</button>
                  </div>
               </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-700 gap-6 opacity-30">
                <Users size={120} strokeWidth={1}/>
                <span className="text-3xl font-black uppercase italic tracking-widest">Awaiting Node Selection</span>
              </div>
            )}
         </div>
      </div>
    </div>
  );
}
