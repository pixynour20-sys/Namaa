import React, { useState } from 'react';
import {
  LayoutDashboard,
  PackagePlus,
  Search,
  HeartHandshake,
  Inbox,
  Truck,
  MessageSquare,
  MapPin,
  Award,
  BarChart3,
  Bell,
  ShieldCheck,
  User as UserIcon,
  HelpCircle,
  ClipboardList,
  ShieldAlert,
  Sun,
  Moon,
  Languages,
  Menu,
  X,
  LogOut,
  Store,
  Heart,
  Home,
  LifeBuoy,
} from 'lucide-react';
import { useApp, PageRoute, getHomeDashboardForRole } from '../context/AppContext.tsx';
import { BrandMark } from './BrandMark.tsx';
import { ROLE_LABELS, tLabel } from '../i18n/translations.ts';

const WORKSPACE_PAGES: PageRoute[] = [
  'donor-dashboard',
  'beneficiary-dashboard',
  'volunteer-dashboard',
  'add-food',
  'partners',
  'requests',
  'orders',
  'chat',
  'verification',
  'profile',
  'trust-score',
  'notifications',
  'admin',
  'audit-log',
  'rescue-opportunity',
];

export function ShellLayout({ children }: { children: React.ReactNode }) {
  const {
    lang,
    toggleLang,
    theme,
    toggleTheme,
    t,
    page,
    navigate,
    user,
    logout,
    unreadNotifications,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isWorkspace = Boolean(user) && WORKSPACE_PAGES.includes(page);

  const publicLinks: { route: PageRoute; label: string }[] = [
    { route: 'browse', label: t.nav.donations },
    { route: 'donate', label: t.nav.donate },
    { route: 'partners', label: t.nav.partners },
    { route: 'todays-needs', label: t.nav.needs },
    { route: 'rescue-opportunity', label: t.nav.rescueOpportunity },
    { route: 'map', label: t.nav.map },
    { route: 'impact', label: t.nav.impact },
    { route: 'faqs', label: t.nav.faqs },
  ];

  const getSidebarLinks = (): { route: PageRoute; label: string; icon: React.ReactNode; badge?: number }[] => {
    if (!user) return [];
    const base: { route: PageRoute; label: string; icon: React.ReactNode; badge?: number }[] = [
      {
        route: 'landing',
        label: lang === 'ar' ? 'الرئيسية' : 'Home',
        icon: <Home className="w-4 h-4 shrink-0" />,
      },
      {
        route: getHomeDashboardForRole(user.role),
        label: t.nav.dashboard,
        icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      },
    ];

    if (user.role === 'donor') {
      base.push({
        route: 'add-food',
        label: t.nav.addFood,
        icon: <PackagePlus className="w-4 h-4 shrink-0" />,
      });
    }

    base.push(
      {
        route: 'browse',
        label: t.nav.donations,
        icon: <Search className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'donate',
        label: t.nav.donate,
        icon: <Heart className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'partners',
        label: t.nav.partners,
        icon: <Store className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'todays-needs',
        label: t.nav.needs,
        icon: <HeartHandshake className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'rescue-opportunity',
        label: t.nav.rescueOpportunity,
        icon: <LifeBuoy className="w-4 h-4 shrink-0" />,
      }
    );

    if (user.role === 'donor' || user.role === 'beneficiary' || user.role === 'admin') {
      base.push({
        route: 'requests',
        label: t.nav.requests,
        icon: <Inbox className="w-4 h-4 shrink-0" />,
      });
    }

    base.push(
      {
        route: 'orders',
        label: t.nav.orders,
        icon: <Truck className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'chat',
        label: t.nav.chat,
        icon: <MessageSquare className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'map',
        label: t.nav.map,
        icon: <MapPin className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'trust-score',
        label: t.nav.trust,
        icon: <Award className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'impact',
        label: t.nav.impact,
        icon: <BarChart3 className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'notifications',
        label: t.nav.notifications,
        icon: <Bell className="w-4 h-4 shrink-0" />,
        badge: unreadNotifications,
      }
    );

    if (user.role !== 'admin') {
      base.push({
        route: 'verification',
        label: t.nav.verification,
        icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
      });
    } else {
      base.push(
        {
          route: 'admin',
          label: t.nav.admin,
          icon: <ShieldAlert className="w-4 h-4 shrink-0" />,
        },
        {
          route: 'audit-log',
          label: t.nav.auditLog,
          icon: <ClipboardList className="w-4 h-4 shrink-0" />,
        }
      );
    }

    base.push(
      {
        route: 'profile',
        label: t.nav.profile,
        icon: <UserIcon className="w-4 h-4 shrink-0" />,
      },
      {
        route: 'faqs',
        label: t.nav.faqs,
        icon: <HelpCircle className="w-4 h-4 shrink-0" />,
      }
    );

    return base;
  };

  if (isWorkspace && user) {
    const links = getSidebarLinks();
    return (
      <div className="min-h-screen flex bg-[#F7F8F5] dark:bg-[#0B110D] text-[#111812] dark:text-[#F1F5F2]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-[260px] lg:flex-col border-e border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] shrink-0">
          <div className="h-16 flex items-center justify-between px-5 border-b border-[#E3E7DF] dark:border-[#223026]">
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#111812] dark:text-[#F1F5F2] whitespace-nowrap cursor-pointer"
            >
              <BrandMark size={26} />
              <span className="font-display">{t.brand}</span>
            </button>
          </div>

          <div className="px-4 py-3.5 border-b border-[#E3E7DF] dark:border-[#223026]">
            <div className="text-xs font-medium text-[#6E7B71] dark:text-[#859489] truncate">
              {tLabel(ROLE_LABELS, user.role, lang)}
            </div>
            <div className="text-sm font-semibold truncate mt-0.5">
              {lang === 'ar' ? user.organization_name_ar : user.organization_name}
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {links.map((item) => {
              const active = page === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#166534] text-white dark:bg-[#15803D]'
                      : 'text-[#4B574E] dark:text-[#B7C4BA] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] hover:text-[#111812] dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-xs font-mono tabular-nums px-1.5 py-0.5 rounded bg-amber-600 text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-[#E3E7DF] dark:border-[#223026] space-y-1.5">
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#4B574E] dark:text-[#B7C4BA] hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{t.nav.logout}</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white dark:bg-[#121B15] h-[100dvh] flex flex-col border-e border-[#E3E7DF] dark:border-[#223026] z-10">
              <div className="h-14 flex items-center justify-between px-4 border-b border-[#E3E7DF] dark:border-[#223026] shrink-0">
                <span className="flex items-center gap-2 font-bold">
                  <BrandMark size={24} />
                  <span>{t.brand}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                {links.map((item) => {
                  const active = page === item.route;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => {
                        navigate(item.route);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                        active
                          ? 'bg-[#166534] text-white'
                          : 'text-[#4B574E] dark:text-[#B7C4BA] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="text-xs font-mono tabular-nums px-1.5 py-0.5 rounded bg-amber-600 text-white shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{t.nav.logout}</span>
                </button>
              </nav>
            </div>
          </div>
        )}

        {/* Workspace Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 lg:h-16 border-b border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] px-3 sm:px-4 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center p-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <span className="text-xs sm:text-sm font-medium text-[#4B574E] dark:text-[#B7C4BA] truncate">
                {lang === 'ar' ? user.name_ar : user.name} · {user.city}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Switch language"
                className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-medium hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Languages className="w-3.5 h-3.5 shrink-0" />
                <span>{t.common.switchLang}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? t.common.lightMode : t.common.darkMode}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => navigate('notifications')}
                aria-label={t.nav.notifications}
                className="relative min-w-[40px] min-h-[40px] flex items-center justify-center p-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1 -end-1 px-1 min-w-[16px] h-4 rounded text-[10px] font-mono bg-amber-600 text-white flex items-center justify-center">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    );
  }

  // Public Top Bar Layout (3-zone Top Bar Contract)
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F5] dark:bg-[#0B110D] text-[#111812] dark:text-[#F1F5F2]">
      <header className="border-b border-[#E3E7DF] dark:border-[#223026] bg-white/95 dark:bg-[#121B15]/95 backdrop-blur-xs sticky top-0 z-40">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 xl:gap-6">
          {/* Zone 1: Brand Wordmark (1 line, no descriptor pill) */}
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="flex items-center gap-2 sm:gap-2.5 text-base sm:text-lg font-bold tracking-tight text-[#111812] dark:text-[#F1F5F2] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark size={26} />
            <span className="font-display">{t.brand}</span>
          </button>

          {/* Zone 2: concise single-line text nav links (desktop >=1280px) */}
          <nav className="hidden xl:flex items-center gap-3.5 2xl:gap-5 text-[13px] 2xl:text-sm font-medium text-[#4B574E] dark:text-[#B7C4BA]">
            {publicLinks.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className={`whitespace-nowrap shrink-0 hover:text-[#111812] dark:hover:text-white transition-colors cursor-pointer py-1 border-b-2 ${
                  page === item.route
                    ? 'border-[#166534] text-[#111812] dark:text-white dark:border-emerald-400'
                    : 'border-transparent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Theme, Language & Primary Action */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Switch language"
              className="min-h-[40px] px-2 sm:px-2.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-medium hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Languages className="w-3.5 h-3.5 shrink-0" />
              <span>{t.common.switchLang}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t.common.lightMode : t.common.darkMode}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center p-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => navigate(getHomeDashboardForRole(user.role))}
                className="min-h-[40px] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#166534] hover:bg-[#14532D] text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.nav.dashboard}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="min-h-[40px] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#166534] hover:bg-[#14532D] text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.nav.login}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle mobile menu"
              className="xl:hidden min-h-[40px] min-w-[40px] flex items-center justify-center p-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Menu */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] px-4 py-3 space-y-1 max-h-[calc(100dvh-4rem)] overflow-y-auto">
            {publicLinks.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => {
                  navigate(item.route);
                  setMobileMenuOpen(false);
                }}
                className={`w-full min-h-[44px] text-start px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer ${
                  page === item.route ? 'bg-[#EFF2EC] dark:bg-[#19251D] text-[#166534] dark:text-emerald-400 font-semibold' : ''
                }`}
              >
                {item.label}
              </button>
            ))}
            {!user && (
              <button
                type="button"
                onClick={() => {
                  navigate('role-select');
                  setMobileMenuOpen(false);
                }}
                className="w-full min-h-[44px] text-start px-3 py-2.5 rounded-lg text-sm font-semibold text-[#166534] dark:text-emerald-400 cursor-pointer"
              >
                {t.nav.register}
              </button>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] mt-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
            <div>
              <div className="flex items-center gap-2.5 font-bold text-lg">
                <BrandMark size={24} />
                <span className="font-display">{t.brandFull}</span>
              </div>
              <p className="mt-2.5 text-sm text-[#4B574E] dark:text-[#B7C4BA] max-w-sm leading-relaxed">
                {t.footerSlogan}
              </p>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
              <button type="button" onClick={() => navigate('browse')} className="hover:underline cursor-pointer">
                {t.nav.donations}
              </button>
              <button type="button" onClick={() => navigate('donate')} className="hover:underline cursor-pointer font-semibold text-[#166534] dark:text-emerald-400">
                {t.nav.donate}
              </button>
              <button type="button" onClick={() => navigate('partners')} className="hover:underline cursor-pointer">
                {t.nav.partners}
              </button>
              <button type="button" onClick={() => navigate('todays-needs')} className="hover:underline cursor-pointer">
                {t.nav.needs}
              </button>
              <button type="button" onClick={() => navigate('impact')} className="hover:underline cursor-pointer">
                {t.nav.impact}
              </button>
              <button type="button" onClick={() => navigate('map')} className="hover:underline cursor-pointer">
                {t.nav.map}
              </button>
              <button type="button" onClick={() => navigate('faqs')} className="hover:underline cursor-pointer">
                {t.nav.faqs}
              </button>
            </div>

            <div className="flex flex-wrap md:justify-end gap-x-6 gap-y-2 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
              <button type="button" onClick={() => navigate('privacy')} className="hover:underline cursor-pointer">
                {t.nav.privacy}
              </button>
              <button type="button" onClick={() => navigate('terms')} className="hover:underline cursor-pointer">
                {t.nav.terms}
              </button>
            </div>
          </div>
          <div className="mt-8 pt-6 border-t border-[#E3E7DF] dark:border-[#223026] flex flex-col sm:flex-row justify-between gap-2 text-xs text-[#6E7B71] dark:text-[#859489]">
            <span>© 2026 NAMAA (نَماء) — Saudi Arabia Smart Food Rescue Platform</span>
            <span>{t.stats.sampleNotice}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
