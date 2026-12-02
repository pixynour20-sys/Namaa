import React, { useEffect, useState, useCallback } from 'react';
import { PackagePlus, Inbox, Truck, Award, CheckCircle2, ArrowRight, ArrowLeft, QrCode } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { AnimatedNumber } from '../components/AnimatedNumber.tsx';
import type { Donation, DonationRequest, Order, DailyNeed } from '../shared/types.ts';
import { STATUS_LABELS, tLabel } from '../i18n/translations.ts';

export function DonorDashboardPage() {
  const { lang, user, t, navigate, apiFetch, notifyToast, confirmAction } = useApp();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [donRes, reqRes, ordRes] = await Promise.all([
        apiFetch<{ donations: Donation[] }>('/api/donations?status=all'),
        apiFetch<{ requests: DonationRequest[] }>('/api/requests'),
        apiFetch<{ orders: Order[] }>('/api/orders'),
      ]);
      setDonations(donRes.donations.filter((d) => d.donor_id === user.id));
      setRequests(reqRes.requests);
      setOrders(ordRes.orders);
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [user, apiFetch, notifyToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!user) return null;

  const totalMealsRescued = orders
    .filter((o) => o.status === 'completed')
    .reduce((acc, o) => acc + o.meals_count, 0);
  const pendingReqs = requests.filter((r) => r.status === 'pending');

  const handleQuickDecision = (req: DonationRequest, decision: 'approve' | 'reject') => {
    confirmAction({
      title: decision === 'approve' ? (lang === 'ar' ? 'تأكيد الموافقة على الطلب' : 'Confirm Request Approval') : (lang === 'ar' ? 'تأكيد رفض الطلب' : 'Decline Request'),
      message:
        decision === 'approve'
          ? `${lang === 'ar' ? 'الموافقة على تخصيص' : 'Approve allocating'} ${req.requested_meals} ${t.common.meals} ${lang === 'ar' ? 'لـ' : 'to'} ${lang === 'ar' ? req.beneficiary_name_ar : req.beneficiary_name}?`
          : `${lang === 'ar' ? 'هل تريد رفض طلب' : 'Decline request from'} ${lang === 'ar' ? req.beneficiary_name_ar : req.beneficiary_name}?`,
      onConfirm: async () => {
        try {
          await apiFetch(`/api/requests/${req.id}/respond`, {
            method: 'POST',
            body: JSON.stringify({ decision, approved_meals: req.requested_meals }),
          });
          notifyToast('success', decision === 'approve' ? (lang === 'ar' ? 'تمت الموافقة وإنشاء طلب التسليم' : 'Approved and order created') : (lang === 'ar' ? 'تم رفض الطلب' : 'Request declined'));
          loadData();
        } catch (err: any) {
          notifyToast('error', err.message);
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">
            {lang === 'ar' ? 'لوحة تحكم الجهة المانحة' : 'Food Donor Dashboard'}
          </h1>
          <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-1">
            {lang === 'ar' ? user.organization_name_ar : user.organization_name} · {user.verification_status === 'verified' ? t.common.verified : t.common.pending}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('add-food')}
          className="px-4 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <PackagePlus className="w-4 h-4" />
          <span>{t.nav.addFood}</span>
        </button>
      </div>

      {user.verification_status !== 'verified' && (
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-amber-900 dark:text-amber-200">
            {lang === 'ar'
              ? 'حساب منشأتك بانتظار التوثيق قبل أن تتمكن من نشر فائض الطعام.'
              : 'Your organization account must be verified before publishing new surplus food.'}
          </div>
          <button
            type="button"
            onClick={() => navigate('verification')}
            className="px-3.5 py-2 rounded-lg bg-amber-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {t.nav.verification}
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'الوجبات المنقذة' : 'Meals Rescued'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={totalMealsRescued} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'الإعلانات النشطة' : 'Active Listings'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={donations.filter((d) => d.available_meals > 0).length} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'طلبات بانتظار القرار' : 'Pending Requests'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-600">
            <AnimatedNumber value={pendingReqs.length} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{t.nav.trust}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
            <AnimatedNumber value={user.trust_score} />/100 · {user.trust_tier}
          </div>
        </div>
      </div>

      {/* Incoming Requests */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Inbox className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
            <span>{lang === 'ar' ? 'طلبات الاستلام الواردة' : 'Incoming Allocation Requests'}</span>
          </h2>
          <button
            type="button"
            onClick={() => navigate('requests')}
            className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
          >
            {lang === 'ar' ? 'إدارة كافة الطلبات' : 'Manage All'}
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-[#6E7B71]">{t.common.loading}</p>
        ) : pendingReqs.length === 0 ? (
          <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
            {lang === 'ar' ? 'لا توجد طلبات معلقة حالياً.' : 'No pending requests at the moment.'}
          </p>
        ) : (
          <div className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
            {pendingReqs.map((r) => (
              <div key={r.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">
                    {lang === 'ar' ? r.beneficiary_name_ar : r.beneficiary_name}
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-0.5">
                    {lang === 'ar' ? r.food_name_ar : r.food_name} · <span className="font-mono font-semibold">{r.requested_meals} {t.common.meals}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleQuickDecision(r, 'approve')}
                    className="px-3.5 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.common.approve}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDecision(r, 'reject')}
                    className="px-3.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    {t.common.reject}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Listings Table */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 overflow-x-auto">
        <h2 className="text-lg font-semibold mb-4">
          {lang === 'ar' ? 'سجل تبرعات المنشأة' : 'Your Surplus Food Listings'}
        </h2>
        {donations.length === 0 ? (
          <p className="text-sm text-[#6E7B71] dark:text-[#859489]">{t.common.noData}</p>
        ) : (
          <table className="w-full min-w-[520px] text-sm text-start">
            <thead>
              <tr className="border-b border-[#E3E7DF] dark:border-[#223026] text-xs text-[#6E7B71] dark:text-[#859489]">
                <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'الوجبة' : 'Food Item'}</th>
                <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'المتبقي / الكلي' : 'Available / Total'}</th>
                <th className="py-2.5 text-start font-medium">{t.common.status}</th>
                <th className="py-2.5 text-end font-medium">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
              {donations.map((d) => (
                <tr key={d.id}>
                  <td className="py-3 font-medium">{lang === 'ar' ? d.food_name_ar : d.food_name}</td>
                  <td className="py-3 font-mono tabular-nums">
                    {d.available_meals} / {d.quantity_meals} {t.common.meals}
                  </td>
                  <td className="py-3 text-xs">{d.status}</td>
                  <td className="py-3 text-end">
                    <button
                      type="button"
                      onClick={() => navigate('donation-details', String(d.id))}
                      className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {t.common.viewDetails}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function BeneficiaryDashboardPage() {
  const { lang, user, t, navigate, apiFetch, notifyToast } = useApp();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [needs, setNeeds] = useState<DailyNeed[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      apiFetch<{ donations: Donation[] }>('/api/donations'),
      apiFetch<{ needs: DailyNeed[] }>('/api/needs'),
      apiFetch<{ orders: Order[] }>('/api/orders'),
    ])
      .then(([dRes, nRes, oRes]) => {
        setDonations(dRes.donations.filter((d) => d.available_meals > 0).slice(0, 4));
        setNeeds(nRes.needs.filter((n) => n.beneficiary_id === user.id));
        setOrders(oRes.orders);
      })
      .catch((err) => notifyToast('error', err.message));
  }, [user, apiFetch, notifyToast]);

  if (!user) return null;

  const mealsReceived = orders
    .filter((o) => o.status === 'completed')
    .reduce((acc, o) => acc + o.meals_count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">
            {lang === 'ar' ? 'لوحة تحكم الجمعية المستفيدة' : 'Beneficiary Organization Dashboard'}
          </h1>
          <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-1">
            {lang === 'ar' ? user.organization_name_ar : user.organization_name} · {user.city}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('todays-needs')}
            className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm font-semibold cursor-pointer"
          >
            {t.nav.needs}
          </button>
          <button
            type="button"
            onClick={() => navigate('browse')}
            className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer"
          >
            {t.nav.donations}
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'الوجبات المستلمة' : 'Meals Received'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={mealsReceived} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'احتياجات اليوم المنشورة' : "Active Today's Needs"}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={needs.length} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'طلبات قيد التسليم' : 'Active Deliveries'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={orders.filter((o) => !['completed', 'cancelled', 'expired'].includes(o.status)).length} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{t.nav.trust}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
            <AnimatedNumber value={user.trust_score} />/100
          </div>
        </div>
      </div>

      {/* Active Orders ready for QR */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
            <span>{lang === 'ar' ? 'طلبات التسليم النشطة وتأكيد الاستلام' : 'Approved Orders & QR Handover'}</span>
          </h2>
          <button
            type="button"
            onClick={() => navigate('orders')}
            className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
          >
            {t.nav.orders}
          </button>
        </div>

        {orders.length === 0 ? (
          <p className="text-sm text-[#6E7B71]">{t.common.noData}</p>
        ) : (
          <div className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
            {orders.map((ord) => (
              <div key={ord.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">
                    <span className="font-mono">{ord.order_code}</span> · {lang === 'ar' ? ord.food_name_ar : ord.food_name}
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-0.5">
                    {ord.meals_count} {t.common.meals} · {tLabel(STATUS_LABELS, ord.status, lang)} · PIN: <span className="font-mono font-semibold">{ord.verification_pin}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('orders')}
                  className="px-3.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer whitespace-nowrap"
                >
                  {ord.status === 'completed' ? (lang === 'ar' ? 'عرض السجل' : 'View Record') : (lang === 'ar' ? 'تأكيد الاستلام (QR)' : 'Track / Confirm QR')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Matched Surplus */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
        <h2 className="text-lg font-semibold mb-4">
          {lang === 'ar' ? 'تبرعات متاحة حالياً' : 'Available Surplus Food Nearby'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {donations.map((d) => (
            <div
              key={d.id}
              className="p-4 rounded-lg border border-[#E3E7DF] dark:border-[#223026] flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{d.city} · {d.district}</div>
                <div className="text-sm font-semibold truncate mt-0.5">{lang === 'ar' ? d.food_name_ar : d.food_name}</div>
                <div className="text-xs font-mono text-[#166534] dark:text-emerald-400 mt-1">
                  {d.available_meals} {t.common.meals}
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('donation-details', String(d.id))}
                className="px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                {t.common.viewDetails}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function VolunteerDashboardPage() {
  const { lang, user, t, navigate, apiFetch, notifyToast, confirmAction } = useApp();
  const [availableTasks, setAvailableTasks] = useState<Order[]>([]);
  const [myTasks, setMyTasks] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [avail, mine] = await Promise.all([
        apiFetch<{ orders: Order[] }>('/api/orders?scope=available_tasks'),
        apiFetch<{ orders: Order[] }>('/api/orders'),
      ]);
      setAvailableTasks(avail.orders);
      setMyTasks(mine.orders);
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [user, apiFetch, notifyToast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  if (!user) return null;

  const handleAccept = (order: Order) => {
    confirmAction({
      title: lang === 'ar' ? 'قبول مهمة توصيل' : 'Accept Delivery Mission',
      message: `${lang === 'ar' ? 'تأكيد قبول توصيل الطلب' : 'Accept transport for order'} ${order.order_code} (${order.meals_count} ${t.common.meals})?`,
      onConfirm: async () => {
        try {
          await apiFetch(`/api/orders/${order.id}/accept-task`, { method: 'POST' });
          notifyToast('success', lang === 'ar' ? 'تم إسناد مهمة التوصيل لك' : 'Mission assigned to you');
          loadTasks();
        } catch (err: any) {
          notifyToast('error', err.message);
        }
      },
    });
  };

  const handleAdvanceStatus = async (order: Order, nextStatus: string) => {
    try {
      await apiFetch(`/api/orders/${order.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: nextStatus }),
      });
      notifyToast('success', lang === 'ar' ? 'تم تحديث حالة التوصيل' : `Order updated to ${nextStatus.replace('_', ' ')}`);
      loadTasks();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">
            {lang === 'ar' ? 'لوحة سفراء نماء (المتطوعين)' : 'NAMAA Ambassador Dashboard'}
          </h1>
          <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-1">
            {lang === 'ar' ? user.name_ar : user.name} · {user.vehicle_type || 'Courier'} · {user.coverage_area || user.city}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('map')}
          className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm font-semibold cursor-pointer"
        >
          {t.nav.map}
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'نقاط المساهمة' : 'Contribution Points'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
            <AnimatedNumber value={user.points} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'مهام متاحة الآن' : 'Available Missions'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={availableTasks.length} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'التوصيلات المكتملة' : 'Completed Deliveries'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={myTasks.filter((m) => m.status === 'completed').length} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{t.nav.trust}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={user.trust_score} />/100 · {user.trust_tier}
          </div>
        </div>
      </div>

      {/* Available Tasks */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Truck className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
          <span>{lang === 'ar' ? 'مهام توصيل متاحة للقبول' : 'Open Volunteer Delivery Tasks'}</span>
        </h2>
        {loading ? (
          <p className="text-sm text-[#6E7B71]">{t.common.loading}</p>
        ) : availableTasks.length === 0 ? (
          <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
            {lang === 'ar' ? 'لا توجد مهام شاغرة حالياً. سيتم إشعارك فور اعتماد طلبات جديدة.' : 'No unassigned volunteer deliveries right now.'}
          </p>
        ) : (
          <div className="space-y-3">
            {availableTasks.map((task) => (
              <div
                key={task.id}
                className="p-4 rounded-lg border border-[#E3E7DF] dark:border-[#223026] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-semibold">
                    <span className="font-mono">{task.order_code}</span> · {lang === 'ar' ? task.food_name_ar : task.food_name}
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-1 flex flex-wrap items-center gap-1.5">
                    <span>{task.pickup_district}</span>
                    <Arrow className="w-3 h-3" />
                    <span>{task.delivery_district} ({task.pickup_city})</span>
                    <span>·</span>
                    <span className="font-mono font-semibold">{task.meals_count} {t.common.meals}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAccept(task)}
                  className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {lang === 'ar' ? 'قبول المهمة' : 'Accept Mission'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* My Active & History Missions */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Award className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
          <span>{lang === 'ar' ? 'مهامي الحالية وسجل المساهمات' : 'My Active & Past Missions'}</span>
        </h2>
        {myTasks.length === 0 ? (
          <p className="text-sm text-[#6E7B71]">{t.common.noData}</p>
        ) : (
          <div className="space-y-3">
            {myTasks.map((ord) => (
              <div
                key={ord.id}
                className="p-4 rounded-lg border border-[#E3E7DF] dark:border-[#223026] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-semibold">
                    <span className="font-mono">{ord.order_code}</span> · {tLabel(STATUS_LABELS, ord.status, lang)}
                  </div>
                  <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-1">
                    {lang === 'ar' ? ord.donor_name_ar : ord.donor_name} → {lang === 'ar' ? ord.beneficiary_name_ar : ord.beneficiary_name} · {ord.meals_count} {t.common.meals}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {ord.status === 'awaiting_pickup' && (
                    <button
                      type="button"
                      onClick={() => handleAdvanceStatus(ord, 'picked_up')}
                      className="px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'ar' ? 'تأكيد الاستلام من المانح' : 'Confirm Pickup'}
                    </button>
                  )}
                  {ord.status === 'picked_up' && (
                    <button
                      type="button"
                      onClick={() => handleAdvanceStatus(ord, 'in_transit')}
                      className="px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'ar' ? 'بدء التوصيل' : 'Start Transit'}
                    </button>
                  )}
                  {ord.status === 'in_transit' && (
                    <button
                      type="button"
                      onClick={() => handleAdvanceStatus(ord, 'delivered')}
                      className="px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'ar' ? 'وصلت للجمعية' : 'Mark Arrived / Delivered'}
                    </button>
                  )}
                  {ord.status === 'completed' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534] dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>+50 pts</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate('chat')}
                    className="px-3 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-medium cursor-pointer"
                  >
                    {t.nav.chat}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
