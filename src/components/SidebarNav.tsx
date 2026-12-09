import { useState } from 'react';
import {
  BarChart3,
  Calculator,
  ClipboardEdit,
  FileDown,
  FileSpreadsheet,
  History,
  Home,
  KeyRound,
  LayoutDashboard,
  Menu,
  PlusCircle,
  Settings,
  TableProperties,
  Wallet,
  X,
} from 'lucide-react';
import type { AppView } from '../types';

interface SidebarNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  teacherLoginId: string;
}

export const SIDEBAR_ITEMS: Array<{
  id: AppView;
  label: string;
  shortLabel: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', Icon: LayoutDashboard },
  { id: 'structure', label: 'My Salary Structure', shortLabel: 'Salary', Icon: Calculator },
  { id: 'entry', label: 'Monthly Payment Entry', shortLabel: 'Payment', Icon: ClipboardEdit },
  { id: 'difference', label: 'Salary Difference', shortLabel: 'Difference', Icon: BarChart3 },
  { id: 'reports', label: 'Session Wise Reports', shortLabel: 'Reports', Icon: FileSpreadsheet },
  { id: 'arrears', label: 'Arrear History', shortLabel: 'Arrears', Icon: History },
  { id: 'dachart', label: 'Government DA Chart', shortLabel: 'DA Chart', Icon: TableProperties },
  { id: 'export', label: 'Export Reports', shortLabel: 'Export', Icon: FileDown },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', Icon: Settings },
];

function BookStarSvg({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
      <path
        d="M6 12C11 10 16 11 20 14C24 11 29 10 34 12V30C29 28 24 29 20 32C16 29 11 28 6 30V12Z"
        fill="#38BDF8"
        fillOpacity="0.28"
        stroke="#60A5FA"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M20 14V32" stroke="#93C5FD" strokeWidth="2" />
      <path
        d="M20 4L21.8 8.2L26.2 8.6L22.8 11.5L23.9 15.8L20 13.5L16.1 15.8L17.2 11.5L13.8 8.6L18.2 8.2L20 4Z"
        fill="#FACC15"
      />
    </svg>
  );
}

function BrandEmblem() {
  return (
    <div className="flex flex-col items-center text-center px-4 pt-6 pb-5 border-b border-white/10">
      <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3">
        <BookStarSvg className="w-8 h-8" />
      </div>
      <div className="text-base font-bold text-white leading-tight font-display">
        Salary &amp; Arrear Manager
      </div>
      <div className="text-[11px] text-blue-200/80 mt-1">
        Teacher Salary Management System
      </div>
    </div>
  );
}

export function SidebarNav({
  activeView,
  onSelectView,
  teacherLoginId,
}: SidebarNavProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    onSelectView(view);
    setMobileDrawerOpen(false);
  };

  const isPrimaryMobileTab =
    activeView === 'dashboard' ||
    activeView === 'structure' ||
    activeView === 'entry' ||
    activeView === 'reports';

  return (
    <>
      {/* Desktop Persistent Dark Navy Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-[#0A1E4A] text-white min-h-screen sticky top-0 h-screen select-none print:hidden">
        <BrandEmblem />

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {SIDEBAR_ITEMS.map(({ id, label, Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => handleSelect('settings')}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-[10px] text-blue-200/70">Attached Login ID</div>
              <div className="text-xs font-mono-num font-semibold text-white truncate">
                {teacherLoginId}
              </div>
            </div>
            <KeyRound className="w-3.5 h-3.5 text-blue-200 shrink-0" />
          </button>
        </div>
      </aside>

      {/* Mobile Gradient Header matching mockup (No fake notification badge) */}
      <header className="lg:hidden sticky top-0 z-30 bg-gradient-to-r from-[#071A47] via-[#0F2F73] to-[#1D4ED8] text-white px-4 py-2.5 flex items-center justify-between shadow-sm print:hidden">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
        >
          <BookStarSvg className="w-9 h-9 shrink-0" />
          <div className="w-px h-7 bg-white/25 shrink-0" />
          <div className="min-w-0">
            <div className="text-[15px] font-bold tracking-tight leading-tight truncate font-display">
              Salary &amp; Arrear Manager
            </div>
            <div className="text-[11px] text-blue-100/85 leading-tight truncate mt-0.5">
              Teacher Salary Management
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-label="Open all menu tabs"
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Slide-Over Drawer for all 9 tabs */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0A1E4A] text-white h-full flex flex-col z-10">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <BookStarSvg className="w-6 h-6" />
                <span className="text-sm font-bold font-display">Salary &amp; Arrear Manager</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-lg text-blue-100 hover:bg-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {SIDEBAR_ITEMS.map(({ id, label, Icon }) => {
                const active = activeView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelect(id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer min-h-[44px] ${
                      active
                        ? 'bg-[#1D4ED8] text-white'
                        : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => handleSelect('settings')}
                className="w-full px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-left cursor-pointer"
              >
                <div className="text-[10px] text-blue-200/70">Attached Login ID</div>
                <div className="text-xs font-mono-num font-semibold text-white truncate">
                  {teacherLoginId}
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dark Navy Mobile Fixed Bottom Quick Bar matching mockup (Home, Salary, Payment, Reports, More) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-gradient-to-r from-[#071A47] via-[#0B2358] to-[#0A1E4A] border-t border-white/15 pb-safe print:hidden shadow-[0_-4px_16px_rgba(15,23,42,0.18)]"
        aria-label="Mobile quick tabs"
      >
        <div className="grid grid-cols-5 h-15 divide-x divide-white/10">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer transition-colors ${
              activeView === 'dashboard' ? 'text-[#38BDF8]' : 'text-blue-100/80 hover:text-white'
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={activeView === 'dashboard' ? 2.2 : 1.8} />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">Home</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('structure')}
            className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer transition-colors ${
              activeView === 'structure' ? 'text-[#38BDF8]' : 'text-blue-100/80 hover:text-white'
            }`}
          >
            <Wallet className="w-5 h-5" strokeWidth={activeView === 'structure' ? 2.2 : 1.8} />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">Salary</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('entry')}
            className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer transition-colors ${
              activeView === 'entry' ? 'text-[#38BDF8]' : 'text-blue-100/80 hover:text-white'
            }`}
          >
            <PlusCircle className="w-5 h-5" strokeWidth={activeView === 'entry' ? 2.2 : 1.8} />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">Payment</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('reports')}
            className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer transition-colors ${
              activeView === 'reports' ? 'text-[#38BDF8]' : 'text-blue-100/80 hover:text-white'
            }`}
          >
            <BarChart3 className="w-5 h-5" strokeWidth={activeView === 'reports' ? 2.2 : 1.8} />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">Reports</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer transition-colors ${
              !isPrimaryMobileTab ? 'text-[#38BDF8]' : 'text-blue-100/80 hover:text-white'
            }`}
          >
            <Menu className="w-5 h-5" strokeWidth={!isPrimaryMobileTab ? 2.2 : 1.8} />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
