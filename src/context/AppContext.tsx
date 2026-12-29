import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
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

export type SignInMode = 'auto' | 'popup' | 'redirect';

function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|IEMobile|Opera Mini|BlackBerry|Mobile/i.test(ua)) {
    return true;
  }
  // Detect modern iPadOS Safari reporting as Macintosh
  return navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua);
}

function formatAuthError(err: unknown, lang: Language): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  switch (code) {
    case 'auth/unauthorized-domain':
      return lang === 'gu'
        ? `આ ડોમેન (${host}) Firebase માં મંજૂર નથી. Firebase Console → Authentication → Settings → Authorized domains માં "${host}" ઉમેરો.`
        : `This domain (${host}) is not authorized in Firebase. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/popup-blocked':
      return lang === 'gu'
        ? 'બ્રાઉઝરે લૉગ ઇન પોપઅપ બ્લોક કર્યું છે. નીચેના "ફુલ-પેજ લૉગ ઇન" બટનથી પ્રયાસ કરો.'
        : 'Your browser blocked the login popup. Please use full-page sign-in below.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return lang === 'gu'
        ? 'લૉગ ઇન વિન્ડો બંધ થઈ ગઈ. ફરી પ્રયાસ કરો.'
        : 'Sign-in window was closed before finishing. Please try again.';
    case 'auth/network-request-failed':
      return lang === 'gu'
        ? 'ઇન્ટરનેટ કનેક્શન તપાસો અને ફરી પ્રયાસ કરો.'
        : 'Network error. Please check your internet connection and try again.';
    case 'auth/web-storage-unsupported':
    case 'auth/operation-not-supported-in-this-environment':
      return lang === 'gu'
        ? 'આ બ્રાઉઝરમાં Google લૉગ ઇન અટકાવાયું છે. કૃપા કરીને Chrome અથવા Safari માં સીધું ખોલો.'
        : 'This browser view blocks Google sign-in. Please open this site directly in Chrome or Safari.';
    case 'auth/missing-initial-state':
      return lang === 'gu'
        ? 'રીડાયરેક્ટ સત્ર તૂટી ગયું છે. નીચેથી પોપઅપ લૉગ ઇન અજમાવો અથવા Chrome/Safari માં ખોલો.'
        : 'Browser privacy settings interrupted the redirect. Try popup sign-in below or open directly in Chrome.';
    default: {
      const message =
        err instanceof Error ? err.message : 'Sign-in failed. Please try again.';
      return message;
    }
  }
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  clearAuthError: () => void;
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
  signIn: (mode?: SignInMode) => Promise<void>;
  logout: () => Promise<void>;
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);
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
    let active = true;

    // Complete pending mobile Google sign-in redirect if returning from accounts.google.com
    getRedirectResult(auth)
      .then((result) => {
        if (active && result?.user) {
          setAuthError(null);
          setUser(result.user);
        }
      })
      .catch((err) => {
        if (!active) return;
        const currentLang: Language = (() => {
          try {
            return window.localStorage.getItem('valvecost_lang') === 'gu' ? 'gu' : 'en';
          } catch {
            return 'en';
          }
        })();
        setAuthError(formatAuthError(err, currentLang));
      });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (!active) return;
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        setAuthError(null);
        setSigningIn(false);
      } else {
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
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (authReady && user) {
      void refreshAll();
    }
  }, [authReady, user?.uid, refreshAll]);

  const signIn = useCallback(
    async (mode: SignInMode = 'auto') => {
      setAuthError(null);
      setSigningIn(true);
      const inFrame = isInIframe();
      const useRedirect =
        !inFrame && (mode === 'redirect' || (mode === 'auto' && isMobileBrowser()));

      if (useRedirect) {
        try {
          await signInWithRedirect(auth, googleProvider);
          // Browser is navigating away to Google; keep spinner active until redirect.
          return;
        } catch (err) {
          setAuthError(formatAuthError(err, lang));
          setSigningIn(false);
          return;
        }
      }

      try {
        await signInWithPopup(auth, googleProvider);
        setSigningIn(false);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code || '')
            : '';
        // If popup is blocked or unsupported on a standalone browser tab, automatically fall back to full-page redirect.
        if (
          !inFrame &&
          mode === 'auto' &&
          (code === 'auth/popup-blocked' ||
            code === 'auth/operation-not-supported-in-this-environment')
        ) {
          try {
            await signInWithRedirect(auth, googleProvider);
            return;
          } catch (redirectErr) {
            setAuthError(formatAuthError(redirectErr, lang));
            setSigningIn(false);
            return;
          }
        }
        const message = formatAuthError(err, lang);
        setAuthError(message);
        notify(message, 'error');
        setSigningIn(false);
      }
    },
    [lang, notify]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setActiveModule('dashboard');
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        authError,
        clearAuthError,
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
