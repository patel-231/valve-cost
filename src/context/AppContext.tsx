import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase.ts';
import {
  ensureUserProfileAndSettings,
  listUserCollection,
} from '../lib/dataService.ts';
import type {
  AppSettings,
  ComponentRecord,
  CostingRecord,
  MaterialPurchase,
  ModuleKey,
  MonthlyExpense,
  ProductionRecord,
  RawMaterial,
  ScrapRecord,
  TransportRecord,
  ValveRecord,
} from '../types/models.ts';
import { translate, type Language, type TranslationKey } from '../lib/i18n.ts';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  loadingData: boolean;
  dataError: string | null;
  lang: Language;
  setLang: (l: Language) => void;
  t: (key: TranslationKey) => string;
  activeModule: ModuleKey;
  setActiveModule: (m: ModuleKey) => void;
  selectedCostingValveId: string;
  setSelectedCostingValveId: (id: string) => void;
  selectedReportId: string;
  setSelectedReportId: (id: string) => void;
  settings: AppSettings | null;
  materials: RawMaterial[];
  purchases: MaterialPurchase[];
  components: ComponentRecord[];
  valves: ValveRecord[];
  productionRecords: ProductionRecord[];
  monthlyExpenses: MonthlyExpense[];
  scrapRecords: ScrapRecord[];
  transportRecords: TransportRecord[];
  costingRecords: CostingRecord[];
  refreshAll: () => Promise<void>;
  signIn: () => Promise<void>;
  logout: () => Promise<void>;
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem('valvecost_lang');
      return saved === 'gu' ? 'gu' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem('valvecost_lang', next);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = next;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback((key: TranslationKey) => translate(lang, key), [lang]);

  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [selectedCostingValveId, setSelectedCostingValveId] = useState('');
  const [selectedReportId, setSelectedReportId] = useState('');

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [purchases, setPurchases] = useState<MaterialPurchase[]>([]);
  const [components, setComponents] = useState<ComponentRecord[]>([]);
  const [valves, setValves] = useState<ValveRecord[]>([]);
  const [productionRecords, setProductionRecords] = useState<ProductionRecord[]>([]);
  const [monthlyExpenses, setMonthlyExpenses] = useState<MonthlyExpense[]>([]);
  const [scrapRecords, setScrapRecords] = useState<ScrapRecord[]>([]);
  const [transportRecords, setTransportRecords] = useState<TransportRecord[]>([]);
  const [costingRecords, setCostingRecords] = useState<CostingRecord[]>([]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshAll = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    const uid = currentUser.uid;
    setLoadingData(true);
    setDataError(null);
    try {
      const [
        loadedSettings,
        mats,
        purs,
        comps,
        vlvs,
        prods,
        exps,
        scraps,
        trans,
        costs,
      ] = await Promise.all([
        ensureUserProfileAndSettings(
          uid,
          currentUser.email || '',
          currentUser.displayName || ''
        ),
        listUserCollection<RawMaterial>(uid, 'rawMaterials', 200),
        listUserCollection<MaterialPurchase>(uid, 'materialPurchases', 300),
        listUserCollection<ComponentRecord>(uid, 'components', 200),
        listUserCollection<ValveRecord>(uid, 'valves', 200),
        listUserCollection<ProductionRecord>(uid, 'productionRecords', 300),
        listUserCollection<MonthlyExpense>(uid, 'monthlyExpenses', 60),
        listUserCollection<ScrapRecord>(uid, 'scrapRecords', 200),
        listUserCollection<TransportRecord>(uid, 'transportRecords', 200),
        listUserCollection<CostingRecord>(uid, 'costingRecords', 200),
      ]);

      setSettings(loadedSettings);
      setMaterials(mats.sort((a, b) => a.name.localeCompare(b.name)));
      setPurchases(purs.sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate)));
      setComponents(comps.sort((a, b) => a.name.localeCompare(b.name) || a.specification.localeCompare(b.specification)));
      setValves(vlvs.sort((a, b) => a.name.localeCompare(b.name) || a.size.localeCompare(b.size)));
      setProductionRecords(prods.sort((a, b) => b.date.localeCompare(a.date)));
      setMonthlyExpenses(exps.sort((a, b) => b.monthKey.localeCompare(a.monthKey)));
      setScrapRecords(scraps.sort((a, b) => b.date.localeCompare(a.date)));
      setTransportRecords(trans.sort((a, b) => b.date.localeCompare(a.date)));
      setCostingRecords(costs.sort((a, b) => b.monthKey.localeCompare(a.monthKey)));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load factory data.';
      let cleanMsg = msg;
      try {
        const parsed = JSON.parse(msg);
        if (parsed && typeof parsed.error === 'string') cleanMsg = parsed.error;
      } catch {
        // leave as-is
      }
      setDataError(cleanMsg);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        setSettings(null);
        setMaterials([]);
        setPurchases([]);
        setComponents([]);
        setValves([]);
        setProductionRecords([]);
        setMonthlyExpenses([]);
        setScrapRecords([]);
        setTransportRecords([]);
        setCostingRecords([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (authReady && user) {
      void refreshAll();
    }
  }, [authReady, user?.uid, refreshAll]);

  const signIn = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      notify(message, 'error');
    }
  }, [notify]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setActiveModule('dashboard');
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        loadingData,
        dataError,
        lang,
        setLang,
        t,
        activeModule,
        setActiveModule,
        selectedCostingValveId,
        setSelectedCostingValveId,
        selectedReportId,
        setSelectedReportId,
        settings,
        materials,
        purchases,
        components,
        valves,
        productionRecords,
        monthlyExpenses,
        scrapRecords,
        transportRecords,
        costingRecords,
        refreshAll,
        signIn,
        logout,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
