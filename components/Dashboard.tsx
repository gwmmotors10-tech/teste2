
import React from 'react';
import { User } from '../types';
import { 
  Car, 
  ParkingSquare, 
  Zap, 
  Wrench, 
  History as HistoryIcon, 
  Package, 
  BarChart3, 
  ShieldCheck,
  Lock,
  MonitorPlay,
  ArrowRight
} from 'lucide-react';

interface DashboardProps {
  user: User;
  onNavigate: (view: string) => void;
}

const MENU_ITEMS = [
  { id: 'BOX_REPAIR', title: 'Box Repair', sub: '(盒子维修)', icon: Wrench, perm: 'Box repair', color: 'bg-blue-600 shadow-blue-500/20' },
  { id: 'PARKING', title: 'Parking', sub: '(停车处)', icon: ParkingSquare, perm: 'Parking', color: 'bg-indigo-600 shadow-indigo-500/20' },
  { id: 'FAST_REPAIR', title: 'Fast Repair', sub: '(快速维修)', icon: Zap, perm: 'FAST REPAIR', color: 'bg-yellow-600 shadow-yellow-500/20' },
  { id: 'REWORKERS', title: 'Reworkers', sub: '(返工人员)', icon: Car, perm: 'REWORKERS', color: 'bg-emerald-600 shadow-emerald-500/20' },
  { id: 'HISTORY', title: 'History', sub: '(历史记录)', icon: HistoryIcon, perm: 'HISTORY', color: 'bg-slate-600 shadow-slate-500/20' },
  { id: 'SUPPLY_PARTS', title: 'Supply Parts', sub: '(零件供应)', icon: Package, perm: 'SUPPLY PARTS', color: 'bg-cyan-600 shadow-cyan-500/20' },
  { id: 'KPI', title: 'KPI', sub: '(关键绩效指标)', icon: BarChart3, perm: 'KPI', color: 'bg-purple-600 shadow-purple-500/20' },
  { id: 'ANDON', title: 'Andon Board', sub: '(安灯系统)', icon: MonitorPlay, perm: 'ANDON', color: 'bg-orange-600 shadow-orange-500/20' },
  { id: 'USER_MANAGEMENT', title: 'System Nodes', sub: '(权限管理)', icon: ShieldCheck, perm: 'USER PERMISSION MANAGEMENT', color: 'bg-rose-600 shadow-rose-500/20' },
];

export default function Dashboard({ user, onNavigate }: DashboardProps) {
  
  const hasPermission = (perm: string) => {
    if (user.role === 'Admin') return true;
    if (user.permissions.includes('ALL')) return true;
    return user.permissions.includes(perm);
  };

  return (
    <div className="space-y-12 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-l-4 border-blue-600 pl-6">
        <div className="space-y-1">
          <h2 className="text-5xl font-black text-white tracking-tighter uppercase leading-none">Main <span className="text-blue-500">Menu</span></h2>
          <p className="text-slate-500 font-black text-xs uppercase tracking-[0.2em] pt-1">GWM Vehicle Traceability System</p>
        </div>
        <div className="bg-slate-900/50 p-4 rounded-3xl border border-slate-800 shadow-xl hidden lg:block">
           <div className="flex items-center gap-4">
              <div className="text-right">
                <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest block">System Status</span>
                <span className="text-green-500 font-black text-xs uppercase flex items-center gap-1"><div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div> Online & Secured</span>
              </div>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {MENU_ITEMS.map((item, index) => {
          const allowed = hasPermission(item.perm);
          const Icon = item.icon;

          if (!allowed && item.id !== 'USER_MANAGEMENT') return null;
          if (!allowed && item.id === 'USER_MANAGEMENT' && user.role !== 'Admin') return null;

          return (
            <button
              key={item.id}
              onClick={() => allowed && onNavigate(item.id)}
              className={`
                group relative flex flex-col p-8 rounded-[2rem] border transition-all duration-300 overflow-hidden text-left
                ${allowed 
                  ? 'bg-slate-900 border-slate-800 hover:border-blue-500 hover:bg-slate-800 shadow-2xl hover:-translate-y-2 cursor-pointer' 
                  : 'bg-slate-950 border-slate-900 opacity-40 cursor-not-allowed'}
              `}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <div className="absolute -right-8 -bottom-8 opacity-[0.03] group-hover:opacity-[0.07] transition-all duration-500 transform group-hover:scale-125">
                 <Icon size={180} />
              </div>

              <div className={`w-14 h-14 rounded-2xl mb-6 flex items-center justify-center text-white shadow-2xl transition-transform group-hover:rotate-6 ${allowed ? item.color : 'bg-slate-800'}`}>
                {allowed ? <Icon size={28} strokeWidth={2.5} /> : <Lock size={28} strokeWidth={2.5} />}
              </div>

              <div className="space-y-1 relative z-10">
                <h3 className="text-2xl font-black text-white tracking-tighter uppercase">{item.title}</h3>
                <span className="text-xs text-slate-500 font-bold tracking-widest uppercase block">{item.sub}</span>
              </div>
              
              {allowed && (
                <div className="mt-8 flex items-center gap-2 text-blue-500 font-black text-[10px] uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                   Access Module <ArrowRight size={14} strokeWidth={3} />
                </div>
              )}

              {!allowed && (
                <div className="mt-8 text-slate-700 font-black text-[10px] uppercase tracking-widest">
                   Access Restricted
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
