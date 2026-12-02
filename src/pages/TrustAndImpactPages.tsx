import React, { useEffect, useState, useCallback } from 'react';
import { Award, AlertTriangle, BarChart3, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { AnimatedNumber } from '../components/AnimatedNumber.tsx';
import type { ImpactSummary, Order, RatingRecord } from '../shared/types.ts';
import { ROLE_LABELS, tLabel } from '../i18n/translations.ts';

export function TrustScorePage() {
  const { lang, user, t, apiFetch, notifyToast } = useApp();
  const [ratings, setRatings] = useState<RatingRecord[]>([]);
  const [leaders, setLeaders] = useState<any[]>([]);
  const [completedOrders, setCompletedOrders] = useState<Order[]>([]);
  const [showRateForm, setShowRateForm] = useState(false);
  const [appealTarget, setAppealTarget] = useState<RatingRecord | null>(null);
  const [appealReason, setAppealReason] = useState('');

  const [rateForm, setRateForm] = useState({
    order_id: 0,
    ratee_id: 0,
    safety_score: 28,
    packaging_score: 19,
    timeliness_score: 19,
    accuracy_score: 14,
    cooperation_score: 14,
    comment: '',
  });

  const loadTrustData = useCallback(() => {
    if (!user) return;
    Promise.all([
      apiFetch<{ ratings: RatingRecord[]; leaders: any[] }>('/api/ratings'),
      apiFetch<{ orders: Order[] }>('/api/orders'),
    ])
      .then(([rRes, oRes]) => {
        setRatings(rRes.ratings);
        setLeaders(rRes.leaders);
        const comp = oRes.orders.filter((o) => o.status === 'completed');
        setCompletedOrders(comp);
        if (comp.length > 0 && rateForm.order_id === 0) {
          const first = comp[0];
          const defaultRatee = user.id === first.donor_id ? first.beneficiary_id : first.donor_id;
          setRateForm((prev) => ({ ...prev, order_id: first.id, ratee_id: defaultRatee }));
        }
      })
      .catch(() => {});
  }, [user, apiFetch, rateForm.order_id]);

  useEffect(() => {
    loadTrustData();
  }, [loadTrustData]);

  const handleRateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/ratings', {
        method: 'POST',
        body: JSON.stringify(rateForm),
      });
      notifyToast('success', lang === 'ar' ? 'تم تسجيل التقييم وتحديث رصيد نماء' : 'Rating recorded & Trust Score updated');
      setShowRateForm(false);
      loadTrustData();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const handleAppealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealTarget) return;
    try {
      await apiFetch(`/api/ratings/${appealTarget.id}/appeal`, {
        method: 'POST',
        body: JSON.stringify({ reason: appealReason }),
      });
      notifyToast('success', lang === 'ar' ? 'تم رفع الاعتراض لمراجعة الإدارة' : 'Appeal submitted for admin review');
      setAppealTarget(null);
      setAppealReason('');
      loadTrustData();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const rubric = [
    { label: lang === 'ar' ? 'الالتزام باشتراطات سلامة الغذاء' : 'Food Safety Requirements Compliance', max: 30 },
    { label: lang === 'ar' ? 'جودة التغليف والحفظ' : 'Food Packaging Quality', max: 20 },
    { label: lang === 'ar' ? 'الالتزام بمواعيد التسليم والاستلام' : 'On-Time Handover & Punctuality', max: 20 },
    { label: lang === 'ar' ? 'دقة بيانات الطعام والكمية' : 'Accuracy of Food Info & Quantity', max: 15 },
    { label: lang === 'ar' ? 'التعاون والتنسيق' : 'Cooperation & Coordination', max: 15 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">
            {lang === 'ar' ? 'رصيد نماء — مؤشر الموثوقية والجودة' : 'NAMAA Trust & Quality Score — رصيد نماء'}
          </h1>
          <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {lang === 'ar'
              ? 'نظام تقييم شفاف من ١٠٠ نقطة للمعاملات المكتملة الموثقة فقط (برونزي · فضي · ذهبي).'
              : 'Transparent 100-point operational reliability score calculated exclusively from verified completed orders.'}
          </p>
        </div>

        {completedOrders.length > 0 && (
          <button
            type="button"
            onClick={() => setShowRateForm((s) => !s)}
            className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            {lang === 'ar' ? 'إضافة تقييم لمعاملة مكتملة' : 'Rate Completed Transaction'}
          </button>
        )}
      </div>

      {/* Mandatory Non-Certification Disclaimer */}
      <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
        <span>
          {lang === 'ar'
            ? 'تنبيه تنظيمي: يقيس رصيد نماء الموثوقية التشغيلية وجودة التنسيق فقط، ولا يُعد شهادة سلامة غذاء رسمية. يظل التحقق من تراخيص سلامة الغذاء مساراً مستقلاً.'
            : 'Compliance Notice: NAMAA Trust Score measures operational reliability and coordination only. It is not an official food safety certification; regulatory food safety verification remains a separate process.'}
        </span>
      </div>

      {/* Rating Submission Form */}
      {showRateForm && (
        <form
          onSubmit={handleRateSubmit}
          className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4"
        >
          <h2 className="text-base font-bold font-display">
            {lang === 'ar' ? 'تقييم طلب مكتمل' : 'Submit Post-Delivery Reliability Rating'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الطلب المكتمل' : 'Completed Order'}</label>
              <select
                value={rateForm.order_id}
                onChange={(e) => {
                  const ord = completedOrders.find((o) => o.id === Number(e.target.value));
                  if (ord && user) {
                    const targetId = user.id === ord.donor_id ? ord.beneficiary_id : ord.donor_id;
                    setRateForm({ ...rateForm, order_id: ord.id, ratee_id: targetId });
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              >
                {completedOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.order_code} — {lang === 'ar' ? o.food_name_ar : o.food_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الطرف المقيَّم' : 'Party Being Rated'}</label>
              <select
                value={rateForm.ratee_id}
                onChange={(e) => setRateForm({ ...rateForm, ratee_id: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              >
                {(() => {
                  const ord = completedOrders.find((o) => o.id === rateForm.order_id);
                  if (!ord) return null;
                  const opts = [
                    { id: ord.donor_id, label: `${ord.donor_name} (Donor)` },
                    { id: ord.beneficiary_id, label: `${ord.beneficiary_name} (Beneficiary)` },
                  ];
                  if (ord.volunteer_id) opts.push({ id: ord.volunteer_id, label: `${ord.volunteer_name} (Ambassador)` });
                  return opts
                    .filter((o) => o.id !== user?.id)
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ));
                })()}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-medium mb-1">Safety (/30)</label>
              <input
                type="number"
                min={0}
                max={30}
                value={rateForm.safety_score}
                onChange={(e) => setRateForm({ ...rateForm, safety_score: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Packaging (/20)</label>
              <input
                type="number"
                min={0}
                max={20}
                value={rateForm.packaging_score}
                onChange={(e) => setRateForm({ ...rateForm, packaging_score: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">On-Time (/20)</label>
              <input
                type="number"
                min={0}
                max={20}
                value={rateForm.timeliness_score}
                onChange={(e) => setRateForm({ ...rateForm, timeliness_score: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Accuracy (/15)</label>
              <input
                type="number"
                min={0}
                max={15}
                value={rateForm.accuracy_score}
                onChange={(e) => setRateForm({ ...rateForm, accuracy_score: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Coordination (/15)</label>
              <input
                type="number"
                min={0}
                max={15}
                value={rateForm.cooperation_score}
                onChange={(e) => setRateForm({ ...rateForm, cooperation_score: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
              />
            </div>
          </div>

          <input
            type="text"
            value={rateForm.comment}
            onChange={(e) => setRateForm({ ...rateForm, comment: e.target.value })}
            placeholder={lang === 'ar' ? 'ملاحظات التقييم...' : 'Feedback comment...'}
            className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
          />

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowRateForm(false)} className="px-4 py-2 text-sm cursor-pointer">
              {t.common.cancel}
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer">
              {t.common.submit}
            </button>
          </div>
        </form>
      )}

      {/* Rubric & Standings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
          <h2 className="text-lg font-bold font-display">
            {lang === 'ar' ? 'معايير التقييم (١٠٠ نقطة)' : '100-Point Evaluation Rubric'}
          </h2>
          <div className="space-y-3">
            {rubric.map((r) => (
              <div key={r.label} className="flex items-center justify-between text-sm py-2 border-b border-[#E3E7DF] dark:border-[#223026] last:border-0">
                <span className="text-[#4B574E] dark:text-[#B7C4BA]">{r.label}</span>
                <span className="font-mono font-bold text-[#166534] dark:text-emerald-400">{r.max} pts</span>
              </div>
            ))}
          </div>
          <div className="pt-3 text-xs text-[#6E7B71] dark:text-[#859489] space-y-1">
            <div>Gold Tier: 90–100 pts · Silver Tier: 75–89 pts · Bronze Tier: 60–74 pts</div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 overflow-x-auto">
          <h2 className="text-lg font-bold font-display mb-4">
            {lang === 'ar' ? 'تصنيف الشركاء والسفراء الموثقين' : 'Verified Partner Reliability Standings'}
          </h2>
          <table className="w-full min-w-[500px] text-sm text-start">
            <thead>
              <tr className="border-b border-[#E3E7DF] dark:border-[#223026] text-xs text-[#6E7B71] dark:text-[#859489]">
                <th className="py-2 text-start font-medium">{lang === 'ar' ? 'الجهة / السفير' : 'Partner'}</th>
                <th className="py-2 text-start font-medium">{lang === 'ar' ? 'الدور' : 'Role'}</th>
                <th className="py-2 text-end font-medium">{lang === 'ar' ? 'الرصيد' : 'Score'}</th>
                <th className="py-2 text-end font-medium">{lang === 'ar' ? 'المستوى' : 'Level'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
              {leaders.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 font-medium">
                    {lang === 'ar' ? l.organization_name_ar : l.organization_name}
                  </td>
                  <td className="py-2.5 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    {tLabel(ROLE_LABELS, l.role, lang)}
                  </td>
                  <td className="py-2.5 text-end font-mono font-bold tabular-nums">{l.trust_score}/100</td>
                  <td className="py-2.5 text-end text-xs font-semibold text-[#166534] dark:text-emerald-400">
                    {l.trust_tier}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rating History & Appeals */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
        <h2 className="text-lg font-bold font-display">
          {lang === 'ar' ? 'سجل التقييمات والاعتراضات' : 'Rating History & Appeals'}
        </h2>
        <div className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
          {ratings.map((rt) => (
            <div key={rt.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">
                  {rt.ratee_name} · <span className="font-mono text-[#166534] dark:text-emerald-400">{rt.total_score}/100</span>
                </div>
                <div className="text-xs text-[#6E7B71] dark:text-[#859489] mt-0.5 font-mono">
                  Safety {rt.safety_score}/30 · Packaging {rt.packaging_score}/20 · On-Time {rt.timeliness_score}/20 · Accuracy {rt.accuracy_score}/15 · Coord {rt.cooperation_score}/15
                </div>
                {rt.comment && <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-1">{rt.comment}</p>}
                {rt.appeal_status !== 'none' && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                    Appeal Status: {rt.appeal_status} — {rt.appeal_reason}
                  </p>
                )}
              </div>

              {user && rt.ratee_id === user.id && rt.appeal_status === 'none' && (
                <button
                  type="button"
                  onClick={() => setAppealTarget(rt)}
                  className="px-3 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-medium cursor-pointer self-start"
                >
                  {lang === 'ar' ? 'تقديم اعتراض' : 'Appeal Rating'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {appealTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <form
            onSubmit={handleAppealSubmit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-4"
          >
            <h3 className="text-lg font-bold font-display">
              {lang === 'ar' ? 'اعتراض على التقييم' : 'Appeal Operational Rating'}
            </h3>
            <textarea
              rows={3}
              required
              value={appealReason}
              onChange={(e) => setAppealReason(e.target.value)}
              placeholder={lang === 'ar' ? 'اذكر سبب الاعتراض والأدلة الداعمة...' : 'Explain your dispute details for administrator review...'}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAppealTarget(null)} className="px-4 py-2 text-sm cursor-pointer">
                {t.common.cancel}
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer">
                {t.common.submit}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function ImpactDashboardPage() {
  const { lang, t, apiFetch } = useApp();
  const [impact, setImpact] = useState<ImpactSummary | null>(null);

  useEffect(() => {
    apiFetch<ImpactSummary>('/api/impact').then(setImpact).catch(() => {});
  }, [apiFetch]);

  if (!impact) {
    return <div className="max-w-[1280px] mx-auto px-4 py-12 text-sm">{t.common.loading}</div>;
  }

  const maxMonthlyMeals = Math.max(...impact.monthly_trends.map((m) => m.meals), 1);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display">
            {lang === 'ar' ? 'لوحة أثر نماء — أثر نَماء' : 'NAMAA Impact Dashboard — أثر نماء'}
          </h1>
          <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {lang === 'ar'
              ? 'قياس شفاف للوجبات المنقذة والكميات المعاد توزيعها عبر مدن المملكة.'
              : 'Measurable food rescue performance across Saudi Arabia.'}
          </p>
        </div>
        <div className="text-xs text-[#6E7B71] dark:text-[#859489] flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>
            {lang === 'ar'
              ? `يشمل نموذج العرض التجريبي (${impact.sample_baseline_meals} وجبة) + ${impact.live_orders_completed} عمليات حية مكتملة`
              : `Sample baseline (${impact.sample_baseline_meals} meals) + ${impact.live_orders_completed} live completed orders`}
          </span>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{t.stats.mealsRescued}</div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
            <AnimatedNumber value={impact.total_meals_rescued} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{t.stats.foodKg}</div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={impact.total_kg_redistributed} decimals={1} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'عمليات التسليم المكتملة' : 'Completed Deliveries'}</div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={impact.completed_deliveries} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{t.stats.successRate}</div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={impact.success_rate} suffix="%" />
          </div>
        </div>
      </div>

      {/* Ecosystem Counts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 flex items-center justify-between">
          <span className="text-sm text-[#4B574E] dark:text-[#B7C4BA]">{lang === 'ar' ? 'الجهات المانحة الموثقة' : 'Participating Donors'}</span>
          <span className="text-xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={impact.participating_donors} />
          </span>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 flex items-center justify-between">
          <span className="text-sm text-[#4B574E] dark:text-[#B7C4BA]">{lang === 'ar' ? 'الجمعيات المستفيدة' : 'Beneficiary Organizations'}</span>
          <span className="text-xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={impact.verified_beneficiaries} />
          </span>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 flex items-center justify-between">
          <span className="text-sm text-[#4B574E] dark:text-[#B7C4BA]">{lang === 'ar' ? 'سفراء نماء النشطون' : 'Active Ambassadors'}</span>
          <span className="text-xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={impact.active_volunteers} />
          </span>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
          <h2 className="text-lg font-bold font-display flex items-center gap-2 mb-6">
            <BarChart3 className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
            <span>{lang === 'ar' ? 'الاتجاه الشهري للوجبات المنقذة (بيانات تجريبية + حية)' : 'Monthly Food Rescue Trend (Sample + Live)'}</span>
          </h2>
          <div className="h-56 flex items-end gap-2 sm:gap-4 pt-4">
            {impact.monthly_trends.map((m, idx) => {
              const hPct = Math.round((m.meals / maxMonthlyMeals) * 100);
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-xs font-mono tabular-nums font-semibold">
                    <AnimatedNumber value={m.meals} />
                  </span>
                  <div
                    className="w-full max-w-[48px] rounded-t-md bg-[#166534] dark:bg-emerald-500 transition-all namaa-bar-grow-y"
                    style={{ height: `${Math.max(12, hPct)}%`, animationDelay: `${idx * 60}ms` }}
                  />
                  <span className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? m.month_ar : m.month}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
          <h2 className="text-lg font-bold font-display mb-4">
            {lang === 'ar' ? 'أكثر المدن نشاطاً' : 'Most Active Cities'}
          </h2>
          <div className="space-y-4">
            {impact.cities.map((c, idx) => {
              const pct = Math.round((c.meals / impact.total_meals_rescued) * 100);
              return (
                <div key={c.city} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{lang === 'ar' ? c.city_ar : c.city}</span>
                    <span className="font-mono tabular-nums text-xs">
                      <AnimatedNumber value={c.meals} /> {t.common.meals} · <AnimatedNumber value={c.kg} decimals={1} /> {t.common.kg}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFF2EC] dark:bg-[#19251D] overflow-hidden">
                    <div
                      className="h-full bg-[#166534] dark:bg-emerald-500 namaa-bar-grow-x"
                      style={{ width: `${Math.max(8, pct)}%`, animationDelay: `${idx * 70}ms` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
