import React, { useEffect, useState } from 'react';
import { UtensilsCrossed, HeartHandshake, Truck, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { User, UserRole } from '../shared/types.ts';
import { CITY_LABELS, ROLE_LABELS, tLabel } from '../i18n/translations.ts';

interface DemoAccount {
  id: number;
  email: string;
  name: string;
  name_ar: string;
  role: UserRole;
  organization_name: string;
  organization_name_ar: string;
  city: string;
  verification_status: string;
}

export function LoginPage() {
  const { lang, t, navigate, apiFetch, loginWithToken, notifyToast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    apiFetch<{ accounts: DemoAccount[] }>('/api/auth/demo-accounts')
      .then((d) => setDemoAccounts(d.accounts))
      .catch(() => {});
  }, [apiFetch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      notifyToast('success', lang === 'ar' ? 'تم تسجيل الدخول بنجاح' : 'Signed in successfully');
      loginWithToken(res.token, res.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async (demoEmail: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ email: demoEmail }),
      });
      notifyToast('success', lang === 'ar' ? `مرحباً بك في حساب العرض: ${res.user.name_ar}` : `Signed into sample account: ${res.user.organization_name}`);
      loginWithToken(res.token, res.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Standard Sign In Form */}
        <div className="lg:col-span-5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8">
          <h1 className="text-2xl font-bold font-display">{t.nav.login}</h1>
          <p className="mt-1.5 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {lang === 'ar'
              ? 'ادخل إلى حسابك لإدارة الفائض الغذائي أو الطلبات أو مهام التوصيل.'
              : 'Sign in to manage food surplus, charity requests, or delivery missions.'}
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'البريد الإلكتروني' : 'Email Address'}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@organization.sa"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm focus:outline-none focus:ring-2 focus:ring-[#166534]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'كلمة المرور' : 'Password'}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm focus:outline-none focus:ring-2 focus:ring-[#166534]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading ? t.common.loading : t.nav.login}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E3E7DF] dark:border-[#223026] text-sm text-[#4B574E] dark:text-[#B7C4BA] flex items-center justify-between">
            <span>{lang === 'ar' ? 'ليس لديك حساب؟' : 'New to NAMAA?'}</span>
            <button
              type="button"
              onClick={() => navigate('role-select')}
              className="font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {lang === 'ar' ? 'إنشاء حساب جديد' : 'Create an account'}
            </button>
          </div>
        </div>

        {/* Sample Demonstration Accounts Panel */}
        <div className="lg:col-span-7 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8">
          <h2 className="text-lg font-bold font-display">
            {lang === 'ar' ? 'حسابات العرض التجريبي (للاختبار الفوري)' : 'Sample Demonstration Accounts'}
          </h2>
          <p className="mt-1 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
            {lang === 'ar'
              ? 'اختر أي دور لاستعراض سير العمل الكامل في نَماء فوراً. (بيانات تجريبية)'
              : 'Select any sample role below to explore the full NAMAA workflow immediately (Sample data; password: Namaa2026!).'}
          </p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {demoAccounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                disabled={loading}
                onClick={() => handleDemoSignIn(acc.email)}
                className="text-start p-4 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:border-[#166534] dark:hover:border-emerald-500 bg-[#F7F8F5] dark:bg-[#0B110D] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#6E7B71] dark:text-[#859489]">
                  <span className="font-semibold text-[#166534] dark:text-emerald-400">
                    {tLabel(ROLE_LABELS, acc.role, lang)}
                  </span>
                  <span>{acc.verification_status === 'verified' ? t.common.verified : t.common.pending}</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-[#111812] dark:text-[#F1F5F2] truncate">
                  {lang === 'ar' ? acc.organization_name_ar : acc.organization_name}
                </div>
                <div className="mt-0.5 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                  {lang === 'ar' ? acc.name_ar : acc.name} · {tLabel(CITY_LABELS, acc.city, lang)}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function RoleSelectionPage() {
  const { lang, navigate, setSelectedRoleForRegister } = useApp();

  const roles: {
    id: UserRole;
    title: string;
    desc: string;
    icon: React.ReactNode;
    examples: string;
  }[] = [
    {
      id: 'donor',
      title: lang === 'ar' ? 'جهة مانحة للطعام' : 'Food Donor',
      desc:
        lang === 'ar'
          ? 'انشر فائض الطعام الصالح للأكل وتابع طلبات الاستلام وأثر منشأتك.'
          : 'Publish eligible surplus food, approve charity allocations, and track rescued meals.',
      examples: lang === 'ar' ? 'مطاعم، فنادق، مخابز، مقاهي، شركات إعاشة' : 'Restaurants, hotels, bakeries, cafes, catering companies',
      icon: <UtensilsCrossed className="w-6 h-6 text-[#166534] dark:text-emerald-400" />,
    },
    {
      id: 'beneficiary',
      title: lang === 'ar' ? 'جمعية أو جهة مستفيدة' : 'Beneficiary Organization',
      desc:
        lang === 'ar'
          ? 'انشر احتياج اليوم وتصفح التبرعات المطابقة واستلم الوجبات برمز QR.'
          : 'Publish Today’s Needs, receive Smart Matching alerts, and confirm deliveries via QR.',
      examples: lang === 'ar' ? 'جمعيات خيرية، بنوك طعام، دور رعاية الأيتام والمسنين' : 'Charities, food banks, orphan & elderly care, community kitchens',
      icon: <HeartHandshake className="w-6 h-6 text-[#166534] dark:text-emerald-400" />,
    },
    {
      id: 'volunteer',
      title: lang === 'ar' ? 'سفير نماء (متطوع توصيل)' : 'NAMAA Ambassador (Volunteer)',
      desc:
        lang === 'ar'
          ? 'انقل التبرعات الغذائية بين المانحين والجمعيات داخل نطاق تغطيتك واكسب نقاطاً.'
          : 'Accept local transport missions matched to your vehicle and earn community points.',
      examples: lang === 'ar' ? 'سيارة مبردة، مركبة مجهزة بحافظات حرارية' : 'Refrigerated van, insulated SUV, local courier',
      icon: <Truck className="w-6 h-6 text-[#166534] dark:text-emerald-400" />,
    },
  ];

  const handleChoose = (role: UserRole) => {
    setSelectedRoleForRegister(role);
    navigate('register');
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-12">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold font-display">
          {lang === 'ar' ? 'اختر دورك في منظومة نَماء' : 'Choose Your Role in NAMAA'}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4B574E] dark:text-[#B7C4BA]">
          {lang === 'ar'
            ? 'يخضع كل حساب لعملية توثيق مناسبة لضمان سلامة الغذاء وموثوقية التوزيع.'
            : 'Every partner role completes tailored verification to safeguard food quality and distribution trust.'}
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
        {roles.map((r) => (
          <div
            key={r.id}
            className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 flex flex-col"
          >
            <div className="w-11 h-11 rounded-lg bg-[#EFF2EC] dark:bg-[#19251D] flex items-center justify-center">
              {r.icon}
            </div>
            <h2 className="mt-4 text-lg font-bold font-display">{r.title}</h2>
            <p className="mt-2 text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed flex-1">
              {r.desc}
            </p>
            <p className="mt-4 text-xs text-[#6E7B71] dark:text-[#859489]">{r.examples}</p>
            <button
              type="button"
              onClick={() => handleChoose(r.id)}
              className="mt-5 w-full py-2.5 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {lang === 'ar' ? 'متابعة التسجيل' : 'Continue as ' + r.title}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RegisterPage() {
  const {
    lang,
    t,
    navigate,
    apiFetch,
    loginWithToken,
    selectedRoleForRegister,
    setSelectedRoleForRegister,
    notifyToast,
  } = useApp();

  const [form, setForm] = useState({
    name: '',
    name_ar: '',
    organization_name: '',
    organization_name_ar: '',
    email: '',
    phone: '+966 5',
    city: 'Riyadh',
    district: '',
    password: '',
    agreeTerms: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.agreeTerms) {
      setError(lang === 'ar' ? 'يرجى الموافقة على الشروط وسياسة الخصوصية.' : 'Please accept the Terms and Privacy Policy.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          role: selectedRoleForRegister,
        }),
      });
      notifyToast(
        'success',
        lang === 'ar' ? 'تم إنشاء الحساب! يرجى استكمال التوثيق.' : 'Account created! Please complete verification.'
      );
      localStorage.setItem('namaa_token', res.token);
      loginWithToken(res.token, res.user);
      navigate('verification');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[680px] mx-auto px-4 sm:px-6 py-10">
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-display">
              {lang === 'ar' ? 'إنشاء حساب في نَماء' : 'Register on NAMAA'}
            </h1>
            <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
              {tLabel(ROLE_LABELS, selectedRoleForRegister, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('role-select')}
            className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
          >
            {lang === 'ar' ? 'تغيير الدور' : 'Change Role'}
          </button>
        </div>

        {/* Role quick tabs */}
        <div className="mt-5 grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#EFF2EC] dark:bg-[#19251D]">
          {(['donor', 'beneficiary', 'volunteer'] as UserRole[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSelectedRoleForRegister(r)}
              className={`py-2 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer truncate ${
                selectedRoleForRegister === r
                  ? 'bg-white dark:bg-[#121B15] text-[#111812] dark:text-white shadow-xs'
                  : 'text-[#4B574E] dark:text-[#B7C4BA]'
              }`}
            >
              {tLabel(ROLE_LABELS, r, lang)}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'الاسم الكامل (إنجليزي)' : 'Full Name (English)'}
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Tariq Al-Salem"
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'الاسم الكامل (عربي)' : 'Full Name (Arabic)'}
              </label>
              <input
                type="text"
                value={form.name_ar}
                onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
                placeholder="مثال: طارق السالم"
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {selectedRoleForRegister === 'volunteer'
                  ? lang === 'ar'
                    ? 'اللقب التطوعي (إنجليزي)'
                    : 'Ambassador Display Name'
                  : lang === 'ar'
                  ? 'اسم المنشأة / الجمعية (إنجليزي)'
                  : 'Organization Name (English)'}
              </label>
              <input
                type="text"
                required
                value={form.organization_name}
                onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
                placeholder="e.g. Oasis Catering Kitchen"
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'اسم المنشأة / الجمعية (عربي)' : 'Organization Name (Arabic)'}
              </label>
              <input
                type="text"
                value={form.organization_name_ar}
                onChange={(e) => setForm({ ...form, organization_name_ar: e.target.value })}
                placeholder="مثال: مطبخ واحة الضيافة"
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'البريد الإلكتروني' : 'Email Address'}
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'رقم الجوال' : 'Phone Number'}
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">{t.common.city}</label>
              <select
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              >
                {Object.keys(CITY_LABELS).map((c) => (
                  <option key={c} value={c}>
                    {tLabel(CITY_LABELS, c, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'الحي' : 'District / Neighborhood'}
              </label>
              <input
                type="text"
                required
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder={lang === 'ar' ? 'مثال: العليا' : 'e.g. Al-Olaya'}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'ar' ? 'كلمة المرور (٦ أحرف على الأقل)' : 'Password (min 6 characters)'}
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#4B574E] dark:text-[#B7C4BA] cursor-pointer">
            <input
              type="checkbox"
              checked={form.agreeTerms}
              onChange={(e) => setForm({ ...form, agreeTerms: e.target.checked })}
              className="mt-0.5 rounded accent-[#166534]"
            />
            <span>
              {lang === 'ar'
                ? 'أوافق على الشروط والأحكام وسياسة الخصوصية والالتزام باشتراطات سلامة الغذاء.'
                : 'I agree to the NAMAA Terms & Conditions, Privacy Policy, and applicable food safety obligations.'}
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{loading ? t.common.loading : lang === 'ar' ? 'إنشاء الحساب والمتابعة للتوثيق' : 'Create Account & Proceed to Verification'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
