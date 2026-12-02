import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LifeBuoy,
  Clock,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  XCircle,
  Search,
  Building2,
  Users,
  SlidersHorizontal,
  Send,
  Compass,
  Info,
  PackageCheck,
  ChevronDown,
  ChevronUp,
  X,
  Thermometer,
  KeyRound,
  LogIn,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ResilientImage } from '../components/ResilientImage.tsx';
import {
  CITY_LABELS,
  STORAGE_LABELS,
  tLabel,
} from '../i18n/translations.ts';
import type {
  RescueFoodType,
  RescueOpportunityBeneficiaryType,
  RescueOpportunityHubResponse,
  RescueOpportunityItem,
  RescueOpportunityRequest,
  RescueOpportunityStatus,
} from '../shared/types.ts';

const STATUS_META: Record<
  RescueOpportunityStatus,
  { ar: string; en: string; badgeClass: string; dotClass: string }
> = {
  needs_rescue: {
    ar: 'بحاجة إلى إنقاذ',
    en: 'Needs Rescue',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
  notifications_sent: {
    ar: 'تم إرسال التنبيهات',
    en: 'Alerts Sent',
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
    dotClass: 'bg-sky-500',
  },
  awaiting_beneficiary: {
    ar: 'بانتظار جهة مستفيدة',
    en: 'Awaiting Beneficiary',
    badgeClass:
      'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    dotClass: 'bg-indigo-500',
  },
  request_submitted: {
    ar: 'تم تقديم طلب استلام',
    en: 'Pickup Requested',
    badgeClass:
      'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    dotClass: 'bg-purple-500',
  },
  rescued: {
    ar: 'تم الإنقاذ',
    en: 'Rescued',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    dotClass: 'bg-emerald-600',
  },
  failed: {
    ar: 'تعذّر الإنقاذ',
    en: 'Rescue Failed',
    badgeClass:
      'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    dotClass: 'bg-rose-600',
  },
};

const ALL_STATUSES: RescueOpportunityStatus[] = [
  'needs_rescue',
  'notifications_sent',
  'awaiting_beneficiary',
  'request_submitted',
  'rescued',
  'failed',
];

const BENEFICIARY_CATEGORY_META: Record<
  RescueOpportunityBeneficiaryType,
  { ar: string; en: string }
> = {
  charity: { ar: 'جمعية خيرية معتمدة', en: 'Verified Charity' },
  food_bank: { ar: 'بنك طعام', en: 'Food Bank' },
  community_kitchen: { ar: 'مطبخ مجتمعي', en: 'Community Kitchen' },
  sanitation_supervisor: {
    ar: 'مشرف عمال النظافة (جهة تشغيل موثقة)',
    en: 'Sanitation Supervisor (Verified Operator)',
  },
};

const RESCUE_FOOD_LABELS: Record<RescueFoodType, { ar: string; en: string }> = {
  ready_meals: { ar: 'وجبات جاهزة', en: 'Ready Meals' },
  food_baskets: { ar: 'سلال غذائية', en: 'Food Baskets' },
  produce: { ar: 'خضار وفواكه', en: 'Produce & Fruit' },
  bakery: { ar: 'خبز ومعجنات', en: 'Bread & Bakery' },
  groceries: { ar: 'مواد تموينية', en: 'Pantry & Groceries' },
};

const REQUEST_STATUS_LABELS: Record<
  RescueOpportunityRequest['status'],
  { ar: string; en: string; cls: string }
> = {
  pending: {
    ar: 'بانتظار موافقة المنشأة',
    en: 'Pending Establishment Approval',
    cls: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  approved: {
    ar: 'تمت الموافقة — بانتظار تأكيد الاستلام',
    en: 'Approved — Awaiting Receipt Confirmation',
    cls: 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  received: {
    ar: 'تم الاستلام الفعلي',
    en: 'Receipt Confirmed',
    cls: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  rejected: {
    ar: 'مرفوض',
    en: 'Declined',
    cls: 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  },
  cancelled: {
    ar: 'ملغى',
    en: 'Cancelled',
    cls: 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
  expired: {
    ar: 'منتهي الصلاحية',
    en: 'Expired',
    cls: 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  },
};

function formatTimeLeft(iso: string, isAr: boolean): { text: string; expired: boolean; urgent: boolean } {
  const targetMs = Date.parse(iso);
  if (!Number.isFinite(targetMs)) {
    return { text: isAr ? 'غير محدد' : 'Unspecified', expired: false, urgent: false };
  }
  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) {
    return { text: isAr ? 'انتهى الوقت الآمن' : 'Safe window ended', expired: true, urgent: true };
  }
  const totalMins = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return {
      text: isAr ? `متبقي ${days} يوم و ${remH} ساعة` : `${days}d ${remH}h left`,
      expired: false,
      urgent: false,
    };
  }
  if (hours > 0) {
    return {
      text: isAr ? `متبقي ${hours} ساعة و ${mins} دقيقة` : `${hours}h ${mins}m left`,
      expired: false,
      urgent: hours < 2,
    };
  }
  return {
    text: isAr ? `متبقي ${mins} دقيقة` : `${mins}m left`,
    expired: false,
    urgent: true,
  };
}

function formatDateTimeDisplay(iso: string, isAr: boolean): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso || '—';
  return new Intl.DateTimeFormat(isAr ? 'ar-SA' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(ms));
}

function toDatetimeLocalValue(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function RescueOpportunityPage() {
  const { lang, user, navigate, apiFetch, notifyToast } = useApp();
  const isAr = lang === 'ar';

  const [hub, setHub] = useState<RescueOpportunityHubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | RescueOpportunityStatus>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCards, setExpandedCards] = useState<Record<number, boolean>>({});
  const [expandNearbyByOpp, setExpandNearbyByOpp] = useState<Record<number, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Request Pickup Modal state
  const [requestTarget, setRequestTarget] = useState<RescueOpportunityItem | null>(null);
  const [reqForm, setReqForm] = useState({
    beneficiary_type: 'charity' as RescueOpportunityBeneficiaryType,
    operator_reference: '',
    requested_meals: 25,
    notes: '',
  });

  // Safe Adjustment Modal state
  const [adjustTarget, setAdjustTarget] = useState<RescueOpportunityItem | null>(null);
  const [adjustForm, setAdjustForm] = useState({
    available_meals: 0,
    safe_until: '',
    safety_verified: false,
    note: '',
  });

  const loadHub = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<RescueOpportunityHubResponse>('/api/rescue-opportunities/hub');
      setHub(data);
    } catch (err: any) {
      notifyToast('error', err?.message || (isAr ? 'تعذر تحميل فرص الإنقاذ.' : 'Failed to load rescue opportunities.'));
    } finally {
      setLoading(false);
    }
  }, [apiFetch, isAr, notifyToast]);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  const statusCounts = useMemo(() => {
    const counts: Record<RescueOpportunityStatus, number> = {
      needs_rescue: 0,
      notifications_sent: 0,
      awaiting_beneficiary: 0,
      request_submitted: 0,
      rescued: 0,
      failed: 0,
    };
    for (const o of hub?.opportunities || []) {
      counts[o.status] = (counts[o.status] || 0) + 1;
    }
    return counts;
  }, [hub]);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    for (const o of hub?.opportunities || []) {
      if (o.city) set.add(o.city);
    }
    return Array.from(set);
  }, [hub]);

  const filteredOpportunities = useMemo(() => {
    if (!hub) return [];
    const q = searchQuery.trim().toLowerCase();
    return hub.opportunities.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (cityFilter !== 'all' && o.city !== cityFilter) return false;
      if (q) {
        const hay = `${o.food_name} ${o.food_name_ar} ${o.donor_name_en} ${o.donor_name_ar} ${o.city} ${o.district} ${o.pickup_address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [hub, statusFilter, cityFilter, searchQuery]);

  const handleDispatchAlerts = async (opp: RescueOpportunityItem) => {
    const expandNearby = Boolean(expandNearbyByOpp[opp.id]);
    setBusyId(`alert-${opp.id}`);
    try {
      const res = await apiFetch<{ ok: boolean; alerts_sent: number; status: RescueOpportunityStatus }>(
        `/api/rescue-opportunities/${opp.id}/dispatch-alerts`,
        {
          method: 'POST',
          body: JSON.stringify({ expand_nearby: expandNearby }),
        }
      );
      notifyToast(
        'success',
        isAr
          ? `تم تسجيل إرسال ${res.alerts_sent} تنبيهات داخلية للجهات الموثقة.`
          : `Logged ${res.alerts_sent} in-app alerts to verified beneficiaries.`
      );
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err?.message || (isAr ? 'تعذر إرسال التنبيهات.' : 'Failed to dispatch alerts.'));
    } finally {
      setBusyId(null);
    }
  };

  const openRequestModal = (opp: RescueOpportunityItem) => {
    setReqForm({
      beneficiary_type: 'charity',
      operator_reference: '',
      requested_meals: Math.min(25, Math.max(1, opp.available_meals)),
      notes: '',
    });
    setRequestTarget(opp);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestTarget) return;
    setBusyId(`req-${requestTarget.id}`);
    try {
      await apiFetch(`/api/rescue-opportunities/${requestTarget.id}/request`, {
        method: 'POST',
        body: JSON.stringify(reqForm),
      });
      notifyToast(
        'success',
        isAr
          ? 'تم إرسال طلب استلام الفائض إلى المنشأة للموافقة.'
          : 'Pickup request sent to the establishment for approval.'
      );
      setRequestTarget(null);
      setExpandedCards((prev) => ({ ...prev, [requestTarget.id]: true }));
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err?.message || (isAr ? 'تعذر تقديم الطلب.' : 'Failed to submit request.'));
    } finally {
      setBusyId(null);
    }
  };

  const openAdjustModal = (opp: RescueOpportunityItem) => {
    setAdjustForm({
      available_meals: opp.available_meals,
      safe_until: toDatetimeLocalValue(opp.safe_until),
      safety_verified: false,
      note: opp.safety_adjustment_note || '',
    });
    setAdjustTarget(opp);
  };

  const handleSubmitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    if (!adjustForm.safety_verified) {
      notifyToast(
        'error',
        isAr
          ? 'يجب تأكيد المنشأة أولًا أن سلامة الطعام تسمح بالتعديل.'
          : 'Establishment safety verification is required before modifying quantity or time.'
      );
      return;
    }
    setBusyId(`adj-${adjustTarget.id}`);
    try {
      await apiFetch(`/api/rescue-opportunities/${adjustTarget.id}/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          available_meals: Number(adjustForm.available_meals),
          safe_until: adjustForm.safe_until ? new Date(adjustForm.safe_until).toISOString() : undefined,
          safety_verified: adjustForm.safety_verified,
          note: adjustForm.note,
        }),
      });
      notifyToast(
        'success',
        isAr ? 'تم تحديث الكمية والوقت الآمن بنجاح.' : 'Quantity and safe pickup window updated.'
      );
      setAdjustTarget(null);
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err?.message || (isAr ? 'تعذر حفظ التعديل.' : 'Failed to update opportunity.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondRequest = async (reqId: number, decision: 'approve' | 'reject') => {
    setBusyId(`resp-${reqId}`);
    try {
      const res = await apiFetch<{ ok: boolean; decision: string; pickup_pin?: string }>(
        `/api/rescue-opportunities/requests/${reqId}/respond`,
        {
          method: 'POST',
          body: JSON.stringify({ decision }),
        }
      );
      notifyToast(
        'success',
        decision === 'approve'
          ? isAr
            ? `تمت الموافقة على الحجز بنجاح. رمز الاستلام: ${res.pickup_pin}`
            : `Request approved. Pickup PIN: ${res.pickup_pin}`
          : isAr
          ? 'تم رفض الطلب وإخطار الجهة المستفيدة.'
          : 'Request declined and beneficiary notified.'
      );
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err?.message || (isAr ? 'تعذر معالجة القرار.' : 'Failed to respond to request.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReceipt = async (reqId: number) => {
    setBusyId(`confirm-${reqId}`);
    try {
      await apiFetch(`/api/rescue-opportunities/requests/${reqId}/confirm-receipt`, {
        method: 'POST',
      });
      notifyToast(
        'success',
        isAr
          ? 'تم تأكيد الاستلام الفعلي واحتساب الوجبات المنقذة في لوحة الأثر.'
          : 'Actual receipt confirmed and rescued meals counted in impact stats.'
      );
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err?.message || (isAr ? 'تعذر تأكيد الاستلام.' : 'Failed to confirm receipt.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#166534] dark:text-emerald-400">
              <LifeBuoy className="w-4 h-4" />
              <span>
                {isAr
                  ? 'مسار التصعيد السريع لفائض «إنقاذ النعمة» غير المحجوز'
                  : 'Rapid Escalation Lane for Unbooked Surplus'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-[#132018] dark:text-[#EDF3EE]">
              {isAr ? 'فرصة إنقاذ' : 'Rescue Opportunity'}
            </h1>
            <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
              {isAr
                ? 'تُحوَّل العروض الغذائية المنشورة في «إنقاذ النعمة» التي لم تحجزها الجمعيات خلال الفترة الأولية (٣٠ دقيقة أو عند اقتراب انتهاء وقت الاستلام) إلى هذه المساحة تلقائيًا دون إعادة إدخال بياناتها، لتوجيهها إلى جهات مستفيدة بديلة وموثقة قبل انتهاء الوقت الآمن.'
                : 'Surplus food listings from Rescue Food that remain unbooked past the initial window automatically surface here without re-entry so verified alternative beneficiaries can rescue them before the safe window expires.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('browse')}
              className="px-4 py-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs sm:text-sm font-semibold text-[#132018] dark:text-[#EDF3EE] hover:border-[#166534] transition-colors cursor-pointer"
            >
              {isAr ? 'الانتقال إلى «إنقاذ النعمة»' : 'Go to Rescue Food'}
            </button>
            {!user && (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{isAr ? 'تسجيل الدخول للمشاركة' : 'Sign In to Participate'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Honest Preview Notice */}
        <div className="mt-5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
          <div className="space-y-1">
            <p className="font-semibold">
              {isAr
                ? 'آلية التنبيهات والبيانات في هذه النسخة التجريبية:'
                : 'Alert Delivery & Preview Data Notice:'}
            </p>
            <p className="opacity-90 leading-relaxed">
              {isAr
                ? 'تُوثَّق التنبيهات المرسلة للجهات المستفيدة الموثقة كإشعارات داخلية داخل المنصة وسجل متابعة (In-App Demo)، ولا تُرسل رسائل SMS أو واتساب خارجية في هذه النسخة. كما تُحسَب الوجبات المنقذة في المؤشرات فقط بعد تأكيد الاستلام الفعلي.'
                : 'Dispatched alerts are logged as internal in-app notifications only (no external SMS/WhatsApp gateways are active in this preview). Meals count toward rescued impact only after actual receipt confirmation.'}
            </p>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards (لوحة إحصائيات) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#6E7B71] dark:text-[#859489]">
            <span>{isAr ? 'إجمالي الوجبات التي دخلت فرص الإنقاذ' : 'Total Meals Entered Rescue'}</span>
            <LifeBuoy className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#132018] dark:text-[#EDF3EE]">
            {hub ? hub.stats.total_entered_meals.toLocaleString() : '—'}
          </div>
          <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
            {isAr
              ? `ضمن ${hub?.opportunities.length ?? 0} فرصة مسجلة`
              : `Across ${hub?.opportunities.length ?? 0} logged opportunities`}
          </div>
        </div>

        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#6E7B71] dark:text-[#859489]">
            <span>{isAr ? 'عدد الوجبات التي تم استلامها فعليًا' : 'Meals Actually Received'}</span>
            <PackageCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#166534] dark:text-emerald-400">
            {hub ? hub.stats.total_rescued_meals.toLocaleString() : '—'}
          </div>
          <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
            {isAr ? 'تُحتسب فقط بعد تأكيد الاستلام الفعلي' : 'Counted strictly after receipt confirmation'}
          </div>
        </div>

        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#6E7B71] dark:text-[#859489]">
            <span>{isAr ? 'عدد الفرص التي تعذّر إنقاذها' : 'Failed / Expired Opportunities'}</span>
            <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-rose-700 dark:text-rose-400">
            {hub ? hub.stats.failed_opportunities_count.toLocaleString() : '—'}
          </div>
          <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
            {isAr ? 'أُغلقت تلقائيًا بانتهاء الوقت الآمن' : 'Auto-closed after safe pickup window'}
          </div>
        </div>

        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#6E7B71] dark:text-[#859489]">
            <span>{isAr ? 'نسبة نجاح الإنقاذ' : 'Rescue Success Rate'}</span>
            <CheckCircle2 className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#132018] dark:text-[#EDF3EE]">
            {hub ? `${hub.stats.rescue_success_rate}%` : '—'}
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#EFF2EC] dark:bg-[#1D2B22] overflow-hidden">
            <div
              className="h-full bg-[#166534] dark:bg-emerald-500 transition-all duration-500"
              style={{ width: `${hub?.stats.rescue_success_rate ?? 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#166534] text-white border-[#166534]'
                : 'bg-[#F7F8F5] dark:bg-[#0B110D] text-[#4B574E] dark:text-[#B7C4BA] border-[#E3E7DF] dark:border-[#223026] hover:border-[#166534]'
            }`}
          >
            {isAr ? `الكل (${hub?.opportunities.length ?? 0})` : `All (${hub?.opportunities.length ?? 0})`}
          </button>
          {ALL_STATUSES.map((st) => {
            const meta = STATUS_META[st];
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#166534] text-white border-[#166534]'
                    : 'bg-[#F7F8F5] dark:bg-[#0B110D] text-[#4B574E] dark:text-[#B7C4BA] border-[#E3E7DF] dark:border-[#223026] hover:border-[#166534]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : meta.dotClass}`} />
                <span>
                  {isAr ? meta.ar : meta.en} ({statusCounts[st]})
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-[#6E7B71] absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isAr
                  ? 'ابحث باسم المنشأة، نوع الطعام، الحي أو عنوان الاستلام...'
                  : 'Search by establishment, food type, district, or pickup location...'
              }
              className="w-full ps-9 pe-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm focus:outline-none focus:border-[#166534]"
            />
          </div>
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label={isAr ? 'تصفية حسب المدينة' : 'Filter by city'}
            className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm focus:outline-none focus:border-[#166534]"
          >
            <option value="all">{isAr ? 'جميع المدن' : 'All Cities'}</option>
            {availableCities.map((c) => (
              <option key={c} value={c}>
                {tLabel(CITY_LABELS, c, lang)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Opportunities List */}
      {loading ? (
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-12 text-center text-sm text-[#6E7B71]">
          {isAr ? 'جاري تحميل فرص الإنقاذ ومزامنة الأوقات الآمنة...' : 'Loading rescue opportunities and syncing safe windows...'}
        </div>
      ) : filteredOpportunities.length === 0 ? (
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-12 text-center space-y-2">
          <LifeBuoy className="w-8 h-8 text-[#6E7B71] mx-auto opacity-60" />
          <p className="text-sm font-semibold text-[#132018] dark:text-[#EDF3EE]">
            {isAr ? 'لا توجد فرص إنقاذ مطابقة حاليًا.' : 'No matching rescue opportunities right now.'}
          </p>
          <p className="text-xs text-[#6E7B71] dark:text-[#859489]">
            {isAr
              ? 'أي فائض غذائي يُنشر في «إنقاذ النعمة» دون حجز سينتقل إلى هنا تلقائيًا عند انقضاء مهلة الانتظار.'
              : 'Unbooked surplus listings from Rescue Food automatically appear here after the escalation window.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredOpportunities.map((opp) => {
            const stMeta = STATUS_META[opp.status];
            const timeInfo = formatTimeLeft(opp.safe_until, isAr);
            const isClosed = opp.status === 'rescued' || opp.status === 'failed' || timeInfo.expired;
            const isOwnerOrAdmin = Boolean(user && (user.role === 'admin' || user.id === opp.donor_id));
            const isBeneficiary = user?.role === 'beneficiary';

            const myActiveRequest = user
              ? opp.requests.find(
                  (r) => r.beneficiary_id === user.id && (r.status === 'pending' || r.status === 'approved')
                )
              : undefined;
            const myReceivedRequest = user
              ? opp.requests.find((r) => r.beneficiary_id === user.id && r.status === 'received')
              : undefined;
            const pendingRequests = opp.requests.filter((r) => r.status === 'pending');
            const approvedRequests = opp.requests.filter((r) => r.status === 'approved');

            const isExpanded = Boolean(expandedCards[opp.id]);
            const canSeeSensitiveDetails = isOwnerOrAdmin || isBeneficiary;

            return (
              <div
                key={opp.id}
                className="rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] overflow-hidden shadow-sm flex flex-col"
              >
                {/* Photo + Badges */}
                <div className="relative h-52 bg-[#EFF2EC] dark:bg-[#19251D] overflow-hidden">
                  <ResilientImage
                    src={opp.photo_url}
                    alt={isAr ? opp.food_name_ar : opp.food_name}
                    fallbackTitle={isAr ? opp.food_name_ar : opp.food_name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 top-0 p-3 flex flex-wrap items-start justify-between gap-2 bg-gradient-to-b from-black/55 to-transparent">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold backdrop-blur-sm ${stMeta.badgeClass}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${stMeta.dotClass}`} />
                      <span>{isAr ? stMeta.ar : stMeta.en}</span>
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {opp.is_sample && (
                        <span className="px-2 py-1 rounded-lg bg-black/65 text-white text-[11px] font-medium backdrop-blur-sm">
                          {isAr ? 'بيانات عرض تجريبية' : 'Demo Sample'}
                        </span>
                      )}
                      {opp.expanded_radius_km > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#166534]/90 text-white text-[11px] font-semibold backdrop-blur-sm">
                          <Compass className="w-3 h-3" />
                          <span>{isAr ? `نطاق موسّع ${opp.expanded_radius_km} كم` : `Expanded ${opp.expanded_radius_km} km`}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Countdown Strip */}
                  <div className="absolute inset-x-0 bottom-0 px-3 py-2 bg-black/65 backdrop-blur-sm text-white flex items-center justify-between gap-2 text-xs">
                    <div className="inline-flex items-center gap-1.5 font-semibold">
                      <Clock className={`w-3.5 h-3.5 ${timeInfo.urgent ? 'text-amber-300' : 'text-emerald-300'}`} />
                      <span>{timeInfo.text}</span>
                    </div>
                    <span className="font-mono text-[11px] opacity-90">
                      {RESCUE_FOOD_LABELS[opp.rescue_type][isAr ? 'ar' : 'en']}
                    </span>
                  </div>
                </div>

                {/* Card Body — All 9 Required Opportunity Details */}
                <div className="p-5 flex-1 flex flex-col space-y-4">
                  {/* Title & Establishment */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] dark:text-emerald-400">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{isAr ? opp.donor_name_ar : opp.donor_name_en}</span>
                      </div>
                      <h2 className="text-lg font-bold font-display text-[#132018] dark:text-[#EDF3EE]">
                        {isAr ? opp.food_name_ar : opp.food_name}
                      </h2>
                    </div>

                    <div className="text-end shrink-0 px-3 py-1.5 rounded-xl bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026]">
                      <div className="text-lg font-bold font-mono text-[#166534] dark:text-emerald-400">
                        {opp.available_meals}
                      </div>
                      <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
                        {isAr ? `متبقية من ${opp.quantity_meals}` : `left of ${opp.quantity_meals}`}
                      </div>
                    </div>
                  </div>

                  {/* Structured 9-field Detail Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] rounded-xl p-3.5">
                    <div className="space-y-0.5">
                      <span className="text-[#6E7B71] dark:text-[#859489] block">
                        {isAr ? 'المدينة والحي' : 'City & District'}
                      </span>
                      <span className="font-semibold text-[#132018] dark:text-[#EDF3EE] inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#166534] dark:text-emerald-400 shrink-0" />
                        <span>
                          {tLabel(CITY_LABELS, opp.city, lang)} — {opp.district}
                        </span>
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[#6E7B71] dark:text-[#859489] block">
                        {isAr ? 'موقع الاستلام' : 'Pickup Location'}
                      </span>
                      <span className="font-semibold text-[#132018] dark:text-[#EDF3EE] block">
                        {opp.pickup_address || `${opp.city} — ${opp.district}`}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[#6E7B71] dark:text-[#859489] block">
                        {isAr ? 'وقت الاستلام الآمن حتى' : 'Safe Pickup Window Until'}
                      </span>
                      <span className="font-semibold text-[#132018] dark:text-[#EDF3EE] block">
                        {formatDateTimeDisplay(opp.safe_until, isAr)}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[#6E7B71] dark:text-[#859489] block">
                        {isAr ? 'مدة الصلاحية' : 'Shelf Life / Validity'}
                      </span>
                      <span className="font-semibold text-[#132018] dark:text-[#EDF3EE] block">
                        {opp.validity_label}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[#6E7B71] dark:text-[#859489] block">
                        {isAr ? 'شروط الحفظ والتغليف' : 'Storage & Packaging'}
                      </span>
                      <span className="font-semibold text-[#132018] dark:text-[#EDF3EE] inline-flex items-center gap-1">
                        <Thermometer className="w-3.5 h-3.5 text-[#166534] dark:text-emerald-400 shrink-0" />
                        <span>{tLabel(STORAGE_LABELS, opp.storage_requirement, lang)}</span>
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[#6E7B71] dark:text-[#859489] block">
                        {isAr ? 'مسببات الحساسية' : 'Allergens'}
                      </span>
                      <span className="font-semibold text-[#132018] dark:text-[#EDF3EE] inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>{opp.allergens || (isAr ? 'غير محددة' : 'None declared')}</span>
                      </span>
                    </div>
                  </div>

                  {/* Safety Adjustment Note (if donor adjusted safely) */}
                  {opp.safety_adjustment_note && (
                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
                      <div>
                        <span className="font-semibold">
                          {isAr ? 'ملاحظة تعديل السلامة من المنشأة: ' : 'Establishment Safety Note: '}
                        </span>
                        <span>{opp.safety_adjustment_note}</span>
                      </div>
                    </div>
                  )}

                  {/* Activity Counters Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B574E] dark:text-[#B7C4BA] pt-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <BellRing className="w-3.5 h-3.5 text-[#166534] dark:text-emerald-400" />
                        <span>
                          {isAr ? `تنبيهات مرسلة: ${opp.alerts_sent_count}` : `Alerts sent: ${opp.alerts_sent_count}`}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#166534] dark:text-emerald-400" />
                        <span>
                          {isAr ? `طلبات استلام: ${opp.requests.length}` : `Requests: ${opp.requests.length}`}
                        </span>
                      </span>
                      {opp.rescued_meals > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#166534] dark:text-emerald-400">
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>
                            {isAr ? `تم استلام: ${opp.rescued_meals} فعليًا` : `Confirmed received: ${opp.rescued_meals}`}
                          </span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedCards((p) => ({ ...p, [opp.id]: !p[opp.id] }))}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      <span>{isAr ? 'سجل التنبيهات والطلبات' : 'Alerts & Requests Log'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {/* Role-Based Action Controls */}
                  <div className="mt-auto pt-3 border-t border-[#E3E7DF] dark:border-[#223026] space-y-3">
                    {/* Donor / Admin Controls */}
                    {isOwnerOrAdmin && !isClosed && (
                      <div className="space-y-2.5">
                        <label className="flex items-center gap-2 text-xs text-[#4B574E] dark:text-[#B7C4BA] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={Boolean(expandNearbyByOpp[opp.id])}
                            onChange={(e) =>
                              setExpandNearbyByOpp((prev) => ({ ...prev, [opp.id]: e.target.checked }))
                            }
                            className="rounded border-[#E3E7DF] text-[#166534] focus:ring-[#166534]"
                          />
                          <span>
                            {isAr
                              ? 'توسيع النطاق إلى المناطق القريبة (عند السماح بالوقت الآمن)'
                              : 'Expand search radius to nearby areas (when safe time permits)'}
                          </span>
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={busyId === `alert-${opp.id}`}
                            onClick={() => handleDispatchAlerts(opp)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {busyId === `alert-${opp.id}`
                                ? isAr
                                  ? 'جاري الإرسال...'
                                  : 'Sending...'
                                : opp.alerts_sent_count > 0
                                ? isAr
                                  ? 'إرسال متابعة للجهات الموثقة'
                                  : 'Send Follow-up Alerts'
                                : isAr
                                ? 'إرسال تنبيهات للجهات الموثقة'
                                : 'Dispatch Alerts'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openAdjustModal(opp)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] hover:border-[#166534] text-xs font-semibold text-[#132018] dark:text-[#EDF3EE] cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تعديل آمن للكمية / الوقت' : 'Safe Qty / Time Adjust'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Pending Approvals Quick View for Owner/Admin */}
                    {isOwnerOrAdmin && pendingRequests.length > 0 && !isClosed && (
                      <div className="space-y-2 rounded-xl border border-purple-200 dark:border-purple-900 bg-purple-50/60 dark:bg-purple-950/20 p-3">
                        <div className="text-xs font-bold text-purple-900 dark:text-purple-200">
                          {isAr
                            ? `طلبات استلام بانتظار موافقة المنشأة (${pendingRequests.length})`
                            : `Pending Pickup Requests (${pendingRequests.length})`}
                        </div>
                        {pendingRequests.map((reqItem) => (
                          <div
                            key={reqItem.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-[#121B15] rounded-lg p-2.5 border border-[#E3E7DF] dark:border-[#223026]"
                          >
                            <div className="space-y-0.5 text-xs">
                              <div className="font-bold text-[#132018] dark:text-[#EDF3EE]">
                                {isAr ? reqItem.beneficiary_name_ar : reqItem.beneficiary_name_en}
                              </div>
                              <div className="text-[#4B574E] dark:text-[#B7C4BA]">
                                {BENEFICIARY_CATEGORY_META[reqItem.beneficiary_type][isAr ? 'ar' : 'en']} ·{' '}
                                <span className="font-mono font-semibold">{reqItem.requested_meals}</span>{' '}
                                {isAr ? 'وجبة/عبوة' : 'meals'}
                                {reqItem.operator_reference ? ` · ${reqItem.operator_reference}` : ''}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyId === `resp-${reqItem.id}`}
                                onClick={() => handleRespondRequest(reqItem.id, 'approve')}
                                className="px-3 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                              >
                                {isAr ? 'قبول الحجز' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `resp-${reqItem.id}`}
                                onClick={() => handleRespondRequest(reqItem.id, 'reject')}
                                className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold cursor-pointer"
                              >
                                {isAr ? 'رفض' : 'Decline'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Beneficiary Action / Active Request Status */}
                    {isBeneficiary && (
                      <div className="space-y-2">
                        {myActiveRequest?.status === 'approved' && (
                          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1 text-xs">
                              <div className="font-bold text-emerald-900 dark:text-emerald-200">
                                {isAr
                                  ? `تمت موافقة المنشأة على طلبكم (${myActiveRequest.requested_meals} وجبة/عبوة)`
                                  : `Approved for ${myActiveRequest.requested_meals} meals`}
                              </div>
                              {myActiveRequest.pickup_pin && (
                                <div className="inline-flex items-center gap-1.5 font-mono font-bold text-[#166534] dark:text-emerald-400">
                                  <KeyRound className="w-3.5 h-3.5" />
                                  <span>
                                    {isAr ? `رمز الاستلام: ${myActiveRequest.pickup_pin}` : `Pickup PIN: ${myActiveRequest.pickup_pin}`}
                                  </span>
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={busyId === `confirm-${myActiveRequest.id}`}
                              onClick={() => handleConfirmReceipt(myActiveRequest.id)}
                              className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer shrink-0"
                            >
                              {busyId === `confirm-${myActiveRequest.id}`
                                ? isAr
                                  ? 'جاري التأكيد...'
                                  : 'Confirming...'
                                : isAr
                                ? 'تأكيد الاستلام الفعلي'
                                : 'Confirm Actual Receipt'}
                            </button>
                          </div>
                        )}

                        {myActiveRequest?.status === 'pending' && (
                          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20 px-3 py-2.5 text-xs text-amber-900 dark:text-amber-200 font-medium">
                            {isAr
                              ? `تم تقديم طلبكم (${myActiveRequest.requested_meals} وجبة/عبوة) وبانتظار موافقة المنشأة.`
                              : `Your request (${myActiveRequest.requested_meals} meals) is awaiting establishment approval.`}
                          </div>
                        )}

                        {myReceivedRequest && (
                          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 font-semibold inline-flex items-center gap-2 w-full">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                              {isAr
                                ? `تم تأكيد استلامكم (${myReceivedRequest.requested_meals} وجبة/عبوة) واحتسابها في الأثر.`
                                : `You confirmed receipt of ${myReceivedRequest.requested_meals} meals.`}
                            </span>
                          </div>
                        )}

                        {!isClosed && opp.available_meals > 0 && !myActiveRequest && (
                          <button
                            type="button"
                            onClick={() => openRequestModal(opp)}
                            className="w-full py-2.5 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                          >
                            {isAr ? 'تقديم طلب استلام الفائض' : 'Request Surplus Pickup'}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Admin fallback confirmation for approved requests */}
                    {user?.role === 'admin' && approvedRequests.length > 0 && (
                      <div className="space-y-2">
                        {approvedRequests.map((appReq) => (
                          <div
                            key={appReq.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] px-3 py-2 text-xs"
                          >
                            <span>
                              {isAr ? appReq.beneficiary_name_ar : appReq.beneficiary_name_en} ({appReq.requested_meals})
                            </span>
                            <button
                              type="button"
                              disabled={busyId === `confirm-${appReq.id}`}
                              onClick={() => handleConfirmReceipt(appReq.id)}
                              className="px-3 py-1 rounded-md bg-[#166534] text-white font-semibold cursor-pointer"
                            >
                              {isAr ? 'تأكيد الاستلام' : 'Confirm Receipt'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Closed / Expired Banner */}
                    {isClosed && (
                      <div
                        className={`rounded-lg px-3 py-2 text-xs font-semibold flex items-center gap-2 ${
                          opp.status === 'rescued'
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300'
                        }`}
                      >
                        {opp.status === 'rescued' ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>
                              {isAr
                                ? `تم إنقاذ هذه الفرصة بالكامل (${opp.rescued_meals} وجبة/عبوة مستلمة فعليًا).`
                                : `Opportunity rescued (${opp.rescued_meals} meals received).`}
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 shrink-0" />
                            <span>
                              {isAr
                                ? 'تعذّر إنقاذ هذه الفرصة لانتهاء الوقت الآمن، وأُغلقت تلقائيًا.'
                                : 'Safe window expired; this opportunity was closed automatically.'}
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    {/* Guest prompt */}
                    {!user && !isClosed && (
                      <div className="flex items-center justify-between gap-3 text-xs text-[#6E7B71] dark:text-[#859489]">
                        <span>
                          {isAr
                            ? 'للتقديم على الاستلام أو إدارة التنبيهات سجّل الدخول كجهة مستفيدة أو منشأة.'
                            : 'Sign in as a verified beneficiary or establishment to participate.'}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate('login')}
                          className="text-[#166534] dark:text-emerald-400 font-semibold hover:underline shrink-0 cursor-pointer"
                        >
                          {isAr ? 'دخول' : 'Sign In'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Expandable Log: Alerts & Requests */}
                  {isExpanded && (
                    <div className="pt-3 border-t border-dashed border-[#E3E7DF] dark:border-[#223026] space-y-4">
                      {/* Alerts Log */}
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-[#132018] dark:text-[#EDF3EE]">
                          {isAr ? 'سجل التنبيهات الموجهة (داخل المنصة)' : 'Logged In-App Alerts'}
                        </div>
                        {opp.alerts.length === 0 ? (
                          <p className="text-xs text-[#6E7B71] dark:text-[#859489]">
                            {isAr ? 'لم تُرسل تنبيهات بعد لهذه الفرصة.' : 'No alerts dispatched yet.'}
                          </p>
                        ) : (
                          <div className="space-y-1.5 max-h-40 overflow-y-auto">
                            {opp.alerts.map((al) => (
                              <div
                                key={al.id}
                                className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] px-3 py-2 text-xs flex items-center justify-between gap-2"
                              >
                                <div className="space-y-0.5">
                                  <div className="font-semibold text-[#132018] dark:text-[#EDF3EE]">
                                    {isAr ? al.recipient_name_ar : al.recipient_name_en}
                                  </div>
                                  <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
                                    {al.scope === 'nearby_expanded'
                                      ? isAr
                                        ? `نطاق موسّع (~${al.distance_km} كم)`
                                        : `Expanded radius (~${al.distance_km} km)`
                                      : isAr
                                      ? 'نفس المدينة'
                                      : 'Same City'}{' '}
                                    · {isAr ? 'تنبيه داخلي' : 'In-App'}
                                  </div>
                                </div>
                                <span className="text-[11px] font-mono text-[#6E7B71]">
                                  {tLabel(CITY_LABELS, al.recipient_city, lang)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Requests Log */}
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-[#132018] dark:text-[#EDF3EE]">
                          {isAr ? 'سجل طلبات الاستلام' : 'Pickup Requests Log'}
                        </div>
                        {opp.requests.length === 0 ? (
                          <p className="text-xs text-[#6E7B71] dark:text-[#859489]">
                            {isAr ? 'لا توجد طلبات استلام مسجلة بعد.' : 'No pickup requests submitted yet.'}
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {opp.requests.map((rq) => {
                              const rMeta = REQUEST_STATUS_LABELS[rq.status];
                              const showPin =
                                rq.pickup_pin &&
                                canSeeSensitiveDetails &&
                                (user?.role === 'admin' || user?.id === opp.donor_id || user?.id === rq.beneficiary_id);
                              return (
                                <div
                                  key={rq.id}
                                  className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] px-3 py-2 text-xs space-y-1"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-semibold text-[#132018] dark:text-[#EDF3EE]">
                                      {isAr ? rq.beneficiary_name_ar : rq.beneficiary_name_en}
                                    </span>
                                    <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${rMeta.cls}`}>
                                      {isAr ? rMeta.ar : rMeta.en}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[#4B574E] dark:text-[#B7C4BA] flex flex-wrap items-center gap-2">
                                    <span>{BENEFICIARY_CATEGORY_META[rq.beneficiary_type][isAr ? 'ar' : 'en']}</span>
                                    <span>·</span>
                                    <span className="font-mono font-semibold">
                                      {rq.requested_meals} {isAr ? 'وجبة/عبوة' : 'meals'}
                                    </span>
                                    {rq.operator_reference && (
                                      <>
                                        <span>·</span>
                                        <span>{rq.operator_reference}</span>
                                      </>
                                    )}
                                    {showPin && (
                                      <>
                                        <span>·</span>
                                        <span className="font-mono font-bold text-[#166534] dark:text-emerald-400">
                                          PIN: {rq.pickup_pin}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                  {rq.notes && (
                                    <p className="text-[11px] text-[#6E7B71] dark:text-[#859489]">{rq.notes}</p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Beneficiary Pickup Request Modal */}
      {requestTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#121B15] border border-[#E3E7DF] dark:border-[#223026] p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold font-display text-[#132018] dark:text-[#EDF3EE]">
                  {isAr ? 'تقديم طلب استلام فرصة إنقاذ' : 'Submit Rescue Pickup Request'}
                </h3>
                <p className="text-xs text-[#6E7B71] dark:text-[#859489] mt-0.5">
                  {isAr ? requestTarget.food_name_ar : requestTarget.food_name} —{' '}
                  {isAr ? requestTarget.donor_name_ar : requestTarget.donor_name_en}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#1D2B22] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#132018] dark:text-[#EDF3EE]">
                  {isAr ? 'فئة الجهة المستفيدة المعتمدة' : 'Verified Beneficiary Category'}
                </label>
                <select
                  value={reqForm.beneficiary_type}
                  onChange={(e) =>
                    setReqForm((p) => ({
                      ...p,
                      beneficiary_type: e.target.value as RescueOpportunityBeneficiaryType,
                    }))
                  }
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                >
                  {(Object.keys(BENEFICIARY_CATEGORY_META) as RescueOpportunityBeneficiaryType[]).map((catKey) => (
                    <option key={catKey} value={catKey}>
                      {BENEFICIARY_CATEGORY_META[catKey][isAr ? 'ar' : 'en']}
                    </option>
                  ))}
                </select>
              </div>

              {reqForm.beneficiary_type === 'sanitation_supervisor' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#132018] dark:text-[#EDF3EE]">
                    {isAr
                      ? 'اسم / مرجع جهة التشغيل الموثقة (إلزامي)'
                      : 'Verified Operating Entity Name / Reference (Required)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={reqForm.operator_reference}
                    onChange={(e) => setReqForm((p) => ({ ...p, operator_reference: e.target.value }))}
                    placeholder={
                      isAr
                        ? 'مثال: شركة النظافة المعتمدة — قطاع شرق الرياض'
                        : 'e.g., Certified Municipal Contractor — East Sector'
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#132018] dark:text-[#EDF3EE]">
                  {isAr
                    ? `الكمية المطلوبة (المتبقي: ${requestTarget.available_meals})`
                    : `Requested Quantity (Available: ${requestTarget.available_meals})`}
                </label>
                <input
                  type="number"
                  min={1}
                  max={requestTarget.available_meals}
                  required
                  value={reqForm.requested_meals}
                  onChange={(e) =>
                    setReqForm((p) => ({ ...p, requested_meals: Math.max(1, Number(e.target.value) || 1) }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#132018] dark:text-[#EDF3EE]">
                  {isAr ? 'ملاحظات التنسيق وموعد الحضور المتوقع' : 'Pickup Coordination Notes'}
                </label>
                <textarea
                  rows={2}
                  value={reqForm.notes}
                  onChange={(e) => setReqForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder={
                    isAr
                      ? 'مثال: فريقنا المجهز بحافظات التبريد سيصل خلال ٢٥ دقيقة'
                      : 'e.g., Our insulated transport team can arrive within 25 minutes'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRequestTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={busyId === `req-${requestTarget.id}`}
                  className="px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {busyId === `req-${requestTarget.id}`
                    ? isAr
                      ? 'جاري الإرسال...'
                      : 'Submitting...'
                    : isAr
                    ? 'إرسال طلب الاستلام للمنشأة'
                    : 'Submit Pickup Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Adjustment Modal (Establishment / Admin only) */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#121B15] border border-[#E3E7DF] dark:border-[#223026] p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold font-display text-[#132018] dark:text-[#EDF3EE]">
                  {isAr ? 'تعديل آمن للكمية ووقت الاستلام' : 'Safe Quantity & Time Adjustment'}
                </h3>
                <p className="text-xs text-[#6E7B71] dark:text-[#859489] mt-0.5">
                  {isAr ? adjustTarget.food_name_ar : adjustTarget.food_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#1D2B22] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdjust} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#132018] dark:text-[#EDF3EE]">
                  {isAr
                    ? `الكمية المتاحة المحدثة (الحد الأقصى ${adjustTarget.quantity_meals})`
                    : `Updated Available Quantity (Max ${adjustTarget.quantity_meals})`}
                </label>
                <input
                  type="number"
                  min={1}
                  max={adjustTarget.quantity_meals}
                  required
                  value={adjustForm.available_meals}
                  onChange={(e) =>
                    setAdjustForm((p) => ({ ...p, available_meals: Math.max(1, Number(e.target.value) || 1) }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#132018] dark:text-[#EDF3EE]">
                  {isAr ? 'وقت الاستلام الآمن الجديد' : 'Updated Safe Pickup Deadline'}
                </label>
                <input
                  type="datetime-local"
                  value={adjustForm.safe_until}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, safe_until: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                />
                <p className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
                  {adjustTarget.storage_requirement === 'hot'
                    ? isAr
                      ? 'تنبيه: الطعام الساخن لا يُسمح بتمديد وقته لأكثر من ساعتين حفاظًا على السلامة الغذائية.'
                      : 'Note: Hot meals cannot be extended beyond 2 hours for food safety.'
                    : isAr
                    ? 'يُسمح بالتمديد الآمن وفق شروط الحفظ المبرد أو الجاف.'
                    : 'Safe extension allowed within chilled/dry storage limits.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#132018] dark:text-[#EDF3EE]">
                  {isAr ? 'سبب أو ملاحظة التعديل' : 'Adjustment Note'}
                </label>
                <input
                  type="text"
                  value={adjustForm.note}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, note: e.target.value }))}
                  placeholder={
                    isAr
                      ? 'مثال: تم نقل العبوات إلى التبريد المعتمد عند ٤ درجات مئوية'
                      : 'e.g., Transferred sealed containers to 4°C cold storage'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20 text-xs text-emerald-900 dark:text-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adjustForm.safety_verified}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, safety_verified: e.target.checked }))}
                  className="mt-0.5 rounded border-emerald-400 text-[#166534] focus:ring-[#166534]"
                />
                <span className="font-semibold leading-relaxed">
                  {isAr
                    ? 'تؤكد المنشأة أن حالة الطعام وجودة الحفظ تسمحان بهذا التعديل بأمان دون أي مخاطر صحية.'
                    : 'Establishment confirms that food quality and storage conditions safely permit this adjustment.'}
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={busyId === `adj-${adjustTarget.id}`}
                  className="px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {busyId === `adj-${adjustTarget.id}`
                    ? isAr
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : isAr
                    ? 'حفظ التعديل الآمن'
                    : 'Save Safe Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
