import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  HeartHandshake,
  Plus,
  CheckCircle2,
  XCircle,
  Split,
  Building2,
  Store,
  UtensilsCrossed,
  Hotel,
  Croissant,
  MapPin,
  ShieldCheck,
  Star,
  Award,
  ArrowLeft,
  ArrowRight,
  Clock,
  X,
  MessageSquareText,
  Search,
  Trophy,
  CalendarDays,
  ChefHat,
  Check,
  Sparkles,
  Lock,
  FileCheck2,
  Layers,
  Camera,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type {
  DonationRequest,
  FoodCategory,
  NeedsDemoCharitySummary,
  NeedsDemoRestaurantProfile,
  NeedsQualitativeRatingChoice,
  NeedsQuantityMatchChoice,
  NeedsWorkflowHubResponse,
  NeedsWorkflowOffer,
  NeedsWorkflowRating,
  NeedsWorkflowRequest,
  NeedsWorkflowStage,
} from '../shared/types.ts';
import { CATEGORY_LABELS, CITY_LABELS, tLabel } from '../i18n/translations.ts';

const QUALITY_CHOICES: {
  value: NeedsQualitativeRatingChoice;
  labelAr: string;
  labelEn: string;
}[] = [
  { value: 'excellent', labelAr: 'ممتاز', labelEn: 'Excellent' },
  { value: 'good', labelAr: 'جيد', labelEn: 'Good' },
  { value: 'needs_improvement', labelAr: 'يحتاج تحسين', labelEn: 'Needs Improvement' },
];

const QUANTITY_MATCH_CHOICES: {
  value: NeedsQuantityMatchChoice;
  labelAr: string;
  labelEn: string;
}[] = [
  { value: 'yes', labelAr: 'نعم', labelEn: 'Yes' },
  { value: 'somewhat', labelAr: 'إلى حد ما', labelEn: 'Somewhat' },
  { value: 'no', labelAr: 'لا', labelEn: 'No' },
];

function getQualityChoiceLabel(
  val: NeedsQualitativeRatingChoice | '',
  lang: 'ar' | 'en'
): string {
  const found = QUALITY_CHOICES.find((c) => c.value === val);
  return found ? (lang === 'ar' ? found.labelAr : found.labelEn) : '—';
}

function getQuantityChoiceLabel(
  val: NeedsQuantityMatchChoice | '',
  lang: 'ar' | 'en'
): string {
  const found = QUANTITY_MATCH_CHOICES.find((c) => c.value === val);
  return found ? (lang === 'ar' ? found.labelAr : found.labelEn) : '—';
}

function getQualitativeBadgeClass(
  val: NeedsQualitativeRatingChoice | NeedsQuantityMatchChoice | ''
): string {
  if (val === 'excellent' || val === 'yes') {
    return 'bg-[#166534]/12 text-[#166534] dark:bg-emerald-500/15 dark:text-emerald-300 border-[#166534]/30 dark:border-emerald-500/30';
  }
  if (val === 'good' || val === 'somewhat') {
    return 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30';
  }
  if (val === 'needs_improvement' || val === 'no') {
    return 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30';
  }
  return 'bg-[#EFF2EC] text-[#4B574E] dark:bg-[#19251D] dark:text-[#B7C4BA] border-[#DCE2D7] dark:border-[#26362B]';
}

function isSafeDisplayPhotoUrl(url: string): boolean {
  if (!url) return false;
  return (
    (url.startsWith('/src/assets/images/') && !url.includes('..')) ||
    /^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/i.test(url)
  );
}

function QualitativeFeedbackDetails({
  rating,
  lang,
  compact = false,
}: {
  rating: NeedsWorkflowRating;
  lang: 'ar' | 'en';
  compact?: boolean;
}) {
  const hasQualitative = Boolean(
    rating.food_quality_choice ||
      rating.packaging_choice ||
      rating.punctuality_choice ||
      rating.quantity_match_choice
  );
  const safePhoto = isSafeDisplayPhotoUrl(rating.thank_you_photo_url)
    ? rating.thank_you_photo_url
    : '';

  return (
    <div className="space-y-2.5">
      {hasQualitative && (
        <div
          className={`grid gap-2 ${
            compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
          }`}
        >
          <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] px-3 py-2 space-y-1">
            <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
              {lang === 'ar' ? 'جودة الطعام' : 'Food Quality'}
            </div>
            <span
              className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${getQualitativeBadgeClass(
                rating.food_quality_choice
              )}`}
            >
              {getQualityChoiceLabel(rating.food_quality_choice, lang)}
            </span>
          </div>

          <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] px-3 py-2 space-y-1">
            <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
              {lang === 'ar' ? 'تغليف الطعام' : 'Food Packaging'}
            </div>
            <span
              className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${getQualitativeBadgeClass(
                rating.packaging_choice
              )}`}
            >
              {getQualityChoiceLabel(rating.packaging_choice, lang)}
            </span>
          </div>

          <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] px-3 py-2 space-y-1">
            <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
              {lang === 'ar' ? 'الالتزام بموعد التسليم' : 'Delivery Punctuality'}
            </div>
            <span
              className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${getQualitativeBadgeClass(
                rating.punctuality_choice
              )}`}
            >
              {getQualityChoiceLabel(rating.punctuality_choice, lang)}
            </span>
          </div>

          <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] px-3 py-2 space-y-1">
            <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
              {lang === 'ar' ? 'الكمية مطابقة للطلب' : 'Quantity Matches Request'}
            </div>
            <span
              className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${getQualitativeBadgeClass(
                rating.quantity_match_choice
              )}`}
            >
              {getQuantityChoiceLabel(rating.quantity_match_choice, lang)}
            </span>
          </div>
        </div>
      )}

      {rating.comment && (
        <div className="rounded-lg bg-white dark:bg-[#121B15] border border-[#E3E7DF] dark:border-[#223026] px-3.5 py-2.5 text-xs sm:text-sm text-[#111812] dark:text-[#F1F5F2]">
          <span className="font-semibold text-[#166534] dark:text-emerald-400">
            {lang === 'ar' ? 'رسالة شكر للمنشأة: ' : 'Thank-you message: '}
          </span>
          «{rating.comment}»
        </div>
      )}

      {safePhoto && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-[#166534] dark:text-emerald-400">
            {lang === 'ar' ? 'صورة شكر مرفقة من الجمعية للمنشأة:' : 'Attached Thank-You Photo:'}
          </div>
          <img
            src={safePhoto}
            alt={
              lang === 'ar'
                ? `صورة شكر من ${rating.charity_name_ar} إلى ${rating.restaurant_name_ar}`
                : `Thank-you photo from ${rating.charity_name_en}`
            }
            className={`rounded-xl border border-[#E3E7DF] dark:border-[#223026] object-cover bg-white dark:bg-[#121B15] ${
              compact ? 'h-28 w-44' : 'max-h-60 w-full sm:w-72'
            }`}
          />
        </div>
      )}
    </div>
  );
}

function CharityEmblem({ nameAr, logoCode }: { nameAr: string; logoCode?: string }) {
  const shortWord = useMemo(() => {
    if (logoCode) return logoCode.slice(0, 3);
    const cleaned = nameAr
      .replace(/جمعية|مؤسسة|مطبخ|دار|الخيرية/g, '')
      .trim()
      .split(/\s+/)[0];
    return cleaned ? cleaned.slice(0, 3) : 'نماء';
  }, [nameAr, logoCode]);

  return (
    <div className="w-12 h-12 rounded-xl border border-[#DCE2D7] dark:border-[#26362B] bg-[#EFF2EC] dark:bg-[#19251D] text-[#166534] dark:text-emerald-400 flex flex-col items-center justify-center shrink-0">
      <Building2 className="w-5 h-5" />
      <span className="text-[9px] font-bold leading-none mt-0.5 tracking-tight">{shortWord}</span>
    </div>
  );
}

function RestaurantEmblem({
  category,
  logoCode,
}: {
  category: NeedsDemoRestaurantProfile['category'];
  logoCode?: string;
}) {
  const cls =
    'w-12 h-12 rounded-xl border border-[#DCE2D7] dark:border-[#26362B] bg-[#EFF2EC] dark:bg-[#19251D] text-[#166534] dark:text-emerald-400 flex flex-col items-center justify-center shrink-0';
  const Icon =
    category === 'retail'
      ? Store
      : category === 'hotel'
      ? Hotel
      : category === 'bakery'
      ? Croissant
      : UtensilsCrossed;
  return (
    <div className={cls}>
      <Icon className="w-5 h-5" />
      {logoCode && (
        <span className="text-[8px] font-mono font-bold leading-none mt-0.5">{logoCode}</span>
      )}
    </div>
  );
}

function categoryBadgeText(cat: NeedsDemoRestaurantProfile['category'], lang: 'ar' | 'en'): string {
  if (cat === 'retail') return lang === 'ar' ? 'سوق وشريك تجاري' : 'Partner Market';
  if (cat === 'bakery') return lang === 'ar' ? 'مخبز ومنتجات مخبوزة' : 'Bakery';
  if (cat === 'hotel') return lang === 'ar' ? 'فندق وضيافة' : 'Hotel & Hospitality';
  return lang === 'ar' ? 'مطعم مشارك' : 'Participating Restaurant';
}

function stageBadgeMeta(stage: NeedsWorkflowStage, stageNumber: number, lang: 'ar' | 'en') {
  if (stage === 'closed_archived' || stage === 'charity_rated') {
    return {
      cls: 'bg-[#166534]/12 text-[#166534] dark:bg-emerald-500/15 dark:text-emerald-400 border-[#166534]/30 dark:border-emerald-500/30',
      shortAr: stage === 'closed_archived' ? 'مغلق ومضاف لسجل الإنجازات' : 'تم التقييم',
      shortEn: stage === 'closed_archived' ? 'Closed & Archived' : 'Rated',
    };
  }
  if (stage === 'charity_received') {
    return {
      cls: 'bg-emerald-500/15 text-[#166534] dark:text-emerald-300 border-emerald-500/35',
      shortAr: 'تم الاستلام · جاهز للتقييم',
      shortEn: 'Received · Ready to Rate',
    };
  }
  if (stage === 'offer_approved' || stage === 'in_progress' || stage === 'restaurant_delivered') {
    return {
      cls: 'bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-500/30',
      shortAr:
        stage === 'offer_approved'
          ? 'تمت الموافقة على المطعم'
          : stage === 'in_progress'
          ? 'قيد التنفيذ'
          : 'المطعم أكد التسليم',
      shortEn:
        stage === 'offer_approved'
          ? 'Approved'
          : stage === 'in_progress'
          ? 'In Progress'
          : 'Delivered by Restaurant',
    };
  }
  if (stage === 'awaiting_approval' || stage === 'offer_submitted') {
    return {
      cls: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30',
      shortAr: 'بانتظار موافقة الجمعية',
      shortEn: 'Awaiting Charity Approval',
    };
  }
  return {
    cls: 'bg-[#EFF2EC] text-[#4B574E] dark:bg-[#19251D] dark:text-[#B7C4BA] border-[#DCE2D7] dark:border-[#26362B]',
    shortAr: lang === 'ar' ? `المرحلة ${stageNumber}/9 · بانتظار عروض المطاعم` : 'Published · Open for Offers',
    shortEn: 'Open for Restaurant Offers',
  };
}

function StarDisplay({ stars }: { stars: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={`${stars} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`w-3.5 h-3.5 ${
            n <= Math.round(stars)
              ? 'fill-amber-400 text-amber-500'
              : 'text-[#D0D7CE] dark:text-[#2D3D31]'
          }`}
        />
      ))}
    </span>
  );
}

function formatShortTimestamp(ts: string, lang: 'ar' | 'en'): string {
  if (!ts) return '—';
  const normalized = ts.includes('T') ? ts : ts.replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return ts;
  return date.toLocaleString(lang === 'ar' ? 'ar-SA' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function PublishNeedModal({
  charities,
  initialCharityId,
  lang,
  onClose,
  onSubmitted,
  initialForm,
}: {
  charities: NeedsDemoCharitySummary[];
  initialCharityId: number;
  lang: 'ar' | 'en';
  onClose: () => void;
  onSubmitted: (newId?: number) => void;
  initialForm?: {
    food_type_ar?: string;
    category?: FoodCategory;
    quantity_meals?: number;
    notes?: string;
  };
}) {
  const { apiFetch, notifyToast } = useApp();
  const [charityId, setCharityId] = useState<number>(initialCharityId || charities[0]?.id || 1);
  const [foodTypeAr, setFoodTypeAr] = useState(initialForm?.food_type_ar || '');
  const [category, setCategory] = useState<FoodCategory>(initialForm?.category || 'cooked_meals');
  const [quantityMeals, setQuantityMeals] = useState<number>(initialForm?.quantity_meals || 80);
  const [neededDate, setNeededDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState(initialForm?.notes || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ id: number; request_code: string }>(
        '/api/needs/workflow/requests',
        {
          method: 'POST',
          body: JSON.stringify({
            charity_id: charityId,
            food_type_ar: foodTypeAr,
            food_type: foodTypeAr,
            category,
            quantity_meals: quantityMeals,
            needed_date: neededDate,
            notes,
          }),
        }
      );
      notifyToast(
        'success',
        lang === 'ar'
          ? `تم نشر الاحتياج (${res.request_code}) في المرحلة ١ بنجاح`
          : `Need (${res.request_code}) published in Stage 1`
      );
      onSubmitted(res.id);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to publish need');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
              {lang === 'ar' ? 'المرحلة ١ · نشر احتياج جديد للجمعية' : 'Stage 1 · Publish New Need'}
            </p>
            <h3 className="text-lg font-bold font-display mt-0.5">
              {lang === 'ar' ? 'نشر طلب احتياج غذائي تجريبي' : 'Publish Demo Food Need'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
              {lang === 'ar' ? 'الجمعية الخيرية' : 'Charity Organization'}
            </label>
            <select
              value={charityId}
              onChange={(e) => setCharityId(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            >
              {charities.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ar' ? `${c.name_ar} – ${tLabel(CITY_LABELS, c.city, 'ar')}` : c.name_en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
              {lang === 'ar' ? 'نوع الطعام والوجبات المطلوبة' : 'Needed Food Type'}
            </label>
            <input
              type="text"
              required
              value={foodTypeAr}
              onChange={(e) => setFoodTypeAr(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: وجبات غداء ساخنة متكاملة' : 'e.g., Hot balanced lunch meals'}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
                {lang === 'ar' ? 'التصنيف' : 'Category'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FoodCategory)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs sm:text-sm"
              >
                {Object.keys(CATEGORY_LABELS).map((catKey) => (
                  <option key={catKey} value={catKey}>
                    {tLabel(CATEGORY_LABELS, catKey, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
                {lang === 'ar' ? 'الكمية (وجبة)' : 'Quantity (meals)'}
              </label>
              <input
                type="number"
                min={5}
                max={5000}
                required
                value={quantityMeals}
                onChange={(e) => setQuantityMeals(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
                {lang === 'ar' ? 'تاريخ الاحتياج' : 'Needed Date'}
              </label>
              <input
                type="date"
                required
                value={neededDate}
                onChange={(e) => setNeededDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
              {lang === 'ar' ? 'ملاحظات التعبئة والتسليم (اختياري)' : 'Packaging & Delivery Notes'}
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'مثال: يفضل التغليف الفردي المحكم قبل الساعة ٥ مساءً'
                  : 'e.g., Individual sealed meal boxes preferred before 5 PM'
              }
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs sm:text-sm"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-sm cursor-pointer"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[40px] px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {submitting ? '...' : lang === 'ar' ? 'نشر الاحتياج' : 'Publish Need'}
          </button>
        </div>
      </form>
    </div>
  );
}

function SubmitOfferModal({
  request,
  restaurants,
  selectedRestaurantId,
  lang,
  onClose,
  onSubmitted,
}: {
  request: NeedsWorkflowRequest;
  restaurants: NeedsDemoRestaurantProfile[];
  selectedRestaurantId: number;
  lang: 'ar' | 'en';
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const { apiFetch, notifyToast } = useApp();
  const [restaurantId, setRestaurantId] = useState<number>(
    selectedRestaurantId || restaurants[0]?.id || 1
  );
  const [offeredMeals, setOfferedMeals] = useState<number>(request.quantity_meals);
  const [foodDetails, setFoodDetails] = useState('');
  const [availableAt, setAvailableAt] = useState(
    lang === 'ar' ? 'اليوم الساعة 5:30 مساءً' : 'Today 5:30 PM'
  );
  const [extraNotes, setExtraNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/needs/workflow/requests/${request.id}/offers`, {
        method: 'POST',
        body: JSON.stringify({
          restaurant_id: restaurantId,
          offered_meals: offeredMeals,
          food_details: foodDetails,
          available_at: availableAt,
          extra_notes: extraNotes,
        }),
      });
      notifyToast(
        'success',
        lang === 'ar'
          ? 'تم تقديم العرض للجمعية بنجاح وأصبح بانتظار موافقة الجمعية'
          : 'Offer submitted and now awaiting charity approval'
      );
      onSubmitted();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to submit offer');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
              {lang === 'ar' ? 'المرحلة ٢ · تقديم عرض من المطعم' : 'Stage 2 · Submit Restaurant Offer'}
            </p>
            <h3 className="text-lg font-bold font-display mt-0.5">
              {lang === 'ar' ? request.charity_name_ar : request.charity_name_en}
            </h3>
            <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
              {lang === 'ar' ? request.food_type_ar : request.food_type} ·{' '}
              <span className="font-mono">{request.quantity_meals}</span>{' '}
              {lang === 'ar' ? 'وجبة مطلوبة' : 'meals needed'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
              {lang === 'ar' ? 'اسم المطعم / المنشأة المانحة' : 'Donor Restaurant / Establishment'}
            </label>
            <select
              value={restaurantId}
              onChange={(e) => setRestaurantId(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {lang === 'ar' ? `${r.name_ar} (${tLabel(CITY_LABELS, r.city, 'ar')})` : r.name_en}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
                {lang === 'ar' ? 'عدد الوجبات التي يمكنك توفيرها' : 'Meals Offered'}
              </label>
              <input
                type="number"
                min={5}
                max={5000}
                required
                value={offeredMeals}
                onChange={(e) => setOfferedMeals(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
                {lang === 'ar' ? 'تاريخ ووقت التوفر' : 'Available Date & Time'}
              </label>
              <input
                type="text"
                required
                value={availableAt}
                onChange={(e) => setAvailableAt(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
              {lang === 'ar' ? 'تفاصيل الطعام المقدّم' : 'Food Details'}
            </label>
            <textarea
              rows={2}
              required
              maxLength={300}
              value={foodDetails}
              onChange={(e) => setFoodDetails(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'مثال: كبسة دجاج بالخلطة الخاصة مع سلطة وتمر ومياه معبأة في حافظات حرارية'
                  : 'e.g., Fresh chicken kabsa boxes with salad, dates, and bottled water'
              }
              className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs sm:text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B574E] dark:text-[#B7C4BA] mb-1">
              {lang === 'ar' ? 'ملاحظات إضافية (اختياري)' : 'Extra Notes (Optional)'}
            </label>
            <input
              type="text"
              maxLength={400}
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'مثال: التوصيل عبر سيارة مبردة تابعة للمطعم'
                  : 'e.g., Refrigerated delivery provided by restaurant'
              }
              className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs sm:text-sm"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-sm cursor-pointer"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[40px] px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {submitting ? '...' : lang === 'ar' ? 'تقديم العرض للجمعية' : 'Submit Offer'}
          </button>
        </div>
      </form>
    </div>
  );
}

function WorkflowRatingPanel({
  request,
  lang,
  onSubmitted,
}: {
  request: NeedsWorkflowRequest;
  lang: 'ar' | 'en';
  onSubmitted: () => void;
}) {
  const { apiFetch, notifyToast } = useApp();
  const [foodQuality, setFoodQuality] = useState<NeedsQualitativeRatingChoice | null>(null);
  const [packaging, setPackaging] = useState<NeedsQualitativeRatingChoice | null>(null);
  const [punctuality, setPunctuality] = useState<NeedsQualitativeRatingChoice | null>(null);
  const [quantityMatch, setQuantityMatch] = useState<NeedsQuantityMatchChoice | null>(null);
  const [thankYouPhoto, setThankYouPhoto] = useState<string>('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setPhotoError(
        lang === 'ar'
          ? 'يرجى اختيار صورة بصيغة PNG أو JPG أو WEBP فقط.'
          : 'Please choose a PNG, JPG, or WEBP image.'
      );
      return;
    }
    if (file.size > 1_500_000) {
      setPhotoError(
        lang === 'ar'
          ? 'حجم الصورة كبير جدًا. الحد الأقصى المسموح ١.٥ ميجابايت.'
          : 'Image size must be 1.5MB or smaller.'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setThankYouPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodQuality || !packaging || !punctuality || !quantityMatch) {
      notifyToast(
        'error',
        lang === 'ar'
          ? 'يرجى اختيار إجابة لكل سؤال من الأسئلة الأربعة.'
          : 'Please select an answer for all 4 questions.'
      );
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch(`/api/needs/workflow/requests/${request.id}/rate`, {
        method: 'POST',
        body: JSON.stringify({
          food_quality_choice: foodQuality,
          packaging_choice: packaging,
          punctuality_choice: punctuality,
          quantity_match_choice: quantityMatch,
          thank_you_photo_url: thankYouPhoto,
          comment: comment.trim(),
        }),
      });
      notifyToast(
        'success',
        lang === 'ar'
          ? 'تم حفظ التقييم وصورة الشكر في سجل العملية وإظهارها للمنشأة بنجاح'
          : 'Feedback and thank-you saved to process record and shown to the establishment'
      );
      onSubmitted();
    } catch (err: any) {
      notifyToast('error', err?.message || 'Unable to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  if (request.rating) {
    return (
      <div className="rounded-xl border border-[#166534]/30 dark:border-emerald-500/30 bg-[#166534]/5 dark:bg-emerald-950/25 p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#166534] dark:text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
                {lang === 'ar'
                  ? 'تقييم الاستلام ورسالة الشكر المحفوظة في سجل العملية'
                  : 'Saved Post-Receipt Feedback & Thank-You'}
              </div>
              <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar' ? 'المنشأة المرتبطة بالطلب: ' : 'Linked Establishment: '}
                <strong className="text-[#166534] dark:text-emerald-400">
                  {lang === 'ar' ? request.rating.restaurant_name_ar : request.rating.restaurant_name_en}
                </strong>
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg border border-[#166534]/30 bg-white dark:bg-[#121B15] text-[11px] font-semibold text-[#166534] dark:text-emerald-400">
            {lang === 'ar' ? 'محفوظ في سجل العملية' : 'Saved in Process Record'}
          </span>
        </div>

        <QualitativeFeedbackDetails rating={request.rating} lang={lang} />
      </div>
    );
  }

  if (request.stage !== 'charity_received') {
    return (
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 flex items-center gap-3 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
        <Lock className="w-4 h-4 text-[#6E7B71] shrink-0" />
        <span>
          {lang === 'ar'
            ? 'يظهر نموذج التقييم ورسالة الشكر للجمعية فقط بعد تأكيد استلام الطلب فعليًا في المرحلة السابعة (الجمعية أكدت استلام الطعام).'
            : 'The feedback form appears only after Stage 7 (Charity Confirmed Receipt) is completed.'}
        </span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleRate}
      className="rounded-xl border-2 border-[#166534]/40 dark:border-emerald-500/40 bg-[#166534]/5 dark:bg-emerald-950/20 p-5 sm:p-6 space-y-5"
    >
      <div>
        <div className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
          {lang === 'ar'
            ? 'المرحلة ٨ و ٩ · نموذج تقييم الاستلام بعد تأكيد استلام الطلب'
            : 'Stages 8 & 9 · Post-Receipt Feedback'}
        </div>
        <h3 className="text-base sm:text-lg font-bold font-display mt-0.5">
          {lang === 'ar'
            ? `تقييم الجمعية للطلب المستلم من ${request.approved_offer?.restaurant_name_ar || 'المنشأة'}`
            : `Charity feedback for ${request.approved_offer?.restaurant_name_en || 'Establishment'}`}
        </h3>
        <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-0.5">
          {lang === 'ar'
            ? 'اختر الإجابة المناسبة بالضغط على كل سؤال، ويمكنك إرفاق صورة شكر ورسالة للمنشأة لتُحفظ ضمن سجل العملية.'
            : 'Select an answer for each direct question and optionally attach a thank-you photo and message.'}
        </p>
      </div>

      {/* 4 Direct Clickable Questions (No Stars / No Numeric Ratings) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Q1 */}
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-2.5">
          <div className="text-xs sm:text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar' ? '١. كيف كان الطعام؟' : '1. How was the food?'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUALITY_CHOICES.map((opt) => {
              const active = foodQuality === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFoodQuality(opt.value)}
                  className={`min-h-[40px] px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#166534] bg-[#166534] text-white dark:border-emerald-500 dark:bg-emerald-600'
                      : 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-[#4B574E] dark:text-[#B7C4BA] hover:border-[#166534]/50'
                  }`}
                >
                  {lang === 'ar' ? opt.labelAr : opt.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Q2 */}
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-2.5">
          <div className="text-xs sm:text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar' ? '٢. كيف كان تغليف الطعام؟' : '2. How was the packaging?'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUALITY_CHOICES.map((opt) => {
              const active = packaging === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPackaging(opt.value)}
                  className={`min-h-[40px] px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#166534] bg-[#166534] text-white dark:border-emerald-500 dark:bg-emerald-600'
                      : 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-[#4B574E] dark:text-[#B7C4BA] hover:border-[#166534]/50'
                  }`}
                >
                  {lang === 'ar' ? opt.labelAr : opt.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Q3 */}
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-2.5">
          <div className="text-xs sm:text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar'
              ? '٣. كيف كان الالتزام بموعد التسليم؟'
              : '3. How was delivery punctuality?'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUALITY_CHOICES.map((opt) => {
              const active = punctuality === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPunctuality(opt.value)}
                  className={`min-h-[40px] px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#166534] bg-[#166534] text-white dark:border-emerald-500 dark:bg-emerald-600'
                      : 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-[#4B574E] dark:text-[#B7C4BA] hover:border-[#166534]/50'
                  }`}
                >
                  {lang === 'ar' ? opt.labelAr : opt.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Q4 */}
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-2.5">
          <div className="text-xs sm:text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar'
              ? '٤. هل الكمية مطابقة للطلب؟'
              : '4. Did the quantity match the request?'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUANTITY_MATCH_CHOICES.map((opt) => {
              const active = quantityMatch === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setQuantityMatch(opt.value)}
                  className={`min-h-[40px] px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#166534] bg-[#166534] text-white dark:border-emerald-500 dark:bg-emerald-600'
                      : 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-[#4B574E] dark:text-[#B7C4BA] hover:border-[#166534]/50'
                  }`}
                >
                  {lang === 'ar' ? opt.labelAr : opt.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Optional Thank-You Photo Upload + Thank-You Message */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-2.5">
          <label className="block text-xs sm:text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar'
              ? 'أرفقي صورة شكر للمنشأة (اختياري)'
              : 'Attach a thank-you photo for the establishment (Optional)'}
          </label>
          <p className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
            {lang === 'ar'
              ? 'يمكنك تصوير الوجبات أو التغليف أو اختيار صورة لإرسالها مع رسالة الشكر للمنشأة.'
              : 'Capture or upload a photo of the meals or packaging to include with your thank-you note.'}
          </p>

          {!thankYouPhoto ? (
            <label className="min-h-[76px] rounded-xl border border-dashed border-[#166534]/40 dark:border-emerald-500/40 bg-[#F7F8F5] dark:bg-[#0B110D] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] px-4 py-3 flex items-center justify-center gap-2.5 text-xs font-semibold text-[#166534] dark:text-emerald-400 cursor-pointer transition-colors">
              <Camera className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'ar'
                  ? 'تصوير الوجبات / التغليف أو اختيار صورة'
                  : 'Take photo or choose image'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                capture="environment"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
          ) : (
            <div className="space-y-2">
              <img
                src={thankYouPhoto}
                alt={lang === 'ar' ? 'معاينة صورة الشكر للمنشأة' : 'Thank-you photo preview'}
                className="max-h-44 w-full rounded-xl border border-[#E3E7DF] dark:border-[#223026] object-cover"
              />
              <button
                type="button"
                onClick={() => setThankYouPhoto('')}
                className="min-h-[34px] px-3 py-1 rounded-lg border border-red-300 dark:border-red-800/60 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إزالة الصورة' : 'Remove Photo'}</span>
              </button>
            </div>
          )}

          {photoError && (
            <p className="text-xs text-red-700 dark:text-red-300">{photoError}</p>
          )}
        </div>

        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 space-y-2">
          <label className="block text-xs sm:text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar'
              ? 'رسالة شكر للمنشأة (اختياري)'
              : 'Thank-you message to the establishment (Optional)'}
          </label>
          <textarea
            rows={4}
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'مثال: شكرًا جزيلًا لكم على جودة الوجبات والتغليف النظيف والالتزام بموعد التسليم...'
                : 'e.g., Thank you for the fresh meals, clean packaging, and punctual delivery...'
            }
            className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs sm:text-sm"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="min-h-[42px] px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {submitting
              ? '...'
              : lang === 'ar'
              ? 'حفظ التقييم ورسالة الشكر'
              : 'Save Feedback & Thank-You'}
          </span>
        </button>
      </div>
    </form>
  );
}

export function TodaysNeedsPage() {
  const {
    lang,
    t,
    pageParam,
    navigate,
    apiFetch,
    notifyToast,
    aiNeedDraft,
    setAiNeedDraft,
  } = useApp();

  const [hub, setHub] = useState<NeedsWorkflowHubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    'charities' | 'restaurants' | 'achievements' | 'leaderboard'
  >('charities');
  const [cityFilter, setCityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRestaurantId, setActiveRestaurantId] = useState<number>(1);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [offerModalTarget, setOfferModalTarget] = useState<NeedsWorkflowRequest | null>(null);
  const [aiInitialForm, setAiInitialForm] = useState<{
    food_type_ar?: string;
    category?: FoodCategory;
    quantity_meals?: number;
    notes?: string;
  } | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const ForwardArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    if (!aiNeedDraft) return;
    setAiInitialForm({
      food_type_ar: aiNeedDraft.title_ar || aiNeedDraft.title || '',
      category: (aiNeedDraft.category as FoodCategory) || 'cooked_meals',
      quantity_meals: aiNeedDraft.meals_needed || 80,
      notes: aiNeedDraft.notes || '',
    });
    setShowPublishModal(true);
    setAiNeedDraft(null);
  }, [aiNeedDraft, setAiNeedDraft]);

  const loadHub = useCallback(() => {
    setLoading(true);
    const params = cityFilter !== 'all' && !pageParam ? `?city=${encodeURIComponent(cityFilter)}` : '';
    apiFetch<NeedsWorkflowHubResponse>(`/api/needs/workflow/hub${params}`)
      .then((d) => {
        setHub(d);
        if (d.restaurants.length > 0 && !d.restaurants.some((r) => r.id === activeRestaurantId)) {
          setActiveRestaurantId(d.restaurants[0].id);
        }
      })
      .catch((err) => notifyToast('error', err?.message || 'Unable to load needs workflow'))
      .finally(() => setLoading(false));
  }, [cityFilter, pageParam, apiFetch, notifyToast, activeRestaurantId]);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  const handleRespondOffer = async (offer: NeedsWorkflowOffer, decision: 'approve' | 'reject') => {
    setBusyActionId(`offer-${offer.id}`);
    try {
      await apiFetch(`/api/needs/workflow/offers/${offer.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      notifyToast(
        'success',
        decision === 'approve'
          ? lang === 'ar'
            ? `تمت الموافقة على عرض «${offer.restaurant_name_ar}» بنجاح`
            : `Approved offer from ${offer.restaurant_name_en}`
          : lang === 'ar'
          ? `تم رفض عرض «${offer.restaurant_name_ar}»`
          : `Rejected offer from ${offer.restaurant_name_en}`
      );
      loadHub();
    } catch (err: any) {
      notifyToast('error', err?.message || 'Unable to respond to offer');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAdvanceStage = async (reqItem: NeedsWorkflowRequest) => {
    setBusyActionId(`advance-${reqItem.id}`);
    try {
      const res = await apiFetch<{ stage: NeedsWorkflowStage }>(
        `/api/needs/workflow/requests/${reqItem.id}/advance`,
        { method: 'POST' }
      );
      const nextMsg =
        res.stage === 'in_progress'
          ? lang === 'ar'
            ? 'تم الانتقال إلى المرحلة ٥: الطلب قيد التنفيذ'
            : 'Moved to Stage 5: In Progress'
          : res.stage === 'restaurant_delivered'
          ? lang === 'ar'
            ? 'تم الانتقال إلى المرحلة ٦: المطعم أكد تسليم الطعام'
            : 'Moved to Stage 6: Restaurant Confirmed Delivery'
          : lang === 'ar'
          ? 'تم الانتقال إلى المرحلة ٧: الجمعية أكدت الاستلام وأصبح التقييم متاحًا'
          : 'Moved to Stage 7: Receipt Confirmed — Rating Unlocked';
      notifyToast('success', nextMsg);
      loadHub();
    } catch (err: any) {
      notifyToast('error', err?.message || 'Unable to advance stage');
    } finally {
      setBusyActionId(null);
    }
  };

  // Sub-views resolution via `pageParam` (`request-<id>`, `charity-<id>`, `restaurant-<id>`)
  const selectedRequest: NeedsWorkflowRequest | null = useMemo(() => {
    if (!hub || !pageParam || !pageParam.startsWith('request-')) return null;
    const id = Number(pageParam.replace('request-', ''));
    return hub.requests.find((r) => r.id === id) || null;
  }, [hub, pageParam]);

  const selectedCharity: NeedsDemoCharitySummary | null = useMemo(() => {
    if (!hub || !pageParam || !pageParam.startsWith('charity-')) return null;
    const id = Number(pageParam.replace('charity-', ''));
    return hub.charities.find((c) => c.id === id) || null;
  }, [hub, pageParam]);

  const selectedRestaurant: NeedsDemoRestaurantProfile | null = useMemo(() => {
    if (!hub || !pageParam || !pageParam.startsWith('restaurant-')) return null;
    const id = Number(pageParam.replace('restaurant-', ''));
    return hub.restaurants.find((r) => r.id === id) || null;
  }, [hub, pageParam]);

  const filteredCharities = useMemo(() => {
    if (!hub) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return hub.charities;
    return hub.charities.filter(
      (c) =>
        c.name_ar.toLowerCase().includes(q) ||
        c.name_en.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.district.toLowerCase().includes(q) ||
        c.requests.some(
          (r) =>
            r.food_type_ar.toLowerCase().includes(q) ||
            r.food_type.toLowerCase().includes(q) ||
            r.request_code.toLowerCase().includes(q)
        )
    );
  }, [hub, searchQuery]);

  const openRequestsForRestaurants = useMemo(() => {
    if (!hub) return [];
    const q = searchQuery.trim().toLowerCase();
    return hub.requests.filter((r) => {
      if (r.stage_number > 3) return false;
      if (!q) return true;
      return (
        r.charity_name_ar.toLowerCase().includes(q) ||
        r.charity_name_en.toLowerCase().includes(q) ||
        r.food_type_ar.toLowerCase().includes(q) ||
        r.request_code.toLowerCase().includes(q)
      );
    });
  }, [hub, searchQuery]);

  const filteredRestaurants = useMemo(() => {
    if (!hub) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return hub.restaurants;
    return hub.restaurants.filter(
      (r) =>
        r.name_ar.toLowerCase().includes(q) ||
        r.name_en.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q)
    );
  }, [hub, searchQuery]);

  const activeRestaurant = useMemo(() => {
    if (!hub) return null;
    return hub.restaurants.find((r) => r.id === activeRestaurantId) || hub.restaurants[0] || null;
  }, [hub, activeRestaurantId]);

  const demoNoticeBanner = (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
      <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
      <div>
        <strong className="font-bold">
          {lang === 'ar' ? 'إصدار تجريبي تفاعلي للعرض:' : 'Interactive Demo Showcase:'}
        </strong>{' '}
        {lang === 'ar'
          ? 'جميع الجمعيات والمطاعم والطلبات والتقييمات المعروضة في هذا القسم بيانات تجريبية واقعية قابلة للتجربة والتفاعل وليست سجلات تبرع حقيقية.'
          : 'All charities, restaurants, requests, and ratings in this section are realistic interactive demo data for previewing the end-to-end workflow.'}
      </div>
    </div>
  );

  // ================= SUB-VIEW 1: REQUEST DETAILS & 9-STAGE WORKFLOW =================
  if (pageParam && pageParam.startsWith('request-')) {
    const reqItem = selectedRequest;
    const badge = reqItem ? stageBadgeMeta(reqItem.stage, reqItem.stage_number, lang) : null;

    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 namaa-page-enter">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('todays-needs')}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <BackArrow className="w-4 h-4" />
            <span>{lang === 'ar' ? 'العودة إلى احتياج اليوم' : "Back to Today's Needs"}</span>
          </button>

          {reqItem && (
            <button
              type="button"
              onClick={() => navigate('todays-needs', `charity-${reqItem.charity_id}`)}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#166534]/30 dark:border-emerald-500/30 bg-[#166534]/8 dark:bg-emerald-950/25 text-xs sm:text-sm font-semibold text-[#166534] dark:text-emerald-400 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>{lang === 'ar' ? 'سجل إنجازات الجمعية (سجل إنجازاتي)' : 'Charity My Achievements'}</span>
            </button>
          )}
        </div>

        {demoNoticeBanner}

        {loading || !reqItem ? (
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 text-center text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {loading
              ? t.common.loading
              : lang === 'ar'
              ? 'لم يتم العثور على تفاصيل الطلب المطلوب.'
              : 'Request details not found.'}
          </div>
        ) : (
          <>
            {/* Request Header */}
            <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-7 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <CharityEmblem
                    nameAr={reqItem.charity_name_ar}
                    logoCode={reqItem.charity_logo_code}
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E7B71] dark:text-[#859489]">
                      <span className="font-mono font-bold text-[#111812] dark:text-[#F1F5F2]">
                        {reqItem.request_code}
                      </span>
                      <span>·</span>
                      <span>{tLabel(CITY_LABELS, reqItem.charity_city, lang)} – {reqItem.charity_district}</span>
                      <span>·</span>
                      <span>{reqItem.needed_date}</span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                      {lang === 'ar' ? reqItem.food_type_ar : reqItem.food_type}
                    </h1>
                    <div className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                      <button
                        type="button"
                        onClick={() => navigate('todays-needs', `charity-${reqItem.charity_id}`)}
                        className="font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? reqItem.charity_name_ar : reqItem.charity_name_en}
                      </button>{' '}
                      ·{' '}
                      <strong className="font-mono">
                        {reqItem.approved_offer?.offered_meals ?? reqItem.quantity_meals}
                      </strong>{' '}
                      {t.common.meals}
                    </div>
                  </div>
                </div>

                {badge && (
                  <div className="flex flex-col sm:items-end gap-2">
                    <span className={`px-3.5 py-1.5 rounded-lg border text-xs font-bold ${badge.cls}`}>
                      {lang === 'ar'
                        ? `المرحلة ${reqItem.stage_number} من ٩ · ${reqItem.stage_label_ar}`
                        : `Stage ${reqItem.stage_number}/9 · ${reqItem.stage_label_en}`}
                    </span>
                    {reqItem.stage_number <= 3 && (
                      <button
                        type="button"
                        onClick={() => setOfferModalTarget(reqItem)}
                        className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'تقديم عرض مطعم لهذا الطلب' : 'Submit Restaurant Offer'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {reqItem.notes && (
                <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] px-4 py-2.5 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                  {reqItem.notes}
                </div>
              )}

              {/* Interactive Stage Advance Bar (Stages 4, 5, 6) */}
              {['offer_approved', 'in_progress', 'restaurant_delivered'].includes(reqItem.stage) && (
                <div className="rounded-xl border border-[#166534]/30 dark:border-emerald-500/30 bg-[#166534]/5 dark:bg-emerald-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
                      {lang === 'ar' ? 'محاكاة التقدم في التنفيذ والتسليم' : 'Interactive Stage Progression'}
                    </div>
                    <p className="text-xs sm:text-sm text-[#111812] dark:text-[#F1F5F2]">
                      {reqItem.stage === 'offer_approved'
                        ? lang === 'ar'
                          ? `تم اعتماد عرض «${reqItem.approved_offer?.restaurant_name_ar}». الخطوة التالية: بدء تجهيز الطلب.`
                          : 'Offer approved. Next step: start order preparation.'
                        : reqItem.stage === 'in_progress'
                        ? lang === 'ar'
                          ? 'الطلب قيد التجهيز الآن. عند الإرسال يقوم المطعم بتأكيد تسليم الطعام.'
                          : 'Order in progress. Next: Restaurant confirms delivery.'
                        : lang === 'ar'
                        ? 'أكد المطعم تسليم الطعام. تؤكد الجمعية الاستلام لفتح التقييم وإغلاق الطلب.'
                        : 'Restaurant delivered food. Next: Charity confirms receipt to unlock rating.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyActionId === `advance-${reqItem.id}`}
                    onClick={() => handleAdvanceStage(reqItem)}
                    className="min-h-[42px] px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {busyActionId === `advance-${reqItem.id}`
                      ? '...'
                      : reqItem.stage === 'offer_approved'
                      ? lang === 'ar'
                        ? 'بدء تنفيذ الطلب (مرحلة ٥)'
                        : 'Start Execution (Stage 5)'
                      : reqItem.stage === 'in_progress'
                      ? lang === 'ar'
                        ? 'تأكيد تسليم المطعم (مرحلة ٦)'
                        : 'Confirm Delivery (Stage 6)'
                      : lang === 'ar'
                      ? 'تأكيد استلام الجمعية (مرحلة ٧)'
                      : 'Confirm Charity Receipt (Stage 7)'}
                  </button>
                </div>
              )}
            </section>

            {/* 9-Stage Workflow Timeline */}
            <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#166534] dark:text-emerald-400" />
                <h2 className="text-lg font-bold font-display">
                  {lang === 'ar' ? 'مسار الطلب الكامل (٩ مراحل مترابطة)' : 'Complete 9-Stage Workflow Timeline'}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {reqItem.timeline.map((step) => (
                  <div
                    key={step.key}
                    className={`rounded-xl border p-3.5 space-y-1.5 transition-colors ${
                      step.current
                        ? 'border-[#166534] dark:border-emerald-500 bg-[#166534]/8 dark:bg-emerald-950/35'
                        : step.done
                        ? 'border-[#166534]/30 dark:border-emerald-500/30 bg-[#F7F8F5] dark:bg-[#0B110D]'
                        : 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5]/50 dark:bg-[#0B110D]/50 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-mono font-bold ${
                          step.done
                            ? 'bg-[#166534] text-white dark:bg-emerald-500 dark:text-[#08100A]'
                            : 'bg-[#E3E7DF] dark:bg-[#223026] text-[#4B574E] dark:text-[#B7C4BA]'
                        }`}
                      >
                        {step.done ? <Check className="w-3.5 h-3.5" /> : step.step_number}
                      </span>
                      <span className="text-[11px] font-mono text-[#6E7B71] dark:text-[#859489]">
                        {step.done ? formatShortTimestamp(step.timestamp, lang) : lang === 'ar' ? 'لاحقًا' : 'Pending'}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
                      {step.step_number}. {lang === 'ar' ? step.label_ar : step.label_en}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Post-Receipt Rating Section (Strictly blocked before Stage 7) */}
            <WorkflowRatingPanel request={reqItem} lang={lang} onSubmitted={loadHub} />

            {/* Restaurant Offers Section & Charity Decision */}
            <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold font-display">
                    {lang === 'ar'
                      ? `عروض المطاعم المقدمة على الطلب (${reqItem.offers.length})`
                      : `Submitted Restaurant Offers (${reqItem.offers.length})`}
                  </h2>
                  <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-0.5">
                    {lang === 'ar'
                      ? 'تراجع الجمعية العروض وتعتمد مطعمًا واحدًا لبدء التنفيذ والتسليم.'
                      : 'The charity reviews competing offers and approves one restaurant to begin fulfillment.'}
                  </p>
                </div>
              </div>

              {reqItem.offers.length === 0 ? (
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-6 text-center space-y-3">
                  <p className="text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                    {lang === 'ar'
                      ? 'لم يتقدم أي مطعم بعرض على هذا الاحتياج بعد. جرّب تقديم عرض كمطعم مشارك!'
                      : 'No restaurant offers submitted yet. Try submitting an offer as a participating restaurant!'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setOfferModalTarget(reqItem)}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'تقديم عرض لهذا الاحتياج' : 'Submit Offer Now'}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {reqItem.offers.map((offer) => {
                    const statusBadge =
                      offer.status === 'approved'
                        ? {
                            text: lang === 'ar' ? 'عرض معتمد' : 'Approved',
                            cls: 'bg-[#166534]/12 text-[#166534] dark:text-emerald-400 border-[#166534]/30',
                          }
                        : offer.status === 'rejected'
                        ? {
                            text: lang === 'ar' ? 'مرفوض' : 'Rejected',
                            cls: 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/25',
                          }
                        : {
                            text: lang === 'ar' ? 'بانتظار قرار الجمعية' : 'Pending Review',
                            cls: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30',
                          };
                    const canDecide = offer.status === 'pending' && reqItem.stage_number <= 3;

                    return (
                      <div
                        key={offer.id}
                        className={`rounded-xl border p-4 space-y-3 ${
                          offer.status === 'approved'
                            ? 'border-[#166534] dark:border-emerald-500 bg-[#166534]/5 dark:bg-emerald-950/25'
                            : 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <RestaurantEmblem category={offer.restaurant_category} />
                            <div>
                              <button
                                type="button"
                                onClick={() =>
                                  navigate('todays-needs', `restaurant-${offer.restaurant_id}`)
                                }
                                className="text-sm sm:text-base font-bold hover:text-[#166534] dark:hover:text-emerald-400 hover:underline text-start cursor-pointer"
                              >
                                {lang === 'ar' ? offer.restaurant_name_ar : offer.restaurant_name_en}
                              </button>
                              <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                                {tLabel(CITY_LABELS, offer.restaurant_city, lang)} ·{' '}
                                <strong className="font-mono text-[#111812] dark:text-[#F1F5F2]">
                                  {offer.offered_meals}
                                </strong>{' '}
                                {t.common.meals}
                              </div>
                            </div>
                          </div>
                          <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold shrink-0 ${statusBadge.cls}`}>
                            {statusBadge.text}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm text-[#111812] dark:text-[#F1F5F2]">
                          {offer.food_details}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#6E7B71]" />
                            {offer.available_at}
                          </span>
                          {offer.extra_notes && <span>· {offer.extra_notes}</span>}
                        </div>

                        {canDecide && (
                          <div className="flex items-center gap-2 pt-2 border-t border-[#E3E7DF] dark:border-[#223026]">
                            <button
                              type="button"
                              disabled={busyActionId === `offer-${offer.id}`}
                              onClick={() => handleRespondOffer(offer, 'approve')}
                              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{lang === 'ar' ? 'قبول العرض' : 'Accept Offer'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyActionId === `offer-${offer.id}`}
                              onClick={() => handleRespondOffer(offer, 'reject')}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-red-300 dark:border-red-800/60 bg-white dark:bg-[#121B15] text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{lang === 'ar' ? 'رفض العرض' : 'Reject Offer'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {offerModalTarget && hub && (
          <SubmitOfferModal
            request={offerModalTarget}
            restaurants={hub.restaurants}
            selectedRestaurantId={activeRestaurantId}
            lang={lang}
            onClose={() => setOfferModalTarget(null)}
            onSubmitted={loadHub}
          />
        )}
      </div>
    );
  }

  // ================= SUB-VIEW 2: CHARITY "سجل إنجازاتي" PAGE =================
  if (pageParam && pageParam.startsWith('charity-')) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 namaa-page-enter">
        <button
          type="button"
          onClick={() => navigate('todays-needs')}
          className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <BackArrow className="w-4 h-4" />
          <span>{lang === 'ar' ? 'العودة إلى احتياج اليوم' : "Back to Today's Needs"}</span>
        </button>

        {demoNoticeBanner}

        {loading || !selectedCharity ? (
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 text-center text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {loading
              ? t.common.loading
              : lang === 'ar'
              ? 'لم يتم العثور على سجل الجمعية المطلوبة.'
              : 'Charity record not found.'}
          </div>
        ) : (
          <>
            {/* Charity Identity */}
            <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <CharityEmblem
                  nameAr={selectedCharity.name_ar}
                  logoCode={selectedCharity.logo_code}
                />
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] dark:text-emerald-400">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'سجل إنجازاتي للجمعية الخيرية' : 'Charity Achievements Profile'}</span>
                    <span className="font-mono text-[#6E7B71] dark:text-[#859489]">
                      · {selectedCharity.license_note}
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold font-display">
                    {lang === 'ar' ? selectedCharity.name_ar : selectedCharity.name_en}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#6E7B71]" />
                      {tLabel(CITY_LABELS, selectedCharity.city, lang)} – {selectedCharity.district}
                    </span>
                    {' · '}
                    {selectedCharity.description_ar}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPublishModal(true)}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'نشر احتياج جديد للجمعية' : 'Publish New Need'}</span>
              </button>
            </section>

            {/* 5 Core Achievement Stats */}
            <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#166534] dark:text-emerald-400" />
                <h2 className="text-lg font-bold font-display">
                  {lang === 'ar' ? 'ملخص الإنجازات الموثقة (سجل إنجازاتي)' : 'Achievements Summary'}
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4">
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'إجمالي الاحتياجات المنشورة' : 'Total Published'}
                  </div>
                  <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums">
                    {selectedCharity.achievements.total_published_requests}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4">
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'الطلبات الموافق عليها' : 'Approved Requests'}
                  </div>
                  <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
                    {selectedCharity.achievements.approved_requests_count}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4">
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'الطلبات المكتملة بنجاح' : 'Completed Requests'}
                  </div>
                  <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
                    {selectedCharity.achievements.fully_completed_requests_count}
                  </div>
                </div>
                <div className="rounded-xl border border-[#166534]/30 dark:border-emerald-500/30 bg-[#166534]/5 dark:bg-emerald-950/30 p-4">
                  <div className="text-xs text-[#166534] dark:text-emerald-400 font-semibold">
                    {lang === 'ar' ? 'إجمالي الوجبات المستلمة' : 'Total Meals Received'}
                  </div>
                  <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
                    {selectedCharity.achievements.total_meals_received}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4">
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'المطاعم التي ساعدتها' : 'Helping Restaurants'}
                  </div>
                  <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums">
                    {selectedCharity.achievements.restaurants_helped_count}
                  </div>
                </div>
              </div>
            </section>

            {/* All Charity Requests (Open + In Execution) */}
            <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
              <h2 className="text-lg font-bold font-display">
                {lang === 'ar' ? 'طلبات الاحتياج النشطة والسابقة للجمعية' : 'Charity Requests & Status'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedCharity.requests.map((r) => {
                  const st = stageBadgeMeta(r.stage, r.stage_number, lang);
                  return (
                    <div
                      key={r.id}
                      className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-mono text-[#6E7B71] dark:text-[#859489]">
                            {r.request_code} · {r.needed_date}
                          </div>
                          <h3 className="text-base font-bold font-display mt-0.5">
                            {lang === 'ar' ? r.food_type_ar : r.food_type}
                          </h3>
                        </div>
                        <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold shrink-0 ${st.cls}`}>
                          {lang === 'ar' ? `المرحلة ${r.stage_number}/9` : `Stage ${r.stage_number}/9`}
                        </span>
                      </div>
                      <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                        {lang === 'ar' ? 'الكمية:' : 'Qty:'}{' '}
                        <strong className="font-mono">{r.quantity_meals}</strong> {t.common.meals} ·{' '}
                        {lang === 'ar' ? r.stage_label_ar : r.stage_label_en}
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('todays-needs', `request-${r.id}`)}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>{lang === 'ar' ? 'فتح تفاصيل الطلب والمراحل' : 'Open Request & Stages'}</span>
                        <ForwardArrow className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Completed Orders Log */}
            <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
              <h2 className="text-lg font-bold font-display flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-[#166534] dark:text-emerald-400" />
                <span>
                  {lang === 'ar'
                    ? 'سجل الطلبات المكتملة والمؤرشفة وتقييماتها'
                    : 'Completed & Archived Requests Log'}
                </span>
              </h2>
              {selectedCharity.achievements.completed_history.length === 0 ? (
                <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
                  {lang === 'ar'
                    ? 'لا توجد طلبات مكتملة لهذه الجمعية حتى الآن.'
                    : 'No completed requests recorded yet.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {selectedCharity.achievements.completed_history.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E7B71] dark:text-[#859489]">
                          <button
                            type="button"
                            onClick={() => navigate('todays-needs', `request-${item.id}`)}
                            className="font-mono font-bold text-[#111812] dark:text-[#F1F5F2] hover:underline cursor-pointer"
                          >
                            {item.request_code}
                          </button>
                          <span>·</span>
                          <span>
                            {lang === 'ar' ? 'تاريخ الاستلام:' : 'Received:'}{' '}
                            {formatShortTimestamp(
                              item.timeline.find((s) => s.key === 'charity_received')?.timestamp ||
                                item.needed_date,
                              lang
                            )}
                          </span>
                          <span>·</span>
                          <span className="font-mono font-semibold text-[#166534] dark:text-emerald-400">
                            {item.approved_offer?.offered_meals ?? item.quantity_meals} {t.common.meals}
                          </span>
                        </div>
                        <div className="text-sm sm:text-base font-bold">
                          {lang === 'ar' ? item.food_type_ar : item.food_type}
                        </div>
                        {item.approved_offer && (
                          <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                            {lang === 'ar' ? 'المطعم المنفذ:' : 'Restaurant:'}{' '}
                            <button
                              type="button"
                              onClick={() =>
                                navigate('todays-needs', `restaurant-${item.approved_offer!.restaurant_id}`)
                              }
                              className="font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                            >
                              {lang === 'ar'
                                ? item.approved_offer.restaurant_name_ar
                                : item.approved_offer.restaurant_name_en}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col sm:items-end gap-2 shrink-0">
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                            stageBadgeMeta(item.stage, item.stage_number, lang).cls
                          }`}
                        >
                          {lang === 'ar' ? item.stage_label_ar : item.stage_label_en}
                        </span>
                        {item.rating ? (
                          <div className="rounded-lg border border-[#166534]/30 dark:border-emerald-500/30 bg-[#166534]/5 dark:bg-emerald-950/25 px-3.5 py-2.5 text-xs space-y-2 max-w-md">
                            <QualitativeFeedbackDetails rating={item.rating} lang={lang} compact />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => navigate('todays-needs', `request-${item.id}`)}
                            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'ar' ? 'إضافة التقييم والشكر الآن' : 'Add Feedback & Thank-You'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {showPublishModal && hub && (
          <PublishNeedModal
            charities={hub.charities}
            initialCharityId={selectedCharity?.id || hub.charities[0]?.id || 1}
            lang={lang}
            onClose={() => setShowPublishModal(false)}
            onSubmitted={() => loadHub()}
          />
        )}
      </div>
    );
  }

  // ================= SUB-VIEW 3: RESTAURANT ACHIEVEMENT PROFILE =================
  if (pageParam && pageParam.startsWith('restaurant-')) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 namaa-page-enter">
        <button
          type="button"
          onClick={() => navigate('todays-needs')}
          className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <BackArrow className="w-4 h-4" />
          <span>{lang === 'ar' ? 'العودة إلى احتياج اليوم' : "Back to Today's Needs"}</span>
        </button>

        {demoNoticeBanner}

        {loading || !selectedRestaurant ? (
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 text-center text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {loading
              ? t.common.loading
              : lang === 'ar'
              ? 'لم يتم العثور على ملف المطعم المطلوب.'
              : 'Restaurant profile not found.'}
          </div>
        ) : (
          <>
            <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <RestaurantEmblem
                    category={selectedRestaurant.category}
                    logoCode={selectedRestaurant.logo_code}
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
                        {categoryBadgeText(selectedRestaurant.category, lang)}
                      </span>
                      <span className="px-2 py-0.5 rounded-md border border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[11px] font-mono font-bold">
                        {lang === 'ar'
                          ? `الترتيب #${selectedRestaurant.rank} في الأكثر عطاءً`
                          : `Rank #${selectedRestaurant.rank}`}
                      </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-bold font-display">
                      {lang === 'ar' ? selectedRestaurant.name_ar : selectedRestaurant.name_en}
                    </h1>
                    <div className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#6E7B71]" />
                      <span>
                        {tLabel(CITY_LABELS, selectedRestaurant.city, lang)} –{' '}
                        {selectedRestaurant.district}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] px-5 py-3 text-center">
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'متوسط التقييم من ٥' : 'Average Rating'}
                  </div>
                  {selectedRestaurant.average_stars !== null ? (
                    <div className="mt-1 flex items-center justify-center gap-2">
                      <span className="text-2xl font-bold font-mono text-[#111812] dark:text-[#F1F5F2]">
                        {selectedRestaurant.average_stars.toFixed(1)}
                      </span>
                      <span className="text-xs text-[#6E7B71]">/ 5</span>
                      <StarDisplay stars={selectedRestaurant.average_stars} />
                    </div>
                  ) : (
                    <div className="mt-1 text-sm font-semibold text-[#6E7B71]">
                      {lang === 'ar' ? 'لا توجد تقييمات بعد' : 'Not rated yet'}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E3E7DF] dark:border-[#223026]">
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4">
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'الطلبات المنفذة' : 'Executed Orders'}
                  </div>
                  <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
                    {selectedRestaurant.executed_orders_count}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4">
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'الجمعيات التي ساعدها' : 'Charities Helped'}
                  </div>
                  <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
                    {selectedRestaurant.charities_helped_count}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4">
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'إجمالي الوجبات المقدمة' : 'Total Meals Provided'}
                  </div>
                  <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
                    {selectedRestaurant.total_meals_provided}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4">
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                    {lang === 'ar' ? 'عدد التقييمات المستلمة' : 'Ratings Count'}
                  </div>
                  <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
                    {selectedRestaurant.rating_count}
                  </div>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Past & Active Orders */}
              <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
                <h2 className="text-lg font-bold font-display flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#166534] dark:text-emerald-400" />
                  <span>{lang === 'ar' ? 'سجل الطلبات السابقة والجارية' : 'Executed & Active Orders'}</span>
                </h2>
                {selectedRestaurant.past_orders.length === 0 ? (
                  <p className="text-sm text-[#6E7B71]">
                    {lang === 'ar' ? 'لا توجد طلبات منفذة لهذا المطعم بعد.' : 'No orders executed yet.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selectedRestaurant.past_orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="text-xs font-mono text-[#6E7B71] dark:text-[#859489]">
                            {ord.request_code} · {ord.needed_date}
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('todays-needs', `request-${ord.id}`)}
                            className="text-sm font-bold hover:text-[#166534] dark:hover:text-emerald-400 hover:underline text-start cursor-pointer"
                          >
                            {lang === 'ar' ? ord.food_type_ar : ord.food_type}
                          </button>
                          <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                            <button
                              type="button"
                              onClick={() => navigate('todays-needs', `charity-${ord.charity_id}`)}
                              className="hover:underline cursor-pointer"
                            >
                              {lang === 'ar' ? ord.charity_name_ar : ord.charity_name_en}
                            </button>
                          </div>
                        </div>
                        <div className="text-end shrink-0 space-y-1">
                          <div className="font-mono font-bold text-[#166534] dark:text-emerald-400">
                            {ord.approved_offer?.offered_meals ?? ord.quantity_meals} {t.common.meals}
                          </div>
                          <div className="text-[11px] text-[#6E7B71]">
                            {lang === 'ar' ? ord.stage_label_ar : ord.stage_label_en}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Charity Ratings & Comments */}
              <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
                <h2 className="text-lg font-bold font-display flex items-center gap-2">
                  <MessageSquareText className="w-5 h-5 text-[#166534] dark:text-emerald-400" />
                  <span>{lang === 'ar' ? 'تقييمات وتعليقات الجمعيات' : 'Charity Ratings & Comments'}</span>
                </h2>
                {selectedRestaurant.ratings.length === 0 ? (
                  <p className="text-sm text-[#6E7B71]">
                    {lang === 'ar' ? 'لم تُسجّل تقييمات لهذا المطعم حتى الآن.' : 'No ratings received yet.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selectedRestaurant.ratings.map((rt) => (
                      <div
                        key={rt.id}
                        className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                          <div>
                            <button
                              type="button"
                              onClick={() => navigate('todays-needs', `charity-${rt.charity_id}`)}
                              className="font-bold text-sm text-[#111812] dark:text-[#F1F5F2] hover:underline cursor-pointer"
                            >
                              {lang === 'ar' ? rt.charity_name_ar : rt.charity_name_en}
                            </button>{' '}
                            · {lang === 'ar' ? rt.food_type_ar : rt.food_type} ({rt.meals_count} {t.common.meals})
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('todays-needs', `request-${rt.request_id}`)}
                            className="font-mono text-[11px] font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            {rt.request_code}
                          </button>
                        </div>

                        <QualitativeFeedbackDetails rating={rt} lang={lang} compact />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    );
  }

  // ================= MAIN HUB VIEW =================
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 namaa-page-enter">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] dark:text-emerald-400">
            <HeartHandshake className="w-4 h-4" />
            <span>
              {lang === 'ar'
                ? 'نظام متكامل يربط الجمعيات والمطاعم وسجل الإنجازات'
                : 'Connected Charities, Restaurants & Achievements Hub'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display mt-1">{t.nav.needs}</h1>
          <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA] max-w-2xl">
            {lang === 'ar'
              ? 'استعرض احتياجات الجمعيات، قدّم عروض المطاعم، اعتمد العروض وتتبع الطلب عبر ٩ مراحل وصولًا إلى التقييم وسجل الإنجازات.'
              : 'Browse charity needs, submit restaurant offers, approve providers, track the 9-stage fulfillment cycle, and view verified achievements.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label={lang === 'ar' ? 'تصفية حسب المدينة' : 'Filter by city'}
            className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
          >
            <option value="all">{t.common.city}: {t.common.all}</option>
            {Object.keys(CITY_LABELS).map((c) => (
              <option key={c} value={c}>
                {tLabel(CITY_LABELS, c, lang)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setAiInitialForm(null);
              setShowPublishModal(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'نشر احتياج جديد للجمعية' : 'Publish Charity Need'}</span>
          </button>
        </div>
      </div>

      {demoNoticeBanner}

      {/* Main 4 Section Tabs + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#E3E7DF] dark:border-[#223026] pb-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('charities')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border cursor-pointer transition-colors ${
              activeTab === 'charities'
                ? 'bg-[#166534] text-white border-[#166534]'
                : 'bg-white dark:bg-[#121B15] text-[#4B574E] dark:text-[#B7C4BA] border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>{lang === 'ar' ? 'الجمعيات واحتياجاتها' : 'Charities & Needs'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('restaurants')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border cursor-pointer transition-colors ${
              activeTab === 'restaurants'
                ? 'bg-[#166534] text-white border-[#166534]'
                : 'bg-white dark:bg-[#121B15] text-[#4B574E] dark:text-[#B7C4BA] border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D]'
            }`}
          >
            <ChefHat className="w-4 h-4" />
            <span>{lang === 'ar' ? 'المطاعم والمنشآت المشاركة' : 'Participating Restaurants'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('achievements')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border cursor-pointer transition-colors ${
              activeTab === 'achievements'
                ? 'bg-[#166534] text-white border-[#166534]'
                : 'bg-white dark:bg-[#121B15] text-[#4B574E] dark:text-[#B7C4BA] border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D]'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>{lang === 'ar' ? 'سجل الإنجازات' : 'Achievements Log'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('leaderboard')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border cursor-pointer transition-colors ${
              activeTab === 'leaderboard'
                ? 'bg-[#166534] text-white border-[#166534]'
                : 'bg-white dark:bg-[#121B15] text-[#4B574E] dark:text-[#B7C4BA] border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D]'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>{lang === 'ar' ? 'شركاؤنا الأكثر عطاءً والتقييمات' : 'Top Partners & Ratings'}</span>
          </button>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#6E7B71] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث بالجمعية، المطعم، أو نوع الوجبة...' : 'Search charity, restaurant, or food...'}
            className="w-full min-h-[40px] ps-9 pe-3 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
          />
        </div>
      </div>

      {/* TAB 1: CHARITIES & NEEDS */}
      {activeTab === 'charities' && (
        <section className="space-y-5">
          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-72 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] animate-pulse"
                />
              ))}
            </div>
          ) : filteredCharities.length === 0 ? (
            <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-10 text-center text-sm text-[#4B574E] dark:text-[#B7C4BA]">
              {lang === 'ar'
                ? 'لا توجد جمعيات مطابقة لمعايير التصفية الحالية.'
                : 'No charities match the current filter.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filteredCharities.map((ch) => {
                const req = ch.active_request;
                const st = req ? stageBadgeMeta(req.stage, req.stage_number, lang) : null;
                return (
                  <article
                    key={ch.id}
                    className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-4">
                      {/* Charity Identity */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5">
                          <CharityEmblem nameAr={ch.name_ar} logoCode={ch.logo_code} />
                          <div>
                            <h2 className="text-base sm:text-lg font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                              {lang === 'ar' ? ch.name_ar : ch.name_en}
                            </h2>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[#6E7B71]" />
                                {tLabel(CITY_LABELS, ch.city, lang)} – {ch.district}
                              </span>
                            </div>
                          </div>
                        </div>

                        {req && st && (
                          <span
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold shrink-0 ${st.cls}`}
                          >
                            {lang === 'ar' ? st.shortAr : st.shortEn}
                          </span>
                        )}
                      </div>

                      {/* Current/Active Need Box */}
                      {req ? (
                        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[11px] text-[#6E7B71] dark:text-[#859489] flex items-center gap-1.5">
                                <span className="font-mono font-semibold">{req.request_code}</span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  <CalendarDays className="w-3 h-3" />
                                  {req.needed_date}
                                </span>
                              </div>
                              <div className="text-sm sm:text-base font-bold text-[#111812] dark:text-[#F1F5F2] mt-0.5">
                                {lang === 'ar' ? req.food_type_ar : req.food_type}
                              </div>
                            </div>
                            <div className="text-end shrink-0">
                              <div className="text-[11px] text-[#6E7B71] dark:text-[#859489]">
                                {lang === 'ar' ? 'الكمية المطلوبة' : 'Needed Qty'}
                              </div>
                              <div className="text-base font-bold font-mono text-[#166534] dark:text-emerald-400">
                                {req.quantity_meals} {t.common.meals}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E3E7DF] dark:border-[#223026] text-xs">
                            <span className="text-[#4B574E] dark:text-[#B7C4BA]">
                              {lang === 'ar' ? 'المرحلة الحالية:' : 'Stage:'}{' '}
                              <strong className="text-[#111812] dark:text-[#F1F5F2]">
                                {req.stage_number}/9 ·{' '}
                                {lang === 'ar' ? req.stage_label_ar : req.stage_label_en}
                              </strong>
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#121B15] border border-[#E3E7DF] dark:border-[#223026] font-mono font-semibold text-[#111812] dark:text-[#F1F5F2]">
                              {lang === 'ar'
                                ? `عروض المطاعم: ${req.offers_count}`
                                : `Offers: ${req.offers_count}`}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 text-xs text-[#6E7B71]">
                          {lang === 'ar' ? 'لا توجد طلبات مسجلة حاليًا.' : 'No requests published yet.'}
                        </div>
                      )}

                      {/* Other Charity Requests Quick Links */}
                      {ch.requests.length > 1 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-semibold text-[#6E7B71] dark:text-[#859489]">
                            {lang === 'ar'
                              ? `طلبات أخرى لهذه الجمعية (${ch.requests.length - 1}):`
                              : `Other Requests (${ch.requests.length - 1}):`}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {ch.requests.slice(1, 4).map((other) => (
                              <button
                                key={other.id}
                                type="button"
                                onClick={() => navigate('todays-needs', `request-${other.id}`)}
                                className="px-2.5 py-1 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] hover:border-[#166534] text-[11px] text-[#4B574E] dark:text-[#B7C4BA] cursor-pointer"
                              >
                                <span className="font-mono">{other.request_code}</span> ·{' '}
                                {lang === 'ar' ? other.food_type_ar : other.food_type} ({other.stage_number}/9)
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Footer Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#E3E7DF] dark:border-[#223026]">
                      {req && (
                        <button
                          type="button"
                          onClick={() => navigate('todays-needs', `request-${req.id}`)}
                          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{lang === 'ar' ? 'تفاصيل الطلب والعروض' : 'Request & Offers'}</span>
                          <ForwardArrow className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate('todays-needs', `charity-${ch.id}`)}
                        className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs sm:text-sm font-semibold text-[#111812] dark:text-[#F1F5F2] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Award className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
                        <span>{lang === 'ar' ? 'سجل إنجازاتي' : 'My Achievements'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: PARTICIPATING RESTAURANTS */}
      {activeTab === 'restaurants' && (
        <section className="space-y-8">
          {/* Active Restaurant Switcher */}
          {hub && hub.restaurants.length > 0 && (
            <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
                  {lang === 'ar'
                    ? 'تجربة حساب المطعم والمنشأة المانحة'
                    : 'Simulate Participating Restaurant Account'}
                </div>
                <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-0.5">
                  {lang === 'ar'
                    ? 'اختر المطعم الذي ترغب في تقديم عروض تبرع باسمه على احتياجات الجمعيات المفتوحة أدناه.'
                    : 'Pick the restaurant you want to submit food offers on behalf of.'}
                </p>
              </div>
              <select
                value={activeRestaurantId}
                onChange={(e) => setActiveRestaurantId(Number(e.target.value))}
                className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#166534]/40 dark:border-emerald-500/40 bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-semibold"
              >
                {hub.restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {lang === 'ar' ? `${r.name_ar} – ${tLabel(CITY_LABELS, r.city, 'ar')}` : r.name_en}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Open Needs for Restaurant Offers */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold font-display">
              {lang === 'ar'
                ? 'احتياجات الجمعيات المتاحة لتقديم عروض المطاعم'
                : 'Open Charity Needs Accepting Restaurant Offers'}
            </h2>
            {openRequestsForRestaurants.length === 0 ? (
              <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 text-center text-sm text-[#6E7B71]">
                {lang === 'ar'
                  ? 'جميع الاحتياجات الحالية قيد التنفيذ أو مكتملة. يمكنك نشر احتياج جديد من الزر بالأعلى لتجربة تقديم عرض.'
                  : 'All current needs are already in fulfillment or completed. Publish a new need above to test submitting an offer.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {openRequestsForRestaurants.map((reqItem) => {
                  const st = stageBadgeMeta(reqItem.stage, reqItem.stage_number, lang);
                  return (
                    <div
                      key={reqItem.id}
                      className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <CharityEmblem
                            nameAr={reqItem.charity_name_ar}
                            logoCode={reqItem.charity_logo_code}
                          />
                          <div>
                            <div className="text-xs font-mono text-[#6E7B71] dark:text-[#859489]">
                              {reqItem.request_code} · {tLabel(CITY_LABELS, reqItem.charity_city, lang)} ·{' '}
                              {reqItem.needed_date}
                            </div>
                            <h3 className="text-base font-bold font-display mt-0.5">
                              {lang === 'ar' ? reqItem.charity_name_ar : reqItem.charity_name_en}
                            </h3>
                            <p className="text-sm font-semibold text-[#166534] dark:text-emerald-400">
                              {lang === 'ar' ? reqItem.food_type_ar : reqItem.food_type} (
                              {reqItem.quantity_meals} {t.common.meals})
                            </p>
                          </div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold shrink-0 ${st.cls}`}>
                          {lang === 'ar'
                            ? `عروض: ${reqItem.offers_count}`
                            : `${reqItem.offers_count} offers`}
                        </span>
                      </div>

                      {reqItem.notes && (
                        <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">{reqItem.notes}</p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E3E7DF] dark:border-[#223026]">
                        <button
                          type="button"
                          onClick={() => setOfferModalTarget(reqItem)}
                          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>
                            {lang === 'ar'
                              ? `تقديم عرض باسم ${activeRestaurant?.name_ar || 'المطعم'}`
                              : `Submit Offer as ${activeRestaurant?.name_en || 'Restaurant'}`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('todays-needs', `request-${reqItem.id}`)}
                          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-semibold cursor-pointer"
                        >
                          {lang === 'ar' ? 'عرض المراحل والعروض' : 'View Stages & Offers'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* All Participating Restaurants Profiles Grid */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold font-display">
              {lang === 'ar' ? 'ملفات المطاعم والمنشآت المشاركة' : 'Participating Restaurants Profiles'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredRestaurants.map((rest) => (
                <div
                  key={rest.id}
                  className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <RestaurantEmblem category={rest.category} logoCode={rest.logo_code} />
                        <div>
                          <div className="text-[11px] font-semibold text-[#166534] dark:text-emerald-400">
                            {categoryBadgeText(rest.category, lang)}
                          </div>
                          <h3 className="text-base font-bold font-display">
                            {lang === 'ar' ? rest.name_ar : rest.name_en}
                          </h3>
                          <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                            {tLabel(CITY_LABELS, rest.city, lang)} – {rest.district}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[11px] font-mono font-bold">
                        #{rest.rank}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs text-center">
                      <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                        <div className="text-[10px] text-[#6E7B71]">
                          {lang === 'ar' ? 'المنفذة' : 'Executed'}
                        </div>
                        <div className="font-mono font-bold text-sm mt-0.5">
                          {rest.executed_orders_count}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                        <div className="text-[10px] text-[#6E7B71]">
                          {lang === 'ar' ? 'الوجبات' : 'Meals'}
                        </div>
                        <div className="font-mono font-bold text-sm text-[#166534] dark:text-emerald-400 mt-0.5">
                          {rest.total_meals_provided}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                        <div className="text-[10px] text-[#6E7B71]">
                          {lang === 'ar' ? 'التقييم' : 'Rating'}
                        </div>
                        <div className="font-mono font-bold text-sm mt-0.5">
                          {rest.average_stars !== null ? `${rest.average_stars.toFixed(1)}★` : '—'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('todays-needs', `restaurant-${rest.id}`)}
                    className="w-full min-h-[38px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>{lang === 'ar' ? 'عرض ملف إنجازات المطعم' : 'View Restaurant Profile'}</span>
                    <ForwardArrow className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: SEPARATE ACHIEVEMENTS OVERVIEW (CHARITIES vs RESTAURANTS) */}
      {activeTab === 'achievements' && (
        <section className="space-y-8">
          {/* Charities Achievements Section */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold font-display">
                {lang === 'ar'
                  ? 'أولًا: سجل إنجازات الجمعيات الخيرية («سجل إنجازاتي»)'
                  : '1. Charities Achievements Records'}
              </h2>
              <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar'
                  ? 'ملخص مستقل لإنجازات كل جمعية، يشمل الطلبات المكتملة، الوجبات المستلمة، والمطاعم المساهمة.'
                  : 'Separate achievements record per charity including completed orders, received meals, and supporting restaurants.'}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(hub?.charities || []).map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <CharityEmblem nameAr={ch.name_ar} logoCode={ch.logo_code} />
                      <div>
                        <h3 className="text-base font-bold font-display">
                          {lang === 'ar' ? ch.name_ar : ch.name_en}
                        </h3>
                        <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                          {tLabel(CITY_LABELS, ch.city, lang)} – {ch.district}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('todays-needs', `charity-${ch.id}`)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <span>{lang === 'ar' ? 'فتح سجل إنجازاتي' : 'Open Record'}</span>
                      <ForwardArrow className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-5 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                      <div className="text-[10px] text-[#6E7B71]">{lang === 'ar' ? 'المنشورة' : 'Pub'}</div>
                      <div className="font-mono font-bold mt-0.5">
                        {ch.achievements.total_published_requests}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                      <div className="text-[10px] text-[#6E7B71]">{lang === 'ar' ? 'الموافق عليها' : 'Appr'}</div>
                      <div className="font-mono font-bold mt-0.5">
                        {ch.achievements.approved_requests_count}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                      <div className="text-[10px] text-[#6E7B71]">{lang === 'ar' ? 'المكتملة' : 'Done'}</div>
                      <div className="font-mono font-bold text-[#166534] dark:text-emerald-400 mt-0.5">
                        {ch.achievements.fully_completed_requests_count}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                      <div className="text-[10px] text-[#6E7B71]">{lang === 'ar' ? 'الوجبات' : 'Meals'}</div>
                      <div className="font-mono font-bold text-[#166534] dark:text-emerald-400 mt-0.5">
                        {ch.achievements.total_meals_received}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                      <div className="text-[10px] text-[#6E7B71]">{lang === 'ar' ? 'المطاعم' : 'Rest'}</div>
                      <div className="font-mono font-bold mt-0.5">
                        {ch.achievements.restaurants_helped_count}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Restaurants Achievements Section */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold font-display">
                {lang === 'ar'
                  ? 'ثانيًا: سجل إنجازات المطاعم والمنشآت المانحة'
                  : '2. Restaurants & Donor Establishments Achievements'}
              </h2>
              <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar'
                  ? 'ملف إنجازات منفصل لكل مطعم يعرض الطلبات المنفذة، الوجبات المقدمة، ومتوسط تقييم الجمعيات.'
                  : 'Separate profile per restaurant displaying executed orders, provided meals, and charity star average.'}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {(hub?.restaurants || []).map((rest) => (
                <div
                  key={rest.id}
                  className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <RestaurantEmblem category={rest.category} logoCode={rest.logo_code} />
                      <div>
                        <h3 className="text-base font-bold font-display">
                          {lang === 'ar' ? rest.name_ar : rest.name_en}
                        </h3>
                        <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                          {tLabel(CITY_LABELS, rest.city, lang)} · {categoryBadgeText(rest.category, lang)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('todays-needs', `restaurant-${rest.id}`)}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs font-semibold cursor-pointer shrink-0"
                    >
                      {lang === 'ar' ? 'الملف' : 'Profile'}
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                      <div className="text-[10px] text-[#6E7B71]">{lang === 'ar' ? 'الطلبات' : 'Orders'}</div>
                      <div className="font-mono font-bold mt-0.5">{rest.executed_orders_count}</div>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                      <div className="text-[10px] text-[#6E7B71]">{lang === 'ar' ? 'الجمعيات' : 'Char'}</div>
                      <div className="font-mono font-bold mt-0.5">{rest.charities_helped_count}</div>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                      <div className="text-[10px] text-[#6E7B71]">{lang === 'ar' ? 'الوجبات' : 'Meals'}</div>
                      <div className="font-mono font-bold text-[#166534] dark:text-emerald-400 mt-0.5">
                        {rest.total_meals_provided}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F5] dark:bg-[#0B110D] border border-[#E3E7DF] dark:border-[#223026] p-2">
                      <div className="text-[10px] text-[#6E7B71]">{lang === 'ar' ? 'النجوم' : 'Stars'}</div>
                      <div className="font-mono font-bold mt-0.5">
                        {rest.average_stars !== null ? `${rest.average_stars.toFixed(1)}★` : '—'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: LEADERBOARD "شركاؤنا الأكثر عطاءً" & RATINGS */}
      {activeTab === 'leaderboard' && (
        <section className="space-y-6">
          {/* Leaderboard */}
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] dark:text-emerald-400">
                <Trophy className="w-4 h-4" />
                <span>{lang === 'ar' ? 'لوحة الشرف والتصنيف' : 'Giving Leaderboard'}</span>
              </div>
              <h2 className="text-xl font-bold font-display mt-0.5">
                {lang === 'ar' ? 'شركاؤنا الأكثر عطاءً' : 'Our Most Generous Partners'}
              </h2>
              <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA] mt-1">
                {lang === 'ar'
                  ? 'يعتمد الترتيب على معادلة متوازنة تجمع بين عدد الطلبات المنفذة، إجمالي الوجبات المقدمة، ومتوسط تقييم الجمعيات (من ٥ نجوم).'
                  : 'Ranking combines executed orders count, total meals provided, and charity average star rating.'}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] text-sm text-start">
                <thead>
                  <tr className="border-b border-[#E3E7DF] dark:border-[#223026] text-xs text-[#6E7B71] dark:text-[#859489]">
                    <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'الترتيب' : 'Rank'}</th>
                    <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'المطعم / الشريك' : 'Partner'}</th>
                    <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'الطلبات المنفذة' : 'Orders'}</th>
                    <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'الوجبات المقدمة' : 'Meals'}</th>
                    <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'متوسط التقييم' : 'Avg Rating'}</th>
                    <th className="py-2.5 text-end font-medium">{lang === 'ar' ? 'التقييمات' : 'Reviews'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
                  {(hub?.leaderboard || []).map((partner) => (
                    <tr
                      key={partner.id}
                      onClick={() => navigate('todays-needs', `restaurant-${partner.id}`)}
                      className="hover:bg-[#F7F8F5] dark:hover:bg-[#0B110D] cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 font-mono font-bold">
                        <span
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border text-xs ${
                            partner.rank === 1
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300'
                              : partner.rank === 2
                              ? 'bg-[#166534]/12 border-[#166534]/35 text-[#166534] dark:text-emerald-400'
                              : 'bg-[#EFF2EC] dark:bg-[#19251D] border-[#DCE2D7] dark:border-[#26362B]'
                          }`}
                        >
                          #{partner.rank}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <div className="flex items-center gap-3">
                          <RestaurantEmblem category={partner.category} logoCode={partner.logo_code} />
                          <div>
                            <div className="font-bold text-[#111812] dark:text-[#F1F5F2]">
                              {lang === 'ar' ? partner.name_ar : partner.name_en}
                            </div>
                            <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                              {tLabel(CITY_LABELS, partner.city, lang)} ·{' '}
                              {categoryBadgeText(partner.category, lang)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 font-mono font-bold">{partner.executed_orders_count}</td>
                      <td className="py-3.5 font-mono font-bold text-[#166534] dark:text-emerald-400">
                        {partner.total_meals_provided}
                      </td>
                      <td className="py-3.5">
                        {partner.average_stars !== null ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold">{partner.average_stars.toFixed(1)}/5</span>
                            <StarDisplay stars={partner.average_stars} />
                          </div>
                        ) : (
                          <span className="text-xs text-[#6E7B71]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 text-end font-mono">{partner.rating_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5-Tier Emoji Rating Breakdown */}
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold font-display">
                  {lang === 'ar' ? 'توزيع تقييمات الجمعيات بعد الاستلام' : 'Post-Receipt Emoji Rating Breakdown'}
                </h2>
                <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                  {lang === 'ar'
                    ? 'نتائج تقييم الجمعيات للمطاعم والوجبات المستلمة فعليًا.'
                    : 'Verified post-receipt evaluations submitted by charities.'}
                </p>
              </div>
              {hub?.rating_distribution.average_stars !== null && hub && (
                <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] px-4 py-2 text-center">
                  <div className="text-[11px] text-[#6E7B71]">
                    {lang === 'ar' ? 'المتوسط العام' : 'Overall Avg'}
                  </div>
                  <div className="font-mono font-bold text-lg">
                    {hub.rating_distribution.average_stars.toFixed(1)} / 5 ({hub.rating_distribution.total_ratings})
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              {(hub?.rating_distribution.breakdown || []).map((tier) => (
                <div
                  key={tier.stars}
                  className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] px-4 py-2.5 flex items-center gap-4"
                >
                  <div className="w-40 flex items-center gap-2 shrink-0 text-xs sm:text-sm font-semibold">
                    <span className="text-lg">{tier.emoji}</span>
                    <span>
                      {lang === 'ar' ? tier.label_ar : tier.label_en} ({tier.stars}★)
                    </span>
                  </div>
                  <div className="flex-1 h-2.5 rounded-full bg-[#E3E7DF] dark:bg-[#223026] overflow-hidden">
                    <div
                      className="h-full bg-[#166534] dark:bg-emerald-500 transition-all"
                      style={{ width: `${tier.percentage}%` }}
                    />
                  </div>
                  <div className="w-24 text-end font-mono text-xs font-bold shrink-0">
                    {tier.count} ({tier.percentage}%)
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Ratings Feed */}
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
            <h2 className="text-lg font-bold font-display">
              {lang === 'ar' ? 'أحدث تقييمات وتعليقات الجمعيات' : 'Latest Charity Ratings & Comments'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(hub?.recent_ratings || []).map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    <div>
                      <button
                        type="button"
                        onClick={() => navigate('todays-needs', `charity-${r.charity_id}`)}
                        className="font-semibold text-[#111812] dark:text-[#F1F5F2] hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? r.charity_name_ar : r.charity_name_en}
                      </button>
                      {' ← '}
                      <button
                        type="button"
                        onClick={() => navigate('todays-needs', `restaurant-${r.restaurant_id}`)}
                        className="font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? r.restaurant_name_ar : r.restaurant_name_en}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('todays-needs', `request-${r.request_id}`)}
                      className="text-xs text-[#6E7B71] dark:text-[#859489] hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? r.food_type_ar : r.food_type} ·{' '}
                      <span className="font-mono">{r.request_code}</span> ({r.meals_count} {t.common.meals})
                    </button>
                  </div>
                  <QualitativeFeedbackDetails rating={r} lang={lang} compact />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {showPublishModal && hub && (
        <PublishNeedModal
          charities={hub.charities}
          initialCharityId={hub.charities[0]?.id || 1}
          initialForm={aiInitialForm || undefined}
          lang={lang}
          onClose={() => {
            setShowPublishModal(false);
            setAiInitialForm(null);
          }}
          onSubmitted={(newId) => {
            loadHub();
            if (newId) navigate('todays-needs', `request-${newId}`);
          }}
        />
      )}

      {offerModalTarget && hub && (
        <SubmitOfferModal
          request={offerModalTarget}
          restaurants={hub.restaurants}
          selectedRestaurantId={activeRestaurantId}
          lang={lang}
          onClose={() => setOfferModalTarget(null)}
          onSubmitted={() => {
            loadHub();
            navigate('todays-needs', `request-${offerModalTarget.id}`);
          }}
        />
      )}
    </div>
  );
}


export function DonationRequestsPage() {
  const { lang, user, t, navigate, apiFetch, notifyToast } = useApp();
  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [splitTarget, setSplitTarget] = useState<DonationRequest | null>(null);
  const [splitMeals, setSplitMeals] = useState(0);

  const loadRequests = useCallback(() => {
    if (!user) return;
    setLoading(true);
    apiFetch<{ requests: DonationRequest[] }>('/api/requests')
      .then((res) => setRequests(res.requests))
      .catch((err) => notifyToast('error', err.message))
      .finally(() => setLoading(false));
  }, [user, apiFetch, notifyToast]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const submitDecision = async (reqId: number, decision: 'approve' | 'reject', approvedMeals?: number) => {
    try {
      await apiFetch(`/api/requests/${reqId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision, approved_meals: approvedMeals }),
      });
      notifyToast(
        'success',
        decision === 'approve'
          ? lang === 'ar'
            ? 'تمت الموافقة وتحديث الكمية المتبقية وإنشاء طلب التسليم'
            : 'Request approved, remaining quantity updated, and order created!'
          : lang === 'ar'
          ? 'تم رفض الطلب'
          : 'Request declined'
      );
      setSplitTarget(null);
      loadRequests();
    } catch (err: any) {
      notifyToast('error', err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display">{t.nav.requests}</h1>
        <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
          {lang === 'ar'
            ? 'إدارة طلبات الاستلام والموافقة الكاملة أو الجزئية (تقسيم الفائض مثل ٦٠ + ٤٠ وجبة).'
            : 'Manage allocation requests with atomic quantity updates and partial/split approvals (e.g. 60 + 40 meals).'}
        </p>
      </div>

      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 sm:p-6 overflow-x-auto">
        {loading ? (
          <p className="text-sm">{t.common.loading}</p>
        ) : requests.length === 0 ? (
          <p className="text-sm text-[#6E7B71]">{t.common.noData}</p>
        ) : (
          <table className="w-full min-w-[580px] text-sm text-start">
            <thead>
              <tr className="border-b border-[#E3E7DF] dark:border-[#223026] text-xs text-[#6E7B71] dark:text-[#859489]">
                <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'الفائض الغذائي' : 'Surplus Listing'}</th>
                <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'الجمعية المستفيدة' : 'Beneficiary'}</th>
                <th className="py-2.5 text-start font-medium">{lang === 'ar' ? 'الكمية المطلوبة' : 'Requested'}</th>
                <th className="py-2.5 text-start font-medium">{t.common.status}</th>
                <th className="py-2.5 text-end font-medium">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E7DF] dark:divide-[#223026]">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => navigate('donation-details', String(r.donation_id))}
                      className="hover:underline text-start cursor-pointer"
                    >
                      {lang === 'ar' ? r.food_name_ar : r.food_name}
                    </button>
                  </td>
                  <td className="py-3 text-[#4B574E] dark:text-[#B7C4BA]">
                    {lang === 'ar' ? r.beneficiary_name_ar : r.beneficiary_name}
                  </td>
                  <td className="py-3 font-mono tabular-nums font-semibold">
                    {r.requested_meals} {t.common.meals}
                  </td>
                  <td className="py-3 text-xs font-semibold">
                    {r.status === 'approved' ? (
                      <span className="text-[#166534] dark:text-emerald-400">{r.status}</span>
                    ) : r.status === 'pending' ? (
                      <span className="text-amber-600">{r.status}</span>
                    ) : (
                      <span className="text-[#6E7B71]">{r.status}</span>
                    )}
                  </td>
                  <td className="py-3 text-end">
                    {r.status === 'pending' && (user?.role === 'donor' || user?.role === 'admin') ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => submitDecision(r.id, 'approve', r.requested_meals)}
                          className="px-3 py-1 rounded-lg bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t.common.approve}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSplitTarget(r);
                            setSplitMeals(Math.max(1, Math.floor(r.requested_meals / 2)));
                          }}
                          className="px-3 py-1 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Split className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'تخصيص جزئي' : 'Partial Split'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => submitDecision(r.id, 'reject')}
                          className="px-2.5 py-1 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs text-red-700 dark:text-red-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : r.order_id ? (
                      <button
                        type="button"
                        onClick={() => navigate('orders')}
                        className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? 'تتبع الطلب' : 'Track Order'}
                      </button>
                    ) : (
                      <span className="text-xs text-[#6E7B71]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {splitTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-4">
            <h3 className="text-lg font-bold font-display">
              {lang === 'ar' ? 'تخصيص كمية جزئية (تقسيم الفائض)' : 'Approve Partial Split Allocation'}
            </h3>
            <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
              {lang === 'ar' ? splitTarget.beneficiary_name_ar : splitTarget.beneficiary_name} —{' '}
              {lang === 'ar' ? `الكمية المطلوبة: ${splitTarget.requested_meals}` : `Requested: ${splitTarget.requested_meals} meals`}
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'ar' ? 'عدد الوجبات المعتمدة لهذه الجمعية' : 'Meals to Allocate to This Organization'}
              </label>
              <input
                type="number"
                min={1}
                max={splitTarget.requested_meals}
                value={splitMeals}
                onChange={(e) => setSplitMeals(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSplitTarget(null)}
                className="px-4 py-2 text-sm cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => submitDecision(splitTarget.id, 'approve', splitMeals)}
                className="px-4 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'اعتماد الكمية الجزئية' : 'Confirm Split Approval'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
