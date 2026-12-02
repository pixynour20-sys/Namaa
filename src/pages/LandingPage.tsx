import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  HeartHandshake,
  Store,
  Heart,
  Leaf,
  PackagePlus,
  Inbox,
  Truck,
  LayoutDashboard,
  ShieldCheck,
  ClipboardList,
} from 'lucide-react';
import { useApp, getHomeDashboardForRole } from '../context/AppContext.tsx';
import { ResilientImage } from '../components/ResilientImage.tsx';
import { ContributionTrackerBox } from '../components/ContributionTrackerBox.tsx';
import { AnimatedNumber } from '../components/AnimatedNumber.tsx';
import { ShareImpactSection } from '../components/ShareImpactSection.tsx';
import type { Donation, ImpactSummary, SponsorshipOpportunity } from '../shared/types.ts';
import { CATEGORY_LABELS, CITY_LABELS, STORAGE_LABELS, tLabel } from '../i18n/translations.ts';

export function LandingPage() {
  const { lang, t, navigate, apiFetch, user } = useApp();
  const [impact, setImpact] = useState<ImpactSummary | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [opportunities, setOpportunities] = useState<SponsorshipOpportunity[]>([]);

  useEffect(() => {
    apiFetch<ImpactSummary>('/api/impact').then(setImpact).catch(() => {});
    apiFetch<{ donations: Donation[] }>('/api/donations')
      .then((d) => setDonations(d.donations.slice(0, 3)))
      .catch(() => {});
    apiFetch<{ opportunities: SponsorshipOpportunity[] }>('/api/sponsorship/opportunities')
      .then((res) => setOpportunities((res.opportunities || []).slice(0, 3)))
      .catch(() => {});
  }, [apiFetch]);

  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const coreSections = [
    {
      key: 'todays-needs' as const,
      num: '01',
      title: lang === 'ar' ? 'احتياج اليوم' : "Today's Needs",
      hint: lang === 'ar' ? 'ماذا تحتاج الجمعيات؟' : 'What do charities need?',
      description:
        lang === 'ar'
          ? 'تعرّف على احتياجات الجمعيات الغذائية وساهم في معرفة ما ينقصها.'
          : 'Explore daily food needs published by verified charities and see what is most needed today.',
      cta: lang === 'ar' ? 'عرض الاحتياجات' : 'View Needs',
      route: 'todays-needs' as const,
      icon: (
        <div className="w-11 h-11 rounded-xl bg-[#166534]/10 dark:bg-emerald-500/15 text-[#166534] dark:text-emerald-400 flex items-center justify-center shrink-0">
          <HeartHandshake className="w-6 h-6" />
        </div>
      ),
    },
    {
      key: 'browse' as const,
      num: '02',
      title: lang === 'ar' ? 'فائض الطعام' : 'Surplus Food',
      hint: lang === 'ar' ? 'ماذا يتوفر لدى الشركات والمطاعم؟' : 'What is available from partners?',
      description:
        lang === 'ar'
          ? 'اكتشف الطعام والمنتجات الفائضة المتاحة من المطاعم والمتاجر والشركات.'
          : 'Discover fresh surplus food and unopened retail goods available from restaurants and stores.',
      cta: lang === 'ar' ? 'اكتشف الفائض' : 'Explore Surplus',
      route: 'browse' as const,
      icon: (
        <div className="w-11 h-11 rounded-xl bg-[#166534]/10 dark:bg-emerald-500/15 text-[#166534] dark:text-emerald-400 flex items-center justify-center shrink-0">
          <Store className="w-6 h-6" />
        </div>
      ),
    },
    {
      key: 'donate' as const,
      num: '03',
      title: lang === 'ar' ? 'تبرّع معنا' : 'Donate With Us',
      hint: lang === 'ar' ? 'كيف تستطيع أنت المساهمة؟' : 'How can you contribute?',
      description:
        lang === 'ar'
          ? 'اختر فائضًا غذائيًا وادفع قيمته لتصل المساهمة إلى مستحقيها عبر الجمعيات الشريكة.'
          : 'Select surplus food, cover its value, and partner charities will deliver it to families in need.',
      cta: lang === 'ar' ? 'ساهم الآن' : 'Contribute Now',
      route: 'donate' as const,
      icon: (
        <div className="relative w-11 h-11 rounded-xl bg-[#166534]/10 dark:bg-emerald-500/15 text-[#166534] dark:text-emerald-400 flex items-center justify-center shrink-0">
          <Heart className="w-5 h-5" />
          <Leaf className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300 absolute bottom-1.5 end-1.5" />
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* Clean Hero Section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-8 namaa-section-enter">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs sm:text-sm font-semibold text-[#166534] dark:text-emerald-400 tracking-wide">
              {t.hero.kicker}
            </p>
            <h1
              className="mt-3 font-display font-bold text-[#111812] dark:text-[#F1F5F2] leading-[1.15] tracking-tight text-balance"
              style={{ fontSize: 'clamp(2.1rem, 3.8vw, 3.35rem)' }}
            >
              {t.hero.title}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed max-w-xl">
              {lang === 'ar'
                ? 'منصة واضحة وبسيطة تساعدك خلال ثوانٍ على معرفة احتياجات الجمعيات، استكشاف فائض الطعام المتاح، أو المساهمة المباشرة في إيصال الوجبات لمستحقيها.'
                : 'A clear, welcoming platform connecting partner food surplus with charity needs—and letting anyone contribute to rescuing meals in seconds.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('donate')}
                className="min-h-[44px] px-6 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>{lang === 'ar' ? 'ابدأ المساهمة الآن' : 'Contribute Now'}</span>
                <DirArrow className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate(user ? getHomeDashboardForRole(user.role) : 'browse')}
                className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {user
                  ? t.nav.dashboard
                  : lang === 'ar'
                  ? 'استكشف الفائض المتاح'
                  : 'Explore Surplus'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[240px] sm:min-h-[320px]">
            <div className="h-full w-full rounded-xl overflow-hidden border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] aspect-[16/10]">
              <ResilientImage
                src="/src/assets/images/hero_namaa_rescue_1795020719056.jpg"
                alt={
                  lang === 'ar'
                    ? 'تجهيز وجبات فائضة صالحة للأكل في مطبخ ضيافة سعودي'
                    : 'Wholesome surplus meals packed in biodegradable containers in a Saudi hospitality kitchen'
                }
                className="w-full h-full object-cover"
                fallbackTitle="NAMAA Food Rescue"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Simplified Experience: Clear Distinction + Three Main Section Cards */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-[#E3E7DF] dark:border-[#223026] namaa-section-enter">
        <div className="max-w-4xl space-y-4 mb-8">
          <h2 className="text-xl sm:text-2xl lg:text-[1.75rem] font-bold font-display leading-snug text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar'
              ? 'في نَماء، نربط احتياج الجمعيات بفائض الشركات، ونمنحك فرصة المساهمة في إنقاذ الطعام.'
              : 'At NAMAA, we connect charity needs with corporate surplus—and give you a direct way to help rescue food.'}
          </h2>

          {/* Clear 1-line distinction across the 3 core pillars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {coreSections.map((item) => (
              <div
                key={item.key}
                className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white/80 dark:bg-[#121B15]/80 px-4 py-2.5"
              >
                <span className="font-bold text-[#166534] dark:text-emerald-400">{item.title}: </span>
                <span>{item.hint}</span>
              </div>
            ))}
          </div>
        </div>

        {/* The 3 Core Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {coreSections.map((card) => (
            <div
              key={card.key}
              className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-colors hover:border-[#166534]/50 dark:hover:border-emerald-500/50"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  {card.icon}
                  <span className="text-xs font-mono font-semibold text-[#6E7B71] dark:text-[#859489]">
                    {card.num}
                  </span>
                </div>
                <div>
                  <h3 className="text-xl font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate(card.route)}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{card.cta}</span>
                <DirArrow className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Role-Specific Focused Workspace Strip (Tailored by User Type) */}
      {user ? (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-[#E3E7DF] dark:border-[#223026] namaa-section-enter">
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
                {user.role === 'beneficiary'
                  ? lang === 'ar'
                    ? 'مساحة الجمعية الخيرية'
                    : 'Beneficiary Charity Focus'
                  : user.role === 'donor'
                  ? lang === 'ar'
                    ? 'مساحة الجهة المانحة والشريك التجاري'
                    : 'Food Donor & Partner Store Focus'
                  : user.role === 'volunteer'
                  ? lang === 'ar'
                    ? 'مساحة سفير نماء'
                    : 'NAMAA Ambassador Focus'
                  : lang === 'ar'
                  ? 'مساحة إدارة المنصة'
                  : 'Platform Governance Focus'}
              </div>
              <h2 className="text-lg sm:text-xl font-bold font-display">
                {lang === 'ar'
                  ? `أهلاً بكم، ${user.organization_name_ar}`
                  : `Welcome, ${user.organization_name}`}
              </h2>
              <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                {user.role === 'beneficiary'
                  ? lang === 'ar'
                    ? 'أدِر احتياجات اليوم للجمعية، استعرض الفائض المناسب، وتابع طلبات الاستلام بسهولة.'
                    : 'Manage daily food needs, browse matching surplus food, and track your allocation requests.'
                  : user.role === 'donor'
                  ? lang === 'ar'
                    ? 'سجّل فائض الطعام، أدِر فروع منشأتك أو شركاء التجزئة، وراجع طلبات الجمعيات الواردة.'
                    : 'Publish surplus food, manage branch operations, and approve incoming charity requests.'
                  : user.role === 'volunteer'
                  ? lang === 'ar'
                    ? 'استعرض مهام النقل المتاحة، حدّث مراحل التسليم، وتابع نقاطك.'
                    : 'View assigned delivery tasks, update transit progress, and track your impact points.'
                  : lang === 'ar'
                  ? 'راجع طلبات التوثيق والتقارير وسجل التدقيق الإداري.'
                  : 'Review organization verifications, reports, and platform audit logs.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {user.role === 'beneficiary' && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('todays-needs')}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <HeartHandshake className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'نشر وإدارة احتياجاتنا' : 'Manage Our Needs'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('browse')}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Store className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'تصفح الفائض وطلب الاستلام' : 'Browse & Request Surplus'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('requests')}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Inbox className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'إدارة الطلبات والاستلام' : 'Manage Requests'}</span>
                  </button>
                </>
              )}

              {user.role === 'donor' && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('add-food')}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <PackagePlus className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'نشر فائض طعام' : 'Publish Surplus Food'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('partners')}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Store className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'إدارة الفروع والشركاء' : 'Manage Branches & Partners'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('requests')}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Inbox className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'الطلبات الواردة' : 'Incoming Requests'}</span>
                  </button>
                </>
              )}

              {user.role === 'volunteer' && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('orders')}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Truck className="w-4 h-4" />
                    <span>{t.nav.orders}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('volunteer-dashboard')}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>{t.nav.dashboard}</span>
                  </button>
                </>
              )}

              {user.role === 'admin' && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('admin')}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t.nav.admin}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('audit-log')}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4" />
                    <span>{t.nav.auditLog}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => navigate(getHomeDashboardForRole(user.role))}
                className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>{t.nav.dashboard}</span>
              </button>
            </div>
          </div>
        </section>
      ) : (
        /* Normal Visitor View: Ready Contribution Opportunities + "Where did my contribution go?" Tracker */
        <>
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-[#E3E7DF] dark:border-[#223026] namaa-section-enter">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight">
                  {lang === 'ar' ? 'فرص مساهمة جاهزة الآن' : 'Ready Contribution Opportunities'}
                </h2>
                <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                  {lang === 'ar'
                    ? 'اختر أي وجبة أو سلة غذائية للمساهمة في إيصالها عبر الجمعيات المعتمدة.'
                    : 'Choose any surplus meal or pantry pack below to support delivery through verified charities.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('donate')}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                {lang === 'ar' ? 'عرض جميع فرص التبرع' : 'View All Contribution Options'}
              </button>
            </div>

            {opportunities.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {opportunities.map((opp) => (
                  <article
                    key={opp.id}
                    className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden">
                      <ResilientImage
                        src={opp.photo_url}
                        alt={lang === 'ar' ? opp.food_name_ar : opp.food_name}
                        className="w-full h-full object-cover"
                        fallbackTitle={opp.food_name}
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      {opp.is_sample && (
                        <div className="mb-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          {lang === 'ar' ? 'بيانات تجريبية · عرض تفاعلي' : 'Sample Demo · Interactive Preview'}
                        </div>
                      )}
                      <div className="text-xs text-[#6E7B71] dark:text-[#859489] flex flex-wrap items-center gap-1.5">
                        <span>{tLabel(CATEGORY_LABELS, opp.category, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tLabel(CITY_LABELS, opp.city, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tLabel(STORAGE_LABELS, opp.storage_requirement, lang)}</span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-[#111812] dark:text-[#F1F5F2] line-clamp-2">
                        {lang === 'ar' ? opp.food_name_ar : opp.food_name}
                      </h3>
                      <p className="mt-1 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                        {opp.partner_id
                          ? `${lang === 'ar' ? opp.partner_name_ar : opp.partner_name} (${
                              lang === 'ar' ? opp.branch_name_ar : opp.branch_name
                            })`
                          : lang === 'ar'
                          ? opp.donor_name_ar
                          : opp.donor_name}
                      </p>
                      <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#E3E7DF] dark:border-[#223026]">
                        <span className="text-sm font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
                          {opp.unit_price_sar.toFixed(2)} {lang === 'ar' ? 'ر.س / وجبة' : 'SAR / meal'}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate('donate')}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                        >
                          {lang === 'ar' ? 'ساهم الآن' : 'Contribute'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {donations.map((d) => (
                  <article
                    key={d.id}
                    className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden">
                      <ResilientImage
                        src={d.photo_url}
                        alt={lang === 'ar' ? d.food_name_ar : d.food_name}
                        className="w-full h-full object-cover"
                        fallbackTitle={d.food_name}
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <h3 className="text-base font-semibold text-[#111812] dark:text-[#F1F5F2] line-clamp-2">
                        {lang === 'ar' ? d.food_name_ar : d.food_name}
                      </h3>
                      <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#E3E7DF] dark:border-[#223026]">
                        <span className="text-sm font-semibold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
                          {d.available_meals} {t.common.meals}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate('donation-details', String(d.id))}
                          className="text-sm font-semibold hover:text-[#166534] dark:hover:text-emerald-400 cursor-pointer"
                        >
                          {t.common.viewDetails}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Question 4 Answered Directly: "Where did my contribution go?" */}
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 namaa-section-enter">
            <ContributionTrackerBox onDonateClick={() => navigate('donate')} />
          </section>
        </>
      )}

      {/* Clean Impact Figures + Quick Return / Account Entry */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-[#E3E7DF] dark:border-[#223026] namaa-section-enter">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
            <div className="text-xs font-medium text-[#6E7B71] dark:text-[#859489]">{t.stats.mealsRescued}</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111812] dark:text-[#F1F5F2]">
              <AnimatedNumber value={impact ? impact.total_meals_rescued : 1470} />
            </div>
          </div>
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
            <div className="text-xs font-medium text-[#6E7B71] dark:text-[#859489]">{t.stats.foodKg}</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111812] dark:text-[#F1F5F2]">
              <AnimatedNumber value={impact ? impact.total_kg_redistributed : 620.4} decimals={1} />
            </div>
          </div>
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
            <div className="text-xs font-medium text-[#6E7B71] dark:text-[#859489]">{t.stats.verifiedPartners}</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111812] dark:text-[#F1F5F2]">
              <AnimatedNumber
                value={
                  impact
                    ? impact.participating_donors + impact.verified_beneficiaries + impact.active_volunteers
                    : 9
                }
              />
            </div>
          </div>
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
            <div className="text-xs font-medium text-[#6E7B71] dark:text-[#859489]">{t.stats.successRate}</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
              <AnimatedNumber value={impact ? impact.success_rate : 97} suffix="%" />
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#6E7B71] dark:text-[#859489]">
          <span>{t.stats.sampleNotice}</span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('impact')}
              className="font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {t.nav.impact}
            </button>
            <button
              type="button"
              onClick={() => navigate('faqs')}
              className="font-semibold hover:underline cursor-pointer"
            >
              {lang === 'ar' ? 'الأسئلة الشائعة والدليل' : 'Help & Guide'}
            </button>
            {!user && (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="font-semibold hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'دخول الجهات والشركاء' : 'Partner & Charity Sign In'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Visitor & Community Feature: Share the Impact */}
      <ShareImpactSection impact={impact} />
    </div>
  );
}
