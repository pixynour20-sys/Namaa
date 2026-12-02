import React, { useEffect, useState } from 'react';
import { ShieldCheck, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export function VerificationPage() {
  const { lang, user, apiFetch, refreshUser, notifyToast, navigate } = useApp();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [form, setForm] = useState({
    document_type:
      user?.role === 'donor'
        ? 'Commercial Registration & SFDA Food Permit'
        : user?.role === 'beneficiary'
        ? 'NCSC Charity License'
        : 'National ID & Food Transport Readiness',
    license_number: user?.license_number || '',
    authority_name:
      user?.role === 'donor'
        ? 'Saudi Food & Drug Authority (SFDA)'
        : user?.role === 'beneficiary'
        ? 'National Center for Non-Profit Sector (NCSC)'
        : 'NAMAA Ambassador Compliance',
    capacity_meals: user?.capacity_meals || 80,
    storage_types: user?.storage_types || 'hot,chilled',
    vehicle_type: user?.vehicle_type || 'Insulated Vehicle',
    coverage_area: user?.coverage_area || user?.city || 'Riyadh',
    notes: '',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      apiFetch<{ submissions: any[] }>('/api/verifications/my')
        .then((d) => setSubmissions(d.submissions))
        .catch(() => {});
    }
  }, [user, apiFetch]);

  if (!user) {
    return (
      <div className="max-w-[720px] mx-auto px-4 py-12 text-center">
        <p className="text-sm">{lang === 'ar' ? 'يرجى تسجيل الدخول أولاً.' : 'Please sign in first.'}</p>
        <button
          type="button"
          onClick={() => navigate('login')}
          className="mt-4 px-4 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
        >
          {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch('/api/verifications', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      await refreshUser();
      const updatedSubs = await apiFetch<{ submissions: any[] }>('/api/verifications/my');
      setSubmissions(updatedSubs.submissions);
      notifyToast(
        'success',
        lang === 'ar'
          ? 'تم إرسال مستندات التوثيق للمراجعة الإدارية.'
          : 'Verification details submitted for administrator review.'
      );
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">
            {lang === 'ar' ? 'توثيق الجهة والاعتماد' : 'Organization & Account Verification'}
          </h1>
          <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {lang === 'ar'
              ? 'يلزم توثيق الحساب من قِبل الإدارة قبل نشر الفائض أو طلب الوجبات أو استلام مهام التوصيل.'
              : 'Account verification by an administrator is required before publishing food, requesting meals, or accepting delivery missions.'}
          </p>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm font-semibold">
          {user.verification_status === 'verified' ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
              <span className="text-[#166534] dark:text-emerald-400">
                {lang === 'ar' ? 'حساب موثق' : 'Verified Account'}
              </span>
            </>
          ) : user.verification_status === 'pending' ? (
            <>
              <Clock className="w-4 h-4 text-amber-600" />
              <span className="text-amber-700 dark:text-amber-400">
                {lang === 'ar' ? 'قيد مراجعة الإدارة' : 'Pending Admin Review'}
              </span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>{lang === 'ar' ? 'بانتظار تقديم الوثائق' : 'Action Required'}</span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
          <h2 className="text-lg font-semibold mb-4">
            {lang === 'ar' ? 'تقديم بيانات التوثيق الرسمية' : 'Submit Verification Credentials'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'نوع المستند / الترخيص' : 'Document / Permit Type'}
              </label>
              <input
                type="text"
                required
                value={form.document_type}
                onChange={(e) => setForm({ ...form, document_type: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'رقم السجل أو الترخيص' : 'License / Registration Number'}
                </label>
                <input
                  type="text"
                  required
                  value={form.license_number}
                  onChange={(e) => setForm({ ...form, license_number: e.target.value })}
                  placeholder="CR-1010XXXXXX / NCSC-XXXXX"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'الجهة المصدرة' : 'Issuing Authority'}
                </label>
                <input
                  type="text"
                  required
                  value={form.authority_name}
                  onChange={(e) => setForm({ ...form, authority_name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                />
              </div>
            </div>

            {user.role === 'beneficiary' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    {lang === 'ar' ? 'الطاقة الاستيعابية اليومية (وجبة)' : 'Daily Meal Capacity'}
                  </label>
                  <input
                    type="number"
                    min={10}
                    value={form.capacity_meals}
                    onChange={(e) => setForm({ ...form, capacity_meals: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    {lang === 'ar' ? 'أنواع التخزين المتاحة' : 'Available Food Storage'}
                  </label>
                  <input
                    type="text"
                    value={form.storage_types}
                    onChange={(e) => setForm({ ...form, storage_types: e.target.value })}
                    placeholder="hot,chilled,frozen,ambient"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
              </div>
            )}

            {user.role === 'volunteer' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    {lang === 'ar' ? 'وسيلة النقل' : 'Transportation Method'}
                  </label>
                  <select
                    value={form.vehicle_type}
                    onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  >
                    <option value="Refrigerated Van">Refrigerated Van</option>
                    <option value="Insulated SUV">Insulated SUV</option>
                    <option value="Sedan with Thermal Boxes">Sedan with Thermal Boxes</option>
                    <option value="Motorcycle Courier Box">Motorcycle Courier Box</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    {lang === 'ar' ? 'نطاق التغطية الجغرافية' : 'Coverage Area (Districts)'}
                  </label>
                  <input
                    type="text"
                    value={form.coverage_area}
                    onChange={(e) => setForm({ ...form, coverage_area: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'ملاحظات إضافية للمراجع' : 'Additional Notes for Reviewer'}
              </label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{loading ? '...' : lang === 'ar' ? 'إرسال طلب التوثيق' : 'Submit for Verification'}</span>
            </button>
          </form>
        </div>

        {/* Submission History */}
        <div className="lg:col-span-5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
          <h2 className="text-lg font-semibold mb-4">
            {lang === 'ar' ? 'سجل طلبات التوثيق' : 'Verification History'}
          </h2>
          {submissions.length === 0 ? (
            <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
              {lang === 'ar' ? 'لم يتم إرسال طلبات توثيق بعد.' : 'No verification submissions recorded yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="p-4 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold">{sub.license_number}</span>
                    <span className="font-semibold text-[#166534] dark:text-emerald-400">{sub.status}</span>
                  </div>
                  <div className="mt-1 text-sm font-medium">{sub.document_type}</div>
                  <div className="mt-0.5 text-xs text-[#6E7B71] dark:text-[#859489]">{sub.authority_name}</div>
                  {sub.review_notes && (
                    <div className="mt-2 text-xs text-[#4B574E] dark:text-[#B7C4BA]">{sub.review_notes}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
