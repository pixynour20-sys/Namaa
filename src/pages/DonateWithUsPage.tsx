import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Building2,
  Store,
  UtensilsCrossed,
  Hotel,
  Croissant,
  MapPin,
  ShieldCheck,
  Clock,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  HeartHandshake,
  Sparkles,
  PackageCheck,
  Truck,
  Leaf,
  Lock,
  Search,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ResilientImage } from '../components/ResilientImage.tsx';
import { ContributionTrackerBox } from '../components/ContributionTrackerBox.tsx';
import type {
  VerifiedCharitySummary,
  DonationProviderSummary,
  DonationProviderItem,
  SponsorshipContribution,
  SponsorshipStage,
} from '../shared/types.ts';
import {
  CATEGORY_LABELS,
  CITY_LABELS,
  STORAGE_LABELS,
  tLabel,
} from '../i18n/translations.ts';

type WizardStep = 1 | 2 | 3 | 4 | 'thank-you';
type ProviderFilter = 'all' | 'retail' | 'restaurant' | 'hotel_bakery';

interface GatewayStatus {
  configured: boolean;
  mode: 'licensed_live' | 'disclosure_only';
  provider_label_en: string;
  provider_label_ar: string;
  required_integrations: string[];
}

function CharityCrest({
  nameAr,
  city,
  selected,
}: {
  nameAr: string;
  city: string;
  selected?: boolean;
}) {
  const shortWord = useMemo(() => {
    const cleaned = nameAr
      .replace(/جمعية|مؤسسة|مطبخ|دار|الخيرية/g, '')
      .trim()
      .split(/\s+/)[0];
    return cleaned ? cleaned.slice(0, 3) : 'نماء';
  }, [nameAr]);

  return (
    <div
      className={`w-12 h-12 rounded-xl border flex flex-col items-center justify-center shrink-0 transition-colors ${
        selected
          ? 'bg-[#166534] border-[#166534] text-white dark:bg-emerald-600 dark:border-emerald-500'
          : 'bg-[#EFF2EC] dark:bg-[#19251D] border-[#DCE2D7] dark:border-[#26362B] text-[#166534] dark:text-emerald-400'
      }`}
      aria-label={`${nameAr} - ${city}`}
    >
      <Building2 className="w-5 h-5" />
      <span className="text-[9px] font-bold leading-none mt-0.5 tracking-tight">
        {shortWord}
      </span>
    </div>
  );
}

function ProviderBadgeIcon({
  category,
  selected,
}: {
  category: DonationProviderSummary['provider_category'];
  selected?: boolean;
}) {
  const baseClass = `w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
    selected
      ? 'bg-[#166534] border-[#166534] text-white dark:bg-emerald-600 dark:border-emerald-500'
      : 'bg-[#EFF2EC] dark:bg-[#19251D] border-[#DCE2D7] dark:border-[#26362B] text-[#166534] dark:text-emerald-400'
  }`;

  if (category === 'retail') {
    return (
      <div className={baseClass}>
        <Store className="w-5 h-5" />
      </div>
    );
  }
  if (category === 'hotel') {
    return (
      <div className={baseClass}>
        <Hotel className="w-5 h-5" />
      </div>
    );
  }
  if (category === 'bakery') {
    return (
      <div className={baseClass}>
        <Croissant className="w-5 h-5" />
      </div>
    );
  }
  return (
    <div className={baseClass}>
      <UtensilsCrossed className="w-5 h-5" />
    </div>
  );
}

function DonationTrackingSubView({
  trackingCode,
  onBack,
}: {
  trackingCode: string;
  onBack: () => void;
}) {
  const { lang, user, apiFetch, notifyToast } = useApp();
  const [contribution, setContribution] = useState<SponsorshipContribution | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [advancing, setAdvancing] = useState(false);

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  const loadContribution = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ contribution: SponsorshipContribution }>(
        `/api/sponsorship/contributions/${encodeURIComponent(trackingCode)}`
      );
      setContribution(res.contribution);
    } catch (err: any) {
      setContribution(null);
      setErrorMsg(
        err?.message ||
          (lang === 'ar'
            ? 'لم يتم العثور على تفاصيل التبرع المطلوب.'
            : 'Contribution details were not found.')
      );
    } finally {
      setLoading(false);
    }
  }, [trackingCode, apiFetch, lang]);

  useEffect(() => {
    loadContribution();
  }, [loadContribution]);

  const canCharityAdvance =
    contribution &&
    contribution.stage !== 'distributed' &&
    Boolean(user && (user.role === 'admin' || user.id === contribution.beneficiary_id));

  const canSimulateAdvance =
    contribution &&
    contribution.stage !== 'distributed' &&
    contribution.is_sample &&
    !canCharityAdvance;

  const nextActionLabel = (stage: SponsorshipStage) => {
    if (stage === 'awaiting_pickup') {
      return lang === 'ar' ? 'تأكيد استلام الطعام' : 'Confirm Food Picked Up';
    }
    if (stage === 'picked_up') {
      return lang === 'ar' ? 'بدء التوزيع للمستفيدين' : 'Start Distribution';
    }
    if (stage === 'distributing') {
      return lang === 'ar' ? 'تأكيد إتمام التوزيع' : 'Confirm Distribution Complete';
    }
    return lang === 'ar' ? 'تم التوزيع' : 'Distributed';
  };

  const handleAdvanceStage = async () => {
    if (!contribution) return;
    setAdvancing(true);
    try {
      const res = await apiFetch<{ contribution: SponsorshipContribution }>(
        `/api/sponsorship/contributions/${encodeURIComponent(contribution.tracking_code)}/advance`,
        { method: 'POST' }
      );
      setContribution(res.contribution);
      notifyToast(
        'success',
        lang === 'ar'
          ? `تم تحديث المرحلة إلى: ${res.contribution.stage_label_ar}`
          : `Stage updated to: ${res.contribution.stage_label_en}`
      );
    } catch (err: any) {
      notifyToast('error', err?.message || 'Unable to advance stage');
    } finally {
      setAdvancing(false);
    }
  };

  const stageIcon = (key: SponsorshipStage, done: boolean, active: boolean) => {
    const cls = `w-5 h-5 ${
      done || active
        ? 'text-[#166534] dark:text-emerald-400'
        : 'text-[#6E7B71] dark:text-[#859489]'
    }`;
    if (key === 'awaiting_pickup') return <Clock className={cls} />;
    if (key === 'picked_up') return <PackageCheck className={cls} />;
    if (key === 'distributing') return <Truck className={cls} />;
    return <CheckCircle2 className={cls} />;
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 namaa-page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{lang === 'ar' ? 'العودة إلى ساهم معنا' : 'Back to Donate With Us'}</span>
        </button>

        {contribution && (
          <div className="text-xs sm:text-sm font-mono font-bold text-[#166534] dark:text-emerald-400">
            {contribution.tracking_code}
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 space-y-4 animate-pulse">
          <div className="h-6 w-1/3 rounded bg-[#EFF2EC] dark:bg-[#19251D]" />
          <div className="h-32 rounded bg-[#EFF2EC] dark:bg-[#19251D]" />
          <div className="h-24 rounded bg-[#EFF2EC] dark:bg-[#19251D]" />
        </div>
      ) : errorMsg || !contribution ? (
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto" />
          <h2 className="text-lg font-bold font-display">
            {lang === 'ar' ? 'تعذر عرض تفاصيل التبرع' : 'Contribution Not Found'}
          </h2>
          <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA] max-w-md mx-auto">
            {errorMsg}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer"
          >
            {lang === 'ar' ? 'ابدأ تبرعًا جديدًا' : 'Start New Contribution'}
          </button>
        </div>
      ) : (
        <>
          {/* Header & Full Donation Details */}
          <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E3E7DF] dark:border-[#223026] pb-5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#166534] dark:text-emerald-400">
                    {lang === 'ar' ? 'تفاصيل التبرع ومتابعة الأثر' : 'Donation Details & Impact Tracking'}
                  </span>
                  {contribution.is_sample && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 dark:text-amber-300 font-semibold">
                        {lang === 'ar' ? 'عرض تجريبي تفاعلي' : 'Interactive Sample Record'}
                      </span>
                    </>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                  {lang === 'ar' ? contribution.food_name_ar : contribution.food_name}
                </h1>
                <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                  {lang === 'ar' ? 'المساهم:' : 'Contributor:'}{' '}
                  <span className="font-semibold text-[#111812] dark:text-[#F1F5F2]">
                    {contribution.contributor_name}
                  </span>{' '}
                  · {lang === 'ar' ? 'تاريخ التسجيل:' : 'Recorded:'}{' '}
                  <span className="font-mono">
                    {new Date(contribution.created_at).toLocaleString()}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="px-3.5 py-2 rounded-lg border border-[#166534]/30 dark:border-emerald-500/40 bg-[#166534]/10 dark:bg-emerald-950/30 text-xs sm:text-sm font-bold text-[#166534] dark:text-emerald-400">
                  {lang === 'ar' ? 'الحالة الحالية:' : 'Current Stage:'}{' '}
                  {lang === 'ar' ? contribution.stage_label_ar : contribution.stage_label_en}
                </div>

                {(canCharityAdvance || canSimulateAdvance) && (
                  <button
                    type="button"
                    disabled={advancing}
                    onClick={handleAdvanceStage}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    {advancing
                      ? '...'
                      : canCharityAdvance
                      ? nextActionLabel(contribution.stage)
                      : lang === 'ar'
                      ? `${nextActionLabel(contribution.stage)} (محاكاة تجريبية)`
                      : `${nextActionLabel(contribution.stage)} (Demo Simulation)`}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 rounded-xl overflow-hidden border border-[#E3E7DF] dark:border-[#223026] aspect-[16/10]">
                <ResilientImage
                  src={contribution.photo_url}
                  alt={lang === 'ar' ? contribution.food_name_ar : contribution.food_name}
                  className="w-full h-full object-cover"
                  fallbackTitle={contribution.food_name}
                />
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 space-y-1.5">
                  <div className="text-xs font-semibold text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'الجمعية الخيرية المستفيدة' : 'Selected Receiving Charity'}
                  </div>
                  <div className="text-sm font-bold text-[#111812] dark:text-[#F1F5F2] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#166534] dark:text-emerald-400 shrink-0" />
                    <span>
                      {lang === 'ar' ? contribution.beneficiary_name_ar : contribution.beneficiary_name}
                    </span>
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    {tLabel(CITY_LABELS, contribution.beneficiary_city, lang)} ({contribution.beneficiary_district})
                    {contribution.beneficiary_license && (
                      <>
                        {' · '}
                        <span className="font-mono">{contribution.beneficiary_license}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 space-y-1.5">
                  <div className="text-xs font-semibold text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'جهة التبرع والموقع' : 'Providing Partner & Pickup'}
                  </div>
                  <div className="text-sm font-bold text-[#111812] dark:text-[#F1F5F2] flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#166534] dark:text-emerald-400 shrink-0" />
                    <span>
                      {lang === 'ar' ? contribution.provider_name_ar : contribution.provider_name}
                      {contribution.branch_name_ar || contribution.branch_name
                        ? ` · ${lang === 'ar' ? contribution.branch_name_ar : contribution.branch_name}`
                        : ''}
                    </span>
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    {tLabel(CITY_LABELS, contribution.city, lang)} ({contribution.district}) ·{' '}
                    {contribution.pickup_address}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 space-y-1.5">
                  <div className="text-xs font-semibold text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'الكمية والتفاصيل الغذائية' : 'Quantity & Food Details'}
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-[#111812] dark:text-[#F1F5F2]">
                    {contribution.quantity} {lang === 'ar' ? 'وجبة / حصة' : 'meals / packs'}
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    {tLabel(CATEGORY_LABELS, contribution.category, lang)} ·{' '}
                    {tLabel(STORAGE_LABELS, contribution.storage_requirement, lang)}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 space-y-1.5">
                  <div className="text-xs font-semibold text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'قيمة المساهمة التقديرية' : 'Contribution Value'}
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
                    {contribution.total_amount_sar > 0
                      ? `${contribution.total_amount_sar.toFixed(2)} ${lang === 'ar' ? 'ر.س' : 'SAR'}`
                      : lang === 'ar'
                      ? 'توجيه فائض غذائي مباشر'
                      : 'Direct Surplus Allocation'}
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    {contribution.notes
                      ? contribution.notes
                      : lang === 'ar'
                      ? 'تم إشعار الجمعية الخيرية بالاستلام والتنسيق.'
                      : 'Partner charity notified for handover coordination.'}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4-Stage Tracking Timeline */}
          <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                  {lang === 'ar' ? 'مراحل وصول وتوزيع التبرع' : 'Delivery & Distribution Stages'}
                </h2>
                <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-1">
                  {lang === 'ar'
                    ? 'يتم تحديث كل مرحلة فور تأكيد استلام الطعام وتوزيعه من قِبل الجمعية الخيرية.'
                    : 'Each stage updates as the receiving charity confirms pickup and distribution.'}
                </p>
              </div>
              <span className="text-xs font-mono text-[#6E7B71] dark:text-[#859489]">
                {contribution.stage_index + 1} / 4
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {contribution.timeline.map((step, idx) => {
                const isCurrent = idx === contribution.stage_index;
                return (
                  <div
                    key={step.key}
                    className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
                      step.done
                        ? isCurrent
                          ? 'border-[#166534] dark:border-emerald-500 bg-[#166534]/10 dark:bg-emerald-950/30'
                          : 'border-[#166534]/40 dark:border-emerald-600/40 bg-[#F7F8F5] dark:bg-[#0B110D]'
                        : 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5]/60 dark:bg-[#0B110D]/60 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-[#6E7B71] dark:text-[#859489]">
                        {lang === 'ar' ? `المرحلة ${['١', '٢', '٣', '٤'][idx]}` : `Stage ${idx + 1}`}
                      </span>
                      {stageIcon(step.key, step.done, isCurrent)}
                    </div>

                    <div className="text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
                      {lang === 'ar' ? step.label_ar : step.label_en}
                    </div>

                    <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
                      {lang === 'ar' ? step.description_ar : step.description_en}
                    </p>

                    {step.time && (
                      <div className="pt-1 border-t border-[#E3E7DF] dark:border-[#223026] text-[11px] font-mono text-[#6E7B71] dark:text-[#859489]">
                        {new Date(step.time).toLocaleString()}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export function DonateWithUsPage() {
  const { lang, user, pageParam, navigate, apiFetch, notifyToast } = useApp();

  const [step, setStep] = useState<WizardStep>(1);
  const [charities, setCharities] = useState<VerifiedCharitySummary[]>([]);
  const [providers, setProviders] = useState<DonationProviderSummary[]>([]);
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatus | null>(null);
  const [recentContributions, setRecentContributions] = useState<SponsorshipContribution[]>([]);
  const [loading, setLoading] = useState(true);

  const [charityQuery, setCharityQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<ProviderFilter>('all');
  const [providerQuery, setProviderQuery] = useState('');

  const [selectedCharity, setSelectedCharity] = useState<VerifiedCharitySummary | null>(null);
  const [selectedProviderKey, setSelectedProviderKey] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<DonationProviderItem | null>(null);
  const [selectedQty, setSelectedQty] = useState<number>(1);
  const [contributorName, setContributorName] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedContribution, setCompletedContribution] = useState<SponsorshipContribution | null>(
    null
  );
  const [trackedCode, setTrackedCode] = useState<string | null>(null);

  const NextArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const PrevArrow = lang === 'ar' ? ArrowRight : ArrowLeft;

  const loadWizardData = useCallback(async () => {
    setLoading(true);
    try {
      const [charitiesRes, providersRes, contribsRes] = await Promise.all([
        apiFetch<{ charities: VerifiedCharitySummary[] }>('/api/sponsorship/verified-charities'),
        apiFetch<{ providers: DonationProviderSummary[]; gateway_status: GatewayStatus }>(
          '/api/sponsorship/providers'
        ),
        apiFetch<{ contributions: SponsorshipContribution[] }>('/api/sponsorship/contributions').catch(
          () => ({ contributions: [] })
        ),
      ]);
      setCharities(charitiesRes.charities || []);
      setProviders(providersRes.providers || []);
      setGatewayStatus(providersRes.gateway_status || null);
      setRecentContributions(contribsRes.contributions || []);
    } catch (err: any) {
      notifyToast('error', err?.message || 'Unable to load donation options');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, notifyToast]);

  useEffect(() => {
    if (!pageParam) {
      loadWizardData();
    }
  }, [pageParam, loadWizardData]);

  // Keep selectedProvider synchronized with refreshed providers
  const selectedProvider = useMemo(
    () => providers.find((p) => p.provider_key === selectedProviderKey) || null,
    [providers, selectedProviderKey]
  );

  // If the page is opened with a tracking code parameter (e.g., #/donate/NAMAA-2026-1042),
  // display the dedicated Donation Details & 4-Stage Tracking sub-view.
  if (pageParam) {
    return (
      <DonationTrackingSubView
        trackingCode={pageParam}
        onBack={() => navigate('donate')}
      />
    );
  }

  const filteredCharities = charities.filter((c) => {
    if (!charityQuery.trim()) return true;
    const needle = charityQuery.trim().toLowerCase();
    return (
      c.organization_name.toLowerCase().includes(needle) ||
      c.organization_name_ar.toLowerCase().includes(needle) ||
      c.city.toLowerCase().includes(needle) ||
      c.district.toLowerCase().includes(needle) ||
      (c.license_number || '').toLowerCase().includes(needle)
    );
  });

  const filteredProviders = providers.filter((p) => {
    if (providerFilter === 'retail' && p.provider_category !== 'retail') return false;
    if (providerFilter === 'restaurant' && p.provider_category !== 'restaurant') return false;
    if (
      providerFilter === 'hotel_bakery' &&
      p.provider_category !== 'hotel' &&
      p.provider_category !== 'bakery'
    ) {
      return false;
    }
    if (!providerQuery.trim()) return true;
    const needle = providerQuery.trim().toLowerCase();
    return (
      p.name_ar.toLowerCase().includes(needle) ||
      p.name_en.toLowerCase().includes(needle) ||
      p.cities.some((c) => c.toLowerCase().includes(needle)) ||
      p.items.some(
        (it) =>
          it.food_name_ar.toLowerCase().includes(needle) ||
          it.food_name.toLowerCase().includes(needle)
      )
    );
  });

  const clampQty = (val: number, max: number) => {
    if (!Number.isFinite(val)) return 1;
    return Math.min(Math.max(1, Math.floor(val)), Math.max(1, max));
  };

  const handleSelectCharity = (charity: VerifiedCharitySummary) => {
    setSelectedCharity(charity);
    setSubmitError(null);
    setStep(2);
  };

  const handleSelectProvider = (provider: DonationProviderSummary) => {
    if (selectedProviderKey !== provider.provider_key) {
      setSelectedProviderKey(provider.provider_key);
      // Keep item if it still belongs to this provider; otherwise clear cleanly
      if (!provider.items.some((it) => it.id === selectedItem?.id)) {
        setSelectedItem(null);
        setSelectedQty(1);
      }
    }
    setSubmitError(null);
    setStep(3);
  };

  const handleSelectItem = (item: DonationProviderItem, qty?: number) => {
    setSelectedItem(item);
    const chosenQty = clampQty(qty ?? (selectedItem?.id === item.id ? selectedQty : Math.min(item.available_meals, 5)), item.available_meals);
    setSelectedQty(chosenQty);
    setSubmitError(null);
    setStep(4);
  };

  const canJumpToStep = (target: 1 | 2 | 3 | 4) => {
    if (step === 'thank-you') return false;
    if (target === 1) return true;
    if (target === 2) return Boolean(selectedCharity);
    if (target === 3) return Boolean(selectedCharity && selectedProvider);
    if (target === 4) return Boolean(selectedCharity && selectedProvider && selectedItem);
    return false;
  };

  const handleConfirmContribution = async () => {
    if (!selectedCharity || !selectedItem) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await apiFetch<{ tracking_code: string; contribution: SponsorshipContribution }>(
        '/api/sponsorship/contribute',
        {
          method: 'POST',
          body: JSON.stringify({
            beneficiary_id: selectedCharity.id,
            donation_id: selectedItem.id,
            quantity: selectedQty,
            contributor_name:
              contributorName.trim() ||
              (user ? (lang === 'ar' ? user.name_ar : user.name) : undefined),
            notes: notes.trim(),
          }),
        }
      );

      setCompletedContribution(res.contribution);
      setTrackedCode(res.tracking_code);
      setStep('thank-you');
      notifyToast(
        'success',
        lang === 'ar'
          ? `تم تسجيل تبرعك بنجاح برقم ${res.tracking_code}`
          : `Contribution registered: ${res.tracking_code}`
      );
      // Refresh available quantities & recent contributions in background
      loadWizardData();
    } catch (err: any) {
      setSubmitError(
        err?.message ||
          (lang === 'ar'
            ? 'تعذر إتمام تسجيل التبرع. يرجى التحقق من الكمية المتاحة والمحاولة مجددًا.'
            : 'Unable to register contribution. Please verify availability and try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetWizard = () => {
    setSelectedCharity(null);
    setSelectedProviderKey(null);
    setSelectedItem(null);
    setSelectedQty(1);
    setContributorName('');
    setNotes('');
    setSubmitError(null);
    setCompletedContribution(null);
    setStep(1);
  };

  const providerCategoryLabel = (cat: DonationProviderSummary['provider_category']) => {
    if (cat === 'retail') return lang === 'ar' ? 'شريك تجاري' : 'Commercial Partner';
    if (cat === 'hotel') return lang === 'ar' ? 'فندق مشارك' : 'Participating Hotel';
    if (cat === 'bakery') return lang === 'ar' ? 'مخبز / مقهى مشارك' : 'Bakery / Cafe';
    return lang === 'ar' ? 'مطعم وضيافة' : 'Restaurant & Hospitality';
  };

  const wizardSteps: { num: 1 | 2 | 3 | 4; labelAr: string; labelEn: string }[] = [
    { num: 1, labelAr: 'اختيار الجمعية الخيرية', labelEn: 'Choose Charity' },
    { num: 2, labelAr: 'اختيار جهة التبرع', labelEn: 'Choose Provider' },
    { num: 3, labelAr: 'اختيار التبرع', labelEn: 'Choose Food Item' },
    { num: 4, labelAr: 'تأكيد التبرع', labelEn: 'Confirm Donation' },
  ];

  const totalValueSar = selectedItem
    ? Math.round(selectedQty * (selectedItem.unit_price_sar || 0) * 100) / 100
    : 0;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 namaa-page-enter">
      {/* Section Header */}
      <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="max-w-3xl space-y-2.5">
            <p className="text-xs sm:text-sm font-semibold text-[#166534] dark:text-emerald-400">
              {lang === 'ar' ? 'ساهم معنا · تبرّع معنا' : 'Contribute With Us · Donate With Us'}
            </p>
            <h1
              className="font-display font-bold text-[#111812] dark:text-[#F1F5F2] leading-[1.2] tracking-tight text-balance"
              style={{ fontSize: 'clamp(1.65rem, 3vw, 2.5rem)' }}
            >
              {lang === 'ar'
                ? 'وجّه عطاءك بخطوات واضحة من الشريك إلى الجمعية التي تختارها.'
                : 'Direct your generosity step by step from verified partners to the charity of your choice.'}
            </h1>
            <p className="text-sm sm:text-base text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
              {lang === 'ar'
                ? 'اختر الجمعية الخيرية المستفيدة أولًا، ثم الجهة المشاركة، ثم فائض الطعام المتاح، لتتولى الجمعية استلامه وتوزيعه مع متابعة لحظية لمراحل وصول أثر تبرعك.'
                : 'Select your preferred verified charity first, pick an active participating restaurant, hotel, bakery, or commercial partner, choose available surplus food, and track every handover and distribution stage.'}
            </p>
          </div>

          <div className="shrink-0 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => document.getElementById('donate-tracker')?.scrollIntoView({ behavior: 'smooth' })}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              {lang === 'ar' ? 'تتبّع تبرعًا سابقًا' : 'Track Existing Donation'}
            </button>
          </div>
        </div>

        {/* Interactive 4-Step Progress Indicator */}
        {step !== 'thank-you' && (
          <nav
            aria-label={lang === 'ar' ? 'خطوات التبرع' : 'Donation Steps'}
            className="pt-4 border-t border-[#E3E7DF] dark:border-[#223026] grid grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {wizardSteps.map((ws) => {
              const isActive = step === ws.num;
              const isDone = typeof step === 'number' && step > ws.num;
              const clickable = canJumpToStep(ws.num);
              return (
                <button
                  key={ws.num}
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && setStep(ws.num)}
                  className={`text-start rounded-xl border p-3.5 transition-all flex items-center gap-3 ${
                    isActive
                      ? 'border-[#166534] dark:border-emerald-500 bg-[#166534]/10 dark:bg-emerald-950/35'
                      : isDone
                      ? 'border-[#166534]/40 dark:border-emerald-600/40 bg-[#F7F8F5] dark:bg-[#0B110D] hover:border-[#166534] cursor-pointer'
                      : clickable
                      ? 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] hover:border-[#166534]/50 cursor-pointer'
                      : 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5]/50 dark:bg-[#0B110D]/50 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-full font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-[#166534] text-white dark:bg-emerald-600'
                        : isDone
                        ? 'bg-[#166534]/20 text-[#166534] dark:bg-emerald-500/20 dark:text-emerald-400'
                        : 'bg-[#E3E7DF] text-[#4B574E] dark:bg-[#223026] dark:text-[#B7C4BA]'
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="w-4 h-4" /> : ws.num}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#111812] dark:text-[#F1F5F2] truncate">
                      {lang === 'ar' ? ws.labelAr : ws.labelEn}
                    </div>
                    <div className="text-[11px] text-[#6E7B71] dark:text-[#859489] truncate mt-0.5">
                      {ws.num === 1 && selectedCharity
                        ? lang === 'ar'
                          ? selectedCharity.organization_name_ar
                          : selectedCharity.organization_name
                        : ws.num === 2 && selectedProvider
                        ? lang === 'ar'
                          ? selectedProvider.name_ar
                          : selectedProvider.name_en
                        : ws.num === 3 && selectedItem
                        ? lang === 'ar'
                          ? selectedItem.food_name_ar
                          : selectedItem.food_name
                        : isActive
                        ? lang === 'ar'
                          ? 'الخطوة الحالية'
                          : 'Current step'
                        : lang === 'ar'
                        ? 'متاح عند الاختيار'
                        : 'Pending'}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        )}
      </section>

      {/* Main Wizard Area */}
      {loading && step !== 'thank-you' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-44 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] animate-pulse"
            />
          ))}
        </div>
      ) : step === 1 ? (
        /* ================= STEP 1: CHOOSE CHARITY ================= */
        <section className="space-y-5 namaa-section-enter">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                {lang === 'ar' ? 'أولًا: اختيار الجمعية الخيرية' : 'Step 1: Choose Verified Charity'}
              </h2>
              <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-1">
                {lang === 'ar'
                  ? 'اختر الجمعية المسجلة والمعتمدة التي ترغب في توجيه تبرعك إليها.'
                  : 'Select a registered, verified charity on NAMAA to receive your contribution.'}
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#6E7B71] absolute top-3 start-3" />
              <input
                type="text"
                value={charityQuery}
                onChange={(e) => setCharityQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث باسم الجمعية أو المدينة...' : 'Search charity or city...'}
                className="w-full min-h-[42px] ps-9 pe-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
              />
            </div>
          </div>

          {filteredCharities.length === 0 ? (
            <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 text-center text-sm text-[#4B574E] dark:text-[#B7C4BA]">
              {lang === 'ar'
                ? 'لا توجد جمعيات مطابقة لبحثك حاليًا.'
                : 'No verified charities matched your search.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredCharities.map((charity) => {
                const isSelected = selectedCharity?.id === charity.id;
                return (
                  <article
                    key={charity.id}
                    className={`rounded-xl border p-5 sm:p-6 bg-white dark:bg-[#121B15] flex flex-col justify-between gap-4 transition-colors ${
                      isSelected
                        ? 'border-[#166534] dark:border-emerald-500 ring-1 ring-[#166534]/30'
                        : 'border-[#E3E7DF] dark:border-[#223026]'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <CharityCrest
                        nameAr={charity.organization_name_ar}
                        city={charity.city}
                        selected={isSelected}
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-base font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                            {lang === 'ar' ? charity.organization_name_ar : charity.organization_name}
                          </h3>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534] dark:text-emerald-400">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'جمعية معتمدة' : 'Verified'}</span>
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#6E7B71]" />
                            {tLabel(CITY_LABELS, charity.city, lang)} – {charity.district}
                          </span>
                          {charity.license_number && (
                            <span className="font-mono text-[11px] text-[#6E7B71] dark:text-[#859489]">
                              {charity.license_number}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#6E7B71] dark:text-[#859489]">
                          {charity.capacity_meals ? (
                            <span>
                              {lang === 'ar'
                                ? `السعة اليومية: ${charity.capacity_meals} وجبة`
                                : `Daily capacity: ${charity.capacity_meals} meals`}
                            </span>
                          ) : null}
                          {charity.trust_score ? (
                            <span>
                              {lang === 'ar'
                                ? `مؤشر الثقة: ${charity.trust_score}/100`
                                : `Trust Score: ${charity.trust_score}/100`}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E3E7DF] dark:border-[#223026] flex items-center justify-between gap-3">
                      <span className="text-xs text-[#6E7B71] dark:text-[#859489]">
                        {isSelected
                          ? lang === 'ar'
                            ? 'تم اختيار هذه الجمعية'
                            : 'Selected charity'
                          : lang === 'ar'
                          ? 'جاهزة لاستلام التبرعات'
                          : 'Ready for direct allocation'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectCharity(charity)}
                        className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-[#166534] text-white'
                            : 'bg-[#166534] hover:bg-[#14532D] text-white'
                        }`}
                      >
                        <span>{lang === 'ar' ? 'اختيار الجمعية' : 'Select Charity'}</span>
                        <NextArrow className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : step === 2 ? (
        /* ================= STEP 2: CHOOSE PROVIDER ================= */
        <section className="space-y-5 namaa-section-enter">
          <div className="rounded-xl border border-[#166534]/30 dark:border-emerald-600/40 bg-[#166534]/5 dark:bg-emerald-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs sm:text-sm">
              <Building2 className="w-5 h-5 text-[#166534] dark:text-emerald-400 shrink-0" />
              <div>
                <span className="text-[#6E7B71] dark:text-[#859489]">
                  {lang === 'ar' ? 'الجمعية الخيرية المختارة:' : 'Selected Charity:'}
                </span>{' '}
                <strong className="text-[#111812] dark:text-[#F1F5F2]">
                  {lang === 'ar'
                    ? selectedCharity?.organization_name_ar
                    : selectedCharity?.organization_name}
                </strong>{' '}
                <span className="text-[#4B574E] dark:text-[#B7C4BA]">
                  ({selectedCharity ? tLabel(CITY_LABELS, selectedCharity.city, lang) : ''})
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline self-start sm:self-auto cursor-pointer"
            >
              {lang === 'ar' ? 'تغيير الجمعية' : 'Change Charity'}
            </button>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                {lang === 'ar' ? 'ثانيًا: اختيار جهة التبرع المشاركة' : 'Step 2: Choose Participating Provider'}
              </h2>
              <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-1">
                {lang === 'ar'
                  ? 'تُعرض فقط الجهات المسجلة والمشاركة فعليًا في المنصة ولديها فائض غذائي متاح الآن.'
                  : 'Only verified partners, restaurants, hotels, and bakeries with active surplus are listed.'}
              </p>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#6E7B71] absolute top-3 start-3" />
              <input
                type="text"
                value={providerQuery}
                onChange={(e) => setProviderQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث باسم الجهة أو المدينة...' : 'Search partner or city...'}
                className="w-full min-h-[42px] ps-9 pe-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
              />
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', ar: 'جميع الجهات المشاركة', en: 'All Providers' },
                { id: 'retail', ar: 'الشركاء التجاريون', en: 'Commercial Partners' },
                { id: 'restaurant', ar: 'المطاعم والضيافة', en: 'Restaurants' },
                { id: 'hotel_bakery', ar: 'الفنادق والمخابز', en: 'Hotels & Bakeries' },
              ] as { id: ProviderFilter; ar: string; en: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setProviderFilter(tab.id)}
                className={`min-h-[38px] px-4 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold cursor-pointer ${
                  providerFilter === tab.id
                    ? 'border-[#166534] bg-[#166534] text-white dark:border-emerald-500 dark:bg-emerald-600'
                    : 'border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-[#4B574E] dark:text-[#B7C4BA] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D]'
                }`}
              >
                {lang === 'ar' ? tab.ar : tab.en}
              </button>
            ))}
          </div>

          {filteredProviders.length === 0 ? (
            <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 text-center text-sm text-[#4B574E] dark:text-[#B7C4BA]">
              {lang === 'ar'
                ? 'لا توجد جهات مشاركة متاحة ضمن هذا التصنيف حاليًا.'
                : 'No active participating providers matched this filter.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProviders.map((provider) => {
                const isSelected = selectedProviderKey === provider.provider_key;
                return (
                  <article
                    key={provider.provider_key}
                    className={`rounded-xl border p-5 bg-white dark:bg-[#121B15] flex flex-col justify-between gap-4 ${
                      isSelected
                        ? 'border-[#166534] dark:border-emerald-500 ring-1 ring-[#166534]/30'
                        : 'border-[#E3E7DF] dark:border-[#223026]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <ProviderBadgeIcon
                          category={provider.provider_category}
                          selected={isSelected}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-[#166534] dark:text-emerald-400">
                            {providerCategoryLabel(provider.provider_category)}
                          </div>
                          <h3 className="text-base font-bold font-display text-[#111812] dark:text-[#F1F5F2] mt-0.5">
                            {lang === 'ar' ? provider.name_ar : provider.name_en}
                          </h3>
                        </div>
                      </div>

                      <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#6E7B71] shrink-0" />
                          <span>
                            {provider.cities
                              .map((c) => tLabel(CITY_LABELS, c, lang))
                              .join(' · ')}
                          </span>
                        </div>
                        {provider.branches.length > 0 && (
                          <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
                            {lang === 'ar'
                              ? `الفروع المشاركة: ${provider.branches
                                  .slice(0, 2)
                                  .map((b) => b.branch_name_ar)
                                  .join('، ')}`
                              : `Branches: ${provider.branches
                                  .slice(0, 2)
                                  .map((b) => b.branch_name)
                                  .join(', ')}`}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E3E7DF] dark:border-[#223026] text-xs">
                        <span className="font-mono font-semibold text-[#111812] dark:text-[#F1F5F2]">
                          {provider.item_count}{' '}
                          {lang === 'ar' ? 'عروض متاحة' : 'active items'}
                        </span>
                        <span className="font-mono font-bold text-[#166534] dark:text-emerald-400">
                          {provider.total_available_meals} {lang === 'ar' ? 'وجبة' : 'meals'}
                        </span>
                      </div>

                      {provider.has_sample_items && !provider.has_live_items && (
                        <div className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                          {lang === 'ar'
                            ? 'عروض تجريبية تفاعلية للمعاينة'
                            : 'Interactive sample listings'}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectProvider(provider)}
                      className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>{lang === 'ar' ? 'عرض المنتجات المتاحة' : 'View Available Surplus'}</span>
                      <NextArrow className="w-4 h-4" />
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PrevArrow className="w-4 h-4" />
              <span>{lang === 'ar' ? 'الرجوع لاختيار الجمعية' : 'Back to Charities'}</span>
            </button>
          </div>
        </section>
      ) : step === 3 ? (
        /* ================= STEP 3: CHOOSE SURPLUS ITEM ================= */
        <section className="space-y-5 namaa-section-enter">
          <div className="rounded-xl border border-[#166534]/30 dark:border-emerald-600/40 bg-[#166534]/5 dark:bg-emerald-950/25 p-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span>
                <span className="text-[#6E7B71] dark:text-[#859489]">
                  {lang === 'ar' ? 'الجمعية:' : 'Charity:'}
                </span>{' '}
                <strong>
                  {lang === 'ar'
                    ? selectedCharity?.organization_name_ar
                    : selectedCharity?.organization_name}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="text-[#6E7B71] dark:text-[#859489]">
                  {lang === 'ar' ? 'جهة التبرع:' : 'Provider:'}
                </span>{' '}
                <strong>
                  {lang === 'ar' ? selectedProvider?.name_ar : selectedProvider?.name_en}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {lang === 'ar' ? 'تغيير جهة التبرع' : 'Change Provider'}
            </button>
          </div>

          <div>
            <h2 className="text-lg sm:text-xl font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
              {lang === 'ar'
                ? `ثالثًا: اختيار التبرع من «${selectedProvider?.name_ar || ''}»`
                : `Step 3: Choose Surplus from ${selectedProvider?.name_en || ''}`}
            </h2>
            <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-1">
              {lang === 'ar'
                ? 'اختر المنتج أو الوجبة وحدد الكمية المناسبة لتوجيهها مباشرة إلى الجمعية المختارة.'
                : 'Select the food item and desired quantity to allocate directly to your chosen charity.'}
            </p>
          </div>

          {!selectedProvider || selectedProvider.items.length === 0 ? (
            <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 text-center space-y-3">
              <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar'
                  ? 'نفدت الكمية المتاحة لدى هذه الجهة حاليًا. يرجى اختيار جهة مشاركة أخرى.'
                  : 'This provider currently has no remaining surplus. Please select another provider.'}
              </p>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'اختيار جهة أخرى' : 'Choose Another Provider'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {selectedProvider.items.map((item) => {
                const isChosen = selectedItem?.id === item.id;
                const defaultQty = isChosen
                  ? clampQty(selectedQty, item.available_meals)
                  : Math.min(item.available_meals, 5);
                return (
                  <article
                    key={item.id}
                    className={`rounded-xl border bg-white dark:bg-[#121B15] overflow-hidden flex flex-col ${
                      isChosen
                        ? 'border-[#166534] dark:border-emerald-500 ring-1 ring-[#166534]/30'
                        : 'border-[#E3E7DF] dark:border-[#223026]'
                    }`}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden">
                      <ResilientImage
                        src={item.photo_url}
                        alt={lang === 'ar' ? item.food_name_ar : item.food_name}
                        className="w-full h-full object-cover"
                        fallbackTitle={item.food_name}
                      />
                    </div>

                    <div className="p-5 flex-1 flex flex-col space-y-3">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6E7B71] dark:text-[#859489]">
                        <span className="font-semibold text-[#166534] dark:text-emerald-400">
                          {tLabel(CATEGORY_LABELS, item.category, lang)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {tLabel(CITY_LABELS, item.city, lang)} ({item.district})
                        </span>
                        {item.is_sample && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 dark:text-amber-300 font-semibold">
                              {lang === 'ar' ? 'تجريبي' : 'Sample'}
                            </span>
                          </>
                        )}
                      </div>

                      <div>
                        <h3 className="text-base font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                          {lang === 'ar' ? item.food_name_ar : item.food_name}
                        </h3>
                        {(item.branch_name_ar || item.branch_name) && (
                          <p className="text-xs font-medium text-[#166534] dark:text-emerald-400 mt-0.5">
                            {lang === 'ar' ? item.branch_name_ar : item.branch_name}
                          </p>
                        )}
                        <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-1.5 line-clamp-2 leading-relaxed">
                          {lang === 'ar' ? item.description_ar : item.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#E3E7DF] dark:border-[#223026] space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[#6E7B71] dark:text-[#859489]">
                            {lang === 'ar' ? 'الكمية المتوفرة:' : 'Available Qty:'}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[#111812] dark:text-[#F1F5F2]">
                            {item.available_meals} / {item.quantity_meals}{' '}
                            {lang === 'ar' ? 'وجبة / حصة' : 'meals'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-[#6E7B71] dark:text-[#859489]">
                            {lang === 'ar' ? 'نوع المساهمة:' : 'Contribution:'}
                          </span>
                          <span className="font-mono font-semibold text-[#166534] dark:text-emerald-400">
                            {item.unit_price_sar > 0
                              ? `${item.unit_price_sar.toFixed(2)} ${lang === 'ar' ? 'ر.س / للوحدة' : 'SAR / unit'}`
                              : lang === 'ar'
                              ? 'تبرع فائض مباشر'
                              : 'Direct Surplus Rescue'}
                          </span>
                        </div>

                        <div className="flex items-start gap-1.5 text-[#4B574E] dark:text-[#B7C4BA] pt-1">
                          <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#6E7B71]" />
                          <span>
                            {tLabel(STORAGE_LABELS, item.storage_requirement, lang)} ·{' '}
                            {item.pickup_address}
                          </span>
                        </div>
                      </div>

                      <div className="mt-auto pt-3 border-t border-[#E3E7DF] dark:border-[#223026]">
                        <button
                          type="button"
                          onClick={() => handleSelectItem(item, defaultQty)}
                          className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>{lang === 'ar' ? 'اختيار هذا التبرع' : 'Select This Item'}</span>
                          <NextArrow className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PrevArrow className="w-4 h-4" />
              <span>{lang === 'ar' ? 'الرجوع لاختيار جهة التبرع' : 'Back to Providers'}</span>
            </button>
          </div>
        </section>
      ) : step === 4 && selectedCharity && selectedProvider && selectedItem ? (
        /* ================= STEP 4: SUMMARY & CONFIRMATION ================= */
        <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 space-y-6 namaa-section-enter">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E3E7DF] dark:border-[#223026] pb-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                {lang === 'ar' ? 'رابعًا: ملخص وتأكيد التبرع' : 'Step 4: Review & Confirm Donation'}
              </h2>
              <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-1">
                {lang === 'ar'
                  ? 'راجع تفاصيل الجمعية والجهة والكمية قبل اعتماد التبرع وإشعار الجمعية بالاستلام.'
                  : 'Review the selected charity, partner, and quantity before confirming and notifying the charity.'}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
              {lang === 'ar' ? 'الخطوة ٤ من ٤' : 'Step 4 of 4'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Summary Breakdown */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 sm:p-5 flex items-start gap-4">
                <CharityCrest
                  nameAr={selectedCharity.organization_name_ar}
                  city={selectedCharity.city}
                  selected
                />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
                      {lang === 'ar' ? 'الجمعية الخيرية المختارة' : 'Selected Charity'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'تعديل' : 'Edit'}
                    </button>
                  </div>
                  <div className="text-sm sm:text-base font-bold text-[#111812] dark:text-[#F1F5F2]">
                    {lang === 'ar'
                      ? selectedCharity.organization_name_ar
                      : selectedCharity.organization_name}
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    {tLabel(CITY_LABELS, selectedCharity.city, lang)} ({selectedCharity.district}) ·{' '}
                    <span className="font-mono">{selectedCharity.license_number}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 sm:p-5 flex items-start gap-4">
                <ProviderBadgeIcon category={selectedProvider.provider_category} selected />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
                      {lang === 'ar' ? 'جهة التبرع' : 'Providing Partner'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'تعديل' : 'Edit'}
                    </button>
                  </div>
                  <div className="text-sm sm:text-base font-bold text-[#111812] dark:text-[#F1F5F2]">
                    {lang === 'ar' ? selectedProvider.name_ar : selectedProvider.name_en}
                    {selectedItem.branch_name_ar || selectedItem.branch_name
                      ? ` · ${lang === 'ar' ? selectedItem.branch_name_ar : selectedItem.branch_name}`
                      : ''}
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    {tLabel(CITY_LABELS, selectedItem.city, lang)} ({selectedItem.district}) ·{' '}
                    {selectedItem.pickup_address}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 sm:p-5 flex items-start gap-4">
                <div className="w-20 h-16 rounded-lg overflow-hidden border border-[#E3E7DF] dark:border-[#223026] shrink-0">
                  <ResilientImage
                    src={selectedItem.photo_url}
                    alt={lang === 'ar' ? selectedItem.food_name_ar : selectedItem.food_name}
                    className="w-full h-full object-cover"
                    fallbackTitle={selectedItem.food_name}
                  />
                </div>
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
                      {lang === 'ar' ? 'الصنف الغذائي المختار' : 'Selected Food Item'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'تغيير الصنف' : 'Change Item'}
                    </button>
                  </div>
                  <div className="text-sm sm:text-base font-bold text-[#111812] dark:text-[#F1F5F2]">
                    {lang === 'ar' ? selectedItem.food_name_ar : selectedItem.food_name}
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    {tLabel(CATEGORY_LABELS, selectedItem.category, lang)} ·{' '}
                    {tLabel(STORAGE_LABELS, selectedItem.storage_requirement, lang)}
                  </div>
                </div>
              </div>
            </div>

            {/* Quantity, Contributor Details & Confirm CTA */}
            <div className="lg:col-span-5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs sm:text-sm font-semibold text-[#111812] dark:text-[#F1F5F2]">
                  {lang === 'ar'
                    ? `الكمية (المتاح ${selectedItem.available_meals})`
                    : `Quantity (Available: ${selectedItem.available_meals})`}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedQty((val) => clampQty(val - 1, selectedItem.available_meals))
                    }
                    className="w-9 h-9 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] font-mono font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={selectedItem.available_meals}
                    value={selectedQty}
                    onChange={(e) =>
                      setSelectedQty(clampQty(Number(e.target.value), selectedItem.available_meals))
                    }
                    className="w-20 h-9 text-center rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] font-mono text-sm font-bold"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedQty((val) => clampQty(val + 1, selectedItem.available_meals))
                    }
                    className="w-9 h-9 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] font-mono font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
                  {lang === 'ar' ? 'الاسم الظاهر مع التبرع (اختياري)' : 'Display Name (Optional)'}
                </label>
                <input
                  type="text"
                  value={contributorName}
                  onChange={(e) => setContributorName(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: فاعل خير' : 'e.g. Anonymous Supporter'}
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
                  {lang === 'ar' ? 'ملاحظات للجمعية (اختياري)' : 'Notes for Charity (Optional)'}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'أي تفاصيل إضافية تخص وقت التسليم أو التوجيه...'
                      : 'Optional coordination notes...'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs sm:text-sm"
                />
              </div>

              <div className="pt-3 border-t border-[#E3E7DF] dark:border-[#223026] space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'الكمية المختارة:' : 'Selected Quantity:'}
                  </span>
                  <span className="font-mono font-semibold">
                    {selectedQty} {lang === 'ar' ? 'وجبة / حصة' : 'meals'}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-1">
                  <span>{lang === 'ar' ? 'قيمة المساهمة:' : 'Estimated Value:'}</span>
                  <span className="font-mono tabular-nums text-[#166534] dark:text-emerald-400">
                    {totalValueSar > 0
                      ? `${totalValueSar.toFixed(2)} ${lang === 'ar' ? 'ر.س' : 'SAR'}`
                      : lang === 'ar'
                      ? 'توجيه فائض مباشر'
                      : 'Direct Surplus Rescue'}
                  </span>
                </div>
              </div>

              {/* Honest Compliance Notice */}
              <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-3 flex items-start gap-2 text-[11px] text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
                <Lock className="w-4 h-4 text-[#166534] dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  {gatewayStatus?.configured
                    ? lang === 'ar'
                      ? 'سيتم توجيه التبرع وإشعار الجمعية المختارة فورًا ببدء التنسيق.'
                      : 'Contribution will be logged and the selected charity notified immediately.'
                    : lang === 'ar'
                    ? 'لا يتم سحب أي أموال عبر المنصة؛ يتم تسجيل توجيه الفائض الغذائي مباشرة وإشعار الجمعية الخيرية المختارة ببدء الاستلام والتوزيع.'
                    : 'No payment is collected on NAMAA; your surplus allocation is recorded and the selected charity is notified directly for pickup and distribution.'}
                </div>
              </div>

              {submitError && (
                <div className="p-3 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200">
                  {submitError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  disabled={submitting}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PrevArrow className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmContribution}
                  disabled={submitting}
                  className="flex-1 min-h-[44px] px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <HeartHandshake className="w-4 h-4" />
                  <span>
                    {submitting
                      ? lang === 'ar'
                        ? 'جاري تأكيد التبرع...'
                        : 'Confirming...'
                      : lang === 'ar'
                      ? 'تأكيد التبرع'
                      : 'Confirm Donation'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : step === 'thank-you' && completedContribution ? (
        /* ================= SPECIAL THANK-YOU EXPERIENCE ================= */
        <section className="namaa-thankyou-card rounded-2xl border border-[#166534]/35 dark:border-emerald-500/40 bg-white dark:bg-[#121B15] p-8 sm:p-12 lg:p-14 text-center space-y-6">
          <div className="namaa-thankyou-crest w-20 h-20 rounded-full mx-auto bg-[#166534]/10 dark:bg-emerald-950/50 border border-[#166534]/30 dark:border-emerald-500/40 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <Leaf className="w-9 h-9 text-[#166534] dark:text-emerald-400" />
              <Sparkles className="w-4 h-4 text-[#65A30D] dark:text-lime-400 absolute -top-1.5 -end-2" />
            </div>
          </div>

          <div className="max-w-2xl mx-auto space-y-4">
            <div className="text-xs font-mono font-bold text-[#166534] dark:text-emerald-400">
              {completedContribution.tracking_code}
            </div>

            <div className="space-y-3 text-base sm:text-xl font-display font-bold text-[#111812] dark:text-[#F1F5F2] leading-relaxed whitespace-pre-line">
              {`شكرًا لأنك كنت جزءًا من هذا العطاء.

قد لا تعرف من ستصل إليه مساهمتك، لكنك قد تكون سببًا في فرحة أسرة، وطمأنينة قلب، وسدّ حاجة.

شكرًا لأنك جعلت للخير نصيبًا من يومك.`}
            </div>

            <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] pt-2">
              {lang === 'ar'
                ? `تم توجيه ${completedContribution.quantity} وجبة/حصة من «${completedContribution.food_name_ar}» إلى «${completedContribution.beneficiary_name_ar}»، وإشعار الجمعية فورًا بالاستلام.`
                : `Directed ${completedContribution.quantity} meals/packs of ${completedContribution.food_name} to ${completedContribution.beneficiary_name}. The charity has been notified.`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('donate', completedContribution.tracking_code)}
              className="min-h-[46px] px-7 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm sm:text-base font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>متابعة أثر تبرعي</span>
              <NextArrow className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleResetWizard}
              className="min-h-[46px] px-5 py-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'تبرع جديد' : 'Make Another Contribution'}
            </button>
          </div>
        </section>
      ) : null}

      {/* Recent Directed Contributions Quick Access */}
      {recentContributions.length > 0 && step !== 'thank-you' && (
        <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
              {lang === 'ar' ? 'تبرعات موجهة قيد المتابعة' : 'Directed Donations Under Tracking'}
            </h3>
            <span className="text-xs text-[#6E7B71] dark:text-[#859489]">
              {recentContributions.length}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {recentContributions.slice(0, 6).map((c) => (
              <button
                key={c.tracking_code}
                type="button"
                onClick={() => navigate('donate', c.tracking_code)}
                className="text-start rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] hover:border-[#166534] p-4 space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-[#166534] dark:text-emerald-400">
                    {c.tracking_code}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#111812] dark:text-[#F1F5F2]">
                    {lang === 'ar' ? c.stage_label_ar : c.stage_label_en}
                    <ExternalLink className="w-3 h-3 text-[#6E7B71]" />
                  </span>
                </div>
                <div className="text-sm font-bold text-[#111812] dark:text-[#F1F5F2] truncate">
                  {lang === 'ar' ? c.food_name_ar : c.food_name}
                </div>
                <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] truncate">
                  {lang === 'ar' ? c.beneficiary_name_ar : c.beneficiary_name} · {c.quantity}{' '}
                  {lang === 'ar' ? 'وجبة' : 'meals'}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Contribution Tracker */}
      <section id="donate-tracker">
        <ContributionTrackerBox externalCode={trackedCode} />
      </section>

      {/* Closing Inspirational Statement */}
      <footer className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 text-center">
        <p className="text-base sm:text-lg font-display font-bold text-[#166534] dark:text-emerald-400">
          {lang === 'ar'
            ? 'في نَماء، لا يضيع الخير.. بل ينمو ويصل إلى مستحقيه.'
            : 'At NAMAA, goodness is never lost—it grows and reaches those who deserve it.'}
        </p>
      </footer>
    </div>
  );
}
