import React, { useState } from 'react';
import {
  BarChart3,
  Box,
  Calculator,
  ClipboardList,
  Cog,
  FileText,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Package,
  Recycle,
  RefreshCw,
  Scale,
  Settings,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { ModuleKey } from '../types/models.ts';
import type { TranslationKey } from '../lib/i18n.ts';
import { LanguageSwitcher } from './ui.tsx';

interface NavGroup {
  labelKey: TranslationKey;
  items: {
    key: ModuleKey;
    labelKey: TranslationKey;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'groupOverview',
    items: [{ key: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard }],
  },
  {
    labelKey: 'groupSetup',
    items: [
      { key: 'materials', labelKey: 'navMaterials', icon: Scale },
      { key: 'components', labelKey: 'navComponents', icon: Cog },
      { key: 'valves', labelKey: 'navValves', icon: Layers },
      { key: 'packaging', labelKey: 'navPackaging', icon: Package },
    ],
  },
  {
    labelKey: 'groupLogs',
    items: [
      { key: 'component-cost', labelKey: 'navComponentCost', icon: Box },
      { key: 'production', labelKey: 'navProduction', icon: ClipboardList },
      { key: 'expenses', labelKey: 'navExpenses', icon: Wallet },
      { key: 'summary', labelKey: 'navSummary', icon: BarChart3 },
      { key: 'scrap', labelKey: 'navScrap', icon: Recycle },
      { key: 'transport', labelKey: 'navTransport', icon: Truck },
    ],
  },
  {
    labelKey: 'groupCosting',
    items: [
      { key: 'costing', labelKey: 'navCosting', icon: Calculator },
      { key: 'reports', labelKey: 'navReports', icon: FileText },
      { key: 'settings', labelKey: 'navSettings', icon: Settings },
    ],
  },
];

const MODULE_TITLE_KEYS: Record<ModuleKey, TranslationKey> = {
  dashboard: 'titleDashboard',
  materials: 'titleMaterials',
  components: 'titleComponents',
  valves: 'titleValves',
  'component-cost': 'titleComponentCost',
  production: 'titleProduction',
  expenses: 'titleExpenses',
  summary: 'titleSummary',
  scrap: 'titleScrap',
  packaging: 'titlePackaging',
  transport: 'titleTransport',
  costing: 'titleCosting',
  reports: 'titleReports',
  settings: 'titleSettings',
};

export function Shell({ children }: { children: React.ReactNode }) {
  const {
    activeModule,
    setActiveModule,
    settings,
    user,
    logout,
    refreshAll,
    loadingData,
    dataError,
    toasts,
    dismissToast,
    t,
  } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const selectModule = (key: ModuleKey) => {
    setActiveModule(key);
    setDrawerOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-neutral-200">
      <div className="h-14 px-4 flex items-center justify-between border-b border-neutral-200 shrink-0">
        <button
          type="button"
          onClick={() => selectModule('dashboard')}
          className="flex items-center gap-2 text-neutral-900 font-semibold text-sm tracking-tight whitespace-nowrap shrink-0"
        >
          <span className="w-6 h-6 rounded-md bg-neutral-900 text-white flex items-center justify-center">
            <Scale className="w-3.5 h-3.5" />
          </span>
          {t('appName')}
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.labelKey}>
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400">
              {t(group.labelKey)}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => selectModule(item.key)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-lg transition-colors whitespace-nowrap text-left ${
                      active
                        ? 'bg-neutral-900 text-white font-medium'
                        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t(item.labelKey)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-neutral-200 shrink-0">
        <div className="px-2.5 py-1.5">
          <div className="text-xs font-medium text-neutral-900 truncate">
            {settings?.factoryName || 'My Valve Factory'}
          </div>
          <div className="text-[11px] text-neutral-500 truncate">{user?.email}</div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="mt-1 w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 rounded-lg transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          {t('signOut')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f7f8fa]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-neutral-900/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-neutral-200 px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-neutral-500 truncate">
              <span className="text-neutral-900 font-semibold">
                {t(MODULE_TITLE_KEYS[activeModule])}
              </span>
              <span className="hidden md:inline mx-2 text-neutral-300">·</span>
              <span className="hidden md:inline text-xs text-neutral-500">
                {t('unitBanner')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={loadingData}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-600 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              {t('sync')}
            </button>
            {activeModule !== 'costing' && (
              <button
                type="button"
                onClick={() => setActiveModule('costing')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-neutral-900 rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Calculator className="w-3.5 h-3.5" />
                {t('calculateCost')}
              </button>
            )}
          </div>
        </header>

        {/* Data Error Banner */}
        {dataError && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 no-print">
            {dataError}
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto print-full">
          {children}
        </main>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm no-print">
          {toasts.map((tItem) => (
            <div
              key={tItem.id}
              className={`px-4 py-3 rounded-lg border text-sm flex items-center justify-between gap-3 bg-white ${
                tItem.tone === 'error'
                  ? 'border-red-200 text-red-700'
                  : tItem.tone === 'success'
                  ? 'border-emerald-200 text-emerald-800'
                  : 'border-neutral-200 text-neutral-800'
              }`}
            >
              <span>{tItem.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(tItem.id)}
                className="text-neutral-400 hover:text-neutral-700 shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
