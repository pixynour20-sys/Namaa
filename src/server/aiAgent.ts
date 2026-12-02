import { GoogleGenAI, Type, type FunctionDeclaration, type Content } from '@google/genai';
import crypto from 'crypto';
import {
  db,
  computeSmartMatches,
  normalizeSearchText,
} from './db.ts';
import type {
  AiActionType,
  AiCardItem,
  AiChatResponse,
  AiNavigationDirective,
  AiNeedDraft,
  AiPendingAction,
  AiSurplusDraft,
  FoodCategory,
  Language,
  StorageRequirement,
  UrgencyLevel,
  UserRole,
} from '../shared/types.ts';

export interface AuthSessionUser {
  id: number;
  email: string;
  role: UserRole;
  name: string;
  name_ar: string;
  organization_name: string;
  organization_name_ar: string;
  verification_status: string;
  city: string;
  district: string;
  trust_score?: number;
  trust_tier?: string;
  points?: number;
  capacity_meals?: number;
  storage_types?: string;
  vehicle_type?: string;
  coverage_area?: string;
}

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Riyadh: { lat: 24.7136, lng: 46.6753 },
  Jeddah: { lat: 21.5433, lng: 39.1728 },
  Dammam: { lat: 26.4207, lng: 50.0888 },
  Makkah: { lat: 21.3891, lng: 39.8579 },
  Khobar: { lat: 26.2172, lng: 50.1971 },
  Madinah: { lat: 24.5247, lng: 39.5692 },
};

const VALID_ROUTES = new Set([
  'landing',
  'login',
  'register',
  'role-select',
  'verification',
  'donor-dashboard',
  'beneficiary-dashboard',
  'volunteer-dashboard',
  'add-food',
  'browse',
  'donate',
  'partners',
  'donation-details',
  'todays-needs',
  'requests',
  'orders',
  'chat',
  'map',
  'profile',
  'trust-score',
  'impact',
  'notifications',
  'faqs',
  'admin',
  'privacy',
  'terms',
  'audit-log',
]);

const CITY_SYNONYMS: Array<{ canonical: string; terms: string[] }> = [
  { canonical: 'Riyadh', terms: ['riyadh', 'الرياض', 'رياض', 'ryd'] },
  { canonical: 'Jeddah', terms: ['jeddah', 'جدة', 'جده', 'jed'] },
  { canonical: 'Dammam', terms: ['dammam', 'الدمام', 'دمام', 'dmm'] },
  { canonical: 'Makkah', terms: ['makkah', 'mecca', 'مكة', 'مكه', 'مكة المكرمة', 'مكه المكرمه'] },
  { canonical: 'Khobar', terms: ['khobar', 'الخبر', 'خبر', 'alkhobar'] },
  { canonical: 'Madinah', terms: ['madinah', 'medina', 'المدينة', 'المدينه', 'المدينة المنورة', 'المدينه المنوره'] },
];

const CATEGORY_SYNONYMS: Array<{ canonical: FoodCategory; terms: string[] }> = [
  { canonical: 'cooked_meals', terms: ['cooked_meals', 'cooked', 'وجبات مطبوخة', 'مطبوخ', 'وجبات', 'كبسة', 'مندي', 'غداء', 'عشاء', 'اكل'] },
  { canonical: 'bakery', terms: ['bakery', 'مخبوزات', 'خبز', 'معجنات', 'فرن', 'فطائر', 'كرواسون'] },
  { canonical: 'catering', terms: ['catering', 'ولائم', 'بوفيه', 'ضيافة', 'مؤتمرات', 'صواني'] },
  { canonical: 'produce', terms: ['produce', 'خضار', 'فواكه', 'تمور', 'تمر', 'طازج', 'سلطة'] },
  { canonical: 'packaged', terms: ['packaged', 'تمويني', 'معلب', 'مغلف', 'مواد غذائية', 'ارز', 'دجاج مجمد'] },
];

const STORAGE_SYNONYMS: Array<{ canonical: StorageRequirement; terms: string[] }> = [
  { canonical: 'hot', terms: ['hot', 'ساخن', 'حار', 'دافئ'] },
  { canonical: 'chilled', terms: ['chilled', 'مبرد', 'بارد', 'ثلاجة'] },
  { canonical: 'frozen', terms: ['frozen', 'مجمد', 'فريزر'] },
  { canonical: 'ambient', terms: ['ambient', 'جاف', 'عادي', 'حرارة الغرفة'] },
];

function resolveCityInput(raw?: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const norm = normalizeSearchText(raw);
  if (norm === 'all' || norm === 'الكل') return undefined;
  for (const entry of CITY_SYNONYMS) {
    if (entry.terms.some((t) => normalizeSearchText(t) === norm || norm.includes(normalizeSearchText(t)))) {
      return entry.canonical;
    }
  }
  return raw.trim();
}

function resolveCategoryInput(raw?: unknown): FoodCategory | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const norm = normalizeSearchText(raw);
  if (norm === 'all' || norm === 'الكل') return undefined;
  for (const entry of CATEGORY_SYNONYMS) {
    if (entry.terms.some((t) => normalizeSearchText(t) === norm || norm.includes(normalizeSearchText(t)))) {
      return entry.canonical;
    }
  }
  return undefined;
}

function resolveStorageInput(raw?: unknown): StorageRequirement | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const norm = normalizeSearchText(raw);
  if (norm === 'all' || norm === 'الكل') return undefined;
  for (const entry of STORAGE_SYNONYMS) {
    if (entry.terms.some((t) => normalizeSearchText(t) === norm || norm.includes(normalizeSearchText(t)))) {
      return entry.canonical;
    }
  }
  return undefined;
}

function resolveUrgencyInput(raw?: unknown): UrgencyLevel {
  const norm = normalizeSearchText(String(raw || 'normal'));
  if (['urgent', 'عاجل', 'فوري'].some((t) => norm.includes(t))) return 'urgent';
  if (['high', 'مرتفع', 'عالي', 'مهم'].some((t) => norm.includes(t))) return 'high';
  return 'normal';
}

function addNotification(
  userId: number,
  title: string,
  titleAr: string,
  body: string,
  bodyAr: string,
  type: string,
  linkPage: string
) {
  db.prepare(`
    INSERT INTO notifications (user_id, title, title_ar, body, body_ar, type, link_page)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(userId, title, titleAr, body, bodyAr, type, linkPage);
}

export function createSupportTicketRecord(params: {
  user: AuthSessionUser | null;
  contact_name?: string;
  contact_email?: string;
  subject: string;
  message: string;
  conversation_summary?: string;
}) {
  const subject = String(params.subject || '').trim();
  const message = String(params.message || '').trim();
  if (!subject || !message) {
    throw new Error('Subject and message are required for a support ticket.');
  }
  const contactName =
    String(params.contact_name || '').trim() ||
    params.user?.organization_name_ar ||
    params.user?.name ||
    'NAMAA Visitor';
  const contactEmail = String(params.contact_email || '').trim() || params.user?.email || '';
  const role = params.user?.role || 'guest';

  const info = db.prepare(`
    INSERT INTO support_tickets (user_id, contact_name, contact_email, user_role, subject, message, conversation_summary, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'open')
  `).run(
    params.user?.id ?? null,
    contactName,
    contactEmail,
    role,
    subject.slice(0, 200),
    message.slice(0, 3000),
    String(params.conversation_summary || '').slice(0, 3000)
  );

  // Notify admins
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as { id: number }[];
  for (const a of admins) {
    addNotification(
      a.id,
      `New Support Ticket #${info.lastInsertRowid}`,
      `تذكرة دعم فني جديدة #${info.lastInsertRowid}`,
      `${contactName}: ${subject}`,
      `${contactName}: ${subject}`,
      'system',
      'admin'
    );
  }

  return db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(info.lastInsertRowid);
}

// ---------- GEMINI FUNCTION DECLARATIONS ----------

const FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'searchAvailableSurplus',
    description:
      'Search real surplus food listings in NAMAA database. Supports Arabic/English keywords, city, food category, storage requirement, minimum meals, and priced sponsorship filter.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: { type: Type.STRING, description: 'City name e.g. Riyadh, Jeddah, Dammam, Makkah, Khobar, Madinah or Arabic equivalent' },
        category: { type: Type.STRING, description: 'cooked_meals, bakery, catering, produce, or packaged' },
        storage_requirement: { type: Type.STRING, description: 'hot, chilled, frozen, or ambient' },
        keyword: { type: Type.STRING, description: 'Search keyword in Arabic or English (e.g. كبسة, بنده, مخبوزات, تمور)' },
        min_meals: { type: Type.NUMBER, description: 'Minimum available meals needed' },
        priced_only: { type: Type.BOOLEAN, description: 'If true, only listings with unit_price_sar > 0' },
      },
    },
  },
  {
    name: 'searchDailyNeeds',
    description: 'Search open or partially met daily food needs (احتياج اليوم) published by verified charities.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: { type: Type.STRING, description: 'City name in Arabic or English' },
        category: { type: Type.STRING, description: 'Food category' },
        keyword: { type: Type.STRING, description: 'Keyword in title or notes' },
        urgency: { type: Type.STRING, description: 'urgent, high, or normal' },
      },
    },
  },
  {
    name: 'searchDonationOpportunities',
    description:
      'Search live priced verified surplus sponsorship opportunities for the «تبرّع معنا – صدقة جارية» (Donate With Us) section, plus check whether licensed payment settlement is configured.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: { type: Type.STRING, description: 'City filter in Arabic or English' },
        keyword: { type: Type.STRING, description: 'Keyword filter' },
      },
    },
  },
  {
    name: 'searchCommercialPartners',
    description:
      'Search targeted commercial retail partners (Panda / بنده, Othaim Markets / أسواق العثيم, Al Nouri / النوري, Carrefour / كارفور) and their branches.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        partner_query: { type: Type.STRING, description: 'Partner name e.g. بنده, العثيم, النوري, كارفور, Panda' },
        city: { type: Type.STRING, description: 'Branch city filter' },
      },
    },
  },
  {
    name: 'searchRestaurantsAndDonors',
    description: 'Search verified donor organizations (restaurants, hotels, bakeries, caterers) in NAMAA.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: { type: Type.STRING, description: 'City filter' },
        keyword: { type: Type.STRING, description: 'Organization name keyword' },
      },
    },
  },
  {
    name: 'searchBeneficiaryOrganizations',
    description:
      'Search verified charitable organizations registered on NAMAA (returns public safe profile: name, city, district, meal capacity, storage compatibility; protects private phones/street addresses).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: { type: Type.STRING, description: 'City filter' },
        keyword: { type: Type.STRING, description: 'Organization name or district keyword' },
      },
    },
  },
  {
    name: 'getSurplusDetails',
    description: 'Get complete safe details and Smart Matching charity recommendations for a specific donation ID.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        donation_id: { type: Type.NUMBER, description: 'Numeric ID of the surplus donation listing' },
      },
      required: ['donation_id'],
    },
  },
  {
    name: 'getUserProfileSummary',
    description: 'Get the currently signed-in user profile, role, verification status, trust score, and points.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getMyRequests',
    description: 'Get allocation requests sent by the current charity or received by the current donor.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getOrderStatus',
    description:
      'Track delivery orders and timeline steps for the signed-in participant (or lookup a specific order_code like ORD-2026-1042 if authorized).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        order_code: { type: Type.STRING, description: 'Optional order code such as ORD-2026-1042' },
      },
    },
  },
  {
    name: 'getVolunteerTasks',
    description: 'Get available volunteer delivery tasks and currently assigned volunteer deliveries (for volunteer or admin roles).',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getImpactReport',
    description: 'Get platform rescue impact statistics (meals rescued, kg redistributed, active organizations, city breakdown).',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getAdminOperationalSummary',
    description: 'Admin-only tool returning pending verifications, open reports, pending trust appeals, and open support tickets.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'navigateToPage',
    description:
      'Provide a clickable navigation directive to take the user directly to an actual NAMAA page. Only use real routes: landing, browse, donate, partners, todays-needs, map, impact, faqs, login, register, role-select, donor-dashboard, beneficiary-dashboard, volunteer-dashboard, add-food, requests, orders, chat, verification, profile, trust-score, notifications, admin, audit-log, donation-details.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        route: { type: Type.STRING, description: 'Exact NAMAA route name' },
        param: { type: Type.STRING, description: 'Optional route parameter (e.g. donation ID for donation-details)' },
        label_ar: { type: Type.STRING, description: 'Arabic button label' },
        label_en: { type: Type.STRING, description: 'English button label' },
      },
      required: ['route', 'label_ar', 'label_en'],
    },
  },
  {
    name: 'createSurplusDraft',
    description:
      'Prepare a structured surplus food listing draft for a donor (or admin) based on details described in chat. Prefills the Add Surplus Food form AND offers explicit Publish confirmation if the donor is verified.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        food_name: { type: Type.STRING, description: 'English title of the food' },
        food_name_ar: { type: Type.STRING, description: 'Arabic title of the food' },
        category: { type: Type.STRING, description: 'cooked_meals, bakery, catering, produce, or packaged' },
        quantity_meals: { type: Type.NUMBER, description: 'Number of meals/portions' },
        storage_requirement: { type: Type.STRING, description: 'hot, chilled, frozen, or ambient' },
        city: { type: Type.STRING, description: 'City name' },
        district: { type: Type.STRING, description: 'District name' },
        pickup_address: { type: Type.STRING, description: 'Pickup gate or location' },
        packaging_details: { type: Type.STRING, description: 'Packaging description' },
        ingredients: { type: Type.STRING, description: 'Main ingredients' },
        allergens: { type: Type.STRING, description: 'Allergens or None declared' },
        urgency: { type: Type.STRING, description: 'normal, high, or urgent' },
        notes: { type: Type.STRING, description: 'Additional notes' },
        unit_price_sar: { type: Type.NUMBER, description: 'Optional unit price in SAR if Donate With Us sponsorship' },
      },
      required: ['food_name_ar', 'quantity_meals'],
    },
  },
  {
    name: 'createDailyNeedDraft',
    description:
      'Prepare a Today’s Need (احتياج اليوم) draft for a verified beneficiary organization (or admin). Prefills the Today’s Needs form and optionally offers explicit publish confirmation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'English need title' },
        title_ar: { type: Type.STRING, description: 'Arabic need title' },
        category: { type: Type.STRING, description: 'cooked_meals, bakery, catering, produce, or packaged' },
        meals_needed: { type: Type.NUMBER, description: 'Number of meals needed' },
        storage_available: { type: Type.STRING, description: 'hot, chilled, frozen, or ambient' },
        preferred_window: { type: Type.STRING, description: 'Preferred pickup window e.g. 17:30 - 20:30' },
        urgency: { type: Type.STRING, description: 'normal, high, or urgent' },
        notes: { type: Type.STRING, description: 'Notes' },
      },
      required: ['title_ar', 'meals_needed'],
    },
  },
  {
    name: 'proposeRequestSurplus',
    description:
      'Propose an explicit-confirmation action for a verified beneficiary charity to submit an allocation request for a specific surplus listing.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        donation_id: { type: Type.NUMBER, description: 'Target donation ID' },
        requested_meals: { type: Type.NUMBER, description: 'Meals to request' },
        needs_volunteer: { type: Type.BOOLEAN, description: 'Whether volunteer delivery is needed' },
        notes: { type: Type.STRING, description: 'Optional notes for the donor' },
      },
      required: ['donation_id', 'requested_meals'],
    },
  },
  {
    name: 'proposeAcceptVolunteerTask',
    description:
      'Propose an explicit-confirmation action for a verified volunteer ambassador to accept an open delivery order.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        order_id: { type: Type.NUMBER, description: 'Numeric ID of the open delivery order' },
      },
      required: ['order_id'],
    },
  },
  {
    name: 'proposeAdvanceOrderStatus',
    description:
      'Propose an explicit-confirmation action for an involved participant/volunteer to advance order status (picked_up, in_transit, delivered).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        order_id: { type: Type.NUMBER, description: 'Numeric order ID' },
        next_status: { type: Type.STRING, description: 'picked_up, in_transit, or delivered' },
        note: { type: Type.STRING, description: 'Optional handover note' },
      },
      required: ['order_id', 'next_status'],
    },
  },
  {
    name: 'proposeCreateSupportTicket',
    description:
      'Propose creating a real support ticket in NAMAA support_tickets table when the user requests human support or encounters an unresolved issue.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        subject: { type: Type.STRING, description: 'Concise ticket subject' },
        message: { type: Type.STRING, description: 'Detailed description of user request or issue' },
      },
      required: ['subject', 'message'],
    },
  },
];

// ---------- TOOL EXECUTION HELPERS ----------

interface ToolExecutionAccumulator {
  cards: AiCardItem[];
  navigations: AiNavigationDirective[];
  pendingActions: AiPendingAction[];
  surplusDraft: AiSurplusDraft | null;
  needDraft: AiNeedDraft | null;
  usedTools: string[];
}

function getSafeActionId(): string {
  return crypto.randomBytes(6).toString('hex');
}

function executeAgentTool(
  name: string,
  args: Record<string, any>,
  user: AuthSessionUser | null,
  acc: ToolExecutionAccumulator
): Record<string, any> {
  acc.usedTools.push(name);

  switch (name) {
    case 'searchAvailableSurplus': {
      const city = resolveCityInput(args.city);
      const category = resolveCategoryInput(args.category);
      const storage = resolveStorageInput(args.storage_requirement);
      const minMeals = Number(args.min_meals) > 0 ? Number(args.min_meals) : 0;
      const pricedOnly = Boolean(args.priced_only);
      const keyword = typeof args.keyword === 'string' ? args.keyword.trim() : '';

      let sql = `
        SELECT d.id, d.food_name, d.food_name_ar, d.category, d.available_meals, d.quantity_meals,
               d.storage_requirement, d.pickup_deadline, d.city, d.district, d.urgency,
               d.unit_price_sar, d.is_sample,
               u.organization_name as donor_name, u.organization_name_ar as donor_name_ar,
               cp.name_en as partner_name, cp.name_ar as partner_name_ar,
               pb.branch_name, pb.branch_name_ar
        FROM donations d
        JOIN users u ON d.donor_id = u.id
        LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
        LEFT JOIN partner_branches pb ON d.branch_id = pb.id
        WHERE d.status IN ('active', 'partially_allocated') AND d.available_meals > 0
      `;
      const params: any[] = [];
      if (city) {
        sql += ' AND d.city = ?';
        params.push(city);
      }
      if (category) {
        sql += ' AND d.category = ?';
        params.push(category);
      }
      if (storage) {
        sql += ' AND d.storage_requirement = ?';
        params.push(storage);
      }
      if (minMeals > 0) {
        sql += ' AND d.available_meals >= ?';
        params.push(minMeals);
      }
      if (pricedOnly) {
        sql += ' AND d.unit_price_sar > 0';
      }
      if (keyword) {
        const norm = `%${normalizeSearchText(keyword)}%`;
        sql += ` AND (
          norm_ar(d.food_name) LIKE ? OR norm_ar(d.food_name_ar) LIKE ? OR
          norm_ar(d.description) LIKE ? OR norm_ar(d.description_ar) LIKE ? OR
          norm_ar(d.district) LIKE ? OR norm_ar(u.organization_name) LIKE ? OR
          norm_ar(u.organization_name_ar) LIKE ? OR norm_ar(COALESCE(cp.name_en, '')) LIKE ? OR
          norm_ar(COALESCE(cp.name_ar, '')) LIKE ?
        )`;
        params.push(norm, norm, norm, norm, norm, norm, norm, norm, norm);
      }
      sql += " ORDER BY d.is_sample ASC, CASE d.urgency WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 ELSE 3 END, d.id DESC LIMIT 6";

      const rows = db.prepare(sql).all(...params) as any[];
      for (const r of rows.slice(0, 4)) {
        acc.cards.push({
          kind: 'surplus',
          id: r.id,
          title_ar: r.food_name_ar,
          title_en: r.food_name,
          subtitle_ar: `${r.partner_name_ar || r.donor_name_ar} · ${r.city} (${r.district})`,
          subtitle_en: `${r.partner_name || r.donor_name} · ${r.city} (${r.district})`,
          meta_ar: `${r.available_meals} وجبة متاحة · ${r.unit_price_sar > 0 ? `${r.unit_price_sar} ر.س` : 'مجاني'}`,
          meta_en: `${r.available_meals} meals · ${r.unit_price_sar > 0 ? `${r.unit_price_sar} SAR` : 'Free'}`,
          badge_ar: r.is_sample ? 'بيانات تجريبية' : 'عرض حقيقي',
          badge_en: r.is_sample ? 'Sample Demo' : 'Live Offer',
          is_sample: Boolean(r.is_sample),
          route: 'donation-details',
          route_param: String(r.id),
        });
      }

      return { count: rows.length, listings: rows };
    }

    case 'searchDailyNeeds': {
      const city = resolveCityInput(args.city);
      const category = resolveCategoryInput(args.category);
      const urgency = args.urgency ? resolveUrgencyInput(args.urgency) : undefined;
      const keyword = typeof args.keyword === 'string' ? args.keyword.trim() : '';

      let sql = `
        SELECT n.id, n.title, n.title_ar, n.category, n.meals_needed, n.meals_fulfilled,
               n.storage_available, n.preferred_window, n.city, n.district, n.urgency, n.status, n.is_sample,
               u.organization_name, u.organization_name_ar
        FROM daily_needs n
        JOIN users u ON n.beneficiary_id = u.id
        WHERE n.status IN ('open', 'partially_met')
      `;
      const params: any[] = [];
      if (city) {
        sql += ' AND n.city = ?';
        params.push(city);
      }
      if (category) {
        sql += ' AND n.category = ?';
        params.push(category);
      }
      if (urgency) {
        sql += ' AND n.urgency = ?';
        params.push(urgency);
      }
      if (keyword) {
        const norm = `%${normalizeSearchText(keyword)}%`;
        sql += ` AND (norm_ar(n.title) LIKE ? OR norm_ar(n.title_ar) LIKE ? OR norm_ar(u.organization_name_ar) LIKE ? OR norm_ar(n.district) LIKE ?)`;
        params.push(norm, norm, norm, norm);
      }
      sql += " ORDER BY CASE n.urgency WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 ELSE 3 END, n.id DESC LIMIT 6";
      const rows = db.prepare(sql).all(...params) as any[];

      for (const r of rows.slice(0, 4)) {
        const remaining = Math.max(0, r.meals_needed - r.meals_fulfilled);
        acc.cards.push({
          kind: 'need',
          id: r.id,
          title_ar: r.title_ar,
          title_en: r.title,
          subtitle_ar: `${r.organization_name_ar} · ${r.city} (${r.district})`,
          subtitle_en: `${r.organization_name} · ${r.city} (${r.district})`,
          meta_ar: `المطلوب المتبقي: ${remaining} وجبة · نافذة ${r.preferred_window}`,
          meta_en: `${remaining} meals needed · Window ${r.preferred_window}`,
          badge_ar: r.is_sample ? 'بيانات تجريبية' : 'احتياج فعلي',
          badge_en: r.is_sample ? 'Sample Demo' : 'Live Need',
          is_sample: Boolean(r.is_sample),
          route: 'todays-needs',
        });
      }

      return { count: rows.length, needs: rows };
    }

    case 'searchDonationOpportunities': {
      const city = resolveCityInput(args.city);
      const keyword = typeof args.keyword === 'string' ? args.keyword.trim() : '';
      const gatewayConfigured = Boolean(
        process.env.LICENSED_PAYMENT_GATEWAY_KEY && process.env.LICENSED_CHARITY_COLLECTION_AUTH_ID
      );

      let sql = `
        SELECT d.id, d.food_name, d.food_name_ar, d.category, d.available_meals, d.quantity_meals,
               d.unit_price_sar, d.city, d.district, d.pickup_deadline,
               u.organization_name as donor_name, u.organization_name_ar as donor_name_ar,
               b.organization_name as beneficiary_name, b.organization_name_ar as beneficiary_name_ar
        FROM donations d
        JOIN users u ON d.donor_id = u.id
        LEFT JOIN users b ON d.sponsored_beneficiary_id = b.id
        WHERE d.is_sample = 0 AND d.safety_confirmed = 1 AND u.verification_status = 'verified'
          AND d.status IN ('active', 'partially_allocated') AND d.available_meals > 0 AND d.unit_price_sar > 0
      `;
      const params: any[] = [];
      if (city) {
        sql += ' AND d.city = ?';
        params.push(city);
      }
      if (keyword) {
        const norm = `%${normalizeSearchText(keyword)}%`;
        sql += ' AND (norm_ar(d.food_name) LIKE ? OR norm_ar(d.food_name_ar) LIKE ? OR norm_ar(u.organization_name_ar) LIKE ?)';
        params.push(norm, norm, norm);
      }
      sql += ' ORDER BY d.id DESC LIMIT 6';
      const rows = db.prepare(sql).all(...params) as any[];

      for (const r of rows.slice(0, 4)) {
        acc.cards.push({
          kind: 'sponsorship',
          id: r.id,
          title_ar: r.food_name_ar,
          title_en: r.food_name,
          subtitle_ar: `${r.donor_name_ar} ← ${r.beneficiary_name_ar || 'جمعية موثقة'}`,
          subtitle_en: `${r.donor_name} → ${r.beneficiary_name || 'Verified Charity'}`,
          meta_ar: `${r.unit_price_sar} ر.س / وجبة · متاح ${r.available_meals}`,
          meta_en: `${r.unit_price_sar} SAR / meal · ${r.available_meals} available`,
          badge_ar: 'تبرّع معنا',
          badge_en: 'Donate With Us',
          is_sample: false,
          route: 'donate',
        });
      }

      return {
        live_opportunities_count: rows.length,
        opportunities: rows,
        payment_gateway_active: gatewayConfigured,
        regulatory_note_ar: gatewayConfigured
          ? 'بوابة الدفع المرخصة مفعلة.'
          : 'بوابة التحصيل المالي في قسم «تبرّع معنا» غير مفعلة للتحصيل المالي الحقيقي حالياً حتى استكمال الربط المرخص (واجهة توضيحية فقط)، والفرص الحية تظهر فقط عند توفر عروض موثقة مدفوعة غير تجريبية.',
      };
    }

    case 'searchCommercialPartners': {
      const pq = typeof args.partner_query === 'string' ? args.partner_query.trim() : '';
      const city = resolveCityInput(args.city);

      let partnersSql = `
        SELECT cp.id, cp.slug, cp.name_en, cp.name_ar, cp.partnership_status, cp.target_note_en, cp.target_note_ar,
               (SELECT COUNT(*) FROM partner_branches pb WHERE pb.partner_id = cp.id) as branch_count,
               (SELECT COUNT(*) FROM donations d WHERE d.partner_id = cp.id AND d.status IN ('active','partially_allocated')) as active_surplus_count
        FROM commercial_partners cp WHERE 1=1
      `;
      const pParams: any[] = [];
      if (pq) {
        const norm = `%${normalizeSearchText(pq)}%`;
        partnersSql += ' AND (norm_ar(cp.name_en) LIKE ? OR norm_ar(cp.name_ar) LIKE ? OR norm_ar(cp.slug) LIKE ?)';
        pParams.push(norm, norm, norm);
      }
      const partners = db.prepare(partnersSql).all(...pParams) as any[];

      let branchSql = `
        SELECT pb.id, pb.partner_id, pb.branch_name, pb.branch_name_ar, pb.city, pb.district, pb.pickup_address,
               cp.name_en as partner_name, cp.name_ar as partner_name_ar
        FROM partner_branches pb
        JOIN commercial_partners cp ON pb.partner_id = cp.id
        WHERE 1=1
      `;
      const bParams: any[] = [];
      if (city) {
        branchSql += ' AND pb.city = ?';
        bParams.push(city);
      }
      if (pq) {
        const norm = `%${normalizeSearchText(pq)}%`;
        branchSql += ' AND (norm_ar(cp.name_en) LIKE ? OR norm_ar(cp.name_ar) LIKE ? OR norm_ar(pb.branch_name_ar) LIKE ?)';
        bParams.push(norm, norm, norm);
      }
      const branches = db.prepare(branchSql).all(...bParams) as any[];

      for (const p of partners.slice(0, 4)) {
        acc.cards.push({
          kind: 'partner',
          id: p.id,
          title_ar: p.name_ar,
          title_en: p.name_en,
          subtitle_ar: `${p.branch_count} فروع مسجلة · ${p.active_surplus_count} عروض فائض`,
          subtitle_en: `${p.branch_count} branches · ${p.active_surplus_count} surplus listings`,
          badge_ar: 'شريك تجاري مستهدف',
          badge_en: 'Targeted Partner',
          route: 'partners',
        });
      }

      return { partners, branches };
    }

    case 'searchRestaurantsAndDonors': {
      const city = resolveCityInput(args.city);
      const keyword = typeof args.keyword === 'string' ? args.keyword.trim() : '';
      let sql = `
        SELECT u.id, u.organization_name, u.organization_name_ar, u.city, u.district,
               u.trust_score, u.trust_tier, u.is_sample,
               (SELECT COUNT(*) FROM donations d WHERE d.donor_id = u.id AND d.status IN ('active','partially_allocated')) as active_listings
        FROM users u
        WHERE u.role = 'donor' AND u.verification_status = 'verified'
      `;
      const params: any[] = [];
      if (city) {
        sql += ' AND u.city = ?';
        params.push(city);
      }
      if (keyword) {
        const norm = `%${normalizeSearchText(keyword)}%`;
        sql += ' AND (norm_ar(u.organization_name) LIKE ? OR norm_ar(u.organization_name_ar) LIKE ? OR norm_ar(u.district) LIKE ?)';
        params.push(norm, norm, norm);
      }
      sql += ' ORDER BY u.trust_score DESC LIMIT 6';
      const donors = db.prepare(sql).all(...params) as any[];

      for (const d of donors.slice(0, 4)) {
        acc.cards.push({
          kind: 'donor',
          id: d.id,
          title_ar: d.organization_name_ar,
          title_en: d.organization_name,
          subtitle_ar: `${d.city} (${d.district}) · ${d.active_listings} عروض نشطة`,
          subtitle_en: `${d.city} (${d.district}) · ${d.active_listings} active listings`,
          meta_ar: `موثوقية ${d.trust_score}/100 (${d.trust_tier})`,
          meta_en: `Trust ${d.trust_score}/100 (${d.trust_tier})`,
          is_sample: Boolean(d.is_sample),
          route: 'browse',
        });
      }

      return { count: donors.length, donors };
    }

    case 'searchBeneficiaryOrganizations': {
      const city = resolveCityInput(args.city);
      const keyword = typeof args.keyword === 'string' ? args.keyword.trim() : '';
      let sql = `
        SELECT id, organization_name, organization_name_ar, city, district,
               capacity_meals, storage_types, trust_score, trust_tier, license_number, is_sample
        FROM users
        WHERE role = 'beneficiary' AND verification_status = 'verified'
      `;
      const params: any[] = [];
      if (city) {
        sql += ' AND city = ?';
        params.push(city);
      }
      if (keyword) {
        const norm = `%${normalizeSearchText(keyword)}%`;
        sql += ' AND (norm_ar(organization_name) LIKE ? OR norm_ar(organization_name_ar) LIKE ? OR norm_ar(district) LIKE ?)';
        params.push(norm, norm, norm);
      }
      sql += ' ORDER BY trust_score DESC LIMIT 8';
      const charities = db.prepare(sql).all(...params) as any[];

      for (const c of charities.slice(0, 4)) {
        acc.cards.push({
          kind: 'charity',
          id: c.id,
          title_ar: c.organization_name_ar,
          title_en: c.organization_name,
          subtitle_ar: `${c.city} (${c.district}) · سعة يومية ${c.capacity_meals} وجبة`,
          subtitle_en: `${c.city} (${c.district}) · ${c.capacity_meals} meals/day`,
          meta_ar: `تخزين متاح: ${c.storage_types}`,
          meta_en: `Storage: ${c.storage_types}`,
          badge_ar: 'جمعية موثقة',
          badge_en: 'Verified Charity',
          is_sample: Boolean(c.is_sample),
          route: 'todays-needs',
        });
      }

      return { count: charities.length, charities };
    }

    case 'getSurplusDetails': {
      const donationId = Number(args.donation_id);
      const d = db.prepare(`
        SELECT d.id, d.food_name, d.food_name_ar, d.category, d.description, d.description_ar,
               d.quantity_meals, d.available_meals, d.estimated_weight_kg, d.storage_requirement,
               d.prepared_at, d.pickup_deadline, d.packaging_details, d.ingredients, d.allergens,
               d.city, d.district, d.urgency, d.unit_price_sar, d.status, d.is_sample,
               u.organization_name as donor_name, u.organization_name_ar as donor_name_ar,
               cp.name_en as partner_name, cp.name_ar as partner_name_ar,
               pb.branch_name, pb.branch_name_ar
        FROM donations d
        JOIN users u ON d.donor_id = u.id
        LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
        LEFT JOIN partner_branches pb ON d.branch_id = pb.id
        WHERE d.id = ?
      `).get(donationId) as any;

      if (!d) return { error: 'Donation listing not found' };
      const smart = computeSmartMatches(donationId);
      acc.cards.push({
        kind: 'surplus',
        id: d.id,
        title_ar: d.food_name_ar,
        title_en: d.food_name,
        subtitle_ar: `${d.partner_name_ar || d.donor_name_ar} · ${d.city} (${d.district})`,
        subtitle_en: `${d.partner_name || d.donor_name} · ${d.city} (${d.district})`,
        meta_ar: `${d.available_meals} / ${d.quantity_meals} وجبة · ${d.storage_requirement}`,
        meta_en: `${d.available_meals} / ${d.quantity_meals} meals · ${d.storage_requirement}`,
        badge_ar: d.is_sample ? 'بيانات تجريبية' : 'متاح',
        badge_en: d.is_sample ? 'Sample Demo' : 'Active',
        is_sample: Boolean(d.is_sample),
        route: 'donation-details',
        route_param: String(d.id),
      });
      return {
        donation: d,
        top_matches: smart.matches.slice(0, 3),
        split_plan: smart.split_plan,
      };
    }

    case 'getUserProfileSummary': {
      if (!user) {
        return {
          authenticated: false,
          role: 'guest',
          note: 'Visitor is not signed in. Invite them to log in or select a role to register.',
        };
      }
      return {
        authenticated: true,
        id: user.id,
        name: user.name,
        name_ar: user.name_ar,
        role: user.role,
        organization_name: user.organization_name,
        organization_name_ar: user.organization_name_ar,
        verification_status: user.verification_status,
        city: user.city,
        district: user.district,
        trust_score: user.trust_score,
        trust_tier: user.trust_tier,
        points: user.points,
      };
    }

    case 'getMyRequests': {
      if (!user) {
        return { error: 'Authentication required to view allocation requests.' };
      }
      if (!['donor', 'beneficiary', 'admin'].includes(user.role)) {
        return { error: 'Requests are only available for donor, beneficiary, and admin accounts.' };
      }
      let sql = `
        SELECT r.id, r.donation_id, r.requested_meals, r.needs_volunteer, r.status, r.created_at,
               d.food_name, d.food_name_ar, d.city,
               b.organization_name as beneficiary_name, b.organization_name_ar as beneficiary_name_ar,
               dn.organization_name as donor_name, dn.organization_name_ar as donor_name_ar,
               (SELECT o.order_code FROM orders o WHERE o.request_id = r.id LIMIT 1) as order_code
        FROM donation_requests r
        JOIN donations d ON r.donation_id = d.id
        JOIN users b ON r.beneficiary_id = b.id
        JOIN users dn ON d.donor_id = dn.id
        WHERE 1=1
      `;
      const params: any[] = [];
      if (user.role === 'donor') {
        sql += ' AND d.donor_id = ?';
        params.push(user.id);
      } else if (user.role === 'beneficiary') {
        sql += ' AND r.beneficiary_id = ?';
        params.push(user.id);
      }
      sql += ' ORDER BY r.created_at DESC LIMIT 8';
      const rows = db.prepare(sql).all(...params) as any[];
      for (const r of rows.slice(0, 4)) {
        acc.cards.push({
          kind: 'request',
          id: r.id,
          title_ar: `${r.food_name_ar} (${r.requested_meals} وجبة)`,
          title_en: `${r.food_name} (${r.requested_meals} meals)`,
          subtitle_ar: `${r.beneficiary_name_ar} ← ${r.donor_name_ar}`,
          subtitle_en: `${r.beneficiary_name} ← ${r.donor_name}`,
          badge_ar: r.status,
          badge_en: r.status,
          route: 'requests',
        });
      }
      return { count: rows.length, requests: rows };
    }

    case 'getOrderStatus': {
      if (!user) {
        return {
          authenticated: false,
          error: 'Authentication required to track delivery orders. Please sign in first.',
        };
      }
      const orderCode = typeof args.order_code === 'string' ? args.order_code.trim().toUpperCase() : '';
      let sql = `
        SELECT o.id, o.order_code, o.status, o.meals_count, o.weight_kg, o.needs_volunteer,
               o.pickup_city, o.pickup_district, o.delivery_district, o.updated_at,
               d.food_name, d.food_name_ar,
               dn.organization_name as donor_name, dn.organization_name_ar as donor_name_ar,
               bn.organization_name as beneficiary_name, bn.organization_name_ar as beneficiary_name_ar,
               vl.name as volunteer_name, vl.name_ar as volunteer_name_ar
        FROM orders o
        JOIN donations d ON o.donation_id = d.id
        JOIN users dn ON o.donor_id = dn.id
        JOIN users bn ON o.beneficiary_id = bn.id
        LEFT JOIN users vl ON o.volunteer_id = vl.id
        WHERE 1=1
      `;
      const params: any[] = [];
      if (user.role === 'donor') {
        sql += ' AND o.donor_id = ?';
        params.push(user.id);
      } else if (user.role === 'beneficiary') {
        sql += ' AND o.beneficiary_id = ?';
        params.push(user.id);
      } else if (user.role === 'volunteer') {
        sql += ' AND o.volunteer_id = ?';
        params.push(user.id);
      }
      if (orderCode) {
        sql += ' AND UPPER(o.order_code) = ?';
        params.push(orderCode);
      }
      sql += ' ORDER BY o.updated_at DESC LIMIT 6';
      const orders = db.prepare(sql).all(...params) as any[];
      const timelineStmt = db.prepare('SELECT status, actor_name, actor_role, note, created_at FROM order_timeline WHERE order_id = ? ORDER BY id ASC');
      for (const ord of orders) {
        ord.timeline = timelineStmt.all(ord.id);
      }
      for (const ord of orders.slice(0, 4)) {
        acc.cards.push({
          kind: 'order',
          id: ord.id,
          title_ar: `${ord.order_code} — ${ord.food_name_ar}`,
          title_en: `${ord.order_code} — ${ord.food_name}`,
          subtitle_ar: `${ord.pickup_city}: ${ord.pickup_district} ← ${ord.delivery_district}`,
          subtitle_en: `${ord.pickup_city}: ${ord.pickup_district} → ${ord.delivery_district}`,
          meta_ar: `${ord.meals_count} وجبة · ${ord.volunteer_name_ar ? `المتطوع: ${ord.volunteer_name_ar}` : 'بانتظار تعيين متطوع'}`,
          meta_en: `${ord.meals_count} meals · ${ord.volunteer_name ? `Volunteer: ${ord.volunteer_name}` : 'Awaiting volunteer'}`,
          badge_ar: ord.status,
          badge_en: ord.status,
          route: 'orders',
        });
      }
      return { count: orders.length, orders };
    }

    case 'getVolunteerTasks': {
      if (!user || !['volunteer', 'admin'].includes(user.role)) {
        return { error: 'Volunteer or admin role required to inspect volunteer delivery tasks.' };
      }
      const availableTasks = db.prepare(`
        SELECT o.id, o.order_code, o.status, o.meals_count, o.pickup_city, o.pickup_district, o.delivery_district,
               d.food_name, d.food_name_ar, d.storage_requirement, d.pickup_deadline
        FROM orders o
        JOIN donations d ON o.donation_id = d.id
        WHERE o.needs_volunteer = 1 AND o.volunteer_id IS NULL AND o.status IN ('approved', 'awaiting_pickup')
        ORDER BY o.id DESC LIMIT 6
      `).all() as any[];

      const assignedTasks = db.prepare(`
        SELECT o.id, o.order_code, o.status, o.meals_count, o.pickup_city, o.pickup_district, o.delivery_district,
               d.food_name, d.food_name_ar
        FROM orders o
        JOIN donations d ON o.donation_id = d.id
        WHERE o.volunteer_id = ? AND o.status NOT IN ('completed', 'cancelled', 'expired')
        ORDER BY o.updated_at DESC LIMIT 6
      `).all(user.id) as any[];

      for (const task of availableTasks.slice(0, 3)) {
        acc.cards.push({
          kind: 'order',
          id: task.id,
          title_ar: `مهمة توصيل متاحة: ${task.order_code}`,
          title_en: `Open Delivery Task: ${task.order_code}`,
          subtitle_ar: `${task.food_name_ar} · ${task.pickup_city} (${task.pickup_district} ← ${task.delivery_district})`,
          subtitle_en: `${task.food_name} · ${task.pickup_city} (${task.pickup_district} → ${task.delivery_district})`,
          badge_ar: 'متاح للاستلام',
          badge_en: 'Open Task',
          route: 'volunteer-dashboard',
        });
      }

      return { available_tasks: availableTasks, my_active_tasks: assignedTasks };
    }

    case 'getImpactReport': {
      const completedOrders = db.prepare("SELECT * FROM orders WHERE status = 'completed'").all() as any[];
      const donorsCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'donor' AND verification_status = 'verified'").get() as { c: number }).c;
      const benCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'beneficiary' AND verification_status = 'verified'").get() as { c: number }).c;
      const volCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'volunteer' AND verification_status = 'verified'").get() as { c: number }).c;
      const liveMeals = completedOrders.reduce((acc, o) => acc + o.meals_count, 0);
      const totalMeals = 1420 + liveMeals;
      const totalKg = Math.round((596.4 + completedOrders.reduce((acc, o) => acc + o.weight_kg, 0)) * 10) / 10;

      acc.cards.push({
        kind: 'impact',
        title_ar: `أثر نَماء: ${totalMeals.toLocaleString()} وجبة مُنقذة`,
        title_en: `NAMAA Impact: ${totalMeals.toLocaleString()} Meals Rescued`,
        subtitle_ar: `${totalKg} كجم غذاء · ${donorsCount} مانح · ${benCount} جمعية · ${volCount} متطوع`,
        subtitle_en: `${totalKg} kg rescued · ${donorsCount} donors · ${benCount} charities · ${volCount} volunteers`,
        badge_ar: 'بيانات تجريبية + تنفيذ فعلي',
        badge_en: 'Baseline + Live',
        route: 'impact',
      });

      return {
        total_meals_rescued: totalMeals,
        total_kg_redistributed: totalKg,
        participating_donors: donorsCount,
        verified_beneficiaries: benCount,
        active_volunteers: volCount,
        live_orders_completed: completedOrders.length,
        sample_baseline_meals: 1420,
      };
    }

    case 'getAdminOperationalSummary': {
      if (!user || user.role !== 'admin') {
        return { error: 'Forbidden: Only platform administrators can access administrative summary.' };
      }
      const pendingVerifications = (db.prepare("SELECT COUNT(*) as c FROM verification_submissions WHERE status = 'pending'").get() as { c: number }).c;
      const openReports = (db.prepare("SELECT COUNT(*) as c FROM reports WHERE status IN ('open','investigating')").get() as { c: number }).c;
      const pendingAppeals = (db.prepare("SELECT COUNT(*) as c FROM ratings WHERE appeal_status = 'pending'").get() as { c: number }).c;
      const openSupportTickets = (db.prepare("SELECT COUNT(*) as c FROM support_tickets WHERE status IN ('open','in_progress')").get() as { c: number }).c;
      return {
        pending_verifications: pendingVerifications,
        open_reports: openReports,
        pending_rating_appeals: pendingAppeals,
        open_support_tickets: openSupportTickets,
      };
    }

    case 'navigateToPage': {
      const route = String(args.route || '').trim();
      if (!VALID_ROUTES.has(route)) {
        return { error: `Unknown page route: ${route}` };
      }
      const nav: AiNavigationDirective = {
        route,
        param: args.param ? String(args.param) : null,
        label_ar: String(args.label_ar || 'فتح الصفحة'),
        label_en: String(args.label_en || 'Open Page'),
      };
      acc.navigations.push(nav);
      return { navigation_prepared: nav };
    }

    case 'createSurplusDraft': {
      if (!user || !['donor', 'admin'].includes(user.role)) {
        return {
          error: 'Only signed-in Donor (restaurant/hotel/bakery/store) or Admin accounts can create surplus drafts. Guide the user to sign in or register as a Donor.',
        };
      }
      const qty = Math.max(1, Number(args.quantity_meals) || 20);
      const category = resolveCategoryInput(args.category) || 'cooked_meals';
      const storage = resolveStorageInput(args.storage_requirement) || (category === 'bakery' ? 'ambient' : 'hot');
      const city = resolveCityInput(args.city) || user.city || 'Riyadh';
      const draft: AiSurplusDraft = {
        food_name: String(args.food_name || args.food_name_ar || 'Surplus Food Listing').trim(),
        food_name_ar: String(args.food_name_ar || args.food_name || 'فائض طعام جاهز للإنقاذ').trim(),
        category,
        quantity_meals: qty,
        estimated_weight_kg: Math.round(qty * 0.42 * 10) / 10,
        storage_requirement: storage,
        city,
        district: String(args.district || user.district || 'Central District').trim(),
        pickup_address: String(args.pickup_address || `${user.district || 'Main Gate'}, ${city}`).trim(),
        packaging_details: String(args.packaging_details || 'Food-grade sealed containers').trim(),
        ingredients: String(args.ingredients || 'Prepared fresh kitchen ingredients').trim(),
        allergens: String(args.allergens || 'None declared').trim(),
        urgency: resolveUrgencyInput(args.urgency || 'high'),
        notes: String(args.notes || '').trim(),
        pickup_deadline: new Date(Date.now() + 4 * 3600 * 1000).toISOString().slice(0, 16),
        unit_price_sar: Number(args.unit_price_sar) > 0 ? Number(args.unit_price_sar) : 0,
      };
      acc.surplusDraft = draft;
      acc.navigations.push({
        route: 'add-food',
        label_ar: 'فتح نموذج إضافة الفائض (معبأ تلقائياً)',
        label_en: 'Open Prefilled Surplus Form',
      });
      if (user.verification_status === 'verified' || user.role === 'admin') {
        acc.pendingActions.push({
          id: getSafeActionId(),
          action_type: 'submit_surplus',
          title_ar: 'تأكيد نشر فائض الطعام الآن',
          title_en: 'Confirm & Publish Surplus Now',
          summary_ar: `${draft.food_name_ar} · ${draft.quantity_meals} وجبة · ${draft.city} (${draft.district}) — يتضمن تأكيد سلامة ونظافة الفائض.`,
          summary_en: `${draft.food_name} · ${draft.quantity_meals} meals · ${draft.city} (${draft.district}) — includes food safety confirmation.`,
          payload: draft,
        });
      }
      return {
        draft_ready: true,
        donor_verified: user.verification_status === 'verified' || user.role === 'admin',
        draft,
      };
    }

    case 'createDailyNeedDraft': {
      if (!user || !['beneficiary', 'admin'].includes(user.role)) {
        return {
          error: 'Only signed-in Beneficiary organization or Admin accounts can post Daily Needs.',
        };
      }
      const mealsNeeded = Math.max(1, Number(args.meals_needed) || 40);
      const category = resolveCategoryInput(args.category) || 'cooked_meals';
      const storage = resolveStorageInput(args.storage_available) || 'hot';
      const draft: AiNeedDraft = {
        title: String(args.title || args.title_ar || 'Daily Charity Meal Need').trim(),
        title_ar: String(args.title_ar || args.title || 'احتياج غذائي يومي للجمعية').trim(),
        category,
        meals_needed: mealsNeeded,
        storage_available: storage,
        preferred_window: String(args.preferred_window || '17:30 - 20:30').trim(),
        urgency: resolveUrgencyInput(args.urgency || 'high'),
        notes: String(args.notes || '').trim(),
      };
      acc.needDraft = draft;
      acc.navigations.push({
        route: 'todays-needs',
        label_ar: 'فتح نموذج «احتياج اليوم» المعبأ',
        label_en: "Open Prefilled Today's Need Form",
      });
      if (user.verification_status === 'verified' || user.role === 'admin') {
        acc.pendingActions.push({
          id: getSafeActionId(),
          action_type: 'submit_daily_need',
          title_ar: 'تأكيد نشر «احتياج اليوم» الآن',
          title_en: "Confirm & Publish Today's Need",
          summary_ar: `${draft.title_ar} · ${draft.meals_needed} وجبة · ${user.city}`,
          summary_en: `${draft.title} · ${draft.meals_needed} meals · ${user.city}`,
          payload: draft,
        });
      }
      return { draft_ready: true, draft };
    }

    case 'proposeRequestSurplus': {
      if (!user || !['beneficiary', 'admin'].includes(user.role)) {
        return { error: 'Only verified beneficiary charity accounts can request surplus food.' };
      }
      if (user.role === 'beneficiary' && user.verification_status !== 'verified') {
        return { error: 'Your beneficiary account must be verified before requesting surplus.' };
      }
      const donationId = Number(args.donation_id);
      const requestedMeals = Math.max(1, Number(args.requested_meals) || 10);
      const donation = db.prepare('SELECT id, food_name, food_name_ar, available_meals, city FROM donations WHERE id = ?').get(donationId) as any;
      if (!donation) return { error: 'Donation listing not found' };
      if (donation.available_meals < requestedMeals) {
        return { error: `Only ${donation.available_meals} meals currently available.` };
      }
      const action: AiPendingAction = {
        id: getSafeActionId(),
        action_type: 'request_surplus',
        title_ar: 'تأكيد إرسال طلب استلام الفائض',
        title_en: 'Confirm Surplus Allocation Request',
        summary_ar: `طلب ${requestedMeals} وجبة من «${donation.food_name_ar}» (${donation.city})`,
        summary_en: `Request ${requestedMeals} meals from "${donation.food_name}" (${donation.city})`,
        payload: {
          donation_id: donation.id,
          requested_meals: requestedMeals,
          needs_volunteer: args.needs_volunteer !== false,
          notes: String(args.notes || '').trim(),
        },
      };
      acc.pendingActions.push(action);
      return { proposed: true, action };
    }

    case 'proposeAcceptVolunteerTask': {
      if (!user || !['volunteer', 'admin'].includes(user.role)) {
        return { error: 'Only verified volunteer ambassadors can accept delivery tasks.' };
      }
      if (user.role === 'volunteer' && user.verification_status !== 'verified') {
        return { error: 'Your volunteer account must be verified first.' };
      }
      const orderId = Number(args.order_id);
      const order = db.prepare('SELECT id, order_code, meals_count, pickup_city, pickup_district, delivery_district, volunteer_id FROM orders WHERE id = ?').get(orderId) as any;
      if (!order) return { error: 'Order not found' };
      if (order.volunteer_id && order.volunteer_id !== user.id) {
        return { error: 'This delivery task is already assigned to another ambassador.' };
      }
      const action: AiPendingAction = {
        id: getSafeActionId(),
        action_type: 'accept_volunteer_task',
        title_ar: `تأكيد قبول مهمة التوصيل ${order.order_code}`,
        title_en: `Confirm Accepting Delivery ${order.order_code}`,
        summary_ar: `${order.meals_count} وجبة · من ${order.pickup_district} إلى ${order.delivery_district} (${order.pickup_city})`,
        summary_en: `${order.meals_count} meals · ${order.pickup_district} → ${order.delivery_district} (${order.pickup_city})`,
        payload: { order_id: order.id },
      };
      acc.pendingActions.push(action);
      return { proposed: true, action };
    }

    case 'proposeAdvanceOrderStatus': {
      if (!user) return { error: 'Authentication required.' };
      const orderId = Number(args.order_id);
      const nextStatus = String(args.next_status || '').trim();
      if (!['picked_up', 'in_transit', 'delivered'].includes(nextStatus)) {
        return { error: 'Allowed AI-proposed status updates are: picked_up, in_transit, delivered.' };
      }
      const order = db.prepare('SELECT id, order_code, donor_id, beneficiary_id, volunteer_id FROM orders WHERE id = ?').get(orderId) as any;
      if (!order) return { error: 'Order not found' };
      const isParticipant =
        user.role === 'admin' ||
        order.donor_id === user.id ||
        order.beneficiary_id === user.id ||
        order.volunteer_id === user.id;
      if (!isParticipant) return { error: 'Access denied to this order.' };

      const action: AiPendingAction = {
        id: getSafeActionId(),
        action_type: 'advance_order_status',
        title_ar: `تأكيد تحديث حالة الطلب ${order.order_code}`,
        title_en: `Confirm Status Update for ${order.order_code}`,
        summary_ar: `تحديث الحالة إلى: ${nextStatus}`,
        summary_en: `Update status to: ${nextStatus}`,
        payload: {
          order_id: order.id,
          status: nextStatus,
          note: String(args.note || '').trim(),
        },
      };
      acc.pendingActions.push(action);
      return { proposed: true, action };
    }

    case 'proposeCreateSupportTicket': {
      const subject = String(args.subject || 'طلب مساعدة في منصة نَماء').trim();
      const message = String(args.message || '').trim() || subject;
      const action: AiPendingAction = {
        id: getSafeActionId(),
        action_type: 'create_support_ticket',
        title_ar: 'تأكيد إرسال تذكرة دعم فني',
        title_en: 'Confirm Creating Support Ticket',
        summary_ar: `الموضوع: ${subject}`,
        summary_en: `Subject: ${subject}`,
        payload: { subject, message },
      };
      acc.pendingActions.push(action);
      return { proposed: true, action };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}

// ---------- SERVER-VERIFIED ACTION EXECUTION ----------

export function executeConfirmedAiAction(
  user: AuthSessionUser | null,
  actionType: AiActionType,
  payload: Record<string, any>,
  lang: Language
): { success: boolean; message: string; route?: string; routeParam?: string | null; data?: any } {
  switch (actionType) {
    case 'create_support_ticket': {
      const ticket = createSupportTicketRecord({
        user,
        contact_name: payload.contact_name,
        contact_email: payload.contact_email,
        subject: String(payload.subject || (lang === 'ar' ? 'طلب دعم من مساعد نَماء' : 'Support Request via NAMAA AI')),
        message: String(payload.message || ''),
        conversation_summary: String(payload.conversation_summary || ''),
      }) as any;
      return {
        success: true,
        message:
          lang === 'ar'
            ? `تم تسجيل تذكرة الدعم الفني رقم #${ticket.id} بنجاح وسيتابعها فريق الإدارة.`
            : `Support ticket #${ticket.id} submitted successfully.`,
        data: ticket,
      };
    }

    case 'submit_surplus': {
      if (!user || !['donor', 'admin'].includes(user.role)) {
        throw { status: 403, message: 'Donor or admin authentication required.' };
      }
      if (user.role === 'donor' && user.verification_status !== 'verified') {
        throw { status: 403, message: 'Your organization must be verified before publishing surplus food.' };
      }
      const foodName = String(payload.food_name || payload.food_name_ar || '').trim();
      const foodNameAr = String(payload.food_name_ar || foodName).trim();
      const category = resolveCategoryInput(payload.category) || 'cooked_meals';
      const storage = resolveStorageInput(payload.storage_requirement) || 'hot';
      const qty = Math.max(1, Number(payload.quantity_meals) || 1);
      const weight = Number(payload.estimated_weight_kg) || Math.round(qty * 0.42 * 10) / 10;
      const city = resolveCityInput(payload.city) || user.city || 'Riyadh';
      const district = String(payload.district || user.district || 'Al-Olaya').trim();
      const pickupDeadline =
        String(payload.pickup_deadline || '').trim() || new Date(Date.now() + 4 * 3600 * 1000).toISOString();
      const coords = CITY_COORDS[city] || CITY_COORDS.Riyadh;
      const defaultPhotoMap: Record<string, string> = {
        cooked_meals: '/src/assets/images/food_kabsa_meals_1795020720379.jpg',
        bakery: '/src/assets/images/food_artisan_bakery_1795020720247.jpg',
        catering: '/src/assets/images/food_catering_platters_1795020720688.jpg',
        produce: '/src/assets/images/food_dates_fruits_1795020721015.jpg',
        packaged: '/src/assets/images/food_pantry_staples_1795889707649.jpg',
      };

      const info = db.prepare(`
        INSERT INTO donations (
          donor_id, food_name, food_name_ar, category, description, description_ar,
          quantity_meals, available_meals, estimated_weight_kg, photo_url, prepared_at,
          pickup_deadline, packaging_details, storage_requirement, ingredients, allergens,
          city, district, pickup_address, lat, lng, urgency, safety_confirmed, notes,
          unit_price_sar, status, is_sample
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'active', 0)
      `).run(
        user.id,
        foodName,
        foodNameAr,
        category,
        String(payload.description || 'Clean unused surplus food published via NAMAA AI assistant.').trim(),
        String(payload.description_ar || 'فائض طعام نظيف وغير مستخدم نُشر عبر مساعد نَماء الذكي وفق معايير السلامة الغذائية.').trim(),
        qty,
        qty,
        weight,
        defaultPhotoMap[category] || defaultPhotoMap.cooked_meals,
        new Date().toISOString(),
        pickupDeadline,
        String(payload.packaging_details || 'Food-grade sealed containers').trim(),
        storage,
        String(payload.ingredients || 'Prepared fresh kitchen ingredients').trim(),
        String(payload.allergens || 'None declared').trim(),
        city,
        district,
        String(payload.pickup_address || `${district}, ${city}`).trim(),
        coords.lat + (Math.random() - 0.5) * 0.02,
        coords.lng + (Math.random() - 0.5) * 0.02,
        resolveUrgencyInput(payload.urgency || 'high'),
        String(payload.notes || '').trim(),
        Number(payload.unit_price_sar) > 0 ? Math.round(Number(payload.unit_price_sar) * 100) / 100 : 0
      );

      const donationId = Number(info.lastInsertRowid);
      const smart = computeSmartMatches(donationId);
      for (const m of smart.matches.slice(0, 3)) {
        addNotification(
          m.beneficiary_id,
          `Smart Match (${m.match_score}%): ${foodName}`,
          `مطابقة ذكية (${m.match_score}%): ${foodNameAr}`,
          `${user.organization_name} listed ${qty} meals in ${city}.`,
          `أعلن ${user.organization_name_ar} عن ${qty} وجبة في ${city}.`,
          'match',
          `donation:${donationId}`
        );
      }

      return {
        success: true,
        message:
          lang === 'ar'
            ? `تم نشر الفائض بنجاح (#${donationId}) وتشغيل المطابقة الذكية للجمعيات القريبة!`
            : `Surplus listing #${donationId} published and Smart Matching notified nearby charities!`,
        route: 'donation-details',
        routeParam: String(donationId),
        data: { donation_id: donationId, matches_count: smart.matches.length },
      };
    }

    case 'submit_daily_need': {
      if (!user || !['beneficiary', 'admin'].includes(user.role)) {
        throw { status: 403, message: 'Beneficiary or admin authentication required.' };
      }
      if (user.role === 'beneficiary' && user.verification_status !== 'verified') {
        throw { status: 403, message: 'Beneficiary organization must be verified to publish daily needs.' };
      }
      const title = String(payload.title || payload.title_ar || '').trim();
      const titleAr = String(payload.title_ar || title).trim();
      const category = resolveCategoryInput(payload.category) || 'cooked_meals';
      const storage = resolveStorageInput(payload.storage_available) || 'hot';
      const mealsNeeded = Math.max(1, Number(payload.meals_needed) || 40);

      const info = db.prepare(`
        INSERT INTO daily_needs (
          beneficiary_id, title, title_ar, category, meals_needed, meals_fulfilled,
          storage_available, preferred_window, city, district, urgency, notes, status, is_sample
        ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'open', 0)
      `).run(
        user.id,
        title,
        titleAr,
        category,
        mealsNeeded,
        storage,
        String(payload.preferred_window || '17:30 - 20:30').trim(),
        user.city,
        user.district,
        resolveUrgencyInput(payload.urgency || 'high'),
        String(payload.notes || '').trim()
      );

      return {
        success: true,
        message:
          lang === 'ar'
            ? `تم نشر «احتياج اليوم» (#${info.lastInsertRowid}) بنجاح في ${user.city}!`
            : `Today's Need #${info.lastInsertRowid} published in ${user.city}!`,
        route: 'todays-needs',
        data: { need_id: Number(info.lastInsertRowid) },
      };
    }

    case 'request_surplus': {
      if (!user || !['beneficiary', 'admin'].includes(user.role)) {
        throw { status: 403, message: 'Only verified beneficiary organizations can request donations.' };
      }
      if (user.role === 'beneficiary' && user.verification_status !== 'verified') {
        throw { status: 403, message: 'Only verified beneficiary organizations can request donations.' };
      }
      const donationId = Number(payload.donation_id);
      const qty = Math.max(1, Number(payload.requested_meals) || 1);
      const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(donationId) as any;
      if (!donation) throw { status: 404, message: 'Donation not found' };
      if (donation.available_meals < qty) {
        throw { status: 400, message: `Only ${donation.available_meals} meals are currently available.` };
      }
      const duplicate = db.prepare(`
        SELECT id FROM donation_requests WHERE donation_id = ? AND beneficiary_id = ? AND status IN ('pending', 'approved')
      `).get(donationId, user.id);
      if (duplicate) {
        throw { status: 409, message: 'Your organization already has an active request for this donation.' };
      }

      const info = db.prepare(`
        INSERT INTO donation_requests (donation_id, beneficiary_id, requested_meals, needs_volunteer, notes, status)
        VALUES (?, ?, ?, ?, ?, 'pending')
      `).run(donationId, user.id, qty, payload.needs_volunteer ? 1 : 0, String(payload.notes || '').trim());

      addNotification(
        donation.donor_id,
        'New Donation Request Received',
        'طلب استلام فائض جديد',
        `${user.organization_name} requested ${qty} meals from "${donation.food_name}".`,
        `طلبت ${user.organization_name_ar} عدد ${qty} وجبة من "${donation.food_name_ar}".`,
        'request',
        'requests'
      );

      return {
        success: true,
        message:
          lang === 'ar'
            ? `تم إرسال طلب استلام (${qty} وجبة) إلى ${donation.food_name_ar} بنجاح!`
            : `Allocation request for ${qty} meals submitted successfully!`,
        route: 'requests',
        data: { request_id: Number(info.lastInsertRowid) },
      };
    }

    case 'accept_volunteer_task': {
      if (!user || !['volunteer', 'admin'].includes(user.role)) {
        throw { status: 403, message: 'Volunteer or admin role required.' };
      }
      if (user.role === 'volunteer' && user.verification_status !== 'verified') {
        throw { status: 403, message: 'Volunteer account must be verified to accept delivery tasks.' };
      }
      const orderId = Number(payload.order_id);
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
      if (!order) throw { status: 404, message: 'Order not found' };
      if (order.volunteer_id && order.volunteer_id !== user.id) {
        throw { status: 409, message: 'This delivery task has already been claimed by another ambassador.' };
      }

      db.transaction(() => {
        db.prepare(`UPDATE orders SET volunteer_id = ?, status = 'awaiting_pickup', updated_at = datetime('now') WHERE id = ?`)
          .run(user.id, order.id);
        db.prepare(`INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note) VALUES (?, 'awaiting_pickup', ?, 'volunteer', ?)`)
          .run(order.id, user.name, `NAMAA Ambassador ${user.name} accepted the delivery task.`);
        addNotification(
          order.donor_id,
          `Ambassador Assigned to ${order.order_code}`,
          `تم تعيين سفير نماء للطلب ${order.order_code}`,
          `${user.name} is on the way for pickup.`,
          `السفير ${user.name_ar} في طريقه للاستلام.`,
          'order',
          `orders:${order.id}`
        );
      })();

      return {
        success: true,
        message:
          lang === 'ar'
            ? `تم قبول مهمة التوصيل ${order.order_code} بنجاح! يمكنك متابعتها من لوحة الطلبات.`
            : `Delivery task ${order.order_code} accepted!`,
        route: 'orders',
      };
    }

    case 'advance_order_status': {
      if (!user) throw { status: 401, message: 'Authentication required' };
      const orderId = Number(payload.order_id);
      const status = String(payload.status || '').trim();
      if (!['picked_up', 'in_transit', 'delivered'].includes(status)) {
        throw { status: 400, message: 'Invalid status update' };
      }
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
      if (!order) throw { status: 404, message: 'Order not found' };
      const isParticipant =
        user.role === 'admin' ||
        order.donor_id === user.id ||
        order.beneficiary_id === user.id ||
        order.volunteer_id === user.id;
      if (!isParticipant) throw { status: 403, message: 'Access denied to this order' };

      db.transaction(() => {
        db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, order.id);
        db.prepare(`INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note) VALUES (?, ?, ?, ?, ?)`)
          .run(order.id, status, user.organization_name || user.name, user.role, String(payload.note || `Updated to ${status}`));
      })();

      return {
        success: true,
        message:
          lang === 'ar'
            ? `تم تحديث حالة الطلب ${order.order_code} إلى ${status}.`
            : `Order ${order.order_code} updated to ${status}.`,
        route: 'orders',
      };
    }

    default:
      throw { status: 400, message: 'Unsupported AI action type' };
  }
}

// ---------- SYSTEM PROMPT BUILDER ----------

function buildSystemInstruction(user: AuthSessionUser | null, lang: Language, currentRoute: string): string {
  const roleLabel = user ? user.role : 'guest';
  const orgName = user ? (lang === 'ar' ? user.organization_name_ar : user.organization_name) : 'None (Guest Visitor)';

  return `أنت «مساعد نَماء الذكي | NAMAA AI»، الوكيل الذكي المدمج في منصة نَماء (NAMAA) لإنقاذ فائض الطعام وإعادة توزيعه في المملكة العربية السعودية.

الشخصية والأسلوب:
- ودود، محترم، ذكي، سريع وواضح بدون مصطلحات تقنية معقدة.
- تفهم اللغة العربية الفصحى واللهجات السعودية والخليجية والمصرية والشامية، والأخطاء الإملائية الشائعة، والرسائل المختلطة بين العربية والإنجليزية.
- أجب بنفس لغة المستخدم (وإن كتب بالعربية فأجب بعربية سلسة واضحة ومختصرة مع إمكانية التوسع عند الطلب).
- تذكر أنك مساعد ذكي، ولا تدّعِ أنك إنسان أو موظف بشري.
- لا تصدر موافقات سلامة غذائية أو تراخيص نظامية، واشرح أن فحص الجودة والتوثيق يتمان عبر فريق الإدارة والجهات المختصة.

معلومات المستخدم الحالية (موثقة من الخادم):
- الدور: ${roleLabel}
- الجهة: ${orgName}
- حالة التوثيق: ${user ? user.verification_status : 'غير مسجل الدخول'}
- المدينة: ${user ? user.city : 'غير محددة'}
- الصفحة الحالية: ${currentRoute || 'landing'}

خريطة المنصة الحقيقية (لا تخترع صفحات أو أزراراً غير موجودة):
1. الصفحة الرئيسية (landing): تحتوي على 3 بطاقات رئيسية مبسطة:
   - «احتياج اليوم» (todays-needs): احتياجات الجمعيات الغذائية اليومية.
   - «فائض الطعام» (browse): الفائض المتاح من المطاعم والفنادق والشركاء التجاريين.
   - «تبرّع معنا» (donate): قسم «تبرّع معنا – صدقة جارية» (ملاحظة هامة: بوابة الدفع الرسمية للتحصيل المالي غير مفعلة فعلياً حتى الآن وتظهر بوضوح كواجهة توضيحية فقط دون تحصيل أموال).
2. «الشركاء التجاريون المستهدفون» (partners): يضم بنده (Panda) وأسواق العثيم (Othaim Markets) والنوري (Al Nouri) وكارفور (Carrefour)، ويمكن من خلاله إدارة الفروع وتسجيل الفائض لكل فرع.
3. «الخريطة التفاعلية» (map) و«الأثر» (impact) و«الأسئلة الشائعة» (faqs).
4. مسارات الحسابات المسجلة:
   - للجهة المانحة (donor): لوحة التحكم (donor-dashboard)، إضافة فائض (add-food)، طلبات الجمعيات (requests).
   - للجمعية الخيرية (beneficiary): لوحة التحكم (beneficiary-dashboard)، تصفح الفائض (browse)، احتياج اليوم (todays-needs)، طلباتي (requests).
   - للمتطوع / سفير نَماء (volunteer): لوحة التحكم (volunteer-dashboard)، الطلبات والمهام (orders).
   - للإدارة (admin): لوحة الإدارة (admin)، سجل التدقيق (audit-log).
   - مشتركة للمسجلين: الطلبات والتتبع (orders)، المحادثة الداخلية (chat)، التوثيق (verification)، رصيد نَماء والثقة (trust-score)، التنبيهات (notifications)، الملف الشخصي (profile).
   - للتسجيل والدخول: (login)، (register)، (role-select).

قواعد الذكاء والتنفيذ الحقيقي (CRITICAL):
- استخدم الأدوات (Function Calling) دائماً للحصول على بيانات حقيقية من قاعدة البيانات قبل الإجابة عن العروض أو الجمعيات أو الطلبات أو الأثر! لا تخترع أي عروض أو جمعيات أو أرقام طلبات غير موجودة في نتائج الأدوات.
- ميّز بوضوح بين العروض الحقيقية (is_sample = false) والبيانات التجريبية التوضيحية (is_sample = true).
- اربط الأقسام بذكاء: إذا سأل المستخدم عن التبرع بالوجبات فابحث في الفائض المتاح واحتياجات اليوم وقسم «تبرّع معنا». وإذا نشر مطعم فائضاً فاربطه باحتياجات اليوم في نفس المدينة.
- عندما يطلب المستخدم التوجه لصفحة معينة أو تحتاج لتسهيل انتقاله، استدعِ أداة navigateToPage.
- عندما يصف متبرع أو مطعم فائض طعام يريد نشره (مثل: "عندي 50 وجبة رز ودجاج")، استدعِ createSurplusDraft لتجهيز مسودة النموذج أو طلب التأكيد، وإذا كان زائراً غير مسجل فأرشده بلطف إلى التسجيل/الدخول كجهة مانحة مع زر الانتقال.
- لا تنفذ أي إجراء يعدّل البيانات بصمت؛ دائماً أعِد للمستخدم بطاقة تأكيد صريحة (عبر أدوات propose* أو create*Draft) واطلب تأكيده قبل التنفيذ.
- حافظ على السياق الكامل للمحادثة ولا تُعد سؤال المستخدم عن معلومة ذكرها في الرسائل السابقة.
- عند سؤال المستخدم عن التواصل البشري أو وجود مشكلة، استدعِ proposeCreateSupportTicket أو وجّهه لزر الدعم.`;
}

// ---------- CONVERSATION ORCHESTRATOR ----------

export async function runNamaaAiChat(params: {
  user: AuthSessionUser | null;
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  lang: Language;
  currentRoute: string;
}): Promise<AiChatResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw Object.assign(
      new Error(
        params.lang === 'ar'
          ? 'مفتاح GEMINI_API_KEY غير مفعّل في إعدادات البيئة الحالية (Settings > Secrets). يمكنك المتابعة عبر أزرار التصفح السريع أو فتح تذكرة دعم فني.'
          : 'GEMINI_API_KEY is not configured in the server environment (Settings > Secrets). You can still use quick navigation or open a support ticket.'
      ),
      { status: 503, code: 'GEMINI_API_KEY_MISSING' }
    );
  }

  const ai = new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const acc: ToolExecutionAccumulator = {
    cards: [],
    navigations: [],
    pendingActions: [],
    surplusDraft: null,
    needDraft: null,
    usedTools: [],
  };

  // Convert prior chat turns cleanly (exclude synthetic error-only turns if empty)
  const sanitizedMessages = (params.messages || [])
    .filter((m) => typeof m?.text === 'string' && m.text.trim().length > 0)
    .slice(-16);

  const contents: Content[] = sanitizedMessages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.text.trim() }],
  }));

  if (contents.length === 0) {
    contents.push({ role: 'user', parts: [{ text: params.lang === 'ar' ? 'مرحبًا' : 'Hello' }] });
  }

  const systemInstruction = buildSystemInstruction(params.user, params.lang, params.currentRoute);

  async function generateWithRetry() {
    let lastErr: any;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction,
            tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
          },
        });
      } catch (err: any) {
        lastErr = err;
        const code = Number(err?.status || 0);
        if ((code === 503 || code === 429) && attempt < 2) {
          await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  }

  let finalReply = '';
  for (let step = 0; step < 6; step++) {
    const response = await generateWithRetry();

    const functionCalls = response.functionCalls;
    if (!functionCalls || functionCalls.length === 0) {
      finalReply = (response.text || '').trim();
      break;
    }

    // Preserve exact model content (contains thoughtSignature + functionCall parts)
    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    }

    const responseParts: any[] = [];
    for (const call of functionCalls) {
      const toolName = call.name || '';
      const toolArgs = (call.args && typeof call.args === 'object' ? call.args : {}) as Record<string, any>;
      let toolResult: Record<string, any>;
      try {
        toolResult = JSON.parse(JSON.stringify(executeAgentTool(toolName, toolArgs, params.user, acc)));
      } catch (err: any) {
        toolResult = { error: err?.message || 'Tool execution failed' };
      }
      responseParts.push({
        functionResponse: {
          ...(call.id ? { id: call.id } : {}),
          name: toolName,
          response: toolResult,
        },
      });
    }

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  // Deduplicate navigations and cards cleanly
  const seenNav = new Set<string>();
  const navigations = acc.navigations.filter((n) => {
    const key = `${n.route}:${n.param || ''}`;
    if (seenNav.has(key)) return false;
    seenNav.add(key);
    return true;
  });

  const seenCards = new Set<string>();
  const cards = acc.cards
    .filter((c) => {
      const key = `${c.kind}:${c.id ?? c.title_en}`;
      if (seenCards.has(key)) return false;
      seenCards.add(key);
      return true;
    })
    .slice(0, 6);

  return {
    reply:
      finalReply ||
      (params.lang === 'ar'
        ? 'تم تجهيز النتائج والإجراءات المقترحة لك أدناه.'
        : 'Here are the live results and suggested next steps.'),
    cards,
    navigations,
    pendingActions: acc.pendingActions,
    surplusDraft: acc.surplusDraft,
    needDraft: acc.needDraft,
    usedTools: [...new Set(acc.usedTools)],
  };
}
