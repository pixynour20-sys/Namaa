import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { AiNeedDraft, AiSurplusDraft, Language, ThemeMode, User, UserRole } from '../shared/types.ts';
import { DICT } from '../i18n/translations.ts';

export type PageRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'role-select'
  | 'verification'
  | 'donor-dashboard'
  | 'beneficiary-dashboard'
  | 'volunteer-dashboard'
  | 'add-food'
  | 'browse'
  | 'donate'
  | 'partners'
  | 'donation-details'
  | 'todays-needs'
  | 'rescue-opportunity'
  | 'requests'
  | 'orders'
  | 'chat'
  | 'map'
  | 'profile'
  | 'trust-score'
  | 'impact'
  | 'notifications'
  | 'faqs'
  | 'admin'
  | 'privacy'
  | 'terms'
  | 'audit-log';

interface ToastState {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
}

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  toggleLang: () => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  toggleTheme: () => void;
  t: (typeof DICT)['en'] | (typeof DICT)['ar'];
  page: PageRoute;
  pageParam: string | null;
  navigate: (route: PageRoute, param?: string | null) => void;
  user: User | null;
  token: string | null;
  authLoading: boolean;
  loginWithToken: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  selectedRoleForRegister: UserRole;
  setSelectedRoleForRegister: (role: UserRole) => void;
  unreadNotifications: number;
  refreshUnreadCount: () => Promise<void>;
  notifyToast: (type: 'success' | 'error' | 'info', message: string) => void;
  confirmAction: (cfg: ConfirmState) => void;
  apiFetch: <T = any>(url: string, options?: RequestInit) => Promise<T>;
  aiSurplusDraft: AiSurplusDraft | null;
  setAiSurplusDraft: (draft: AiSurplusDraft | null) => void;
  aiNeedDraft: AiNeedDraft | null;
  setAiNeedDraft: (draft: AiNeedDraft | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const VALID_ROUTES: PageRoute[] = [
  'landing',
  'login',
  'register',
  'role-select',
  'verification',
  'donor-dashboard',
  'beneficiary-dashboard',
  'volunteer-dashboard',
  'add-food',
  'browse',
  'donate',
  'partners',
  'donation-details',
  'todays-needs',
  'rescue-opportunity',
  'requests',
  'orders',
  'chat',
  'map',
  'profile',
  'trust-score',
  'impact',
  'notifications',
  'faqs',
  'admin',
  'privacy',
  'terms',
  'audit-log',
];

function parseHash(): { route: PageRoute; param: string | null } {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { route: 'landing', param: null };
  const [rawRoute, rawParam] = hash.split('/');
  if (VALID_ROUTES.includes(rawRoute as PageRoute)) {
    return { route: rawRoute as PageRoute, param: rawParam || null };
  }
  return { route: 'landing', param: null };
}

export function getHomeDashboardForRole(role?: UserRole): PageRoute {
  if (role === 'donor') return 'donor-dashboard';
  if (role === 'beneficiary') return 'beneficiary-dashboard';
  if (role === 'volunteer') return 'volunteer-dashboard';
  if (role === 'admin') return 'admin';
  return 'landing';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('namaa_lang');
    return saved === 'ar' ? 'ar' : 'en';
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('namaa_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const initialHash = parseHash();
  const [page, setPage] = useState<PageRoute>(initialHash.route);
  const [pageParam, setPageParam] = useState<string | null>(initialHash.param);

  const [token, setToken] = useState<string | null>(() => localStorage.getItem('namaa_token'));
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(Boolean(localStorage.getItem('namaa_token')));
  const [selectedRoleForRegister, setSelectedRoleForRegister] = useState<UserRole>('donor');
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [aiSurplusDraft, setAiSurplusDraft] = useState<AiSurplusDraft | null>(null);
  const [aiNeedDraft, setAiNeedDraft] = useState<AiNeedDraft | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('namaa_lang', lang);
  }, [lang]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('namaa_theme', theme);
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHash();
      setPage(parsed.route);
      setPageParam(parsed.param);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const notifyToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now();
    setToast({ id, type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4200);
  }, []);

  const apiFetch = useCallback(
    async <T = any>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> | undefined),
      };
      const activeToken = localStorage.getItem('namaa_token') || token;
      if (activeToken) {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token]
  );

  const refreshUnreadCount = useCallback(async () => {
    if (!localStorage.getItem('namaa_token')) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const data = await apiFetch<{ notifications: { is_read: number }[] }>('/api/notifications');
      setUnreadNotifications(data.notifications.filter((n) => !n.is_read).length);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  const refreshUser = useCallback(async () => {
    const savedToken = localStorage.getItem('namaa_token');
    if (!savedToken) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: User }>('/api/auth/me');
      setUser(data.user);
      refreshUnreadCount();
    } catch {
      localStorage.removeItem('namaa_token');
      setToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, [apiFetch, refreshUnreadCount]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const navigate = useCallback((route: PageRoute, param: string | null = null) => {
    const targetHash = param ? `#/${route}/${param}` : `#/${route}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setPage(route);
    setPageParam(param);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loginWithToken = useCallback(
    (newToken: string, loggedUser: User) => {
      localStorage.setItem('namaa_token', newToken);
      setToken(newToken);
      setUser(loggedUser);
      refreshUnreadCount();
      navigate(getHomeDashboardForRole(loggedUser.role));
    },
    [navigate, refreshUnreadCount]
  );

  const logout = useCallback(() => {
    localStorage.removeItem('namaa_token');
    setToken(null);
    setUser(null);
    setUnreadNotifications(0);
    navigate('landing');
  }, [navigate]);

  const setLang = (l: Language) => setLangState(l);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'ar' : 'en'));
  const setTheme = (t: ThemeMode) => setThemeState(t);
  const toggleTheme = () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));

  const confirmAction = (cfg: ConfirmState) => setConfirmState(cfg);

  const value: AppContextValue = {
    lang,
    setLang,
    toggleLang,
    theme,
    setTheme,
    toggleTheme,
    t: DICT[lang],
    page,
    pageParam,
    navigate,
    user,
    token,
    authLoading,
    loginWithToken,
    logout,
    refreshUser,
    selectedRoleForRegister,
    setSelectedRoleForRegister,
    unreadNotifications,
    refreshUnreadCount,
    notifyToast,
    confirmAction,
    apiFetch,
    aiSurplusDraft,
    setAiSurplusDraft,
    aiNeedDraft,
    setAiNeedDraft,
  };

  return (
    <AppContext.Provider value={value}>
      {children}

      {/* Toast Feedback Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 end-4 sm:end-5 z-50 max-w-[calc(100vw-2rem)] sm:max-w-md px-4 py-3 rounded-lg border shadow-lg text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-300 text-red-900 dark:bg-red-950/90 dark:border-red-800 dark:text-red-100'
              : toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 dark:bg-emerald-950/90 dark:border-emerald-800 dark:text-emerald-100'
              : 'bg-white border-neutral-200 text-neutral-900 dark:bg-[#121B15] dark:border-[#223026] dark:text-[#F1F5F2]'
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            <span className="break-words">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="min-w-[28px] min-h-[28px] flex items-center justify-center text-xs opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Dialog Modal */}
      {confirmState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-[#111812] dark:text-[#F1F5F2]">
              {confirmState.title}
            </h3>
            <p className="mt-2 text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
              {confirmState.message}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-[#4B574E] dark:text-[#B7C4BA] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] transition-colors cursor-pointer whitespace-nowrap"
              >
                {DICT[lang].common.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  fn();
                }}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#166534] hover:bg-[#14532D] text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {confirmState.confirmLabel || DICT[lang].common.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
