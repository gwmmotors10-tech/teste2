
import React, { useState, useEffect, useMemo } from 'react';
import { User, ProductionBatch, RequestPart, ReworkSession, Vehicle, ParkingSpot, INITIAL_CAR_MODELS, INITIAL_COLORS } from '../types';
import { db } from '../services/supabase';
import { ArrowLeft, Clock, AlertTriangle, ListOrdered, Play, Minus, Plus, Package, Truck, Users, LayoutDashboard, Wrench, Layers, Eye, X, Edit3, CheckCircle, PackageCheck, Megaphone, Trash2, Zap, ChevronRight } from 'lucide-react';

interface Props {
  user: User;
  onBack: () => void;
}

export default function KPI({ user, onBack }: Props) {
  const [batches, setBatches] = useState<ProductionBatch[]>([]);
  const [requests, setRequests] = useState<RequestPart[]>([]);
  const [reworkSessions, setReworkSessions] = useState<ReworkSession[]>([]);
  const [boxRepairUnits, setBoxRepairUnits] = useState<ParkingSpot[]>([]);
  const [fastRepairUnits, setFastRepairUnits] = useState<Vehicle[]>([]);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [showAddBatch, setShowAddBatch] = useState<false | 'B-Line' | 'P-Line'>(false);
  const [showQueueModal, setShowQueueModal] = useState<false | 'B-Line' | 'P-Line'>(false);
  
  const [availableColors, setAvailableColors] = useState<string[]>(INITIAL_COLORS);
  const [availableModels, setAvailableModels] = useState<string[]>(INITIAL_CAR_MODELS);
  
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [batchForm, setBatchForm] = useState({
      name: '',
      colorQtys: {} as Record<string, number>,
      selectedModels: [] as string[],
      status: 'UPCOMING' as 'ACTIVE' | 'UPCOMING'
  });

  useEffect(() => {
    loadData();
    const clock = setInterval(() => {
        setCurrentTime(Date.now());
    }, 1000);
    const poller = setInterval(loadData, 5000);
    return () => { clearInterval(clock); clearInterval(poller); };
  }, []);

  const loadData = async () => {
    const [b, r, rw, spots, vh] = await Promise.all([
      db.getBatches(),
      db.getRequests(),
      db.getReworks(),
      db.getSpots(),
      db.getVehicles()
    ]);
    setBatches(b);
    setRequests(r.filter(req => req.status !== 'RECEIVED'));
    setReworkSessions(rw.filter(s => s.status !== 'COMPLETED'));
    setBoxRepairUnits(spots.filter(s => s.vin && s.area === 'BOX_REPAIR'));
    setFastRepairUnits(vh.filter(v => v.status === 'FAST REPAIR'));
  };

  const handleAddBatchSubmit = async () => {
      if (!batchForm.name) return alert("Batch Name is required.");
      const total = (Object.values(batchForm.colorQtys) as number[]).reduce((a, b) => a + b, 0);
      if (total <= 0) return alert("Total quantity must be > 0");

      if (editingBatchId) {
          try {
              await db.updateBatch(editingBatchId, {
                  name: batchForm.name.toUpperCase(),
                  totalQty: total,
                  models: batchForm.selectedModels,
                  colors: batchForm.colorQtys,
                  status: batchForm.status
              });
              setEditingBatchId(null);
          } catch (e: any) { return alert("Update failed."); }
      } else {
          const newBatch: ProductionBatch = {
              id: `batch-${Date.now()}`,
              name: batchForm.name.toUpperCase(),
              line: showAddBatch as any,
              totalQty: total,
              models: batchForm.selectedModels,
              colors: batchForm.colorQtys,
              status: batchForm.status,
              createdAt: new Date().toISOString()
          };
          await db.addBatch(newBatch);
      }

      setShowAddBatch(false);
      setBatchForm({ name: '', colorQtys: {}, selectedModels: [], status: 'UPCOMING' });
      loadData();
  };

  const handleEditBatch = (batch: ProductionBatch) => {
      setEditingBatchId(batch.id);
      setBatchForm({
          name: batch.name,
          colorQtys: batch.colors,
          selectedModels: batch.models,
          status: batch.status as any
      });
      setShowAddBatch(batch.line);
      setShowQueueModal(false);
  };

  const formatElapsed = (start: string) => {
    const diff = currentTime - new Date(start).getTime();
    if (diff < 0) return "00:00:00";
    const s = Math.floor(diff / 1000) % 60;
    const m = Math.floor(diff / 60000) % 60;
    const h = Math.floor(diff / 3600000);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const renderBatchInfo = (line: 'B-Line' | 'P-Line') => {
    const active = batches.find(b => b.line === line && b.status === 'ACTIVE');
    const lineQueue = batches.filter(b => b.line === line && b.status === 'UPCOMING')
                             .sort((a,b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const nextBatch = lineQueue[0];
    const accent = line === 'B-Line' ? 'text-green-500' : 'text-blue-500';

    return (
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-[2.5rem] shadow-2xl flex flex-col gap-4">
         <div className="flex justify-between items-center border-b border-slate-800 pb-4">
            <h3 className="text-3xl font-black text-white uppercase italic tracking-tighter">{line}</h3>
            <div className="flex gap-2">
              <button onClick={() => setShowQueueModal(line)} className="p-3 bg-slate-800 hover:bg-slate-700 rounded-xl transition text-blue-500 flex items-center gap-2 font-black uppercase text-[10px]">
                <ListOrdered size={18} /> Queue ({lineQueue.length})
              </button>
              <button onClick={() => {
                setEditingBatchId(null);
                setBatchForm({ name: '', colorQtys: {}, selectedModels: [], status: 'UPCOMING' });
                setShowAddBatch(line);
              }} className="p-3 bg-blue-600 hover:bg-blue-700 rounded-xl transition text-white">
                <Plus size={18} strokeWidth={3}/>
              </button>
            </div>
         </div>

         <div className="bg-slate-950 p-5 rounded-3xl border border-slate-800 shadow-inner">
            <div className="flex justify-between items-center mb-3">
               <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Active Production</span>
               {active && <span className="bg-emerald-600/10 text-emerald-500 text-[8px] font-black px-2 py-0.5 rounded-full animate-pulse">RUNNING</span>}
            </div>
            {active ? (
              <div className="space-y-4">
                 <div className="flex justify-between items-end">
                    <p className="text-2xl font-black text-white truncate uppercase italic">{active.name}</p>
                    <div className="text-right">
                       <p className={`text-5xl font-mono font-black ${accent}`}>{active.totalQty}</p>
                    </div>
                 </div>
                 <div className="grid grid-cols-2 gap-2">
                    {Object.entries(active.colors).filter(([_,v]) => (v as number) > 0).map(([c,v]) => (
                       <div key={c} className="flex justify-between items-center bg-slate-900 px-3 py-2 rounded-xl border border-slate-800/50">
                          <span className="text-[8px] font-black text-slate-400 uppercase truncate max-w-[70%]">{c}</span>
                          <div className="flex items-center gap-2">
                             <span className="text-sm font-mono font-black text-white">{v as number}</span>
                             <button onClick={() => db.decrementBatchQty(active.id, c).then(loadData)} className="text-slate-600 hover:text-red-500 transition"><Minus size={10}/></button>
                          </div>
                       </div>
                    ))}
                 </div>
              </div>
            ) : <p className="text-slate-800 italic font-black uppercase text-center py-6">Standby</p>}
         </div>

         <div className="bg-slate-800/20 p-5 rounded-3xl border border-slate-800/50 border-dashed">
            <div className="flex items-center gap-2 mb-3 text-slate-500">
               <ChevronRight size={14} />
               <span className="text-[10px] font-black uppercase tracking-[0.2em]">Next Batch</span>
            </div>
            {nextBatch ? (
               <div className="space-y-4 animate-in fade-in duration-500">
                  <div className="flex justify-between items-center border-b border-slate-800/50 pb-2">
                     <p className="text-white font-black uppercase text-2xl italic tracking-tight">{nextBatch.name}</p>
                     <p className="text-4xl font-mono font-black text-slate-400 tracking-tighter">{nextBatch.totalQty}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {Object.entries(nextBatch.colors).filter(([_,v]) => (v as number) > 0).map(([c,v]) => (
                       <div key={c} className="flex justify-between items-center bg-slate-950/60 px-5 py-3 rounded-2xl border border-slate-800/80 shadow-lg">
                          <span className="text-xs font-black text-slate-500 uppercase tracking-widest">{c}</span>
                          <span className="text-3xl font-mono font-black text-blue-400 drop-shadow-md">{v as number}</span>
                       </div>
                    ))}
                  </div>
               </div>
            ) : <p className="text-slate-700 text-[10px] font-black uppercase italic py-8 text-center border border-slate-800/30 rounded-2xl">Queue Depleted</p>}
         </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full gap-6">
      <div className="flex justify-between items-center bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-2xl shrink-0">
        <div className="flex items-center gap-6">
          <button onClick={onBack} className="p-4 bg-slate-800 rounded-2xl hover:bg-slate-700 transition active:scale-95"><ArrowLeft size={24} /></button>
          <div>
            <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic leading-none">KPI Control</h2>
            <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest mt-1">Operational Analytics Feed</p>
          </div>
        </div>
        <div className="flex gap-4">
           <button onClick={async () => {
             const msg = prompt("Broadcast Alert Message:");
             if(msg) {
               try {
                 await db.setLineMessage('B-Line', msg, 60);
                 await db.setLineMessage('P-Line', msg, 60);
                 loadData();
               } catch(e:any) { alert("Broadcast failed: " + e.message); }
             }
           }} className="bg-red-600 hover:bg-red-700 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest shadow-xl flex items-center gap-2 transition text-xs">
              <Megaphone size={18} /> Emergency Broadcast
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8 flex-1 min-h-0">
         <div className="xl:col-span-3 flex flex-col gap-6 overflow-y-auto custom-scrollbar pr-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               {renderBatchInfo('B-Line')}
               {renderBatchInfo('P-Line')}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 shadow-2xl space-y-4">
               <h3 className="text-2xl font-black text-white uppercase italic flex items-center gap-3"><Truck size={28} className="text-cyan-500" /> Supply Logistics Stream</h3>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
                     <div className="p-4 bg-slate-900 border-b border-slate-800 text-[10px] font-black uppercase text-blue-500 tracking-widest">Line Request Nodes</div>
                     <div className="max-h-60 overflow-auto custom-scrollbar">
                        {requests.filter(r => r.type === 'LINE').map(r => (
                           <div key={r.id} className="p-4 border-b border-slate-900 flex justify-between items-center text-xs">
                              <span className="font-mono font-black text-white">{r.partNumber} (x{r.quantity})</span>
                              <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${r.status === 'REJECTED' ? 'bg-red-600/10 text-red-500' : (r.status === 'PENDING' ? 'bg-amber-600/10 text-amber-500' : 'bg-blue-600/10 text-blue-500')}`}>{r.status}</span>
                           </div>
                        ))}
                     </div>
                  </div>
                  <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
                     <div className="p-4 bg-slate-900 border-b border-slate-800 text-[10px] font-black uppercase text-orange-500 tracking-widest">Repair Request Nodes</div>
                     <div className="max-h-60 overflow-auto custom-scrollbar">
                        {requests.filter(r => r.type === 'REPAIR').map(r => (
                           <div key={r.id} className="p-4 border-b border-slate-900 flex justify-between items-center text-xs">
                              <span className="font-mono font-black text-white">{r.vin?.slice(-6)}: {r.partNumber}</span>
                              <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${r.status === 'REJECTED' ? 'bg-red-600/10 text-red-500' : (r.status === 'PENDING' ? 'bg-amber-600/10 text-amber-500' : 'bg-blue-600/10 text-blue-500')}`}>{r.status}</span>
                           </div>
                        ))}
                     </div>
                  </div>
               </div>
            </div>
         </div>

         <div className="bg-slate-900/50 border border-slate-800 rounded-[3rem] p-6 flex flex-col gap-6 shadow-2xl overflow-hidden shrink-0">
            <div className="h-1/3 flex flex-col min-h-0">
               <h3 className="text-sm font-black text-white uppercase italic flex items-center gap-3 mb-4 shrink-0"><Users size={16} className="text-emerald-500" /> Authorized Operators</h3>
               <div className="flex-1 overflow-auto custom-scrollbar space-y-2">
                  {reworkSessions.map(sess => (
                    <div key={sess.id} className="bg-slate-950 p-3 rounded-2xl border border-slate-800 flex justify-between items-center">
                       <div>
                          <p className="text-xs font-black text-white italic">{sess.user}</p>
                          <p className="text-[8px] font-black text-slate-500 uppercase">VIN: {sess.vin.slice(-6)}</p>
                       </div>
                       <p className="text-sm font-mono font-black text-emerald-500">{formatElapsed(sess.startTime)}</p>
                    </div>
                  ))}
               </div>
            </div>

            <div className="h-1/3 flex flex-col min-h-0 border-t border-slate-800 pt-4">
               <h3 className="text-sm font-black text-white uppercase italic flex items-center gap-3 mb-4 shrink-0"><Wrench size={16} className="text-blue-500" /> Active Box Nodes</h3>
               <div className="flex-1 overflow-auto custom-scrollbar space-y-2">
                  {boxRepairUnits.map(unit => (
                    <div key={unit.id} className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
                       <div className="flex justify-between items-center mb-1">
                          <span className="font-mono text-[10px] font-black text-blue-500">{unit.vin?.slice(-8)}</span>
                          <span className="text-[9px] font-mono text-white">{unit.allocatedAt ? formatElapsed(unit.allocatedAt) : '--'}</span>
                       </div>
                       {unit.missingParts && (
                         <div className="mt-1 text-[7px] text-red-500 font-bold uppercase truncate">Manifest: {unit.missingParts}</div>
                       )}
                    </div>
                  ))}
               </div>
            </div>

            <div className="h-1/3 flex flex-col min-h-0 border-t border-slate-800 pt-4">
               <h3 className="text-sm font-black text-white uppercase italic flex items-center gap-3 mb-4 shrink-0"><Zap size={16} className="text-yellow-500" /> Fast Repair Feed</h3>
               <div className="flex-1 overflow-auto custom-scrollbar space-y-2">
                  {fastRepairUnits.map(unit => (
                    <div key={unit.vin} className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
                       <div className="flex justify-between items-center">
                          <span className="font-mono text-[10px] font-black text-yellow-500">{unit.vin.slice(-8)}</span>
                          <span className="text-[9px] font-mono text-white">{formatElapsed(unit.createdAt)}</span>
                       </div>
                    </div>
                  ))}
               </div>
            </div>
         </div>
      </div>

      {showQueueModal && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[200] p-6 backdrop-blur-xl">
           <div className="bg-slate-900 border border-slate-800 p-12 rounded-[4rem] w-full max-w-4xl shadow-2xl flex flex-col gap-8 max-h-[80vh] overflow-y-auto custom-scrollbar">
              <div className="flex justify-between items-center border-b border-slate-800 pb-6">
                 <h3 className="text-3xl font-black text-white uppercase italic flex items-center gap-4"><Layers size={32} className="text-blue-500"/> {showQueueModal} Production Queue</h3>
                 <button onClick={() => setShowQueueModal(false)} className="text-slate-500 hover:text-white transition"><X size={32}/></button>
              </div>
              <div className="space-y-4">
                 {batches.filter(b => b.line === showQueueModal && b.status === 'UPCOMING').sort((a,b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()).map((b, idx) => (
                    <div key={b.id} className="bg-slate-950 p-8 rounded-[2.5rem] border border-slate-800 flex justify-between items-center gap-8 shadow-xl hover:border-blue-500/50 transition">
                       <div className="flex items-center gap-6">
                          <span className="text-4xl font-mono font-black text-slate-800">#{idx+1}</span>
                          <div>
                             <h4 className="text-3xl font-black text-white uppercase italic">{b.name}</h4>
                             <p className="text-xs text-slate-500 font-black uppercase mt-1 tracking-widest">Planned Payload: {b.totalQty} Units</p>
                          </div>
                       </div>
                       <div className="flex gap-2">
                          <button onClick={() => handleEditBatch(b)} className="p-4 bg-slate-800 hover:bg-blue-600 rounded-xl transition text-blue-400 hover:text-white shadow-lg" title="Edit Batch">
                             <Edit3 size={24} />
                          </button>
                          <button onClick={() => {
                            if(confirm(`Initialize Production for ${b.name}?`)) {
                                db.updateBatch(b.id, { status: 'ACTIVE' }).then(loadData);
                            }
                          }} className="p-4 bg-slate-800 hover:bg-emerald-600 rounded-xl transition text-white flex items-center gap-3 font-black uppercase text-xs shadow-lg">
                             <Play size={20} fill="currentColor"/> START PROTOCOL
                          </button>
                          <button onClick={async () => {
                             if(confirm("Expunge batch from system archive?")) {
                                try {
                                  await db.updateBatch(b.id, { status: 'COMPLETED' });
                                  loadData();
                                } catch(e:any) { alert("Action failed: " + e.message); }
                             }
                          }} className="p-4 bg-slate-800 hover:bg-red-600 rounded-xl transition text-red-500 hover:text-white shadow-lg">
                             <Trash2 size={24} />
                          </button>
                       </div>
                    </div>
                 ))}
                 {batches.filter(b => b.line === showQueueModal && b.status === 'UPCOMING').length === 0 && (
                     <div className="py-20 text-center opacity-10">
                        <Layers size={120} className="mx-auto mb-4" />
                        <h4 className="text-4xl font-black uppercase italic italic tracking-widest">Buffer Empty</h4>
                     </div>
                 )}
              </div>
           </div>
        </div>
      )}

      {showAddBatch && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[200] p-6 backdrop-blur-xl">
           <div className="bg-slate-900 border border-slate-800 p-12 rounded-[4rem] w-full max-w-4xl shadow-2xl flex flex-col gap-8 max-h-[90vh] overflow-y-auto custom-scrollbar">
              <div className="flex justify-between items-center border-b border-slate-800 pb-6">
                 <h3 className="text-3xl font-black text-white uppercase italic">{editingBatchId ? 'Edit' : 'Define'} {showAddBatch} Deployment</h3>
                 <button onClick={() => { setShowAddBatch(false); setEditingBatchId(null); }} className="text-slate-500 hover:text-white transition"><X size={32}/></button>
              </div>

              <div className="grid grid-cols-2 gap-12">
                 <div className="space-y-6">
                    <div>
                        <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Archive Identifier (Name)</label>
                        <input className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white font-black uppercase shadow-inner outline-none focus:border-blue-500 transition shadow-inner" value={batchForm.name} onChange={e => setBatchForm({...batchForm, name: e.target.value})} placeholder="BATCH-ID-001..." />
                    </div>

                    <div className="bg-slate-950 p-6 rounded-3xl border border-slate-800 space-y-4 shadow-inner">
                        <div className="flex justify-between items-center border-b border-slate-800 pb-4 mb-2">
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Color Payload Manifest</span>
                            <button onClick={() => {
                                const c = prompt("New Color Identifier:");
                                if(c) setAvailableColors([...availableColors, c.toUpperCase()]);
                            }} className="p-1.5 bg-blue-600/10 text-blue-500 rounded-lg hover:bg-blue-600 hover:text-white transition shadow-sm"><Plus size={14}/></button>
                        </div>
                        <div className="space-y-2 max-h-48 overflow-auto custom-scrollbar pr-2">
                           {availableColors.map(c => (
                              <div key={c} className="flex justify-between items-center bg-slate-900 p-4 rounded-xl border border-slate-800 group hover:border-slate-700 transition">
                                 <span className="text-[11px] font-black text-slate-400 uppercase italic truncate max-w-[70%]">{c}</span>
                                 <input type="number" className="w-20 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-black text-center text-white outline-none focus:border-blue-500" value={batchForm.colorQtys[c] || 0} onChange={e => setBatchForm({...batchForm, colorQtys: {...batchForm.colorQtys, [c]: parseInt(e.target.value) || 0}})} />
                              </div>
                           ))}
                        </div>
                    </div>
                 </div>

                 <div className="space-y-6">
                    <div className="bg-slate-950 p-6 rounded-3xl border border-slate-800 space-y-4 shadow-inner">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block border-b border-slate-800 pb-4 mb-2">Target Vehicle Platforms</span>
                        <div className="grid grid-cols-2 gap-2">
                           {availableModels.map(m => {
                               const isSelected = batchForm.selectedModels.includes(m);
                               return (
                                 <button key={m} onClick={() => setBatchForm({...batchForm, selectedModels: isSelected ? batchForm.selectedModels.filter(it => it !== m) : [...batchForm.selectedModels, m]})} className={`p-4 rounded-2xl border text-[10px] font-black uppercase transition-all shadow-sm ${isSelected ? 'bg-blue-600 border-blue-500 text-white shadow-blue-500/20 translate-y-[-2px]' : 'bg-slate-900 border-slate-800 text-slate-700'}`}>{m}</button>
                               );
                           })}
                        </div>
                    </div>

                    <div className="bg-blue-600/10 p-10 rounded-3xl border border-blue-600/20 flex flex-col items-center gap-2 shadow-inner">
                        <span className="text-[10px] font-black text-blue-500 uppercase tracking-[0.4em]">Cumulative Units</span>
                        <span className="text-7xl font-mono font-black text-white tracking-tighter drop-shadow-xl">{(Object.values(batchForm.colorQtys) as number[]).reduce((a, b) => a + b, 0)}</span>
                    </div>

                    <button onClick={handleAddBatchSubmit} className="w-full bg-blue-600 py-6 rounded-3xl font-black text-lg text-white shadow-2xl hover:bg-blue-700 transition uppercase tracking-widest transform active:scale-95 shadow-blue-500/40">
                       {editingBatchId ? 'Confirm Modifications' : 'Queue Deployment Protocol'}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
