
import React, { useState, useEffect, useMemo } from 'react';
import { User, Vehicle, INITIAL_CAR_MODELS, INITIAL_COLORS, INITIAL_DESTINATIONS, ResponsibleTask, INITIAL_RESPONSIBLE_AREAS } from '../types';
import { db } from '../services/supabase';
import { ArrowLeft, Plus, Edit, Check, Loader2, Search, X, Settings2, UserPlus, CheckSquare, Clock, AlertCircle, Download, Trash2, Zap } from 'lucide-react';

interface FastRepairProps {
  user: User;
  onBack: () => void;
}

export default function FastRepair({ user, onBack }: FastRepairProps) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCar, setSelectedCar] = useState<Vehicle | null>(null);
  const [search, setSearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  
  // Metadata Lists
  const [availableModels, setAvailableModels] = useState<string[]>(INITIAL_CAR_MODELS);
  const [availableColors, setAvailableColors] = useState<string[]>(INITIAL_COLORS);

  const [formMode, setFormMode] = useState<'ADD' | 'EDIT'>('ADD');
  const [originType, setOriginType] = useState('FINAL LINE');
  const [customOrigin, setCustomOrigin] = useState('');
  const [newCar, setNewCar] = useState<Partial<Vehicle>>({
    vin: '', model: INITIAL_CAR_MODELS[0], color: INITIAL_COLORS[0], origin: 'FINAL LINE', destination: 'FAST REPAIR', observations: '', responsibles: [], missingParts: ''
  });
  const [missingPartsList, setMissingPartsList] = useState<string[]>([]);
  const [currentPart, setCurrentPart] = useState('');

  const canEdit = user.role === 'Admin' || user.permissions.includes('EDIT_FAST_REPAIR');

  useEffect(() => { 
    refresh(); 
    const savedModels = localStorage.getItem('vts_models');
    const savedColors = localStorage.getItem('vts_colors');
    if (savedModels) setAvailableModels(JSON.parse(savedModels));
    if (savedColors) setAvailableColors(JSON.parse(savedColors));
  }, []);

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await db.getVehicles();
      // Only show active fast repair units (not AOFF)
      setVehicles(data.filter(v => v.status === 'FAST REPAIR' || v.status === 'OFFLINE'));
    } catch (err) { console.error(err); } 
    finally { setLoading(false); }
  };

  const handleOpenAdd = () => {
    setFormMode('ADD');
    setOriginType('FINAL LINE');
    setCustomOrigin('');
    setMissingPartsList([]);
    setNewCar({ vin: '', model: availableModels[0], color: availableColors[0], origin: 'FINAL LINE', destination: 'FAST REPAIR', observations: '', responsibles: [], missingParts: '' });
    setShowAddModal(true);
  };

  const handleOpenEdit = (car: Vehicle) => {
    if (!canEdit) return;
    setFormMode('EDIT');
    setSelectedCar(car);
    const origins = ['PARKING', 'FINAL LINE'];
    if (origins.includes(car.origin)) {
      setOriginType(car.origin);
      setCustomOrigin('');
    } else {
      setOriginType('OTHERS');
      setCustomOrigin(car.origin);
    }
    setNewCar({ ...car });
    setMissingPartsList(car.missingParts ? car.missingParts.split(', ') : []);
    setShowAddModal(true);
  };

  const handleFinalize = async (vin: string) => {
    if (!confirm("Finalize this unit to AOFF? It will be removed from this view.")) return;
    setIsSaving(true);
    try {
      await db.updateVehicle(vin, { status: 'AOFF', finishedAt: new Date().toISOString() });
      await db.logHistory(vin, 'VEHICLE_FINALIZED', user.fullName, 'Moved to AOFF', 'FAST_REPAIR');
      await refresh();
    } catch (e) { alert("Failed to finalize."); }
    finally { setIsSaving(false); }
  };

  const handleAddPart = () => {
    if (!currentPart.trim()) return;
    setMissingPartsList([...missingPartsList, currentPart.toUpperCase()]);
    setCurrentPart('');
  };

  const handleRemovePart = (index: number) => {
    setMissingPartsList(missingPartsList.filter((_, i) => i !== index));
  };

  const handleAddModel = () => {
    const m = prompt("New model name:");
    if (m && !availableModels.includes(m)) {
        const newList = [...availableModels, m.toUpperCase()];
        setAvailableModels(newList);
        localStorage.setItem('vts_models', JSON.stringify(newList));
    }
  };

  const handleRemoveModel = () => {
    const m = newCar.model;
    if (m && confirm(`Delete model ${m} from database?`)) {
        const newList = availableModels.filter(it => it !== m);
        setAvailableModels(newList);
        setNewCar({...newCar, model: newList[0]});
        localStorage.setItem('vts_models', JSON.stringify(newList));
    }
  };

  const handleAddColor = () => {
    const c = prompt("New color spec:");
    if (c && !availableColors.includes(c)) {
        const newList = [...availableColors, c.toUpperCase()];
        setAvailableColors(newList);
        localStorage.setItem('vts_colors', JSON.stringify(newList));
    }
  };

  const handleRemoveColor = () => {
    const c = newCar.color;
    if (c && confirm(`Delete color ${c} from database?`)) {
        const newList = availableColors.filter(it => it !== c);
        setAvailableColors(newList);
        setNewCar({...newCar, color: newList[0]});
        localStorage.setItem('vts_colors', JSON.stringify(newList));
    }
  };

  const handleSave = async () => {
    const cleanVin = newCar.vin?.trim().toUpperCase() || '';
    if (cleanVin.length !== 17) {
      alert('VIN must be 17 characters.');
      return;
    }

    setIsSaving(true);
    try {
        const finalOrigin = originType === 'OTHERS' ? customOrigin : originType;
        const partsStr = missingPartsList.join(', ');
        
        // Check if manually set to AOFF
        const targetStatus = newCar.destination === 'AOFF' ? 'AOFF' : (newCar.destination === 'OFFLINE' ? 'OFFLINE' : 'FAST REPAIR');

        const payload: Vehicle = {
          vin: cleanVin,
          model: newCar.model || availableModels[0],
          color: newCar.color || availableColors[0],
          origin: finalOrigin || 'FINAL LINE',
          destination: newCar.destination || 'FAST REPAIR',
          status: targetStatus as any,
          observations: newCar.observations || '',
          missingParts: partsStr,
          createdAt: formMode === 'ADD' ? new Date().toISOString() : (newCar.createdAt || new Date().toISOString()),
          createdBy: user.fullName,
          history: [],
          responsibles: newCar.responsibles || []
        };

        if (targetStatus === 'AOFF') {
          payload.finishedAt = new Date().toISOString();
        }
        
        if(formMode === 'ADD') {
            await db.addVehicle(payload);
            await db.logHistory(cleanVin, 'ADD_VEHICLE', user.fullName, `Created Fast Repair entry at ${finalOrigin}. Status: ${targetStatus}`, 'FAST_REPAIR');
        } else {
            await db.updateVehicle(cleanVin, payload);
            await db.logHistory(cleanVin, 'UPDATE_VEHICLE', user.fullName, `Updated record. Status: ${targetStatus}`, 'FAST_REPAIR');
        }
        setShowAddModal(false);
        await refresh();
    } catch (err: any) { 
        alert("Database Error: Could not save vehicle."); 
    } finally { 
        setIsSaving(false); 
    }
  };

  return (
    <div className="flex flex-col h-full gap-6">
      <div className="flex justify-between items-center bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-2xl shrink-0">
        <div className="flex items-center gap-6">
          <button onClick={onBack} className="p-4 bg-slate-800 rounded-2xl hover:bg-slate-700 active:scale-95 transition"><ArrowLeft size={24} /></button>
          <div>
            <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic">Fast Repair</h2>
            <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">Workflow Monitoring</p>
          </div>
        </div>
        <button onClick={handleOpenAdd} className="bg-blue-600 px-8 py-4 rounded-2xl flex items-center gap-2 hover:bg-blue-700 shadow-xl font-black uppercase tracking-widest text-xs">
          <Plus size={18} /> New Unit
        </button>
      </div>

      <div className="flex-1 bg-slate-900/40 rounded-[3rem] border border-slate-800/50 p-8 shadow-2xl overflow-y-auto custom-scrollbar">
        <div className="relative mb-8">
          <Search className="absolute left-6 top-6 text-slate-600" size={24} />
          <input className="w-full bg-slate-950 p-6 pl-16 rounded-[2rem] text-white font-mono border border-slate-800 outline-none focus:border-blue-600 shadow-inner" placeholder="SEARCH VIN..." value={search} onChange={e => setSearch(e.target.value.toUpperCase())} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {vehicles.filter(v => v.vin.includes(search)).map(car => (
            <div key={car.vin} className="group p-8 rounded-[2rem] border-2 bg-slate-900 border-slate-800 hover:border-blue-500 shadow-xl transition-all relative overflow-hidden">
               <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                  <button onClick={() => handleOpenEdit(car)} className="p-2 bg-slate-800 rounded-lg text-blue-500 hover:bg-blue-600 hover:text-white transition"><Edit size={16}/></button>
                  <button onClick={() => handleFinalize(car.vin)} className="p-2 bg-slate-800 rounded-lg text-emerald-500 hover:bg-emerald-600 hover:text-white transition"><CheckSquare size={16}/></button>
               </div>
               <div onClick={() => handleOpenEdit(car)} className="cursor-pointer">
                  <div className="flex justify-between items-start mb-4">
                      <div className="font-mono text-2xl font-black text-white">{car.vin.slice(-8)}</div>
                      <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${car.status === 'OFFLINE' ? 'bg-red-600/20 text-red-500' : 'bg-slate-800 text-slate-500'}`}>{car.status}</span>
                  </div>
                  <p className="text-xs text-slate-500 font-black uppercase tracking-wider">{car.model} | {car.color}</p>
                  <p className="text-[10px] text-slate-600 font-bold uppercase mt-4">From: {car.origin}</p>
                  {car.missingParts && (
                    <div className="mt-4 p-3 bg-red-950/20 border border-red-900/50 rounded-xl">
                       <span className="text-[8px] font-black text-red-500 uppercase block mb-1">Missing Components</span>
                       <p className="text-[9px] text-red-400 font-bold leading-tight">{car.missingParts}</p>
                    </div>
                  )}
                  <div className="mt-4 flex items-center gap-2">
                      <Clock size={12} className="text-slate-700" />
                      <span className="text-[10px] font-mono text-slate-700">{new Date(car.createdAt).toLocaleTimeString()}</span>
                  </div>
               </div>
            </div>
          ))}
          {vehicles.length === 0 && !loading && (
            <div className="col-span-full py-20 text-center opacity-10">
               <Zap size={80} className="mx-auto mb-4" />
               <h3 className="text-3xl font-black uppercase italic">Protocol Clear</h3>
            </div>
          )}
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[150] p-6 backdrop-blur-xl">
           <div className="bg-slate-900 border border-slate-800 p-10 rounded-[3rem] w-full max-w-4xl shadow-2xl space-y-8 animate-in zoom-in-95 duration-200 overflow-y-auto max-h-[90vh] custom-scrollbar">
              <div className="flex justify-between items-center border-b border-slate-800 pb-6">
                 <h3 className="text-3xl font-black text-white uppercase italic">{formMode === 'ADD' ? 'REGISTER UNIT' : 'EDIT UNIT'}</h3>
                 <button onClick={() => setShowAddModal(false)} className="text-slate-500 hover:text-white transition"><X size={32}/></button>
              </div>

              <div className="grid grid-cols-2 gap-10">
                 <div className="space-y-6">
                    <div>
                        <label className="text-[10px] font-black text-slate-500 uppercase mb-2 block ml-2">VIN (17 Digits)</label>
                        <input className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white text-xl font-mono tracking-widest outline-none focus:border-blue-500 shadow-inner uppercase" value={newCar.vin} onChange={e => setNewCar({...newCar, vin: e.target.value.toUpperCase()})} placeholder="VIN..." maxLength={17} />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                       <div>
                          <label className="text-[10px] font-black text-slate-500 uppercase mb-2 block ml-2">Platform Model</label>
                          <div className="flex gap-1">
                             <select className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white font-black uppercase shadow-inner" value={newCar.model} onChange={e => setNewCar({...newCar, model: e.target.value})}>
                                {availableModels.map(m => <option key={m}>{m}</option>)}
                             </select>
                             <div className="flex flex-col gap-1">
                                <button onClick={handleAddModel} className="p-2 bg-slate-800 text-blue-500 rounded-lg hover:bg-slate-700"><Plus size={12}/></button>
                                <button onClick={handleRemoveModel} className="p-2 bg-slate-800 text-red-500 rounded-lg hover:bg-slate-700"><Trash2 size={12}/></button>
                             </div>
                          </div>
                       </div>
                       <div>
                          <label className="text-[10px] font-black text-slate-500 uppercase mb-2 block ml-2">Color Spec</label>
                          <div className="flex gap-1">
                             <select className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white font-black uppercase shadow-inner" value={newCar.color} onChange={e => setNewCar({...newCar, color: e.target.value})}>
                                {availableColors.map(c => <option key={c}>{c}</option>)}
                             </select>
                             <div className="flex flex-col gap-1">
                                <button onClick={handleAddColor} className="p-2 bg-slate-800 text-blue-500 rounded-lg hover:bg-slate-700"><Plus size={12}/></button>
                                <button onClick={handleRemoveColor} className="p-2 bg-slate-800 text-red-500 rounded-lg hover:bg-slate-700"><Trash2 size={12}/></button>
                             </div>
                          </div>
                       </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                       <div>
                          <label className="text-[10px] font-black text-slate-500 uppercase mb-2 block ml-2">Origin</label>
                          <select className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white font-black uppercase shadow-inner" value={originType} onChange={e => setOriginType(e.target.value)}>
                              <option value="PARKING">Parking</option>
                              <option value="FINAL LINE">Final Line</option>
                              <option value="OTHERS">Others</option>
                          </select>
                       </div>
                       {originType === 'OTHERS' ? (
                          <div>
                              <label className="text-[10px] font-black text-slate-500 uppercase mb-2 block ml-2">Specify Origin</label>
                              <input className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white font-black uppercase shadow-inner" value={customOrigin} onChange={e => setCustomOrigin(e.target.value.toUpperCase())} placeholder="Source Node..." />
                          </div>
                       ) : (
                          <div>
                              <label className="text-[10px] font-black text-slate-500 uppercase mb-2 block ml-2">Target Destination</label>
                              <select className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white font-black uppercase shadow-inner" value={newCar.destination} onChange={e => setNewCar({...newCar, destination: e.target.value})}>
                                  {INITIAL_DESTINATIONS.map(d => <option key={d}>{d}</option>)}
                              </select>
                          </div>
                       )}
                    </div>
                    
                    {originType === 'OTHERS' && (
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase mb-2 block ml-2">Target Destination</label>
                            <select className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-white font-black uppercase shadow-inner" value={newCar.destination} onChange={e => setNewCar({...newCar, destination: e.target.value})}>
                                {INITIAL_DESTINATIONS.map(d => <option key={d}>{d}</option>)}
                            </select>
                        </div>
                    )}
                 </div>

                 <div className="space-y-6 flex flex-col">
                    <div className="flex-1 bg-slate-950 border border-slate-800 rounded-[2rem] p-6 shadow-inner space-y-4">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Missing Parts Register</label>
                        <div className="flex gap-2">
                           <input className="flex-1 bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs font-bold text-white uppercase outline-none focus:border-blue-500" value={currentPart} onChange={e => setCurrentPart(e.target.value)} placeholder="Enter Part Name..." onKeyDown={e => e.key === 'Enter' && handleAddPart()} />
                           <button onClick={handleAddPart} className="p-3 bg-blue-600 rounded-xl text-white shadow-lg"><Plus size={18}/></button>
                        </div>
                        <div className="space-y-2 max-h-48 overflow-auto custom-scrollbar">
                           {missingPartsList.map((p, i) => (
                              <div key={i} className="flex justify-between items-center bg-slate-900 p-3 rounded-xl border border-slate-800 group transition hover:border-red-500/50">
                                 <span className="text-[10px] font-black uppercase text-slate-400 italic">{p}</span>
                                 <button onClick={() => handleRemovePart(i)} className="text-red-500 opacity-0 group-hover:opacity-100 transition"><Trash2 size={16}/></button>
                              </div>
                           ))}
                        </div>
                    </div>

                    <textarea className="w-full bg-slate-950 border border-slate-800 rounded-[2rem] p-6 text-white h-32 resize-none outline-none focus:border-blue-600 shadow-inner text-sm" value={newCar.observations} onChange={e => setNewCar({...newCar, observations: e.target.value})} placeholder="Technical operator notes..."></textarea>
                 </div>
              </div>

              <div className="flex gap-4 pt-6 border-t border-slate-800">
                 <button onClick={() => setShowAddModal(false)} className="flex-1 py-6 bg-slate-800 rounded-3xl font-black text-slate-500 uppercase tracking-widest">Cancel Protocol</button>
                 <button onClick={handleSave} disabled={isSaving || (newCar.vin?.length || 0) < 17} className="flex-[2] bg-blue-600 py-6 rounded-3xl font-black text-lg text-white shadow-2xl hover:bg-blue-700 transition flex items-center justify-center gap-3 uppercase tracking-widest disabled:opacity-20">
                   {isSaving ? <Loader2 className="animate-spin" /> : 'Confirm Registration'}
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
