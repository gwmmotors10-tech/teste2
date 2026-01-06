
import React, { useState, useEffect } from 'react';
import { User, ReworkSession, SHOPS, ReworkMaterial } from '../types';
import { db } from '../services/supabase';
import { ArrowLeft, Play, Pause, CheckSquare, Clock, Plus, Minus, Trash2, Circle, Loader2, X, Settings2, Users } from 'lucide-react';

interface Props {
  user: User;
  onBack: () => void;
}

export default function Reworkers({ user, onBack }: Props) {
  const [activeSession, setActiveSession] = useState<ReworkSession | null>(null);
  const [sessionForm, setSessionForm] = useState({ vin: '', shop: SHOPS[0], defectsCount: 0, observations: '' });
  const [materials, setMaterials] = useState<ReworkMaterial[]>([]);
  const [quickMaterial, setQuickMaterial] = useState({ name: '', qty: 1 });
  const [predefinedMaterials, setPredefinedMaterials] = useState<string[]>(['Bumper Cover', 'Mirror Cap', 'Door Handle', 'Headlamp']);
  const [showMaterialsManager, setShowMaterialsManager] = useState(false);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [allSessions, setAllSessions] = useState<ReworkSession[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    refresh();
    const clock = setInterval(() => {
        if (!isPaused) setCurrentTime(Date.now());
    }, 1000);
    const poller = setInterval(refresh, 5000);
    const saved = localStorage.getItem('vts_predefined_materials');
    if (saved) setPredefinedMaterials(JSON.parse(saved));
    return () => { clearInterval(clock); clearInterval(poller); };
  }, [isPaused]);

  const refresh = async () => {
    try {
      const data = await db.getReworks();
      setAllSessions(data);
      const myActive = data.find(s => s.user === user.fullName && (s.status === 'IN_PROGRESS' || s.status === 'PAUSED'));
      if (myActive) {
        if (!activeSession || activeSession.id !== myActive.id) {
            setActiveSession(myActive);
            setIsPaused(myActive.status === 'PAUSED');
            setMaterials(myActive.materials || []);
            setSessionForm({ vin: myActive.vin, shop: myActive.shop, defectsCount: myActive.defectsCount, observations: myActive.observations });
        }
      } else if (activeSession) {
        setActiveSession(null);
      }
    } catch (e) { console.error(e); }
  };

  const startSession = async () => {
    if (sessionForm.vin.length !== 17) return alert("Invalid VIN (17 digits required)");
    setIsLoading(true);
    try {
      const initialSession: ReworkSession = { id: '', vin: sessionForm.vin.toUpperCase(), user: user.fullName, startTime: new Date().toISOString(), status: 'IN_PROGRESS', defectsCount: sessionForm.defectsCount, shop: sessionForm.shop, observations: sessionForm.observations, materials };
      const createdSession = await db.addRework(initialSession);
      await db.updateUserStatus(user.username, 'ONLINE');
      setActiveSession(createdSession);
      setIsPaused(false);
    } catch (e) { alert("Failed to start operator node."); }
    finally { setIsLoading(false); }
  };

  const togglePause = async () => {
      if (!activeSession) return;
      const newStatus = isPaused ? 'IN_PROGRESS' : 'PAUSED';
      setIsLoading(true);
      try {
          await db.updateRework(activeSession.id, { status: newStatus as any });
          setIsPaused(!isPaused);
          setActiveSession({ ...activeSession, status: newStatus as any });
      } catch (e) { alert("Toggle failed."); }
      finally { setIsLoading(false); }
  };

  const finishSession = async () => {
    if (!activeSession) return;
    
    setIsLoading(true);
    try {
      const finishedAt = new Date().toISOString();
      const duration = Math.round((new Date(finishedAt).getTime() - new Date(activeSession.startTime).getTime()) / 60000);
      
      await db.updateRework(activeSession.id, { 
          status: 'COMPLETED', 
          endTime: finishedAt, 
          observations: sessionForm.observations, 
          defectsCount: sessionForm.defectsCount,
          durationMins: duration
      } as any);
      
      await db.updateUserStatus(user.username, 'OFFLINE');
      await db.logHistory(activeSession.vin, 'REWORK_COMPLETED', user.fullName, `Session finalized in ${duration} mins.`, 'REWORKERS');
      
      setActiveSession(null);
      setMaterials([]);
      setIsPaused(false);
      setSessionForm({ vin: '', shop: SHOPS[0], defectsCount: 0, observations: '' });
      refresh();
    } catch (e) { 
      alert("Critical error during finalization."); 
    } finally { 
      setIsLoading(false); 
    }
  };

  const addManualMaterial = () => {
      if (!quickMaterial.name.trim()) return;
      const name = quickMaterial.name.toUpperCase();
      const existing = materials.find(m => m.name === name);
      if (existing) setMaterials(materials.map(m => m.name === name ? { ...m, qty: m.qty + quickMaterial.qty } : m));
      else setMaterials([...materials, { name, qty: quickMaterial.qty }]);
      setQuickMaterial({ name: '', qty: 1 });
  };

  const addPredefinedMaterial = (name: string) => {
    const existing = materials.find(m => m.name === name);
    if (existing) setMaterials(materials.map(m => m.name === name ? { ...m, qty: m.qty + 1 } : m));
    else setMaterials([...materials, { name, qty: 1 }]);
  };

  const formatElapsed = (start: string) => {
    const diff = currentTime - new Date(start).getTime();
    const s = Math.floor(diff / 1000) % 60;
    const m = Math.floor(diff / 60000) % 60;
    const h = Math.floor(diff / 3600000);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full gap-6">
      <div className="flex justify-between items-center bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-2xl shrink-0">
        <div className="flex items-center gap-6">
          <button onClick={onBack} className="p-4 bg-slate-800 rounded-2xl hover:bg-slate-700 active:scale-95 transition"><ArrowLeft size={24} /></button>
          <div>
            <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic leading-none">Rework Station</h2>
            <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest mt-1">Operational Restoration workflow</p>
          </div>
        </div>
        {activeSession && (
            <div className={`px-10 py-2 rounded-3xl flex items-center gap-6 shadow-xl border-2 transition-all ${isPaused ? 'bg-yellow-600/10 border-yellow-500/40' : 'bg-blue-600/10 border-blue-500 animate-pulse'}`}>
                <Clock className={isPaused ? 'text-yellow-500' : 'text-blue-500'} size={32} />
                <span className="text-5xl font-mono font-black text-white tracking-tighter leading-none">{formatElapsed(activeSession.startTime)}</span>
            </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-8 flex-1 min-h-0 overflow-hidden">
        <div className="bg-slate-900 p-10 rounded-[3rem] border border-slate-800 shadow-2xl space-y-8 overflow-y-auto custom-scrollbar">
           <div className="flex justify-between items-center border-b border-slate-800 pb-6">
              <h3 className="text-2xl font-black text-white uppercase italic flex items-center gap-3"><Play size={24} className="text-emerald-500" /> Active Session</h3>
              <button onClick={() => setShowMaterialsManager(true)} className="p-3 bg-slate-800 text-slate-400 rounded-xl hover:text-white transition"><Settings2 size={20}/></button>
           </div>
           
           <div className="space-y-6">
              <input className="w-full bg-slate-950 border border-slate-800 rounded-3xl p-6 text-white text-2xl font-mono tracking-widest outline-none focus:border-blue-500 shadow-inner uppercase" placeholder="VIN (17 DIGITS)" value={sessionForm.vin} onChange={e => setSessionForm({...sessionForm, vin: e.target.value.toUpperCase()})} maxLength={17} disabled={!!activeSession} />
              
              <div className="grid grid-cols-2 gap-4">
                 <select disabled={!!activeSession} className="bg-slate-950 border border-slate-800 rounded-3xl p-6 text-white font-black uppercase outline-none focus:border-blue-500 shadow-inner" value={sessionForm.shop} onChange={e => setSessionForm({...sessionForm, shop: e.target.value})}>
                    {SHOPS.map(s => <option key={s}>{s}</option>)}
                 </select>
                 <input type="number" className="bg-slate-950 border border-slate-800 rounded-3xl p-6 text-white font-black text-2xl outline-none shadow-inner" value={sessionForm.defectsCount} onChange={e => setSessionForm({...sessionForm, defectsCount: parseInt(e.target.value) || 0})} placeholder="Defects" />
              </div>

              <div className="bg-slate-950/50 p-6 rounded-[2rem] border border-slate-800 space-y-4 shadow-inner">
                 <h4 className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Inventory Management</h4>
                 <div className="flex gap-2">
                    <input className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-xs text-white uppercase font-bold outline-none focus:border-blue-500" placeholder="Material Name" value={quickMaterial.name} onChange={e => setQuickMaterial({...quickMaterial, name: e.target.value})} onKeyDown={e => e.key === 'Enter' && addManualMaterial()} />
                    <input type="number" className="w-20 bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-xs text-white text-center font-black outline-none focus:border-blue-500" value={quickMaterial.qty} onChange={e => setQuickMaterial({...quickMaterial, qty: parseInt(e.target.value) || 1})} min={1} />
                    <button onClick={addManualMaterial} className="bg-blue-600 px-4 rounded-xl hover:bg-blue-700 transition shadow-lg active:scale-95"><Plus size={16}/></button>
                 </div>
                 
                 <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-900/50">
                    {predefinedMaterials.map(m => (
                       <button key={m} onClick={() => addPredefinedMaterial(m)} className="bg-slate-800 hover:bg-blue-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition shadow shadow-black/20">+{m}</button>
                    ))}
                 </div>

                 <div className="space-y-2 max-h-40 overflow-auto pt-4 border-t border-slate-900 custom-scrollbar">
                    {materials.map((m, i) => (
                       <div key={i} className="flex justify-between items-center bg-slate-900 p-4 rounded-2xl border border-slate-800 shadow-sm">
                          <span className="text-xs font-black uppercase text-white italic">{m.name}</span>
                          <div className="flex items-center gap-4">
                             <button onClick={() => setMaterials(materials.map((it, idx) => idx === i ? {...it, qty: Math.max(1, it.qty-1)} : it))} className="p-1 hover:text-red-500 transition"><Minus size={14}/></button>
                             <span className="font-mono font-black text-blue-500 text-lg shadow-sm">{m.qty}</span>
                             <button onClick={() => setMaterials(materials.map((it, idx) => idx === i ? {...it, qty: it.qty+1} : it))} className="p-1 hover:text-green-500 transition"><Plus size={14}/></button>
                             <button onClick={() => setMaterials(materials.filter((_, idx) => idx !== i))} className="text-red-500 ml-4 hover:bg-red-500/10 p-2 rounded-lg transition"><Trash2 size={16}/></button>
                          </div>
                       </div>
                    ))}
                    {materials.length === 0 && <div className="text-center py-4 text-slate-700 font-black uppercase text-[10px] tracking-widest italic">No materials manifest</div>}
                 </div>
              </div>

              <div className="flex gap-4">
                  {activeSession ? (
                    <>
                        <button onClick={togglePause} className={`flex-1 py-6 rounded-3xl font-black text-lg text-white shadow-2xl transition active:scale-95 uppercase tracking-widest flex items-center justify-center gap-2 ${isPaused ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-yellow-600 hover:bg-yellow-700'}`}>
                            {isPaused ? <><Play size={24}/> Resume</> : <><Pause size={24}/> Pause</>}
                        </button>
                        <button onClick={finishSession} disabled={isLoading} className="flex-1 bg-blue-600 py-6 rounded-3xl font-black text-lg text-white shadow-2xl hover:bg-blue-700 transition active:scale-95 uppercase tracking-widest flex items-center justify-center gap-2">
                           {isLoading ? <Loader2 className="animate-spin" /> : <CheckSquare size={24} />} Finalize Unit
                        </button>
                    </>
                  ) : (
                    <button onClick={startSession} disabled={isLoading} className="w-full bg-emerald-600 py-6 rounded-3xl font-black text-lg text-white shadow-2xl hover:bg-emerald-700 transition active:scale-95 uppercase tracking-widest flex items-center justify-center gap-2">
                       {isLoading ? <Loader2 className="animate-spin" /> : <Play size={24} />} Start Rework
                    </button>
                  )}
              </div>
           </div>
        </div>

        <div className="bg-slate-900/50 p-10 rounded-[3rem] border border-slate-800 shadow-2xl flex flex-col overflow-hidden">
           <h3 className="text-2xl font-black text-white uppercase italic mb-8 flex items-center gap-3"><Circle size={20} fill="#3b82f6" className="text-blue-500 animate-pulse" /> Global Operator Nodes</h3>
           <div className="flex-1 overflow-auto space-y-4 pr-4 custom-scrollbar">
              {allSessions.filter(s => s.status !== 'COMPLETED').map(sess => (
                <div key={sess.id} className="bg-slate-950 p-8 rounded-[2.5rem] border border-slate-800 flex flex-col gap-4 shadow-xl group hover:border-blue-500/30 transition-all">
                   <div className="flex justify-between items-start">
                      <h4 className="text-xl font-black text-white uppercase italic tracking-tighter">{sess.user}</h4>
                      <div className={`px-4 py-1 rounded-full text-[9px] font-black uppercase shadow-sm ${sess.status === 'PAUSED' ? 'bg-yellow-600 text-white' : 'bg-blue-600 text-white'}`}>{sess.status}</div>
                   </div>
                   <div className="flex justify-between items-center bg-slate-900/50 p-4 rounded-2xl border border-slate-800 shadow-inner">
                      <div><span className="text-[9px] text-slate-500 font-black block uppercase tracking-widest mb-1">VIN Reference</span><span className="font-mono text-xs font-black text-blue-500">{sess.vin}</span></div>
                      <div className="text-right"><span className="text-[9px] text-slate-500 font-black block uppercase tracking-widest mb-1">Time Active</span><span className="font-mono text-sm font-black text-white">{formatElapsed(sess.startTime)}</span></div>
                   </div>
                </div>
              ))}
              {allSessions.filter(s => s.status !== 'COMPLETED').length === 0 && (
                <div className="h-full flex flex-col items-center justify-center opacity-10 gap-6 grayscale">
                   <Users size={100} />
                   <span className="text-3xl font-black uppercase italic tracking-widest text-center">Protocol Standby</span>
                </div>
              )}
           </div>
        </div>
      </div>

      {showMaterialsManager && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[200] p-6 backdrop-blur-xl">
           <div className="bg-slate-900 border border-slate-800 p-12 rounded-[4rem] w-full max-w-lg shadow-2xl space-y-8 animate-in zoom-in-95 duration-200">
              <div className="flex justify-between items-center border-b border-slate-800 pb-6">
                 <h3 className="text-3xl font-black text-white uppercase italic">Materials Manifest Master</h3>
                 <button onClick={() => setShowMaterialsManager(false)} className="text-slate-500 hover:text-white transition"><X size={32}/></button>
              </div>
              <div className="space-y-4">
                 <div className="flex gap-2">
                    <input id="new-mat-input" className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white uppercase text-xs font-black" placeholder="Material Entry" />
                    <button onClick={() => {
                        const el = document.getElementById('new-mat-input') as HTMLInputElement;
                        if (el.value) { setPredefinedMaterials([...predefinedMaterials, el.value.toUpperCase()]); el.value = ''; }
                    }} className="bg-blue-600 p-4 rounded-2xl text-white shadow-lg"><Plus/></button>
                 </div>
                 <div className="space-y-2 max-h-60 overflow-auto custom-scrollbar">
                    {predefinedMaterials.map(m => (
                       <div key={m} className="flex justify-between items-center bg-slate-950 p-4 rounded-xl border border-slate-800 group transition hover:border-red-500/50">
                          <span className="text-xs font-black text-slate-300">{m}</span>
                          <button onClick={() => setPredefinedMaterials(predefinedMaterials.filter(it => it !== m))} className="text-red-500 p-2 hover:bg-red-500/10 rounded-lg transition"><Trash2 size={16}/></button>
                       </div>
                    ))}
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
