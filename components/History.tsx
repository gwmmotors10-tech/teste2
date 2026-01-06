
import React, { useState, useEffect, useMemo } from 'react';
import { User, HistoryLog, ParkingSpot, RequestPart, Vehicle, ReworkSession, ProductionBatch } from '../types';
import { db } from '../services/supabase';
import { ArrowLeft, Download, Search, Clock, ShieldCheck, Star, Calendar, Table, Truck, Zap, Activity, Users, Wrench, CheckCircle, PackageCheck } from 'lucide-react';

interface Props {
  user: User;
  onBack: () => void;
}

export default function History({ user, onBack }: Props) {
  const [history, setHistory] = useState<HistoryLog[]>([]);
  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [requests, setRequests] = useState<RequestPart[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [reworkSessions, setReworkSessions] = useState<ReworkSession[]>([]);
  const [batches, setBatches] = useState<ProductionBatch[]>([]);
  
  const [activeTab, setActiveTab] = useState<'ALL' | 'FAST_REPAIR' | 'KPI_BATCHES' | 'LINE_REQUESTS' | 'REPAIR_REQUESTS' | 'REWORKERS' | 'PARKING' | 'BOX_REPAIR'>('ALL');
  const [filter, setFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  const canFinalizeParts = user.role === 'Admin' || user.permissions.includes('FINALIZE_MISSING_PARTS');

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    try {
        const [h, s, r, v, rw, b] = await Promise.all([
            db.getHistory(), 
            db.getSpots(),
            db.getRequests(),
            db.getVehicles(),
            db.getReworks(),
            db.getBatches()
        ]);
        setHistory(h); setSpots(s); setRequests(r); setVehicles(v); setReworkSessions(rw); setBatches(b);
    } finally {
        setLoading(false);
    }
  };

  const filteredData = useMemo(() => {
      const applyFilters = (data: any[], dateField: string, searchFields: string[]) => {
          return data.filter(item => {
              const itemDate = item[dateField] ? new Date(item[dateField]).toISOString().split('T')[0] : '';
              const matchesDate = (!startDate || itemDate >= startDate) && (!endDate || itemDate <= endDate);
              const matchesSearch = !filter || searchFields.some(field => item[field]?.toString().toLowerCase().includes(filter.toLowerCase()));
              return matchesDate && matchesSearch;
          });
      };

      switch(activeTab) {
          case 'ALL': return applyFilters(history, 'date', ['vin', 'action', 'user', 'details']);
          case 'FAST_REPAIR': return applyFilters(vehicles, 'createdAt', ['vin', 'createdBy', 'model', 'color', 'observations']);
          case 'KPI_BATCHES': return applyFilters(batches, 'createdAt', ['name', 'line', 'status']);
          case 'LINE_REQUESTS': return applyFilters(requests.filter(r => r.type === 'LINE'), 'requestedAt', ['partNumber', 'partName', 'line', 'requester', 'withdrawalBatch', 'withdrawalCase']);
          case 'REPAIR_REQUESTS': return applyFilters(requests.filter(r => r.type === 'REPAIR'), 'requestedAt', ['partNumber', 'partName', 'vin', 'requester', 'withdrawalBatch', 'withdrawalCase']);
          case 'REWORKERS': return applyFilters(reworkSessions, 'startTime', ['vin', 'user', 'shop']);
          case 'PARKING': return applyFilters(spots.filter(s => s.allocatedAt && s.area === 'PARKING'), 'allocatedAt', ['vin', 'allocatedBy', 'observations']);
          case 'BOX_REPAIR': return applyFilters(spots.filter(s => s.allocatedAt && s.area === 'BOX_REPAIR'), 'allocatedAt', ['vin', 'allocatedBy', 'observations']);
          default: return [];
      }
  }, [activeTab, filter, startDate, endDate, history, vehicles, batches, requests, reworkSessions, spots]);

  const handleExport = () => {
      db.exportData(filteredData, `VTS_History_${activeTab}`);
  };

  const finalizeParts = async (spot: ParkingSpot) => {
    if (!canFinalizeParts) return alert("Permission required: FINALIZE_MISSING_PARTS");
    if (confirm(`Finalize missing parts for VIN ${spot.vin}?`)) {
        await db.updateSpot(spot.id, { missingPartsFinalized: true });
        await db.logHistory(spot.vin || 'N/A', 'PARTS_FINALIZED', user.fullName, `Missing parts finalized for spot ${spot.id}`, spot.area);
        load();
    }
  };

  const renderTabContent = () => {
      const commonHeader = "bg-slate-800 sticky top-0 z-10 text-[10px] font-black uppercase text-slate-500 tracking-widest";
      
      if (activeTab === 'ALL') return (
          <table className="w-full text-left border-collapse">
            <thead className={commonHeader}><tr><th className="p-6">Time</th><th className="p-6">Node</th><th className="p-6">VIN</th><th className="p-6">Action</th><th className="p-6">Detail</th></tr></thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
                {filteredData.map(log => (
                  <tr key={log.id} className="hover:bg-slate-800/30 transition-colors">
                     <td className="p-6 text-slate-500 font-mono text-[10px]">{new Date(log.date).toLocaleString()}</td>
                     <td className="p-6 font-black text-white italic">{log.user}</td>
                     <td className="p-6 font-mono font-black text-blue-500">{log.vin}</td>
                     <td className="p-6"><span className={`px-3 py-1 rounded-full text-[9px] font-black ${log.action === 'REALLOCATION' ? 'bg-indigo-600/20 text-indigo-400' : 'bg-slate-800 text-slate-400'}`}>{log.action}</span></td>
                     <td className="p-6 text-slate-400 text-xs italic">{log.details}</td>
                  </tr>
                ))}
            </tbody>
          </table>
      );

      if (activeTab === 'PARKING' || activeTab === 'BOX_REPAIR') return (
        <table className="w-full text-left border-collapse">
            <thead className={commonHeader}><tr><th className="p-6">VIN</th><th className="p-6">Spot</th><th className="p-6">Responsible</th><th className="p-6">Missing Parts Manifest</th><th className="p-6">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
                {filteredData.map(spot => (
                  <tr key={spot.id} className="hover:bg-slate-800/30 transition-colors">
                     <td className="p-6 font-mono font-black text-blue-500 text-lg">
                        {spot.vin}
                        <div className="text-[10px] text-slate-500 font-mono uppercase mt-1">{new Date(spot.allocatedAt!).toLocaleString()}</div>
                     </td>
                     <td className="p-6 font-black uppercase italic italic">{spot.id}</td>
                     <td className="p-6 font-black text-white italic">{spot.allocatedBy}</td>
                     <td className="p-6">
                        <div className="flex flex-wrap gap-2">
                            {spot.missingParts?.split(', ').map(p => (
                                <span key={p} className={`px-3 py-1 rounded-lg font-mono text-[9px] font-black border ${spot.missingPartsFinalized ? 'bg-emerald-600/10 border-emerald-500 text-emerald-500 line-through' : 'bg-slate-950 border-slate-800 text-slate-400'}`}>{p}</span>
                            ))}
                        </div>
                     </td>
                     <td className="p-6">
                        {!spot.missingPartsFinalized && spot.missingParts && (
                           <button onClick={() => finalizeParts(spot)} className="bg-emerald-600 p-2 rounded-lg text-white shadow-lg hover:bg-emerald-700 transition active:scale-95" title="Finalize Parts">
                              <PackageCheck size={18}/>
                           </button>
                        )}
                        {spot.missingPartsFinalized && <CheckCircle size={18} className="text-emerald-500" />}
                     </td>
                  </tr>
                ))}
            </tbody>
        </table>
      );

      if (activeTab === 'LINE_REQUESTS' || activeTab === 'REPAIR_REQUESTS') return (
        <table className="w-full text-left border-collapse">
            <thead className={commonHeader}><tr><th className="p-6">Part Info</th><th className="p-6">Source Node</th><th className="p-6">Withdrawal Details</th><th className="p-6">Timestamp Protocol</th><th className="p-6">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
                {filteredData.map(req => (
                  <tr key={req.id} className="hover:bg-slate-800/30 transition-colors">
                     <td className="p-6">
                        <p className="font-mono font-black text-cyan-500 leading-none">{req.partNumber}</p>
                        <p className="text-[10px] text-slate-300 font-bold mt-1 uppercase italic">{req.partName} (x{req.quantity})</p>
                     </td>
                     <td className="p-6 font-black text-white italic">{req.vin || req.line}</td>
                     <td className="p-6">
                        {req.withdrawalBatch ? (
                          <div className="space-y-1">
                             <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest">BATCH: {req.withdrawalBatch}</p>
                             <p className="text-[9px] font-black text-indigo-500 uppercase tracking-widest">CASE: {req.withdrawalCase}</p>
                          </div>
                        ) : <span className="text-slate-700 font-black italic">--</span>}
                     </td>
                     <td className="p-6 space-y-2">
                        <div className="flex justify-between items-center gap-4 border-b border-slate-900 pb-1">
                           <span className="text-[8px] font-black text-slate-600 uppercase">REQ:</span>
                           <span className="text-[9px] font-mono font-bold text-slate-400">{new Date(req.requestedAt).toLocaleString()}</span>
                        </div>
                        {req.approvedAt && (
                          <div className="flex justify-between items-center gap-4 border-b border-slate-900 pb-1">
                             <span className="text-[8px] font-black text-blue-600 uppercase">APP:</span>
                             <span className="text-[9px] font-mono font-bold text-blue-400">{new Date(req.approvedAt).toLocaleString()}</span>
                          </div>
                        )}
                        {req.receivedAt && (
                          <div className="flex justify-between items-center gap-4">
                             <span className="text-[8px] font-black text-emerald-600 uppercase">REC:</span>
                             <span className="text-[9px] font-mono font-bold text-emerald-400">{new Date(req.receivedAt).toLocaleString()}</span>
                          </div>
                        )}
                     </td>
                     <td className="p-6"><span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border ${req.status === 'RECEIVED' ? 'bg-emerald-600/10 border-emerald-500 text-emerald-500' : 'bg-slate-800 text-slate-500'}`}>{req.status}</span></td>
                  </tr>
                ))}
            </tbody>
        </table>
      );

      // Remaining tabs ...
      if (activeTab === 'FAST_REPAIR') return (
        <table className="w-full text-left border-collapse">
            <thead className={commonHeader}><tr><th className="p-6">VIN</th><th className="p-6">Protocol Info</th><th className="p-6">Responsible</th><th className="p-6">Assignments</th><th className="p-6">Finished</th></tr></thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
                {filteredData.map(v => (
                  <tr key={v.vin} className="hover:bg-slate-800/30 transition-colors">
                     <td className="p-6 font-mono font-black text-blue-500 text-lg">{v.vin}</td>
                     <td className="p-6">
                         <p className="text-white font-black uppercase text-xs italic">{v.model} | {v.color}</p>
                         <p className="text-[10px] text-slate-600 font-bold uppercase mt-1">{v.origin} → {v.destination}</p>
                     </td>
                     <td className="p-6 font-black text-white uppercase italic">{v.createdBy}</td>
                     <td className="p-6">
                        <div className="flex flex-wrap gap-2">
                           {v.responsibles?.map((r: any) => (
                              <span key={r.id} className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase border ${r.completed ? 'bg-emerald-600/10 border-emerald-500 text-emerald-500' : 'bg-slate-800 border-slate-700 text-slate-500'}`}>{r.area}: {r.name}</span>
                           ))}
                        </div>
                     </td>
                     <td className="p-6 text-slate-500 font-mono text-[10px]">{v.finishedAt ? new Date(v.finishedAt).toLocaleString() : '-'}</td>
                  </tr>
                ))}
            </tbody>
        </table>
      );

      if (activeTab === 'KPI_BATCHES') return (
        <table className="w-full text-left border-collapse">
            <thead className={commonHeader}><tr><th className="p-6">Batch ID</th><th className="p-6">Line</th><th className="p-6">Spec</th><th className="p-6">Status</th><th className="p-6">Timeline</th></tr></thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
                {filteredData.map(b => (
                  <tr key={b.id} className="hover:bg-slate-800/30 transition-colors">
                     <td className="p-6 font-black text-white italic uppercase">{b.name}</td>
                     <td className="p-6"><span className="bg-blue-600/10 text-blue-500 px-3 py-1 rounded-full text-[9px] font-black">{b.line}</span></td>
                     <td className="p-6 flex flex-wrap gap-2">
                        {Object.entries(b.colors).map(([c, v]) => <span key={c} className="bg-slate-950 border border-slate-800 px-2 py-1 rounded font-mono text-[10px]">{c}: {v as number}</span>)}
                     </td>
                     <td className="p-6 font-black uppercase text-[10px] text-slate-500">{b.status}</td>
                     <td className="p-6 text-slate-500 font-mono text-[10px]">{new Date(b.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
            </tbody>
        </table>
      );

      if (activeTab === 'REWORKERS') return (
        <table className="w-full text-left border-collapse">
            <thead className={commonHeader}><tr><th className="p-6">Operator</th><th className="p-6">VIN Ref</th><th className="p-6">Shop/Defects</th><th className="p-6">Materials</th><th className="p-6">Duration (M)</th><th className="p-6">Finished At</th></tr></thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
                {filteredData.map(sess => (
                  <tr key={sess.id} className="hover:bg-slate-800/30 transition-colors">
                     <td className="p-6 font-black text-white italic uppercase">{sess.user}</td>
                     <td className="p-6 font-mono font-black text-blue-500">{sess.vin}</td>
                     <td className="p-6">
                         <p className="font-black uppercase text-xs">{sess.shop}</p>
                         <p className="text-[9px] text-red-500 font-black">{sess.defectsCount} DEFECTS</p>
                     </td>
                     <td className="p-6">
                        <div className="flex flex-wrap gap-2">
                           {sess.materials?.map((m, mi) => <span key={mi} className="bg-slate-950 px-2 py-1 rounded text-[9px] font-mono">{m.name} (x{m.qty})</span>)}
                        </div>
                     </td>
                     <td className="p-6 font-mono font-black text-white">{sess.durationMins || '-'}</td>
                     <td className="p-6 text-slate-500 font-mono text-[10px]">{sess.endTime ? new Date(sess.endTime).toLocaleString() : '-'}</td>
                  </tr>
                ))}
            </tbody>
        </table>
      );

      return null;
  };

  return (
    <div className="flex flex-col h-full gap-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-2xl shrink-0">
        <div className="flex items-center gap-6">
          <button onClick={onBack} className="p-4 bg-slate-800 rounded-2xl hover:bg-slate-700 transition active:scale-95"><ArrowLeft size={24} /></button>
          <div>
            <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic">History</h2>
            <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">Global Node Archive Protocol</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
           <div className="flex items-center bg-slate-950 border border-slate-800 rounded-2xl p-2 gap-4">
              <Calendar size={18} className="text-slate-600 ml-2" />
              <input type="date" className="bg-transparent text-xs font-black uppercase text-slate-300 outline-none w-32" value={startDate} onChange={e => setStartDate(e.target.value)} />
              <span className="text-slate-700">TO</span>
              <input type="date" className="bg-transparent text-xs font-black uppercase text-slate-300 outline-none w-32" value={endDate} onChange={e => setEndDate(e.target.value)} />
           </div>
           <button onClick={handleExport} className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 rounded-2xl font-black text-[10px] uppercase tracking-widest text-white shadow-2xl shadow-emerald-500/20 flex items-center gap-2 transition active:scale-95"><Download size={18} /> Export protocol</button>
        </div>
      </div>

      <div className="flex-1 bg-slate-900 border border-slate-800 rounded-[3rem] shadow-2xl flex flex-col overflow-hidden">
          <div className="flex gap-1 p-4 bg-slate-800/50 border-b border-slate-800 overflow-x-auto no-scrollbar shrink-0">
             {[
               {id:'ALL', icon:Activity, label:'Audit Feed'},
               {id:'FAST_REPAIR', icon:Zap, label:'Fast Repair'},
               {id:'KPI_BATCHES', icon:Table, label:'KPI Batches'},
               {id:'LINE_REQUESTS', icon:Truck, label:'Line Supply'},
               {id:'REPAIR_REQUESTS', icon:Wrench, label:'Repair Supply'},
               {id:'REWORKERS', icon:Users, label:'Operators'},
               {id:'PARKING', icon:Clock, label:'Parking Node'},
               {id:'BOX_REPAIR', icon:Wrench, label:'Box Node'}
             ].map(t => {
               const Icon = t.icon;
               return (
                 <button key={t.id} onClick={() => setActiveTab(t.id as any)} className={`px-6 py-4 rounded-2xl font-black uppercase text-[9px] tracking-widest transition flex items-center gap-3 whitespace-nowrap ${activeTab === t.id ? 'bg-blue-600 text-white shadow-xl' : 'bg-slate-900/50 text-slate-500 hover:bg-slate-800'}`}>
                    <Icon size={14}/> {t.label}
                 </button>
               );
             })}
          </div>

          <div className="p-6 bg-slate-900/50 border-b border-slate-800 shrink-0">
            <div className="relative group">
               <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-blue-500 transition-colors" size={20} />
               <input className="w-full bg-slate-950 p-5 pl-16 rounded-3xl text-white font-mono border border-slate-800 outline-none focus:border-blue-600 shadow-inner" placeholder="SEARCH SYSTEM ARCHIVES..." value={filter} onChange={e => setFilter(e.target.value)} />
            </div>
          </div>

          <div className="flex-1 overflow-auto custom-scrollbar">
             {loading ? <div className="h-full flex items-center justify-center opacity-10 font-black text-4xl uppercase tracking-[0.5em] italic">Accessing Archives...</div> : renderTabContent()}
             {!loading && filteredData.length === 0 && <div className="h-full flex flex-col items-center justify-center opacity-10 gap-6">
                <Search size={100} />
                <span className="text-3xl font-black uppercase italic tracking-widest">No protocol entries found</span>
             </div>}
          </div>
      </div>
    </div>
  );
}
