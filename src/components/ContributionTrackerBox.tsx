import React, { useEffect, useState, useCallback } from 'react';
import { Search, CheckCircle2, Clock, ArrowRight, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { ContributionTrackResult } from '../shared/types.ts';
import { CITY_LABELS, tLabel } from '../i18n/translations.ts';

interface ContributionTrackerBoxProps {
  externalCode?: string | null;
  onDonateClick?: () => void;
}

export function ContributionTrackerBox({
  externalCode,
  onDonateClick,
}: ContributionTrackerBoxProps) {
  const { lang, apiFetch, notifyToast } = useApp();
  const [codeInput, setCodeInput] = useState('');
  const [result, setResult] = useState<ContributionTrackResult | null>(null);
  const [sampleCodes, setSampleCodes] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const lookupCode = useCallback(
    async (targetCode?: string) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const query = targetCode ? `?code=${encodeURIComponent(targetCode.trim())}` : '';
        const data = await apiFetch<{ result: ContributionTrackResult | null; sample_codes: string[] }>(
          `/api/contributions/track${query}`
        );
        setResult(data.result);
        setSampleCodes(data.sample_codes || []);
        if (data.result && !targetCode) {
          setCodeInput(data.result.tracking_code);
        }
      } catch (err: any) {
        setResult(null);
        setErrorMsg(
          lang === 'ar'
            ? 'لم يتم العثور على مساهمة بهذا الرقم. جرّب أحد الرموز التجريبية الجاهزة.'
            : err.message || 'No contribution or order matched this code.'
        );
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, lang]
  );

  useEffect(() => {
    if (externalCode) {
      setCodeInput(externalCode);
      lookupCode(externalCode);
    } else {
      lookupCode();
    }
  }, [externalCode, lookupCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    lookupCode(codeInput.trim());
  };

  const handleAdvanceDemo = async () => {
    if (!result || result.source_type !== 'demo_contribution') return;
    setAdvancing(true);
    try {
      const data = await apiFetch<{ result: ContributionTrackResult }>('/api/contributions/track/advance', {
        method: 'POST',
        body: JSON.stringify({ code: result.tracking_code }),
      });
      setResult(data.result);
      notifyToast(
        'success',
        lang === 'ar' ? 'تم تحديث مرحلة التتبع التجريبي' : 'Simulated delivery stage updated'
      );
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setAdvancing(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 sm:p-7 space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h3 className="text-lg sm:text-xl font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar' ? 'كيف أعرف أين وصلت مساهمتي؟' : 'Where Did My Contribution Go?'}
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
            {lang === 'ar'
              ? 'أدخل رقم التتبع أو اختر رمزاً تجريبياً جاهزاً لمتابعة وصول الوجبات من الشريك حتى المستفيدين.'
              : 'Enter a tracking code or select a sample code below to follow your meal rescue all the way to the receiving charity.'}
          </p>
        </div>

        {onDonateClick && (
          <button
            type="button"
            onClick={onDonateClick}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start md:self-auto"
          >
            <span>{lang === 'ar' ? 'ساهم بمساهمة جديدة' : 'Make a Contribution'}</span>
            <DirArrow className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Search Form + Quick Sample Codes */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6E7B71] absolute top-3 start-3" />
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder={lang === 'ar' ? 'مثال: CONTRIB-2026-1001 أو ORD-2026-1041' : 'e.g. CONTRIB-2026-1001 or ORD-2026-1041'}
            className="w-full min-h-[42px] ps-9 pe-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[42px] px-5 py-2 rounded-lg border border-[#166534] dark:border-emerald-500 text-[#166534] dark:text-emerald-400 hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          {loading ? '...' : lang === 'ar' ? 'تتبع الآن' : 'Track Status'}
        </button>
      </form>

      {sampleCodes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E7B71] dark:text-[#859489]">
          <span>{lang === 'ar' ? 'جرّب التتبع السريع:' : 'Quick test codes:'}</span>
          {sampleCodes.map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => {
                setCodeInput(sc);
                lookupCode(sc);
              }}
              className={`px-2.5 py-1 rounded border text-xs font-mono transition-colors cursor-pointer ${
                result?.tracking_code === sc
                  ? 'border-[#166534] bg-[#166534]/10 text-[#166534] dark:border-emerald-500 dark:text-emerald-400 font-semibold'
                  : 'border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D]'
              }`}
            >
              {sc}
            </button>
          ))}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* Tracking Result Card */}
      {result && (
        <div className="rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E7B71] dark:text-[#859489]">
                <span className="font-mono font-bold text-[#111812] dark:text-[#F1F5F2]">
                  {result.tracking_code}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#166534] dark:text-emerald-400">
                  {lang === 'ar' ? result.status_label_ar : result.status_label_en}
                </span>
                {result.is_demo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-800 dark:text-amber-300 font-medium">
                      {lang === 'ar' ? 'بيانات تجريبية · محاكاة' : 'Demo Simulation'}
                    </span>
                  </>
                )}
              </div>
              <div className="mt-1 text-sm sm:text-base font-bold text-[#111812] dark:text-[#F1F5F2]">
                {lang === 'ar' ? result.food_name_ar : result.food_name}
              </div>
              <div className="mt-1 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar' ? 'من:' : 'From:'}{' '}
                <span className="font-medium">{lang === 'ar' ? result.donor_name_ar : result.donor_name}</span>
                {' · '}
                {lang === 'ar' ? 'الجمعية المستلمة:' : 'Charity:'}{' '}
                <span className="font-medium">
                  {lang === 'ar' ? result.beneficiary_name_ar : result.beneficiary_name}
                </span>
                {' · '}
                <span>
                  {tLabel(CITY_LABELS, result.city, lang)} ({result.district})
                </span>
                {' · '}
                <span className="font-mono tabular-nums font-semibold">
                  {result.quantity} {lang === 'ar' ? 'وجبة' : 'meals'}
                </span>
                {result.total_amount_sar ? (
                  <>
                    {' · '}
                    <span className="font-mono tabular-nums font-semibold text-[#166534] dark:text-emerald-400">
                      {result.total_amount_sar.toFixed(2)} {lang === 'ar' ? 'ر.س' : 'SAR'}
                    </span>
                  </>
                ) : null}
              </div>
            </div>

            {result.source_type === 'demo_contribution' && result.stage_key !== 'distributed' && (
              <button
                type="button"
                disabled={advancing}
                onClick={handleAdvanceDemo}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs font-semibold cursor-pointer whitespace-nowrap self-start sm:self-center"
              >
                {advancing
                  ? '...'
                  : lang === 'ar'
                  ? 'تحديث للمرحلة التالية (محاكاة)'
                  : 'Simulate Next Stage'}
              </button>
            )}
          </div>

          {/* 4-Step Visual Timeline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {result.timeline.map((step, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                  step.done
                    ? 'border-[#166534] bg-[#166534]/10 text-[#111812] dark:text-[#F1F5F2] dark:border-emerald-500'
                    : 'border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-[#6E7B71] dark:text-[#859489]'
                }`}
              >
                {step.done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#166534] dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Clock className="w-4 h-4 text-[#6E7B71] shrink-0 mt-0.5" />
                )}
                <div className="font-medium leading-snug">
                  {lang === 'ar' ? step.label_ar : step.label_en}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
