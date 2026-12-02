import React, { useState } from 'react';
import {
  Share2,
  Copy,
  Check,
  Award,
  Send,
  Leaf,
  Store,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { ImpactSummary } from '../shared/types.ts';

interface ShareChannelProps {
  shareKey: string;
  text: string;
  url: string;
  primaryLabelAr: string;
  primaryLabelEn: string;
  lang: 'ar' | 'en';
  copiedKey: string | null;
  sharedKey: string | null;
  onCopy: (key: string, fullText: string) => void;
  onNativeShare: (key: string, title: string, text: string, url: string) => void;
  shareTitle: string;
}

function ShareActionsBar({
  shareKey,
  text,
  url,
  primaryLabelAr,
  primaryLabelEn,
  lang,
  copiedKey,
  sharedKey,
  onCopy,
  onNativeShare,
  shareTitle,
}: ShareChannelProps) {
  const fullPayload = `${text}\n${url}`;
  const encodedFull = encodeURIComponent(fullPayload);
  const encodedText = encodeURIComponent(text);
  const encodedUrl = encodeURIComponent(url);

  const isCopied = copiedKey === shareKey;
  const isShared = sharedKey === shareKey;

  return (
    <div className="mt-auto pt-4 border-t border-[#E3E7DF] dark:border-[#223026] flex flex-wrap items-center justify-between gap-2">
      <button
        type="button"
        onClick={() => onNativeShare(shareKey, shareTitle, text, url)}
        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#166534]"
      >
        {isShared ? <Check className="w-4 h-4 shrink-0" /> : <Share2 className="w-4 h-4 shrink-0" />}
        <span>
          {isShared
            ? lang === 'ar'
              ? 'تمت المشاركة'
              : 'Shared'
            : lang === 'ar'
            ? primaryLabelAr
            : primaryLabelEn}
        </span>
      </button>

      <div className="flex flex-wrap items-center gap-1.5">
        <a
          href={`https://wa.me/?text=${encodedFull}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={lang === 'ar' ? 'مشاركة عبر واتساب' : 'Share on WhatsApp'}
          className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] hover:border-[#166534]/50 dark:hover:border-emerald-500/50 text-xs font-medium text-[#111812] dark:text-[#F1F5F2] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <MessageCircle className="w-3.5 h-3.5 text-[#166534] dark:text-emerald-400 shrink-0" />
          <span>{lang === 'ar' ? 'واتساب' : 'WhatsApp'}</span>
        </a>

        <a
          href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={lang === 'ar' ? 'مشاركة عبر إكس' : 'Share on X'}
          className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] hover:border-[#166534]/50 dark:hover:border-emerald-500/50 text-xs font-medium text-[#111812] dark:text-[#F1F5F2] inline-flex items-center justify-center transition-colors whitespace-nowrap shrink-0"
        >
          <span>X</span>
        </a>

        <a
          href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={lang === 'ar' ? 'مشاركة عبر تيليجرام' : 'Share on Telegram'}
          className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] hover:border-[#166534]/50 dark:hover:border-emerald-500/50 text-xs font-medium text-[#111812] dark:text-[#F1F5F2] inline-flex items-center justify-center transition-colors whitespace-nowrap shrink-0"
        >
          <span>{lang === 'ar' ? 'تيليجرام' : 'Telegram'}</span>
        </a>

        <button
          type="button"
          onClick={() => onCopy(shareKey, fullPayload)}
          aria-label={lang === 'ar' ? 'نسخ نص المشاركة والرابط' : 'Copy share message and link'}
          className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] hover:border-[#166534]/50 dark:hover:border-emerald-500/50 text-xs font-medium text-[#111812] dark:text-[#F1F5F2] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {isCopied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#166534] dark:text-emerald-400 shrink-0" />
              <span className="text-[#166534] dark:text-emerald-400">
                {lang === 'ar' ? 'تم النسخ' : 'Copied'}
              </span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-[#4B574E] dark:text-[#B7C4BA] shrink-0" />
              <span>{lang === 'ar' ? 'نسخ' : 'Copy'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

const AWARENESS_MESSAGES = [
  {
    id: 0,
    ar: 'الوجبة التي تفيض عن حاجتك قد تسدّ رمق أسرة كاملة اليوم. شارك في نشر ثقافة حفظ النعمة والحد من هدر الطعام عبر منصة نماء.',
    en: 'A surplus meal left untouched today can nourish an entire family. Help spread the culture of food preservation and zero waste with NAMAA.',
  },
  {
    id: 1,
    ar: 'حفظ النعمة مسؤولية مجتمعية تبدأ بخطوة بسيطة: تقدير الكمية المناسبة، وإيصال الفائض السليم إلى مستحقيه عبر الجمعيات المعتمدة.',
    en: 'Preserving food blessings starts with mindful portions and routing safe surplus cleanly to verified charities.',
  },
  {
    id: 2,
    ar: 'كل وجبة يتم إنقاذها تعني طعامًا يصل لمستحقيه، وهدرًا أقل في مدننا، وأثرًا بيئيًا واجتماعيًا مستدامًا.',
    en: 'Every rescued meal means nourishment delivered in dignity, less food waste in our cities, and lasting community impact.',
  },
];

export function ShareImpactSection({ impact }: { impact: ImpactSummary | null }) {
  const { lang } = useApp();
  const [awarenessIdx, setAwarenessIdx] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sharedKey, setSharedKey] = useState<string | null>(null);

  const shareUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://namaa.sa';

  const copyText = async (key: string, fullText: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(fullText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = fullText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      // Ignore clipboard failure silently
    }
  };

  const handleNativeShare = async (key: string, title: string, text: string, url: string) => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url });
        setSharedKey(key);
        window.setTimeout(() => {
          setSharedKey((prev) => (prev === key ? null : prev));
        }, 2200);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    await copyText(key, `${text}\n${url}`);
  };

  const mealsText = impact ? impact.total_meals_rescued.toLocaleString('en-US') : '—';
  const charitiesText = impact ? impact.verified_beneficiaries.toLocaleString('en-US') : '—';
  const donorsText = impact ? impact.participating_donors.toLocaleString('en-US') : '—';

  const achievementsShareText =
    lang === 'ar'
      ? impact
        ? `بفضل الله ثم تكافل المجتمع، أنقذت منصة نماء ${impact.total_meals_rescued.toLocaleString('en-US')} وجبة بمشاركة ${impact.verified_beneficiaries} جمعية خيرية و${impact.participating_donors} منشأة غذائية وتجارية. تعرّف على الأثر وشارك معنا:`
        : 'تعرّف على إنجازات منصة نماء في حفظ النعمة وربط فائض الطعام بالجمعيات الخيرية:'
      : impact
      ? `Through NAMAA, ${impact.total_meals_rescued.toLocaleString('en-US')} meals have been rescued with ${impact.verified_beneficiaries} verified charities and ${impact.participating_donors} participating food partners. Explore NAMAA's impact:`
      : "Discover NAMAA's community impact in rescuing surplus food and connecting verified charities:";

  const missionShareText =
    lang === 'ar'
      ? 'تعرّف على منصة نماء السعودية: منصة مجتمعية تربط فائض الطعام السليم من المطاعم والفنادق والمتاجر بالجمعيات الخيرية المعتمدة لتصله الأسر المستحقة بكرامة. شارك الرابط مع أهلك وأصدقائك:'
      : 'Discover NAMAA: a platform connecting safe surplus food from restaurants, hotels, and retailers with verified local charities. Share it with friends and family:';

  const activeAwareness = AWARENESS_MESSAGES[awarenessIdx] || AWARENESS_MESSAGES[0];
  const awarenessShareText = lang === 'ar' ? activeAwareness.ar : activeAwareness.en;

  const inviteEstablishmentText =
    lang === 'ar'
      ? 'ندعوكم في المطاعم والمخابز والفنادق والمتاجر الغذائية للانضمام إلى منصة نماء لتحويل فائض الطعام السليم إلى أثر إنساني يصل للجمعيات المعتمدة بكل يسر وتنظيم:'
      : 'We invite restaurants, bakeries, hotels, and grocery stores to join NAMAA and turn safe food surplus into meaningful support through verified charities:';

  const PrevIcon = lang === 'ar' ? ChevronRight : ChevronLeft;
  const NextIcon = lang === 'ar' ? ChevronLeft : ChevronRight;

  return (
    <section
      id="share-impact"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-[#E3E7DF] dark:border-[#223026] namaa-section-enter"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
            {lang === 'ar' ? 'للزوار والأفراد' : 'For Visitors & Community'}
          </p>
          <h2 className="mt-1 text-xl sm:text-2xl font-bold font-display tracking-tight text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar' ? 'شارك الأثر' : 'Share the Impact'}
          </h2>
          <p className="mt-1 text-sm text-[#4B574E] dark:text-[#B7C4BA] max-w-2xl">
            {lang === 'ar'
              ? 'حتى دون حساب منشأة أو جمعية، يمكنك المساهمة في نشر رسالة نماء وإنجازاتها ومضاعفة أثر حفظ النعمة.'
              : 'Even without a charity or business account, you can amplify NAMAA’s mission, real impact, and food-saving awareness.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* 1. Share NAMAA Achievements */}
        <article className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 flex flex-col gap-4 transition-colors hover:border-[#166534]/50 dark:hover:border-emerald-500/50">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#166534]/10 dark:bg-emerald-500/15 text-[#166534] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                {lang === 'ar' ? 'شارك إنجازات نماء' : 'Share NAMAA Achievements'}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar'
                  ? 'انشر أرقام الأثر الفعلية المحققة عبر المنصة لتشجيع مجتمعك على المساهمة.'
                  : 'Share real platform impact figures to inspire wider participation.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] px-3 py-2.5">
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#166534] dark:text-emerald-400">
                {mealsText}
              </div>
              <div className="text-[11px] sm:text-xs text-[#6E7B71] dark:text-[#859489] mt-0.5">
                {lang === 'ar' ? 'وجبة تم إنقاذها' : 'Meals Rescued'}
              </div>
            </div>
            <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] px-3 py-2.5">
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#111812] dark:text-[#F1F5F2]">
                {charitiesText}
              </div>
              <div className="text-[11px] sm:text-xs text-[#6E7B71] dark:text-[#859489] mt-0.5">
                {lang === 'ar' ? 'جمعية مشاركة' : 'Charities'}
              </div>
            </div>
            <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] px-3 py-2.5">
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#111812] dark:text-[#F1F5F2]">
                {donorsText}
              </div>
              <div className="text-[11px] sm:text-xs text-[#6E7B71] dark:text-[#859489] mt-0.5">
                {lang === 'ar' ? 'منشأة مشاركة' : 'Establishments'}
              </div>
            </div>
          </div>

          <ShareActionsBar
            shareKey="achievements"
            shareTitle={lang === 'ar' ? 'إنجازات منصة نماء' : 'NAMAA Impact Achievements'}
            text={achievementsShareText}
            url={shareUrl}
            primaryLabelAr="شارك الإنجازات"
            primaryLabelEn="Share Impact"
            lang={lang}
            copiedKey={copiedKey}
            sharedKey={sharedKey}
            onCopy={copyText}
            onNativeShare={handleNativeShare}
          />
        </article>

        {/* 2. Spread NAMAA's Message */}
        <article className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 flex flex-col gap-4 transition-colors hover:border-[#166534]/50 dark:hover:border-emerald-500/50">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#166534]/10 dark:bg-emerald-500/15 text-[#166534] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                {lang === 'ar' ? 'انشر رسالة نماء' : 'Spread NAMAA’s Message'}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar'
                  ? 'عرّف أصدقاءك وعائلتك بالمنصة ليكونوا جزءًا من مبادرة حفظ النعمة والتكافل.'
                  : 'Introduce friends and family to NAMAA so more people can contribute and spread the word.'}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] px-3.5 py-3 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
            {missionShareText}
          </div>

          <ShareActionsBar
            shareKey="mission"
            shareTitle={lang === 'ar' ? 'منصة نماء لحفظ النعمة' : 'NAMAA Food Rescue Platform'}
            text={missionShareText}
            url={shareUrl}
            primaryLabelAr="شارك رابط المنصة"
            primaryLabelEn="Share Link"
            lang={lang}
            copiedKey={copiedKey}
            sharedKey={sharedKey}
            onCopy={copyText}
            onNativeShare={handleNativeShare}
          />
        </article>

        {/* 3. Spread Awareness */}
        <article className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 flex flex-col gap-4 transition-colors hover:border-[#166534]/50 dark:hover:border-emerald-500/50">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#166534]/10 dark:bg-emerald-500/15 text-[#166534] dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Leaf className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                  {lang === 'ar' ? 'انشر الوعي' : 'Spread Awareness'}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                  {lang === 'ar'
                    ? 'اختر رسالة توعوية قصيرة عن حفظ النعمة والحد من هدر الطعام وشاركها.'
                    : 'Choose a short awareness message on preserving food and reducing waste to share.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setAwarenessIdx((prev) => (prev - 1 + AWARENESS_MESSAGES.length) % AWARENESS_MESSAGES.length)
                }
                aria-label={lang === 'ar' ? 'الرسالة السابقة' : 'Previous message'}
                className="w-8 h-8 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] hover:border-[#166534]/50 flex items-center justify-center cursor-pointer"
              >
                <PrevIcon className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-[#6E7B71] dark:text-[#859489] px-1">
                {awarenessIdx + 1}/{AWARENESS_MESSAGES.length}
              </span>
              <button
                type="button"
                onClick={() => setAwarenessIdx((prev) => (prev + 1) % AWARENESS_MESSAGES.length)}
                aria-label={lang === 'ar' ? 'الرسالة التالية' : 'Next message'}
                className="w-8 h-8 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] hover:border-[#166534]/50 flex items-center justify-center cursor-pointer"
              >
                <NextIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] px-3.5 py-3 text-xs sm:text-sm text-[#111812] dark:text-[#F1F5F2] leading-relaxed font-medium">
            «{awarenessShareText}»
          </div>

          <ShareActionsBar
            shareKey="awareness"
            shareTitle={lang === 'ar' ? 'رسالة وعي لحفظ النعمة' : 'Food Preservation Awareness'}
            text={awarenessShareText}
            url={shareUrl}
            primaryLabelAr="شارك الرسالة التوعوية"
            primaryLabelEn="Share Message"
            lang={lang}
            copiedKey={copiedKey}
            sharedKey={sharedKey}
            onCopy={copyText}
            onNativeShare={handleNativeShare}
          />
        </article>

        {/* 4. Invite an Establishment */}
        <article className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 flex flex-col gap-4 transition-colors hover:border-[#166534]/50 dark:hover:border-emerald-500/50">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#166534]/10 dark:bg-emerald-500/15 text-[#166534] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                {lang === 'ar' ? 'ادعُ منشأة للمشاركة' : 'Invite an Establishment'}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar'
                  ? 'شجّع المطاعم والمخابز والفنادق والمتاجر القريبة على الانضمام وإنقاذ فائض الطعام.'
                  : 'Encourage nearby restaurants, bakeries, hotels, and grocers to join and rescue surplus food.'}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#FAFBF9] dark:bg-[#18241C] px-3.5 py-3 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
            {inviteEstablishmentText}
          </div>

          <ShareActionsBar
            shareKey="invite-establishment"
            shareTitle={lang === 'ar' ? 'دعوة للانضمام إلى منصة نماء' : 'Invitation to Join NAMAA'}
            text={inviteEstablishmentText}
            url={shareUrl}
            primaryLabelAr="أرسل دعوة لمنشأة"
            primaryLabelEn="Invite Establishment"
            lang={lang}
            copiedKey={copiedKey}
            sharedKey={sharedKey}
            onCopy={copyText}
            onNativeShare={handleNativeShare}
          />
        </article>
      </div>
    </section>
  );
}
