
import React, { useState, useEffect } from 'react';
import { User, RequestPart } from '../types';
import { db } from '../services/supabase';
import { ArrowLeft, Plus, Minus, Download, Trash2, AlertCircle, Loader2, CheckSquare, X, PackageCheck, Settings2, Clock, CheckCircle, FileJson, FileText, XCircle } from 'lucide-react';

interface Props {
  user: User;
  onBack: () => void;
}

export default function SupplyParts({ user, onBack }: Props) {
  const [requests, setRequests] = useState<RequestPart[]>([]);
  const [activeTab, setActiveTab] = useState<'LINE' | 'REPAIR'>('LINE');
  const [partsList, setPartsList] = useState<any[]>([]);
  const [currentPart, setCurrentPart] = useState({ pn: '', name: '', qty: 1 });
  const [formContext, setFormContext] = useState({ vin: '', line: 'Trim Line', reason: '' });
  const [loading, setLoading] = useState(false);
  const [lineOptions, setLineOptions] = useState<string[]>(['Trim Line', 'Chassis Line', 'Final Line', 'Engine Line']);

  useEffect(() => { 
    refresh();
  }, []);

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await db.getRequests();
      setRequests(data);
    } catch(e:any) { console.error(e); }
    setLoading(false);
  };

  const handleAddPart = () => {
    if (!currentPart.pn || !currentPart.name) return;
    setPartsList([...partsList, { ...currentPart }]);
    setCurrentPart({ pn: '', name: '', qty: 1 });
  };

  const handleApproveRequest = async (id: string) => {
    if (!user.permissions.includes('APPROVE REQUESTS')) return alert("Permission required: APPROVE REQUESTS");
    
    const lotNumber = prompt("Lot Number (Lote):");
    if (!lotNumber) return alert("Lot Number is mandatory.");
    
    const withdrawalBatch = prompt("Withdrawal Batch (Batch de retirada):");
    if (!withdrawalBatch) return alert("Batch is mandatory.");
    
    const withdrawalCase = prompt("Withdrawal Case (Case de retirada):");
    if (!withdrawalCase) return alert("Case is mandatory.");

    try {
      await db.updateRequest(id, { 
        status: 'APPROVED', 
        lotNumber,
        withdrawalBatch, 
        withdrawalCase,
        processedBy: user.fullName,
        approvedAt: new Date().toISOString()
      } as any);
      
      await db.logHistory('N/A', 'PART_APPROVED', user.fullName, `Approved ID ${id}. Lot: ${lotNumber}, Batch: ${withdrawalBatch}, Case: ${withdrawalCase}`, 'SUPPLY_PARTS');
      refresh();
    } catch(e:any) { alert("Update failed: " + e.message); }
  };

  const handleRejectRequest = async (id: string) => {
    if (!user.permissions.includes('APPROVE REQUESTS')) return alert("Permission required: APPROVE REQUESTS");
    
    const reason = prompt("Enter Rejection Reason (Motivo de Reprova):");
    if (!reason) return alert("Rejection reason is mandatory.");

    try {
      await db.updateRequest(id, { 
        status: 'REJECTED', 
        rejectionReason: reason,
        processedBy: user.fullName,
        rejectedAt: new Date().toISOString()
      } as any);
      
      await db.logHistory('N/A', 'PART_REJECTED', user.fullName, `Rejected ID ${id}. Reason: ${reason}`, 'SUPPLY_PARTS');
      refresh();
    } catch(e:any) { alert("Rejection failed: " + e.message); }
  };

  const handleConfirmReceipt = async (id: string) => {
    if (!confirm("Confirm physical receipt of this item?")) return;
    
    try {
      await db.updateRequest(id, { 
        status: 'RECEIVED', 
        receivedAt: new Date().toISOString()
      } as any);
      
      await db.logHistory('N/A', 'PART_RECEIVED', user.fullName, `Receipt confirmed for requisition ID ${id}`, 'SUPPLY_PARTS');
      refresh();
    } catch(e:any) { alert("Receipt failed: " + e.message); }
  };

  const handleSubmit = async () => {
    if (partsList.length === 0) return alert("Manifest is empty");
    setLoading(true);
    try {
      for (const p of partsList) {
          await db.addRequest({ id: `req-${Date.now()}-${Math.random().toString(36).substr(2,5)}`, vin: activeTab === 'REPAIR' ? formContext.vin : null, line: activeTab === 'LINE' ? formContext.line : undefined, partNumber: p.pn, partName: p.name, quantity: p.qty, reason: formContext.reason, requester: user.fullName, requestedAt: new Date().toISOString(), status: 'PENDING', type: activeTab, color: 'STANDARD' });
      }
      setPartsList([]);
      setFormContext({ ...formContext, vin: '', reason: '' });
      refresh();
    } catch (e:any) { alert("Failed to submit request: " + e.message); }
    finally { setLoading(false); }
  };

  const filteredQueue = requests.filter(r => r.type === activeTab && r.status !== 'RECEIVED');

  return (
    <div className="flex flex-col h-full gap-6">
      <div className="flex justify-between items-center bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-2xl shrink-0">
        <div className="flex items-center gap-6">
          <button onClick={onBack} className="p-4 bg-slate-800 rounded-2xl hover:bg-slate-700 active:scale-95 transition"><ArrowLeft size={24} /></button>
          <div>
            <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic leading-none">Supply Parts</h2>
            <p className="text-slate-500 font-bold text-xs uppercase tracking-widest mt-1">Operational Manifest Protocols</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-1 min-h-0 overflow-hidden">
        <div className="bg-slate-900 p-10 rounded-[3rem] border border-slate-800 shadow-2xl flex flex-col space-y-6 overflow-y-auto custom-scrollbar">
           <div className="flex gap-2 border-b border-slate-800 pb-6 items-center">
              <div className="flex flex-1 gap-2">
                  {['LINE', 'REPAIR'].map(t => (
                    <button key={t} onClick={() => setActiveTab(t as any)} className={`flex-1 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition ${activeTab === t ? 'bg-blue-600 text-white shadow-xl' : 'bg-slate-800 text-slate-500'}`}>
                        {t === 'LINE' ? 'Line Request' : 'Repair Request'}
                    </button>
                  ))}
              </div>
           </div>
           
           <div className="space-y-6">
                {activeTab === 'REPAIR' ? (
                   <input className="w-full bg-slate-950 border border-slate-800 rounded-3xl p-6 text-white text-xl font-mono tracking-widest outline-none focus:border-blue-500 shadow-inner uppercase" placeholder="REPAIR REQUEST VIN..." value={formContext.vin} onChange={e => setFormContext({...formContext, vin: e.target.value.toUpperCase()})} maxLength={17} />
                ) : (
                   <select className="w-full bg-slate-950 border border-slate-800 rounded-3xl p-6 text-white font-black uppercase outline-none focus:border-blue-500 shadow-inner cursor-pointer" value={formContext.line} onChange={e => setFormContext({...formContext, line: e.target.value})}>
                        {lineOptions.map(l => <option key={l} value={l}>{l}</option>)}
                   </select>
                )}
                
                <div className="bg-slate-950 p-6 rounded-[2rem] border border-slate-800 space-y-4 shadow-inner">
                    <input className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 text-white text-sm font-bold uppercase outline-none focus:border-blue-500 transition" placeholder="Part Number ID" value={currentPart.pn} onChange={e => setCurrentPart({...currentPart, pn: e.target.value.toUpperCase()})} />
                    <input className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 text-white text-sm font-bold uppercase outline-none focus:border-blue-500 transition" placeholder="Nomenclature / Name" value={currentPart.name} onChange={e => setCurrentPart({...currentPart, name: e.target.value.toUpperCase()})} />
                    <div className="flex gap-4">
                        <input type="number" className="w-24 bg-slate-900 border border-slate-800 rounded-2xl p-4 text-white text-center font-black" value={currentPart.qty} onChange={e => setCurrentPart({...currentPart, qty: parseInt(e.target.value) || 1})} min={1} />
                        <button onClick={handleAddPart} className="flex-1 bg-slate-800 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest text-white hover:bg-slate-700 transition active:scale-95 shadow-lg">Append Item</button>
                    </div>
                </div>

                <div className="space-y-2 max-h-48 overflow-auto custom-scrollbar pr-2">
                    {partsList.map((p, i) => (
                       <div key={i} className="flex justify-between items-center bg-slate-950 p-4 rounded-2xl border border-slate-800 group hover:border-slate-600 transition">
                          <div className="flex flex-col"><span className="font-mono text-xs font-black text-blue-500 leading-none tracking-tighter">{p.pn}</span><span className="text-[10px] text-slate-300 font-bold mt-1 uppercase italic">{p.name} (x{p.qty})</span></div>
                          <button onClick={() => setPartsList(partsList.filter((_, idx) => idx !== i))} className="p-2 text-red-500 hover:bg-red-950/20 rounded-lg transition"><Trash2 size={16}/></button>
                       </div>
                    ))}
                    {partsList.length === 0 && <p className="text-center py-4 text-slate-700 font-black uppercase text-[10px] italic">No active manifest items</p>}
                </div>

                <button onClick={handleSubmit} disabled={loading || partsList.length === 0 || (activeTab === 'REPAIR' && formContext.vin.length < 17)} className="w-full bg-emerald-600 py-6 rounded-3xl font-black text-lg text-white shadow-2xl hover:bg-emerald-700 transition active:scale-95 uppercase tracking-widest disabled:opacity-20 transform">Submit Requisition</button>
           </div>
        </div>

        <div className="col-span-2 bg-slate-900 rounded-[3rem] border border-slate-800 shadow-2xl flex flex-col overflow-hidden">
           <div className="p-8 bg-slate-800 border-b border-slate-700 flex justify-between items-center shrink-0">
              <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">Pending Request</h3>
              <span className="bg-slate-950 px-4 py-1.5 rounded-full text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] border border-slate-700">{filteredQueue.length} Active Protocols</span>
           </div>
           <div className="flex-1 overflow-auto p-8 space-y-4 custom-scrollbar">
             {filteredQueue.map(req => {
               const isRejected = req.status === 'REJECTED';
               const cardBg = isRejected ? 'bg-red-950/20 border-red-500 shadow-red-500/10' : 'bg-slate-950 border-slate-800 shadow-xl';
               const textColor = isRejected ? 'text-red-500' : 'text-white';
               
               return (
                 <div key={req.id} className={`p-8 rounded-[2.5rem] border-2 flex justify-between gap-8 group transition-all duration-500 transform hover:scale-[1.01] ${cardBg}`}>
                   <div className="flex-1">
                      <div className="flex items-center gap-4 mb-3">
                          <span className={`font-mono text-3xl font-black tracking-tighter ${textColor}`}>{req.partNumber}</span>
                          <span className="bg-blue-600/10 text-blue-500 px-4 py-1.5 rounded-full text-xs font-black uppercase shadow-sm">x{req.quantity}</span>
                      </div>
                      <div className="text-slate-400 font-bold mb-6 uppercase text-sm italic tracking-wide">{req.partName}</div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6 bg-slate-900/50 p-6 rounded-2xl border border-slate-800 shadow-inner">
                          <div className="space-y-1 md:border-r border-slate-800 pr-2">
                             <p className="text-[9px] font-black text-slate-600 uppercase flex items-center gap-1 tracking-widest"><Clock size={10}/> Initiated</p>
                             <p className="text-[11px] text-slate-400 font-black">{new Date(req.requestedAt).toLocaleString()}</p>
                          </div>
                          
                          {req.status === 'APPROVED' && req.approvedAt && (
                            <div className="space-y-1 md:border-r border-slate-800 md:pl-2 pr-2">
                               <p className="text-[9px] font-black text-blue-600 uppercase flex items-center gap-1 tracking-widest"><CheckCircle size={10}/> Approved</p>
                               <p className="text-[11px] text-blue-400 font-black">{new Date(req.approvedAt).toLocaleString()}</p>
                            </div>
                          )}

                          {isRejected && req.rejectedAt && (
                            <div className="space-y-1 md:border-r border-slate-800 md:pl-2 pr-2">
                               <p className="text-[9px] font-black text-red-500 uppercase flex items-center gap-1 tracking-widest"><XCircle size={10}/> Expunged</p>
                               <p className="text-[11px] text-red-400 font-black">{new Date(req.rejectedAt).toLocaleString()}</p>
                            </div>
                          )}

                          {req.status === 'APPROVED' && req.withdrawalBatch && (
                            <div className="space-y-1 md:pl-2">
                               <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest">Metadata</p>
                               <p className="text-[10px] text-slate-300 font-black uppercase tracking-tighter">BATCH: {req.withdrawalBatch} | CASE: {req.withdrawalCase}</p>
                            </div>
                          )}

                          {isRejected && (
                             <div className="space-y-1 md:pl-2 md:col-span-2">
                               <p className="text-[9px] font-black text-red-600 uppercase tracking-widest">Rejection Reason</p>
                               <p className="text-[11px] text-red-200 font-bold italic leading-tight uppercase">{req.rejectionReason || 'No detail provided'}</p>
                             </div>
                          )}
                      </div>

                      <div className="flex flex-wrap gap-6 text-[10px] font-black uppercase tracking-widest text-slate-600 italic">
                          {req.vin ? <span>Node: <span className="text-slate-400 font-mono tracking-normal">{req.vin}</span></span> : <span>Node: <span className="text-slate-400 tracking-normal">{req.line}</span></span>}
                          <span>Requestor: <span className="text-slate-500">{req.requester}</span></span>
                          {req.processedBy && <span>Processor: <span className="text-blue-500">{req.processedBy}</span></span>}
                      </div>
                   </div>
                   
                   <div className="flex flex-col items-end gap-6 min-w-[200px]">
                     <span className={`px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-[0.2em] border-2 ${
                       req.status === 'PENDING' ? 'bg-amber-600/10 text-amber-500 border-amber-900/40 animate-pulse' : 
                       isRejected ? 'bg-red-600 text-white border-red-400 shadow-xl' :
                       'bg-blue-600/10 text-blue-400 border-blue-900/40 shadow-sm'
                     }`}>{req.status}</span>
                     
                     <div className="flex flex-col gap-3 w-full">
                        {req.status === 'PENDING' && (
                          <>
                             <button onClick={() => handleApproveRequest(req.id)} className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl font-black uppercase text-xs tracking-widest flex items-center justify-center gap-3 shadow-xl transition transform active:scale-95">
                                <CheckCircle size={18}/> Approve
                             </button>
                             <button onClick={() => handleRejectRequest(req.id)} className="w-full bg-slate-800 hover:bg-red-700 text-slate-500 hover:text-white py-4 rounded-2xl transition text-[10px] font-black uppercase italic tracking-[0.2em] flex items-center justify-center gap-3 shadow-lg active:scale-95">
                                <XCircle size={18}/> Expunge
                             </button>
                          </>
                        )}
                        {req.status === 'APPROVED' && (
                           <button onClick={() => handleConfirmReceipt(req.id)} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-2xl font-black uppercase text-xs tracking-widest flex items-center justify-center gap-3 shadow-2xl shadow-emerald-600/20 transition transform active:scale-95">
                              <PackageCheck size={22}/> Arrived
                           </button>
                        )}
                     </div>
                   </div>
                 </div>
               );
             })}
             {filteredQueue.length === 0 && !loading && (
               <div className="h-full flex flex-col items-center justify-center py-20 opacity-10 gap-6 grayscale">
                  <FileJson size={120} strokeWidth={1} />
                  <h4 className="text-4xl font-black uppercase italic tracking-widest">Protocol Buffer Clear</h4>
               </div>
             )}
           </div>
        </div>
      </div>
    </div>
  );
}
