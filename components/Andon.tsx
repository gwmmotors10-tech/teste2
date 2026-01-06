
import React, { useState, useEffect, useMemo } from 'react';
import { ProductionBatch, LineMessage } from '../types';
import { db } from '../services/supabase';
import { ArrowLeft, Megaphone, ChevronRight } from 'lucide-react';

interface Props {
  user?: any;
  onBack: () => void;
}

export default function Andon({ onBack }: Props) {
  const [batches, setBatches] = useState<ProductionBatch[]>([]);
  const [lineMessages, setLineMessages] = useState<LineMessage[]>([]);

  useEffect(() => {
    const fetchData = async () => {
        const [b, lm] = await Promise.all([db.getBatches(), db.getLineMessages()]);
        setBatches(b);
        setLineMessages(lm);
    };
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const activeMessages = useMemo(() => {
    return lineMessages.filter(m => {
        if (!m.message || m.message.trim() === '') return false;
        if (!m.expiresAt) return true;
        return new Date(m.expiresAt).getTime() > Date.now();
    });
  }, [lineMessages]);

  const renderBatchCard = (line: 'B-Line' | 'P-Line', colorTheme: 'green' | 'blue') => {
      const active = batches.find(b => b.line === line && b.status === 'ACTIVE');
      const upcoming = batches
        .filter(b => b.line === line && b.status === 'UPCOMING')
        .sort((a,b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];

      const textClass = colorTheme === 'green' ? 'text-green-500' : 'text-blue-500';
      const themeClass = colorTheme === 'green' ? 'border-green-500 shadow-green-900/30' : 'border-blue-500 shadow-blue-900/30';

      return (
        <div className={`rounded-[3rem] border-4 shadow-2xl bg-slate-900 p-6 flex flex-col h-full ${themeClass} overflow-hidden animate-in zoom-in-95 duration-700`}>
            <h3 className={`text-6xl font-black mb-4 ${textClass} tracking-tighter uppercase italic drop-shadow-2xl`}>{line}</h3>
            
            <div className="flex-1 flex flex-col gap-4 min-h-0">
                <div className="bg-slate-950/50 p-6 rounded-[2.5rem] border border-slate-800 shadow-inner flex flex-col flex-1 min-h-0">
                    <div className="text-slate-600 text-xs font-black mb-2 uppercase tracking-[0.4em]">Active Batch</div>
                    {active ? (
                        <div className="flex flex-col flex-1 min-h-0">
                            <div className="flex justify-between items-end border-b border-slate-800 pb-2 mb-4">
                                <div className="text-white text-5xl font-black tracking-tighter truncate max-w-[65%] uppercase leading-none italic">{active.name}</div>
                                <div className={`text-8xl font-mono font-black ${textClass} leading-none tracking-tighter`}>{active.totalQty}</div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 overflow-y-auto flex-1 pr-2 custom-scrollbar">
                                {Object.entries(active.colors).filter(([_,v]) => (v as number) > 0).map(([k,v]) => (
                                    <div key={k} className="bg-slate-900 p-6 rounded-[1.5rem] border border-slate-800 flex justify-between items-center shadow-lg">
                                        <span className="text-xl font-black text-slate-500 uppercase tracking-tighter truncate max-w-[120px]">{k}</span>
                                        <span className="text-5xl font-mono font-black text-white leading-none">{v}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center text-slate-800 text-6xl font-black italic tracking-widest opacity-10 uppercase">Standby</div>
                    )}
                </div>

                {upcoming && (
                    <div className="bg-slate-800/10 p-6 rounded-[2.5rem] border border-slate-800/50 border-dashed h-[35%] shrink-0 flex flex-col transition hover:bg-slate-800/20 overflow-hidden">
                        <div className="text-slate-600 text-[10px] font-black mb-2 uppercase flex items-center gap-2 tracking-widest">
                           <ChevronRight size={16} /> Next Batch (下一批)
                        </div>
                        <div className="flex justify-between items-center mb-2">
                            <div className="text-slate-300 text-3xl font-black truncate uppercase italic leading-none">{upcoming.name}</div>
                            <div className="text-5xl font-mono text-slate-500 font-black leading-none">{upcoming.totalQty}</div>
                        </div>
                        <div className="grid grid-cols-4 gap-2 flex-1 overflow-hidden pb-1">
                           {Object.entries(upcoming.colors).filter(([_,v]) => (v as number) > 0).slice(0, 8).map(([k, v]) => (
                             <div key={k} className="bg-slate-950/40 px-3 py-1 rounded-xl border border-slate-800 flex flex-col items-center justify-center">
                                <span className="text-[8px] text-slate-600 font-black uppercase truncate w-full text-center">{k}</span>
                                <span className="text-xl font-mono font-bold text-slate-400">{v}</span>
                             </div>
                           ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
      );
  };

  return (
    <div className="h-screen w-screen bg-slate-950 p-6 overflow-hidden fixed inset-0 z-[100] flex flex-col">
       <div className="flex items-center gap-8 mb-6 shrink-0">
            <button onClick={onBack} className="p-4 bg-slate-800 rounded-2xl hover:bg-slate-700 shadow-2xl transition active:scale-95"><ArrowLeft size={32} /></button>
            <h2 className="text-6xl font-black tracking-tighter text-white uppercase italic leading-none">Andon Monitoring</h2>
       </div>

       {activeMessages.length > 0 && (
           <div className="mb-6 h-28 bg-slate-950 border-[8px] border-red-600 shadow-[0_0_100px_rgba(239,68,68,0.3)] rounded-[3rem] flex items-center overflow-hidden shrink-0 animate-pulse">
               <div className="bg-red-600 text-white h-full flex items-center px-16 gap-8 font-black text-5xl italic z-20 shadow-[30px_0_40px_rgba(0,0,0,0.5)]">
                  <Megaphone size={56} className="animate-bounce" /> ALERT
               </div>
               <div className="flex-1 flex items-center justify-center px-16 overflow-hidden">
                   <div className="whitespace-nowrap animate-[marquee_25s_linear_infinite]">
                      <span className="text-red-600 font-black text-7xl uppercase tracking-tighter drop-shadow-xl mr-[100%]">
                          {activeMessages[0].message}
                      </span>
                   </div>
               </div>
           </div>
       )}

       <div className="flex-1 grid grid-cols-2 gap-6 min-h-0 pb-4">
          {renderBatchCard('B-Line', 'green')}
          {renderBatchCard('P-Line', 'blue')}
       </div>
    </div>
  );
}
