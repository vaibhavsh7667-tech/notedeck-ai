import { BookOpen, HelpCircle, Layers, Library, Menu, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { WorkspaceView } from '../types/studyPack';

interface TopBarProps {
  activeView: WorkspaceView;
  savedPacksCount: number;
  hasActiveSession: boolean;
  isExtracting: boolean;
  onSelectView: (view: WorkspaceView) => void;
  onResetWorkspace: () => void;
}

const PRIMARY_NAV: ReadonlyArray<{
  id: 'generator' | 'library' | 'how-it-works';
  label: string;
  icon: typeof Layers;
}> = [
  { id: 'generator', label: 'Generator', icon: Layers },
  { id: 'library', label: 'My Library', icon: Library },
  { id: 'how-it-works', label: 'How It Works', icon: HelpCircle },
];

export function TopBar({
  activeView,
  savedPacksCount,
  hasActiveSession,
  isExtracting,
  onSelectView,
  onResetWorkspace,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavigate = (view: 'generator' | 'library' | 'how-it-works') => {
    onSelectView(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleNavigate('generator')}
          className="flex items-center gap-2.5 text-left shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shrink-0">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            NoteDeck
          </span>
        </button>

        {/* Desktop 3-View Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeView === item.id ||
              (item.id === 'generator' &&
                (activeView === 'reader' || activeView === 'contract'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-blue-600' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
                {item.id === 'library' && savedPacksCount > 0 && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  >
                    {savedPacksCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {hasActiveSession && (
            <button
              type="button"
              onClick={onResetWorkspace}
              disabled={isExtracting}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1"
        >
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeView === item.id ||
              (item.id === 'generator' &&
                (activeView === 'reader' || activeView === 'contract'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'library' && savedPacksCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {savedPacksCount}
                  </span>
                )}
              </button>
            );
          })}

          {hasActiveSession && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onResetWorkspace();
              }}
              disabled={isExtracting}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 rounded-lg border-t border-slate-100 mt-2 pt-3"
            >
              <RotateCcw className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>Reset Workspace</span>
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
