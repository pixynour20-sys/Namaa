import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  MapPin,
  Clock,
  ShieldCheck,
  AlertCircle,
  Search,
  Store,
  Award,
  Building2,
  CheckCircle2,
  ClipboardList,
  Plus,
  PackageCheck,
  X,
  ArrowRight,
  Users,
  Utensils,
  ShieldAlert,
  Upload,
  Heart,
  AlertTriangle,
  Truck,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ResilientImage } from '../components/ResilientImage.tsx';
import type {
  Donation,
  SmartMatchRecommendation,
  CommercialPartner,
  PartnerBranch,
  VerifiedCharitySummary,
  EstablishmentKind,
  RescueEstablishmentProfile,
  RescueFoodType,
  RescueHubResponse,
  RescueOfferItem,
  RescueOfferLifecycleStatus,
  RescueQualitativeRating,
  RescueQuantityMatch,
  RescueRequestOrderItem,
  StorageRequirement,
  User,
} from '../shared/types.ts';
import {
  CATEGORY_LABELS,
  CITY_LABELS,
  STORAGE_LABELS,
  URGENCY_LABELS,
  tLabel,
} from '../i18n/translations.ts';

const PRESET_IMAGES = [
  { label: 'Saudi Kabsa Meals', url: '/src/assets/images/food_kabsa_meals_1795020720379.jpg' },
  { label: 'Artisan Bakery', url: '/src/assets/images/food_artisan_bakery_1795020720247.jpg' },
  { label: 'Arabic Flatbread & Samoon', url: '/src/assets/images/food_arabic_bakery_1795889709211.jpg' },
  { label: 'Banquet Catering', url: '/src/assets/images/food_catering_platters_1795020720688.jpg' },
  { label: 'Chilled Catering Sandwiches', url: '/src/assets/images/food_catering_sandwiches_1795889709327.jpg' },
  { label: 'Family Foil Meal Trays', url: '/src/assets/images/food_frozen_meal_trays_1795889710149.jpg' },
  { label: 'Dates & Fruits', url: '/src/assets/images/food_dates_fruits_1795020721015.jpg' },
  { label: 'Chilled Salads, Dairy & Fruit', url: '/src/assets/images/food_chilled_salads_dairy_1795889706866.jpg' },
  { label: 'Packaged Pantry Staples', url: '/src/assets/images/food_pantry_staples_1795889707649.jpg' },
  { label: 'Frozen Chicken & Vegetables', url: '/src/assets/images/food_frozen_chicken_veg_1795889708353.jpg' },
];

export function AddSurplusFoodPage() {
  const { lang, user, navigate, apiFetch, notifyToast, aiSurplusDraft, setAiSurplusDraft } = useApp();
  const defaultDeadline = new Date(Date.now() + 4 * 3600 * 1000).toISOString().slice(0, 16);
  const defaultPrep = new Date(Date.now() - 1 * 3600 * 1000).toISOString().slice(0, 16);

  const [form, setForm] = useState({
    food_name: '',
    food_name_ar: '',
    category: 'cooked_meals',
    description: '',
    description_ar: '',
    quantity_meals: 100,
    estimated_weight_kg: 42,
    photo_url: PRESET_IMAGES[0].url,
    prepared_at: defaultPrep,
    pickup_deadline: defaultDeadline,
    packaging_details: 'Individual tamper-evident food-grade containers',
    storage_requirement: 'hot',
    ingredients: '',
    allergens: 'None declared',
    city: user?.city || 'Riyadh',
    district: user?.district || 'Al-Olaya',
    pickup_address: '',
    urgency: 'high',
    safety_confirmed: false,
    notes: '',
    partner_id: '' as string | number,
    branch_id: '' as string | number,
    unit_price_sar: '',
    sponsored_beneficiary_id: '' as string | number,
  });
  const [submitting, setSubmitting] = useState(false);
  const [partners, setPartners] = useState<CommercialPartner[]>([]);
  const [branches, setBranches] = useState<PartnerBranch[]>([]);
  const [charities, setCharities] = useState<VerifiedCharitySummary[]>([]);

  useEffect(() => {
    if (!aiSurplusDraft) return;
    setForm((prev) => ({
      ...prev,
      food_name: aiSurplusDraft.food_name || prev.food_name,
      food_name_ar: aiSurplusDraft.food_name_ar || prev.food_name_ar,
      category: aiSurplusDraft.category || prev.category,
      description: aiSurplusDraft.description || prev.description,
      description_ar: aiSurplusDraft.description_ar || prev.description_ar,
      quantity_meals: aiSurplusDraft.quantity_meals ?? prev.quantity_meals,
      estimated_weight_kg: aiSurplusDraft.estimated_weight_kg ?? prev.estimated_weight_kg,
      pickup_deadline: aiSurplusDraft.pickup_deadline || prev.pickup_deadline,
      packaging_details: aiSurplusDraft.packaging_details || prev.packaging_details,
      storage_requirement: aiSurplusDraft.storage_requirement || prev.storage_requirement,
      ingredients: aiSurplusDraft.ingredients || prev.ingredients,
      allergens: aiSurplusDraft.allergens || prev.allergens,
      city: aiSurplusDraft.city || prev.city,
      district: aiSurplusDraft.district || prev.district,
      pickup_address: aiSurplusDraft.pickup_address || prev.pickup_address,
      urgency: aiSurplusDraft.urgency || prev.urgency,
      notes: aiSurplusDraft.notes || prev.notes,
      unit_price_sar:
        aiSurplusDraft.unit_price_sar && aiSurplusDraft.unit_price_sar > 0
          ? String(aiSurplusDraft.unit_price_sar)
          : prev.unit_price_sar,
    }));
    setAiSurplusDraft(null);
  }, [aiSurplusDraft, setAiSurplusDraft]);

  useEffect(() => {
    apiFetch<{ partners: CommercialPartner[]; branches: PartnerBranch[] }>('/api/partners')
      .then((res) => {
        setPartners(res.partners || []);
        setBranches(res.branches || []);
      })
      .catch(() => {});
    apiFetch<{ charities: VerifiedCharitySummary[] }>('/api/sponsorship/verified-charities')
      .then((res) => setCharities(res.charities || []))
      .catch(() => {});
  }, [apiFetch]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      notifyToast('error', lang === 'ar' ? 'الحد الأقصى لحجم الصورة ١.٥ ميجابايت' : 'Max photo size is 1.5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, photo_url: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.safety_confirmed) {
      notifyToast(
        'error',
        lang === 'ar' ? 'يرجى تأكيد إقرار سلامة الغذاء قبل النشر.' : 'Please confirm the food safety handling checklist.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        partner_id: form.partner_id ? Number(form.partner_id) : null,
        branch_id: form.branch_id ? Number(form.branch_id) : null,
        unit_price_sar: Number(form.unit_price_sar) > 0 ? Number(form.unit_price_sar) : 0,
        sponsored_beneficiary_id: form.sponsored_beneficiary_id
          ? Number(form.sponsored_beneficiary_id)
          : null,
      };
      const res = await apiFetch<{ donation: Donation }>('/api/donations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      notifyToast(
        'success',
        lang === 'ar' ? 'تم نشر الفائض وتشغيل المطابقة الذكية بنجاح!' : 'Surplus published & Smart Matching triggered!'
      );
      navigate('donation-details', String(res.donation.id));
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[920px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display">
          {lang === 'ar' ? 'نشر فائض طعام جديد' : 'Publish New Surplus Food'}
        </h1>
        <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
          {lang === 'ar'
            ? 'أدخل تفاصيل الوجبات ومعايير التخزين ليقوم النظام بترشيح الجمعيات الأنسب تلقائياً.'
            : 'Complete food preparation, packaging, and storage details to trigger NAMAA Smart Matching.'}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'ar' ? 'اسم الطعام (إنجليزي)' : 'Food Name (English)'}
            </label>
            <input
              type="text"
              required
              value={form.food_name}
              onChange={(e) => setForm({ ...form, food_name: e.target.value })}
              placeholder="e.g. Banquet Chicken Kabsa (100 Meals)"
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'ar' ? 'اسم الطعام (عربي)' : 'Food Name (Arabic)'}
            </label>
            <input
              type="text"
              value={form.food_name_ar}
              onChange={(e) => setForm({ ...form, food_name_ar: e.target.value })}
              placeholder="مثال: كبسة دجاج فاخرة (١٠٠ وجبة)"
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'التصنيف' : 'Category'}</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            >
              {Object.keys(CATEGORY_LABELS).map((k) => (
                <option key={k} value={k}>
                  {tLabel(CATEGORY_LABELS, k, lang)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'عدد الوجبات' : 'Quantity (Meals)'}</label>
            <input
              type="number"
              min={1}
              required
              value={form.quantity_meals}
              onChange={(e) => {
                const q = Number(e.target.value);
                setForm({ ...form, quantity_meals: q, estimated_weight_kg: Math.round(q * 0.42 * 10) / 10 });
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الوزن التقديري (كجم)' : 'Est. Weight (kg)'}</label>
            <input
              type="number"
              step="0.5"
              min={0.5}
              value={form.estimated_weight_kg}
              onChange={(e) => setForm({ ...form, estimated_weight_kg: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الأولوية' : 'Urgency'}</label>
            <select
              value={form.urgency}
              onChange={(e) => setForm({ ...form, urgency: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            >
              {Object.keys(URGENCY_LABELS).map((k) => (
                <option key={k} value={k}>
                  {tLabel(URGENCY_LABELS, k, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'وصف الطعام (إنجليزي)' : 'Description (English)'}</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'وصف الطعام (عربي)' : 'Description (Arabic)'}</label>
            <textarea
              rows={2}
              value={form.description_ar}
              onChange={(e) => setForm({ ...form, description_ar: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'وقت التحضير' : 'Preparation Date & Time'}</label>
            <input
              type="datetime-local"
              required
              value={form.prepared_at}
              onChange={(e) => setForm({ ...form, prepared_at: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الموعد النهائي للاستلام' : 'Pickup Deadline'}</label>
            <input
              type="datetime-local"
              required
              value={form.pickup_deadline}
              onChange={(e) => setForm({ ...form, pickup_deadline: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'متطلبات التخزين' : 'Storage Requirement'}</label>
            <select
              value={form.storage_requirement}
              onChange={(e) => setForm({ ...form, storage_requirement: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            >
              {Object.keys(STORAGE_LABELS).map((k) => (
                <option key={k} value={k}>
                  {tLabel(STORAGE_LABELS, k, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'تفاصيل التغليف' : 'Packaging Details'}</label>
            <input
              type="text"
              required
              value={form.packaging_details}
              onChange={(e) => setForm({ ...form, packaging_details: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'المكونات الرئيسية' : 'Ingredients'}</label>
            <input
              type="text"
              required
              value={form.ingredients}
              onChange={(e) => setForm({ ...form, ingredients: e.target.value })}
              placeholder="Rice, chicken, spices..."
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'مسببات الحساسية' : 'Allergens'}</label>
            <input
              type="text"
              required
              value={form.allergens}
              onChange={(e) => setForm({ ...form, allergens: e.target.value })}
              placeholder="Nuts, Dairy, Gluten, Sesame..."
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'المدينة' : 'City'}</label>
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
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الحي' : 'District'}</label>
            <input
              type="text"
              required
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'موقع الاستلام الدقيق' : 'Pickup Bay / Address'}</label>
            <input
              type="text"
              required
              value={form.pickup_address}
              onChange={(e) => setForm({ ...form, pickup_address: e.target.value })}
              placeholder="e.g. Service Gate B, Ground Floor"
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>
        </div>

        {partners.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E3E7DF] dark:border-[#223026]">
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'شريك تجاري مستهدف (اختياري)' : 'Targeted Commercial Partner (Optional)'}
              </label>
              <select
                value={form.partner_id}
                onChange={(e) => {
                  const pid = e.target.value;
                  setForm({ ...form, partner_id: pid, branch_id: '' });
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              >
                <option value="">{lang === 'ar' ? 'تبرع منشأة مباشر (بدون فرع تجاري)' : 'Direct Donor Listing (No Retail Branch)'}</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {lang === 'ar' ? p.name_ar : p.name_en} ({lang === 'ar' ? 'مستهدف' : 'Targeted'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'فرع الشريك التجاري (اختياري)' : 'Partner Branch (Optional)'}
              </label>
              <select
                value={form.branch_id}
                disabled={!form.partner_id}
                onChange={(e) => {
                  const bid = e.target.value;
                  const chosenBranch = branches.find((b) => String(b.id) === bid);
                  setForm({
                    ...form,
                    branch_id: bid,
                    city: chosenBranch ? chosenBranch.city : form.city,
                    district: chosenBranch ? chosenBranch.district : form.district,
                    pickup_address: chosenBranch ? chosenBranch.pickup_address : form.pickup_address,
                  });
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm disabled:opacity-50"
              >
                <option value="">{lang === 'ar' ? 'اختر الفرع...' : 'Select Branch...'}</option>
                {branches
                  .filter((b) => String(b.partner_id) === String(form.partner_id))
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {lang === 'ar' ? b.branch_name_ar : b.branch_name} — {tLabel(CITY_LABELS, b.city, lang)}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        )}

        {/* Optional Donate With Us – Sadaqah Jariyah Configuration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E3E7DF] dark:border-[#223026]">
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'ar'
                ? 'سعر الوحدة لقسم «تبرّع معنا» (ر.س — اختياري)'
                : 'Donate With Us Unit Price (SAR — Optional)'}
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              value={form.unit_price_sar}
              onChange={(e) => setForm({ ...form, unit_price_sar: e.target.value })}
              placeholder={lang === 'ar' ? 'مثال: ١٥ (اتركه فارغاً للتبرع المجاني المباشر)' : 'e.g. 15 (leave blank for free surplus)'}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'ar'
                ? 'الجمعية المعتمدة المستلمة (مطلوب عند تحديد سعر)'
                : 'Assigned Verified Charity (Required if Priced)'}
            </label>
            <select
              value={form.sponsored_beneficiary_id}
              required={Number(form.unit_price_sar) > 0}
              onChange={(e) => setForm({ ...form, sponsored_beneficiary_id: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            >
              <option value="">
                {lang === 'ar' ? 'اختر جمعية خيرية موثقة...' : 'Select Verified Beneficiary Charity...'}
              </option>
              {charities.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ar' ? c.organization_name_ar : c.organization_name} ({tLabel(CITY_LABELS, c.city, lang)})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Photo selection or file upload */}
        <div>
          <label className="block text-xs font-medium mb-2">
            {lang === 'ar' ? 'صورة الوجبة (اختر نموذجاً أو ارفع صورة)' : 'Surplus Food Photo (Select Sample or Upload)'}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={PRESET_IMAGES.some((p) => p.url === form.photo_url) ? form.photo_url : ''}
              onChange={(e) => e.target.value && setForm({ ...form, photo_url: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            >
              <option value="">{lang === 'ar' ? 'صورة مخصصة مرفوعة' : 'Custom Uploaded Photo'}</option>
              {PRESET_IMAGES.map((p) => (
                <option key={p.url} value={p.url}>
                  {p.label}
                </option>
              ))}
            </select>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="text-xs text-[#4B574E] dark:text-[#B7C4BA]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'ملاحظات إضافية' : 'Additional Notes'}</label>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder={lang === 'ar' ? 'إمكانية تقسيم الكمية على أكثر من جمعية...' : 'Open to splitting allocation across verified charities...'}
            className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
          />
        </div>

        <label className="flex items-start gap-2.5 p-3.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={form.safety_confirmed}
            onChange={(e) => setForm({ ...form, safety_confirmed: e.target.checked })}
            className="mt-0.5 accent-[#166534]"
          />
          <span>
            {lang === 'ar'
              ? 'أقر بأن الطعام فائض سليم ولم يتم تقديمه للمستهلكين سابقاً، وأنه محفوظ ومغلف وفق اشتراطات سلامة الغذاء المعمول بها.'
              : 'I confirm this food is untouched surplus stored in hygienic food-grade packaging in compliance with applicable food safety requirements.'}
          </span>
        </label>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('donor-dashboard')}
            className="px-4 py-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-sm font-medium cursor-pointer"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer"
          >
            {submitting
              ? '...'
              : lang === 'ar'
              ? 'نشر الفائض وتشغيل المطابقة الذكية'
              : 'Publish & Run Smart Matching'}
          </button>
        </div>
      </form>
    </div>
  );
}

type RescueTab = 'offers' | 'establishments' | 'requests' | 'top-rated';

const RESCUE_FOOD_TYPE_LABELS: Record<RescueFoodType, { ar: string; en: string }> = {
  ready_meals: { ar: 'الوجبات الجاهزة', en: 'Ready Meals' },
  food_baskets: { ar: 'السلال الغذائية', en: 'Food Baskets' },
  produce: { ar: 'الخضار والفواكه', en: 'Fruits & Vegetables' },
  bakery: { ar: 'الخبز والمعجنات', en: 'Bread & Pastries' },
  groceries: { ar: 'المواد الغذائية والمنتجات التموينية', en: 'Food Supplies & Groceries' },
};

const ESTABLISHMENT_KIND_LABELS: Record<EstablishmentKind, { ar: string; en: string }> = {
  restaurant: { ar: 'مطعم', en: 'Restaurant' },
  hotel: { ar: 'فندق', en: 'Hotel' },
  bakery: { ar: 'مخبز', en: 'Bakery' },
  company: { ar: 'شركة غذائية', en: 'Food Company' },
  store: { ar: 'متجر تمويني', en: 'Grocery Store' },
};

const OFFER_LIFECYCLE_LABELS: Record<
  RescueOfferLifecycleStatus,
  { ar: string; en: string; badgeClass: string }
> = {
  available: {
    ar: 'متاح',
    en: 'Available',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/40 text-[#166534] dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  partially_reserved: {
    ar: 'تم حجز جزء من الكمية',
    en: 'Partially Reserved',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  fully_reserved: {
    ar: 'اكتمل الحجز',
    en: 'Fully Reserved',
    badgeClass: 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  delivered_received: {
    ar: 'تم التسليم والاستلام',
    en: 'Delivered & Received',
    badgeClass: 'bg-[#EFF2EC] dark:bg-[#19251D] text-[#166534] dark:text-emerald-300 border-[#CBD4CD] dark:border-[#2E4234]',
  },
  expired: {
    ar: 'انتهت مهلة الاستلام',
    en: 'Pickup Expired',
    badgeClass: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
  },
};

const COMMON_ALLERGENS: { value: string; ar: string; en: string }[] = [
  { value: 'الغلوتين والقمح', ar: 'الغلوتين والقمح', en: 'Gluten / Wheat' },
  { value: 'الحليب ومنتجات الألبان', ar: 'الحليب ومنتجات الألبان', en: 'Dairy / Milk' },
  { value: 'المكسرات', ar: 'المكسرات', en: 'Tree Nuts' },
  { value: 'الفول السوداني', ar: 'الفول السوداني', en: 'Peanuts' },
  { value: 'البيض', ar: 'البيض', en: 'Eggs' },
  { value: 'السمسم', ar: 'السمسم', en: 'Sesame' },
  { value: 'المأكولات البحرية والأسماك', ar: 'المأكولات البحرية والأسماك', en: 'Seafood / Fish' },
  { value: 'الصويا', ar: 'الصويا', en: 'Soy' },
  { value: 'الخردل', ar: 'الخردل', en: 'Mustard' },
];

const QUALITATIVE_OPTIONS: {
  value: RescueQualitativeRating;
  emoji: string;
  ar: string;
  en: string;
  chipClass: string;
}[] = [
  {
    value: 'excellent',
    emoji: '😍',
    ar: 'ممتاز',
    en: 'Excellent',
    chipClass: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  {
    value: 'good',
    emoji: '🙂',
    ar: 'جيد',
    en: 'Good',
    chipClass: 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  {
    value: 'needs_improvement',
    emoji: '😕',
    ar: 'يحتاج إلى تحسين',
    en: 'Needs Improvement',
    chipClass: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
];

const QUANTITY_MATCH_OPTIONS: {
  value: RescueQuantityMatch;
  emoji: string;
  ar: string;
  en: string;
}[] = [
  { value: 'yes', emoji: '✅', ar: 'نعم', en: 'Yes' },
  { value: 'somewhat', emoji: '🤏', ar: 'إلى حد ما', en: 'Somewhat' },
  { value: 'no', emoji: '❌', ar: 'لا', en: 'No' },
];

function formatQualitativeBadge(val: RescueQualitativeRating, isAr: boolean): string {
  const found = QUALITATIVE_OPTIONS.find((o) => o.value === val) || QUALITATIVE_OPTIONS[0];
  return `${found.emoji} ${isAr ? found.ar : found.en}`;
}

function formatQuantityMatchBadge(val: RescueQuantityMatch, isAr: boolean): string {
  const found = QUANTITY_MATCH_OPTIONS.find((o) => o.value === val) || QUANTITY_MATCH_OPTIONS[0];
  return `${found.emoji} ${isAr ? found.ar : found.en}`;
}

function toLocalDatetimeInput(date: Date): string {
  const tzOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
}

export function BrowseDonationsPage() {
  const { lang, user, t, pageParam, navigate, apiFetch, loginWithToken, logout, notifyToast } = useApp();
  const isAr = lang === 'ar';

  const [hub, setHub] = useState<RescueHubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<RescueTab>('offers');
  const [switchingRole, setSwitchingRole] = useState(false);

  // Filters for Offers tab
  const [q, setQ] = useState('');
  const [foodTypeFilter, setFoodTypeFilter] = useState<'all' | RescueFoodType>('all');
  const [lifecycleFilter, setLifecycleFilter] = useState<'all' | RescueOfferLifecycleStatus>('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [storageFilter, setStorageFilter] = useState('all');

  // Filter for Establishments tab
  const [kindFilter, setKindFilter] = useState<'all' | EstablishmentKind>('all');

  // Publish Surplus Modal (Establishment only)
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);
  const [offerForm, setOfferForm] = useState(() => ({
    food_name_ar: '',
    rescue_type: 'ready_meals' as RescueFoodType,
    quantity_meals: 40,
    city: user?.city || 'Riyadh',
    district: user?.district || 'العليا',
    pickup_address: '',
    prepared_at: toLocalDatetimeInput(new Date(Date.now() - 45 * 60 * 1000)),
    pickup_deadline: toLocalDatetimeInput(new Date(Date.now() + 6 * 3600 * 1000)),
    validity_label: 'صالح للاستلام والاستهلاك خلال ٦ ساعات',
    storage_requirement: 'hot' as StorageRequirement,
    packaging_details: 'عبوات غذائية نظيفة ومحكمة الإغلاق',
    description_ar: '',
    selected_allergens: [] as string[],
    custom_allergen: '',
    allergens_unknown: false,
    photo_url: PRESET_IMAGES[0].url,
    safety_confirmed: false,
  }));

  // Request Food Modal (Charity only)
  const [requestOffer, setRequestOffer] = useState<RescueOfferItem | null>(null);
  const [requestQty, setRequestQty] = useState(20);
  const [requestNeedsVol, setRequestNeedsVol] = useState(false);
  const [requestNotes, setRequestNotes] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);

  // Evaluate Modal (Charity only, after two-party confirmed receipt)
  const [evalTarget, setEvalTarget] = useState<RescueRequestOrderItem | null>(null);
  const [evalForm, setEvalForm] = useState<{
    food_condition: RescueQualitativeRating;
    packaging_quality: RescueQualitativeRating;
    timeliness: RescueQualitativeRating;
    quantity_match: RescueQuantityMatch;
    thank_you_message: string;
  }>({
    food_condition: 'excellent',
    packaging_quality: 'excellent',
    timeliness: 'excellent',
    quantity_match: 'yes',
    thank_you_message: '',
  });
  const [evalBusy, setEvalBusy] = useState(false);

  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const loadHub = useCallback(async () => {
    try {
      const data = await apiFetch<RescueHubResponse>('/api/rescue/hub');
      setHub(data);
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, notifyToast]);

  useEffect(() => {
    setLoading(true);
    loadHub();
  }, [loadHub, user?.id]);

  // Parse independent establishment profile param: establishment-<id>
  const selectedEstablishmentId = useMemo(() => {
    if (!pageParam || !pageParam.startsWith('establishment-')) return null;
    const idNum = Number(pageParam.replace('establishment-', ''));
    return Number.isFinite(idNum) && idNum > 0 ? idNum : null;
  }, [pageParam]);

  const selectedEstablishment: RescueEstablishmentProfile | null = useMemo(() => {
    if (!selectedEstablishmentId || !hub) return null;
    return hub.establishments.find((e) => e.id === selectedEstablishmentId) || null;
  }, [hub, selectedEstablishmentId]);

  const handleQuickDemoRole = async (email: string) => {
    setSwitchingRole(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      loginWithToken(res.token, res.user);
      notifyToast(
        'success',
        isAr
          ? `تم التبديل إلى: ${res.user.organization_name_ar}`
          : `Switched to: ${res.user.organization_name}`
      );
      if (res.user.role === 'beneficiary' || res.user.role === 'donor') {
        setOfferForm((prev) => ({
          ...prev,
          city: res.user.city || 'Riyadh',
          district: res.user.district || 'العليا',
        }));
      }
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setSwitchingRole(false);
    }
  };

  const filteredOffers = useMemo(() => {
    if (!hub) return [];
    const term = q.trim().toLowerCase();
    return hub.offers.filter((o) => {
      if (foodTypeFilter !== 'all' && o.rescue_type !== foodTypeFilter) return false;
      if (lifecycleFilter !== 'all' && o.lifecycle_status !== lifecycleFilter) return false;
      if (cityFilter !== 'all' && o.city !== cityFilter) return false;
      if (storageFilter !== 'all' && o.storage_requirement !== storageFilter) return false;
      if (term) {
        const hay = `${o.food_name_ar} ${o.food_name} ${o.donor_name_ar} ${o.donor_name} ${o.city} ${o.district} ${o.allergens}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [hub, q, foodTypeFilter, lifecycleFilter, cityFilter, storageFilter]);

  const filteredEstablishments = useMemo(() => {
    if (!hub) return [];
    if (kindFilter === 'all') return hub.establishments;
    return hub.establishments.filter((e) => e.establishment_kind === kindFilter);
  }, [hub, kindFilter]);

  const resetOfferFilters = () => {
    setQ('');
    setFoodTypeFilter('all');
    setLifecycleFilter('all');
    setCityFilter('all');
    setStorageFilter('all');
  };

  const toggleAllergen = (val: string) => {
    setOfferForm((prev) => {
      const exists = prev.selected_allergens.includes(val);
      const next = exists
        ? prev.selected_allergens.filter((a) => a !== val)
        : [...prev.selected_allergens, val];
      return { ...prev, selected_allergens: next, allergens_unknown: false };
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      notifyToast('error', isAr ? 'الحد الأقصى لحجم الصورة ١.٥ ميجابايت' : 'Max photo size is 1.5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setOfferForm((prev) => ({ ...prev, photo_url: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublishOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerForm.safety_confirmed) {
      notifyToast('error', isAr ? 'يرجى تأكيد سلامة الغذاء وشروط الحفظ قبل النشر.' : 'Please confirm food safety & storage conditions.');
      return;
    }
    const deadlineMs = Date.parse(offerForm.pickup_deadline);
    if (!Number.isFinite(deadlineMs) || deadlineMs <= Date.now()) {
      notifyToast('error', isAr ? 'يجب أن يكون آخر موعد آمن للاستلام في المستقبل.' : 'Pickup deadline must be in the future.');
      return;
    }
    const allergenList = [...offerForm.selected_allergens];
    if (offerForm.custom_allergen.trim()) {
      allergenList.push(offerForm.custom_allergen.trim());
    }
    if (!offerForm.allergens_unknown && allergenList.length === 0) {
      notifyToast(
        'error',
        isAr
          ? 'يرجى تحديد مسببات الحساسية أو اختيار «غير معروف / لم يتم التحقق».'
          : 'Please select allergens or mark as unknown.'
      );
      return;
    }

    setPublishBusy(true);
    try {
      await apiFetch('/api/rescue/offers', {
        method: 'POST',
        body: JSON.stringify({
          food_name_ar: offerForm.food_name_ar,
          rescue_type: offerForm.rescue_type,
          quantity_meals: offerForm.quantity_meals,
          city: offerForm.city,
          district: offerForm.district,
          pickup_address: offerForm.pickup_address,
          prepared_at: new Date(offerForm.prepared_at).toISOString(),
          pickup_deadline: new Date(offerForm.pickup_deadline).toISOString(),
          validity_label: offerForm.validity_label,
          storage_requirement: offerForm.storage_requirement,
          packaging_details: offerForm.packaging_details,
          description_ar: offerForm.description_ar,
          allergens: offerForm.allergens_unknown ? 'غير معروف / لم يتم التحقق' : allergenList,
          allergens_unknown: offerForm.allergens_unknown,
          photo_url: offerForm.photo_url,
          safety_confirmed: offerForm.safety_confirmed,
        }),
      });
      notifyToast('success', isAr ? 'تم نشر الفائض الغذائي في إنقاذ النعمة بنجاح.' : 'Surplus published in Blessing Rescue!');
      setPublishOpen(false);
      setOfferForm((prev) => ({
        ...prev,
        food_name_ar: '',
        description_ar: '',
        pickup_address: '',
        selected_allergens: [],
        custom_allergen: '',
        allergens_unknown: false,
        prepared_at: toLocalDatetimeInput(new Date(Date.now() - 45 * 60 * 1000)),
        pickup_deadline: toLocalDatetimeInput(new Date(Date.now() + 6 * 3600 * 1000)),
        safety_confirmed: false,
      }));
      setActiveTab('offers');
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setPublishBusy(false);
    }
  };

  const handleOpenRequestModal = (offer: RescueOfferItem) => {
    if (!user) {
      notifyToast('error', isAr ? 'يرجى تسجيل الدخول بحساب جمعية خيرية لتقديم الطلب.' : 'Please sign in as a charity to submit a request.');
      return;
    }
    if (user.role !== 'beneficiary') {
      notifyToast('error', isAr ? 'فقط الجمعيات الخيرية يمكنها طلب الطعام.' : 'Only charities can request food.');
      return;
    }
    if (offer.is_expired || offer.lifecycle_status === 'expired' || offer.available_meals <= 0) {
      notifyToast('error', isAr ? 'هذا العرض غير متاح للطلب حالياً.' : 'This offer is no longer available.');
      return;
    }
    setRequestOffer(offer);
    setRequestQty(Math.min(25, Math.max(1, offer.available_meals)));
    setRequestNeedsVol(false);
    setRequestNotes('');
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestOffer) return;
    setRequestBusy(true);
    try {
      await apiFetch('/api/rescue/requests', {
        method: 'POST',
        body: JSON.stringify({
          donation_id: requestOffer.id,
          requested_meals: requestQty,
          needs_volunteer: requestNeedsVol,
          notes: requestNotes,
        }),
      });
      notifyToast('success', isAr ? 'تم إرسال طلب الجمعية إلى المنشأة بنجاح.' : 'Request sent to the establishment.');
      setRequestOffer(null);
      setActiveTab('requests');
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setRequestBusy(false);
    }
  };

  const handleRespondRequest = async (requestId: number, decision: 'approve' | 'reject') => {
    setActionBusyId(`req-${requestId}-${decision}`);
    try {
      await apiFetch(`/api/rescue/requests/${requestId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      notifyToast(
        'success',
        decision === 'approve'
          ? isAr ? 'تم قبول الطلب وتجهيز بيانات تنسيق التسليم والاستلام.' : 'Request approved and pickup coordination ready.'
          : isAr ? 'تم رفض الطلب.' : 'Request declined.'
      );
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmDelivery = async (orderId: number) => {
    setActionBusyId(`deliver-${orderId}`);
    try {
      const res = await apiFetch<{ ok: boolean; both_confirmed?: boolean }>(`/api/rescue/orders/${orderId}/confirm-delivery`, {
        method: 'POST',
      });
      notifyToast(
        'success',
        res.both_confirmed
          ? isAr ? 'تم تأكيد التسليم والاستلام من الطرفين واكتملت العملية!' : 'Two-party delivery & receipt confirmed!'
          : isAr ? 'تم تأكيد تسليم الطعام من المنشأة، وبانتظار تأكيد الجمعية للاستلام.' : 'Delivery confirmed; awaiting charity receipt confirmation.'
      );
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReceipt = async (orderId: number) => {
    setActionBusyId(`confirm-${orderId}`);
    try {
      const res = await apiFetch<{ ok: boolean; both_confirmed?: boolean }>(`/api/rescue/orders/${orderId}/confirm-receipt`, {
        method: 'POST',
      });
      notifyToast(
        'success',
        res.both_confirmed
          ? isAr ? 'تم تأكيد الاستلام واكتملت العملية! أصبح تقييم المنشأة متاحاً الآن.' : 'Two-party receipt confirmed! Evaluation is now unlocked.'
          : isAr ? 'تم تسجيل استلام الجمعية، وبانتظار تأكيد المنشأة للتسليم لإتمام العملية.' : 'Receipt recorded; awaiting establishment delivery confirmation.'
      );
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleOpenEvaluate = (item: RescueRequestOrderItem) => {
    setEvalTarget(item);
    setEvalForm({
      food_condition: 'excellent',
      packaging_quality: 'excellent',
      timeliness: 'excellent',
      quantity_match: 'yes',
      thank_you_message: '',
    });
  };

  const handleSubmitEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalTarget?.order_id) return;
    setEvalBusy(true);
    try {
      await apiFetch(`/api/rescue/orders/${evalTarget.order_id}/evaluate`, {
        method: 'POST',
        body: JSON.stringify(evalForm),
      });
      notifyToast(
        'success',
        isAr ? 'تم حفظ تقييم المنشأة ورسالة الشكر بنجاح.' : 'Establishment evaluation and thank-you note saved.'
      );
      setEvalTarget(null);
      await loadHub();
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setEvalBusy(false);
    }
  };

  // -------------------- INDEPENDENT ESTABLISHMENT PROFILE VIEW --------------------
  if (selectedEstablishmentId) {
    if (loading && !hub) {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="h-64 rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] animate-pulse" />
        </div>
      );
    }

    if (!selectedEstablishment) {
      return (
        <div className="max-w-[900px] mx-auto px-4 py-12 text-center space-y-4">
          <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {isAr ? 'تعذر العثور على ملف المنشأة المطلوب.' : 'Establishment profile not found.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('browse')}
            className="px-4 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
          >
            {isAr ? 'العودة إلى إنقاذ النعمة' : 'Back to Blessing Rescue'}
          </button>
        </div>
      );
    }

    const totalEvals = selectedEstablishment.emoji_summary.total_evaluations;
    const estEvalCounts = {
      food_condition: {
        excellent: selectedEstablishment.evaluations.filter((e) => e.food_condition === 'excellent').length,
        good: selectedEstablishment.evaluations.filter((e) => e.food_condition === 'good').length,
        needs_improvement: selectedEstablishment.evaluations.filter((e) => e.food_condition === 'needs_improvement').length,
      },
      packaging_quality: {
        excellent: selectedEstablishment.evaluations.filter((e) => e.packaging_quality === 'excellent').length,
        good: selectedEstablishment.evaluations.filter((e) => e.packaging_quality === 'good').length,
        needs_improvement: selectedEstablishment.evaluations.filter((e) => e.packaging_quality === 'needs_improvement').length,
      },
      timeliness: {
        excellent: selectedEstablishment.evaluations.filter((e) => e.timeliness === 'excellent').length,
        good: selectedEstablishment.evaluations.filter((e) => e.timeliness === 'good').length,
        needs_improvement: selectedEstablishment.evaluations.filter((e) => e.timeliness === 'needs_improvement').length,
      },
      quantity_match: {
        yes: selectedEstablishment.evaluations.filter((e) => e.quantity_match === 'yes').length,
        somewhat: selectedEstablishment.evaluations.filter((e) => e.quantity_match === 'somewhat').length,
        no: selectedEstablishment.evaluations.filter((e) => e.quantity_match === 'no').length,
      },
    };

    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <button
          type="button"
          onClick={() => navigate('browse')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
        >
          <ArrowRight className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
          <span>{isAr ? 'العودة إلى إنقاذ النعمة' : 'Back to Blessing Rescue'}</span>
        </button>

        {/* Establishment Profile Header */}
        <div className="rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#EFF2EC] dark:bg-[#19251D] border border-[#E3E7DF] dark:border-[#223026] flex items-center justify-center font-bold text-sm text-[#166534] dark:text-emerald-400 shrink-0">
                {selectedEstablishment.logo_code}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E7B71] dark:text-[#859489]">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#EFF2EC] dark:bg-[#19251D] font-semibold text-[#166534] dark:text-emerald-400">
                    {tLabel(ESTABLISHMENT_KIND_LABELS, selectedEstablishment.establishment_kind, lang)}
                  </span>
                  <span>·</span>
                  <span>
                    {tLabel(CITY_LABELS, selectedEstablishment.city, lang)} ({selectedEstablishment.district})
                  </span>
                  <span>·</span>
                  <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                    {isAr ? `الترتيب #${selectedEstablishment.rank}` : `Rank #${selectedEstablishment.rank}`}
                  </span>
                </div>
                <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold font-display">
                  {isAr ? selectedEstablishment.name_ar : selectedEstablishment.name_en}
                </h1>
                {selectedEstablishment.is_sample && (
                  <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                    {isAr ? 'ملف منشأة تجريبي تفاعلي لعرض التقييمات والمساهمات.' : 'Interactive demonstration establishment profile.'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026]">
              <span className="text-2xl leading-none" aria-hidden="true">
                {totalEvals === 0 ? '🌿' : selectedEstablishment.emoji_summary.excellent_count >= selectedEstablishment.emoji_summary.good_count ? '😍' : '🙂'}
              </span>
              <div>
                <div className="text-sm font-bold text-[#166534] dark:text-emerald-400">
                  {totalEvals > 0
                    ? isAr
                      ? `${selectedEstablishment.emoji_summary.excellent_count} ممتاز · ${selectedEstablishment.emoji_summary.good_count} جيد`
                      : `${selectedEstablishment.emoji_summary.excellent_count} Excellent · ${selectedEstablishment.emoji_summary.good_count} Good`
                    : isAr
                    ? 'مساهم جديد في إنقاذ النعمة'
                    : 'New Contributor'}
                </div>
                <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                  {isAr
                    ? `بناءً على ${totalEvals} تقييم موثق من الجمعيات`
                    : `Based on ${totalEvals} verified charity evaluations`}
                </div>
              </div>
            </div>
          </div>

          {/* 4 KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D]">
              <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                {isAr ? 'الوجبات المستلمة فعلياً' : 'Confirmed Rescued Units'}
              </div>
              <div className="mt-1 text-2xl font-bold font-mono text-[#166534] dark:text-emerald-400">
                {selectedEstablishment.total_meals_rescued}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D]">
              <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                {isAr ? 'الجمعيات المستفيدة' : 'Charities Helped'}
              </div>
              <div className="mt-1 text-2xl font-bold font-mono">
                {selectedEstablishment.charities_helped_count}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D]">
              <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                {isAr ? 'العروض النشطة حاليًا' : 'Active Surplus Offers'}
              </div>
              <div className="mt-1 text-2xl font-bold font-mono">
                {selectedEstablishment.active_offers_count}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D]">
              <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                {isAr ? 'عدد تقييمات الجمعيات' : 'Charity Evaluations'}
              </div>
              <div className="mt-1 text-2xl font-bold font-mono">
                {totalEvals}
              </div>
            </div>
          </div>

          {/* Non-Certification Disclaimer */}
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
            <span>
              {isAr
                ? 'تنبيه مهم: لا يُعد التقييم اعتمادًا رسميًا لسلامة الغذاء، وإنما يعكس تقييم الجمعيات الخيرية بعد الاستلام الفعلي وتأكيد الطرفين.'
                : 'Important Notice: Evaluations are not an official food safety certification; they reflect charity post-receipt feedback.'}
            </span>
          </div>
        </div>

        {/* Emoji Qualitative Breakdown + Charity Thank-You Messages */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
            <h2 className="text-lg font-bold font-display">
              {isAr ? 'ملخص تقييمات الجمعيات بالإيموجي' : 'Emoji Feedback Summary'}
            </h2>
            {totalEvals === 0 ? (
              <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
                {isAr ? 'لم تصل تقييمات بعد؛ تظهر النتائج بعد تأكيد التسليم والاستلام من الطرفين.' : 'No evaluations yet.'}
              </p>
            ) : (
              <div className="space-y-4">
                {[
                  { labelAr: 'حالة الطعام وجودته', labelEn: 'Food Condition & Quality', counts: estEvalCounts.food_condition },
                  { labelAr: 'التغليف', labelEn: 'Packaging', counts: estEvalCounts.packaging_quality },
                  { labelAr: 'الالتزام بموعد التسليم', labelEn: 'Delivery Timeliness', counts: estEvalCounts.timeliness },
                ].map((aspect) => (
                  <div key={aspect.labelEn} className="p-3 rounded-xl bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] space-y-2">
                    <div className="text-xs font-semibold">{isAr ? aspect.labelAr : aspect.labelEn}</div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-medium">
                        😍 {isAr ? 'ممتاز' : 'Excellent'}: <strong className="font-mono">{aspect.counts.excellent}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 font-medium">
                        🙂 {isAr ? 'جيد' : 'Good'}: <strong className="font-mono">{aspect.counts.good}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-medium">
                        😕 {isAr ? 'يحتاج إلى تحسين' : 'Needs Improvement'}: <strong className="font-mono">{aspect.counts.needs_improvement}</strong>
                      </span>
                    </div>
                  </div>
                ))}
                <div className="p-3 rounded-xl bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] space-y-2">
                  <div className="text-xs font-semibold">{isAr ? 'مطابقة الكمية المتفق عليها' : 'Agreed Quantity Match'}</div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-medium">
                      ✅ {isAr ? 'نعم' : 'Yes'}: <strong className="font-mono">{estEvalCounts.quantity_match.yes}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-medium">
                      🤏 {isAr ? 'إلى حد ما' : 'Somewhat'}: <strong className="font-mono">{estEvalCounts.quantity_match.somewhat}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-medium">
                      ❌ {isAr ? 'لا' : 'No'}: <strong className="font-mono">{estEvalCounts.quantity_match.no}</strong>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
            <h2 className="text-lg font-bold font-display">
              {isAr ? 'تقييمات الجمعيات ورسائل الشكر الواردة' : 'Charity Evaluations & Thank-You Messages'}
            </h2>
            {selectedEstablishment.evaluations.length === 0 ? (
              <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
                {isAr ? 'لا توجد تقييمات مسجلة لهذه المنشأة حتى الآن.' : 'No evaluations recorded for this establishment yet.'}
              </p>
            ) : (
              <div className="space-y-3">
                {selectedEstablishment.evaluations.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold">
                          {isAr ? ev.beneficiary_name_ar : ev.beneficiary_name}
                        </div>
                        <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                          {isAr ? ev.food_name_ar : ev.food_name} · {ev.meals_count} {isAr ? 'حصة' : 'units'} ·{' '}
                          <span className="font-mono">{ev.order_code}</span> ·{' '}
                          <span className="font-mono">{new Date(ev.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        {formatQualitativeBadge(ev.food_condition, isAr)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#4B574E] dark:text-[#B7C4BA]">
                      <div>
                        {isAr ? 'حالة الطعام:' : 'Food:'}{' '}
                        <strong>{formatQualitativeBadge(ev.food_condition, isAr)}</strong>
                      </div>
                      <div>
                        {isAr ? 'التغليف:' : 'Packaging:'}{' '}
                        <strong>{formatQualitativeBadge(ev.packaging_quality, isAr)}</strong>
                      </div>
                      <div>
                        {isAr ? 'الموعد:' : 'Timeliness:'}{' '}
                        <strong>{formatQualitativeBadge(ev.timeliness, isAr)}</strong>
                      </div>
                      <div>
                        {isAr ? 'الكمية:' : 'Quantity:'}{' '}
                        <strong>{formatQuantityMatchBadge(ev.quantity_match, isAr)}</strong>
                      </div>
                    </div>

                    {(ev.thank_you_message || ev.comment) && (
                      <div className="text-xs sm:text-sm text-[#111812] dark:text-[#F1F5F2] pt-2 border-t border-[#E3E7DF] dark:border-[#223026] flex items-start gap-2">
                        <Heart className="w-4 h-4 text-[#166534] dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>«{ev.thank_you_message || ev.comment}»</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Contribution History + Active Offers */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
            <h2 className="text-lg font-bold font-display">
              {isAr ? 'سجل المساهمات المكتملة' : 'Completed Contribution History'}
            </h2>
            {selectedEstablishment.contribution_history.length === 0 ? (
              <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
                {isAr ? 'لا توجد مساهمات مؤكدة الاستلام مسجلة بعد.' : 'No confirmed contributions recorded yet.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {selectedEstablishment.contribution_history.map((h) => (
                  <div
                    key={h.order_id}
                    className="p-3.5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] flex items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="font-semibold">{isAr ? h.food_name_ar : h.food_name}</div>
                      <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                        {isAr ? h.beneficiary_name_ar : h.beneficiary_name} ·{' '}
                        <span className="font-mono">{h.meals_count}</span> {isAr ? 'وحدة مستلمة' : 'received'} ·{' '}
                        <span className="font-mono">{h.order_code}</span>
                      </div>
                      {h.thank_you_message && (
                        <div className="mt-1 text-[11px] text-[#166534] dark:text-emerald-400">
                          «{h.thank_you_message}»
                        </div>
                      )}
                    </div>
                    <div className="text-end shrink-0">
                      {h.evaluated && h.food_condition ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-[#166534] dark:text-emerald-300">
                          {formatQualitativeBadge(h.food_condition, isAr)}
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-[#166534] dark:text-emerald-400">
                          {isAr ? 'تم التسليم والاستلام' : 'Delivered & Received'}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
            <h2 className="text-lg font-bold font-display">
              {isAr ? 'العروض الغذائية المتاحة حالياً من المنشأة' : 'Current Available Offers'}
            </h2>
            {selectedEstablishment.active_offers.length === 0 ? (
              <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
                {isAr ? 'لا توجد عروض متاحة حالياً لهذه المنشأة.' : 'No active surplus offers right now.'}
              </p>
            ) : (
              <div className="space-y-3">
                {selectedEstablishment.active_offers.map((off) => (
                  <div
                    key={off.id}
                    className="p-3.5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] flex items-center gap-3"
                  >
                    <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0">
                      <ResilientImage src={off.photo_url} alt={off.food_name_ar} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                        {RESCUE_FOOD_TYPE_LABELS[off.rescue_type][isAr ? 'ar' : 'en']} · {tLabel(CITY_LABELS, off.city, lang)}
                      </div>
                      <div className="text-sm font-semibold truncate">{isAr ? off.food_name_ar : off.food_name}</div>
                      <div className="text-[11px] text-amber-800 dark:text-amber-300 truncate">
                        {isAr ? 'الحساسية:' : 'Allergens:'} {off.allergens}
                      </div>
                      <div className="text-xs font-mono font-bold text-[#166534] dark:text-emerald-400">
                        {off.available_meals} / {off.quantity_meals} {isAr ? 'متاح' : 'available'}
                      </div>
                    </div>
                    {user?.role === 'beneficiary' && !off.is_expired && off.available_meals > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenRequestModal(off)}
                        className="px-3 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer shrink-0"
                      >
                        {isAr ? 'طلب' : 'Request'}
                      </button>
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

  // -------------------- MAIN «إنقاذ النعمة» WORKSPACE --------------------
  const tabs: { id: RescueTab; labelAr: string; labelEn: string; icon: React.ReactNode; count?: number }[] = [
    {
      id: 'offers',
      labelAr: 'العروض الغذائية المتاحة',
      labelEn: 'Available Food Offers',
      icon: <Utensils className="w-4 h-4" />,
      count: hub?.summary.active_offers_count,
    },
    {
      id: 'establishments',
      labelAr: 'المنشآت المساهمة وتقييماتها',
      labelEn: 'Participating Establishments',
      icon: <Building2 className="w-4 h-4" />,
      count: hub?.summary.participating_establishments_count,
    },
    {
      id: 'requests',
      labelAr: 'طلبات الجمعيات',
      labelEn: 'Charity Requests',
      icon: <ClipboardList className="w-4 h-4" />,
      count: hub?.requests.length,
    },
    {
      id: 'top-rated',
      labelAr: 'المنشآت الأعلى تقييمًا',
      labelEn: 'Top Rated Establishments',
      icon: <Award className="w-4 h-4" />,
    },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display">
            {isAr ? 'إنقاذ النعمة' : 'Blessing Rescue'}
          </h1>
          <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA] max-w-3xl">
            {isAr
              ? 'تربط «إنقاذ النعمة» المطاعم والفنادق والمخابز والشركات والمتاجر بالجمعيات الخيرية للاستفادة من الفائض الغذائي الصالح وتنسيق الاستلام وتقييم الالتزام والجودة.'
              : 'Blessing Rescue connects restaurants, hotels, bakeries, companies, and stores with charities to coordinate surplus pickup and post-receipt quality ratings.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user?.role === 'donor' && (
            <button
              type="button"
              onClick={() => setPublishOpen(true)}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'نشر فائض غذائي' : 'Publish Food Surplus'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('partners')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Store className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
            <span>{t.nav.partners}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('map')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
            <span>{t.nav.map}</span>
          </button>
        </div>
      </div>

      {/* Role & Demo Switcher Bar + Important Disclaimers */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#111812] dark:text-[#F1F5F2]">
              {isAr ? 'الدور الحالي:' : 'Active Role:'}
            </span>
            {user ? (
              <span className="px-2.5 py-1 rounded-md bg-[#EFF2EC] dark:bg-[#19251D] text-xs font-semibold text-[#166534] dark:text-emerald-400">
                {user.role === 'beneficiary'
                  ? isAr
                    ? `جمعية خيرية · ${user.organization_name_ar}`
                    : `Charity · ${user.organization_name}`
                  : user.role === 'donor'
                  ? isAr
                    ? `منشأة مانحة · ${user.organization_name_ar}`
                    : `Establishment · ${user.organization_name}`
                  : isAr
                  ? user.organization_name_ar
                  : user.organization_name}
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-md bg-[#F7F8F5] dark:bg-[#0B110D] text-xs text-[#6E7B71] dark:text-[#859489]">
                {isAr ? 'زائر (للتجربة الفورية اختر حساب جمعية أو منشأة)' : 'Guest (Pick a sample role to interact)'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => handleQuickDemoRole('charity1@namaa.sa')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                user?.email === 'charity1@namaa.sa'
                  ? 'bg-[#166534] text-white border-[#166534]'
                  : 'border-[#E3E7DF] dark:border-[#223026] hover:border-[#166534] bg-[#F7F8F5] dark:bg-[#0B110D]'
              }`}
            >
              {isAr ? 'تجربة كجمعية خيرية' : 'Try as Charity'}
            </button>
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => handleQuickDemoRole('donor1@namaa.sa')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                user?.email === 'donor1@namaa.sa'
                  ? 'bg-[#166534] text-white border-[#166534]'
                  : 'border-[#E3E7DF] dark:border-[#223026] hover:border-[#166534] bg-[#F7F8F5] dark:bg-[#0B110D]'
              }`}
            >
              {isAr ? 'تجربة كمنشأة / مطعم' : 'Try as Establishment'}
            </button>
            {user ? (
              <button
                type="button"
                onClick={logout}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#6E7B71] hover:text-[#111812] dark:hover:text-white cursor-pointer"
              >
                {t.nav.logout}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {t.nav.login}
              </button>
            )}
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#E3E7DF] dark:border-[#223026] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] sm:text-xs text-[#6E7B71] dark:text-[#859489]">
          <span>
            {isAr
              ? 'صلاحيات الأدوار: المنشأة وحدها تنشر الفائض وتدير عروضها · الجمعية وحدها تطلب الطعام وتؤكد الاستلام وتقيّم المنشأة.'
              : 'Role Rules: Only establishments publish & manage offers; only charities request food, confirm receipt, and submit ratings.'}
          </span>
          <span className="text-amber-800 dark:text-amber-300 font-medium">
            {isAr
              ? 'بيانات تجريبية · التقييم لا يُعد شهادة رسمية لسلامة الغذاء'
              : 'Demo Dataset · Ratings are not an official food safety certificate'}
          </span>
        </div>
      </div>

      {/* 4 Separated Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E3E7DF] dark:border-[#223026] pb-3">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#166534] text-white shadow-xs'
                  : 'bg-white dark:bg-[#121B15] border border-[#E3E7DF] dark:border-[#223026] text-[#4B574E] dark:text-[#B7C4BA] hover:border-[#166534]'
              }`}
            >
              {tab.icon}
              <span>{isAr ? tab.labelAr : tab.labelEn}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#EFF2EC] dark:bg-[#19251D] text-[#166534] dark:text-emerald-400'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Loading Skeleton */}
      {loading && !hub ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] animate-pulse" />
          ))}
        </div>
      ) : null}

      {/* TAB 1: العروض الغذائية المتاحة */}
      {!loading && hub && activeTab === 'offers' && (
        <div className="space-y-5">
          {/* Category Chips & Filters */}
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFoodTypeFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  foodTypeFilter === 'all'
                    ? 'bg-[#166534] text-white'
                    : 'bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026]'
                }`}
              >
                {isAr ? 'جميع الأنواع' : 'All Types'}
              </button>
              {(Object.keys(RESCUE_FOOD_TYPE_LABELS) as RescueFoodType[]).map((ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => setFoodTypeFilter(ft)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    foodTypeFilter === ft
                      ? 'bg-[#166534] text-white'
                      : 'bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026]'
                  }`}
                >
                  {RESCUE_FOOD_TYPE_LABELS[ft][isAr ? 'ar' : 'en']}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#6E7B71] absolute top-3 start-3" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={isAr ? 'ابحث بالطعام أو المنشأة أو الحساسية...' : 'Search food, establishment, allergens...'}
                  className="w-full min-h-[42px] ps-9 pe-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                />
              </div>
              <select
                value={lifecycleFilter}
                onChange={(e) => setLifecycleFilter(e.target.value as 'all' | RescueOfferLifecycleStatus)}
                className="min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              >
                <option value="all">{isAr ? 'حالة العرض: الكل' : 'Offer Status: All'}</option>
                {(Object.keys(OFFER_LIFECYCLE_LABELS) as RescueOfferLifecycleStatus[]).map((st) => (
                  <option key={st} value={st}>{OFFER_LIFECYCLE_LABELS[st][isAr ? 'ar' : 'en']}</option>
                ))}
              </select>
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              >
                <option value="all">{t.common.city}: {t.common.all}</option>
                {Object.keys(CITY_LABELS).map((c) => (
                  <option key={c} value={c}>{tLabel(CITY_LABELS, c, lang)}</option>
                ))}
              </select>
              <select
                value={storageFilter}
                onChange={(e) => setStorageFilter(e.target.value)}
                className="min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              >
                <option value="all">{t.common.storage}: {t.common.all}</option>
                {Object.keys(STORAGE_LABELS).map((s) => (
                  <option key={s} value={s}>{tLabel(STORAGE_LABELS, s, lang)}</option>
                ))}
              </select>
            </div>

            {(q || foodTypeFilter !== 'all' || lifecycleFilter !== 'all' || cityFilter !== 'all' || storageFilter !== 'all') && (
              <div className="flex items-center justify-between text-xs text-[#6E7B71] dark:text-[#859489]">
                <span className="font-mono">
                  {isAr ? `العروض المطابقة: ${filteredOffers.length}` : `Matching offers: ${filteredOffers.length}`}
                </span>
                <button
                  type="button"
                  onClick={resetOfferFilters}
                  className="font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {isAr ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}
                </button>
              </div>
            )}
          </div>

          {filteredOffers.length === 0 ? (
            <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-10 text-center space-y-3">
              <p className="text-sm text-[#6E7B71] dark:text-[#859489]">{t.common.noData}</p>
              <button
                type="button"
                onClick={resetOfferFilters}
                className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'عرض جميع العروض' : 'Show All Offers'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredOffers.map((offer) => {
                const isOwnOffer = user?.role === 'donor' && user.id === offer.donor_id;
                const lifecycleInfo = OFFER_LIFECYCLE_LABELS[offer.lifecycle_status] || OFFER_LIFECYCLE_LABELS.available;
                const canRequest =
                  (offer.lifecycle_status === 'available' || offer.lifecycle_status === 'partially_reserved') &&
                  offer.available_meals > 0 &&
                  !offer.is_expired;
                return (
                  <article
                    key={offer.id}
                    className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden">
                      <ResilientImage
                        src={offer.photo_url}
                        alt={isAr ? offer.food_name_ar : offer.food_name}
                        className="w-full h-full object-cover"
                        fallbackTitle={offer.food_name}
                      />
                      <span
                        className={`absolute top-3 start-3 px-2.5 py-1 rounded-lg border text-[11px] font-bold shadow-xs ${lifecycleInfo.badgeClass}`}
                      >
                        {isAr ? lifecycleInfo.ar : lifecycleInfo.en}
                      </span>
                    </div>
                    <div className="p-5 flex-1 flex flex-col space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#166534] dark:text-emerald-400">
                          {RESCUE_FOOD_TYPE_LABELS[offer.rescue_type][isAr ? 'ar' : 'en']}
                        </span>
                        {offer.is_sample && (
                          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            {isAr ? 'عرض تجريبي' : 'Demo Offer'}
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-bold line-clamp-2">
                        {isAr ? offer.food_name_ar : offer.food_name}
                      </h2>

                      <button
                        type="button"
                        onClick={() => navigate('browse', `establishment-${offer.donor_id}`)}
                        className="text-start text-xs font-semibold text-[#4B574E] dark:text-[#B7C4BA] hover:text-[#166534] dark:hover:text-emerald-400 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">
                          {tLabel(ESTABLISHMENT_KIND_LABELS, offer.establishment_kind, lang)} ·{' '}
                          {isAr ? offer.donor_name_ar : offer.donor_name}
                        </span>
                        {offer.donor_rating_count > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534] dark:text-emerald-400 shrink-0">
                            😍 {offer.donor_excellent_count} {isAr ? 'ممتاز' : 'Excellent'}
                          </span>
                        )}
                      </button>

                      <div className="text-xs text-[#6E7B71] dark:text-[#859489] space-y-1 pt-1">
                        <div className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>
                            {tLabel(CITY_LABELS, offer.city, lang)} ({offer.district}) — {offer.pickup_address}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isAr ? 'آخر موعد للاستلام:' : 'Pickup deadline:'}{' '}
                            <span className="font-mono">
                              {new Date(offer.pickup_deadline).toLocaleString(isAr ? 'ar-SA' : 'en-US', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </span>
                        </div>
                        <div className="text-[11px] text-[#4B574E] dark:text-[#B7C4BA]">
                          <strong className="font-medium">{isAr ? 'الصلاحية والحفظ:' : 'Validity & Storage:'}</strong>{' '}
                          {offer.validity_label} · {tLabel(STORAGE_LABELS, offer.storage_requirement, lang)}
                        </div>
                      </div>

                      {/* Allergens Notice */}
                      <div className="p-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                        <span>
                          <strong>{isAr ? 'مسببات الحساسية:' : 'Allergens:'}</strong> {offer.allergens}
                        </span>
                      </div>

                      <div className="mt-auto pt-4 border-t border-[#E3E7DF] dark:border-[#223026] flex items-center justify-between gap-2">
                        <span className="text-sm font-mono font-bold text-[#166534] dark:text-emerald-400">
                          {offer.available_meals} / {offer.quantity_meals} {isAr ? 'متاح' : 'avail.'}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate('donation-details', String(offer.id))}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer"
                          >
                            {isAr ? 'التفاصيل' : 'Details'}
                          </button>

                          {user?.role === 'beneficiary' && (
                            canRequest ? (
                              <button
                                type="button"
                                onClick={() => handleOpenRequestModal(offer)}
                                className="px-3 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                              >
                                {isAr ? 'طلب الطعام' : 'Request'}
                              </button>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                {isAr ? lifecycleInfo.ar : lifecycleInfo.en}
                              </span>
                            )
                          )}

                          {!user && canRequest && (
                            <button
                              type="button"
                              onClick={() => handleQuickDemoRole('charity1@namaa.sa')}
                              className="px-3 py-1.5 rounded-lg bg-[#EFF2EC] dark:bg-[#19251D] text-[#166534] dark:text-emerald-400 text-xs font-semibold cursor-pointer"
                            >
                              {isAr ? 'اطلب كجمعية' : 'Request as Charity'}
                            </button>
                          )}

                          {isOwnOffer && (
                            <span className="text-[11px] font-semibold text-[#166534] dark:text-emerald-400">
                              {isAr ? 'عرض منشأتك' : 'Your Offer'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: المنشآت المساهمة وتقييماتها */}
      {!loading && hub && activeTab === 'establishments' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setKindFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  kindFilter === 'all'
                    ? 'bg-[#166534] text-white'
                    : 'bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026]'
                }`}
              >
                {isAr ? 'جميع المنشآت' : 'All Establishments'}
              </button>
              {(Object.keys(ESTABLISHMENT_KIND_LABELS) as EstablishmentKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    kindFilter === k
                      ? 'bg-[#166534] text-white'
                      : 'bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026]'
                  }`}
                >
                  {ESTABLISHMENT_KIND_LABELS[k][isAr ? 'ar' : 'en']}
                </button>
              ))}
            </div>
            <span className="text-xs text-amber-800 dark:text-amber-300">
              {isAr
                ? 'تنبيه: التقييمات تعكس تجربة الجمعيات بعد الاستلام ولا تُعد اعتمادًا رسميًا لسلامة الغذاء.'
                : 'Note: Evaluations reflect charity feedback and are not an official food safety certification.'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEstablishments.map((est) => {
              const latestNote = est.evaluations.find((ev) => ev.thank_you_message || ev.comment);
              return (
                <div
                  key={est.id}
                  className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 flex flex-col space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[#EFF2EC] dark:bg-[#19251D] flex items-center justify-center font-bold text-xs text-[#166534] dark:text-emerald-400 shrink-0">
                        {est.logo_code}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
                          {tLabel(ESTABLISHMENT_KIND_LABELS, est.establishment_kind, lang)} ·{' '}
                          {tLabel(CITY_LABELS, est.city, lang)}
                        </div>
                        <h2 className="text-base font-bold font-display">
                          {isAr ? est.name_ar : est.name_en}
                        </h2>
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-[#166534] dark:text-emerald-300 shrink-0">
                      😍 {est.emoji_summary.excellent_count}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center p-3 rounded-xl bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026]">
                    <div>
                      <div className="text-sm font-bold font-mono text-[#166534] dark:text-emerald-400">
                        {est.total_meals_rescued}
                      </div>
                      <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
                        {isAr ? 'وجبة مستلمة' : 'Rescued'}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-bold font-mono">{est.charities_helped_count}</div>
                      <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
                        {isAr ? 'جمعيات' : 'Charities'}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-bold font-mono">{est.emoji_summary.total_evaluations}</div>
                      <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
                        {isAr ? 'تقييمات' : 'Evaluations'}
                      </div>
                    </div>
                  </div>

                  {/* Emoji Feedback Breakdown */}
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                      😍 {isAr ? 'ممتاز' : 'Excellent'}: <strong className="font-mono">{est.emoji_summary.excellent_count}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300">
                      🙂 {isAr ? 'جيد' : 'Good'}: <strong className="font-mono">{est.emoji_summary.good_count}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                      😕 {isAr ? 'تحسين' : 'Improve'}: <strong className="font-mono">{est.emoji_summary.needs_improvement_count}</strong>
                    </span>
                  </div>

                  {latestNote && (
                    <div className="p-2.5 rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] text-[11px] text-[#4B574E] dark:text-[#B7C4BA] line-clamp-2">
                      💚 «{latestNote.thank_you_message || latestNote.comment}»
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => navigate('browse', `establishment-${est.id}`)}
                    className="mt-auto w-full py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    {isAr ? 'عرض الملف المستقل للمنشأة' : 'View Establishment Profile'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: طلبات الجمعيات وسجل العمليات */}
      {!loading && hub && activeTab === 'requests' && (
        <div className="space-y-6">
          {!user || (user.role !== 'beneficiary' && user.role !== 'donor' && user.role !== 'admin') ? (
            <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 text-center space-y-4">
              <Users className="w-10 h-10 text-[#166534] dark:text-emerald-400 mx-auto" />
              <div className="space-y-1 max-w-lg mx-auto">
                <h2 className="text-lg font-bold font-display">
                  {isAr ? 'متابعة طلبات الجمعيات وتأكيد التسليم والاستلام' : 'Charity Requests & Two-Party Confirmation'}
                </h2>
                <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                  {isAr
                    ? 'سجّل الدخول كجمعية خيرية لمتابعة طلباتك وتأكيد الاستلام وتقييم المنشآت، أو كمنشأة لإدارة عروضك وقبول الطلبات وتأكيد التسليم.'
                    : 'Sign in as a charity to track requests, confirm receipt, and evaluate establishments, or as an establishment to approve requests and confirm delivery.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  disabled={switchingRole}
                  onClick={() => handleQuickDemoRole('charity1@namaa.sa')}
                  className="px-4 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
                >
                  {isAr ? 'الدخول بحساب جمعية خيرية تجريبي' : 'Sign In as Demo Charity'}
                </button>
                <button
                  type="button"
                  disabled={switchingRole}
                  onClick={() => handleQuickDemoRole('donor1@namaa.sa')}
                  className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-sm font-semibold cursor-pointer"
                >
                  {isAr ? 'الدخول بحساب منشأة / مطعم تجريبي' : 'Sign In as Demo Establishment'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Donor's own offers & received thank-you notes summary */}
              {user.role === 'donor' && (() => {
                const myOffers = hub.offers.filter((o) => o.donor_id === user.id);
                const myEst = hub.establishments.find((e) => e.id === user.id);
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-7 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-bold font-display">
                          {isAr ? 'عروض منشأتك المنشورة' : 'Your Published Offers'} ({myOffers.length})
                        </h2>
                        <button
                          type="button"
                          onClick={() => setPublishOpen(true)}
                          className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          + {isAr ? 'نشر فائض جديد' : 'Publish New'}
                        </button>
                      </div>
                      {myOffers.length === 0 ? (
                        <p className="text-xs text-[#6E7B71] dark:text-[#859489]">
                          {isAr ? 'لم تنشر منشأتكم أي عروض فائض بعد.' : 'No offers published by your establishment yet.'}
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto pe-1">
                          {myOffers.map((off) => {
                            const lc = OFFER_LIFECYCLE_LABELS[off.lifecycle_status] || OFFER_LIFECYCLE_LABELS.available;
                            return (
                              <div key={off.id} className="p-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] flex items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                  <div className="font-semibold truncate">{isAr ? off.food_name_ar : off.food_name}</div>
                                  <div className="text-[11px] text-[#6E7B71] dark:text-[#859489] font-mono">
                                    {off.available_meals} / {off.quantity_meals} {isAr ? 'متاح' : 'avail.'} · {off.requests_count} {isAr ? 'طلبات' : 'requests'}
                                  </div>
                                </div>
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold shrink-0 ${lc.badgeClass}`}>
                                  {isAr ? lc.ar : lc.en}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-3">
                      <h2 className="text-sm font-bold font-display">
                        {isAr ? 'رسائل الشكر والتقييمات الواردة لمنشأتك' : 'Thank-You Notes & Evaluations Received'}
                      </h2>
                      {!myEst || myEst.evaluations.length === 0 ? (
                        <p className="text-xs text-[#6E7B71] dark:text-[#859489]">
                          {isAr ? 'ستظهر هنا تقييمات الجمعيات ورسائل الشكر بعد تأكيد الاستلام.' : 'Charity evaluations appear here after confirmed receipt.'}
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto pe-1">
                          {myEst.evaluations.slice(0, 4).map((ev) => (
                            <div key={ev.id} className="p-2.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold truncate">{isAr ? ev.beneficiary_name_ar : ev.beneficiary_name}</span>
                                <span className="text-[11px] font-semibold text-[#166534] dark:text-emerald-400 shrink-0">
                                  {formatQualitativeBadge(ev.food_condition, isAr)}
                                </span>
                              </div>
                              {(ev.thank_you_message || ev.comment) && (
                                <p className="text-[11px] text-[#4B574E] dark:text-[#B7C4BA]">
                                  «{ev.thank_you_message || ev.comment}»
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {hub.requests.length === 0 ? (
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-10 text-center space-y-3">
                  <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
                    {user.role === 'beneficiary'
                      ? isAr
                        ? 'لم ترسل جمعيتكم أي طلبات حتى الآن. تصفح العروض الغذائية المتاحة لطلب ما تحتاجونه.'
                        : 'Your charity has not submitted any requests yet.'
                      : isAr
                      ? 'لا توجد طلبات واردة من الجمعيات على عروض منشأتكم حالياً.'
                      : 'No incoming charity requests for your establishment yet.'}
                  </p>
                  {user.role === 'beneficiary' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('offers')}
                      className="px-4 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                    >
                      {isAr ? 'تصفح العروض المتاحة' : 'Browse Available Offers'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {hub.requests.map((item) => (
                    <div
                      key={item.request_id}
                      className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
                          <ResilientImage src={item.photo_url} alt={item.food_name_ar} className="w-full h-full object-cover" />
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#166534] dark:text-emerald-400">
                              {RESCUE_FOOD_TYPE_LABELS[item.rescue_type][isAr ? 'ar' : 'en']}
                            </span>
                            {item.order_code && (
                              <span className="font-mono text-[#6E7B71] dark:text-[#859489]">
                                {item.order_code}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                item.request_status === 'rejected'
                                  ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                                  : item.evaluated
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                  : item.both_confirmed
                                  ? 'bg-[#EFF2EC] dark:bg-[#19251D] text-[#166534] dark:text-emerald-300'
                                  : item.request_status === 'approved'
                                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {item.request_status === 'pending'
                                ? isAr
                                  ? 'بانتظار رد المنشأة'
                                  : 'Pending Establishment Review'
                                : item.request_status === 'rejected'
                                ? isAr
                                  ? 'مرفوض'
                                  : 'Declined'
                                : item.evaluated
                                ? isAr
                                  ? 'تم التسليم والاستلام والتقييم'
                                  : 'Completed & Evaluated'
                                : item.both_confirmed
                                ? isAr
                                  ? 'تم التسليم والاستلام – جاهز للتقييم'
                                  : 'Delivered & Received – Ready to Evaluate'
                                : isAr
                                ? 'تمت الموافقة – تنسيق التسليم والاستلام'
                                : 'Approved – Coordinate Delivery & Receipt'}
                            </span>
                          </div>

                          <h3 className="text-base font-bold">{isAr ? item.food_name_ar : item.food_name}</h3>

                          <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] flex flex-wrap gap-2">
                            <span>
                              {user.role === 'beneficiary'
                                ? `${isAr ? 'المنشأة:' : 'Establishment:'} ${isAr ? item.donor_name_ar : item.donor_name}`
                                : `${isAr ? 'الجمعية:' : 'Charity:'} ${isAr ? item.beneficiary_name_ar : item.beneficiary_name}`}
                            </span>
                            <span>·</span>
                            <span className="font-mono font-semibold">
                              {item.requested_meals} {isAr ? 'وحدة' : 'units'}
                            </span>
                            <span>·</span>
                            <span>
                              {tLabel(CITY_LABELS, item.city, lang)} ({item.district})
                            </span>
                          </div>

                          <div className="text-[11px] text-amber-800 dark:text-amber-300">
                            <strong>{isAr ? 'مسببات الحساسية:' : 'Allergens:'}</strong> {item.allergens}
                          </div>

                          {item.request_status === 'approved' && (
                            <div className="mt-1 space-y-1.5">
                              <div className="text-xs text-[#166534] dark:text-emerald-400 bg-[#EFF2EC] dark:bg-[#19251D] px-3 py-1.5 rounded-lg inline-flex flex-wrap items-center gap-2">
                                <span>
                                  {isAr ? 'موقع الاستلام:' : 'Pickup:'} {item.pickup_address}
                                </span>
                                {item.verification_pin && (
                                  <span className="font-mono font-bold">
                                    {isAr ? `رمز الاستلام: ${item.verification_pin}` : `PIN: ${item.verification_pin}`}
                                  </span>
                                )}
                              </div>

                              {/* Two-Party Confirmation Tracker */}
                              <div className="flex flex-wrap gap-2 text-[11px]">
                                <span
                                  className={`px-2 py-0.5 rounded border ${
                                    item.donor_delivered
                                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-[#166534] dark:text-emerald-300'
                                      : 'bg-[#F7F8F5] dark:bg-[#0B110D] border-[#E3E7DF] dark:border-[#223026] text-[#6E7B71] dark:text-[#859489]'
                                  }`}
                                >
                                  {isAr ? 'تأكيد المنشأة للتسليم:' : 'Establishment Delivery:'}{' '}
                                  <strong>{item.donor_delivered ? (isAr ? 'تم ✅' : 'Confirmed ✅') : isAr ? 'بانتظار التأكيد ⏳' : 'Pending ⏳'}</strong>
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded border ${
                                    item.beneficiary_received
                                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-[#166534] dark:text-emerald-300'
                                      : 'bg-[#F7F8F5] dark:bg-[#0B110D] border-[#E3E7DF] dark:border-[#223026] text-[#6E7B71] dark:text-[#859489]'
                                  }`}
                                >
                                  {isAr ? 'تأكيد الجمعية للاستلام:' : 'Charity Receipt:'}{' '}
                                  <strong>{item.beneficiary_received ? (isAr ? 'تم ✅' : 'Confirmed ✅') : isAr ? 'بانتظار التأكيد ⏳' : 'Pending ⏳'}</strong>
                                </span>
                              </div>
                            </div>
                          )}

                          {item.notes && (
                            <p className="text-xs text-[#6E7B71] dark:text-[#859489]">
                              {isAr ? 'ملاحظات:' : 'Notes:'} {item.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Role-Specific Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {/* Establishment: Approve / Reject pending request */}
                        {user.role === 'donor' && item.request_status === 'pending' && (
                          <>
                            <button
                              type="button"
                              disabled={actionBusyId !== null}
                              onClick={() => handleRespondRequest(item.request_id, 'approve')}
                              className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                            >
                              {isAr ? 'قبول الطلب' : 'Approve Request'}
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId !== null}
                              onClick={() => handleRespondRequest(item.request_id, 'reject')}
                              className="px-4 py-2 rounded-lg border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                            >
                              {isAr ? 'رفض الطلب' : 'Decline'}
                            </button>
                          </>
                        )}

                        {/* Establishment: Confirm Delivery after approval */}
                        {user.role === 'donor' &&
                          item.request_status === 'approved' &&
                          item.order_id &&
                          !item.donor_delivered && (
                            <button
                              type="button"
                              disabled={actionBusyId === `deliver-${item.order_id}`}
                              onClick={() => handleConfirmDelivery(item.order_id!)}
                              className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Truck className="w-4 h-4" />
                              <span>{isAr ? 'تأكيد تسليم الطعام' : 'Confirm Food Delivery'}</span>
                            </button>
                          )}

                        {/* Charity: Confirm Receipt */}
                        {user.role === 'beneficiary' &&
                          item.request_status === 'approved' &&
                          item.order_id &&
                          !item.beneficiary_received && (
                            <button
                              type="button"
                              disabled={actionBusyId === `confirm-${item.order_id}`}
                              onClick={() => handleConfirmReceipt(item.order_id!)}
                              className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <PackageCheck className="w-4 h-4" />
                              <span>{isAr ? 'تأكيد استلام الطعام' : 'Confirm Food Receipt'}</span>
                            </button>
                          )}

                        {/* Charity: Evaluate only AFTER both sides confirmed */}
                        {user.role === 'beneficiary' &&
                          item.both_confirmed &&
                          item.order_id &&
                          !item.evaluated && (
                            <button
                              type="button"
                              onClick={() => handleOpenEvaluate(item)}
                              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Heart className="w-4 h-4" />
                              <span>{isAr ? 'تقييم المنشأة بعد الاستلام' : 'Evaluate Establishment'}</span>
                            </button>
                          )}

                        {item.evaluated && item.evaluation && (
                          <div className="px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs space-y-1 max-w-xs">
                            <div className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {formatQualitativeBadge(item.evaluation.food_condition, isAr)} ·{' '}
                                {formatQuantityMatchBadge(item.evaluation.quantity_match, isAr)}
                              </span>
                            </div>
                            {item.evaluation.thank_you_message && (
                              <div className="text-[11px] text-[#4B574E] dark:text-[#B7C4BA] line-clamp-2">
                                «{item.evaluation.thank_you_message}»
                              </div>
                            )}
                            <div className="text-[10px] text-[#6E7B71] dark:text-[#859489]">
                              {isAr ? 'تم حفظ التقييم ولا يمكن تكراره' : 'Evaluation locked for this receipt'}
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => navigate('browse', `establishment-${item.donor_id}`)}
                          className="px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer"
                        >
                          {isAr ? 'ملف المنشأة' : 'Profile'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 4: المنشآت الأعلى تقديرًا */}
      {!loading && hub && activeTab === 'top-rated' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
            <span>
              {isAr
                ? 'ترتيب المنشآت يرتفع تلقائيًا بناءً على تقييمات الجمعيات الخيرية بعد تأكيد التسليم والاستلام، ولا يُعد اعتمادًا رسميًا لسلامة الغذاء.'
                : 'Establishments are ranked based on verified post-receipt charity feedback. Evaluations do not constitute an official food safety certification.'}
            </span>
          </div>

          <div className="space-y-4">
            {hub.top_rated.map((est) => (
              <div
                key={est.id}
                className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start sm:items-center gap-4">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center font-mono font-bold text-lg shrink-0 ${
                      est.rank === 1
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                        : 'bg-[#EFF2EC] dark:bg-[#19251D] text-[#166534] dark:text-emerald-400'
                    }`}
                  >
                    #{est.rank}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E7B71] dark:text-[#859489]">
                      <span className="font-semibold text-[#166534] dark:text-emerald-400">
                        {tLabel(ESTABLISHMENT_KIND_LABELS, est.establishment_kind, lang)}
                      </span>
                      <span>·</span>
                      <span>{tLabel(CITY_LABELS, est.city, lang)}</span>
                      <span>·</span>
                      <span>
                        {est.charities_helped_count} {isAr ? 'جمعيات مستفيدة' : 'charities helped'}
                      </span>
                      <span>·</span>
                      <span className="font-mono">
                        {est.total_meals_rescued} {isAr ? 'وجبة مستلمة فعلياً' : 'confirmed rescued'}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold font-display">
                      {isAr ? est.name_ar : est.name_en}
                    </h2>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                        😍 {isAr ? 'ممتاز' : 'Excellent'}: <strong className="font-mono">{est.emoji_summary.excellent_count}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300">
                        🙂 {isAr ? 'جيد' : 'Good'}: <strong className="font-mono">{est.emoji_summary.good_count}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                        😕 {isAr ? 'يحتاج تحسين' : 'Needs Improvement'}: <strong className="font-mono">{est.emoji_summary.needs_improvement_count}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0">
                  <div className="text-start lg:text-end">
                    <div className="text-sm font-bold text-[#166534] dark:text-emerald-400">
                      😍 {est.emoji_summary.excellent_count} {isAr ? 'تقدير ممتاز' : 'Excellent'}
                    </div>
                    <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                      {isAr ? `من ${est.emoji_summary.total_evaluations} تقييم` : `of ${est.emoji_summary.total_evaluations} evaluations`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('browse', `establishment-${est.id}`)}
                    className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    {isAr ? 'فتح الملف المستقل' : 'Open Profile'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL 1: PUBLISH SURPLUS FOOD (Establishment Only) */}
      {publishOpen && user?.role === 'donor' && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-5 my-4 sm:my-8 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold font-display">
                {isAr ? 'نشر فائض غذائي جديد (خاص بالمنشآت)' : 'Publish Surplus Food (Establishments Only)'}
              </h2>
              <button type="button" onClick={() => setPublishOpen(false)} className="p-1.5 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublishOffer} className="space-y-4">
              {/* Establishment Name Display */}
              <div className="p-3 rounded-xl bg-[#EFF2EC]/70 dark:bg-[#19251D] border border-[#E3E7DF] dark:border-[#223026] flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#4B574E] dark:text-[#B7C4BA]">
                  {isAr ? 'اسم المنشأة المعلنة:' : 'Publishing Establishment:'}
                </span>
                <span className="font-bold text-[#166534] dark:text-emerald-400">
                  {isAr ? user.organization_name_ar : user.organization_name}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'اسم الطعام أو العرض' : 'Food / Surplus Title'}</label>
                  <input
                    type="text"
                    required
                    value={offerForm.food_name_ar}
                    onChange={(e) => setOfferForm({ ...offerForm, food_name_ar: e.target.value })}
                    placeholder={isAr ? 'مثال: ٤٠ وجبة كبسة دجاج طازجة' : 'e.g. 40 Hot Chicken Kabsa Meals'}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'نوع الطعام' : 'Food Type'}</label>
                  <select
                    value={offerForm.rescue_type}
                    onChange={(e) => setOfferForm({ ...offerForm, rescue_type: e.target.value as RescueFoodType })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  >
                    {(Object.keys(RESCUE_FOOD_TYPE_LABELS) as RescueFoodType[]).map((ft) => (
                      <option key={ft} value={ft}>{RESCUE_FOOD_TYPE_LABELS[ft][isAr ? 'ar' : 'en']}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">{isAr ? 'وصف الطعام والتغليف' : 'Food Description & Packaging'}</label>
                <textarea
                  rows={2}
                  required
                  value={offerForm.description_ar}
                  onChange={(e) => setOfferForm({ ...offerForm, description_ar: e.target.value })}
                  placeholder={isAr ? 'وصف مختصر للمكونات وطريقة التغليف والحالة...' : 'Brief description of food items and packaging...'}
                  className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'الكمية المتاحة (وجبة / سلة)' : 'Available Quantity'}</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    required
                    value={offerForm.quantity_meals}
                    onChange={(e) => setOfferForm({ ...offerForm, quantity_meals: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t.common.city}</label>
                  <select
                    value={offerForm.city}
                    onChange={(e) => setOfferForm({ ...offerForm, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  >
                    {Object.keys(CITY_LABELS).map((c) => (
                      <option key={c} value={c}>{tLabel(CITY_LABELS, c, lang)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'شروط الحفظ والتخزين' : 'Storage Conditions'}</label>
                  <select
                    value={offerForm.storage_requirement}
                    onChange={(e) => setOfferForm({ ...offerForm, storage_requirement: e.target.value as StorageRequirement })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  >
                    {Object.keys(STORAGE_LABELS).map((s) => (
                      <option key={s} value={s}>{tLabel(STORAGE_LABELS, s, lang)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'تاريخ ووقت التحضير' : 'Preparation Date & Time'}</label>
                  <input
                    type="datetime-local"
                    required
                    value={offerForm.prepared_at}
                    onChange={(e) => setOfferForm({ ...offerForm, prepared_at: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'آخر موعد آمن للاستلام' : 'Safe Pickup Deadline'}</label>
                  <input
                    type="datetime-local"
                    required
                    value={offerForm.pickup_deadline}
                    onChange={(e) => setOfferForm({ ...offerForm, pickup_deadline: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'بيان الصلاحية' : 'Validity Statement'}</label>
                  <input
                    type="text"
                    required
                    value={offerForm.validity_label}
                    onChange={(e) => setOfferForm({ ...offerForm, validity_label: e.target.value })}
                    placeholder={isAr ? 'مثال: صالح للاستلام والاستهلاك خلال ٦ ساعات' : 'e.g. Valid for 6 hours'}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'تفاصيل التغليف' : 'Packaging Details'}</label>
                  <input
                    type="text"
                    required
                    value={offerForm.packaging_details}
                    onChange={(e) => setOfferForm({ ...offerForm, packaging_details: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'الحي' : 'District'}</label>
                  <input
                    type="text"
                    required
                    value={offerForm.district}
                    onChange={(e) => setOfferForm({ ...offerForm, district: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{isAr ? 'موقع وعنوان الاستلام الدقيق' : 'Exact Pickup Location'}</label>
                  <input
                    type="text"
                    required
                    value={offerForm.pickup_address}
                    onChange={(e) => setOfferForm({ ...offerForm, pickup_address: e.target.value })}
                    placeholder={isAr ? 'مثال: بوابة الاستلام الخلفية - شارع التحلية' : 'e.g. Rear service gate, Tahlia St'}
                    className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
              </div>

              {/* Multi-select Allergens + Unknown option */}
              <div className="p-3.5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#111812] dark:text-[#F1F5F2]">
                    {isAr ? 'مسببات الحساسية (يمكن اختيار أكثر من مسبب):' : 'Allergens (Select all that apply):'}
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={offerForm.allergens_unknown}
                      onChange={(e) =>
                        setOfferForm((prev) => ({
                          ...prev,
                          allergens_unknown: e.target.checked,
                          selected_allergens: e.target.checked ? [] : prev.selected_allergens,
                          custom_allergen: e.target.checked ? '' : prev.custom_allergen,
                        }))
                      }
                      className="accent-amber-600"
                    />
                    <span>{isAr ? 'غير معروف / لم يتم التحقق' : 'Unknown / Not Verified'}</span>
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  {COMMON_ALLERGENS.map((alg) => {
                    const active = offerForm.selected_allergens.includes(alg.value);
                    return (
                      <button
                        key={alg.value}
                        type="button"
                        onClick={() => toggleAllergen(alg.value)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#166534] text-white border-[#166534]'
                            : 'bg-white dark:bg-[#121B15] border-[#E3E7DF] dark:border-[#223026] text-[#4B574E] dark:text-[#B7C4BA]'
                        }`}
                      >
                        {isAr ? alg.ar : alg.en}
                      </button>
                    );
                  })}
                </div>

                {!offerForm.allergens_unknown && (
                  <input
                    type="text"
                    value={offerForm.custom_allergen}
                    onChange={(e) => setOfferForm({ ...offerForm, custom_allergen: e.target.value })}
                    placeholder={isAr ? 'مسببات حساسية أخرى (اختياري، مثل: الكبريتات أو اللوز)' : 'Other allergens (optional)'}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">{isAr ? 'صورة الطعام' : 'Food Photo'}</label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-16 h-12 rounded-lg overflow-hidden border border-[#E3E7DF] dark:border-[#223026] shrink-0">
                    <ResilientImage src={offerForm.photo_url} alt={offerForm.food_name_ar || 'Food'} className="w-full h-full object-cover" />
                  </div>
                  <select
                    value={PRESET_IMAGES.some((p) => p.url === offerForm.photo_url) ? offerForm.photo_url : ''}
                    onChange={(e) => e.target.value && setOfferForm({ ...offerForm, photo_url: e.target.value })}
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  >
                    {PRESET_IMAGES.map((img) => (
                      <option key={img.url} value={img.url}>{img.label}</option>
                    ))}
                  </select>
                  <label className="px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isAr ? 'رفع صورة' : 'Upload Photo'}</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#4B574E] dark:text-[#B7C4BA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={offerForm.safety_confirmed}
                  onChange={(e) => setOfferForm({ ...offerForm, safety_confirmed: e.target.checked })}
                  className="mt-0.5 accent-[#166534]"
                />
                <span>
                  {isAr
                    ? 'أُقر بأن الطعام نظيف وصالح للاستهلاك ومحفوظ وفق الاشتراطات الصحية المحددة وموضح به مسببات الحساسية بدقة.'
                    : 'I confirm this surplus food is clean, safe for consumption, properly stored, and allergens are accurately disclosed.'}
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPublishOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={publishBusy}
                  className="px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {publishBusy ? t.common.loading : isAr ? 'نشر الفائض' : 'Publish Surplus'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CHARITY REQUEST FOOD (Charity Only, Shows Allergens Before Submit) */}
      {requestOffer && user?.role === 'beneficiary' && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold font-display">
                {isAr ? 'تقديم طلب للحصول على الطعام' : 'Submit Food Request'}
              </h2>
              <button type="button" onClick={() => setRequestOffer(null)} className="p-1 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] text-xs space-y-1.5">
              <div className="font-bold text-sm">{isAr ? requestOffer.food_name_ar : requestOffer.food_name}</div>
              <div className="text-[#6E7B71] dark:text-[#859489]">
                {isAr ? requestOffer.donor_name_ar : requestOffer.donor_name} · {isAr ? 'المتاح:' : 'Available:'}{' '}
                <span className="font-mono font-bold text-[#166534] dark:text-emerald-400">
                  {requestOffer.available_meals}
                </span>
              </div>
              <div className="text-[#4B574E] dark:text-[#B7C4BA]">
                <strong>{isAr ? 'موقع الاستلام:' : 'Pickup:'}</strong> {requestOffer.pickup_address}
              </div>
              <div className="text-[#4B574E] dark:text-[#B7C4BA]">
                <strong>{isAr ? 'آخر موعد آمن:' : 'Deadline:'}</strong>{' '}
                <span className="font-mono">{new Date(requestOffer.pickup_deadline).toLocaleString()}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
              <div>
                <div className="font-bold">{isAr ? 'تنبيه مسببات الحساسية قبل الطلب:' : 'Allergen Disclosure:'}</div>
                <div>{requestOffer.allergens}</div>
              </div>
            </div>

            <form onSubmit={handleSubmitRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {isAr ? `الكمية المطلوبة (الحد الأقصى ${requestOffer.available_meals})` : `Requested Quantity (Max ${requestOffer.available_meals})`}
                </label>
                <input
                  type="number"
                  min={1}
                  max={requestOffer.available_meals}
                  required
                  value={requestQty}
                  onChange={(e) => setRequestQty(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                />
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestNeedsVol}
                  onChange={(e) => setRequestNeedsVol(e.target.checked)}
                  className="accent-[#166534]"
                />
                <span>{isAr ? 'طلب مساعدة متطوع في التوصيل (اختياري)' : 'Request volunteer delivery support (optional)'}</span>
              </label>

              <div>
                <label className="block text-xs font-medium mb-1.5">{isAr ? 'ملاحظات لتنسيق الاستلام' : 'Pickup Coordination Notes'}</label>
                <input
                  type="text"
                  value={requestNotes}
                  onChange={(e) => setRequestNotes(e.target.value)}
                  placeholder={isAr ? 'مثال: سنرسل سيارة الجمعية الساعة ٥ مساءً' : 'e.g. Charity van arrives at 5:00 PM'}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRequestOffer(null)}
                  className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={requestBusy}
                  className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {requestBusy ? t.common.loading : isAr ? 'إرسال الطلب للمنشأة' : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: EMOJI-ONLY CHARITY EVALUATION (Appears ONLY After Two-Party Confirmation) */}
      {evalTarget && user?.role === 'beneficiary' && evalTarget.both_confirmed && !evalTarget.evaluated && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-5 my-4 sm:my-8">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold font-display">
                {isAr ? 'تقييم المنشأة بعد تأكيد التسليم والاستلام' : 'Evaluate Establishment After Confirmed Receipt'}
              </h2>
              <button type="button" onClick={() => setEvalTarget(null)} className="p-1 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] text-xs space-y-1">
              <div className="font-bold text-sm">{isAr ? evalTarget.donor_name_ar : evalTarget.donor_name}</div>
              <div className="text-[#6E7B71] dark:text-[#859489]">
                {isAr ? evalTarget.food_name_ar : evalTarget.food_name} · {evalTarget.order_code}
              </div>
            </div>

            <form onSubmit={handleSubmitEvaluation} className="space-y-4">
              {(
                [
                  { key: 'food_condition' as const, ar: '١. كيف كانت حالة الطعام وجودته؟', en: '1. How was food condition & quality?' },
                  { key: 'packaging_quality' as const, ar: '٢. كيف كان التغليف؟', en: '2. How was the packaging?' },
                  { key: 'timeliness' as const, ar: '٣. كيف كان الالتزام بموعد التسليم؟', en: '3. How was delivery punctuality?' },
                ] as const
              ).map((qItem) => (
                <div key={qItem.key} className="p-3 rounded-xl border border-[#E3E7DF] dark:border-[#223026] space-y-2.5">
                  <div className="text-xs sm:text-sm font-semibold">{isAr ? qItem.ar : qItem.en}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {QUALITATIVE_OPTIONS.map((opt) => {
                      const active = evalForm[qItem.key] === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setEvalForm((prev) => ({ ...prev, [qItem.key]: opt.value }))}
                          className={`px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#166534] text-white border-[#166534]'
                              : 'bg-[#F7F8F5] dark:bg-[#0B110D] border-[#E3E7DF] dark:border-[#223026] text-[#4B574E] dark:text-[#B7C4BA]'
                          }`}
                        >
                          <span className="text-base leading-none">{opt.emoji}</span>
                          <span>{isAr ? opt.ar : opt.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="p-3 rounded-xl border border-[#E3E7DF] dark:border-[#223026] space-y-2.5">
                <div className="text-xs sm:text-sm font-semibold">
                  {isAr ? '٤. هل كانت الكمية مطابقة للكمية المتفق عليها؟' : '4. Did the quantity match what was agreed?'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {QUANTITY_MATCH_OPTIONS.map((opt) => {
                    const active = evalForm.quantity_match === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setEvalForm((prev) => ({ ...prev, quantity_match: opt.value }))}
                        className={`px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#166534] text-white border-[#166534]'
                            : 'bg-[#F7F8F5] dark:bg-[#0B110D] border-[#E3E7DF] dark:border-[#223026] text-[#4B574E] dark:text-[#B7C4BA]'
                        }`}
                      >
                        <span>{opt.emoji}</span>
                        <span>{isAr ? opt.ar : opt.en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {isAr ? '٥. رسالة شكر أو ملاحظة للمنشأة (اختياري)' : '5. Optional Thank-You Message or Note'}
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={evalForm.thank_you_message}
                  onChange={(e) => setEvalForm({ ...evalForm, thank_you_message: e.target.value })}
                  placeholder={isAr ? '«شكرًا لكم على مساهمتكم في إنقاذ النعمة، وجزاكم الله خيرًا»' : 'Thank you for helping rescue food blessings...'}
                  className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                />
              </div>

              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
                {isAr
                  ? 'تنبيه: هذا التقييم يعكس تجربة الجمعية بعد الاستلام فقط، ولا يُعد اعتمادًا رسميًا لسلامة الغذاء، ولا يمكن تكراره لنفس الاستلام.'
                  : 'Notice: This evaluation reflects post-receipt feedback only, is not an official food safety certificate, and cannot be repeated.'}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEvalTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={evalBusy}
                  className="px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {evalBusy ? t.common.loading : isAr ? 'إرسال التقييم والشكر' : 'Submit Evaluation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function DonationDetailsPage() {
  const { lang, user, t, pageParam, navigate, apiFetch, notifyToast } = useApp();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [matches, setMatches] = useState<SmartMatchRecommendation[]>([]);
  const [splitPlan, setSplitPlan] = useState<
    { beneficiary_id: number; organization_name: string; organization_name_ar: string; allocated_meals: number }[]
  >([]);
  const [requestedMeals, setRequestedMeals] = useState(40);
  const [needsVolunteer, setNeedsVolunteer] = useState(true);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const id = pageParam || '1';

  useEffect(() => {
    setLoading(true);
    apiFetch<{ donation: Donation; matches: SmartMatchRecommendation[]; split_plan: any[] }>(`/api/donations/${id}`)
      .then((res) => {
        setDonation(res.donation);
        setMatches(res.matches);
        setSplitPlan(res.split_plan || []);
        setRequestedMeals(Math.min(60, Math.max(1, res.donation.available_meals)));
      })
      .catch((err) => notifyToast('error', err.message))
      .finally(() => setLoading(false));
  }, [id, apiFetch, notifyToast]);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donation) return;
    setSubmitting(true);
    try {
      await apiFetch('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          donation_id: donation.id,
          requested_meals: requestedMeals,
          needs_volunteer: needsVolunteer,
          notes,
        }),
      });
      notifyToast(
        'success',
        lang === 'ar' ? 'تم إرسال طلب الاستلام للجهة المانحة بنجاح!' : 'Allocation request submitted to donor!'
      );
      navigate('requests');
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="max-w-[1100px] mx-auto px-4 py-12 text-sm">{t.common.loading}</div>;
  }

  if (!donation) {
    return (
      <div className="max-w-[1100px] mx-auto px-4 py-12 text-center">
        <p className="text-sm">{t.common.noData}</p>
        <button type="button" onClick={() => navigate('browse')} className="mt-4 underline text-sm cursor-pointer">
          {t.common.back}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={() => navigate('browse')}
        className="text-sm font-medium text-[#4B574E] dark:text-[#B7C4BA] hover:underline cursor-pointer"
      >
        ← {t.nav.donations}
      </button>

      {donation.is_sample === 1 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
          <span>
            {lang === 'ar'
              ? 'بيانات تجريبية للعرض التوضيحي: هذا العرض مضاف لتوضيح طريقة عمل المنصة فقط وليس عرضًا حقيقيًا.'
              : 'Sample Demo Listing: This entry illustrates NAMAA workflows and is not a real active offer.'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Details */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] overflow-hidden">
            <div className="aspect-[16/9] w-full overflow-hidden">
              <ResilientImage
                src={donation.photo_url}
                alt={lang === 'ar' ? donation.food_name_ar : donation.food_name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6">
              <div className="text-xs text-[#6E7B71] dark:text-[#859489] flex flex-wrap gap-2">
                <span>{tLabel(CATEGORY_LABELS, donation.category, lang)}</span>
                <span>·</span>
                <span>{tLabel(CITY_LABELS, donation.city, lang)} ({donation.district})</span>
                <span>·</span>
                <span>{tLabel(STORAGE_LABELS, donation.storage_requirement, lang)}</span>
              </div>
              <h1 className="mt-2 text-2xl font-bold font-display">
                {lang === 'ar' ? donation.food_name_ar : donation.food_name}
              </h1>
              {donation.partner_id && (
                <p className="mt-1.5 text-xs font-medium text-[#166534] dark:text-emerald-400">
                  {lang === 'ar' ? donation.partner_name_ar : donation.partner_name} ·{' '}
                  {lang === 'ar' ? donation.branch_name_ar : donation.branch_name} ·{' '}
                  {lang === 'ar' ? 'شريك تجاري مستهدف' : 'Targeted Commercial Partner'}
                </p>
              )}
              <p className="mt-3 text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
                {lang === 'ar' ? donation.description_ar : donation.description}
              </p>

              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[#E3E7DF] dark:border-[#223026] text-sm">
                <div>
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'المتوفر حالياً' : 'Available Meals'}</div>
                  <div className="font-mono font-bold text-lg text-[#166534] dark:text-emerald-400">
                    {donation.available_meals} / {donation.quantity_meals}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'السعر / الوحدة' : 'Unit Value'}</div>
                  <div className="font-mono font-semibold text-lg">
                    {donation.unit_price_sar && donation.unit_price_sar > 0
                      ? `${donation.unit_price_sar.toFixed(2)} ${lang === 'ar' ? 'ر.س' : 'SAR'}`
                      : lang === 'ar'
                      ? 'مجاني'
                      : 'Free'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'الوزن التقديري' : 'Est. Weight'}</div>
                  <div className="font-mono font-semibold text-lg">{donation.estimated_weight_kg} {t.common.kg}</div>
                </div>
                <div>
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">{lang === 'ar' ? 'رصيد المانح' : 'Donor Trust Score'}</div>
                  <div className="font-mono font-semibold text-lg">{donation.donor_score}/100</div>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-[#E3E7DF] dark:border-[#223026] space-y-2.5 text-sm">
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-[#6E7B71] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium">{lang === 'ar' ? 'وقت التحضير:' : 'Prepared:'}</span>{' '}
                    <span className="font-mono text-xs">{new Date(donation.prepared_at).toLocaleString()}</span>
                    {' · '}
                    <span className="font-medium">{lang === 'ar' ? 'آخر موعد للاستلام:' : 'Pickup Deadline:'}</span>{' '}
                    <span className="font-mono text-xs">{new Date(donation.pickup_deadline).toLocaleString()}</span>
                  </div>
                </div>
                <div>
                  <span className="font-medium">{lang === 'ar' ? 'التغليف:' : 'Packaging:'}</span>{' '}
                  <span className="text-[#4B574E] dark:text-[#B7C4BA]">{donation.packaging_details}</span>
                </div>
                <div>
                  <span className="font-medium">{lang === 'ar' ? 'المكونات:' : 'Ingredients:'}</span>{' '}
                  <span className="text-[#4B574E] dark:text-[#B7C4BA]">{donation.ingredients}</span>
                </div>
                <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    <span className="font-medium">{lang === 'ar' ? 'مسببات الحساسية:' : 'Allergens:'}</span> {donation.allergens}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[#166534] dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'ar' ? 'تم إقرار الالتزام باشتراطات سلامة الغذاء' : 'Donor safety & hygiene checklist verified'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Request Form & Smart Matching */}
        <div className="lg:col-span-5 space-y-6">
          {/* Request Allocation Card */}
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6">
            <h2 className="text-lg font-bold font-display">
              {lang === 'ar' ? 'طلب استلام أو حجز جزئي' : 'Request Food Allocation'}
            </h2>
            {donation.status === 'expired' || Date.parse(donation.pickup_deadline) <= Date.now() ? (
              <p className="mt-2 text-sm text-red-700 dark:text-red-300">
                {lang === 'ar' ? 'انتهت مهلة الاستلام الآمن لهذا العرض ولا يمكن تقديم طلب عليه.' : 'Pickup deadline for this offer has expired.'}
              </p>
            ) : donation.available_meals <= 0 ? (
              <p className="mt-2 text-sm text-[#6E7B71]">
                {lang === 'ar' ? 'تم تخصيص كامل الكمية المتاحة لهذا التبرع.' : 'All meals in this listing have been allocated.'}
              </p>
            ) : !user ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                  {lang === 'ar' ? 'سجّل الدخول كجمعية مستفيدة لإرسال طلب استلام.' : 'Sign in as a verified beneficiary organization to request meals.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="w-full py-2.5 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
                >
                  {t.nav.login}
                </button>
              </div>
            ) : user.role !== 'beneficiary' && user.role !== 'admin' ? (
              <p className="mt-2 text-xs text-[#6E7B71]">
                {lang === 'ar'
                  ? 'طلبات الاستلام متاحة لحسابات الجمعيات المستفيدة الموثقة.'
                  : 'Allocation requests are submitted by verified beneficiary organization accounts.'}
              </p>
            ) : (
              <form onSubmit={handleRequestSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    {lang === 'ar' ? `عدد الوجبات المطلوبة (الحد الأقصى ${donation.available_meals})` : `Requested Meals (Max ${donation.available_meals})`}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={donation.available_meals}
                    required
                    value={requestedMeals}
                    onChange={(e) => setRequestedMeals(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={needsVolunteer}
                    onChange={(e) => setNeedsVolunteer(e.target.checked)}
                    className="accent-[#166534]"
                  />
                  <span>
                    {lang === 'ar' ? 'طلب توصيل عبر سفير نماء المتطوع' : 'Request NAMAA Ambassador volunteer delivery'}
                  </span>
                </label>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'ملاحظات للجهة المانحة' : 'Notes for Donor'}</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={lang === 'ar' ? 'مثال: متوافق مع احتياج اليوم...' : 'e.g. Matches Today’s Need for 60 evening meals'}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer"
                >
                  {submitting ? '...' : lang === 'ar' ? 'إرسال طلب الاستلام' : 'Submit Allocation Request'}
                </button>
              </form>
            )}
          </div>

          {/* Smart Matching & Split Allocation Engine */}
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
              <h2 className="text-base font-bold font-display">
                {lang === 'ar' ? 'توصيات المطابقة الذكية والتقسيم' : 'Smart Matching & Split Plan'}
              </h2>
            </div>

            {splitPlan.length > 1 && (
              <div className="p-3.5 rounded-lg bg-[#EFF2EC] dark:bg-[#19251D] text-xs space-y-1.5">
                <div className="font-semibold text-[#166534] dark:text-emerald-400">
                  {lang === 'ar' ? 'خطة تقسيم ذكية مقترحة:' : 'Recommended Smart Split Allocation:'}
                </div>
                {splitPlan.map((sp) => (
                  <div key={sp.beneficiary_id} className="flex justify-between gap-2">
                    <span>{lang === 'ar' ? sp.organization_name_ar : sp.organization_name}</span>
                    <span className="font-mono font-semibold">{sp.allocated_meals} {t.common.meals}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3">
              {matches.length === 0 ? (
                <p className="text-xs text-[#6E7B71]">
                  {lang === 'ar' ? 'تم استلام طلبات من الجمعيات المطابقة.' : 'All top matched charities have active requests.'}
                </p>
              ) : (
                matches.slice(0, 4).map((m) => (
                  <div
                    key={m.beneficiary_id}
                    className="p-3.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {lang === 'ar' ? m.organization_name_ar : m.organization_name}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#166534] dark:text-emerald-400">
                        {m.match_score}%
                      </span>
                    </div>
                    <div className="text-xs text-[#6E7B71] dark:text-[#859489] flex flex-wrap gap-1.5">
                      <span>{m.city} ({m.district})</span>
                      <span>·</span>
                      <span className="font-mono">{m.distance_km} km</span>
                      <span>·</span>
                      <span className="font-mono">{lang === 'ar' ? `موصى به: ${m.recommended_meals} وجبة` : `Suggested: ${m.recommended_meals} meals`}</span>
                    </div>
                    <ul className="text-xs text-[#4B574E] dark:text-[#B7C4BA] list-disc list-inside">
                      {(lang === 'ar' ? m.reasons_ar : m.reasons).slice(0, 2).map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
