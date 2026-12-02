import React, { useEffect, useState, useCallback } from 'react';
import {
  Store,
  Plus,
  MapPin,
  Clock,
  PackagePlus,
  ArrowRight,
  ArrowLeft,
  Info,
  X,
  Phone,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ResilientImage } from '../components/ResilientImage.tsx';
import type { CommercialPartner, PartnerBranch, Donation, VerifiedCharitySummary } from '../shared/types.ts';
import {
  CATEGORY_LABELS,
  CITY_LABELS,
  STORAGE_LABELS,
  URGENCY_LABELS,
  tLabel,
} from '../i18n/translations.ts';

export function CommercialPartnersPage() {
  const { lang, t, user, navigate, apiFetch, notifyToast } = useApp();
  const [partners, setPartners] = useState<CommercialPartner[]>([]);
  const [branches, setBranches] = useState<PartnerBranch[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<number | null>(null);
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<number | 'all'>('all');
  const [loading, setLoading] = useState(true);

  const [showAddBranch, setShowAddBranch] = useState(false);
  const [branchSubmitting, setBranchSubmitting] = useState(false);
  const [branchForm, setBranchForm] = useState({
    branch_name: '',
    branch_name_ar: '',
    city: 'Riyadh',
    district: '',
    pickup_address: '',
    manager_name: '',
    phone: '',
  });

  const [surplusBranch, setSurplusBranch] = useState<PartnerBranch | null>(null);
  const [surplusSubmitting, setSurplusSubmitting] = useState(false);
  const [charities, setCharities] = useState<VerifiedCharitySummary[]>([]);
  const defaultDeadline = new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 16);
  const [surplusForm, setSurplusForm] = useState({
    food_name: '',
    food_name_ar: '',
    category: 'bakery',
    quantity_meals: 60,
    estimated_weight_kg: 25,
    pickup_deadline: defaultDeadline,
    storage_requirement: 'ambient',
    packaging_details: 'Sealed clean cartons / food-grade packaging',
    allergens: 'Check item label',
    urgency: 'high',
    notes: '',
    unit_price_sar: '',
    sponsored_beneficiary_id: '',
    safety_confirmed: false,
  });

  const canManageStores = user?.role === 'donor' || user?.role === 'admin';
  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const loadData = useCallback(
    async (partnerIdOverride?: number | null) => {
      setLoading(true);
      try {
        const partnerRes = await apiFetch<{ partners: CommercialPartner[]; branches: PartnerBranch[] }>(
          '/api/partners'
        );
        setPartners(partnerRes.partners);
        setBranches(partnerRes.branches);

        const activePartnerId =
          partnerIdOverride !== undefined
            ? partnerIdOverride
            : selectedPartnerId ?? partnerRes.partners[0]?.id ?? null;

        if (activePartnerId !== null && selectedPartnerId === null) {
          setSelectedPartnerId(activePartnerId);
        }

        const donUrl = activePartnerId
          ? `/api/donations?partner_id=${activePartnerId}`
          : '/api/donations';
        const donRes = await apiFetch<{ donations: Donation[] }>(donUrl);
        setDonations(donRes.donations);
      } catch (err: any) {
        notifyToast('error', err.message);
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, notifyToast, selectedPartnerId]
  );

  useEffect(() => {
    loadData();
    apiFetch<{ charities: VerifiedCharitySummary[] }>('/api/sponsorship/verified-charities')
      .then((res) => setCharities(res.charities || []))
      .catch(() => {});
  }, [loadData, apiFetch]);

  const handleSelectPartner = async (id: number) => {
    setSelectedPartnerId(id);
    setSelectedBranchFilter('all');
    setShowAddBranch(false);
    try {
      const donRes = await apiFetch<{ donations: Donation[] }>(`/api/donations?partner_id=${id}`);
      setDonations(donRes.donations);
    } catch {
      // fallback handled on next refresh
    }
  };

  const selectedPartner = partners.find((p) => p.id === selectedPartnerId) || partners[0] || null;
  const partnerBranches = selectedPartner
    ? branches.filter((b) => b.partner_id === selectedPartner.id)
    : [];

  const filteredDonations = donations.filter((d) => {
    if (selectedPartner && d.partner_id !== selectedPartner.id) return false;
    if (selectedBranchFilter !== 'all' && d.branch_id !== selectedBranchFilter) return false;
    return true;
  });

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartner) return;
    setBranchSubmitting(true);
    try {
      await apiFetch(`/api/partners/${selectedPartner.id}/branches`, {
        method: 'POST',
        body: JSON.stringify({
          ...branchForm,
          branch_name: branchForm.branch_name || branchForm.branch_name_ar,
          branch_name_ar: branchForm.branch_name_ar || branchForm.branch_name,
        }),
      });
      notifyToast(
        'success',
        lang === 'ar'
          ? 'تمت إضافة الفرع بنجاح وربطه بمنظومة نَماء.'
          : 'Branch added and connected to the NAMAA ecosystem.'
      );
      setBranchForm({
        branch_name: '',
        branch_name_ar: '',
        city: 'Riyadh',
        district: '',
        pickup_address: '',
        manager_name: '',
        phone: '',
      });
      setShowAddBranch(false);
      await loadData(selectedPartner.id);
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setBranchSubmitting(false);
    }
  };

  const handleCreateSurplus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!surplusBranch) return;
    if (!surplusForm.safety_confirmed) {
      notifyToast(
        'error',
        lang === 'ar'
          ? 'يرجى الإقرار بأن الفائض نظيف وغير مستخدم قبل التسجيل.'
          : 'Please confirm that the surplus food is clean and unused.'
      );
      return;
    }
    setSurplusSubmitting(true);
    try {
      const res = await apiFetch<{ donation: Donation }>(
        `/api/partners/branches/${surplusBranch.id}/surplus`,
        {
          method: 'POST',
            body: JSON.stringify({
              ...surplusForm,
              food_name: surplusForm.food_name || surplusForm.food_name_ar,
              food_name_ar: surplusForm.food_name_ar || surplusForm.food_name,
              unit_price_sar: Number(surplusForm.unit_price_sar) > 0 ? Number(surplusForm.unit_price_sar) : 0,
              sponsored_beneficiary_id: surplusForm.sponsored_beneficiary_id
                ? Number(surplusForm.sponsored_beneficiary_id)
                : null,
            }),
          }
        );
        notifyToast(
          'success',
          lang === 'ar'
            ? 'تم تسجيل فائض الفرع وإشعار الجمعيات المطابقة بنجاح!'
            : 'Branch surplus logged and matched charities notified!'
        );
        setSurplusBranch(null);
        setSurplusForm({
          food_name: '',
          food_name_ar: '',
          category: 'bakery',
          quantity_meals: 60,
          estimated_weight_kg: 25,
          pickup_deadline: new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 16),
          storage_requirement: 'ambient',
          packaging_details: 'Sealed clean cartons / food-grade packaging',
          allergens: 'Check item label',
          urgency: 'high',
          notes: '',
          unit_price_sar: '',
          sponsored_beneficiary_id: '',
          safety_confirmed: false,
        });
      if (res.donation?.id) {
        await loadData(selectedPartner?.id ?? null);
      }
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setSurplusSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#166534] dark:text-emerald-400">
            {lang === 'ar' ? 'توسعة منظومة الفائض الغذائي' : 'Retail Surplus Integration'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold font-display">
            {t.nav.partners}
          </h1>
          <p className="mt-1.5 text-sm text-[#4B574E] dark:text-[#B7C4BA] max-w-2xl">
            {lang === 'ar'
              ? 'إدارة فروع الجهات التجارية المستهدفة وتسجيل فائض الطعام النظيف وغير المستخدم لربطه مباشرةً بالجمعيات وطلبات الاستلام ونظام النقاط وأثر نماء.'
              : 'Manage branches for targeted commercial retailers and record clean, unused surplus food directly into NAMAA charity requests, order tracking, Trust Score, and impact reporting.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('browse')}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.nav.donations}
          </button>
          <button
            type="button"
            onClick={() => navigate('requests')}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.nav.requests}
          </button>
        </div>
      </div>

      {/* Explicit Non-Endorsement / Targeted Status Notice */}
      <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4 sm:p-5 flex items-start gap-3">
        <Info className="w-5 h-5 text-[#166534] dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
          <span className="font-semibold text-[#111812] dark:text-[#F1F5F2]">
            {lang === 'ar' ? 'تنويه حول حالة الشراكة:' : 'Targeted Partner Notice:'}
          </span>{' '}
          {lang === 'ar'
            ? 'الجهات التالية (بنده، أسواق العثيم، النوري، كارفور) مضافة كشركاء تجاريين مستهدفين فقط ضمن الجاهزية التشغيلية للمنصة، ولا يعني وجودها موافقة رسمية أو شراكة تعاقدية معتمدة حالياً.'
            : 'Panda, Othaim Markets, Al Nouri, and Carrefour are included solely as targeted prospective commercial partners for operational readiness. Listing them here does not imply official approval or an active commercial endorsement.'}
        </div>
      </div>

      {/* 4 Targeted Commercial Partner Selector Cards */}
      {loading && partners.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-32 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {partners.map((p) => {
            const isSelected = selectedPartner?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPartner(p.id)}
                className={`text-start rounded-xl border p-5 transition-colors cursor-pointer flex flex-col justify-between min-h-[132px] ${
                  isSelected
                    ? 'border-[#166534] dark:border-emerald-500 bg-[#EFF2EC] dark:bg-[#19251D]'
                    : 'border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:bg-[#F7F8F5] dark:hover:bg-[#17221B]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Store
                      className={`w-5 h-5 shrink-0 ${
                        isSelected
                          ? 'text-[#166534] dark:text-emerald-400'
                          : 'text-[#6E7B71] dark:text-[#859489]'
                      }`}
                    />
                    <span className="text-base font-bold font-display text-[#111812] dark:text-[#F1F5F2]">
                      {lang === 'ar' ? p.name_ar : p.name_en}
                    </span>
                  </div>
                </div>

                <div className="mt-3 text-xs text-[#6E7B71] dark:text-[#859489]">
                  {lang === 'ar' ? 'جهة تجارية مستهدفة' : 'Targeted commercial partner'}
                </div>

                <div className="mt-3 pt-3 border-t border-[#E3E7DF] dark:border-[#223026] flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-[#4B574E] dark:text-[#B7C4BA]">
                    {p.branch_count ?? 0} {lang === 'ar' ? 'فروع' : 'branches'}
                  </span>
                  <span className="font-semibold text-[#166534] dark:text-emerald-400">
                    {p.active_surplus_count ?? 0} {lang === 'ar' ? 'فائض نشط' : 'active'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Partner Branches & Add Branch */}
      {selectedPartner && (
        <section className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[#6E7B71] dark:text-[#859489]">
                {lang === 'ar' ? 'إدارة الفروع · جهة مستهدفة' : 'Branch Directory · Targeted Partner'}
              </div>
              <h2 className="mt-0.5 text-xl font-bold font-display">
                {lang === 'ar' ? selectedPartner.name_ar : selectedPartner.name_en}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar' ? selectedPartner.target_note_ar : selectedPartner.target_note_en}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {canManageStores ? (
                <button
                  type="button"
                  onClick={() => setShowAddBranch((v) => !v)}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إضافة فرع جديد' : 'Add Branch'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-xs sm:text-sm font-medium hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer whitespace-nowrap"
                >
                  {lang === 'ar'
                    ? 'سجّل كجهة مانحة أو مدير لإضافة الفروع والفائض'
                    : 'Sign in as Donor/Admin to add branches & surplus'}
                </button>
              )}
            </div>
          </div>

          {/* Add Branch Form */}
          {showAddBranch && canManageStores && (
            <form
              onSubmit={handleCreateBranch}
              className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {lang === 'ar'
                    ? `إضافة فرع جديد لـ ${selectedPartner.name_ar}`
                    : `Add New Branch for ${selectedPartner.name_en}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddBranch(false)}
                  className="p-1.5 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'اسم الفرع (عربي)' : 'Branch Name (Arabic)'}
                  </label>
                  <input
                    type="text"
                    required={lang === 'ar'}
                    value={branchForm.branch_name_ar}
                    onChange={(e) => setBranchForm({ ...branchForm, branch_name_ar: e.target.value })}
                    placeholder="مثال: فرع العليا"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'اسم الفرع (إنجليزي)' : 'Branch Name (English)'}
                  </label>
                  <input
                    type="text"
                    required={lang === 'en'}
                    value={branchForm.branch_name}
                    onChange={(e) => setBranchForm({ ...branchForm, branch_name: e.target.value })}
                    placeholder="e.g. Al-Olaya Branch"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t.common.city}
                  </label>
                  <select
                    value={branchForm.city}
                    onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
                  >
                    {Object.keys(CITY_LABELS).map((c) => (
                      <option key={c} value={c}>
                        {tLabel(CITY_LABELS, c, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'الحي' : 'District'}
                  </label>
                  <input
                    type="text"
                    required
                    value={branchForm.district}
                    onChange={(e) => setBranchForm({ ...branchForm, district: e.target.value })}
                    placeholder={lang === 'ar' ? 'الحي...' : 'District...'}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'موقع الاستلام التفصيلي' : 'Pickup Gate / Address'}
                  </label>
                  <input
                    type="text"
                    required
                    value={branchForm.pickup_address}
                    onChange={(e) => setBranchForm({ ...branchForm, pickup_address: e.target.value })}
                    placeholder={lang === 'ar' ? 'بوابة الاستلام الخلفية...' : 'Receiving Bay B...'}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'مسؤول الفرع / الجوال' : 'Branch Contact & Phone'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={branchForm.manager_name}
                      onChange={(e) => setBranchForm({ ...branchForm, manager_name: e.target.value })}
                      placeholder={lang === 'ar' ? 'الاسم' : 'Name'}
                      className="w-full min-h-[42px] px-2.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm"
                    />
                    <input
                      type="text"
                      value={branchForm.phone}
                      onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })}
                      placeholder="05XXXXXXXX"
                      className="w-full min-h-[42px] px-2.5 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddBranch(false)}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-sm cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={branchSubmitting}
                  className="min-h-[40px] px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer"
                >
                  {branchSubmitting ? '...' : lang === 'ar' ? 'حفظ الفرع' : 'Save Branch'}
                </button>
              </div>
            </form>
          )}

          {/* Branch Cards */}
          {partnerBranches.length === 0 ? (
            <p className="text-sm text-[#6E7B71] dark:text-[#859489]">{t.common.noData}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {partnerBranches.map((branch) => {
                const isFiltered = selectedBranchFilter === branch.id;
                return (
                  <div
                    key={branch.id}
                    className={`rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isFiltered
                        ? 'border-[#166534] dark:border-emerald-500 bg-[#F7F8F5] dark:bg-[#0B110D]'
                        : 'border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5]/60 dark:bg-[#0B110D]/60'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold">
                          {lang === 'ar' ? branch.branch_name_ar : branch.branch_name}
                        </h3>
                        <span className="text-xs font-mono tabular-nums font-semibold text-[#166534] dark:text-emerald-400 shrink-0">
                          {branch.active_surplus_count ?? 0}{' '}
                          {lang === 'ar' ? 'فائض متاح' : 'active'}
                        </span>
                      </div>
                      <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#6E7B71]" />
                        <span>
                          {tLabel(CITY_LABELS, branch.city, lang)} ({branch.district}) ·{' '}
                          {branch.pickup_address}
                        </span>
                      </div>
                      {(branch.manager_name || branch.phone) && (
                        <div className="text-xs text-[#6E7B71] dark:text-[#859489] flex flex-wrap items-center gap-3 pt-0.5">
                          {branch.manager_name && (
                            <span className="inline-flex items-center gap-1">
                              <UserIcon className="w-3 h-3" />
                              {branch.manager_name}
                            </span>
                          )}
                          {branch.phone && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3" />
                              {branch.phone}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E3E7DF] dark:border-[#223026]">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedBranchFilter(isFiltered ? 'all' : branch.id)
                        }
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs font-medium hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer"
                      >
                        {isFiltered
                          ? lang === 'ar'
                            ? 'عرض كل الفروع'
                            : 'Show All Branches'
                          : lang === 'ar'
                          ? 'تصفية فائض هذا الفرع'
                          : 'Filter Surplus'}
                      </button>

                      {canManageStores && (
                        <button
                          type="button"
                          onClick={() => setSurplusBranch(branch)}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'تسجيل فائض نظيف' : 'Log Clean Surplus'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Surplus Listings from Selected Partner / Branches */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold font-display">
              {lang === 'ar'
                ? `الفائض المتاح لدى ${selectedPartner ? selectedPartner.name_ar : 'الشركاء المستهدفين'}`
                : `Available Clean Surplus — ${selectedPartner ? selectedPartner.name_en : 'Targeted Partners'}`}
            </h2>
            <p className="text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] mt-1">
              {lang === 'ar'
                ? 'ترتبط هذه القوائم مباشرةً بنظام طلبات الجمعيات والمطابقة الذكية وتتبع QR.'
                : 'Connected directly to verified charity requests, Smart Matching, and QR order tracking.'}
            </p>
          </div>
          {selectedBranchFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedBranchFilter('all')}
              className="text-xs font-semibold text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer self-start sm:self-auto"
            >
              {lang === 'ar' ? 'عرض جميع الفروع' : 'Clear branch filter'}
            </button>
          )}
        </div>

        {filteredDonations.length === 0 ? (
          <div className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-8 sm:p-10 text-center space-y-3">
            <p className="text-sm text-[#6E7B71] dark:text-[#859489]">
              {lang === 'ar'
                ? 'لا توجد قوائم فائض نشطة مسجلة لهذا الاختيار حالياً.'
                : 'No active branch surplus listings recorded for this selection yet.'}
            </p>
            {canManageStores && partnerBranches[0] && (
              <button
                type="button"
                onClick={() => setSurplusBranch(partnerBranches[0])}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <PackagePlus className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? `سجّل أول فائض لفرع ${partnerBranches[0].branch_name_ar}`
                    : `Log First Surplus for ${partnerBranches[0].branch_name}`}
                </span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDonations.map((d) => (
              <article
                key={d.id}
                className="rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] w-full overflow-hidden">
                  <ResilientImage
                    src={d.photo_url}
                    alt={lang === 'ar' ? d.food_name_ar : d.food_name}
                    className="w-full h-full object-cover"
                    fallbackTitle={d.food_name}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  {d.is_sample === 1 && (
                    <div className="mb-2 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                      {lang === 'ar'
                        ? 'بيانات تجريبية · ليست عرضًا حقيقيًا'
                        : 'Sample Demo · Not a Real Offer'}
                    </div>
                  )}
                  <div className="text-xs text-[#6E7B71] dark:text-[#859489] flex flex-wrap items-center gap-1.5">
                    <span>{tLabel(CATEGORY_LABELS, d.category, lang)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {tLabel(CITY_LABELS, d.city, lang)} ({d.district})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{tLabel(STORAGE_LABELS, d.storage_requirement, lang)}</span>
                  </div>

                  <h3 className="mt-2 text-base font-semibold line-clamp-2">
                    {lang === 'ar' ? d.food_name_ar : d.food_name}
                  </h3>

                  <p className="mt-1 text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                    {lang === 'ar' ? d.partner_name_ar : d.partner_name} ·{' '}
                    {lang === 'ar' ? d.branch_name_ar : d.branch_name}
                  </p>

                  <div className="mt-2.5 text-xs text-[#6E7B71] dark:text-[#859489] flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lang === 'ar' ? 'الصلاحية والاستلام قبل:' : 'Pickup before:'}{' '}
                        <span className="font-mono">
                          {new Date(d.pickup_deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </span>
                    </span>
                    {d.unit_price_sar && d.unit_price_sar > 0 ? (
                      <span className="font-mono font-semibold text-[#111812] dark:text-[#F1F5F2]">
                        {d.unit_price_sar.toFixed(2)} {lang === 'ar' ? 'ر.س' : 'SAR'}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#E3E7DF] dark:border-[#223026]">
                    <span className="text-sm font-mono font-bold tabular-nums text-[#166534] dark:text-emerald-400">
                      {d.available_meals} / {d.quantity_meals} {t.common.meals}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('donation-details', String(d.id))}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>
                        {lang === 'ar' ? 'عرض وطلب الاستلام' : 'View & Request'}
                      </span>
                      <DirArrow className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Log Clean Unused Surplus Modal for a Specific Branch */}
      {surplusBranch && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[#166534] dark:text-emerald-400 font-semibold">
                  {selectedPartner ? (lang === 'ar' ? selectedPartner.name_ar : selectedPartner.name_en) : ''} ·{' '}
                  {lang === 'ar' ? surplusBranch.branch_name_ar : surplusBranch.branch_name}
                </div>
                <h3 className="mt-0.5 text-lg font-bold font-display">
                  {lang === 'ar'
                    ? 'تسجيل فائض طعام نظيف وغير مستخدم'
                    : 'Log Clean & Unused Branch Surplus'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSurplusBranch(null)}
                className="p-2 rounded-lg hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSurplus} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'وصف الفائض (عربي)' : 'Food Item (Arabic)'}
                  </label>
                  <input
                    type="text"
                    required={lang === 'ar'}
                    value={surplusForm.food_name_ar}
                    onChange={(e) => setSurplusForm({ ...surplusForm, food_name_ar: e.target.value })}
                    placeholder="مثال: مخبوزات طازجة وصناديق خضار غير مفتوحة"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'وصف الفائض (إنجليزي)' : 'Food Item (English)'}
                  </label>
                  <input
                    type="text"
                    required={lang === 'en'}
                    value={surplusForm.food_name}
                    onChange={(e) => setSurplusForm({ ...surplusForm, food_name: e.target.value })}
                    placeholder="e.g. Unopened Fresh Bakery & Produce Crates"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t.common.category}
                  </label>
                  <select
                    value={surplusForm.category}
                    onChange={(e) => setSurplusForm({ ...surplusForm, category: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  >
                    {Object.keys(CATEGORY_LABELS).map((k) => (
                      <option key={k} value={k}>
                        {tLabel(CATEGORY_LABELS, k, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'الكمية (حصة/وجبة)' : 'Quantity (Meals/Packs)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={surplusForm.quantity_meals}
                    onChange={(e) => {
                      const q = Number(e.target.value);
                      setSurplusForm({
                        ...surplusForm,
                        quantity_meals: q,
                        estimated_weight_kg: Math.round(q * 0.42 * 10) / 10,
                      });
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'الوزن التقديري (كجم)' : 'Est. Weight (kg)'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0.5}
                    value={surplusForm.estimated_weight_kg}
                    onChange={(e) =>
                      setSurplusForm({ ...surplusForm, estimated_weight_kg: Number(e.target.value) })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'الصلاحية ووقت الاستلام' : 'Validity & Pickup Time'}
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={surplusForm.pickup_deadline}
                    onChange={(e) =>
                      setSurplusForm({ ...surplusForm, pickup_deadline: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t.common.storage}
                  </label>
                  <select
                    value={surplusForm.storage_requirement}
                    onChange={(e) =>
                      setSurplusForm({ ...surplusForm, storage_requirement: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  >
                    {Object.keys(STORAGE_LABELS).map((s) => (
                      <option key={s} value={s}>
                        {tLabel(STORAGE_LABELS, s, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t.common.urgency}
                  </label>
                  <select
                    value={surplusForm.urgency}
                    onChange={(e) => setSurplusForm({ ...surplusForm, urgency: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  >
                    {Object.keys(URGENCY_LABELS).map((u) => (
                      <option key={u} value={u}>
                        {tLabel(URGENCY_LABELS, u, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  {lang === 'ar' ? 'ملاحظات الاستلام من الفرع' : 'Branch Pickup Notes'}
                </label>
                <input
                  type="text"
                  value={surplusForm.notes}
                  onChange={(e) => setSurplusForm({ ...surplusForm, notes: e.target.value })}
                  placeholder={
                    lang === 'ar'
                      ? 'مثال: جاهز للاستلام من بوابة التوريد...'
                      : 'e.g. Ready at Back Receiving Dock B...'
                  }
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar'
                      ? 'سعر الوحدة لقسم «تبرّع معنا» (ر.س — اختياري)'
                      : 'Donate With Us Unit Price (SAR — Optional)'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={surplusForm.unit_price_sar}
                    onChange={(e) => setSurplusForm({ ...surplusForm, unit_price_sar: e.target.value })}
                    placeholder="0.00"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar'
                      ? 'الجمعية المعتمدة المستلمة (عند تحديد سعر)'
                      : 'Verified Receiving Charity (If Priced)'}
                  </label>
                  <select
                    value={surplusForm.sponsored_beneficiary_id}
                    required={Number(surplusForm.unit_price_sar) > 0}
                    onChange={(e) =>
                      setSurplusForm({ ...surplusForm, sponsored_beneficiary_id: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-sm"
                  >
                    <option value="">
                      {lang === 'ar' ? 'اختر جمعية موثقة...' : 'Select Verified Charity...'}
                    </option>
                    {charities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'ar' ? c.organization_name_ar : c.organization_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={surplusForm.safety_confirmed}
                  onChange={(e) =>
                    setSurplusForm({ ...surplusForm, safety_confirmed: e.target.checked })
                  }
                  className="mt-0.5 accent-[#166534] w-4 h-4 shrink-0"
                />
                <span>
                  {lang === 'ar'
                    ? 'أقر بأن هذا الفائض نظيف، سليم، غير مستخدم أو مفتوح، وصالح للاستهلاك الآدمي حتى الموعد المحدد للاستلام.'
                    : 'I confirm this surplus food is clean, untouched, unused, and safe for human consumption until the specified pickup deadline.'}
                </span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSurplusBranch(null)}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] text-sm font-medium cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={surplusSubmitting}
                  className="min-h-[42px] px-5 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold cursor-pointer"
                >
                  {surplusSubmitting
                    ? '...'
                    : lang === 'ar'
                    ? 'تسجيل الفائض ونشره للجمعيات'
                    : 'Publish Surplus to Charities'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
