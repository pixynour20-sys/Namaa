import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, Users, Utensils, Flag, Scale, ClipboardList, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { AnimatedNumber } from '../components/AnimatedNumber.tsx';
import { ROLE_LABELS, tLabel } from '../i18n/translations.ts';

export function AdminDashboardPage() {
  const { lang, user, t, navigate, apiFetch, notifyToast, confirmAction } = useApp();
  const [tab, setTab] = useState<'verifications' | 'users' | 'donations' | 'reports' | 'appeals'>('verifications');
  const [data, setData] = useState<any>({
    users: [],
    verifications: [],
    donations: [],
    reports: [],
    appeals: [],
    auditLogs: [],
  });
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(() => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    apiFetch('/api/admin/overview')
      .then(setData)
      .catch((err) => notifyToast('error', err.message))
      .finally(() => setLoading(false));
  }, [user, apiFetch, notifyToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const setAccountStatus = (userId: number, status: 'verified' | 'rejected' | 'suspended', label: string) => {
    confirmAction({
      title: lang === 'ar' ? 'تأكيد الإجراء الإداري' : 'Confirm Administrative Action',
      message: `${lang === 'ar' ? 'تحديث حالة الحساب إلى' : 'Set account status to'} "${status}" ${lang === 'ar' ? 'لـ' : 'for'} ${label}?`,
      onConfirm: async () => {
        try {
          await apiFetch(`/api/admin/users/${userId}/status`, {
            method: 'POST',
            body: JSON.stringify({ verification_status: status }),
          });
          notifyToast('success', lang === 'ar' ? 'تم تنفيذ الإجراء وتسجيله في سجل التدقيق' : 'Action recorded in Audit Log');
          loadOverview();
        } catch (err: any) {
          notifyToast('error', err.message);
        }
      },
    });
  };

  const moderateDonation = async (id: number, status: 'active' | 'flagged') => {
    try {
      await apiFetch(`/api/admin/donations/${id}/moderate`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      notifyToast('success', lang === 'ar' ? 'تم تحديث حالة الإعلان' : 'Donation listing updated');
      loadOverview();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const reviewAppeal = async (id: number, decision: 'accepted' | 'dismissed') => {
    try {
      await apiFetch(`/api/admin/appeals/${id}`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      notifyToast('success', lang === 'ar' ? 'تم حسم الاعتراض' : `Appeal ${decision}`);
      loadOverview();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const resolveReport = async (id: number, status: 'resolved' | 'dismissed') => {
    try {
      await apiFetch(`/api/admin/reports/${id}`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      notifyToast('success', lang === 'ar' ? 'تم تحديث البلاغ' : `Report marked ${status}`);
      loadOverview();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  const pendingVerifications = data.users.filter((u: any) => u.verification_status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">{t.nav.admin}</h1>
          <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {lang === 'ar'
              ? 'إدارة توثيق الجهات، مراجعة الفائض، البلاغات، الاعتراضات، وسجل التدقيق الإداري.'
              : 'Verify partner credentials, moderate surplus listings, resolve reports, and audit operations.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('audit-log')}
          className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <ClipboardList className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
          <span>{t.nav.auditLog}</span>
        </button>
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'طلبات توثيق معلقة' : 'Pending Verifications'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-600">
            <AnimatedNumber value={pendingVerifications.length} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'إجمالي الحسابات' : 'Registered Accounts'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={data.users.length} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'البلاغات المفتوحة' : 'Open Reports'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={data.reports.filter((r: any) => r.status === 'open').length} />
          </div>
        </div>
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5">
          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'اعتراضات التقييم' : 'Pending Appeals'}</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            <AnimatedNumber value={data.appeals.filter((a: any) => a.appeal_status === 'pending').length} />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#EFF2EC] dark:bg-[#19251D] w-fit">
        {(
          [
            { id: 'verifications', label: lang === 'ar' ? 'التوثيق' : 'Verifications', icon: ShieldCheck },
            { id: 'users', label: lang === 'ar' ? 'الحسابات' : 'Accounts', icon: Users },
            { id: 'donations', label: lang === 'ar' ? 'الإعلانات' : 'Listings', icon: Utensils },
            { id: 'reports', label: lang === 'ar' ? 'البلاغات' : 'Reports', icon: Flag },
            { id: 'appeals', label: lang === 'ar' ? 'الاعتراضات' : 'Appeals', icon: Scale },
          ] as const
        ).map((tb) => {
          const Icon = tb.icon;
          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === tb.id
                  ? 'bg-white dark:bg-[#121B15] text-[#111812] dark:text-white shadow-xs'
                  : 'text-[#4B574E] dark:text-[#B7C4BA]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tb.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 overflow-x-auto">
        {loading ? (
          <p className="text-sm">{t.common.loading}</p>
        ) : tab === 'verifications' ? (
          <div className="space-y-4">
            {data.verifications.length === 0 ? (
              <p className="text-sm text-[#6E7B71]">{t.common.noData}</p>
            ) : (
              data.verifications.map((v: any) => (
                <div
                  key={v.id}
                  className="p-4 rounded-lg border border-[#E3E7DF] dark:border-[#223026] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                      {tLabel(ROLE_LABELS, v.role, lang)} · {v.city} · <span className="font-mono">{v.license_number}</span>
                    </div>
                    <div className="text-base font-semibold mt-0.5">
                      {lang === 'ar' ? v.organization_name_ar : v.organization_name}
                    </div>
                    <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-1">
                      {v.document_type} — {v.authority_name}
                    </div>
                    {v.notes && <p className="text-xs text-[#6E7B71] mt-1">{v.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {v.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setAccountStatus(v.user_id, 'verified', v.organization_name)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                        >
                          {t.common.approve}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAccountStatus(v.user_id, 'rejected', v.organization_name)}
                          className="px-3.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs text-red-700 dark:text-red-300 cursor-pointer"
                        >
                          {t.common.reject}
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-semibold">{v.status}</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : tab === 'users' ? (
          <table className="w-full min-w-[560px] text-sm text-start">
            <thead>
              <tr className="border-b border-[#E3E7DF] dark:border-[#223026] text-xs text-[#6E7B71]">
                <th className="py-2 text-start font-medium">{lang === 'ar' ? 'الجهة / الاسم' : 'Organization'}</th>
                <th className="py-2 text-start font-medium">{lang === 'ar' ? 'الدور' : 'Role'}</th>
                <th className="py-2 text-start font-medium">{t.common.city}</th>
                <th className="py-2 text-start font-medium">{t.common.status}</th>
                <th className="py-2 text-end font-medium">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
              {data.users.map((u: any) => (
                <tr key={u.id}>
                  <td className="py-2.5 font-medium">{lang === 'ar' ? u.organization_name_ar : u.organization_name}</td>
                  <td className="py-2.5 text-xs">{tLabel(ROLE_LABELS, u.role, lang)}</td>
                  <td className="py-2.5 text-xs">{u.city}</td>
                  <td className="py-2.5 text-xs font-semibold">{u.verification_status}</td>
                  <td className="py-2.5 text-end space-x-2">
                    {u.role !== 'admin' && (
                      <>
                        {u.verification_status !== 'verified' && (
                          <button
                            type="button"
                            onClick={() => setAccountStatus(u.id, 'verified', u.organization_name)}
                            className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            {t.common.approve}
                          </button>
                        )}
                        {u.verification_status !== 'suspended' && (
                          <button
                            type="button"
                            onClick={() => setAccountStatus(u.id, 'suspended', u.organization_name)}
                            className="text-xs font-semibold text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                          >
                            {lang === 'ar' ? 'إيقاف' : 'Suspend'}
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === 'donations' ? (
          <table className="w-full min-w-[560px] text-sm text-start">
            <thead>
              <tr className="border-b border-[#E3E7DF] dark:border-[#223026] text-xs text-[#6E7B71]">
                <th className="py-2 text-start font-medium">{lang === 'ar' ? 'الوجبة' : 'Listing'}</th>
                <th className="py-2 text-start font-medium">{lang === 'ar' ? 'المانح' : 'Donor'}</th>
                <th className="py-2 text-start font-medium">{lang === 'ar' ? 'المتوفر' : 'Available'}</th>
                <th className="py-2 text-start font-medium">{t.common.status}</th>
                <th className="py-2 text-end font-medium">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
              {data.donations.map((d: any) => (
                <tr key={d.id}>
                  <td className="py-2.5 font-medium">{lang === 'ar' ? d.food_name_ar : d.food_name}</td>
                  <td className="py-2.5 text-xs">{d.donor_name}</td>
                  <td className="py-2.5 font-mono">{d.available_meals} / {d.quantity_meals}</td>
                  <td className="py-2.5 text-xs">{d.status}</td>
                  <td className="py-2.5 text-end">
                    <button
                      type="button"
                      onClick={() => moderateDonation(d.id, d.status === 'flagged' ? 'active' : 'flagged')}
                      className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      {d.status === 'flagged' ? (lang === 'ar' ? 'إعادة التفعيل' : 'Restore') : (lang === 'ar' ? 'تعليق الإعلان' : 'Flag / Hide')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === 'reports' ? (
          <div className="space-y-3">
            {data.reports.length === 0 ? (
              <p className="text-sm text-[#6E7B71]">{t.common.noData}</p>
            ) : (
              data.reports.map((rep: any) => (
                <div key={rep.id} className="p-4 rounded-lg border border-[#E3E7DF] dark:border-[#223026] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-[#6E7B71]">{rep.target_type} #{rep.target_id} · {rep.reporter_name}</div>
                    <div className="text-sm font-semibold mt-0.5 break-words">{rep.reason}</div>
                    <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-1 break-words">{rep.details}</div>
                  </div>
                  {rep.status === 'open' ? (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => resolveReport(rep.id, 'resolved')}
                        className="px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                      >
                        {lang === 'ar' ? 'معالجة' : 'Resolve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveReport(rep.id, 'dismissed')}
                        className="px-3 py-1.5 rounded-lg border border-[#E3E7DF] text-xs cursor-pointer"
                      >
                        {lang === 'ar' ? 'رفض' : 'Dismiss'}
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold">{rep.status}</span>
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {data.appeals.length === 0 ? (
              <p className="text-sm text-[#6E7B71]">{t.common.noData}</p>
            ) : (
              data.appeals.map((ap: any) => (
                <div key={ap.id} className="p-4 rounded-lg border border-[#E3E7DF] dark:border-[#223026] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-[#6E7B71]">
                      {ap.order_code} · {ap.ratee_name} ({ap.total_score}/100)
                    </div>
                    <div className="text-sm font-semibold mt-0.5 break-words">{ap.appeal_reason}</div>
                  </div>
                  {ap.appeal_status === 'pending' ? (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => reviewAppeal(ap.id, 'accepted')}
                        className="px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                      >
                        {lang === 'ar' ? 'قبول الاعتراض' : 'Accept Appeal'}
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewAppeal(ap.id, 'dismissed')}
                        className="px-3 py-1.5 rounded-lg border border-[#E3E7DF] text-xs cursor-pointer"
                      >
                        {lang === 'ar' ? 'رفض الاعتراض' : 'Dismiss'}
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold">{ap.appeal_status}</span>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminAuditLogPage() {
  const { lang, user, t, apiFetch, navigate } = useApp();
  const [logs, setLogs] = useState<any[]>([]);
  const [q, setQ] = useState('');

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    apiFetch<{ auditLogs: any[] }>('/api/admin/overview')
      .then((res) => setLogs(res.auditLogs))
      .catch(() => {});
  }, [user, apiFetch]);

  const filtered = q
    ? logs.filter(
        (l) =>
          l.action.toLowerCase().includes(q.toLowerCase()) ||
          l.details.toLowerCase().includes(q.toLowerCase()) ||
          l.admin_name.toLowerCase().includes(q.toLowerCase())
      )
    : logs;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">{t.nav.auditLog}</h1>
          <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {lang === 'ar'
              ? 'سجل غير قابل للتعديل لكافة القرارات الإدارية والتوثيق والتعليق.'
              : 'Chronological audit trail of verification approvals, suspensions, moderations, and appeals.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('admin')}
          className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm font-medium cursor-pointer"
        >
          ← {t.nav.admin}
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#6E7B71] absolute top-3 start-3" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={lang === 'ar' ? 'تصفية سجل التدقيق...' : 'Filter audit events...'}
          className="w-full ps-9 pe-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
        />
      </div>

      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 sm:p-6 overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm text-start">
          <thead>
            <tr className="border-b border-[#E3E7DF] dark:border-[#223026] text-xs text-[#6E7B71]">
              <th className="py-2 text-start font-medium">{lang === 'ar' ? 'الوقت' : 'Timestamp'}</th>
              <th className="py-2 text-start font-medium">{lang === 'ar' ? 'المشرف' : 'Administrator'}</th>
              <th className="py-2 text-start font-medium">{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
              <th className="py-2 text-start font-medium">{lang === 'ar' ? 'التفاصيل' : 'Details'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
            {filtered.map((l) => (
              <tr key={l.id}>
                <td className="py-2.5 font-mono text-xs whitespace-nowrap text-[#6E7B71]">
                  {new Date(l.created_at).toLocaleString()}
                </td>
                <td className="py-2.5 text-xs font-medium whitespace-nowrap">{l.admin_name}</td>
                <td className="py-2.5 font-mono text-xs text-[#166534] dark:text-emerald-400">{l.action}</td>
                <td className="py-2.5 text-xs text-[#4B574E] dark:text-[#B7C4BA]">{l.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
