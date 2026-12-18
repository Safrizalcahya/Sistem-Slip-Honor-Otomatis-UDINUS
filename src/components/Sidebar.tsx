import React from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarClock,
  Calculator,
  FileCheck2,
  History,
  Settings,
  Sheet,
  BookOpen,
  X,
} from 'lucide-react';
import { NavTab, UserRole } from '../types';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  userRole: UserRole;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  anomalyCount: number;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'dosen', label: 'Data Dosen', icon: Users },
  { id: 'penugasan', label: 'Data Penugasan', icon: CalendarClock },
  { id: 'rekap', label: 'Rekap Honor', icon: Calculator },
  { id: 'pratinjau', label: 'Pratinjau Slip', icon: FileCheck2 },
  { id: 'riwayat', label: 'Riwayat Slip', icon: History },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
  { id: 'integrasi', label: 'Integrasi Spreadsheet', icon: Sheet },
  { id: 'panduan', label: 'Panduan Penggunaan', icon: BookOpen },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  userRole,
  isOpenMobile,
  onCloseMobile,
  anomalyCount,
}) => {
  const content = (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col h-full shrink-0">
      {/* Brand Lockup */}
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#114D91] flex items-center justify-center border-2 border-[#F3BC45] shrink-0">
            <span className="text-white font-display font-extrabold text-xs">UDN</span>
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-slate-900 truncate">
              Slip Honor UDINUS
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Administrasi Fakultas
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#114D91] text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#F3BC45]' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'dosen' && anomalyCount > 0 && (
                <span
                  className={`font-mono tabular-nums text-[11px] font-semibold ${
                    isActive ? 'text-[#F3BC45]' : 'text-amber-700'
                  }`}
                >
                  {anomalyCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Role & Security Footnote */}
      <div className="px-4 py-3.5 border-t border-slate-200 bg-slate-50 text-xs">
        <div className="flex items-center justify-between text-slate-700 font-medium mb-1">
          <span>Hak Akses Aktif</span>
          <span className="font-mono text-[11px] text-[#114D91] font-semibold">{userRole}</span>
        </div>
        <p className="text-[11px] text-slate-500">
          Mode Baca Sumber: Read-Only
        </p>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full">{content}</div>
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
