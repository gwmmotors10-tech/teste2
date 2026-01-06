
import React, { useState, useEffect, useMemo } from 'react';
import { User, ParkingSpot, SHOPS } from '../types';
import { db } from '../services/supabase';
import { Search, ArrowLeft, Plus, Minus, Edit3, MapPin, Trash2, Megaphone, Settings, Clock, Loader2, Package, X, Star, ShieldCheck, Download, Move, ChevronUp, ChevronDown } from 'lucide-react';

interface BoxRepairProps {
  user: User;
  onBack: () => void;
  mode?: 'BOX_REPAIR' | 'PARKING';
}

export default function BoxRepair({ user, onBack, mode = 'BOX_REPAIR' }: BoxRepairProps) {
  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchVin, setSearchVin] = useState('');
  const [highlightedSpotId, setHighlightedSpotId] = useState<string | null>(null);
  const [selectedSpot, setSelectedSpot] = useState<ParkingSpot | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isMoveMode, setIsMoveMode] = useState(false);
  const [isManageLayout, setIsManageLayout] = useState(false);
  
  const [allocationForm, setAllocationForm] = useState({ 
    vin: '', 
    shop: SHOPS[0], 
    observations: '', 
    missingParts: [] as string[],
    currentPart: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canEdit = user.role === 'Admin' || user.permissions.includes('EDIT_INFORMATION');
  const canPriority = user.role === 'Admin' || user.permissions.includes('SET_PRIORITY');
  const canQuality = user.role === 'Admin' || user.permissions.includes('CALL_QUALITY');
  const canMove = user.role === 'Admin' || user.permissions.includes('MOVE_VEHICLE');
  const canManageLayout = user.role === 'Admin' || user.permissions.includes('MANAGE_LAYOUT');

  useEffect(() => {
    loadSpots();
    const interval = setInterval(loadSpots, 5000);
    return () => clearInterval(interval);
  }, [mode]);

  const loadSpots = async () => {
    try {
      const data = await db.getSpots(mode);
      setSpots(data);
      setLoading(false);
    } catch (error) {
      console.error("Error loading spots:", error);
    }
  };

  const handleSearch = () => {
    if (!searchVin) return;
    const found = spots.find(s => s.vin && (s.vin.includes(searchVin) || s.vin.endsWith(searchVin)));
    if (found) {
      setHighlightedSpotId(found.id);
      setTimeout(() => setHighlightedSpotId(null), 8000);
      const element = document.getElementById(`spot-${found.id}`);
      if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSpotClick = (spot: ParkingSpot) => {
    if (user.role === 'Visitor' || isSubmitting || isManageLayout) return;

    if (isMoveMode && selectedSpot) {
      if (spot.vin) {
        alert("Target spot is occupied.");
        return;
      }
      if (confirm(`Move VIN ${selectedSpot.vin} from ${selectedSpot.id} to ${spot.id}?`)) {
        setIsSubmitting(true);
        db.moveCar(selectedSpot.id, spot.id, user.fullName)
          .then(() => {
            setSelectedSpot(null);
            setIsMoveMode(false);
            loadSpots();
          })
          .catch(e => {
            console.error("Move error:", e);
            const msg = e.message || (typeof e === 'object' ? JSON.stringify(e) : String(e));
            alert("Failed to move unit: " + msg);
          })
          .finally(() => setIsSubmitting(false));
      }
      return;
    }

    setAllocationForm({ 
      vin: spot.vin || '', 
      shop: spot.shop || SHOPS[0], 
      observations: spot.observations || '', 
      missingParts: spot.missingParts ? spot.missingParts.split(', ') : [],
      currentPart: ''
    });
    setIsEditMode(!!spot.vin);
    setSelectedSpot(spot);
  };

  const handleAddPart = () => {
    if (!allocationForm.currentPart.trim()) return;
    setAllocationForm({
      ...allocationForm,
      missingParts: [...allocationForm.missingParts, allocationForm.currentPart.toUpperCase()],
      currentPart: ''
    });
  };

  const handleRemovePart = (index: number) => {
    setAllocationForm({
      ...allocationForm,
      missingParts: allocationForm.missingParts.filter((_, i) => i !== index)
    });
  };

  const handleAllocate = async () => {
    if (!selectedSpot || isSubmitting) return;
    
    const cleanVin = allocationForm.vin.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    
    if (cleanVin.length !== 17) {
      alert("VIN must be exactly 17 alphanumeric characters.");
      return;
    }
    
    setIsSubmitting(true);
    try {
      const partsStr = allocationForm.missingParts.join(', ');
      
      const updatePayload: Partial<ParkingSpot> = { 
        vin: cleanVin, 
        allocatedBy: user.fullName, 
        allocatedAt: isEditMode && selectedSpot.allocatedAt ? selectedSpot.allocatedAt : new Date().toISOString(), 
        shop: allocationForm.shop,
        observations: allocationForm.observations,
        missingParts: partsStr,
        missingPartsFinalized: false,
        waitingParts: allocationForm.missingParts.length > 0
      };

      await db.updateSpot(selectedSpot.id, updatePayload);
      
      try {
        await db.logHistory(cleanVin, isEditMode ? 'UPDATE_METADATA' : 'ALLOCATION', user.fullName, `Allocated to ${selectedSpot.id}. Node: ${mode}`, mode);
      } catch (logErr) {
        console.warn("History log failed but update succeeded:", logErr);
      }
      
      setSelectedSpot(null);
      await loadSpots();
      
    } catch (err: any) {
      console.error("Allocation protocol failure:", err);
      const errorMessage = err.message || (typeof err === 'object' ? JSON.stringify(err) : String(err));
      alert(`SYSTEM CRITICAL: Allocation Protocol Failure\n\nDetails: ${errorMessage}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePriority = async () => {
    if (!selectedSpot || !canPriority || isSubmitting) return;
    setIsSubmitting(true);
    try {
        const newState = !selectedSpot.priority;
        await db.updateSpot(selectedSpot.id, { priority: newState });
        await db.logHistory(selectedSpot.vin || 'N/A', 'PRIORITY_TOGGLE', user.fullName, `Priority set to ${newState}`, mode);
        setSelectedSpot(null);
        await loadSpots();
    } catch (err: any) {
        alert("Priority toggle failed: " + (err.message || JSON.stringify(err)));
    } finally {
        setIsSubmitting(false);
    }
  };

  const handleToggleQuality = async () => {
    if (!selectedSpot || !canQuality || isSubmitting) return;
    setIsSubmitting(true);
    try {
        const newState = !selectedSpot.callQuality;
        await db.updateSpot(selectedSpot.id, { callQuality: newState });
        await db.logHistory(selectedSpot.vin || 'N/A', 'QUALITY_CALL', user.fullName, `Quality protocol: ${newState}`, mode);
        setSelectedSpot(null);
        await loadSpots();
    } catch (err: any) {
        alert("Quality call toggle failed: " + (err.message || JSON.stringify(err)));
    } finally {
        setIsSubmitting(false);
    }
  };

  const handleDeallocate = async (spotId?: string, vin?: string) => {
    const targetSpotId = spotId || selectedSpot?.id;
    const targetVin = vin || selectedSpot?.vin;

    if (!targetSpotId || !targetVin || isSubmitting) return;
    if (!confirm(`Finalize removal and clear node spot ${targetSpotId}?`)) return;
    
    setIsSubmitting(true);
    try {
      await db.updateSpot(targetSpotId, { 
        vin: null, 
        allocatedBy: null, 
        allocatedAt: null, 
        shop: null, 
        waitingParts: false, 
        priority: false, 
        callQuality: false, 
        observations: '', 
        missingParts: '', 
        missingPartsFinalized: false 
      });
      await db.logHistory(targetVin, 'DEALLOCATION', user.fullName, `Spot ${targetSpotId} cleared`, mode);
      setSelectedSpot(null);
      await loadSpots();
    } catch (err: any) {
      alert("Deallocation failed: " + (err.message || JSON.stringify(err)));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddLane = async () => {
    const name = prompt("New Lane Name (Protocol):");
    if (!name) return;
    const count = parseInt(prompt("Initial Capacity (Spots):", "10") || "10");
    try {
      await db.addNewLane(mode, name.toUpperCase(), count);
      loadSpots();
    } catch (e: any) { alert("Failed to add lane: " + e.message); }
  };

  const handleDeleteLane = async (lane: string) => {
    if (confirm(`CRITICAL: Remove Lane ${lane} and all child nodes?`)) {
        try {
          await db.deleteLane(mode, lane);
          loadSpots();
        } catch (e: any) { alert("Failed to delete lane: " + e.message); }
    }
  };

  const handleExportOccupied = () => {
    const occupied = spots.filter(s => s.vin);
    if (occupied.length === 0) {
      alert("No occupied nodes to export.");
      return;
    }
    const dataToExport = occupied.map(s => ({
      'Lane': s.lane,
      'Spot Number': s.number,
      'VIN Number': s.vin,
      'Responsible': s.allocatedBy,
      'Workshop Node': s.shop,
      'Allocation Date/Time': s.allocatedAt ? new Date(s.allocatedAt).toLocaleString() : '',
      'Missing Parts': s.missingParts || 'None',
      'Observations': s.observations || ''
    }));
    db.exportData(dataToExport, `${mode}_Occupied_Protocol`);
  };

  const lanes = useMemo(() => {
    const grouped: Record<string, ParkingSpot[]> = {};
    spots.forEach(spot => {
      if (!grouped[spot.lane]) grouped[spot.lane] = [];
      grouped[spot.lane].push(spot);
    });
    return grouped;
  }, [spots]);

  return (
    <div className="flex flex-col h-full gap-6">
      <div className="flex justify-between items-center bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-2xl shrink-0">
        <div className="flex items-center gap-6">
          <button onClick={onBack} className="p-4 bg-slate-800 rounded-2xl hover:bg-slate-700 active:scale-95 transition"><ArrowLeft size={24} /></button>
          <div>
            <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic">{mode === 'BOX_REPAIR' ? 'Box Repair' : 'Parking'}</h2>
            <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">Topology Interface</p>
          </div>
        </div>
        <div className="flex gap-4">
           <button onClick={handleExportOccupied} className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl flex items-center gap-2 transition active:scale-95">
              <Download size={20} /> Export
           </button>

           <div className="flex bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-inner">
             <input type="text" placeholder="VIN..." className="bg-transparent px-6 py-4 outline-none w-48 text-xs font-mono font-bold text-white uppercase" value={searchVin} onChange={e => setSearchVin(e.target.value)} />
             <button onClick={handleSearch} className="px-6 bg-blue-600 hover:bg-blue-700 text-white transition"><Search size={20} /></button>
           </div>
           
           {canManageLayout && (
             <button onClick={() => setIsManageLayout(!isManageLayout)} className={`p-4 rounded-2xl transition flex items-center gap-2 font-black uppercase text-xs tracking-widest ${isManageLayout ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
                <Settings size={20} /> Layout
             </button>
           )}

           {isMoveMode && (
             <button onClick={() => {setIsMoveMode(false); setSelectedSpot(null);}} className="bg-red-600 px-6 py-2 rounded-2xl font-black uppercase text-[10px] shadow-lg animate-pulse">Cancel Relocation</button>
           )}
        </div>
      </div>

      {isManageLayout && (
        <div className="bg-blue-900/10 border border-blue-500/50 p-6 rounded-3xl flex items-center justify-between shadow-lg">
           <h3 className="text-blue-400 font-black uppercase tracking-widest text-sm">System Layout Designer</h3>
           <button onClick={handleAddLane} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-black uppercase text-xs shadow-xl transition flex items-center gap-2">
              <Plus size={18}/> New Lane Node
           </button>
        </div>
      )}

      <div className="flex-1 bg-slate-900/40 rounded-[3rem] border border-slate-800/50 p-8 shadow-2xl overflow-y-auto custom-scrollbar">
          <div className="flex flex-col gap-12 min-w-[1200px]">
            {Object.keys(lanes).sort().map(lane => (
              <div key={lane} className="flex flex-col gap-4">
                 <div className="flex items-center gap-6">
                    <div className="bg-blue-600 text-white font-black px-10 py-2 rounded-2xl shadow-xl italic tracking-tighter uppercase text-lg w-fit">LANE {lane}</div>
                    {isManageLayout && (
                      <div className="flex gap-2">
                         <button onClick={() => handleDeleteLane(lane)} className="p-2 bg-slate-800 text-red-500 rounded-lg hover:bg-slate-700 transition"><Trash2 size={16}/></button>
                         <button onClick={() => db.addSpotToLane(mode, lane).then(loadSpots)} className="p-2 bg-slate-800 text-emerald-500 rounded-lg hover:bg-slate-700 transition"><ChevronUp size={16}/></button>
                         <button onClick={() => db.removeSpotFromLane(mode, lane).then(loadSpots)} className="p-2 bg-slate-800 text-orange-500 rounded-lg hover:bg-slate-700 transition"><ChevronDown size={16}/></button>
                      </div>
                    )}
                 </div>
                 <div className="grid grid-cols-10 gap-3">
                    {lanes[lane].map(spot => (
                      <div key={spot.id} id={`spot-${spot.id}`} onClick={() => handleSpotClick(spot)} className={`group relative aspect-[3/4] border-2 flex flex-col p-3 cursor-pointer transition-all duration-300 rounded-[1.5rem] ${spot.callQuality ? 'animate-blink-green-neon bg-green-950/20' : spot.priority ? 'animate-blink-red-neon shadow-xl' : spot.vin ? 'bg-slate-900 border-red-900/50 shadow-lg' : 'bg-slate-950 border-slate-800 hover:border-slate-700'} ${highlightedSpotId === spot.id ? 'ring-4 ring-white scale-105 z-10' : ''} ${isMoveMode && !spot.vin ? 'ring-2 ring-emerald-500 ring-dashed scale-105 bg-emerald-500/5' : ''}`}>
                         
                         {/* Deallocate Quick Button */}
                         {spot.vin && !isMoveMode && (
                           <button 
                             onClick={(e) => {
                               e.stopPropagation();
                               handleDeallocate(spot.id, spot.vin!);
                             }} 
                             className="absolute top-2 right-2 w-6 h-6 bg-red-600 rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-20 hover:bg-red-700 active:scale-90"
                             title="Quick Deallocate"
                           >
                              <X size={14} strokeWidth={4} />
                           </button>
                         )}

                         <div className="text-[10px] font-black text-slate-600 mb-2 uppercase">{spot.number}</div>
                         {spot.vin ? (
                           <div className="flex-1 flex flex-col justify-center items-center gap-2">
                              <div className="text-[11px] font-black bg-slate-950 px-2 py-1 rounded-lg text-white font-mono">{spot.vin.slice(-6)}</div>
                              <div className="text-[8px] font-black text-blue-500 uppercase bg-blue-500/10 px-2 py-1 rounded-full">{spot.shop}</div>
                           </div>
                         ) : <div className="flex-1 flex items-center justify-center opacity-5"><MapPin size={20} /></div>}
                         {isMoveMode && !spot.vin && <div className="absolute inset-0 flex items-center justify-center text-emerald-500 font-black text-[10px] uppercase text-center p-4">Move Unit Here</div>}
                      </div>
                    ))}
                 </div>
              </div>
            ))}
          </div>
      </div>

      {selectedSpot && !isMoveMode && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[100] backdrop-blur-xl p-6">
          <div className="bg-slate-900 border border-slate-800 p-10 rounded-[3rem] w-full max-w-2xl shadow-2xl space-y-8 overflow-y-auto max-h-[90vh] custom-scrollbar">
            <div className="flex justify-between items-center border-b border-slate-800 pb-6">
                <div>
                  <h3 className="text-3xl font-black text-white uppercase italic tracking-tighter">{isEditMode ? 'MANAGE' : 'INITIAL'} {selectedSpot.id}</h3>
                  {isEditMode && <p className="text-slate-500 font-bold text-[10px] uppercase mt-1">Allocated By: {selectedSpot.allocatedBy}</p>}
                </div>
                <button onClick={() => setSelectedSpot(null)} className="text-slate-500 hover:text-red-400 transition"><X size={32}/></button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                 <div>
                     <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1 block">VIN Number</label>
                     <input className="w-full bg-slate-950 border border-slate-800 rounded-[1.5rem] p-4 text-white text-xl font-mono tracking-widest outline-none focus:border-blue-500 shadow-inner uppercase" value={allocationForm.vin} onChange={e => setAllocationForm({...allocationForm, vin: e.target.value.toUpperCase()})} placeholder="17 DIGITS..." maxLength={17} />
                 </div>
                 <div>
                     <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1 block">Workshop Node</label>
                     <select className="w-full bg-slate-950 border border-slate-800 rounded-[1.5rem] p-4 text-white font-black uppercase outline-none focus:border-blue-500 shadow-inner" value={allocationForm.shop} onChange={e => setAllocationForm({...allocationForm, shop: e.target.value})}>
                        {SHOPS.map(s => <option key={s}>{s}</option>)}
                     </select>
                 </div>
                 <div>
                     <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1 block">Tech Observations</label>
                     <textarea className="w-full bg-slate-950 border border-slate-800 rounded-[1.5rem] p-4 text-white h-24 outline-none focus:border-blue-500 shadow-inner text-sm" value={allocationForm.observations} onChange={e => setAllocationForm({...allocationForm, observations: e.target.value})} placeholder="Input details..."></textarea>
                 </div>
              </div>

              <div className="space-y-6 flex flex-col">
                 <div className="flex-1 bg-slate-950 border border-slate-800 rounded-[2rem] p-6 space-y-4 shadow-inner">
                    <h4 className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Part Shortage Manifest</h4>
                    <div className="flex gap-2">
                       <input className="flex-1 bg-slate-900 border border-slate-800 rounded-xl p-2 text-xs font-bold text-white uppercase outline-none" value={allocationForm.currentPart} onChange={e => setAllocationForm({...allocationForm, currentPart: e.target.value})} placeholder="Part Name" onKeyDown={e => e.key === 'Enter' && handleAddPart()} />
                       <button onClick={handleAddPart} className="p-2 bg-blue-600 rounded-xl text-white"><Plus size={18}/></button>
                    </div>
                    <div className="space-y-2 max-h-40 overflow-auto custom-scrollbar">
                       {allocationForm.missingParts.map((p, i) => (
                          <div key={i} className="flex justify-between items-center bg-slate-900 p-2 rounded-lg border border-slate-800">
                             <span className="text-[9px] font-black uppercase text-slate-300">{p}</span>
                             <button onClick={() => handleRemovePart(i)} className="text-red-500"><Trash2 size={14}/></button>
                          </div>
                       ))}
                    </div>
                 </div>

                 {isEditMode && (
                   <div className="grid grid-cols-2 gap-3">
                      <button onClick={handleToggleQuality} className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition ${selectedSpot.callQuality ? 'bg-emerald-600 border-emerald-400 text-white animate-pulse' : 'bg-slate-950 border-slate-800 text-slate-600 hover:text-emerald-500'}`} disabled={!canQuality}>
                        <Megaphone size={18}/><span className="text-[8px] font-black uppercase mt-1">Quality</span>
                      </button>
                      <button onClick={handleTogglePriority} className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition ${selectedSpot.priority ? 'bg-red-600 border-red-400 text-white shadow-xl' : 'bg-slate-950 border-slate-800 text-slate-600 hover:text-red-500'}`} disabled={!canPriority}>
                        <Star size={18}/><span className="text-[8px] font-black uppercase mt-1">Priority</span>
                      </button>
                      <button onClick={() => setIsMoveMode(true)} className="flex flex-col items-center justify-center p-3 rounded-2xl border bg-slate-950 border-slate-800 text-slate-600 hover:text-indigo-500 transition" disabled={!canMove}>
                        <Move size={18}/><span className="text-[8px] font-black uppercase mt-1">Relocate</span>
                      </button>
                      <button onClick={() => handleDeallocate()} className="flex flex-col items-center justify-center p-3 rounded-2xl border bg-slate-950 border-slate-800 text-slate-600 hover:text-red-600 transition">
                        <Trash2 size={18}/><span className="text-[8px] font-black uppercase mt-1">Clear</span>
                      </button>
                   </div>
                 )}
              </div>
            </div>

            <div className="flex gap-4 pt-6 border-t border-slate-800">
               <button onClick={() => setSelectedSpot(null)} className="flex-1 py-4 bg-slate-800 rounded-2xl font-black text-slate-500 uppercase tracking-widest transition">Close</button>
               {isEditMode && (
                 <button onClick={() => handleDeallocate()} disabled={isSubmitting} className="flex-1 bg-red-600 py-4 rounded-2xl font-black text-white shadow-2xl hover:bg-red-700 transition disabled:opacity-20 uppercase tracking-widest flex items-center justify-center gap-3">
                   {isSubmitting ? <Loader2 className="animate-spin" /> : 'Deallocate Unit'}
                 </button>
               )}
               <button onClick={handleAllocate} disabled={allocationForm.vin.length < 17 || isSubmitting} className={`flex-[2] bg-blue-600 py-4 rounded-2xl font-black text-lg text-white shadow-2xl hover:bg-blue-700 transition disabled:opacity-20 uppercase tracking-widest flex items-center justify-center gap-3`}>
                 {isSubmitting ? <Loader2 className="animate-spin" /> : (isEditMode ? 'Update Metadata' : 'Execute Protocol')}
               </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
