import React, { useEffect, useState } from 'react';
import { Shield, MapPin, ZoomIn, ZoomOut, Navigation } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { CITY_LABELS, tLabel } from '../i18n/translations.ts';

interface MapPayload {
  donors: any[];
  donations: any[];
  beneficiaries: any[];
  deliveries: any[];
}

const CITY_CENTERS: Record<string, { lat: number; lng: number; span: number }> = {
  Riyadh: { lat: 24.7136, lng: 46.695, span: 0.28 },
  Jeddah: { lat: 21.565, lng: 39.18, span: 0.18 },
  Dammam: { lat: 26.405, lng: 50.08, span: 0.18 },
};

export function InteractiveMapPage() {
  const { lang, navigate, apiFetch } = useApp();
  const [data, setData] = useState<MapPayload>({ donors: [], donations: [], beneficiaries: [], deliveries: [] });
  const [city, setCity] = useState<'Riyadh' | 'Jeddah' | 'Dammam'>('Riyadh');
  const [zoom, setZoom] = useState(1);
  const [layers, setLayers] = useState({
    donors: true,
    donations: true,
    beneficiaries: true,
    deliveries: true,
  });
  const [selected, setSelected] = useState<{ kind: string; item: any } | null>(null);

  useEffect(() => {
    apiFetch<MapPayload>('/api/map').then(setData).catch(() => {});
  }, [apiFetch]);

  const center = CITY_CENTERS[city];
  const span = center.span / zoom;

  const project = (lat: number, lng: number) => {
    const x = ((lng - (center.lng - span / 2)) / span) * 800;
    const y = (1 - (lat - (center.lat - span / 2)) / span) * 480;
    return { x, y };
  };

  const cityDonors = data.donors.filter((d) => d.city === city);
  const cityDonations = data.donations.filter((d) => d.city === city);
  const cityBeneficiaries = data.beneficiaries.filter((b) => b.city === city);
  const cityDeliveries = data.deliveries.filter((del) => del.pickup_city === city);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display">
            {lang === 'ar' ? 'الخريطة التفاعلية لإنقاذ الغذاء' : 'Interactive Food Rescue Map'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#4B574E] dark:text-[#B7C4BA] flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-[#166534] dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'ar'
                ? 'تُعرض مواقع الجمعيات المستفيدة كنطاقات جغرافية عامة لحماية الخصوصية ومنع كشف العناوين الحساسة.'
                : 'Privacy Control Active: Beneficiary organizations render as blurred neighborhood zones rather than exact street pins.'}
            </span>
          </p>
        </div>

        {/* City Selector */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EFF2EC] dark:bg-[#19251D] self-start">
          {(['Riyadh', 'Jeddah', 'Dammam'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCity(c);
                setSelected(null);
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                city === c
                  ? 'bg-white dark:bg-[#121B15] text-[#111812] dark:text-white shadow-xs'
                  : 'text-[#4B574E] dark:text-[#B7C4BA]'
              }`}
            >
              {tLabel(CITY_LABELS, c, lang)}
            </button>
          ))}
        </div>
      </div>

      {/* Layer toggles */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-4">
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={layers.donations}
              onChange={(e) => setLayers({ ...layers, donations: e.target.checked })}
              className="accent-[#166534]"
            />
            <span>{lang === 'ar' ? 'فائض طعام متاح' : 'Available Surplus'} ({cityDonations.length})</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={layers.donors}
              onChange={(e) => setLayers({ ...layers, donors: e.target.checked })}
              className="accent-[#166534]"
            />
            <span>{lang === 'ar' ? 'الجهات المانحة' : 'Food Donors'} ({cityDonors.length})</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={layers.beneficiaries}
              onChange={(e) => setLayers({ ...layers, beneficiaries: e.target.checked })}
              className="accent-[#166534]"
            />
            <span>{lang === 'ar' ? 'نطاقات الجمعيات (خصوصية)' : 'Protected Charity Zones'} ({cityBeneficiaries.length})</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={layers.deliveries}
              onChange={(e) => setLayers({ ...layers, deliveries: e.target.checked })}
              className="accent-[#166534]"
            />
            <span>{lang === 'ar' ? 'مسارات التوصيل النشطة' : 'Active Deliveries'} ({cityDeliveries.length})</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}
            aria-label="Zoom out"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono tabular-nums">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, z + 0.2))}
            aria-label="Zoom in"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Vector GIS Canvas */}
        <div className="lg:col-span-8 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#EFF2EC] dark:bg-[#0F1812] overflow-hidden relative">
          <svg viewBox="0 0 800 480" className="w-full aspect-[5/3] h-auto max-h-[480px] block select-none">
            {/* Urban Street Grid */}
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  className="stroke-[#DCE2D7] dark:stroke-[#1B2920]"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="800" height="480" fill="url(#grid)" />

            {/* Stylized Saudi Arterial Roadways */}
            <path
              d="M 0 240 Q 400 210 800 250 M 390 0 Q 420 240 370 480 M 140 0 L 640 480"
              fill="none"
              className="stroke-[#CFD7C9] dark:stroke-[#223328]"
              strokeWidth="4"
            />

            {/* Active Delivery Routes */}
            {layers.deliveries &&
              cityDeliveries.map((del) => {
                const p1 = project(del.pickup_lat, del.pickup_lng);
                const p2 = project(del.drop_lat, del.drop_lng);
                const midX = (p1.x + p2.x) / 2;
                const midY = (p1.y + p2.y) / 2;
                return (
                  <g key={`del-${del.id}`} onClick={() => setSelected({ kind: 'delivery', item: del })} className="cursor-pointer">
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#D97706"
                      strokeWidth="2.5"
                      strokeDasharray="6 4"
                    />
                    <circle cx={midX} cy={midY} r="9" fill="#D97706" />
                    <text x={midX} y={midY + 3} textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="bold">
                      ↗
                    </text>
                  </g>
                );
              })}

            {/* Beneficiary Privacy Radius Zones */}
            {layers.beneficiaries &&
              cityBeneficiaries.map((b) => {
                const { x, y } = project(b.lat, b.lng);
                return (
                  <g key={`ben-${b.id}`} onClick={() => setSelected({ kind: 'beneficiary', item: b })} className="cursor-pointer">
                    <circle
                      cx={x}
                      cy={y}
                      r="36"
                      className="fill-sky-600/15 stroke-sky-700/50 dark:stroke-sky-400/60"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                    <circle cx={x} cy={y} r="7" className="fill-sky-700 dark:fill-sky-400" />
                    <text
                      x={x}
                      y={y + 20}
                      textAnchor="middle"
                      fontSize="10"
                      className="fill-[#111812] dark:fill-[#F1F5F2] font-medium"
                    >
                      {b.district}
                    </text>
                  </g>
                );
              })}

            {/* Verified Food Donors */}
            {layers.donors &&
              cityDonors.map((d) => {
                const { x, y } = project(d.lat, d.lng);
                return (
                  <g key={`dn-${d.id}`} onClick={() => setSelected({ kind: 'donor', item: d })} className="cursor-pointer">
                    <circle cx={x} cy={y} r="9" className="fill-[#166534] dark:fill-emerald-500 stroke-white" strokeWidth="2" />
                    <text
                      x={x}
                      y={y - 14}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      className="fill-[#111812] dark:fill-[#F1F5F2]"
                    >
                      {lang === 'ar' ? d.organization_name_ar : d.organization_name}
                    </text>
                  </g>
                );
              })}

            {/* Available Surplus Pins */}
            {layers.donations &&
              cityDonations.map((don) => {
                const { x, y } = project(don.lat, don.lng);
                return (
                  <g
                    key={`don-${don.id}`}
                    onClick={() => setSelected({ kind: 'donation', item: don })}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - 14}
                      y={y + 8}
                      width="28"
                      height="16"
                      rx="4"
                      className="fill-amber-600"
                    />
                    <text x={x} y={y + 19} textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="bold">
                      {don.available_meals}
                    </text>
                  </g>
                );
              })}
          </svg>

          {/* Map Legend */}
          <div className="px-4 py-3 border-t border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] flex flex-wrap gap-5 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#166534] inline-block" />
              {lang === 'ar' ? 'جهة مانحة' : 'Donor'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-600 inline-block" />
              {lang === 'ar' ? 'عدد الوجبات المتاحة' : 'Available Meals'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-sky-600/40 border border-sky-700 inline-block" />
              {lang === 'ar' ? 'نطاق جمعية محمي' : 'Masked Charity Zone'}
            </span>
          </div>
        </div>

        {/* Selected Inspector Panel */}
        <div className="lg:col-span-4 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] p-6 space-y-4">
          <h2 className="text-base font-bold font-display flex items-center gap-2">
            <Navigation className="w-4 h-4 text-[#166534] dark:text-emerald-400" />
            <span>{lang === 'ar' ? 'تفاصيل الموقع المحدد' : 'Location Inspector'}</span>
          </h2>

          {!selected ? (
            <div className="text-sm text-[#6E7B71] dark:text-[#859489] space-y-3">
              <p>
                {lang === 'ar'
                  ? 'انقر على أي علامة أو نطاق على الخريطة لعرض تفاصيل الفائض أو مسار التوصيل.'
                  : 'Select any donor pin, surplus badge, protected charity zone, or active route on the map.'}
              </p>
              <div className="pt-3 border-t border-[#E3E7DF] dark:border-[#223026] space-y-2">
                <div className="text-xs font-semibold text-[#111812] dark:text-[#F1F5F2]">
                  {lang === 'ar' ? `النشاط في ${tLabel(CITY_LABELS, city, lang)}` : `${city} Live Snapshot`}
                </div>
                {cityDonations.map((don) => (
                  <button
                    key={don.id}
                    type="button"
                    onClick={() => setSelected({ kind: 'donation', item: don })}
                    className="w-full text-start p-3 rounded-lg border border-[#E3E7DF] dark:border-[#223026] hover:bg-[#EFF2EC] dark:hover:bg-[#19251D] text-xs cursor-pointer"
                  >
                    <div className="font-semibold">{lang === 'ar' ? don.food_name_ar : don.food_name}</div>
                    <div className="text-[#6E7B71] mt-0.5">
                      {don.district} · <span className="font-mono">{don.available_meals} meals</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : selected.kind === 'donation' ? (
            <div className="space-y-3 text-sm">
              <div className="text-xs text-[#6E7B71]">{selected.item.city} · {selected.item.district}</div>
              <div className="text-base font-bold">{lang === 'ar' ? selected.item.food_name_ar : selected.item.food_name}</div>
              <div className="font-mono text-[#166534] dark:text-emerald-400 font-bold">
                {selected.item.available_meals} {lang === 'ar' ? 'وجبة متاحة' : 'meals available'}
              </div>
              <button
                type="button"
                onClick={() => navigate('donation-details', String(selected.item.id))}
                className="w-full py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'فتح تفاصيل التبرع' : 'Open Donation Details'}
              </button>
            </div>
          ) : selected.kind === 'beneficiary' ? (
            <div className="space-y-2 text-sm">
              <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                {selected.item.privacy_masked
                  ? lang === 'ar'
                    ? 'موقع تقريبي لحماية الخصوصية'
                    : 'Privacy-Masked Neighborhood Zone'
                  : lang === 'ar'
                  ? 'جمعية موثقة'
                  : 'Verified Beneficiary'}
              </div>
              <div className="font-bold">{lang === 'ar' ? selected.item.label_ar : selected.item.label}</div>
              <div className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar' ? 'الطاقة الاستيعابية اليومية:' : 'Daily Capacity:'}{' '}
                <span className="font-mono font-semibold">{selected.item.capacity_meals}</span>
              </div>
            </div>
          ) : selected.kind === 'delivery' ? (
            <div className="space-y-2 text-sm">
              <div className="font-mono font-bold text-amber-700 dark:text-amber-400">{selected.item.order_code}</div>
              <div>
                {selected.item.pickup_district} → {selected.item.delivery_district}
              </div>
              <div className="text-xs text-[#6E7B71]">
                {selected.item.meals_count} meals · {selected.item.status}
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-1.5 text-xs text-[#166534] dark:text-emerald-400 font-semibold">
                <MapPin className="w-3.5 h-3.5" />
                <span>{selected.item.district}, {selected.item.city}</span>
              </div>
              <div className="font-bold">
                {lang === 'ar' ? selected.item.organization_name_ar : selected.item.organization_name}
              </div>
              <div className="text-xs text-[#6E7B71]">
                Trust Score: <span className="font-mono font-semibold">{selected.item.trust_score}/100 ({selected.item.trust_tier})</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
