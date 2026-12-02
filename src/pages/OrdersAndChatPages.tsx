import React, { useEffect, useState, useCallback } from 'react';
import { QrCode, CheckCircle2, MessageSquare, Send, Image as ImageIcon, Flag, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { Order, ChatMessage, OrderStatus } from '../shared/types.ts';
import { STATUS_LABELS, tLabel } from '../i18n/translations.ts';

const LIFECYCLE_STEPS: OrderStatus[] = [
  'pending_approval',
  'approved',
  'awaiting_pickup',
  'picked_up',
  'in_transit',
  'delivered',
  'completed',
];

export function OrderTrackingPage() {
  const { lang, user, t, navigate, apiFetch, notifyToast, confirmAction } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [qrModal, setQrModal] = useState<{ order: Order; qrDataUrl: string; pin: string; token: string } | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<Order | null>(null);
  const [verifyCode, setVerifyCode] = useState('');

  const loadOrders = useCallback(() => {
    if (!user) return;
    setLoading(true);
    apiFetch<{ orders: Order[] }>('/api/orders')
      .then((res) => setOrders(res.orders))
      .catch((err) => notifyToast('error', err.message))
      .finally(() => setLoading(false));
  }, [user, apiFetch, notifyToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openQr = async (order: Order) => {
    try {
      const data = await apiFetch<{ qrDataUrl: string; pin: string; token: string }>(`/api/orders/${order.id}/qr`);
      setQrModal({ order, ...data });
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const handleStatusUpdate = async (orderId: number, status: OrderStatus) => {
    try {
      await apiFetch(`/api/orders/${orderId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      notifyToast('success', lang === 'ar' ? 'تم تحديث حالة الطلب' : `Status updated to ${status.replace('_', ' ')}`);
      loadOrders();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const handleVerifyQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    try {
      await apiFetch(`/api/orders/${verifyTarget.id}/verify-qr`, {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode }),
      });
      notifyToast(
        'success',
        lang === 'ar'
          ? 'تم تأكيد الاستلام بنجاح وإغلاق الطلب وتحديث أثر نماء!'
          : 'Delivery confirmed via QR! Order completed and NAMAA Impact updated.'
      );
      setVerifyTarget(null);
      setVerifyCode('');
      loadOrders();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const filtered = statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">{t.nav.orders}</h1>
          <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {lang === 'ar'
              ? 'تتبع كل عملية تسليم عبر ٩ حالات موثقة مع تأكيد الاستلام عبر رمز QR.'
              : 'Track every food rescue across 9 lifecycle statuses with QR & PIN handover verification.'}
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
        >
          <option value="all">{t.common.status}: {t.common.all}</option>
          {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((s) => (
            <option key={s} value={s}>
              {tLabel(STATUS_LABELS, s, lang)}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm">{t.common.loading}</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-10 text-center">
          <p className="text-sm text-[#6E7B71] dark:text-[#859489]">{t.common.noData}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((ord) => {
            const currentIdx = LIFECYCLE_STEPS.indexOf(ord.status);
            return (
              <div
                key={ord.id}
                className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-5"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E7B71] dark:text-[#859489]">
                      <span className="font-mono font-bold text-[#111812] dark:text-[#F1F5F2]">{ord.order_code}</span>
                      <span>·</span>
                      <span>{ord.meals_count} {t.common.meals} ({ord.weight_kg} {t.common.kg})</span>
                      <span>·</span>
                      <span className="font-semibold text-[#166534] dark:text-emerald-400">
                        {tLabel(STATUS_LABELS, ord.status, lang)}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-lg font-bold font-display">
                      {lang === 'ar' ? ord.food_name_ar : ord.food_name}
                    </h2>
                    <div className="mt-1 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                      {lang === 'ar' ? 'المانح:' : 'Donor:'} {lang === 'ar' ? ord.donor_name_ar : ord.donor_name} ·{' '}
                      {lang === 'ar' ? 'المستفيد:' : 'Beneficiary:'} {lang === 'ar' ? ord.beneficiary_name_ar : ord.beneficiary_name}
                      {ord.volunteer_name && (
                        <>
                          {' · '}
                          {lang === 'ar' ? 'سفير نماء:' : 'Ambassador:'} {lang === 'ar' ? ord.volunteer_name_ar : ord.volunteer_name}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openQr(ord)}
                      className="px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'رمز QR' : 'View QR Code'}</span>
                    </button>

                    {ord.status !== 'completed' && ord.status !== 'cancelled' && ord.status !== 'expired' && (
                      <>
                        {(user?.role === 'beneficiary' || user?.role === 'admin') && (
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyTarget(ord);
                              setVerifyCode(ord.verification_pin);
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{lang === 'ar' ? 'تأكيد الاستلام (QR)' : 'Confirm Delivery (QR)'}</span>
                          </button>
                        )}
                        {(user?.role === 'donor' || user?.role === 'volunteer' || user?.role === 'admin') &&
                          ord.status === 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(ord.id, 'picked_up')}
                              className="px-3 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                            >
                              {lang === 'ar' ? 'تأكيد الاستلام من المانح' : 'Mark Picked Up'}
                            </button>
                          )}
                        {(user?.role === 'volunteer' || user?.role === 'admin') && ord.status === 'picked_up' && (
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(ord.id, 'in_transit')}
                            className="px-3 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                          >
                            {lang === 'ar' ? 'بدء النقل' : 'In Transit'}
                          </button>
                        )}
                        {(user?.role === 'volunteer' || user?.role === 'admin') && ord.status === 'in_transit' && (
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(ord.id, 'delivered')}
                            className="px-3 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                          >
                            {lang === 'ar' ? 'تم التسليم للموقع' : 'Mark Delivered'}
                          </button>
                        )}
                        {(user?.role === 'donor' || user?.role === 'admin') && (
                          <button
                            type="button"
                            onClick={() =>
                              confirmAction({
                                title: lang === 'ar' ? 'إلغاء الطلب' : 'Cancel Order',
                                message: lang === 'ar' ? 'هل أنت متأكد من إلغاء هذا الطلب؟' : 'Are you sure you want to cancel this order?',
                                onConfirm: () => handleStatusUpdate(ord.id, 'cancelled'),
                              })
                            }
                            className="px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs text-red-700 dark:text-red-300 cursor-pointer"
                          >
                            {t.common.cancel}
                          </button>
                        )}
                      </>
                    )}

                    {ord.status === 'completed' && (
                      <button
                        type="button"
                        onClick={() => navigate('trust-score')}
                        className="px-3.5 py-2 rounded-lg bg-[#EFF2EC] dark:bg-[#19251D] text-xs font-semibold text-[#166534] dark:text-emerald-400 cursor-pointer"
                      >
                        {lang === 'ar' ? 'تقييم في رصيد نماء' : 'Rate in Trust Score'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => navigate('chat')}
                      className="px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{t.nav.chat}</span>
                    </button>
                  </div>
                </div>

                {/* Progress Bar across 7 active stages */}
                {ord.status !== 'cancelled' && ord.status !== 'expired' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-2">
                    {LIFECYCLE_STEPS.map((st, idx) => {
                      const done = currentIdx >= idx;
                      return (
                        <div
                          key={st}
                          className={`p-2 rounded-lg border text-[11px] font-medium text-center ${
                            done
                              ? 'border-[#166534] bg-[#166534]/10 text-[#166534] dark:text-emerald-400 dark:border-emerald-500'
                              : 'border-[#E3E7DF] dark:border-[#223026] text-[#6E7B71] dark:text-[#859489]'
                          }`}
                        >
                          {tLabel(STATUS_LABELS, st, lang)}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Timeline Events */}
                {ord.timeline && ord.timeline.length > 0 && (
                  <div className="pt-4 border-t border-[#E3E7DF] dark:border-[#223026] space-y-2">
                    <div className="text-xs font-semibold text-[#6E7B71] dark:text-[#859489]">
                      {lang === 'ar' ? 'سجل التحديثات الزمني' : 'Timeline Audit'}
                    </div>
                    {ord.timeline.map((ev) => (
                      <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span>
                          <span className="font-semibold">{ev.actor_name}</span>: {ev.note}
                        </span>
                        <span className="font-mono text-[#6E7B71] dark:text-[#859489]">
                          {new Date(ev.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* QR Code Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 text-center space-y-4">
            <h3 className="text-lg font-bold font-display">{qrModal.order.order_code}</h3>
            <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
              {lang === 'ar'
                ? 'امسح رمز QR أو أدخل رمز التحقق الرقمي لتأكيد التسليم الرسمي.'
                : 'Scan QR code or enter verification PIN at handover to complete the order.'}
            </p>
            <img
              src={qrModal.qrDataUrl}
              alt={`QR Code for ${qrModal.order.order_code}`}
              className="mx-auto w-48 h-48 rounded-lg border border-[#E3E7DF] p-2 bg-white"
            />
            <div className="text-xs space-y-1">
              <div>
                Token: <span className="font-mono font-bold">{qrModal.token}</span>
              </div>
              <div>
                PIN: <span className="font-mono font-bold text-base text-[#166534] dark:text-emerald-400">{qrModal.pin}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setQrModal(null)}
              className="w-full py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      )}

      {/* Verify QR/PIN Modal */}
      {verifyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <form
            onSubmit={handleVerifyQr}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-4"
          >
            <h3 className="text-lg font-bold font-display">
              {lang === 'ar' ? 'تأكيد استلام الوجبات عبر QR' : 'Confirm Delivery via QR / PIN'}
            </h3>
            <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
              {verifyTarget.order_code} · {verifyTarget.meals_count} {t.common.meals}
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'ar' ? 'أدخل رمز QR أو الرمز السداسي (PIN)' : 'Enter QR Token or 6-Digit PIN'}
              </label>
              <input
                type="text"
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder={verifyTarget.verification_pin}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="px-4 py-2 text-sm cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'تأكيد وإكمال الطلب' : 'Verify & Complete Order'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function InternalChatPage() {
  const { lang, user, t, apiFetch, notifyToast } = useApp();
  const [threads, setThreads] = useState<any[]>([]);
  const [activeOrderId, setActiveOrderId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [imageAttachment, setImageAttachment] = useState('');
  const [reportModal, setReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Privacy or safety concern');

  const loadThreads = useCallback(() => {
    if (!user) return;
    apiFetch<{ threads: any[] }>('/api/chats')
      .then((res) => {
        setThreads(res.threads);
        if (!activeOrderId && res.threads.length > 0) {
          setActiveOrderId(res.threads[0].order_id);
        }
      })
      .catch(() => {});
  }, [user, activeOrderId, apiFetch]);

  const loadMessages = useCallback(() => {
    if (!activeOrderId) return;
    apiFetch<{ messages: ChatMessage[] }>(`/api/chats/${activeOrderId}/messages`)
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  }, [activeOrderId, apiFetch]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    loadMessages();
    const timer = setInterval(loadMessages, 5000);
    return () => clearInterval(timer);
  }, [loadMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrderId || (!text.trim() && !imageAttachment)) return;
    try {
      await apiFetch(`/api/chats/${activeOrderId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: text.trim(), image_url: imageAttachment }),
      });
      setText('');
      setImageAttachment('');
      loadMessages();
      loadThreads();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageAttachment(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrderId) return;
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          target_type: 'chat',
          target_id: activeOrderId,
          reason: reportReason,
          details: 'Reported from in-platform order chat.',
        }),
      });
      notifyToast('success', lang === 'ar' ? 'تم إرسال البلاغ للإدارة' : 'Report submitted to NAMAA administration');
      setReportModal(false);
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const activeThread = threads.find((th) => th.order_id === activeOrderId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold font-display">{t.nav.chat}</h1>
          <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA] flex items-center gap-1.5 mt-1">
            <Shield className="w-3.5 h-3.5 text-[#166534] dark:text-emerald-400" />
            <span>
              {lang === 'ar'
                ? 'محادثات داخلية مرتبطة بكل طلب لحماية الخصوصية دون مشاركة أرقام الهواتف.'
                : 'Order-linked internal messaging keeps phone numbers private and logs all coordination.'}
            </span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] overflow-hidden min-h-[420px] lg:min-h-[540px]">
        {/* Threads list */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-[#E3E7DF] dark:border-[#223026] divide-y divide-[#E3E7DF] dark:divide-[#223026]">
          {threads.length === 0 ? (
            <div className="p-6 text-sm text-[#6E7B71]">
              {lang === 'ar' ? 'لا توجد محادثات مرتبطة بطلبات بعد.' : 'No order conversations available yet.'}
            </div>
          ) : (
            threads.map((th) => (
              <button
                key={th.order_id}
                type="button"
                onClick={() => setActiveOrderId(th.order_id)}
                className={`w-full text-start p-4 transition-colors cursor-pointer ${
                  activeOrderId === th.order_id
                    ? 'bg-[#EFF2EC] dark:bg-[#19251D]'
                    : 'hover:bg-[#F7F8F5] dark:hover:bg-[#0B110D]'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-[#166534] dark:text-emerald-400">{th.order_code}</span>
                  {th.unread_count > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white font-mono text-[10px]">
                      {th.unread_count}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-sm font-semibold truncate">
                  {lang === 'ar' ? th.food_name_ar : th.food_name}
                </div>
                <div className="mt-0.5 text-xs text-[#6E7B71] dark:text-[#859489] truncate">
                  {th.last_message || (lang === 'ar' ? 'ابدأ التنسيق حول الاستلام...' : 'Coordinate pickup & delivery...')}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Active Conversation */}
        <div className="lg:col-span-8 flex flex-col">
          {!activeThread ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[#6E7B71]">
              {lang === 'ar' ? 'اختر محادثة لعرض الرسائل' : 'Select an order conversation to view messages'}
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-[#E3E7DF] dark:border-[#223026] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold break-words">
                    {activeThread.order_code} · {lang === 'ar' ? activeThread.food_name_ar : activeThread.food_name}
                  </div>
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489] break-words">
                    {lang === 'ar' ? activeThread.donor_name_ar : activeThread.donor_name} ↔{' '}
                    {lang === 'ar' ? activeThread.beneficiary_name_ar : activeThread.beneficiary_name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReportModal(true)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer shrink-0"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إبلاغ' : 'Report'}</span>
                </button>
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[320px] sm:max-h-[380px]">
                {messages.map((m) => {
                  const mine = m.sender_id === user?.id;
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div className="text-[11px] text-[#6E7B71] dark:text-[#859489] mb-1">
                        {lang === 'ar' ? m.sender_name_ar : m.sender_name} ({m.sender_role})
                      </div>
                      <div
                        className={`max-w-[78%] rounded-xl px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-[#166534] text-white'
                            : 'bg-[#EFF2EC] dark:bg-[#19251D] text-[#111812] dark:text-[#F1F5F2]'
                        }`}
                      >
                        {m.image_url && (
                          <img
                            src={m.image_url}
                            alt="Chat attachment"
                            className="max-w-full max-h-48 rounded-lg mb-2 object-cover"
                          />
                        )}
                        {m.message && <p>{m.message}</p>}
                        <div className={`mt-1 text-[10px] font-mono ${mine ? 'text-emerald-100' : 'text-[#6E7B71]'}`}>
                          {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {mine && (m.is_read ? ' · ✓✓' : ' · ✓')}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSend} className="p-3 border-t border-[#E3E7DF] dark:border-[#223026] space-y-2">
                {imageAttachment && (
                  <div className="flex items-center gap-2 text-xs text-[#166534] dark:text-emerald-400">
                    <span>{lang === 'ar' ? 'تم إرفاق صورة جاهزة للإرسال' : 'Image attached and ready to send'}</span>
                    <button type="button" onClick={() => setImageAttachment('')} className="underline cursor-pointer">
                      {t.common.cancel}
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <label className="p-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer">
                    <ImageIcon className="w-4 h-4" />
                    <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                  </label>
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={lang === 'ar' ? 'اكتب رسالتك هنا...' : 'Write a message for this order...'}
                    className="flex-1 min-w-0 min-h-[40px] px-3 sm:px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'إرسال' : 'Send'}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {reportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <form
            onSubmit={handleReport}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-4"
          >
            <h3 className="text-lg font-bold font-display">
              {lang === 'ar' ? 'إبلاغ إدارة نَماء' : 'Report Conversation to Administration'}
            </h3>
            <input
              type="text"
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportModal(false)} className="px-4 py-2 text-sm cursor-pointer">
                {t.common.cancel}
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-red-700 text-white text-sm font-semibold cursor-pointer">
                {t.common.submit}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
