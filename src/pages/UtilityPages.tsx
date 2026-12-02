import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Sun, Moon, Languages, HelpCircle, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { NotificationItem } from '../shared/types.ts';
import { CITY_LABELS, ROLE_LABELS, tLabel } from '../i18n/translations.ts';

export function ProfilePage() {
  const { lang, setLang, theme, setTheme, user, t, apiFetch, refreshUser, notifyToast } = useApp();
  const [form, setForm] = useState({
    name: user?.name || '',
    name_ar: user?.name_ar || '',
    organization_name: user?.organization_name || '',
    organization_name_ar: user?.organization_name_ar || '',
    city: user?.city || 'Riyadh',
    district: user?.district || '',
    phone: user?.phone || '',
    capacity_meals: user?.capacity_meals || 100,
    vehicle_type: user?.vehicle_type || '',
    coverage_area: user?.coverage_area || '',
  });
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      await refreshUser();
      notifyToast('success', lang === 'ar' ? 'تم حفظ بيانات الملف الشخصي' : 'Profile settings saved');
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[820px] space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display">{t.nav.profile}</h1>
        <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
          {tLabel(ROLE_LABELS, user.role, lang)} · {user.email}
        </p>
      </div>

      {/* Theme & Language Preferences */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div>
          <h2 className="text-sm font-semibold mb-3">
            {lang === 'ar' ? 'مظهر الواجهة (Theme)' : 'Appearance Mode'}
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                theme === 'light'
                  ? 'border-[#166534] bg-[#166534]/10 text-[#166534]'
                  : 'border-[#E3E7DF] dark:border-[#223026]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>{t.common.lightMode}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-950/50 text-emerald-400'
                  : 'border-[#E3E7DF] dark:border-[#223026]'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>{t.common.darkMode}</span>
            </button>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold mb-3">
            {lang === 'ar' ? 'لغة المنصة واتجاه العرض' : 'Platform Language & Layout'}
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                lang === 'en'
                  ? 'border-[#166534] bg-[#166534]/10 text-[#166534] dark:text-emerald-400'
                  : 'border-[#E3E7DF] dark:border-[#223026]'
              }`}
            >
              <Languages className="w-4 h-4" />
              <span>English (LTR)</span>
            </button>
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                lang === 'ar'
                  ? 'border-[#166534] bg-[#166534]/10 text-[#166534] dark:text-emerald-400'
                  : 'border-[#E3E7DF] dark:border-[#223026]'
              }`}
            >
              <Languages className="w-4 h-4" />
              <span>العربية (RTL)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Account Details Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name (EN)</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">الاسم الكامل (AR)</label>
            <input
              type="text"
              value={form.name_ar}
              onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Organization (EN)</label>
            <input
              type="text"
              value={form.organization_name}
              onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">اسم الجهة (AR)</label>
            <input
              type="text"
              value={form.organization_name_ar}
              onChange={(e) => setForm({ ...form, organization_name_ar: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">{t.common.city}</label>
            <select
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            >
              {Object.keys(CITY_LABELS).map((c) => (
                <option key={c} value={c}>
                  {tLabel(CITY_LABELS, c, lang)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الحي' : 'District'}</label>
            <input
              type="text"
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الهاتف' : 'Phone'}</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer"
        >
          {saving ? '...' : t.common.save}
        </button>
      </form>
    </div>
  );
}

export function NotificationsPage() {
  const { lang, user, t, apiFetch, refreshUnreadCount, navigate } = useApp();
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = () => {
    if (!user) return;
    apiFetch<{ notifications: NotificationItem[] }>('/api/notifications')
      .then((res) => setItems(res.notifications))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [user]);

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    load();
    refreshUnreadCount();
  };

  return (
    <div className="max-w-[880px] space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold font-display flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#166534] dark:text-emerald-400" />
          <span>{t.nav.notifications}</span>
        </h1>
        <button
          type="button"
          onClick={markAllRead}
          className="px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCheck className="w-4 h-4" />
          <span>{lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark All Read'}</span>
        </button>
      </div>

      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] divide-y divide-[#E3E7DF] dark:divide-[#223026]">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6E7B71]">{t.common.noData}</div>
        ) : (
          items.map((n) => (
            <div key={n.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">
                  {!n.is_read && <span className="text-amber-600 me-1.5">•</span>}
                  {lang === 'ar' ? n.title_ar : n.title}
                </div>
                <p className="mt-1 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                  {lang === 'ar' ? n.body_ar : n.body}
                </p>
                <div className="mt-1 text-[11px] font-mono text-[#6E7B71]">
                  {new Date(n.created_at).toLocaleString()}
                </div>
              </div>
              {n.link_page && (
                <button
                  type="button"
                  onClick={() => {
                    const [route, param] = n.link_page!.split(':');
                    navigate(route as any, param || null);
                  }}
                  className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
                >
                  {lang === 'ar' ? 'عرض' : 'Open'}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function FaqsPage() {
  const { lang, navigate } = useApp();

  const faqs = lang === 'ar'
    ? [
        {
          q: 'ما هي شروط قبول فائض الطعام على منصة نَماء؟',
          a: 'يجب أن يكون الطعام طازجاً ولم يُقدّم للمستهلكين سابقاً، ومعبأً في عبوات غذائية نظيفة ومغلقة مع بيان وقت التحضير، مدة الصلاحية، متطلبات التخزين، ومسببات الحساسية.',
        },
        {
          q: 'كيف يعمل نظام المطابقة الذكية وتقسيم الكميات (مثلاً ٦٠ + ٤٠)؟',
          a: 'يقارن المحرك الذكي المسافة، نوع التخزين، احتياج اليوم المنشور من الجمعيات، والطاقة الاستيعابية. عند وجود فائض كبير مثل ١٠٠ وجبة، يقترح النظام تقسيمه بين جمعيتين دون السماح بالحجز المكرر.',
        },
        {
          q: 'هل رصيد نماء (Trust Score) يُغني عن شهادة سلامة الغذاء؟',
          a: 'لا. يقيس رصيد نماء الموثوقية التشغيلية والالتزام بالمواعيد وجودة التغليف والتنسيق فقط، بينما تبقى تراخيص سلامة الغذاء الرسمية (SFDA / البلدية) مسار توثيق مستقل.',
        },
        {
          q: 'كيف يتم حماية خصوصية مواقع الجمعيات المستفيدة على الخريطة؟',
          a: 'تظهر مواقع الجمعيات للعموم كنطاقات تقريبية على مستوى الحي فقط، ولا يُكشف عنوان الاستلام الدقيق إلا للأطراف المخولة داخل طلب معتمد.',
        },
      ]
    : [
        {
          q: 'What surplus food is eligible for redistribution on NAMAA?',
          a: 'Only untouched, hygienically stored surplus food from verified kitchens, hotels, bakeries, or caterers with clear preparation timestamps, storage temperature, ingredients, and allergen declarations.',
        },
        {
          q: 'How does Smart Matching split large donations (e.g. 60 + 40 meals)?',
          a: 'NAMAA scores verified charities by proximity, storage compatibility, daily capacity, and Today’s Needs. When 100 meals are published, donors can approve split allocations cleanly with atomic database locking.',
        },
        {
          q: 'Is the NAMAA Trust Score an official food safety certification?',
          a: 'No. The 100-point Trust Score measures operational reliability, timeliness, packaging, and coordination only. Official SFDA / municipal food safety verification remains an independent requirement.',
        },
        {
          q: 'How does NAMAA protect beneficiary organization privacy on the map?',
          a: 'Public map views display masked neighborhood radius zones instead of exact street pins for beneficiary facilities.',
        },
      ];

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold font-display flex items-center gap-2.5">
          <HelpCircle className="w-7 h-7 text-[#166534] dark:text-emerald-400" />
          <span>{lang === 'ar' ? 'الأسئلة الشائعة ودليل التشغيل' : 'Help, Food Safety & FAQs'}</span>
        </h1>
        <p className="mt-2 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
          {lang === 'ar'
            ? 'إرشادات السلامة الغذائية، خطوات التوثيق، وشرح تجربة العرض الكاملة.'
            : 'Operational guidelines, food safety standards, and walkthrough support for all NAMAA roles.'}
        </p>
      </div>

      <div className="space-y-4">
        {faqs.map((item, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6"
          >
            <h2 className="text-base font-bold">{item.q}</h2>
            <p className="mt-2 text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold">
            {lang === 'ar' ? 'جاهز لتجربة السيناريو المتكامل؟' : 'Ready to Test the Full 14-Step Scenario?'}
          </h3>
          <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-1">
            {lang === 'ar'
              ? 'استخدم صفحة الدخول للتبديل الفوري بين المانح والجمعية والسفير والإدارة.'
              : 'Use the Sign In page to switch seamlessly between Donor, Beneficiary, Ambassador, and Admin.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('login')}
          className="px-4 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          {lang === 'ar' ? 'فتح حسابات العرض' : 'Open Demo Accounts'}
        </button>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  const { lang } = useApp();
  return (
    <div className="max-w-[880px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <h1 className="text-3xl font-bold font-display flex items-center gap-2.5">
        <ShieldCheck className="w-7 h-7 text-[#166534] dark:text-emerald-400" />
        <span>{lang === 'ar' ? 'سياسة الخصوصية وحماية البيانات' : 'NAMAA Privacy Policy'}</span>
      </h1>
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 space-y-4 text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
        <p>
          {lang === 'ar'
            ? 'تلتزم منصة نَماء بحماية بيانات الشركاء والجمعيات الخيرية والمتطوعين وفق مبادئ نظام حماية البيانات الشخصية في المملكة العربية السعودية.'
            : 'NAMAA protects organizational, volunteer, and beneficiary records in alignment with Saudi Personal Data Protection principles.'}
        </p>
        <h2 className="text-base font-bold text-[#111812] dark:text-[#F1F5F2]">
          {lang === 'ar' ? '١. حماية مواقع الجهات المستفيدة' : '1. Beneficiary Location Privacy'}
        </h2>
        <p>
          {lang === 'ar'
            ? 'لا يتم عرض الإحداثيات الدقيقة أو العناوين الخاصة بالجمعيات أو المستفيدين للعامة على الخريطة التفاعلية، بل تُعرض كنطاقات جغرافية عامة فقط.'
            : 'Exact street addresses and coordinates of beneficiary organizations are never exposed publicly on the interactive map; only generalized neighborhood radius zones are shown.'}
        </p>
        <h2 className="text-base font-bold text-[#111812] dark:text-[#F1F5F2]">
          {lang === 'ar' ? '٢. سرية التواصل الداخلي' : '2. Internal Platform Communication'}
        </h2>
        <p>
          {lang === 'ar'
            ? 'يتم التنسيق عبر نظام المحادثة الداخلي المرتبط برقم الطلب دون إجبار المستخدمين على مشاركة أرقام الهواتف الشخصية في قنوات خارجية.'
            : 'All donor-charity-volunteer coordination occurs inside order-linked chat threads without exposing private phone numbers to external messaging apps.'}
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  const { lang } = useApp();
  return (
    <div className="max-w-[880px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <h1 className="text-3xl font-bold font-display">
        {lang === 'ar' ? 'الشروط والأحكام وضوابط السلامة' : 'Terms & Conditions'}
      </h1>
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 space-y-4 text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
        <h2 className="text-base font-bold text-[#111812] dark:text-[#F1F5F2]">
          {lang === 'ar' ? '١. مسؤولية سلامة الغذاء' : '1. Food Safety Compliance'}
        </h2>
        <p>
          {lang === 'ar'
            ? 'يتعهد المانح بنشر فائض الطعام السليم والمحفوظ وفق درجات الحرارة المعتمدة من الهيئة العامة للغذاء والدواء، مع الإفصاح الكامل عن المكونات ومسببات الحساسية.'
            : 'Food Donors warrant that surplus listings are untouched, hygienically packaged, held at compliant temperatures, and include accurate ingredient and allergen disclosures.'}
        </p>
        <h2 className="text-base font-bold text-[#111812] dark:text-[#F1F5F2]">
          {lang === 'ar' ? '٢. طبيعة مؤشر رصيد نماء' : '2. Scope of NAMAA Trust & Quality Score'}
        </h2>
        <p>
          {lang === 'ar'
            ? 'يقيس رصيد نماء الموثوقية التشغيلية والالتزام الزمني وجودة التغليف فقط، ولا يمثل بأي حال شهادة سلامة غذائية رسمية أو ترخيصاً حكومياً.'
            : 'The NAMAA Trust Score evaluates operational reliability and coordination performance exclusively and must never be interpreted as an official food safety certification.'}
        </p>
      </div>
    </div>
  );
}
