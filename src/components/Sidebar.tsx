import {
  BarChart3,
  Bot,
  CheckSquare,
  Compass,
  Layers,
  X,
} from 'lucide-react';

export type NavTab = 'overview' | 'campaigns' | 'tasks' | 'strategy' | 'copilot';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  openTaskCount: number;
  criticalAlertCount: number;
  isModifiedFromBaseline: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof BarChart3;
}> = [
  { id: 'overview', label: 'Overview & Funnel', icon: BarChart3 },
  { id: 'campaigns', label: 'Campaigns & Budget', icon: Layers },
  { id: 'tasks', label: 'Execution & Tasks', icon: CheckSquare },
  { id: 'strategy', label: 'Bengaluru Strategy', icon: Compass },
  { id: 'copilot', label: 'AI Growth Analyst', icon: Bot },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  openTaskCount,
  criticalAlertCount,
  isModifiedFromBaseline,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-5 h-14 border-b border-slate-200">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          CampusFest Growth
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-5 py-3 border-b border-slate-100 text-xs text-slate-500 space-y-0.5">
        <p className="font-medium text-slate-700">Challenge A · Attendee Growth</p>
        <p>Bengaluru · Tier 1 Metro</p>
      </div>

      <nav aria-label="Primary workspace navigation" className="flex-1 px-3 py-4 space-y-1">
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
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-600 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'tasks' && openTaskCount > 0 && (
                <span
                  className={`font-mono tabular-nums text-xs ${
                    isActive ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {openTaskCount}
                </span>
              )}
              {item.id === 'overview' && criticalAlertCount > 0 && (
                <span
                  className={`font-mono tabular-nums text-xs ${
                    isActive ? 'text-amber-300' : 'text-red-700'
                  }`}
                >
                  {criticalAlertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-200 text-xs text-slate-500 space-y-1.5">
        <div className="flex items-center justify-between">
          <span>Dataset state</span>
          <span
            className={`font-medium ${
              isModifiedFromBaseline ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {isModifiedFromBaseline ? 'Live Edited' : 'Original 2025'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Event window</span>
          <span className="font-mono tabular-nums text-slate-700">12–13 Apr</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Currency</span>
          <span className="font-mono text-slate-700">INR (Net)</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-50">{navContent}</aside>
        </div>
      )}
    </>
  );
}
