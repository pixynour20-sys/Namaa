import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import QRCode from 'qrcode';
import { createServer as createViteServer } from 'vite';
import {
  db,
  initDatabase,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  computeSmartMatches,
  refreshUserTrustScore,
  normalizeSearchText,
  haversineKm,
} from './src/server/db.ts';
import type {
  AiActionType,
  EstablishmentKind,
  FoodCategory,
  Language,
  NeedsDemoCharitySummary,
  NeedsDemoRestaurantProfile,
  NeedsQualitativeRatingChoice,
  NeedsQuantityMatchChoice,
  NeedsWorkflowHubResponse,
  NeedsWorkflowOffer,
  NeedsWorkflowRating,
  NeedsWorkflowRequest,
  NeedsWorkflowStage,
  NeedsWorkflowTimelineStep,
  OrderStatus,
  RescueCriteriaAverages,
  RescueEstablishmentProfile,
  RescueEvaluationRecord,
  RescueFoodType,
  RescueHubResponse,
  RescueOfferItem,
  RescueOfferLifecycleStatus,
  RescueOpportunityAlert,
  RescueOpportunityBeneficiaryType,
  RescueOpportunityHubResponse,
  RescueOpportunityItem,
  RescueOpportunityRequest,
  RescueOpportunityStatus,
  RescueQualitativeRating,
  RescueQuantityMatch,
  RescueRequestOrderItem,
  StorageRequirement,
  UrgencyLevel,
  UserRole,
  VerificationStatus,
} from './src/shared/types.ts';
import {
  runNamaaAiChat,
  executeConfirmedAiAction,
  createSupportTicketRecord,
} from './src/server/aiAgent.ts';

initDatabase();

const app = express();
app.use(express.json({ limit: '5mb' }));

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Riyadh: { lat: 24.7136, lng: 46.6753 },
  Jeddah: { lat: 21.5433, lng: 39.1728 },
  Dammam: { lat: 26.4207, lng: 50.0888 },
  Makkah: { lat: 21.3891, lng: 39.8579 },
  Khobar: { lat: 26.2172, lng: 50.1971 },
  Madinah: { lat: 24.5247, lng: 39.5692 },
};

interface AuthedRequest extends express.Request {
  user?: {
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
  };
}

function getAuthUser(req: express.Request) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const decoded = verifyToken(header.slice(7));
  if (!decoded) return null;
  const user = db.prepare(`
    SELECT id, email, name, name_ar, role, organization_name, organization_name_ar,
           city, district, phone, verification_status, license_number, capacity_meals,
           storage_types, vehicle_type, coverage_area, trust_score, trust_tier, points, is_sample, created_at
    FROM users WHERE id = ?
  `).get(decoded.id) as any;
  return user || null;
}

function requireAuth(req: AuthedRequest, res: express.Response, next: express.NextFunction) {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  if (user.verification_status === 'suspended') {
    return res.status(403).json({ error: 'Account is suspended. Contact NAMAA administration.' });
  }
  req.user = user;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: express.Response, next: express.NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this action' });
    }
    next();
  };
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

function sanitizeUser(u: any) {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return rest;
}

// ---------- AUTHENTICATION & USERS ----------

app.post('/api/auth/register', (req, res) => {
  const {
    email,
    password,
    name,
    name_ar,
    role,
    organization_name,
    organization_name_ar,
    city,
    district,
    phone,
  } = req.body;

  if (!email || !password || !name || !role || !city) {
    return res.status(400).json({ error: 'Missing required registration fields' });
  }
  if (!['donor', 'beneficiary', 'volunteer'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role selection' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const coords = CITY_COORDS[city] || CITY_COORDS.Riyadh;
  const jitterLat = coords.lat + (Math.random() - 0.5) * 0.04;
  const jitterLng = coords.lng + (Math.random() - 0.5) * 0.04;

  const info = db.prepare(`
    INSERT INTO users (
      email, password_hash, name, name_ar, role, organization_name, organization_name_ar,
      city, district, phone, lat, lng, verification_status, trust_score, trust_tier, points, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unverified', 80, 'Silver', 0, 0)
  `).run(
    String(email).trim().toLowerCase(),
    hashPassword(password),
    name.trim(),
    (name_ar || name).trim(),
    role,
    (organization_name || name).trim(),
    (organization_name_ar || organization_name || name).trim(),
    city,
    district || 'Central District',
    phone || '+966 50 000 0000',
    jitterLat,
    jitterLng
  );

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid) as any;
  const token = signToken({ id: user.id, email: user.email, role: user.role });

  // Notify admins
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as { id: number }[];
  for (const a of admins) {
    addNotification(
      a.id,
      'New Account Registered',
      'تسجيل حساب جديد في منصة نماء',
      `${user.organization_name} (${user.role}) registered in ${user.city}.`,
      `قام ${user.organization_name_ar} (${user.role}) بالتسجيل في ${user.city}.`,
      'system',
      'admin'
    );
  }

  res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase()) as any;
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (user.verification_status === 'suspended') {
    return res.status(403).json({ error: 'This account has been suspended by administration.' });
  }
  const token = signToken({ id: user.id, email: user.email, role: user.role });
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/demo-login', (req, res) => {
  const { email } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ? AND is_sample = 1').get(email) as any;
  if (!user) return res.status(404).json({ error: 'Demo account not found' });
  if (user.verification_status === 'suspended') {
    return res.status(403).json({ error: 'Demo account suspended' });
  }
  const token = signToken({ id: user.id, email: user.email, role: user.role });
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/demo-accounts', (_req, res) => {
  const users = db.prepare(`
    SELECT id, email, name, name_ar, role, organization_name, organization_name_ar, city, district,
           verification_status, trust_score, trust_tier, points
    FROM users WHERE is_sample = 1 ORDER BY id ASC
  `).all();
  res.json({ accounts: users });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
  const {
    name,
    name_ar,
    organization_name,
    organization_name_ar,
    city,
    district,
    phone,
    capacity_meals,
    storage_types,
    vehicle_type,
    coverage_area,
  } = req.body;

  db.prepare(`
    UPDATE users SET
      name = COALESCE(?, name),
      name_ar = COALESCE(?, name_ar),
      organization_name = COALESCE(?, organization_name),
      organization_name_ar = COALESCE(?, organization_name_ar),
      city = COALESCE(?, city),
      district = COALESCE(?, district),
      phone = COALESCE(?, phone),
      capacity_meals = COALESCE(?, capacity_meals),
      storage_types = COALESCE(?, storage_types),
      vehicle_type = COALESCE(?, vehicle_type),
      coverage_area = COALESCE(?, coverage_area)
    WHERE id = ?
  `).run(
    name ?? null,
    name_ar ?? null,
    organization_name ?? null,
    organization_name_ar ?? null,
    city ?? null,
    district ?? null,
    phone ?? null,
    capacity_meals !== undefined ? Number(capacity_meals) : null,
    storage_types ?? null,
    vehicle_type ?? null,
    coverage_area ?? null,
    req.user!.id
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id);
  res.json({ user: sanitizeUser(updated) });
});

// ---------- VERIFICATION ----------

app.post('/api/verifications', requireAuth, (req: AuthedRequest, res) => {
  const {
    document_type,
    license_number,
    authority_name,
    notes,
    capacity_meals,
    storage_types,
    vehicle_type,
    coverage_area,
  } = req.body;

  if (!document_type || !license_number || !authority_name) {
    return res.status(400).json({ error: 'Document type, license number, and issuing authority are required' });
  }

  db.transaction(() => {
    db.prepare(`
      INSERT INTO verification_submissions (user_id, document_type, license_number, authority_name, notes, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `).run(req.user!.id, document_type, license_number, authority_name, notes || '');

    db.prepare(`
      UPDATE users SET
        verification_status = 'pending',
        license_number = ?,
        capacity_meals = COALESCE(?, capacity_meals),
        storage_types = COALESCE(?, storage_types),
        vehicle_type = COALESCE(?, vehicle_type),
        coverage_area = COALESCE(?, coverage_area)
      WHERE id = ?
    `).run(
      license_number,
      capacity_meals !== undefined ? Number(capacity_meals) : null,
      storage_types ?? null,
      vehicle_type ?? null,
      coverage_area ?? null,
      req.user!.id
    );
  })();

  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as { id: number }[];
  for (const a of admins) {
    addNotification(
      a.id,
      'Verification Submitted',
      'طلب توثيق جديد',
      `${req.user!.organization_name} submitted verification (${license_number}).`,
      `قدمت جهة ${req.user!.organization_name_ar} مستندات التوثيق (${license_number}).`,
      'verification',
      'admin'
    );
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id);
  res.status(201).json({ user: sanitizeUser(updated) });
});

app.get('/api/verifications/my', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM verification_submissions WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.id);
  res.json({ submissions: rows });
});

// ---------- DONATIONS & SMART MATCHING ----------

const ARABIC_CITY_SEARCH_MAP: Array<{ terms: string[]; city: string }> = [
  { terms: ['الرياض', 'رياض'], city: 'Riyadh' },
  { terms: ['جده', 'جدة'], city: 'Jeddah' },
  { terms: ['الدمام', 'دمام'], city: 'Dammam' },
  { terms: ['مكه', 'مكة', 'مكة المكرمة', 'مكه المكرمه'], city: 'Makkah' },
  { terms: ['الخبر', 'خبر'], city: 'Khobar' },
  { terms: ['المدينه', 'المدينة', 'المدينة المنورة', 'المدينه المنوره'], city: 'Madinah' },
];

function cleanFilterParam(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function isSpecificFilter(v: string): boolean {
  const lower = v.toLowerCase();
  return lower.length > 0 && lower !== 'all' && v !== 'الكل';
}

app.get('/api/donations', (req, res) => {
  const category = cleanFilterParam(req.query.category);
  const city = cleanFilterParam(req.query.city);
  const storage = cleanFilterParam(req.query.storage);
  const urgency = cleanFilterParam(req.query.urgency);
  const status = cleanFilterParam(req.query.status);
  const partnerId = cleanFilterParam(req.query.partner_id);
  const q = cleanFilterParam(req.query.q);

  let sql = `
    SELECT d.*, u.organization_name as donor_name, u.organization_name_ar as donor_name_ar,
           u.trust_score as donor_score, (u.verification_status = 'verified') as donor_verified,
           cp.name_en as partner_name, cp.name_ar as partner_name_ar, cp.partnership_status as partner_status,
           pb.branch_name, pb.branch_name_ar
    FROM donations d
    JOIN users u ON d.donor_id = u.id
    LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
    LEFT JOIN partner_branches pb ON d.branch_id = pb.id
    WHERE d.status != 'flagged'
  `;
  const params: any[] = [];

  if (isSpecificFilter(status)) {
    sql += ' AND d.status = ?';
    params.push(status);
  } else {
    sql += " AND d.status IN ('active', 'partially_allocated', 'allocated')";
  }
  if (isSpecificFilter(category)) {
    sql += ' AND d.category = ?';
    params.push(category);
  }
  if (isSpecificFilter(city)) {
    sql += ' AND d.city = ?';
    params.push(city);
  }
  if (isSpecificFilter(storage)) {
    sql += ' AND d.storage_requirement = ?';
    params.push(storage);
  }
  if (isSpecificFilter(urgency)) {
    sql += ' AND d.urgency = ?';
    params.push(urgency);
  }
  if (isSpecificFilter(partnerId) && Number.isFinite(Number(partnerId))) {
    sql += ' AND d.partner_id = ?';
    params.push(Number(partnerId));
  }
  if (q) {
    const qNorm = normalizeSearchText(q);
    const like = `%${qNorm}%`;
    const matchedCities = ARABIC_CITY_SEARCH_MAP.filter((entry) =>
      entry.terms.some((term) => normalizeSearchText(term).includes(qNorm) || qNorm.includes(normalizeSearchText(term)))
    ).map((entry) => entry.city);

    let searchClause = `(
      norm_ar(d.food_name) LIKE ? OR
      norm_ar(d.food_name_ar) LIKE ? OR
      norm_ar(d.description) LIKE ? OR
      norm_ar(d.description_ar) LIKE ? OR
      norm_ar(d.ingredients) LIKE ? OR
      norm_ar(d.city) LIKE ? OR
      norm_ar(d.district) LIKE ? OR
      norm_ar(d.pickup_address) LIKE ? OR
      norm_ar(u.organization_name) LIKE ? OR
      norm_ar(u.organization_name_ar) LIKE ? OR
      norm_ar(COALESCE(cp.name_en, '')) LIKE ? OR
      norm_ar(COALESCE(cp.name_ar, '')) LIKE ? OR
      norm_ar(COALESCE(pb.branch_name, '')) LIKE ? OR
      norm_ar(COALESCE(pb.branch_name_ar, '')) LIKE ?`;
    params.push(like, like, like, like, like, like, like, like, like, like, like, like, like, like);

    if (matchedCities.length > 0) {
      searchClause += ` OR d.city IN (${matchedCities.map(() => '?').join(',')})`;
      params.push(...matchedCities);
    }
    searchClause += ')';
    sql += ` AND ${searchClause}`;
  }

  sql += " ORDER BY CASE d.urgency WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 ELSE 3 END, d.created_at DESC, d.id DESC";
  const rows = db.prepare(sql).all(...params);
  res.json({ donations: rows });
});

app.get('/api/donations/:id', (req, res) => {
  const donation = db.prepare(`
    SELECT d.*, u.organization_name as donor_name, u.organization_name_ar as donor_name_ar,
           u.trust_score as donor_score, u.trust_tier as donor_tier,
           (u.verification_status = 'verified') as donor_verified,
           cp.name_en as partner_name, cp.name_ar as partner_name_ar, cp.partnership_status as partner_status,
           pb.branch_name, pb.branch_name_ar
    FROM donations d
    JOIN users u ON d.donor_id = u.id
    LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
    LEFT JOIN partner_branches pb ON d.branch_id = pb.id
    WHERE d.id = ?
  `).get(req.params.id) as any;

  if (!donation) return res.status(404).json({ error: 'Donation not found' });
  const smart = computeSmartMatches(donation.id);
  res.json({ donation, ...smart });
});

app.post('/api/donations', requireAuth, requireRole('donor', 'admin'), (req: AuthedRequest, res) => {
  if (req.user!.role === 'donor' && req.user!.verification_status !== 'verified') {
    return res.status(403).json({
      error: 'Your organization must be verified by an administrator before publishing surplus food.',
    });
  }

  const {
    food_name,
    food_name_ar,
    category,
    description,
    description_ar,
    quantity_meals,
    estimated_weight_kg,
    photo_url,
    prepared_at,
    pickup_deadline,
    packaging_details,
    storage_requirement,
    ingredients,
    allergens,
    city,
    district,
    pickup_address,
    urgency,
    safety_confirmed,
    notes,
    partner_id,
    branch_id,
    unit_price_sar,
    sponsored_beneficiary_id,
  } = req.body;

  if (!food_name || !category || !quantity_meals || !pickup_deadline || !packaging_details || !storage_requirement) {
    return res.status(400).json({ error: 'Please complete all required surplus food listing fields.' });
  }
  if (!safety_confirmed) {
    return res.status(400).json({ error: 'Food safety handling declaration must be confirmed.' });
  }

  const parsedUnitPrice = Number(unit_price_sar) > 0 ? Math.round(Number(unit_price_sar) * 100) / 100 : 0;
  let validatedCharityId: number | null = null;
  if (sponsored_beneficiary_id) {
    const charity = db.prepare(`
      SELECT id FROM users WHERE id = ? AND role = 'beneficiary' AND verification_status = 'verified'
    `).get(Number(sponsored_beneficiary_id)) as { id: number } | undefined;
    if (!charity) {
      return res.status(400).json({ error: 'Selected beneficiary organization must be verified.' });
    }
    validatedCharityId = charity.id;
  }

  const qty = Math.max(1, Number(quantity_meals));
  const weight = Number(estimated_weight_kg) || Math.round(qty * 0.42 * 10) / 10;
  const targetCity = city || req.user!.city;
  const coords = CITY_COORDS[targetCity] || CITY_COORDS.Riyadh;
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
      city, district, pickup_address, lat, lng, urgency, safety_confirmed, notes, partner_id, branch_id,
      unit_price_sar, sponsored_beneficiary_id, status, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, 'active', 0)
  `).run(
    req.user!.id,
    food_name.trim(),
    (food_name_ar || food_name).trim(),
    category,
    (description || '').trim() || 'Fresh surplus food prepared under hygienic kitchen standards.',
    (description_ar || description || 'فائض طعام طازج معبأ وفق معايير السلامة الغذائية.').trim(),
    qty,
    qty,
    weight,
    photo_url || defaultPhotoMap[category] || defaultPhotoMap.cooked_meals,
    prepared_at || new Date().toISOString(),
    pickup_deadline,
    packaging_details,
    storage_requirement,
    ingredients || 'Prepared kitchen ingredients',
    allergens || 'None declared',
    targetCity,
    district || req.user!.district,
    pickup_address || `${district || req.user!.district}, ${targetCity}`,
    coords.lat + (Math.random() - 0.5) * 0.025,
    coords.lng + (Math.random() - 0.5) * 0.025,
    urgency || 'normal',
    notes || '',
    partner_id ? Number(partner_id) : null,
    branch_id ? Number(branch_id) : null,
    parsedUnitPrice,
    validatedCharityId
  );

  const donationId = info.lastInsertRowid as number;
  const smart = computeSmartMatches(donationId);

  // Notify top matched beneficiaries immediately
  for (const m of smart.matches.slice(0, 3)) {
    addNotification(
      m.beneficiary_id,
      `Smart Match (${m.match_score}%): ${food_name}`,
      `مطابقة ذكية (${m.match_score}%): ${food_name_ar || food_name}`,
      `${req.user!.organization_name} listed ${qty} meals in ${targetCity}. Recommended allocation: ${m.recommended_meals} meals.`,
      `أعلن ${req.user!.organization_name_ar} عن ${qty} وجبة في ${targetCity}. الكمية المقترحة لكم: ${m.recommended_meals} وجبة.`,
      urgency === 'urgent' ? 'urgent' : 'match',
      `donation:${donationId}`
    );
  }

  const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(donationId);
  res.status(201).json({ donation, ...smart });
});

// ---------- TARGETED COMMERCIAL PARTNERS & BRANCHES ----------

app.get('/api/partners', (_req, res) => {
  const partners = db.prepare(`
    SELECT cp.*,
      (SELECT COUNT(*) FROM partner_branches pb WHERE pb.partner_id = cp.id) as branch_count,
      (SELECT COUNT(*) FROM donations d WHERE d.partner_id = cp.id AND d.status IN ('active','partially_allocated')) as active_surplus_count
    FROM commercial_partners cp
    ORDER BY cp.id ASC
  `).all();

  const branches = db.prepare(`
    SELECT pb.*,
      (SELECT COUNT(*) FROM donations d WHERE d.branch_id = pb.id AND d.status IN ('active','partially_allocated')) as active_surplus_count
    FROM partner_branches pb
    ORDER BY pb.id ASC
  `).all();

  res.json({ partners, branches });
});

app.post('/api/partners/:id/branches', requireAuth, requireRole('donor', 'admin'), (req: AuthedRequest, res) => {
  const partner = db.prepare('SELECT * FROM commercial_partners WHERE id = ?').get(req.params.id) as any;
  if (!partner) return res.status(404).json({ error: 'Targeted commercial partner not found' });

  const { branch_name, branch_name_ar, city, district, pickup_address, manager_name, phone } = req.body;
  if (!branch_name || !city || !district || !pickup_address) {
    return res.status(400).json({ error: 'Branch name, city, district, and pickup address are required.' });
  }

  const coords = CITY_COORDS[city] || CITY_COORDS.Riyadh;
  const info = db.prepare(`
    INSERT INTO partner_branches (
      partner_id, branch_name, branch_name_ar, city, district, pickup_address, manager_name, phone, lat, lng
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    partner.id,
    branch_name.trim(),
    (branch_name_ar || branch_name).trim(),
    city,
    district.trim(),
    pickup_address.trim(),
    (manager_name || '').trim(),
    (phone || '').trim(),
    coords.lat + (Math.random() - 0.5) * 0.02,
    coords.lng + (Math.random() - 0.5) * 0.02
  );

  const branch = db.prepare('SELECT * FROM partner_branches WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ branch });
});

app.post('/api/partners/branches/:branchId/surplus', requireAuth, requireRole('donor', 'admin'), (req: AuthedRequest, res) => {
  if (req.user!.role === 'donor' && req.user!.verification_status !== 'verified') {
    return res.status(403).json({
      error: 'Your donor account must be verified before logging branch surplus.',
    });
  }

  const branch = db.prepare(`
    SELECT pb.*, cp.name_en as partner_name, cp.name_ar as partner_name_ar
    FROM partner_branches pb
    JOIN commercial_partners cp ON pb.partner_id = cp.id
    WHERE pb.id = ?
  `).get(req.params.branchId) as any;

  if (!branch) return res.status(404).json({ error: 'Branch not found' });

  const {
    food_name,
    food_name_ar,
    category,
    quantity_meals,
    estimated_weight_kg,
    pickup_deadline,
    storage_requirement,
    packaging_details,
    allergens,
    urgency,
    safety_confirmed,
    notes,
    unit_price_sar,
    sponsored_beneficiary_id,
  } = req.body;

  if (!food_name || !category || !quantity_meals || !pickup_deadline || !storage_requirement) {
    return res.status(400).json({ error: 'Food name, category, quantity, validity/pickup time, and storage are required.' });
  }
  if (!safety_confirmed) {
    return res.status(400).json({ error: 'Confirm that the branch surplus is clean and unused.' });
  }

  const parsedUnitPrice = Number(unit_price_sar) > 0 ? Math.round(Number(unit_price_sar) * 100) / 100 : 0;
  let validatedCharityId: number | null = null;
  if (sponsored_beneficiary_id) {
    const charity = db.prepare(`
      SELECT id FROM users WHERE id = ? AND role = 'beneficiary' AND verification_status = 'verified'
    `).get(Number(sponsored_beneficiary_id)) as { id: number } | undefined;
    if (!charity) {
      return res.status(400).json({ error: 'Selected beneficiary organization must be verified.' });
    }
    validatedCharityId = charity.id;
  }

  const qty = Math.max(1, Number(quantity_meals));
  const weight = Number(estimated_weight_kg) || Math.round(qty * 0.42 * 10) / 10;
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
      city, district, pickup_address, lat, lng, urgency, safety_confirmed, notes, partner_id, branch_id,
      unit_price_sar, sponsored_beneficiary_id, status, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, 'active', 0)
  `).run(
    req.user!.id,
    food_name.trim(),
    (food_name_ar || food_name).trim(),
    category,
    `Clean unused surplus logged from targeted commercial partner branch: ${branch.partner_name} (${branch.branch_name}).`,
    `فائض غذائي نظيف وغير مستخدم مسجل من فرع الشريك التجاري المستهدف: ${branch.partner_name_ar} (${branch.branch_name_ar}).`,
    qty,
    qty,
    weight,
    defaultPhotoMap[category] || defaultPhotoMap.packaged,
    new Date().toISOString(),
    pickup_deadline,
    packaging_details || 'Original sealed retail / food-grade branch cartons',
    storage_requirement,
    'Clean unused branch surplus inventory',
    allergens || 'Check item label',
    branch.city,
    branch.district,
    branch.pickup_address,
    branch.lat,
    branch.lng,
    urgency || 'high',
    notes || '',
    branch.partner_id,
    branch.id,
    parsedUnitPrice,
    validatedCharityId
  );

  const donationId = info.lastInsertRowid as number;
  const smart = computeSmartMatches(donationId);

  for (const m of smart.matches.slice(0, 3)) {
    addNotification(
      m.beneficiary_id,
      `Branch Surplus Match (${m.match_score}%): ${branch.partner_name}`,
      `مطابقة فائض فرع (${m.match_score}%): ${branch.partner_name_ar}`,
      `${branch.branch_name} listed ${qty} meals/packs in ${branch.city}.`,
      `أعلن ${branch.branch_name_ar} عن ${qty} حصة/وجبة في ${branch.city}.`,
      urgency === 'urgent' ? 'urgent' : 'match',
      `donation:${donationId}`
    );
  }

  const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(donationId);
  res.status(201).json({ donation, ...smart });
});

// ---------- DONATE WITH US – SADAQAH JARIYAH (تبرّع معنا – صدقة جارية) ----------

function getLicensedGatewayStatus() {
  const gatewayConfigured = Boolean(
    process.env.LICENSED_PAYMENT_GATEWAY_KEY &&
      process.env.LICENSED_CHARITY_COLLECTION_AUTH_ID
  );
  return {
    configured: gatewayConfigured,
    mode: gatewayConfigured ? 'licensed_live' : 'disclosure_only',
    provider_label_en: gatewayConfigured
      ? 'SAMA-Licensed Payment & Charity Settlement Channel'
      : 'Not Connected (Disclosure Preview Only)',
    provider_label_ar: gatewayConfigured
      ? 'قناة دفع مرخصة ومرتبطة بجهة خيرية معتمدة'
      : 'غير مفعّل بعد (واجهة توضيحية غير قابلة للتحصيل)',
    required_integrations: [
      'Saudi charitable collection authorization (NCSC / authorized charitable intermediary)',
      'SAMA-licensed payment gateway credentials (LICENSED_PAYMENT_GATEWAY_KEY) with direct split/settlement',
      'Verified beneficiary charity IBAN & donor supplier settlement routing (LICENSED_CHARITY_COLLECTION_AUTH_ID)',
    ],
  };
}

app.get('/api/sponsorship/verified-charities', (_req, res) => {
  const charities = db.prepare(`
    SELECT id, organization_name, organization_name_ar, city, district, license_number,
           trust_score, trust_tier, capacity_meals, storage_types
    FROM users
    WHERE role = 'beneficiary' AND verification_status = 'verified'
    ORDER BY trust_score DESC, id ASC
  `).all();
  res.json({ charities });
});

function inferProviderCategory(nameEn: string, categories: string[]): 'restaurant' | 'hotel' | 'bakery' {
  const lower = nameEn.toLowerCase();
  if (lower.includes('hotel') || lower.includes('palms') || lower.includes('resort')) return 'hotel';
  if (lower.includes('bakery') || lower.includes('cafe') || lower.includes('coffee') || categories.every((c) => c === 'bakery')) {
    return 'bakery';
  }
  return 'restaurant';
}

app.get('/api/sponsorship/providers', (_req, res) => {
  const nowMs = Date.now();
  const rows = db.prepare(`
    SELECT d.*,
           u.organization_name as donor_name,
           u.organization_name_ar as donor_name_ar,
           u.city as donor_city,
           cp.name_en as partner_name,
           cp.name_ar as partner_name_ar,
           pb.branch_name,
           pb.branch_name_ar
    FROM donations d
    JOIN users u ON d.donor_id = u.id
    LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
    LEFT JOIN partner_branches pb ON d.branch_id = pb.id
    WHERE d.safety_confirmed = 1
      AND u.verification_status = 'verified'
      AND d.status IN ('active', 'partially_allocated')
      AND d.available_meals > 0
    ORDER BY d.is_sample ASC, d.created_at DESC
  `).all() as any[];

  const allBranches = db.prepare(`
    SELECT id, partner_id, branch_name, branch_name_ar, city, district
    FROM partner_branches
    ORDER BY id ASC
  `).all() as any[];

  const providerMap = new Map<string, any>();

  for (const row of rows) {
    if (row.is_sample === 0) {
      const deadlineMs = new Date(row.pickup_deadline).getTime();
      if (Number.isFinite(deadlineMs) && deadlineMs <= nowMs) {
        continue;
      }
    }

    const isPartner = Boolean(row.partner_id && row.partner_name);
    const key = isPartner ? `partner:${row.partner_id}` : `donor:${row.donor_id}`;

    if (!providerMap.has(key)) {
      providerMap.set(key, {
        provider_key: key,
        provider_type: isPartner ? 'commercial_partner' : 'direct_donor',
        provider_category: isPartner ? 'retail' : inferProviderCategory(row.donor_name || '', [row.category]),
        partner_id: isPartner ? row.partner_id : null,
        donor_id: isPartner ? null : row.donor_id,
        name_en: isPartner ? row.partner_name : row.donor_name,
        name_ar: isPartner ? row.partner_name_ar : row.donor_name_ar,
        city: row.city,
        citiesSet: new Set<string>([row.city]),
        categories: [row.category],
        branches: isPartner
          ? allBranches
              .filter((b) => b.partner_id === row.partner_id)
              .map((b) => ({
                id: b.id,
                branch_name: b.branch_name,
                branch_name_ar: b.branch_name_ar,
                city: b.city,
                district: b.district,
              }))
          : [],
        item_count: 0,
        total_available_meals: 0,
        has_live_items: false,
        has_sample_items: false,
        items: [],
      });
    }

    const group = providerMap.get(key);
    group.citiesSet.add(row.city);
    group.categories.push(row.category);
    group.item_count += 1;
    group.total_available_meals += row.available_meals;
    if (row.is_sample === 0) group.has_live_items = true;
    else group.has_sample_items = true;

    group.items.push({
      id: row.id,
      donor_id: row.donor_id,
      partner_id: row.partner_id ?? null,
      branch_id: row.branch_id ?? null,
      branch_name: row.branch_name ?? null,
      branch_name_ar: row.branch_name_ar ?? null,
      food_name: row.food_name,
      food_name_ar: row.food_name_ar,
      description: row.description,
      description_ar: row.description_ar,
      category: row.category,
      photo_url: row.photo_url,
      quantity_meals: row.quantity_meals,
      available_meals: row.available_meals,
      unit_price_sar: row.unit_price_sar || 0,
      storage_requirement: row.storage_requirement,
      prepared_at: row.prepared_at,
      pickup_deadline: row.pickup_deadline,
      pickup_address: row.pickup_address,
      packaging_details: row.packaging_details,
      city: row.city,
      district: row.district,
      is_sample: row.is_sample === 1,
    });
  }

  const providers = Array.from(providerMap.values()).map((g) => {
    const { citiesSet, categories, ...rest } = g;
    return {
      ...rest,
      provider_category:
        rest.provider_type === 'commercial_partner'
          ? 'retail'
          : inferProviderCategory(rest.name_en, categories),
      cities: Array.from(citiesSet),
    };
  });

  res.json({
    providers,
    gateway_status: getLicensedGatewayStatus(),
  });
});

const SPONSORSHIP_STAGES = [
  {
    key: 'awaiting_pickup' as const,
    label_ar: 'بانتظار الاستلام',
    label_en: 'Awaiting Pickup',
    description_ar: 'تم تسجيل التبرع وإشعار الجمعية الخيرية لتنسيق الاستلام.',
    description_en: 'Contribution recorded and partner charity notified for pickup.',
  },
  {
    key: 'picked_up' as const,
    label_ar: 'تم استلام الطعام',
    label_en: 'Food Picked Up',
    description_ar: 'استلمت الجمعية الخيرية الطعام من الجهة المانحة بنجاح.',
    description_en: 'Receiving charity collected the food safely from the provider.',
  },
  {
    key: 'distributing' as const,
    label_ar: 'جارٍ التوزيع',
    label_en: 'Distributing',
    description_ar: 'تعمل الجمعية حاليًا على تجهيز وتوزيع الوجبات على الأسر المستفيدة.',
    description_en: 'Charity team is actively distributing meals to families in need.',
  },
  {
    key: 'distributed' as const,
    label_ar: 'تم التوزيع',
    label_en: 'Distributed',
    description_ar: 'وصلت المساهمة وتوزعت بالكامل على المستفيدين بحمد الله.',
    description_en: 'Contribution has been fully delivered and distributed to families.',
  },
];

function buildSponsorshipContributionPayload(code: string) {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return null;

  const row = db.prepare(`
    SELECT sc.*,
           d.food_name, d.food_name_ar, d.photo_url, d.category, d.storage_requirement,
           d.pickup_address, d.pickup_deadline, d.city, d.district,
           COALESCE(cp.name_en, dn.organization_name) as provider_name,
           COALESCE(cp.name_ar, dn.organization_name_ar) as provider_name_ar,
           pb.branch_name, pb.branch_name_ar,
           bn.organization_name as beneficiary_name,
           bn.organization_name_ar as beneficiary_name_ar,
           bn.city as beneficiary_city,
           bn.district as beneficiary_district,
           bn.license_number as beneficiary_license
    FROM sponsorship_contributions sc
    JOIN donations d ON sc.donation_id = d.id
    JOIN users dn ON d.donor_id = dn.id
    JOIN users bn ON sc.beneficiary_id = bn.id
    LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
    LEFT JOIN partner_branches pb ON d.branch_id = pb.id
    WHERE UPPER(sc.tracking_code) = ?
  `).get(cleanCode) as any;

  if (!row) return null;

  const stageOrder = SPONSORSHIP_STAGES.map((s) => s.key);
  const stageIdx = Math.max(0, stageOrder.indexOf(row.stage));
  const stageMeta = SPONSORSHIP_STAGES[stageIdx] || SPONSORSHIP_STAGES[0];

  const timeByStage: Record<string, string> = {
    awaiting_pickup: row.awaiting_pickup_at || row.created_at,
    picked_up: row.picked_up_at || '',
    distributing: row.distributing_at || '',
    distributed: row.distributed_at || '',
  };

  return {
    id: row.id,
    tracking_code: row.tracking_code,
    donation_id: row.donation_id,
    beneficiary_id: row.beneficiary_id,
    contributor_user_id: row.contributor_user_id ?? null,
    contributor_name: row.contributor_name,
    quantity: row.quantity,
    unit_price_sar: row.unit_price_sar,
    total_amount_sar: row.total_amount_sar,
    stage: row.stage,
    stage_index: stageIdx,
    stage_label_ar: stageMeta.label_ar,
    stage_label_en: stageMeta.label_en,
    notes: row.notes || '',
    is_sample: row.is_sample === 1,
    food_name: row.food_name,
    food_name_ar: row.food_name_ar,
    photo_url: row.photo_url,
    category: row.category,
    storage_requirement: row.storage_requirement,
    pickup_address: row.pickup_address,
    pickup_deadline: row.pickup_deadline,
    city: row.city,
    district: row.district,
    provider_name: row.provider_name,
    provider_name_ar: row.provider_name_ar,
    branch_name: row.branch_name ?? null,
    branch_name_ar: row.branch_name_ar ?? null,
    beneficiary_name: row.beneficiary_name,
    beneficiary_name_ar: row.beneficiary_name_ar,
    beneficiary_city: row.beneficiary_city,
    beneficiary_district: row.beneficiary_district,
    beneficiary_license: row.beneficiary_license || '',
    awaiting_pickup_at: row.awaiting_pickup_at || row.created_at,
    picked_up_at: row.picked_up_at || '',
    distributing_at: row.distributing_at || '',
    distributed_at: row.distributed_at || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
    timeline: SPONSORSHIP_STAGES.map((st, idx) => ({
      key: st.key,
      label_ar: st.label_ar,
      label_en: st.label_en,
      description_ar: st.description_ar,
      description_en: st.description_en,
      time: stageIdx >= idx ? timeByStage[st.key] || undefined : undefined,
      done: stageIdx >= idx,
    })),
  };
}

app.post('/api/sponsorship/contribute', (req, res) => {
  const { beneficiary_id, donation_id, quantity, contributor_name, notes } = req.body || {};
  const charityId = Math.floor(Number(beneficiary_id));
  const donationId = Math.floor(Number(donation_id));
  const qty = Math.floor(Number(quantity));

  if (!Number.isFinite(charityId) || charityId <= 0) {
    return res.status(400).json({ error: 'يرجى اختيار الجمعية الخيرية المستفيدة أولاً.' });
  }
  if (!Number.isFinite(donationId) || donationId <= 0 || !Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'يرجى تحديد الوجبة والكمية المطلوبة بشكل صحيح.' });
  }

  const charity = db.prepare(`
    SELECT id, organization_name, organization_name_ar, city, district, license_number
    FROM users
    WHERE id = ? AND role = 'beneficiary' AND verification_status = 'verified'
  `).get(charityId) as any;

  if (!charity) {
    return res.status(404).json({ error: 'الجمعية الخيرية المختارة غير متاحة أو غير موثقة.' });
  }

  const donation = db.prepare(`
    SELECT d.*,
           u.verification_status as donor_verified,
           COALESCE(cp.name_en, u.organization_name) as provider_name,
           COALESCE(cp.name_ar, u.organization_name_ar) as provider_name_ar
    FROM donations d
    JOIN users u ON d.donor_id = u.id
    LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
    WHERE d.id = ? AND d.safety_confirmed = 1
  `).get(donationId) as any;

  if (!donation || donation.donor_verified !== 'verified' || !['active', 'partially_allocated'].includes(donation.status)) {
    return res.status(404).json({ error: 'عرض الطعام المختار غير متاح حاليًا.' });
  }

  if (donation.is_sample === 0) {
    const deadlineMs = new Date(donation.pickup_deadline).getTime();
    if (Number.isFinite(deadlineMs) && deadlineMs <= Date.now()) {
      return res.status(409).json({ error: 'انتهت مهلة استلام هذا العرض الغذائي.' });
    }
  }

  if (qty > donation.available_meals) {
    return res.status(409).json({
      error: `الكمية المطلوبة (${qty}) تتجاوز المتاح حاليًا (${donation.available_meals}).`,
    });
  }

  const authUser = getAuthUser(req);
  const cleanName =
    typeof contributor_name === 'string' && contributor_name.trim()
      ? contributor_name.trim().slice(0, 80)
      : authUser
      ? authUser.name_ar || authUser.name
      : 'فاعل خير';
  const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, 300) : '';
  const unitPrice = Number(donation.unit_price_sar) > 0 ? Math.round(Number(donation.unit_price_sar) * 100) / 100 : 0;
  const totalAmountSar = Math.round(qty * unitPrice * 100) / 100;

  let trackingCode = '';
  for (let i = 0; i < 8; i++) {
    const candidate = `NAMAA-2026-${crypto.randomInt(1000, 9999)}`;
    const exists = db.prepare('SELECT 1 FROM sponsorship_contributions WHERE tracking_code = ?').get(candidate);
    if (!exists) {
      trackingCode = candidate;
      break;
    }
  }
  if (!trackingCode) {
    trackingCode = `NAMAA-2026-${Date.now().toString().slice(-6)}`;
  }

  const commitContribution = db.transaction(() => {
    const upd = db.prepare(`
      UPDATE donations
      SET available_meals = available_meals - ?,
          status = CASE WHEN available_meals - ? <= 0 THEN 'allocated' ELSE 'partially_allocated' END
      WHERE id = ? AND available_meals >= ?
    `).run(qty, qty, donation.id, qty);

    if (upd.changes !== 1) {
      throw new Error('INSUFFICIENT_STOCK');
    }

    db.prepare(`
      INSERT INTO sponsorship_contributions (
        tracking_code, donation_id, beneficiary_id, contributor_user_id, contributor_name,
        quantity, unit_price_sar, total_amount_sar, stage, notes, is_sample
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_pickup', ?, ?)
    `).run(
      trackingCode,
      donation.id,
      charity.id,
      authUser?.id ?? null,
      cleanName,
      qty,
      unitPrice,
      totalAmountSar,
      cleanNotes,
      donation.is_sample === 1 ? 1 : 0
    );

    addNotification(
      charity.id,
      `New Directed Contribution (${trackingCode})`,
      `تبرع جديد موجّه لجمعيتكم (${trackingCode})`,
      `${cleanName} directed ${qty} meals/packs of ${donation.food_name} from ${donation.provider_name} to your organization. Awaiting pickup.`,
      `ساهم ${cleanName} بتوجيه ${qty} وجبة/حصة من «${donation.food_name_ar}» عبر «${donation.provider_name_ar}» إلى جمعيتكم وهي الآن بانتظار الاستلام.`,
      'order',
      `donate/${trackingCode}`
    );
  });

  try {
    commitContribution();
  } catch (err: any) {
    if (err?.message === 'INSUFFICIENT_STOCK') {
      return res.status(409).json({ error: 'عذرًا، تم حجز هذه الكمية للتو. يرجى اختيار كمية متاحة أخرى.' });
    }
    throw err;
  }

  const contribution = buildSponsorshipContributionPayload(trackingCode);
  res.status(201).json({
    tracking_code: trackingCode,
    contribution,
  });
});

app.get('/api/sponsorship/contributions', (req, res) => {
  const authUser = getAuthUser(req);
  let rows: { tracking_code: string }[] = [];

  if (authUser?.role === 'admin') {
    rows = db
      .prepare('SELECT tracking_code FROM sponsorship_contributions ORDER BY id DESC LIMIT 20')
      .all() as { tracking_code: string }[];
  } else if (authUser?.role === 'beneficiary') {
    rows = db
      .prepare('SELECT tracking_code FROM sponsorship_contributions WHERE beneficiary_id = ? ORDER BY id DESC LIMIT 20')
      .all(authUser.id) as { tracking_code: string }[];
  } else if (authUser) {
    rows = db
      .prepare('SELECT tracking_code FROM sponsorship_contributions WHERE contributor_user_id = ? ORDER BY id DESC LIMIT 20')
      .all(authUser.id) as { tracking_code: string }[];
  } else {
    rows = db
      .prepare('SELECT tracking_code FROM sponsorship_contributions ORDER BY id DESC LIMIT 5')
      .all() as { tracking_code: string }[];
  }

  const contributions = rows
    .map((r) => buildSponsorshipContributionPayload(r.tracking_code))
    .filter(Boolean);

  res.json({ contributions });
});

app.get('/api/sponsorship/contributions/:code', (req, res) => {
  const code = typeof req.params.code === 'string' ? req.params.code.trim() : '';
  const contribution = buildSponsorshipContributionPayload(code);
  if (!contribution) {
    return res.status(404).json({ error: 'لم يتم العثور على تفاصيل التبرع المطلوب.' });
  }
  res.json({ contribution });
});

app.post('/api/sponsorship/contributions/:code/advance', (req, res) => {
  const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
  if (!code) return res.status(400).json({ error: 'Tracking code is required.' });

  const row = db
    .prepare('SELECT id, beneficiary_id, contributor_user_id, stage, is_sample, tracking_code FROM sponsorship_contributions WHERE UPPER(tracking_code) = ?')
    .get(code) as any;

  if (!row) {
    return res.status(404).json({ error: 'سجل التبرع غير موجود.' });
  }

  const authUser = getAuthUser(req);
  const isAuthorizedCharityOrAdmin =
    Boolean(authUser) && (authUser.role === 'admin' || authUser.id === row.beneficiary_id);

  if (row.is_sample === 0 && !isAuthorizedCharityOrAdmin) {
    return res.status(403).json({
      error: 'تحديث مراحل استلام وتوزيع التبرعات الحية متاح فقط للجمعية المستفيدة المختارة أو الإدارة.',
    });
  }

  const nextMap: Record<string, 'picked_up' | 'distributing' | 'distributed'> = {
    awaiting_pickup: 'picked_up',
    picked_up: 'distributing',
    distributing: 'distributed',
    distributed: 'distributed',
  };
  const nextStage = nextMap[row.stage] || 'distributed';

  if (nextStage !== row.stage) {
    const tsCol =
      nextStage === 'picked_up'
        ? 'picked_up_at'
        : nextStage === 'distributing'
        ? 'distributing_at'
        : 'distributed_at';

    db.prepare(`
      UPDATE sponsorship_contributions
      SET stage = ?, ${tsCol} = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).run(nextStage, row.id);

    if (row.contributor_user_id) {
      const stageMeta = SPONSORSHIP_STAGES.find((s) => s.key === nextStage);
      if (stageMeta) {
        addNotification(
          row.contributor_user_id,
          `Donation Update (${row.tracking_code}): ${stageMeta.label_en}`,
          `تحديث حالة تبرعك (${row.tracking_code}): ${stageMeta.label_ar}`,
          stageMeta.description_en,
          stageMeta.description_ar,
          'order',
          `donate/${row.tracking_code}`
        );
      }
    }
  }

  const contribution = buildSponsorshipContributionPayload(code);
  res.json({ contribution });
});

app.get('/api/sponsorship/opportunities', (req, res) => {
  const { city, status, q } = req.query;

  // Return verified live partner surplus first (is_sample = 0), followed by clearly labeled
  // interactive sample priced listings (is_sample = 1) so visitors can explore and test flows.
  let sql = `
    SELECT d.*,
           u.organization_name as donor_name,
           u.organization_name_ar as donor_name_ar,
           cp.name_en as partner_name,
           cp.name_ar as partner_name_ar,
           pb.branch_name,
           pb.branch_name_ar,
           COALESCE(
             (SELECT o.beneficiary_id FROM orders o
              WHERE o.donation_id = d.id AND o.status NOT IN ('cancelled', 'expired')
              ORDER BY o.id DESC LIMIT 1),
             d.sponsored_beneficiary_id
           ) as resolved_beneficiary_id,
           (SELECT COUNT(*) FROM orders o
            WHERE o.donation_id = d.id AND o.status = 'completed') as completed_orders_count,
           (SELECT COUNT(*) FROM orders o
            WHERE o.donation_id = d.id AND o.status NOT IN ('completed', 'cancelled', 'expired')) as open_orders_count,
           (SELECT COUNT(*) FROM orders o
            WHERE o.donation_id = d.id AND o.status NOT IN ('cancelled', 'expired')) as total_confirmed_orders
    FROM donations d
    JOIN users u ON d.donor_id = u.id
    LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
    LEFT JOIN partner_branches pb ON d.branch_id = pb.id
    WHERE d.safety_confirmed = 1
      AND u.verification_status = 'verified'
      AND d.status IN ('active', 'partially_allocated', 'allocated')
      AND d.unit_price_sar > 0
  `;
  const params: any[] = [];

  if (city && city !== 'all') {
    sql += ' AND d.city = ?';
    params.push(city);
  }
  const normalizedQ = normalizeSearchText(typeof q === 'string' ? q : '');
  if (normalizedQ) {
    sql +=
      " AND (norm_ar(d.food_name) LIKE ? OR norm_ar(d.food_name_ar) LIKE ? OR norm_ar(d.description_ar) LIKE ? OR norm_ar(u.organization_name) LIKE ? OR norm_ar(u.organization_name_ar) LIKE ? OR norm_ar(COALESCE(cp.name_en, '')) LIKE ? OR norm_ar(COALESCE(cp.name_ar, '')) LIKE ? OR norm_ar(COALESCE(pb.branch_name, '')) LIKE ? OR norm_ar(COALESCE(pb.branch_name_ar, '')) LIKE ?)";
    const like = `%${normalizedQ}%`;
    params.push(like, like, like, like, like, like, like, like, like);
  }
  sql += ' ORDER BY d.is_sample ASC, d.created_at DESC';

  const rawRows = db.prepare(sql).all(...params) as any[];
  const nowMs = Date.now();

  const verifiedCharities = db
    .prepare(
      `SELECT id, organization_name, organization_name_ar, license_number, city
       FROM users WHERE role = 'beneficiary' AND verification_status = 'verified' ORDER BY trust_score DESC, id ASC`
    )
    .all() as { id: number; organization_name: string; organization_name_ar: string; license_number: string; city: string }[];

  const opportunities = rawRows
    .map((row) => {
      let charity = row.resolved_beneficiary_id
        ? verifiedCharities.find((c) => c.id === row.resolved_beneficiary_id)
        : undefined;

      // For clearly labeled sample listings without an explicit beneficiary, pair with a verified charity in the same city (or top verified charity)
      if (!charity && row.is_sample === 1 && verifiedCharities.length > 0) {
        charity = verifiedCharities.find((c) => c.city === row.city) || verifiedCharities[0];
      }
      if (!charity) return null;

      if (row.is_sample === 0) {
        const deadlineMs = new Date(row.pickup_deadline).getTime();
        if (row.available_meals > 0 && Number.isFinite(deadlineMs) && deadlineMs <= nowMs) {
          return null;
        }
      }

      let opportunityStatus: 'available' | 'reserved' | 'completed' = 'available';
      if (row.available_meals <= 0) {
        opportunityStatus =
          row.completed_orders_count > 0 && row.open_orders_count === 0 ? 'completed' : 'reserved';
      }

      if (status && status !== 'all' && opportunityStatus !== status) {
        return null;
      }

      return {
        id: row.id,
        donor_id: row.donor_id,
        donor_name: row.donor_name,
        donor_name_ar: row.donor_name_ar,
        partner_id: row.partner_id ?? null,
        branch_id: row.branch_id ?? null,
        partner_name: row.partner_name ?? null,
        partner_name_ar: row.partner_name_ar ?? null,
        branch_name: row.branch_name ?? null,
        branch_name_ar: row.branch_name_ar ?? null,
        food_name: row.food_name,
        food_name_ar: row.food_name_ar,
        description: row.description,
        description_ar: row.description_ar,
        category: row.category,
        photo_url: row.photo_url,
        quantity_meals: row.quantity_meals,
        available_meals: row.available_meals,
        unit_price_sar: row.unit_price_sar,
        storage_requirement: row.storage_requirement,
        prepared_at: row.prepared_at,
        pickup_deadline: row.pickup_deadline,
        city: row.city,
        district: row.district,
        beneficiary_id: charity.id,
        beneficiary_name: charity.organization_name,
        beneficiary_name_ar: charity.organization_name_ar,
        beneficiary_license: charity.license_number,
        beneficiary_confirmed: row.total_confirmed_orders > 0,
        opportunity_status: opportunityStatus,
        is_sample: row.is_sample === 1,
      };
    })
    .filter(Boolean);

  res.json({
    opportunities,
    gateway_status: getLicensedGatewayStatus(),
  });
});

app.post('/api/sponsorship/checkout', (req, res) => {
  const { donation_id, quantity } = req.body || {};
  const qty = Math.floor(Number(quantity));
  if (!donation_id || !Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'Valid opportunity ID and positive quantity are required.' });
  }

  const donation = db.prepare(`
    SELECT d.*, u.verification_status as donor_verified
    FROM donations d
    JOIN users u ON d.donor_id = u.id
    WHERE d.id = ? AND d.is_sample = 0 AND d.safety_confirmed = 1
  `).get(Number(donation_id)) as any;

  if (!donation || donation.donor_verified !== 'verified' || donation.unit_price_sar <= 0) {
    return res.status(404).json({ error: 'Confirmed live surplus opportunity not found.' });
  }
  if (qty > donation.available_meals) {
    return res.status(409).json({
      error: `Requested quantity (${qty}) exceeds available surplus (${donation.available_meals}).`,
    });
  }

  const gatewayStatus = getLicensedGatewayStatus();
  const totalAmountSar = Math.round(qty * donation.unit_price_sar * 100) / 100;

  if (!gatewayStatus.configured) {
    return res.status(503).json({
      code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
      payment_collected: false,
      gateway_status: gatewayStatus,
      validated_summary: {
        donation_id: donation.id,
        quantity: qty,
        unit_price_sar: donation.unit_price_sar,
        total_amount_sar: totalAmountSar,
      },
      error:
        'Licensed Saudi payment gateway and charitable settlement integration are not active yet. No funds were collected.',
    });
  }

  return res.status(501).json({
    code: 'GATEWAY_ADAPTER_REQUIRED',
    payment_collected: false,
    error: 'Payment gateway adapter endpoint must be paired with the licensed PSP webhook.',
  });
});

// Interactive Demo Contribution & Public Contribution Tracking (no real funds collected)
app.post('/api/sponsorship/demo-contribute', (req, res) => {
  const { donation_id, quantity, contributor_name } = req.body || {};
  const qty = Math.floor(Number(quantity));
  if (!donation_id || !Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'Valid opportunity ID and positive quantity are required.' });
  }

  const donation = db.prepare(`
    SELECT d.*, u.verification_status as donor_verified
    FROM donations d
    JOIN users u ON d.donor_id = u.id
    WHERE d.id = ? AND d.safety_confirmed = 1
  `).get(Number(donation_id)) as any;

  if (!donation || donation.donor_verified !== 'verified' || donation.unit_price_sar <= 0) {
    return res.status(404).json({ error: 'Surplus opportunity not found.' });
  }
  if (qty > donation.available_meals) {
    return res.status(409).json({
      error: `Requested quantity (${qty}) exceeds available surplus (${donation.available_meals}).`,
    });
  }

  const beneficiary = (
    (donation.sponsored_beneficiary_id
      ? db
          .prepare("SELECT id, organization_name, organization_name_ar FROM users WHERE id = ? AND role = 'beneficiary'")
          .get(donation.sponsored_beneficiary_id)
      : null) ||
    db
      .prepare("SELECT id, organization_name, organization_name_ar FROM users WHERE role = 'beneficiary' AND verification_status = 'verified' AND city = ? LIMIT 1")
      .get(donation.city) ||
    db
      .prepare("SELECT id, organization_name, organization_name_ar FROM users WHERE role = 'beneficiary' AND verification_status = 'verified' ORDER BY id ASC LIMIT 1")
      .get()
  ) as { id: number; organization_name: string; organization_name_ar: string } | undefined;

  if (!beneficiary) {
    return res.status(400).json({ error: 'No verified receiving charity available for tracking simulation.' });
  }

  const totalAmountSar = Math.round(qty * donation.unit_price_sar * 100) / 100;
  const randomSuffix = Math.floor(1000 + Math.random() * 8999);
  const trackingCode = `CONTRIB-2026-${randomSuffix}`;
  const cleanName = typeof contributor_name === 'string' && contributor_name.trim()
    ? contributor_name.trim().slice(0, 80)
    : 'مساهم تفاعلي (تجريبي)';

  db.prepare(`
    INSERT INTO demo_contributions (
      tracking_code, donation_id, beneficiary_id, contributor_name, quantity, unit_price_sar, total_amount_sar, stage, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'preparing', 1)
  `).run(trackingCode, donation.id, beneficiary.id, cleanName, qty, donation.unit_price_sar, totalAmountSar);

  res.status(201).json({
    tracking_code: trackingCode,
    payment_collected: false,
    is_demo: true,
    contribution: {
      tracking_code: trackingCode,
      food_name: donation.food_name,
      food_name_ar: donation.food_name_ar,
      beneficiary_name: beneficiary.organization_name,
      beneficiary_name_ar: beneficiary.organization_name_ar,
      quantity: qty,
      total_amount_sar: totalAmountSar,
      stage: 'preparing',
    },
    disclaimer_ar: 'محاكاة تفاعلية فقط: لم يتم سحب أي أموال حقيقية. يمكنك استخدام رمز التتبع أدناه لمتابعة مسار المساهمة.',
    disclaimer_en: 'Interactive simulation only: no real funds were charged. Use the tracking code below to follow the delivery stages.',
  });
});

function buildContributionTrackPayload(code: string) {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return null;

  const sc = buildSponsorshipContributionPayload(cleanCode);
  if (sc) {
    return {
      tracking_code: sc.tracking_code,
      source_type: 'sponsorship_contribution' as const,
      food_name: sc.food_name,
      food_name_ar: sc.food_name_ar,
      donor_name: sc.provider_name,
      donor_name_ar: sc.provider_name_ar,
      beneficiary_name: sc.beneficiary_name,
      beneficiary_name_ar: sc.beneficiary_name_ar,
      city: sc.city,
      district: sc.district,
      quantity: sc.quantity,
      total_amount_sar: sc.total_amount_sar,
      stage_index: sc.stage_index,
      stage_key: sc.stage,
      status_label_en: sc.stage_label_en,
      status_label_ar: sc.stage_label_ar,
      is_demo: sc.is_sample,
      updated_at: sc.updated_at,
      timeline: sc.timeline.map((tItem, idx) => ({
        label_ar: `${['١', '٢', '٣', '٤'][idx]}. ${tItem.label_ar}`,
        label_en: `${idx + 1}. ${tItem.label_en}`,
        time: tItem.time,
        done: tItem.done,
      })),
    };
  }

  const demo = db.prepare(`
    SELECT dc.*, d.food_name, d.food_name_ar, d.city, d.district,
           COALESCE(cp.name_en, dn.organization_name) as donor_name,
           COALESCE(cp.name_ar, dn.organization_name_ar) as donor_name_ar,
           bn.organization_name as beneficiary_name,
           bn.organization_name_ar as beneficiary_name_ar
    FROM demo_contributions dc
    JOIN donations d ON dc.donation_id = d.id
    JOIN users dn ON d.donor_id = dn.id
    JOIN users bn ON dc.beneficiary_id = bn.id
    LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
    WHERE UPPER(dc.tracking_code) = ?
  `).get(cleanCode) as any;

  if (demo) {
    const stageOrder = ['recorded', 'preparing', 'charity_pickup', 'distributed'] as const;
    const stageIdx = Math.max(0, stageOrder.indexOf(demo.stage));
    const labels: Record<string, { ar: string; en: string }> = {
      recorded: { ar: 'تم تسجيل المساهمة', en: 'Contribution Recorded' },
      preparing: { ar: 'جاري تجهيز الوجبات لدى الشريك', en: 'Partner Preparing Surplus' },
      charity_pickup: { ar: 'تم الاستلام بواسطة الجمعية الشريكة', en: 'Collected by Partner Charity' },
      distributed: { ar: 'وصلت للمستفيدين بحمد الله', en: 'Delivered to Beneficiaries' },
    };

    return {
      tracking_code: demo.tracking_code,
      source_type: 'demo_contribution',
      food_name: demo.food_name,
      food_name_ar: demo.food_name_ar,
      donor_name: demo.donor_name,
      donor_name_ar: demo.donor_name_ar,
      beneficiary_name: demo.beneficiary_name,
      beneficiary_name_ar: demo.beneficiary_name_ar,
      city: demo.city,
      district: demo.district,
      quantity: demo.quantity,
      total_amount_sar: demo.total_amount_sar,
      stage_index: stageIdx,
      stage_key: demo.stage,
      status_label_en: labels[demo.stage]?.en || demo.stage,
      status_label_ar: labels[demo.stage]?.ar || demo.stage,
      is_demo: true,
      updated_at: demo.updated_at,
      timeline: [
        { label_ar: '١. تسجيل المساهمة (محاكاة)', label_en: '1. Contribution Logged (Demo)', done: stageIdx >= 0, time: demo.created_at },
        { label_ar: '٢. تجهيز الطلب عند المطعم/المتجر', label_en: '2. Prepared by Partner', done: stageIdx >= 1 },
        { label_ar: '٣. استلام الجمعية الشريكة', label_en: '3. Received by Partner Charity', done: stageIdx >= 2 },
        { label_ar: '٤. وصول المساهمة للمستفيدين', label_en: '4. Distributed to Families', done: stageIdx >= 3, time: stageIdx >= 3 ? demo.updated_at : undefined },
      ],
    };
  }

  const order = db.prepare(`
    SELECT o.order_code, o.meals_count, o.status, o.pickup_city, o.pickup_district, o.delivery_district, o.updated_at, o.created_at,
           d.food_name, d.food_name_ar, d.is_sample,
           dn.organization_name as donor_name, dn.organization_name_ar as donor_name_ar,
           bn.organization_name as beneficiary_name, bn.organization_name_ar as beneficiary_name_ar
    FROM orders o
    JOIN donations d ON o.donation_id = d.id
    JOIN users dn ON o.donor_id = dn.id
    JOIN users bn ON o.beneficiary_id = bn.id
    WHERE UPPER(o.order_code) = ?
  `).get(cleanCode) as any;

  if (order) {
    let stageIdx = 0;
    let stageKey: 'recorded' | 'preparing' | 'charity_pickup' | 'distributed' | 'cancelled' = 'recorded';
    let labelAr = 'تم تسجيل الطلب';
    let labelEn = 'Request Recorded';

    if (order.status === 'cancelled' || order.status === 'expired') {
      stageKey = 'cancelled';
      labelAr = 'طلب ملغي أو منتهي';
      labelEn = 'Cancelled / Expired';
    } else if (order.status === 'completed') {
      stageIdx = 3;
      stageKey = 'distributed';
      labelAr = 'تم التسليم وتوثيق الاستلام بنجاح';
      labelEn = 'Completed & Confirmed via QR';
    } else if (['picked_up', 'in_transit', 'delivered'].includes(order.status)) {
      stageIdx = 2;
      stageKey = 'charity_pickup';
      labelAr = order.status === 'in_transit' ? 'في الطريق إلى الجمعية المستفيدة' : 'تم الاستلام وجاري التسليم للجمعية';
      labelEn = order.status === 'in_transit' ? 'In Transit to Charity' : 'Picked Up for Delivery';
    } else if (['approved', 'awaiting_pickup'].includes(order.status)) {
      stageIdx = 1;
      stageKey = 'preparing';
      labelAr = 'تمت الموافقة وجاري تجهيز الطلب';
      labelEn = 'Approved & Preparing';
    }

    return {
      tracking_code: order.order_code,
      source_type: 'order',
      food_name: order.food_name,
      food_name_ar: order.food_name_ar,
      donor_name: order.donor_name,
      donor_name_ar: order.donor_name_ar,
      beneficiary_name: order.beneficiary_name,
      beneficiary_name_ar: order.beneficiary_name_ar,
      city: order.pickup_city,
      district: order.delivery_district || order.pickup_district,
      quantity: order.meals_count,
      stage_index: stageIdx,
      stage_key: stageKey,
      status_label_en: labelEn,
      status_label_ar: labelAr,
      is_demo: order.is_sample === 1,
      updated_at: order.updated_at,
      timeline: [
        { label_ar: '١. تسجيل الطلب والمطابقة', label_en: '1. Request Logged & Matched', done: stageKey !== 'cancelled' && stageIdx >= 0, time: order.created_at },
        { label_ar: '٢. موافقة المانح والتجهيز', label_en: '2. Donor Approved & Prepared', done: stageKey !== 'cancelled' && stageIdx >= 1 },
        { label_ar: '٣. استلام الطلب والنقل الآمن', label_en: '3. Pickup & Safe Transport', done: stageKey !== 'cancelled' && stageIdx >= 2 },
        { label_ar: '٤. وصول المساهمة وتأكيد الجمعية', label_en: '4. Confirmed Receipt by Charity', done: stageKey !== 'cancelled' && stageIdx >= 3, time: stageIdx >= 3 ? order.updated_at : undefined },
      ],
    };
  }

  return null;
}

app.get('/api/contributions/track', (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';

  const recentGuided = db
    .prepare('SELECT tracking_code FROM sponsorship_contributions ORDER BY id DESC LIMIT 2')
    .all() as { tracking_code: string }[];
  const recentDemos = db
    .prepare('SELECT tracking_code FROM demo_contributions ORDER BY id DESC LIMIT 2')
    .all() as { tracking_code: string }[];
  const recentOrders = db
    .prepare('SELECT order_code FROM orders ORDER BY id DESC LIMIT 2')
    .all() as { order_code: string }[];
  const sample_codes = [
    ...recentGuided.map((g) => g.tracking_code),
    ...recentDemos.map((d) => d.tracking_code),
    ...recentOrders.map((o) => o.order_code),
  ];

  if (!code) {
    const defaultItem = sample_codes[0] ? buildContributionTrackPayload(sample_codes[0]) : null;
    return res.json({ result: defaultItem, sample_codes });
  }

  const result = buildContributionTrackPayload(code);
  if (!result) {
    return res.status(404).json({
      error: 'لم يتم العثور على مساهمة أو طلب بهذا الرقم.',
      sample_codes,
    });
  }

  res.json({ result, sample_codes });
});

app.post('/api/contributions/track/advance', (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  if (!code) return res.status(400).json({ error: 'Tracking code is required.' });

  const sc = db.prepare('SELECT id, stage, is_sample, beneficiary_id FROM sponsorship_contributions WHERE UPPER(tracking_code) = ?').get(code) as any;
  if (sc) {
    const authUser = getAuthUser(req);
    const isAuthorized = Boolean(authUser) && (authUser.role === 'admin' || authUser.id === sc.beneficiary_id);
    if (sc.is_sample === 0 && !isAuthorized) {
      return res.status(403).json({ error: 'Only the receiving charity or admin can advance live contribution stages.' });
    }
    const nextMap: Record<string, string> = {
      awaiting_pickup: 'picked_up',
      picked_up: 'distributing',
      distributing: 'distributed',
      distributed: 'distributed',
    };
    const nextStage = nextMap[sc.stage] || 'distributed';
    const tsCol =
      nextStage === 'picked_up'
        ? 'picked_up_at'
        : nextStage === 'distributing'
        ? 'distributing_at'
        : 'distributed_at';
    if (nextStage !== sc.stage) {
      db.prepare(`UPDATE sponsorship_contributions SET stage = ?, ${tsCol} = datetime('now'), updated_at = datetime('now') WHERE id = ?`).run(
        nextStage,
        sc.id
      );
    }
    return res.json({ result: buildContributionTrackPayload(code) });
  }

  const demo = db.prepare('SELECT id, stage FROM demo_contributions WHERE UPPER(tracking_code) = ?').get(code) as
    | { id: number; stage: string }
    | undefined;
  if (!demo) {
    return res.status(404).json({ error: 'Demo tracking code not found.' });
  }

  const nextMap: Record<string, string> = {
    recorded: 'preparing',
    preparing: 'charity_pickup',
    charity_pickup: 'distributed',
    distributed: 'distributed',
  };
  const nextStage = nextMap[demo.stage] || 'distributed';
  db.prepare("UPDATE demo_contributions SET stage = ?, updated_at = datetime('now') WHERE id = ?").run(
    nextStage,
    demo.id
  );

  res.json({ result: buildContributionTrackPayload(code) });
});

// ---------- DAILY NEEDS (احتياج اليوم) ----------

app.get('/api/needs', (req, res) => {
  const { city, category } = req.query;
  let sql = `
    SELECT n.*, u.organization_name, u.organization_name_ar, u.trust_score
    FROM daily_needs n
    JOIN users u ON n.beneficiary_id = u.id
    WHERE 1=1
  `;
  const params: any[] = [];
  if (city && city !== 'all') {
    sql += ' AND n.city = ?';
    params.push(city);
  }
  if (category && category !== 'all') {
    sql += ' AND n.category = ?';
    params.push(category);
  }
  sql += " ORDER BY CASE n.urgency WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 ELSE 3 END, n.created_at DESC";
  res.json({ needs: db.prepare(sql).all(...params) });
});

app.post('/api/needs', requireAuth, requireRole('beneficiary', 'admin'), (req: AuthedRequest, res) => {
  if (req.user!.role === 'beneficiary' && req.user!.verification_status !== 'verified') {
    return res.status(403).json({ error: 'Beneficiary organization must be verified to publish daily needs.' });
  }
  const { title, title_ar, category, meals_needed, storage_available, preferred_window, urgency, notes } = req.body;
  if (!title || !category || !meals_needed) {
    return res.status(400).json({ error: 'Title, category, and meals needed are required.' });
  }
  const info = db.prepare(`
    INSERT INTO daily_needs (
      beneficiary_id, title, title_ar, category, meals_needed, meals_fulfilled,
      storage_available, preferred_window, city, district, urgency, notes, status, is_sample
    ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'open', 0)
  `).run(
    req.user!.id,
    title.trim(),
    (title_ar || title).trim(),
    category,
    Math.max(1, Number(meals_needed)),
    storage_available || 'hot',
    preferred_window || '17:00 - 21:00',
    req.user!.city,
    req.user!.district,
    urgency || 'normal',
    notes || ''
  );
  const need = db.prepare('SELECT * FROM daily_needs WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ need });
});

app.get('/api/needs/hub', (req, res) => {
  const { city } = req.query;

  let charitySql = `
    SELECT id, organization_name, organization_name_ar, city, district,
           license_number, capacity_meals, storage_types, trust_score, trust_tier
    FROM users
    WHERE role = 'beneficiary' AND verification_status = 'verified'
  `;
  const charityParams: any[] = [];
  if (typeof city === 'string' && city !== 'all' && city.trim()) {
    charitySql += ' AND city = ?';
    charityParams.push(city.trim());
  }
  charitySql += ' ORDER BY trust_score DESC, id ASC';
  const charityRows = db.prepare(charitySql).all(...charityParams) as any[];

  const allNeeds = db.prepare(`
    SELECT n.*, u.organization_name, u.organization_name_ar
    FROM daily_needs n
    JOIN users u ON n.beneficiary_id = u.id
    ORDER BY
      CASE n.status WHEN 'open' THEN 1 WHEN 'partially_met' THEN 2 ELSE 3 END,
      CASE n.urgency WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 ELSE 3 END,
      n.created_at DESC
  `).all() as any[];

  // Confirmed received food deliveries ONLY:
  // 1) Orders confirmed completed via QR/handover
  const confirmedOrders = db.prepare(`
    SELECT o.id as source_id, o.order_code, o.beneficiary_id, o.donor_id, o.meals_count,
           o.updated_at as received_at,
           d.food_name, d.food_name_ar, d.partner_id, d.is_sample,
           dn.organization_name as donor_name, dn.organization_name_ar as donor_name_ar,
           bn.organization_name as beneficiary_name, bn.organization_name_ar as beneficiary_name_ar,
           cp.name_en as partner_name, cp.name_ar as partner_name_ar
    FROM orders o
    JOIN donations d ON o.donation_id = d.id
    JOIN users dn ON o.donor_id = dn.id
    JOIN users bn ON o.beneficiary_id = bn.id
    LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
    WHERE o.status = 'completed'
    ORDER BY o.updated_at DESC
  `).all() as any[];

  // 2) Directed contributions confirmed picked_up / distributing / distributed by charity
  const confirmedSponsorships = db.prepare(`
    SELECT sc.id as source_id, sc.tracking_code as order_code, sc.beneficiary_id, d.donor_id,
           sc.quantity as meals_count,
           COALESCE(NULLIF(sc.picked_up_at, ''), sc.updated_at) as received_at,
           d.food_name, d.food_name_ar, d.partner_id, sc.is_sample,
           dn.organization_name as donor_name, dn.organization_name_ar as donor_name_ar,
           bn.organization_name as beneficiary_name, bn.organization_name_ar as beneficiary_name_ar,
           cp.name_en as partner_name, cp.name_ar as partner_name_ar
    FROM sponsorship_contributions sc
    JOIN donations d ON sc.donation_id = d.id
    JOIN users dn ON d.donor_id = dn.id
    JOIN users bn ON sc.beneficiary_id = bn.id
    LEFT JOIN commercial_partners cp ON d.partner_id = cp.id
    WHERE sc.stage IN ('picked_up', 'distributing', 'distributed')
    ORDER BY sc.updated_at DESC
  `).all() as any[];

  // Pending / in-transit count per charity (not yet received)
  const pendingOrdersCount = db.prepare(`
    SELECT beneficiary_id, COUNT(*) as cnt
    FROM orders
    WHERE status NOT IN ('completed', 'cancelled', 'expired')
    GROUP BY beneficiary_id
  `).all() as { beneficiary_id: number; cnt: number }[];
  const pendingSponsorshipCount = db.prepare(`
    SELECT beneficiary_id, COUNT(*) as cnt
    FROM sponsorship_contributions
    WHERE stage = 'awaiting_pickup'
    GROUP BY beneficiary_id
  `).all() as { beneficiary_id: number; cnt: number }[];

  // Real charity food ratings
  const rawRatings = db.prepare(`
    SELECT r.*,
           bn.organization_name as beneficiary_name,
           bn.organization_name_ar as beneficiary_name_ar,
           dn.organization_name as donor_name,
           dn.organization_name_ar as donor_name_ar,
           cp.name_en as partner_name,
           cp.name_ar as partner_name_ar
    FROM charity_food_ratings r
    JOIN users bn ON r.beneficiary_id = bn.id
    JOIN users dn ON r.donor_id = dn.id
    LEFT JOIN commercial_partners cp ON r.partner_id = cp.id
    ORDER BY r.created_at DESC, r.id DESC
  `).all() as any[];

  const formattedRatings = rawRatings.map((r) => {
    const isPartner = Boolean(r.partner_id && r.partner_name);
    const providerKey = isPartner ? `partner:${r.partner_id}` : `donor:${r.donor_id}`;
    return {
      id: r.id,
      beneficiary_id: r.beneficiary_id,
      beneficiary_name: r.beneficiary_name,
      beneficiary_name_ar: r.beneficiary_name_ar,
      donor_id: r.donor_id,
      partner_id: r.partner_id ?? null,
      provider_key: providerKey,
      provider_name: isPartner ? r.partner_name : r.donor_name,
      provider_name_ar: isPartner ? r.partner_name_ar : r.donor_name_ar,
      source_type: r.source_type as 'order' | 'sponsorship',
      source_id: r.source_id,
      order_code: r.order_code,
      food_name: r.food_name,
      food_name_ar: r.food_name_ar,
      stars: Number(r.stars) as 1 | 2 | 3 | 4 | 5,
      comment: r.comment || '',
      created_at: r.created_at,
    };
  });

  const ratingBySource = new Map<string, (typeof formattedRatings)[number]>();
  for (const fr of formattedRatings) {
    ratingBySource.set(`${fr.beneficiary_id}:${fr.source_type}:${fr.source_id}`, fr);
  }

  const allConfirmedReceipts = [
    ...confirmedOrders.map((row) => ({ ...row, source_type: 'order' as const })),
    ...confirmedSponsorships.map((row) => ({ ...row, source_type: 'sponsorship' as const })),
  ].sort((a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime());

  const charities = charityRows.map((ch) => {
    const charityNeeds = allNeeds
      .filter((n) => n.beneficiary_id === ch.id)
      .map((n) => {
        const fulfilled = Math.max(0, Number(n.meals_fulfilled || 0));
        const needed = Math.max(1, Number(n.meals_needed || 1));
        const remaining = Math.max(0, needed - fulfilled);
        const computedStatus: 'open' | 'partially_met' | 'fulfilled' =
          fulfilled >= needed ? 'fulfilled' : fulfilled > 0 ? 'partially_met' : 'open';
        return {
          ...n,
          meals_needed: needed,
          meals_fulfilled: fulfilled,
          remaining_meals: remaining,
          computed_status: computedStatus,
        };
      });

    const currentNeed =
      charityNeeds.find((n) => n.computed_status !== 'fulfilled') || charityNeeds[0] || null;

    const receipts = allConfirmedReceipts.filter((r) => r.beneficiary_id === ch.id);
    const restaurantIds = new Set<number>();
    const partnerIds = new Set<number>();
    let totalMealsReceived = 0;

    const contributionHistory = receipts.map((r) => {
      totalMealsReceived += Number(r.meals_count || 0);
      const isPartner = Boolean(r.partner_id && r.partner_name);
      if (isPartner) partnerIds.add(r.partner_id);
      else restaurantIds.add(r.donor_id);
      const providerKey = isPartner ? `partner:${r.partner_id}` : `donor:${r.donor_id}`;
      const existingRating = ratingBySource.get(`${ch.id}:${r.source_type}:${r.source_id}`) || null;

      return {
        source_type: r.source_type,
        source_id: r.source_id,
        order_code: r.order_code,
        provider_key: providerKey,
        provider_type: isPartner
          ? ('commercial_partner' as const)
          : ('restaurant_or_establishment' as const),
        provider_name: isPartner ? r.partner_name : r.donor_name,
        provider_name_ar: isPartner ? r.partner_name_ar : r.donor_name_ar,
        food_name: r.food_name,
        food_name_ar: r.food_name_ar,
        meals_count: Number(r.meals_count || 0),
        received_at: r.received_at,
        is_sample: r.is_sample === 1,
        rating: existingRating,
      };
    });

    const pendOrd = pendingOrdersCount.find((p) => p.beneficiary_id === ch.id)?.cnt || 0;
    const pendSpon = pendingSponsorshipCount.find((p) => p.beneficiary_id === ch.id)?.cnt || 0;

    return {
      id: ch.id,
      organization_name: ch.organization_name,
      organization_name_ar: ch.organization_name_ar,
      city: ch.city,
      district: ch.district,
      license_number: ch.license_number || '',
      capacity_meals: Number(ch.capacity_meals || 0),
      storage_types: ch.storage_types || '',
      trust_score: Number(ch.trust_score || 0),
      trust_tier: ch.trust_tier || 'Silver',
      needs: charityNeeds,
      current_need: currentNeed,
      achievements: {
        total_needs_published: charityNeeds.length,
        fulfilled_needs_count: charityNeeds.filter((n) => n.computed_status === 'fulfilled').length,
        partially_met_needs_count: charityNeeds.filter((n) => n.computed_status === 'partially_met').length,
        open_needs_count: charityNeeds.filter((n) => n.computed_status === 'open').length,
        contributing_restaurants_count: restaurantIds.size,
        contributing_partners_count: partnerIds.size,
        total_meals_received: totalMealsReceived,
      },
      contribution_history: contributionHistory,
      pending_receipts_count: pendOrd + pendSpon,
    };
  });

  // Registered establishments (verified donors + commercial partners)
  const verifiedDonors = db.prepare(`
    SELECT id, organization_name, organization_name_ar, city, district, license_number
    FROM users
    WHERE role = 'donor' AND verification_status = 'verified'
    ORDER BY id ASC
  `).all() as any[];

  const commercialPartners = db.prepare(`
    SELECT cp.id, cp.name_en, cp.name_ar,
           (SELECT pb.city FROM partner_branches pb WHERE pb.partner_id = cp.id ORDER BY pb.id ASC LIMIT 1) as city,
           (SELECT pb.district FROM partner_branches pb WHERE pb.partner_id = cp.id ORDER BY pb.id ASC LIMIT 1) as district
    FROM commercial_partners cp
    ORDER BY cp.id ASC
  `).all() as any[];

  const donorCategories = db.prepare(`
    SELECT donor_id, category FROM donations GROUP BY donor_id, category
  `).all() as { donor_id: number; category: string }[];

  const buildProviderStats = (
    providerKey: string,
    providerType: 'commercial_partner' | 'restaurant_or_establishment',
    providerCategory: 'retail' | 'restaurant' | 'hotel' | 'bakery',
    partnerId: number | null,
    donorId: number | null,
    nameEn: string,
    nameAr: string,
    providerCity: string,
    providerDistrict: string,
    licenseNumber: string
  ) => {
    const providerReceipts = allConfirmedReceipts.filter((r) => {
      const rKey = r.partner_id && r.partner_name ? `partner:${r.partner_id}` : `donor:${r.donor_id}`;
      return rKey === providerKey;
    });
    const charitiesHelped = new Set(providerReceipts.map((r) => r.beneficiary_id));
    const totalMeals = providerReceipts.reduce((sum, r) => sum + Number(r.meals_count || 0), 0);
    const providerRatings = formattedRatings.filter((fr) => fr.provider_key === providerKey);
    const avgStars =
      providerRatings.length > 0
        ? Math.round(
            (providerRatings.reduce((sum, r) => sum + r.stars, 0) / providerRatings.length) * 10
          ) / 10
        : null;

    return {
      provider_key: providerKey,
      provider_type: providerType,
      provider_category: providerCategory,
      partner_id: partnerId,
      donor_id: donorId,
      name_en: nameEn,
      name_ar: nameAr,
      city: providerCity || 'Riyadh',
      district: providerDistrict || '',
      license_number: licenseNumber || '',
      contributions_count: providerReceipts.length,
      charities_helped_count: charitiesHelped.size,
      total_meals_contributed: totalMeals,
      average_stars: avgStars,
      rating_count: providerRatings.length,
      recent_ratings: providerRatings.slice(0, 10),
      contribution_records: providerReceipts.slice(0, 12).map((r) => ({
        source_type: r.source_type,
        source_id: r.source_id,
        order_code: r.order_code,
        beneficiary_id: r.beneficiary_id,
        beneficiary_name: r.beneficiary_name,
        beneficiary_name_ar: r.beneficiary_name_ar,
        food_name: r.food_name,
        food_name_ar: r.food_name_ar,
        meals_count: Number(r.meals_count || 0),
        received_at: r.received_at,
      })),
    };
  };

  const providers = [
    ...verifiedDonors.map((d) => {
      const cats = donorCategories.filter((c) => c.donor_id === d.id).map((c) => c.category);
      const cat = inferProviderCategory(d.organization_name || '', cats);
      return buildProviderStats(
        `donor:${d.id}`,
        'restaurant_or_establishment',
        cat,
        null,
        d.id,
        d.organization_name,
        d.organization_name_ar,
        d.city,
        d.district,
        d.license_number
      );
    }),
    ...commercialPartners.map((cp) =>
      buildProviderStats(
        `partner:${cp.id}`,
        'commercial_partner',
        'retail',
        cp.id,
        null,
        cp.name_en,
        cp.name_ar,
        cp.city || 'Riyadh',
        cp.district || '',
        ''
      )
    ),
  ];

  // Emoji Rating Distribution
  const tierMeta: { stars: 5 | 4 | 3 | 2 | 1; emoji: string; label_ar: string; label_en: string }[] = [
    { stars: 5, emoji: '😍', label_ar: 'ممتاز', label_en: 'Excellent' },
    { stars: 4, emoji: '😊', label_ar: 'جيد جدًا', label_en: 'Very Good' },
    { stars: 3, emoji: '🙂', label_ar: 'جيد', label_en: 'Good' },
    { stars: 2, emoji: '😐', label_ar: 'مقبول', label_en: 'Acceptable' },
    { stars: 1, emoji: '😞', label_ar: 'سيئ', label_en: 'Poor' },
  ];

  const totalRatings = formattedRatings.length;
  const globalAvg =
    totalRatings > 0
      ? Math.round(
          (formattedRatings.reduce((sum, r) => sum + r.stars, 0) / totalRatings) * 10
        ) / 10
      : null;

  const breakdown = tierMeta.map((tm) => {
    const count = formattedRatings.filter((r) => r.stars === tm.stars).length;
    const percentage = totalRatings > 0 ? Math.round((count / totalRatings) * 100) : 0;
    return {
      stars: tm.stars,
      emoji: tm.emoji,
      label_ar: tm.label_ar,
      label_en: tm.label_en,
      count,
      percentage,
    };
  });

  res.json({
    charities,
    providers,
    rating_distribution: {
      total_ratings: totalRatings,
      average_stars: globalAvg,
      breakdown,
    },
    recent_food_ratings: formattedRatings.slice(0, 20),
  });
});

app.post(
  '/api/needs/food-ratings',
  requireAuth,
  requireRole('beneficiary'),
  (req: AuthedRequest, res) => {
    if (req.user!.verification_status !== 'verified') {
      return res.status(403).json({
        error: 'يجب أن تكون الجمعية الخيرية موثقة لتقييم جودة الطعام المستلم.',
      });
    }

    const { source_type, source_id, stars, comment } = req.body || {};
    if (source_type !== 'order' && source_type !== 'sponsorship') {
      return res.status(400).json({ error: 'نوع العملية غير صالح للتقييم.' });
    }
    const cleanSourceId = Math.floor(Number(source_id));
    const cleanStars = Math.floor(Number(stars));
    if (!Number.isFinite(cleanSourceId) || cleanSourceId <= 0) {
      return res.status(400).json({ error: 'معرّف عملية الاستلام غير صالح.' });
    }
    if (!Number.isFinite(cleanStars) || cleanStars < 1 || cleanStars > 5) {
      return res.status(400).json({ error: 'يرجى اختيار تقييم من ١ إلى ٥ نجوم.' });
    }
    const cleanComment = typeof comment === 'string' ? comment.trim().slice(0, 500) : '';

    let receipt: any = null;
    if (source_type === 'order') {
      receipt = db
        .prepare(
          `SELECT o.id, o.order_code, o.beneficiary_id, o.donor_id, o.status,
                  d.food_name, d.food_name_ar, d.partner_id
           FROM orders o
           JOIN donations d ON o.donation_id = d.id
           WHERE o.id = ?`
        )
        .get(cleanSourceId);

      if (!receipt) {
        return res.status(404).json({ error: 'لم يتم العثور على سجل الطلب المطلوب.' });
      }
      if (receipt.beneficiary_id !== req.user!.id) {
        return res.status(403).json({
          error: 'لا يمكن للجمعية تقييم تبرع لم يتم توجيهه واستلامه من قِبلها.',
        });
      }
      if (receipt.status !== 'completed') {
        return res.status(400).json({
          error: 'لا يُسمح بالتقييم قبل تأكيد الجمعية استلام الطعام فعليًا.',
        });
      }
    } else {
      receipt = db
        .prepare(
          `SELECT sc.id, sc.tracking_code as order_code, sc.beneficiary_id, d.donor_id, sc.stage,
                  d.food_name, d.food_name_ar, d.partner_id
           FROM sponsorship_contributions sc
           JOIN donations d ON sc.donation_id = d.id
           WHERE sc.id = ?`
        )
        .get(cleanSourceId);

      if (!receipt) {
        return res.status(404).json({ error: 'لم يتم العثور على سجل المساهمة المطلوب.' });
      }
      if (receipt.beneficiary_id !== req.user!.id) {
        return res.status(403).json({
          error: 'لا يمكن للجمعية تقييم تبرع لم يتم توجيهه واستلامه من قِبلها.',
        });
      }
      if (!['picked_up', 'distributing', 'distributed'].includes(receipt.stage)) {
        return res.status(400).json({
          error: 'لا يُسمح بالتقييم قبل تأكيد الجمعية استلام الطعام فعليًا.',
        });
      }
    }

    try {
      const info = db
        .prepare(
          `INSERT INTO charity_food_ratings (
             beneficiary_id, donor_id, partner_id, source_type, source_id,
             order_code, food_name, food_name_ar, stars, comment
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          req.user!.id,
          receipt.donor_id,
          receipt.partner_id ?? null,
          source_type,
          cleanSourceId,
          receipt.order_code,
          receipt.food_name,
          receipt.food_name_ar,
          cleanStars,
          cleanComment
        );

      const emojiByStar: Record<number, string> = {
        5: '😍 ممتاز',
        4: '😊 جيد جدًا',
        3: '🙂 جيد',
        2: '😐 مقبول',
        1: '😞 سيئ',
      };

      addNotification(
        receipt.donor_id,
        `Food Quality Rating (${cleanStars}/5): ${receipt.order_code}`,
        `تقييم جودة طعام جديد (${emojiByStar[cleanStars]}): ${receipt.order_code}`,
        `${req.user!.organization_name} rated "${receipt.food_name}" ${cleanStars}/5 stars.`,
        `قيّمت «${req.user!.organization_name_ar}» وجبة «${receipt.food_name_ar}» بـ ${cleanStars} من ٥ نجوم (${emojiByStar[cleanStars]}).`,
        'rating',
        'todays-needs'
      );

      res.status(201).json({
        id: info.lastInsertRowid,
        stars: cleanStars,
        comment: cleanComment,
      });
    } catch {
      return res.status(409).json({
        error: 'تم تقييم عملية الاستلام هذه مسبقًا.',
      });
    }
  }
);

// ---------- INTERACTIVE 9-STAGE TODAY'S NEEDS WORKFLOW (DEMO HUB) ----------

const NEEDS_WORKFLOW_STAGES: {
  key: NeedsWorkflowStage;
  step_number: number;
  label_ar: string;
  label_en: string;
  col:
    | 'published_at'
    | 'offer_submitted_at'
    | 'awaiting_approval_at'
    | 'offer_approved_at'
    | 'in_progress_at'
    | 'restaurant_delivered_at'
    | 'charity_received_at'
    | 'charity_rated_at'
    | 'closed_archived_at';
}[] = [
  {
    key: 'published',
    step_number: 1,
    label_ar: 'احتياج منشور من الجمعية',
    label_en: 'Need Published by Charity',
    col: 'published_at',
  },
  {
    key: 'offer_submitted',
    step_number: 2,
    label_ar: 'عرض مقدم من المطعم',
    label_en: 'Offer Submitted by Restaurant',
    col: 'offer_submitted_at',
  },
  {
    key: 'awaiting_approval',
    step_number: 3,
    label_ar: 'بانتظار موافقة الجمعية',
    label_en: 'Awaiting Charity Approval',
    col: 'awaiting_approval_at',
  },
  {
    key: 'offer_approved',
    step_number: 4,
    label_ar: 'تمت الموافقة على المطعم',
    label_en: 'Restaurant Offer Approved',
    col: 'offer_approved_at',
  },
  {
    key: 'in_progress',
    step_number: 5,
    label_ar: 'الطلب قيد التنفيذ',
    label_en: 'Order In Progress',
    col: 'in_progress_at',
  },
  {
    key: 'restaurant_delivered',
    step_number: 6,
    label_ar: 'المطعم أكد تسليم الطعام',
    label_en: 'Restaurant Confirmed Delivery',
    col: 'restaurant_delivered_at',
  },
  {
    key: 'charity_received',
    step_number: 7,
    label_ar: 'الجمعية أكدت استلام الطعام',
    label_en: 'Charity Confirmed Receipt',
    col: 'charity_received_at',
  },
  {
    key: 'charity_rated',
    step_number: 8,
    label_ar: 'الجمعية قيّمت المطعم',
    label_en: 'Charity Rated Restaurant',
    col: 'charity_rated_at',
  },
  {
    key: 'closed_archived',
    step_number: 9,
    label_ar: 'تم إغلاق الطلب وإضافته إلى سجل الإنجازات',
    label_en: 'Closed & Added to Achievements',
    col: 'closed_archived_at',
  },
];

const WORKFLOW_STAGE_META = Object.fromEntries(
  NEEDS_WORKFLOW_STAGES.map((s) => [s.key, s])
) as Record<NeedsWorkflowStage, (typeof NEEDS_WORKFLOW_STAGES)[number]>;

const RATING_TIERS: { stars: 5 | 4 | 3 | 2 | 1; emoji: string; label_ar: string; label_en: string }[] = [
  { stars: 5, emoji: '😍', label_ar: 'ممتاز', label_en: 'Excellent' },
  { stars: 4, emoji: '😊', label_ar: 'جيد جدًا', label_en: 'Very Good' },
  { stars: 3, emoji: '🙂', label_ar: 'جيد', label_en: 'Good' },
  { stars: 2, emoji: '😐', label_ar: 'مقبول', label_en: 'Acceptable' },
  { stars: 1, emoji: '😞', label_ar: 'سيئ', label_en: 'Poor' },
];

const WORKFLOW_ALLOWED_CATEGORIES: FoodCategory[] = [
  'cooked_meals',
  'bakery',
  'catering',
  'produce',
  'packaged',
];

function buildNeedsWorkflowHub(cityFilter?: string): NeedsWorkflowHubResponse {
  const charityRows = db
    .prepare('SELECT * FROM needs_demo_charities ORDER BY id ASC')
    .all() as any[];

  const restaurantRows = db
    .prepare('SELECT * FROM needs_demo_restaurants ORDER BY id ASC')
    .all() as any[];

  const requestRows = db
    .prepare(
      `SELECT wr.*,
              dc.name_ar as charity_name_ar, dc.name_en as charity_name_en,
              dc.city as charity_city, dc.district as charity_district,
              dc.logo_code as charity_logo_code
       FROM needs_workflow_requests wr
       JOIN needs_demo_charities dc ON wr.charity_id = dc.id
       ORDER BY wr.id DESC`
    )
    .all() as any[];

  const offerRows = db
    .prepare(
      `SELECT wo.*,
              dr.name_ar as restaurant_name_ar, dr.name_en as restaurant_name_en,
              dr.category as restaurant_category, dr.city as restaurant_city
       FROM needs_workflow_offers wo
       JOIN needs_demo_restaurants dr ON wo.restaurant_id = dr.id
       ORDER BY wo.id DESC`
    )
    .all() as any[];

  const ratingRows = db
    .prepare(
      `SELECT wrt.*,
              dc.name_ar as charity_name_ar, dc.name_en as charity_name_en,
              dr.name_ar as restaurant_name_ar, dr.name_en as restaurant_name_en,
              wr.request_code, wr.food_type_ar, wr.food_type, wr.quantity_meals,
              wo.offered_meals
       FROM needs_workflow_ratings wrt
       JOIN needs_demo_charities dc ON wrt.charity_id = dc.id
       JOIN needs_demo_restaurants dr ON wrt.restaurant_id = dr.id
       JOIN needs_workflow_requests wr ON wrt.request_id = wr.id
       LEFT JOIN needs_workflow_offers wo ON wr.approved_offer_id = wo.id
       ORDER BY wrt.created_at DESC, wrt.id DESC`
    )
    .all() as any[];

  const offersByRequest = new Map<number, NeedsWorkflowOffer[]>();
  for (const o of offerRows) {
    const formatted: NeedsWorkflowOffer = {
      id: o.id,
      request_id: o.request_id,
      restaurant_id: o.restaurant_id,
      restaurant_name_ar: o.restaurant_name_ar,
      restaurant_name_en: o.restaurant_name_en,
      restaurant_category: o.restaurant_category,
      restaurant_city: o.restaurant_city,
      offered_meals: o.offered_meals,
      food_details: o.food_details,
      available_at: o.available_at,
      extra_notes: o.extra_notes || '',
      status: o.status,
      is_sample: Boolean(o.is_sample),
      created_at: o.created_at,
      responded_at: o.responded_at || '',
    };
    const arr = offersByRequest.get(o.request_id) || [];
    arr.push(formatted);
    offersByRequest.set(o.request_id, arr);
  }

  const ratingByRequest = new Map<number, NeedsWorkflowRating>();
  const allRatings: NeedsWorkflowRating[] = [];
  for (const rt of ratingRows) {
    const formatted: NeedsWorkflowRating = {
      id: rt.id,
      request_id: rt.request_id,
      charity_id: rt.charity_id,
      charity_name_ar: rt.charity_name_ar,
      charity_name_en: rt.charity_name_en,
      restaurant_id: rt.restaurant_id,
      restaurant_name_ar: rt.restaurant_name_ar,
      restaurant_name_en: rt.restaurant_name_en,
      request_code: rt.request_code,
      food_type_ar: rt.food_type_ar,
      food_type: rt.food_type,
      meals_count: rt.offered_meals ?? rt.quantity_meals,
      stars: rt.stars as 1 | 2 | 3 | 4 | 5,
      food_quality_choice: (rt.food_quality_choice || '') as NeedsQualitativeRatingChoice | '',
      packaging_choice: (rt.packaging_choice || '') as NeedsQualitativeRatingChoice | '',
      punctuality_choice: (rt.punctuality_choice || '') as NeedsQualitativeRatingChoice | '',
      quantity_match_choice: (rt.quantity_match_choice || '') as NeedsQuantityMatchChoice | '',
      thank_you_photo_url: rt.thank_you_photo_url || '',
      comment: rt.comment || '',
      is_sample: Boolean(rt.is_sample),
      created_at: rt.created_at,
    };
    ratingByRequest.set(rt.request_id, formatted);
    allRatings.push(formatted);
  }

  const allRequests: NeedsWorkflowRequest[] = requestRows.map((row) => {
    const stageMeta = WORKFLOW_STAGE_META[row.stage as NeedsWorkflowStage] || WORKFLOW_STAGE_META.published;
    const reqOffers = offersByRequest.get(row.id) || [];
    const approvedOffer =
      (row.approved_offer_id
        ? reqOffers.find((o) => o.id === row.approved_offer_id)
        : reqOffers.find((o) => o.status === 'approved')) || null;

    const timeline: NeedsWorkflowTimelineStep[] = NEEDS_WORKFLOW_STAGES.map((st) => {
      const done = st.step_number <= stageMeta.step_number;
      const current = st.step_number === stageMeta.step_number;
      return {
        step_number: st.step_number,
        key: st.key,
        label_ar: st.label_ar,
        label_en: st.label_en,
        done,
        current,
        timestamp: row[st.col] || '',
      };
    });

    return {
      id: row.id,
      request_code: row.request_code,
      charity_id: row.charity_id,
      charity_name_ar: row.charity_name_ar,
      charity_name_en: row.charity_name_en,
      charity_city: row.charity_city,
      charity_district: row.charity_district,
      charity_logo_code: row.charity_logo_code,
      food_type: row.food_type,
      food_type_ar: row.food_type_ar,
      category: row.category as FoodCategory,
      quantity_meals: row.quantity_meals,
      needed_date: row.needed_date,
      notes: row.notes || '',
      stage: stageMeta.key,
      stage_number: stageMeta.step_number,
      stage_label_ar: stageMeta.label_ar,
      stage_label_en: stageMeta.label_en,
      approved_offer_id: row.approved_offer_id ?? null,
      approved_offer: approvedOffer,
      offers: reqOffers,
      offers_count: reqOffers.length,
      pending_offers_count: reqOffers.filter((o) => o.status === 'pending').length,
      rating: ratingByRequest.get(row.id) || null,
      timeline,
      is_sample: Boolean(row.is_sample),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  });

  const allCharities: NeedsDemoCharitySummary[] = charityRows.map((ch) => {
    const chRequests = allRequests.filter((r) => r.charity_id === ch.id);
    const activeRequest =
      chRequests.find((r) => r.stage !== 'closed_archived') || chRequests[0] || null;

    const approvedRequests = chRequests.filter((r) => r.stage_number >= 4);
    const completedRequests = chRequests.filter((r) => r.stage_number >= 7);
    const totalMealsReceived = completedRequests.reduce(
      (sum, r) => sum + (r.approved_offer?.offered_meals ?? r.quantity_meals),
      0
    );
    const helpedRestaurantsSet = new Set<number>();
    for (const r of completedRequests) {
      if (r.approved_offer) helpedRestaurantsSet.add(r.approved_offer.restaurant_id);
    }

    return {
      id: ch.id,
      slug: ch.slug,
      name_ar: ch.name_ar,
      name_en: ch.name_en,
      city: ch.city,
      district: ch.district,
      logo_code: ch.logo_code,
      license_note: ch.license_note || '',
      description_ar: ch.description_ar || '',
      is_sample: Boolean(ch.is_sample),
      active_request: activeRequest,
      requests: chRequests,
      achievements: {
        total_published_requests: chRequests.length,
        approved_requests_count: approvedRequests.length,
        fully_completed_requests_count: completedRequests.length,
        total_meals_received: totalMealsReceived,
        restaurants_helped_count: helpedRestaurantsSet.size,
        completed_history: completedRequests,
      },
    };
  });

  const allRestaurantsRaw: NeedsDemoRestaurantProfile[] = restaurantRows.map((rest) => {
    const approvedRequests = allRequests.filter(
      (r) => r.approved_offer?.restaurant_id === rest.id && r.stage_number >= 4
    );
    const executedRequests = approvedRequests.filter((r) => r.stage_number >= 7);
    const restOffers = offerRows.filter((o) => o.restaurant_id === rest.id);
    const activeOffersCount = restOffers.filter((o) => {
      if (o.status === 'pending') return true;
      if (o.status === 'approved') {
        const parentReq = allRequests.find((r) => r.id === o.request_id);
        return parentReq ? parentReq.stage_number < 7 : false;
      }
      return false;
    }).length;

    const charitiesHelpedSet = new Set(executedRequests.map((r) => r.charity_id));
    const totalMealsProvided = executedRequests.reduce(
      (sum, r) => sum + (r.approved_offer?.offered_meals ?? r.quantity_meals),
      0
    );
    const restRatings = allRatings.filter((rt) => rt.restaurant_id === rest.id);
    const ratingCount = restRatings.length;
    const avgStars =
      ratingCount > 0
        ? Number((restRatings.reduce((acc, rt) => acc + rt.stars, 0) / ratingCount).toFixed(2))
        : null;

    const compositeScore = Number(
      (
        executedRequests.length * 30 +
        (avgStars ?? 0) * 20 +
        totalMealsProvided * 0.25 +
        ratingCount * 5
      ).toFixed(2)
    );

    return {
      id: rest.id,
      slug: rest.slug,
      name_ar: rest.name_ar,
      name_en: rest.name_en,
      category: rest.category,
      city: rest.city,
      district: rest.district,
      logo_code: rest.logo_code,
      is_sample: Boolean(rest.is_sample),
      rank: 0,
      executed_orders_count: executedRequests.length,
      active_offers_count: activeOffersCount,
      charities_helped_count: charitiesHelpedSet.size,
      total_meals_provided: totalMealsProvided,
      average_stars: avgStars,
      rating_count: ratingCount,
      composite_score: compositeScore,
      past_orders: approvedRequests,
      ratings: restRatings,
    };
  });

  const sortedLeaderboard = [...allRestaurantsRaw].sort((a, b) => {
    if (b.composite_score !== a.composite_score) return b.composite_score - a.composite_score;
    if ((b.average_stars ?? 0) !== (a.average_stars ?? 0)) {
      return (b.average_stars ?? 0) - (a.average_stars ?? 0);
    }
    if (b.executed_orders_count !== a.executed_orders_count) {
      return b.executed_orders_count - a.executed_orders_count;
    }
    return b.total_meals_provided - a.total_meals_provided;
  });

  const rankMap = new Map<number, number>();
  sortedLeaderboard.forEach((r, idx) => {
    r.rank = idx + 1;
    rankMap.set(r.id, idx + 1);
  });
  for (const r of allRestaurantsRaw) {
    r.rank = rankMap.get(r.id) ?? 0;
  }

  const totalRatings = allRatings.length;
  const globalAvg =
    totalRatings > 0
      ? Number((allRatings.reduce((acc, r) => acc + r.stars, 0) / totalRatings).toFixed(2))
      : null;

  const breakdown = RATING_TIERS.map((tier) => {
    const count = allRatings.filter((r) => r.stars === tier.stars).length;
    return {
      ...tier,
      count,
      percentage: totalRatings > 0 ? Math.round((count / totalRatings) * 100) : 0,
    };
  });

  const cleanCity = cityFilter && cityFilter !== 'all' ? cityFilter : '';
  const filteredCharities = cleanCity
    ? allCharities.filter((c) => c.city === cleanCity)
    : allCharities;
  const filteredRequests = cleanCity
    ? allRequests.filter((r) => r.charity_city === cleanCity)
    : allRequests;

  return {
    is_demo_environment: true,
    charities: filteredCharities,
    restaurants: allRestaurantsRaw,
    leaderboard: sortedLeaderboard,
    requests: filteredRequests,
    rating_distribution: {
      total_ratings: totalRatings,
      average_stars: globalAvg,
      breakdown,
    },
    recent_ratings: allRatings,
  };
}

app.get('/api/needs/workflow/hub', (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : undefined;
  res.json(buildNeedsWorkflowHub(city));
});

app.post('/api/needs/workflow/requests', (req, res) => {
  const { charity_id, food_type, food_type_ar, category, quantity_meals, needed_date, notes } =
    req.body || {};

  const cleanCharityId = Math.floor(Number(charity_id));
  if (!Number.isFinite(cleanCharityId) || cleanCharityId <= 0) {
    return res.status(400).json({ error: 'يرجى اختيار الجمعية الخيرية.' });
  }
  const charity = db
    .prepare('SELECT id FROM needs_demo_charities WHERE id = ?')
    .get(cleanCharityId) as { id: number } | undefined;
  if (!charity) {
    return res.status(404).json({ error: 'لم يتم العثور على الجمعية الخيرية المحددة.' });
  }

  const cleanFoodAr = typeof food_type_ar === 'string' ? food_type_ar.trim().slice(0, 140) : '';
  const cleanFoodEn =
    typeof food_type === 'string' && food_type.trim()
      ? food_type.trim().slice(0, 140)
      : cleanFoodAr;
  if (!cleanFoodAr) {
    return res.status(400).json({ error: 'يرجى كتابة نوع الطعام المطلوب.' });
  }

  const cleanCategory: FoodCategory = WORKFLOW_ALLOWED_CATEGORIES.includes(category)
    ? category
    : 'cooked_meals';
  const cleanMeals = Math.floor(Number(quantity_meals));
  if (!Number.isFinite(cleanMeals) || cleanMeals < 5 || cleanMeals > 5000) {
    return res.status(400).json({ error: 'يجب أن تتراوح الكمية بين ٥ و ٥٠٠٠ وجبة.' });
  }

  const cleanDate =
    typeof needed_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(needed_date.trim())
      ? needed_date.trim()
      : new Date().toISOString().slice(0, 10);
  const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, 500) : '';

  const requestCode = `NEED-2026-${crypto.randomInt(200, 999)}`;
  const info = db
    .prepare(
      `INSERT INTO needs_workflow_requests (
         request_code, charity_id, food_type, food_type_ar, category,
         quantity_meals, needed_date, notes, stage, is_sample, published_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published', 1, datetime('now'), datetime('now'), datetime('now'))`
    )
    .run(
      requestCode,
      cleanCharityId,
      cleanFoodEn,
      cleanFoodAr,
      cleanCategory,
      cleanMeals,
      cleanDate,
      cleanNotes
    );

  res.status(201).json({
    id: info.lastInsertRowid,
    request_code: requestCode,
    stage: 'published',
  });
});

app.post('/api/needs/workflow/requests/:id/offers', (req, res) => {
  const requestId = Math.floor(Number(req.params.id));
  if (!Number.isFinite(requestId) || requestId <= 0) {
    return res.status(400).json({ error: 'معرّف الطلب غير صالح.' });
  }

  const { restaurant_id, offered_meals, food_details, available_at, extra_notes } = req.body || {};
  const cleanRestaurantId = Math.floor(Number(restaurant_id));
  const cleanOfferedMeals = Math.floor(Number(offered_meals));
  const cleanDetails = typeof food_details === 'string' ? food_details.trim().slice(0, 300) : '';
  const cleanAvailableAt =
    typeof available_at === 'string' && available_at.trim()
      ? available_at.trim().slice(0, 80)
      : 'اليوم 17:30';
  const cleanExtraNotes =
    typeof extra_notes === 'string' ? extra_notes.trim().slice(0, 400) : '';

  if (!Number.isFinite(cleanRestaurantId) || cleanRestaurantId <= 0) {
    return res.status(400).json({ error: 'يرجى اختيار المطعم أو المنشأة المشاركة.' });
  }
  if (!Number.isFinite(cleanOfferedMeals) || cleanOfferedMeals < 5 || cleanOfferedMeals > 5000) {
    return res.status(400).json({ error: 'يرجى تحديد عدد وجبات صالح بين ٥ و ٥٠٠٠ وجبة.' });
  }
  if (!cleanDetails) {
    return res.status(400).json({ error: 'يرجى كتابة تفاصيل الطعام المقدّم.' });
  }

  const reqRow = db
    .prepare('SELECT id, stage FROM needs_workflow_requests WHERE id = ?')
    .get(requestId) as { id: number; stage: NeedsWorkflowStage } | undefined;
  if (!reqRow) {
    return res.status(404).json({ error: 'لم يتم العثور على الطلب المطلوب.' });
  }
  if (!['published', 'offer_submitted', 'awaiting_approval'].includes(reqRow.stage)) {
    return res.status(409).json({
      error: 'هذا الطلب اعتمد عرضًا بالفعل أو دخل مرحلة التنفيذ ولا يقبل عروضًا إضافية.',
    });
  }

  const restaurant = db
    .prepare('SELECT id FROM needs_demo_restaurants WHERE id = ?')
    .get(cleanRestaurantId) as { id: number } | undefined;
  if (!restaurant) {
    return res.status(404).json({ error: 'لم يتم العثور على المطعم المحدد.' });
  }

  const submitOfferTx = db.transaction(() => {
    const offerInfo = db
      .prepare(
        `INSERT INTO needs_workflow_offers (
           request_id, restaurant_id, offered_meals, food_details, available_at,
           extra_notes, status, is_sample, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, 'pending', 1, datetime('now'))`
      )
      .run(
        requestId,
        cleanRestaurantId,
        cleanOfferedMeals,
        cleanDetails,
        cleanAvailableAt,
        cleanExtraNotes
      );

    if (reqRow.stage === 'published' || reqRow.stage === 'offer_submitted') {
      db.prepare(
        `UPDATE needs_workflow_requests
         SET stage = 'awaiting_approval',
             offer_submitted_at = COALESCE(NULLIF(offer_submitted_at, ''), datetime('now')),
             awaiting_approval_at = COALESCE(NULLIF(awaiting_approval_at, ''), datetime('now')),
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(requestId);
    } else {
      db.prepare("UPDATE needs_workflow_requests SET updated_at = datetime('now') WHERE id = ?").run(
        requestId
      );
    }

    return offerInfo.lastInsertRowid;
  });

  const offerId = submitOfferTx();
  res.status(201).json({ id: offerId, request_id: requestId, stage: 'awaiting_approval' });
});

app.post('/api/needs/workflow/offers/:offerId/respond', (req, res) => {
  const offerId = Math.floor(Number(req.params.offerId));
  const { decision } = req.body || {};
  if (!Number.isFinite(offerId) || offerId <= 0) {
    return res.status(400).json({ error: 'معرّف العرض غير صالح.' });
  }
  if (decision !== 'approve' && decision !== 'reject') {
    return res.status(400).json({ error: 'القرار المطلوب غير صالح (approve أو reject).' });
  }

  const offer = db
    .prepare('SELECT id, request_id, status FROM needs_workflow_offers WHERE id = ?')
    .get(offerId) as { id: number; request_id: number; status: string } | undefined;
  if (!offer) {
    return res.status(404).json({ error: 'لم يتم العثور على عرض المطعم المطلوب.' });
  }
  if (offer.status !== 'pending') {
    return res.status(409).json({ error: 'تم الرد على هذا العرض مسبقًا.' });
  }

  const reqRow = db
    .prepare('SELECT id, stage FROM needs_workflow_requests WHERE id = ?')
    .get(offer.request_id) as { id: number; stage: NeedsWorkflowStage } | undefined;
  if (!reqRow) {
    return res.status(404).json({ error: 'الطلب المرتبط بالعرض غير موجود.' });
  }
  if (!['published', 'offer_submitted', 'awaiting_approval'].includes(reqRow.stage)) {
    return res.status(409).json({
      error: 'لا يمكن تعديل قرار العروض بعد اعتماد مطعم وتجاوز مرحلة الموافقة.',
    });
  }

  const respondTx = db.transaction(() => {
    if (decision === 'approve') {
      db.prepare(
        `UPDATE needs_workflow_offers
         SET status = 'approved', responded_at = datetime('now')
         WHERE id = ?`
      ).run(offerId);

      db.prepare(
        `UPDATE needs_workflow_offers
         SET status = 'rejected', responded_at = datetime('now')
         WHERE request_id = ? AND id != ? AND status = 'pending'`
      ).run(offer.request_id, offerId);

      db.prepare(
        `UPDATE needs_workflow_requests
         SET stage = 'offer_approved',
             approved_offer_id = ?,
             offer_submitted_at = COALESCE(NULLIF(offer_submitted_at, ''), datetime('now')),
             awaiting_approval_at = COALESCE(NULLIF(awaiting_approval_at, ''), datetime('now')),
             offer_approved_at = datetime('now'),
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(offerId, offer.request_id);
      return 'offer_approved' as NeedsWorkflowStage;
    }

    db.prepare(
      `UPDATE needs_workflow_offers
       SET status = 'rejected', responded_at = datetime('now')
       WHERE id = ?`
    ).run(offerId);

    const remainingPending = db
      .prepare(
        "SELECT COUNT(*) as c FROM needs_workflow_offers WHERE request_id = ? AND status = 'pending'"
      )
      .get(offer.request_id) as { c: number };

    if (remainingPending.c === 0) {
      db.prepare(
        `UPDATE needs_workflow_requests
         SET stage = 'published',
             awaiting_approval_at = '',
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(offer.request_id);
      return 'published' as NeedsWorkflowStage;
    }

    db.prepare("UPDATE needs_workflow_requests SET updated_at = datetime('now') WHERE id = ?").run(
      offer.request_id
    );
    return reqRow.stage;
  });

  const nextStage = respondTx();
  res.json({ ok: true, decision, stage: nextStage });
});

app.post('/api/needs/workflow/requests/:id/advance', (req, res) => {
  const requestId = Math.floor(Number(req.params.id));
  if (!Number.isFinite(requestId) || requestId <= 0) {
    return res.status(400).json({ error: 'معرّف الطلب غير صالح.' });
  }

  const reqRow = db
    .prepare('SELECT id, stage, approved_offer_id FROM needs_workflow_requests WHERE id = ?')
    .get(requestId) as
    | { id: number; stage: NeedsWorkflowStage; approved_offer_id: number | null }
    | undefined;
  if (!reqRow) {
    return res.status(404).json({ error: 'لم يتم العثور على الطلب المطلوب.' });
  }
  if (!reqRow.approved_offer_id) {
    return res.status(400).json({
      error: 'لا يمكن بدء التنفيذ أو التسليم قبل موافقة الجمعية على أحد عروض المطاعم.',
    });
  }

  let nextStage: NeedsWorkflowStage | null = null;
  let colToUpdate = '';
  if (reqRow.stage === 'offer_approved') {
    nextStage = 'in_progress';
    colToUpdate = 'in_progress_at';
  } else if (reqRow.stage === 'in_progress') {
    nextStage = 'restaurant_delivered';
    colToUpdate = 'restaurant_delivered_at';
  } else if (reqRow.stage === 'restaurant_delivered') {
    nextStage = 'charity_received';
    colToUpdate = 'charity_received_at';
  } else {
    return res.status(409).json({
      error:
        reqRow.stage === 'charity_received'
          ? 'تم تأكيد استلام الطعام بالفعل؛ الخطوة التالية هي تقييم المطعم لإغلاق الطلب.'
          : 'لا يمكن تقديم هذه المرحلة مباشرة من الحالة الحالية للطلب.',
    });
  }

  db.prepare(
    `UPDATE needs_workflow_requests
     SET stage = ?,
         ${colToUpdate} = datetime('now'),
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextStage, requestId);

  res.json({ ok: true, stage: nextStage });
});

const WORKFLOW_QUALITY_CHOICES: NeedsQualitativeRatingChoice[] = [
  'excellent',
  'good',
  'needs_improvement',
];
const WORKFLOW_QUANTITY_CHOICES: NeedsQuantityMatchChoice[] = ['yes', 'somewhat', 'no'];

function isSafeThankYouPhotoUrl(raw: unknown): string | null {
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string') return null;
  const val = raw.trim();
  if (!val) return '';
  if (val.startsWith('/src/assets/images/') && !val.includes('..') && val.length < 220) {
    return val;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/i.test(val) && val.length <= 2_100_000) {
    return val;
  }
  return null;
}

function deriveCompatibilityStars(
  foodQuality: NeedsQualitativeRatingChoice,
  packaging: NeedsQualitativeRatingChoice,
  punctuality: NeedsQualitativeRatingChoice,
  quantityMatch: NeedsQuantityMatchChoice
): 1 | 2 | 3 | 4 | 5 {
  const qScore = (c: NeedsQualitativeRatingChoice) =>
    c === 'excellent' ? 5 : c === 'good' ? 3.5 : 1.5;
  const qtyScore = quantityMatch === 'yes' ? 5 : quantityMatch === 'somewhat' ? 3 : 1;
  const avg = (qScore(foodQuality) + qScore(packaging) + qScore(punctuality) + qtyScore) / 4;
  return Math.min(5, Math.max(1, Math.round(avg))) as 1 | 2 | 3 | 4 | 5;
}

app.post('/api/needs/workflow/requests/:id/rate', (req, res) => {
  const requestId = Math.floor(Number(req.params.id));
  if (!Number.isFinite(requestId) || requestId <= 0) {
    return res.status(400).json({ error: 'معرّف الطلب غير صالح.' });
  }

  const {
    food_quality_choice,
    packaging_choice,
    punctuality_choice,
    quantity_match_choice,
    thank_you_photo_url,
    comment,
  } = req.body || {};

  if (
    !WORKFLOW_QUALITY_CHOICES.includes(food_quality_choice) ||
    !WORKFLOW_QUALITY_CHOICES.includes(packaging_choice) ||
    !WORKFLOW_QUALITY_CHOICES.includes(punctuality_choice) ||
    !WORKFLOW_QUANTITY_CHOICES.includes(quantity_match_choice)
  ) {
    return res.status(400).json({
      error: 'يرجى الإجابة على جميع الأسئلة الأربعة قبل إرسال النموذج.',
    });
  }

  const safePhoto = isSafeThankYouPhotoUrl(thank_you_photo_url);
  if (safePhoto === null) {
    return res.status(400).json({
      error: 'صيغة صورة الشكر غير مدعومة أو حجمها يتجاوز الحد المسموح (PNG / JPG / WEBP حتى ٢ ميجابايت).',
    });
  }

  const cleanComment = typeof comment === 'string' ? comment.trim().slice(0, 500) : '';
  const compatStars = deriveCompatibilityStars(
    food_quality_choice,
    packaging_choice,
    punctuality_choice,
    quantity_match_choice
  );

  const reqRow = db
    .prepare('SELECT id, charity_id, stage, approved_offer_id FROM needs_workflow_requests WHERE id = ?')
    .get(requestId) as
    | { id: number; charity_id: number; stage: NeedsWorkflowStage; approved_offer_id: number | null }
    | undefined;
  if (!reqRow) {
    return res.status(404).json({ error: 'لم يتم العثور على الطلب المطلوب.' });
  }
  if (reqRow.stage === 'charity_rated' || reqRow.stage === 'closed_archived') {
    return res.status(409).json({ error: 'تم إرسال نموذج التقييم والشكر وإغلاق هذا الطلب مسبقًا.' });
  }
  if (reqRow.stage !== 'charity_received' || !reqRow.approved_offer_id) {
    return res.status(400).json({
      error: 'لا يُسمح بالتقييم قبل أن تؤكد الجمعية استلام الطعام فعليًا في المرحلة السابعة.',
    });
  }

  const offer = db
    .prepare('SELECT id, restaurant_id FROM needs_workflow_offers WHERE id = ?')
    .get(reqRow.approved_offer_id) as { id: number; restaurant_id: number } | undefined;
  if (!offer) {
    return res.status(400).json({ error: 'تعذر العثور على العرض المعتمد لهذا الطلب.' });
  }

  const rateAndCloseTx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO needs_workflow_ratings (
           request_id, charity_id, restaurant_id, stars,
           food_quality_choice, packaging_choice, punctuality_choice, quantity_match_choice, thank_you_photo_url,
           comment, is_sample, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))`
      )
      .run(
        requestId,
        reqRow.charity_id,
        offer.restaurant_id,
        compatStars,
        food_quality_choice,
        packaging_choice,
        punctuality_choice,
        quantity_match_choice,
        safePhoto,
        cleanComment
      );

    db.prepare(
      `UPDATE needs_workflow_requests
       SET stage = 'closed_archived',
           charity_rated_at = datetime('now'),
           closed_archived_at = datetime('now'),
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(requestId);

    return info.lastInsertRowid;
  });

  try {
    const ratingId = rateAndCloseTx();
    res.status(201).json({
      id: ratingId,
      food_quality_choice,
      packaging_choice,
      punctuality_choice,
      quantity_match_choice,
      thank_you_photo_url: safePhoto,
      comment: cleanComment,
      stage: 'closed_archived',
    });
  } catch {
    return res.status(409).json({ error: 'تم تقييم هذا الطلب مسبقًا.' });
  }
});

// ---------- FOOD RESCUE (إنقاذ النعمة) ----------

const RESCUE_ALLOWED_TYPES: RescueFoodType[] = [
  'ready_meals',
  'food_baskets',
  'produce',
  'bakery',
  'groceries',
];

function inferEstablishmentKind(nameEn: string, nameAr: string): EstablishmentKind {
  const combined = `${nameEn} ${nameAr}`.toLowerCase();
  if (combined.includes('hotel') || combined.includes('palms') || combined.includes('فندق')) return 'hotel';
  if (combined.includes('bakery') || combined.includes('cafe') || combined.includes('مخبز') || combined.includes('مخابز')) return 'bakery';
  if (combined.includes('company') || combined.includes('co.') || combined.includes('شركة')) return 'company';
  if (combined.includes('store') || combined.includes('market') || combined.includes('grocery') || combined.includes('متجر') || combined.includes('متاجر') || combined.includes('أسواق')) {
    return 'store';
  }
  return 'restaurant';
}

function resolveRescueFoodType(rescueType?: unknown, category?: unknown): RescueFoodType {
  if (typeof rescueType === 'string' && RESCUE_ALLOWED_TYPES.includes(rescueType as RescueFoodType)) {
    return rescueType as RescueFoodType;
  }
  switch (category) {
    case 'bakery':
      return 'bakery';
    case 'produce':
      return 'produce';
    case 'packaged':
      return 'groceries';
    case 'cooked_meals':
    case 'catering':
    default:
      return 'ready_meals';
  }
}

function mapRescueTypeToCategory(rescueType: RescueFoodType): FoodCategory {
  switch (rescueType) {
    case 'bakery':
      return 'bakery';
    case 'produce':
      return 'produce';
    case 'food_baskets':
    case 'groceries':
      return 'packaged';
    case 'ready_meals':
    default:
      return 'cooked_meals';
  }
}

function defaultRescuePhotoForType(rescueType: RescueFoodType): string {
  switch (rescueType) {
    case 'bakery':
      return '/src/assets/images/food_artisan_bakery_1795020720247.jpg';
    case 'produce':
      return '/src/assets/images/food_dates_fruits_1795020721015.jpg';
    case 'food_baskets':
    case 'groceries':
      return '/src/assets/images/food_pantry_staples_1795889707649.jpg';
    case 'ready_meals':
    default:
      return '/src/assets/images/food_kabsa_meals_1795020720379.jpg';
  }
}

function isSafeRescuePhotoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const val = raw.trim();
  if (!val) return null;
  if (val.startsWith('/src/assets/images/') && !val.includes('..') && val.length < 220) {
    return val;
  }
  if (/^https:\/\/[^\s<>"']+$/i.test(val) && val.length < 500) {
    return val;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/i.test(val) && val.length <= 2_100_000) {
    return val;
  }
  return null;
}

function roundAvg(sum: number, count: number, decimals = 2): number | null {
  if (!count) return null;
  const factor = 10 ** decimals;
  return Math.round((sum / count) * factor) / factor;
}

const VALID_RESCUE_QUALITATIVE: RescueQualitativeRating[] = ['excellent', 'good', 'needs_improvement'];
const VALID_RESCUE_QUANTITY_MATCH: RescueQuantityMatch[] = ['yes', 'somewhat', 'no'];

function mapQualitativeFromScore(score: number): RescueQualitativeRating {
  if (score >= 4.5) return 'excellent';
  if (score >= 2.5) return 'good';
  return 'needs_improvement';
}

function mapQuantityMatchFromScore(score: number): RescueQuantityMatch {
  if (score >= 4.5) return 'yes';
  if (score >= 2.5) return 'somewhat';
  return 'no';
}

function resolveRescueOfferLifecycleStatus(
  d: { status: string; available_meals: number; quantity_meals: number; pickup_deadline: string },
  donationOrders: { status: string }[]
): { lifecycle_status: RescueOfferLifecycleStatus; is_expired: boolean } {
  const deadlineMs = Date.parse(d.pickup_deadline);
  const expiredByTime = d.available_meals > 0 && Number.isFinite(deadlineMs) && deadlineMs <= Date.now();
  if (d.status === 'expired' || expiredByTime) {
    return { lifecycle_status: 'expired', is_expired: true };
  }
  if (d.available_meals <= 0) {
    const activeOrders = donationOrders.filter((o) => o.status !== 'cancelled' && o.status !== 'expired');
    if (activeOrders.length > 0 && activeOrders.every((o) => o.status === 'completed')) {
      return { lifecycle_status: 'delivered_received', is_expired: false };
    }
    return { lifecycle_status: 'fully_reserved', is_expired: false };
  }
  if (d.available_meals < d.quantity_meals || d.status === 'partially_allocated') {
    return { lifecycle_status: 'partially_reserved', is_expired: false };
  }
  return { lifecycle_status: 'available', is_expired: false };
}

function mapEvalRow(row: any): RescueEvaluationRecord {
  const foodCond: RescueQualitativeRating = VALID_RESCUE_QUALITATIVE.includes(row.food_condition)
    ? row.food_condition
    : mapQualitativeFromScore(Number(row.food_quality_stars || 5));
  const packQual: RescueQualitativeRating = VALID_RESCUE_QUALITATIVE.includes(row.packaging_quality)
    ? row.packaging_quality
    : mapQualitativeFromScore(Number(row.packaging_stars || 5));
  const timeRating: RescueQualitativeRating = VALID_RESCUE_QUALITATIVE.includes(row.timeliness)
    ? row.timeliness
    : mapQualitativeFromScore(Number(row.punctuality_stars || 5));
  const qtyMatch: RescueQuantityMatch = VALID_RESCUE_QUANTITY_MATCH.includes(row.quantity_match)
    ? row.quantity_match
    : mapQuantityMatchFromScore(Number(row.accuracy_stars || 5));
  const thankMsg = (row.thank_you_message || row.comment || '').trim();

  return {
    id: row.id,
    order_id: row.order_id,
    order_code: row.order_code,
    donation_id: row.donation_id,
    beneficiary_id: row.beneficiary_id,
    beneficiary_name: row.beneficiary_name,
    beneficiary_name_ar: row.beneficiary_name_ar,
    donor_id: row.donor_id,
    donor_name: row.donor_name,
    donor_name_ar: row.donor_name_ar,
    food_name: row.food_name,
    food_name_ar: row.food_name_ar,
    meals_count: row.meals_count,
    food_condition: foodCond,
    packaging_quality: packQual,
    timeliness: timeRating,
    quantity_match: qtyMatch,
    thank_you_message: thankMsg,
    food_quality_stars: row.food_quality_stars,
    hygiene_safety_stars: row.hygiene_safety_stars,
    packaging_stars: row.packaging_stars,
    punctuality_stars: row.punctuality_stars,
    accuracy_stars: row.accuracy_stars,
    overall_stars: Math.round(Number(row.overall_stars) * 100) / 100,
    comment: thankMsg,
    is_sample: row.is_sample === 1,
    created_at: row.created_at,
  };
}

app.get('/api/rescue/hub', (req, res) => {
  const currentUser = getAuthUser(req);

  // Auto-mark live offers whose pickup deadline has passed as expired
  const liveExpiredRows = db.prepare(`
    SELECT id, pickup_deadline
    FROM donations
    WHERE is_sample = 0 AND status IN ('active', 'partially_allocated') AND available_meals > 0
  `).all() as { id: number; pickup_deadline: string }[];
  const nowMs = Date.now();
  const markExpiredStmt = db.prepare("UPDATE donations SET status = 'expired' WHERE id = ?");
  for (const row of liveExpiredRows) {
    const ms = Date.parse(row.pickup_deadline);
    if (Number.isFinite(ms) && ms <= nowMs) {
      markExpiredStmt.run(row.id);
    }
  }

  const donors = db.prepare(`
    SELECT id, organization_name, organization_name_ar, city, district,
           storage_types, verification_status, is_sample
    FROM users
    WHERE role = 'donor' AND verification_status = 'verified'
    ORDER BY id ASC
  `).all() as any[];

  const evalRows = db.prepare(`
    SELECT re.*,
           o.order_code, o.meals_count,
           d.food_name, d.food_name_ar,
           b.organization_name as beneficiary_name, b.organization_name_ar as beneficiary_name_ar,
           dn.organization_name as donor_name, dn.organization_name_ar as donor_name_ar
    FROM rescue_evaluations re
    JOIN orders o ON re.order_id = o.id
    JOIN donations d ON re.donation_id = d.id
    JOIN users b ON re.beneficiary_id = b.id
    JOIN users dn ON re.donor_id = dn.id
    ORDER BY re.created_at DESC, re.id DESC
  `).all() as any[];

  const evaluations = evalRows.map(mapEvalRow);
  const evalByOrderId = new Map<number, RescueEvaluationRecord>();
  const evalsByDonorId = new Map<number, RescueEvaluationRecord[]>();
  for (const ev of evaluations) {
    evalByOrderId.set(ev.order_id, ev);
    const list = evalsByDonorId.get(ev.donor_id) || [];
    list.push(ev);
    evalsByDonorId.set(ev.donor_id, list);
  }

  const orderRows = db.prepare(`
    SELECT o.id as order_id, o.order_code, o.donation_id, o.donor_id, o.beneficiary_id,
           o.meals_count, o.status, o.donor_delivered_at, o.beneficiary_received_at,
           o.updated_at, o.created_at,
           d.food_name, d.food_name_ar, d.category, d.rescue_type,
           b.organization_name as beneficiary_name, b.organization_name_ar as beneficiary_name_ar
    FROM orders o
    JOIN donations d ON o.donation_id = d.id
    JOIN users b ON o.beneficiary_id = b.id
    WHERE o.status NOT IN ('cancelled', 'expired')
    ORDER BY o.updated_at DESC, o.id DESC
  `).all() as any[];

  const ordersByDonationId = new Map<number, any[]>();
  for (const ord of orderRows) {
    const arr = ordersByDonationId.get(ord.donation_id) || [];
    arr.push(ord);
    ordersByDonationId.set(ord.donation_id, arr);
  }

  const reqCountRows = db.prepare(`
    SELECT donation_id, COUNT(*) as cnt
    FROM donation_requests
    WHERE status IN ('pending', 'approved')
    GROUP BY donation_id
  `).all() as { donation_id: number; cnt: number }[];
  const reqCountByDonation = new Map<number, number>();
  for (const rc of reqCountRows) {
    reqCountByDonation.set(rc.donation_id, Number(rc.cnt || 0));
  }

  const donationRows = db.prepare(`
    SELECT d.*,
           u.organization_name as donor_name,
           u.organization_name_ar as donor_name_ar,
           u.city as donor_city
    FROM donations d
    JOIN users u ON d.donor_id = u.id
    WHERE d.safety_confirmed = 1
      AND u.verification_status = 'verified'
      AND d.status IN ('active', 'partially_allocated', 'allocated', 'expired')
    ORDER BY d.is_sample ASC, d.created_at DESC, d.id DESC
  `).all() as any[];

  const allDonationsQtyRows = db.prepare(`
    SELECT donor_id, COALESCE(SUM(quantity_meals), 0) as total_offered
    FROM donations
    WHERE status != 'flagged'
    GROUP BY donor_id
  `).all() as { donor_id: number; total_offered: number }[];
  const offeredByDonor = new Map<number, number>();
  for (const row of allDonationsQtyRows) {
    offeredByDonor.set(row.donor_id, Number(row.total_offered || 0));
  }

  const rawOffersByDonor = new Map<number, RescueOfferItem[]>();

  const donorStatsMap = new Map<
    number,
    { overall_average: number | null; rating_count: number; excellent_count: number; kind: EstablishmentKind }
  >();

  const establishmentsRaw: RescueEstablishmentProfile[] = donors.map((dn) => {
    const kind = inferEstablishmentKind(dn.organization_name || '', dn.organization_name_ar || '');
    const estEvals = evalsByDonorId.get(dn.id) || [];
    const cnt = estEvals.length;

    let sumOverall = 0;
    let sumQuality = 0;
    let sumHygiene = 0;
    let sumPackaging = 0;
    let sumPunctuality = 0;
    let sumAccuracy = 0;
    let excellentCount = 0;
    let goodCount = 0;
    let needsImprovementCount = 0;
    let quantityYesCount = 0;

    for (const ev of estEvals) {
      sumOverall += ev.overall_stars;
      sumQuality += ev.food_quality_stars;
      sumHygiene += ev.hygiene_safety_stars;
      sumPackaging += ev.packaging_stars;
      sumPunctuality += ev.punctuality_stars;
      sumAccuracy += ev.accuracy_stars;

      if (ev.food_condition === 'excellent') excellentCount += 1;
      else if (ev.food_condition === 'good') goodCount += 1;
      else needsImprovementCount += 1;

      if (ev.quantity_match === 'yes') quantityYesCount += 1;
    }

    const overallAvg = roundAvg(sumOverall, cnt, 2);
    const criteriaAverages: RescueCriteriaAverages = {
      food_quality: roundAvg(sumQuality, cnt, 1),
      hygiene_safety: roundAvg(sumHygiene, cnt, 1),
      packaging: roundAvg(sumPackaging, cnt, 1),
      punctuality: roundAvg(sumPunctuality, cnt, 1),
      accuracy: roundAvg(sumAccuracy, cnt, 1),
    };

    donorStatsMap.set(dn.id, {
      overall_average: overallAvg,
      rating_count: cnt,
      excellent_count: excellentCount,
      kind,
    });

    // Only count ACTUALLY CONFIRMED / COMPLETED deliveries in rescued impact & history!
    const completedEstOrders = orderRows.filter((o) => o.donor_id === dn.id && o.status === 'completed');
    const charitiesSet = new Set<number>();
    let rescuedMeals = 0;
    const history = completedEstOrders.map((o) => {
      charitiesSet.add(o.beneficiary_id);
      rescuedMeals += Number(o.meals_count || 0);
      const ev = evalByOrderId.get(o.order_id) || null;
      return {
        order_id: o.order_id,
        order_code: o.order_code,
        donation_id: o.donation_id,
        food_name: o.food_name,
        food_name_ar: o.food_name_ar,
        rescue_type: resolveRescueFoodType(o.rescue_type, o.category),
        beneficiary_id: o.beneficiary_id,
        beneficiary_name: o.beneficiary_name,
        beneficiary_name_ar: o.beneficiary_name_ar,
        meals_count: o.meals_count,
        status: o.status as OrderStatus,
        received_at: o.beneficiary_received_at || o.updated_at || o.created_at,
        evaluated: Boolean(ev),
        overall_stars: ev ? ev.overall_stars : null,
        food_condition: ev ? ev.food_condition : null,
        thank_you_message: ev ? ev.thank_you_message : '',
      };
    });

    const wordsAr = String(dn.organization_name_ar || dn.organization_name || 'منشأة').trim().split(/\s+/);
    const logoCode = (wordsAr[0] || 'منشأة').slice(0, 6);

    return {
      id: dn.id,
      name_en: dn.organization_name,
      name_ar: dn.organization_name_ar,
      establishment_kind: kind,
      logo_code: logoCode,
      city: dn.city,
      district: dn.district,
      storage_types: dn.storage_types || 'hot,chilled,ambient',
      verification_status: dn.verification_status as VerificationStatus,
      is_sample: dn.is_sample === 1,
      rank: 0,
      active_offers_count: 0,
      total_meals_offered: offeredByDonor.get(dn.id) || 0,
      total_meals_rescued: rescuedMeals,
      charities_helped_count: charitiesSet.size,
      overall_average: overallAvg,
      rating_count: cnt,
      emoji_summary: {
        excellent_count: excellentCount,
        good_count: goodCount,
        needs_improvement_count: needsImprovementCount,
        quantity_yes_count: quantityYesCount,
        total_evaluations: cnt,
      },
      criteria_averages: criteriaAverages,
      evaluations: estEvals,
      contribution_history: history,
      active_offers: [],
    };
  });

  const offersUnsorted: RescueOfferItem[] = donationRows.map((d) => {
    const stats = donorStatsMap.get(d.donor_id) || {
      overall_average: null,
      rating_count: 0,
      excellent_count: 0,
      kind: inferEstablishmentKind(d.donor_name || '', d.donor_name_ar || ''),
    };
    const rType = resolveRescueFoodType(d.rescue_type, d.category);
    const dOrders = ordersByDonationId.get(d.id) || [];
    const { lifecycle_status, is_expired } = resolveRescueOfferLifecycleStatus(d, dOrders);

    const item: RescueOfferItem = {
      id: d.id,
      donor_id: d.donor_id,
      donor_name: d.donor_name,
      donor_name_ar: d.donor_name_ar,
      establishment_kind: stats.kind,
      donor_city: d.donor_city || d.city,
      donor_overall_rating: stats.overall_average,
      donor_rating_count: stats.rating_count,
      donor_excellent_count: stats.excellent_count,
      food_name: d.food_name,
      food_name_ar: d.food_name_ar,
      rescue_type: rType,
      category: d.category as FoodCategory,
      description: d.description,
      description_ar: d.description_ar,
      quantity_meals: d.quantity_meals,
      available_meals: d.available_meals,
      estimated_weight_kg: d.estimated_weight_kg,
      photo_url: d.photo_url,
      prepared_at: d.prepared_at,
      pickup_deadline: d.pickup_deadline,
      validity_label: d.validity_label || 'صالح للاستلام قبل الموعد المحدد',
      packaging_details: d.packaging_details,
      storage_requirement: d.storage_requirement as StorageRequirement,
      allergens: d.allergens || 'غير معروف / لم يتم التحقق',
      city: d.city,
      district: d.district,
      pickup_address: d.pickup_address,
      urgency: d.urgency as UrgencyLevel,
      status: d.status,
      lifecycle_status,
      is_expired,
      requests_count: reqCountByDonation.get(d.id) || 0,
      is_sample: d.is_sample === 1,
      created_at: d.created_at,
    };
    if (lifecycle_status === 'available' || lifecycle_status === 'partially_reserved') {
      const arr = rawOffersByDonor.get(d.donor_id) || [];
      arr.push(item);
      rawOffersByDonor.set(d.donor_id, arr);
    }
    return item;
  });

  const lifecycleOrder: Record<RescueOfferLifecycleStatus, number> = {
    available: 1,
    partially_reserved: 2,
    fully_reserved: 3,
    delivered_received: 4,
    expired: 5,
  };
  const offers = [...offersUnsorted].sort((a, b) => {
    const lDiff = lifecycleOrder[a.lifecycle_status] - lifecycleOrder[b.lifecycle_status];
    if (lDiff !== 0) return lDiff;
    if (a.is_sample !== b.is_sample) return a.is_sample ? 1 : -1;
    return b.id - a.id;
  });

  for (const est of establishmentsRaw) {
    const estOffers = rawOffersByDonor.get(est.id) || [];
    est.active_offers = estOffers;
    est.active_offers_count = estOffers.length;
  }

  const topRated = [...establishmentsRaw].sort((a, b) => {
    if (b.emoji_summary.excellent_count !== a.emoji_summary.excellent_count) {
      return b.emoji_summary.excellent_count - a.emoji_summary.excellent_count;
    }
    if (b.emoji_summary.total_evaluations !== a.emoji_summary.total_evaluations) {
      return b.emoji_summary.total_evaluations - a.emoji_summary.total_evaluations;
    }
    if (b.total_meals_rescued !== a.total_meals_rescued) {
      return b.total_meals_rescued - a.total_meals_rescued;
    }
    return a.id - b.id;
  });

  topRated.forEach((est, idx) => {
    est.rank = idx + 1;
  });

  let requests: RescueRequestOrderItem[] = [];
  if (currentUser && ['beneficiary', 'donor', 'admin'].includes(currentUser.role)) {
    let reqSql = `
      SELECT r.id as request_id, r.donation_id, r.beneficiary_id, r.requested_meals,
             r.needs_volunteer, r.notes, r.status as request_status, r.created_at,
             d.donor_id, d.food_name, d.food_name_ar, d.photo_url, d.category, d.rescue_type,
             d.storage_requirement, d.allergens, d.validity_label, d.city, d.district,
             d.pickup_address, d.pickup_deadline, d.status as donation_status,
             d.available_meals as donation_available_meals, d.quantity_meals as donation_quantity_meals,
             dn.organization_name as donor_name, dn.organization_name_ar as donor_name_ar,
             bn.organization_name as beneficiary_name, bn.organization_name_ar as beneficiary_name_ar,
             o.id as order_id, o.order_code, o.status as order_status, o.verification_pin,
             o.donor_delivered_at, o.beneficiary_received_at, o.updated_at
      FROM donation_requests r
      JOIN donations d ON r.donation_id = d.id
      JOIN users dn ON d.donor_id = dn.id
      JOIN users bn ON r.beneficiary_id = bn.id
      LEFT JOIN orders o ON o.request_id = r.id
      WHERE 1=1
    `;
    const reqParams: any[] = [];
    if (currentUser.role === 'beneficiary') {
      reqSql += ' AND r.beneficiary_id = ?';
      reqParams.push(currentUser.id);
    } else if (currentUser.role === 'donor') {
      reqSql += ' AND d.donor_id = ?';
      reqParams.push(currentUser.id);
    }
    reqSql += ' ORDER BY r.id DESC';

    const reqRows = db.prepare(reqSql).all(...reqParams) as any[];
    requests = reqRows.map((row) => {
      const ev = row.order_id ? evalByOrderId.get(row.order_id) || null : null;
      const dOrders = ordersByDonationId.get(row.donation_id) || [];
      const { lifecycle_status } = resolveRescueOfferLifecycleStatus(
        {
          status: row.donation_status,
          available_meals: row.donation_available_meals,
          quantity_meals: row.donation_quantity_meals,
          pickup_deadline: row.pickup_deadline,
        },
        dOrders
      );
      const donorDelivered = Boolean(row.donor_delivered_at && String(row.donor_delivered_at).trim());
      const beneficiaryReceived = Boolean(row.beneficiary_received_at && String(row.beneficiary_received_at).trim());
      const bothConfirmed = row.order_status === 'completed' || (donorDelivered && beneficiaryReceived);

      return {
        request_id: row.request_id,
        donation_id: row.donation_id,
        donor_id: row.donor_id,
        donor_name: row.donor_name,
        donor_name_ar: row.donor_name_ar,
        establishment_kind: inferEstablishmentKind(row.donor_name || '', row.donor_name_ar || ''),
        beneficiary_id: row.beneficiary_id,
        beneficiary_name: row.beneficiary_name,
        beneficiary_name_ar: row.beneficiary_name_ar,
        food_name: row.food_name,
        food_name_ar: row.food_name_ar,
        photo_url: row.photo_url,
        rescue_type: resolveRescueFoodType(row.rescue_type, row.category),
        storage_requirement: row.storage_requirement as StorageRequirement,
        allergens: row.allergens || 'غير معروف / لم يتم التحقق',
        validity_label: row.validity_label || 'صالح للاستلام قبل الموعد المحدد',
        city: row.city,
        district: row.district,
        pickup_address: row.pickup_address,
        pickup_deadline: row.pickup_deadline,
        offer_lifecycle_status: lifecycle_status,
        requested_meals: row.requested_meals,
        needs_volunteer: row.needs_volunteer === 1,
        notes: row.notes || '',
        request_status: row.request_status,
        order_id: row.order_id ?? null,
        order_code: row.order_code ?? null,
        order_status: (row.order_status as OrderStatus) ?? null,
        donor_delivered: donorDelivered,
        donor_delivered_at: row.donor_delivered_at || '',
        beneficiary_received: beneficiaryReceived,
        beneficiary_received_at: row.beneficiary_received_at || '',
        both_confirmed: bothConfirmed,
        verification_pin: row.verification_pin ?? null,
        receipt_confirmed: bothConfirmed,
        evaluated: Boolean(ev),
        evaluation: ev,
        created_at: row.created_at,
        updated_at: row.updated_at || row.created_at,
      };
    });
  }

  const totalMealsRescued = establishmentsRaw.reduce((acc, e) => acc + e.total_meals_rescued, 0);
  const activeOffersCount = offers.filter(
    (o) => o.lifecycle_status === 'available' || o.lifecycle_status === 'partially_reserved'
  ).length;

  const payload: RescueHubResponse = {
    is_demo_environment: true,
    offers,
    establishments: establishmentsRaw,
    top_rated: topRated,
    requests,
    summary: {
      active_offers_count: activeOffersCount,
      participating_establishments_count: establishmentsRaw.length,
      total_meals_rescued: totalMealsRescued,
      total_evaluations_count: evaluations.length,
    },
  };

  res.json(payload);
});

app.post('/api/rescue/offers', requireAuth, requireRole('donor'), (req: AuthedRequest, res) => {
  if (req.user!.verification_status !== 'verified') {
    return res.status(403).json({
      error: 'يجب أن تكون المنشأة موثقة قبل نشر عروض الفائض الغذائي.',
    });
  }

  const {
    food_name_ar,
    food_name,
    rescue_type,
    quantity_meals,
    city,
    district,
    pickup_address,
    prepared_at,
    pickup_deadline,
    validity_label,
    storage_requirement,
    packaging_details,
    description_ar,
    allergens,
    allergens_unknown,
    photo_url,
    safety_confirmed,
  } = req.body || {};

  const cleanTitleAr = typeof food_name_ar === 'string' ? food_name_ar.trim().slice(0, 140) : '';
  const cleanTitleEn = typeof food_name === 'string' && food_name.trim() ? food_name.trim().slice(0, 140) : cleanTitleAr;
  if (!cleanTitleAr && !cleanTitleEn) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الطعام أو وصف الفائض الغذائي.' });
  }

  const cleanRescueType = resolveRescueFoodType(rescue_type);
  const mappedCategory = mapRescueTypeToCategory(cleanRescueType);
  const qty = Math.floor(Number(quantity_meals));
  if (!Number.isFinite(qty) || qty < 1 || qty > 5000) {
    return res.status(400).json({ error: 'يرجى إدخال كمية صالحة بين ١ و ٥٠٠٠.' });
  }

  const targetCity = typeof city === 'string' && CITY_COORDS[city] ? city : req.user!.city;
  const coords = CITY_COORDS[targetCity] || CITY_COORDS.Riyadh;
  const cleanDistrict = typeof district === 'string' && district.trim() ? district.trim().slice(0, 80) : req.user!.district;
  const cleanAddress =
    typeof pickup_address === 'string' && pickup_address.trim()
      ? pickup_address.trim().slice(0, 180)
      : `${cleanDistrict}، ${targetCity}`;

  const cleanStorage: StorageRequirement = ['hot', 'chilled', 'frozen', 'ambient'].includes(storage_requirement)
    ? (storage_requirement as StorageRequirement)
    : 'ambient';

  let cleanPreparedAt = new Date().toISOString();
  if (typeof prepared_at === 'string' && prepared_at.trim()) {
    const parsedPrep = Date.parse(prepared_at.trim());
    if (!Number.isFinite(parsedPrep)) {
      return res.status(400).json({ error: 'تاريخ ووقت التحضير غير صالح.' });
    }
    cleanPreparedAt = new Date(parsedPrep).toISOString();
  }

  let cleanDeadline = new Date(Date.now() + 6 * 3600 * 1000).toISOString();
  if (typeof pickup_deadline === 'string' && pickup_deadline.trim()) {
    const parsedDead = Date.parse(pickup_deadline.trim());
    if (!Number.isFinite(parsedDead) || parsedDead <= Date.now()) {
      return res.status(400).json({
        error: 'يجب أن يكون آخر موعد آمن للاستلام في المستقبل.',
      });
    }
    cleanDeadline = new Date(parsedDead).toISOString();
  }

  const cleanValidity =
    typeof validity_label === 'string' && validity_label.trim()
      ? validity_label.trim().slice(0, 160)
      : 'صالح للاستلام وفق شروط الحفظ المحددة';

  let cleanAllergens = 'غير معروف / لم يتم التحقق';
  if (allergens_unknown) {
    cleanAllergens = 'غير معروف / لم يتم التحقق';
  } else if (Array.isArray(allergens)) {
    const filtered = allergens
      .map((a) => (typeof a === 'string' ? a.trim().slice(0, 60) : ''))
      .filter(Boolean);
    if (filtered.length > 0) {
      cleanAllergens = filtered.join('، ').slice(0, 240);
    }
  } else if (typeof allergens === 'string' && allergens.trim()) {
    cleanAllergens = allergens.trim().slice(0, 240);
  }

  if (!safety_confirmed) {
    return res.status(400).json({
      error: 'يرجى تأكيد سلامة الغذاء ونظافة التغليف وشروط الحفظ قبل النشر.',
    });
  }

  const safePhoto = isSafeRescuePhotoUrl(photo_url) || defaultRescuePhotoForType(cleanRescueType);
  const cleanDescAr =
    typeof description_ar === 'string' && description_ar.trim()
      ? description_ar.trim().slice(0, 400)
      : 'فائض غذائي نظيف ومغلف بعناية وفق شروط الحفظ والسلامة المعتمدة.';
  const cleanPackaging =
    typeof packaging_details === 'string' && packaging_details.trim()
      ? packaging_details.trim().slice(0, 160)
      : 'عبوات غذائية نظيفة ومحكمة الإغلاق';

  const info = db.prepare(`
    INSERT INTO donations (
      donor_id, food_name, food_name_ar, category, rescue_type, description, description_ar,
      quantity_meals, available_meals, estimated_weight_kg, photo_url, prepared_at,
      pickup_deadline, validity_label, packaging_details, storage_requirement, ingredients, allergens,
      city, district, pickup_address, lat, lng, urgency, safety_confirmed, notes, status, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'مكونات غذائية معلنة في الوصف', ?, ?, ?, ?, ?, ?, 'high', 1, 'منشور عبر قسم إنقاذ النعمة', 'active', 0)
  `).run(
    req.user!.id,
    cleanTitleEn || cleanTitleAr,
    cleanTitleAr || cleanTitleEn,
    mappedCategory,
    cleanRescueType,
    cleanDescAr,
    cleanDescAr,
    qty,
    qty,
    Math.round(qty * 0.42 * 10) / 10,
    safePhoto,
    cleanPreparedAt,
    cleanDeadline,
    cleanValidity,
    cleanPackaging,
    cleanStorage,
    cleanAllergens,
    targetCity,
    cleanDistrict,
    cleanAddress,
    coords.lat + (Math.random() - 0.5) * 0.02,
    coords.lng + (Math.random() - 0.5) * 0.02
  );

  const created = db.prepare('SELECT * FROM donations WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ offer: created });
});

app.post('/api/rescue/requests', requireAuth, requireRole('beneficiary'), (req: AuthedRequest, res) => {
  if (req.user!.verification_status !== 'verified') {
    return res.status(403).json({
      error: 'فقط الجمعيات والجهات المستفيدة الموثقة يمكنها تقديم طلب للحصول على الطعام.',
    });
  }

  const { donation_id, requested_meals, needs_volunteer, notes } = req.body || {};
  const donationId = Math.floor(Number(donation_id));
  const qty = Math.floor(Number(requested_meals));
  if (!Number.isFinite(donationId) || donationId <= 0 || !Number.isFinite(qty) || qty < 1) {
    return res.status(400).json({ error: 'يرجى تحديد العرض والكمية المطلوبة بشكل صحيح.' });
  }

  const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(donationId) as any;
  if (!donation || !['active', 'partially_allocated'].includes(donation.status)) {
    return res.status(404).json({ error: 'العرض الغذائي غير متاح حالياً.' });
  }

  const deadlineMs = Date.parse(donation.pickup_deadline);
  if (Number.isFinite(deadlineMs) && deadlineMs <= Date.now()) {
    if (donation.is_sample === 0) {
      db.prepare("UPDATE donations SET status = 'expired' WHERE id = ?").run(donation.id);
    }
    return res.status(400).json({
      error: 'انتهت مهلة الاستلام الآمن لهذا العرض ولا يمكن تقديم طلب عليه.',
    });
  }

  if (donation.available_meals < qty) {
    return res.status(400).json({ error: `الكمية المتبقية في العرض هي ${donation.available_meals} فقط.` });
  }

  const duplicate = db.prepare(`
    SELECT id FROM donation_requests
    WHERE donation_id = ? AND beneficiary_id = ? AND status IN ('pending', 'approved')
  `).get(donationId, req.user!.id);

  if (duplicate) {
    return res.status(409).json({
      error: 'لدى جمعيتكم طلب نشط أو موافق عليه مسبقاً لهذا العرض.',
    });
  }

  const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, 300) : '';
  const info = db.prepare(`
    INSERT INTO donation_requests (donation_id, beneficiary_id, requested_meals, needs_volunteer, notes, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run(donationId, req.user!.id, qty, needs_volunteer ? 1 : 0, cleanNotes);

  addNotification(
    donation.donor_id,
    'New Food Rescue Request',
    'طلب جمعية جديد في إنقاذ النعمة',
    `${req.user!.organization_name} requested ${qty} units from "${donation.food_name}".`,
    `قدمت ${req.user!.organization_name_ar} طلب استلام (${qty}) من "${donation.food_name_ar}".`,
    'request',
    'browse'
  );

  res.status(201).json({ request_id: info.lastInsertRowid });
});

app.post('/api/rescue/requests/:id/respond', requireAuth, requireRole('donor'), (req: AuthedRequest, res) => {
  const requestId = Math.floor(Number(req.params.id));
  const { decision } = req.body || {};
  if (!Number.isFinite(requestId) || requestId <= 0 || !['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ error: 'قرار غير صالح.' });
  }

  try {
    const result = db.transaction(() => {
      const request = db.prepare('SELECT * FROM donation_requests WHERE id = ?').get(requestId) as any;
      if (!request) throw { status: 404, message: 'لم يتم العثور على طلب الجمعية.' };
      if (request.status !== 'pending') throw { status: 400, message: 'تمت معالجة هذا الطلب مسبقاً.' };

      const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(request.donation_id) as any;
      if (!donation || donation.donor_id !== req.user!.id) {
        throw { status: 403, message: 'المنشأة مالكة العرض وحدها تملك صلاحية قبول أو رفض هذا الطلب.' };
      }

      if (decision === 'reject') {
        db.prepare("UPDATE donation_requests SET status = 'rejected' WHERE id = ?").run(request.id);
        addNotification(
          request.beneficiary_id,
          'Food Rescue Request Declined',
          'تم الاعتذار عن طلب إنقاذ النعمة',
          `Your request for ${donation.food_name} was declined.`,
          `اعتذرت المنشأة عن طلبكم لعرض "${donation.food_name_ar}".`,
          'request',
          'browse'
        );
        return { decision: 'reject', order_id: null };
      }

      const deadlineMs = Date.parse(donation.pickup_deadline);
      if (donation.status === 'expired' || (Number.isFinite(deadlineMs) && deadlineMs <= Date.now())) {
        throw { status: 400, message: 'انتهت مهلة الاستلام الآمن لهذا العرض ولا يمكن قبول الطلب.' };
      }

      const finalQty = request.requested_meals;
      if (donation.available_meals < finalQty) {
        throw {
          status: 409,
          message: `الكمية المتاحة حالياً (${donation.available_meals}) لا تكفي لتلبية الطلب (${finalQty}).`,
        };
      }

      const newAvailable = donation.available_meals - finalQty;
      const newStatus = newAvailable === 0 ? 'allocated' : 'partially_allocated';
      db.prepare('UPDATE donations SET available_meals = ?, status = ? WHERE id = ?').run(
        newAvailable,
        newStatus,
        donation.id
      );
      db.prepare("UPDATE donation_requests SET status = 'approved' WHERE id = ?").run(request.id);

      const beneficiary = db.prepare('SELECT * FROM users WHERE id = ?').get(request.beneficiary_id) as any;
      const orderCode = `RSC-2026-${2100 + request.id}${Math.floor(Math.random() * 90 + 10)}`;
      const qrToken = `NAMAA-RSC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const pin = String(Math.floor(100000 + Math.random() * 900000));
      const weightKg = Math.round(donation.estimated_weight_kg * (finalQty / Math.max(1, donation.quantity_meals)) * 10) / 10;

      const orderInfo = db.prepare(`
        INSERT INTO orders (
          order_code, donation_id, request_id, donor_id, beneficiary_id, volunteer_id,
          meals_count, weight_kg, needs_volunteer, status, qr_code_token, verification_pin,
          pickup_city, pickup_district, delivery_district, donor_delivered_at, beneficiary_received_at
        ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, 'awaiting_pickup', ?, ?, ?, ?, ?, '', '')
      `).run(
        orderCode,
        donation.id,
        request.id,
        donation.donor_id,
        request.beneficiary_id,
        finalQty,
        weightKg,
        request.needs_volunteer ? 1 : 0,
        qrToken,
        pin,
        donation.city,
        donation.district,
        beneficiary?.district || donation.district
      );

      const orderId = orderInfo.lastInsertRowid as number;
      db.prepare(`
        INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note)
        VALUES (?, 'awaiting_pickup', ?, 'donor', ?)
      `).run(orderId, req.user!.organization_name_ar || req.user!.organization_name, `وافقت المنشأة على حجز ${finalQty} وحدة، وجارٍ تنسيق التسليم والاستلام.`);

      addNotification(
        request.beneficiary_id,
        `Pickup Approved: ${orderCode}`,
        `تمت الموافقة وتنسيق الاستلام: ${orderCode}`,
        `${req.user!.organization_name} approved ${finalQty} units. Pickup PIN: ${pin}.`,
        `وافقت ${req.user!.organization_name_ar} على طلبكم (${finalQty}). رمز الاستلام: ${pin}.`,
        'order',
        'browse'
      );

      return { decision: 'approve', order_id: orderId, order_code: orderCode, available_meals: newAvailable };
    })();

    res.json({ ok: true, ...result });
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'تعذر معالجة الطلب.' });
  }
});

app.post('/api/rescue/orders/:id/confirm-delivery', requireAuth, requireRole('donor'), (req: AuthedRequest, res) => {
  const orderId = Math.floor(Number(req.params.id));
  if (!Number.isFinite(orderId) || orderId <= 0) {
    return res.status(400).json({ error: 'معرّف الطلب غير صالح.' });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
  if (!order) {
    return res.status(404).json({ error: 'لم يتم العثور على طلب التسليم.' });
  }
  if (order.donor_id !== req.user!.id) {
    return res.status(403).json({ error: 'المنشأة مالكة العرض وحدها تملك صلاحية تأكيد تسليم الطعام.' });
  }
  if (order.status === 'cancelled' || order.status === 'expired') {
    return res.status(400).json({ error: 'لا يمكن تأكيد تسليم طلب ملغي أو منتهي الصلاحية.' });
  }
  if (order.status === 'completed' || (order.donor_delivered_at && order.beneficiary_received_at)) {
    return res.json({ ok: true, status: 'completed', donor_delivered: true, both_confirmed: true });
  }

  const hasBeneficiaryConfirmed = Boolean(order.beneficiary_received_at && String(order.beneficiary_received_at).trim());
  const nextStatus: OrderStatus = hasBeneficiaryConfirmed ? 'completed' : 'delivered';

  db.transaction(() => {
    db.prepare(`
      UPDATE orders
      SET donor_delivered_at = COALESCE(NULLIF(donor_delivered_at, ''), datetime('now')),
          status = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(nextStatus, order.id);

    db.prepare(`
      INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note)
      VALUES (?, ?, ?, 'donor', ?)
    `).run(
      order.id,
      nextStatus,
      req.user!.organization_name_ar || req.user!.organization_name,
      hasBeneficiaryConfirmed
        ? 'أكدت المنشأة تسليم الطعام واكتمل توثيق الاستلام من الطرفين.'
        : 'أكدت المنشأة تسليم الطعام للجمعية، وبانتظار تأكيد الجمعية للاستلام.'
    );

    addNotification(
      order.beneficiary_id,
      `Establishment Confirmed Delivery: ${order.order_code}`,
      `أكدت المنشأة تسليم الطعام: ${order.order_code}`,
      `${req.user!.organization_name} confirmed handing over ${order.meals_count} units.`,
      hasBeneficiaryConfirmed
        ? `اكتمل تأكيد التسليم والاستلام للطلب ${order.order_code}، ويمكنكم الآن تقييم المنشأة.`
        : `أكدت ${req.user!.organization_name_ar} تسليم الطعام (${order.meals_count})؛ يرجى تأكيد الاستلام لإتمام العملية.`,
      'order',
      'browse'
    );
  })();

  res.json({
    ok: true,
    status: nextStatus,
    donor_delivered: true,
    both_confirmed: nextStatus === 'completed',
  });
});

app.post('/api/rescue/orders/:id/confirm-receipt', requireAuth, requireRole('beneficiary'), (req: AuthedRequest, res) => {
  const orderId = Math.floor(Number(req.params.id));
  if (!Number.isFinite(orderId) || orderId <= 0) {
    return res.status(400).json({ error: 'معرّف الطلب غير صالح.' });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
  if (!order) {
    return res.status(404).json({ error: 'لم يتم العثور على طلب الاستلام.' });
  }
  if (order.beneficiary_id !== req.user!.id) {
    return res.status(403).json({ error: 'الجمعية المستفيدة صاحبة الطلب وحدها تملك صلاحية تأكيد الاستلام.' });
  }
  if (order.status === 'cancelled' || order.status === 'expired') {
    return res.status(400).json({ error: 'لا يمكن تأكيد استلام طلب ملغي أو منتهي الصلاحية.' });
  }
  if (order.status === 'completed' || (order.donor_delivered_at && order.beneficiary_received_at)) {
    return res.json({ ok: true, already_confirmed: true, status: 'completed', beneficiary_received: true, both_confirmed: true });
  }

  const hasDonorConfirmed = Boolean(order.donor_delivered_at && String(order.donor_delivered_at).trim());
  const nextStatus: OrderStatus = hasDonorConfirmed ? 'completed' : 'picked_up';

  db.transaction(() => {
    db.prepare(`
      UPDATE orders
      SET beneficiary_received_at = COALESCE(NULLIF(beneficiary_received_at, ''), datetime('now')),
          status = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(nextStatus, order.id);

    db.prepare(`
      INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note)
      VALUES (?, ?, ?, 'beneficiary', ?)
    `).run(
      order.id,
      nextStatus,
      req.user!.organization_name_ar || req.user!.organization_name,
      hasDonorConfirmed
        ? 'أكدت الجمعية استلام الطعام فعلياً واكتملت العملية بتأكيد الطرفين.'
        : 'سجّلت الجمعية استلام الطعام، وبانتظار تأكيد المنشأة للتسليم لإغلاق العملية.'
    );

    addNotification(
      order.donor_id,
      `Food Receipt Confirmed: ${order.order_code}`,
      `أكدت الجمعية استلام الطعام: ${order.order_code}`,
      `${req.user!.organization_name} confirmed receipt of ${order.meals_count} units.`,
      hasDonorConfirmed
        ? `أكدت ${req.user!.organization_name_ar} استلام الطعام (${order.meals_count}) واكتملت العملية واحتُسب الأثر.`
        : `أكدت ${req.user!.organization_name_ar} استلام الطعام (${order.meals_count})؛ يرجى تأكيد التسليم من طرفكم لإتمام التوثيق.`,
      'order',
      'browse'
    );
  })();

  res.json({
    ok: true,
    status: nextStatus,
    beneficiary_received: true,
    both_confirmed: nextStatus === 'completed',
  });
});

app.post('/api/rescue/orders/:id/evaluate', requireAuth, requireRole('beneficiary'), (req: AuthedRequest, res) => {
  const orderId = Math.floor(Number(req.params.id));
  if (!Number.isFinite(orderId) || orderId <= 0) {
    return res.status(400).json({ error: 'معرّف الاستلام غير صالح.' });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
  if (!order) {
    return res.status(404).json({ error: 'لم يتم العثور على طلب الاستلام.' });
  }
  if (order.beneficiary_id !== req.user!.id) {
    return res.status(403).json({ error: 'الجمعية المستفيدة وحدها تستطيع تقييم المنشأة لهذا الاستلام.' });
  }
  if (order.status !== 'completed') {
    return res.status(400).json({
      error: 'لا يظهر التقييم ولا يُسمح به قبل تأكيد التسليم والاستلام من الطرفين.',
    });
  }

  const existingEval = db.prepare('SELECT id FROM rescue_evaluations WHERE order_id = ?').get(order.id);
  if (existingEval) {
    return res.status(409).json({
      error: 'تم تقييم المنشأة لهذا الاستلام مسبقاً، ولا يمكن تكرار التقييم لنفس العملية.',
    });
  }

  const { food_condition, packaging_quality, timeliness, quantity_match, thank_you_message } = req.body || {};

  if (
    !VALID_RESCUE_QUALITATIVE.includes(food_condition) ||
    !VALID_RESCUE_QUALITATIVE.includes(packaging_quality) ||
    !VALID_RESCUE_QUALITATIVE.includes(timeliness) ||
    !VALID_RESCUE_QUANTITY_MATCH.includes(quantity_match)
  ) {
    return res.status(400).json({
      error: 'يرجى الإجابة على جميع أسئلة التقييم الأربعة باختيار أحد الخيارات المحددة.',
    });
  }

  const qualToNum = (v: RescueQualitativeRating) => (v === 'excellent' ? 5 : v === 'good' ? 3 : 1);
  const matchToNum = (v: RescueQuantityMatch) => (v === 'yes' ? 5 : v === 'somewhat' ? 3 : 1);

  const cFood = qualToNum(food_condition);
  const cPack = qualToNum(packaging_quality);
  const cTime = qualToNum(timeliness);
  const cMatch = matchToNum(quantity_match);
  const overallStars = Math.round(((cFood + cPack + cTime + cMatch) / 4) * 100) / 100;
  const cleanThankYou = typeof thank_you_message === 'string' ? thank_you_message.trim().slice(0, 500) : '';

  try {
    const info = db.prepare(`
      INSERT INTO rescue_evaluations (
        order_id, donation_id, beneficiary_id, donor_id,
        food_condition, packaging_quality, timeliness, quantity_match, thank_you_message,
        food_quality_stars, hygiene_safety_stars, packaging_stars, punctuality_stars, accuracy_stars,
        overall_stars, comment, is_sample, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, datetime('now'))
    `).run(
      order.id,
      order.donation_id,
      req.user!.id,
      order.donor_id,
      food_condition,
      packaging_quality,
      timeliness,
      quantity_match,
      cleanThankYou,
      cFood,
      cFood,
      cPack,
      cTime,
      cMatch,
      overallStars,
      cleanThankYou
    );

    const condAr =
      food_condition === 'excellent'
        ? '😍 ممتاز'
        : food_condition === 'good'
        ? '🙂 جيد'
        : '😕 يحتاج إلى تحسين';

    addNotification(
      order.donor_id,
      `New Charity Feedback for ${order.order_code}`,
      `تقييم ورسالة شكر جديدة من الجمعية للطلب ${order.order_code}`,
      `${req.user!.organization_name} submitted post-receipt feedback.`,
      `قيّمت ${req.user!.organization_name_ar} حالة الطعام (${condAr})${cleanThankYou ? ` وأرفقت رسالة: «${cleanThankYou}»` : '.'}`,
      'rating',
      `browse:establishment-${order.donor_id}`
    );

    res.status(201).json({
      id: info.lastInsertRowid,
      order_id: order.id,
      food_condition,
      packaging_quality,
      timeliness,
      quantity_match,
      thank_you_message: cleanThankYou,
    });
  } catch {
    return res.status(409).json({
      error: 'تم تقييم هذا الاستلام مسبقاً ولا يمكن تكرار التقييم.',
    });
  }
});

// ---------- RESCUE OPPORTUNITY (فرصة إنقاذ) ----------

const RESCUE_OPP_BENEFICIARY_TYPES: RescueOpportunityBeneficiaryType[] = [
  'charity',
  'food_bank',
  'community_kitchen',
  'sanitation_supervisor',
];

const RESCUE_OPPORTUNITY_ESCALATION_MINUTES = 30;
const EXPIRED_SAMPLE_DONATION_IDS_FOR_DEMO = new Set<number>([13, 14]);

function inferVerifiedOrgCategory(orgNameEn: string, orgNameAr: string): RescueOpportunityBeneficiaryType {
  const combined = `${orgNameEn} ${orgNameAr}`.toLowerCase();
  if (combined.includes('kitchen') || combined.includes('مطبخ')) return 'community_kitchen';
  if (combined.includes('bank') || combined.includes('بنك')) return 'food_bank';
  if (combined.includes('نظافة') || combined.includes('sanitation')) return 'sanitation_supervisor';
  return 'charity';
}

function syncAndExpireRescueOpportunities() {
  const nowMs = Date.now();

  db.transaction(() => {
    const candidateDonations = db.prepare(`
      SELECT d.id, d.available_meals, d.pickup_deadline, d.created_at, d.is_sample, d.status
      FROM donations d
      JOIN users u ON d.donor_id = u.id
      WHERE d.safety_confirmed = 1
        AND u.verification_status = 'verified'
        AND d.status IN ('active', 'partially_allocated', 'expired')
        AND d.available_meals > 0
        AND NOT EXISTS (
          SELECT 1 FROM rescue_opportunities ro WHERE ro.donation_id = d.id
        )
        AND NOT EXISTS (
          SELECT 1 FROM donation_requests dr
          WHERE dr.donation_id = d.id AND dr.status = 'pending'
        )
    `).all() as {
      id: number;
      available_meals: number;
      pickup_deadline: string;
      created_at: string;
      is_sample: number;
      status: string;
    }[];

    const insOpp = db.prepare(`
      INSERT INTO rescue_opportunities (
        donation_id, status, initial_opportunity_meals, rescued_meals, safe_until, entered_at, updated_at
      ) VALUES (?, ?, ?, 0, ?, datetime('now'), datetime('now'))
    `);

    for (const d of candidateDonations) {
      const createdNorm = d.created_at.includes('T') ? d.created_at : `${d.created_at.replace(' ', 'T')}Z`;
      const createdMs = Date.parse(createdNorm);
      const deadlineMs = Date.parse(d.pickup_deadline);
      const elapsedMinutes = Number.isFinite(createdMs) ? (nowMs - createdMs) / 60_000 : 999;
      const hoursLeft = Number.isFinite(deadlineMs) ? (deadlineMs - nowMs) / 3_600_000 : 0;

      const qualifies =
        d.is_sample === 1 ||
        elapsedMinutes >= RESCUE_OPPORTUNITY_ESCALATION_MINUTES ||
        hoursLeft <= 6;

      if (!qualifies) continue;

      let safeUntil = d.pickup_deadline;
      if (d.is_sample === 1 && Number.isFinite(deadlineMs) && deadlineMs <= nowMs) {
        if (!EXPIRED_SAMPLE_DONATION_IDS_FOR_DEMO.has(d.id)) {
          const offsetHours = (d.id % 5) + 2;
          safeUntil = new Date(nowMs + offsetHours * 3_600_000).toISOString();
        }
      }

      const initialStatus: RescueOpportunityStatus =
        Number.isFinite(Date.parse(safeUntil)) && Date.parse(safeUntil) <= nowMs
          ? 'failed'
          : 'needs_rescue';

      insOpp.run(d.id, initialStatus, d.available_meals, safeUntil);
    }

    // Expire open opportunities whose safe_until window has passed
    const openOpps = db.prepare(`
      SELECT ro.id, ro.donation_id, ro.safe_until, ro.rescued_meals, ro.status, d.is_sample
      FROM rescue_opportunities ro
      JOIN donations d ON ro.donation_id = d.id
      WHERE ro.status NOT IN ('rescued', 'failed')
    `).all() as {
      id: number;
      donation_id: number;
      safe_until: string;
      rescued_meals: number;
      status: RescueOpportunityStatus;
      is_sample: number;
    }[];

    const closeOppStmt = db.prepare(`
      UPDATE rescue_opportunities
      SET status = ?, closed_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `);
    const expireReqsStmt = db.prepare(`
      UPDATE rescue_opportunity_requests
      SET status = 'expired'
      WHERE opportunity_id = ? AND status IN ('pending', 'approved')
    `);
    const expireDonationStmt = db.prepare(`
      UPDATE donations SET status = 'expired'
      WHERE id = ? AND is_sample = 0 AND status IN ('active', 'partially_allocated')
    `);

    for (const opp of openOpps) {
      const safeMs = Date.parse(opp.safe_until);
      if (Number.isFinite(safeMs) && safeMs <= nowMs) {
        const finalStatus: RescueOpportunityStatus = opp.rescued_meals > 0 ? 'rescued' : 'failed';
        closeOppStmt.run(finalStatus, opp.id);
        expireReqsStmt.run(opp.id);
        if (opp.is_sample === 0 && finalStatus === 'failed') {
          expireDonationStmt.run(opp.donation_id);
        }
      }
    }
  })();
}

function buildRescueOpportunityHub(): RescueOpportunityHubResponse {
  syncAndExpireRescueOpportunities();

  const oppRows = db.prepare(`
    SELECT ro.*,
           d.donor_id, d.food_name, d.food_name_ar, d.category, d.rescue_type,
           d.quantity_meals, d.available_meals, d.photo_url,
           d.city, d.district, d.pickup_address, d.pickup_deadline,
           d.validity_label, d.allergens, d.storage_requirement, d.packaging_details,
           d.is_sample,
           u.organization_name as donor_name_en,
           u.organization_name_ar as donor_name_ar,
           u.phone as donor_phone
    FROM rescue_opportunities ro
    JOIN donations d ON ro.donation_id = d.id
    JOIN users u ON d.donor_id = u.id
    ORDER BY
      CASE ro.status
        WHEN 'request_submitted' THEN 1
        WHEN 'needs_rescue' THEN 2
        WHEN 'notifications_sent' THEN 3
        WHEN 'awaiting_beneficiary' THEN 4
        WHEN 'rescued' THEN 5
        WHEN 'failed' THEN 6
      END ASC,
      ro.safe_until ASC,
      ro.id DESC
  `).all() as any[];

  const alertRows = db.prepare(`
    SELECT a.*,
           u.organization_name as recipient_name_en,
           u.organization_name_ar as recipient_name_ar,
           u.city as recipient_city
    FROM rescue_opportunity_alerts a
    JOIN users u ON a.recipient_user_id = u.id
    ORDER BY a.id DESC
  `).all() as any[];

  const reqRows = db.prepare(`
    SELECT r.*,
           u.organization_name as beneficiary_name_en,
           u.organization_name_ar as beneficiary_name_ar,
           u.city as beneficiary_city
    FROM rescue_opportunity_requests r
    JOIN users u ON r.beneficiary_id = u.id
    ORDER BY r.id DESC
  `).all() as any[];

  const alertsByOpp = new Map<number, RescueOpportunityAlert[]>();
  for (const a of alertRows) {
    const arr = alertsByOpp.get(a.opportunity_id) || [];
    arr.push({
      id: a.id,
      opportunity_id: a.opportunity_id,
      recipient_user_id: a.recipient_user_id,
      recipient_name_en: a.recipient_name_en,
      recipient_name_ar: a.recipient_name_ar,
      recipient_city: a.recipient_city,
      recipient_category: a.recipient_category,
      scope: a.scope,
      distance_km: Number(a.distance_km || 0),
      delivery_channel: a.delivery_channel,
      message_ar: a.message_ar,
      created_at: a.created_at,
    });
    alertsByOpp.set(a.opportunity_id, arr);
  }

  const reqsByOpp = new Map<number, RescueOpportunityRequest[]>();
  for (const r of reqRows) {
    const arr = reqsByOpp.get(r.opportunity_id) || [];
    arr.push({
      id: r.id,
      opportunity_id: r.opportunity_id,
      donation_id: r.donation_id,
      beneficiary_id: r.beneficiary_id,
      beneficiary_name_en: r.beneficiary_name_en,
      beneficiary_name_ar: r.beneficiary_name_ar,
      beneficiary_city: r.beneficiary_city,
      beneficiary_type: r.beneficiary_type,
      operator_reference: r.operator_reference || '',
      requested_meals: r.requested_meals,
      notes: r.notes || '',
      status: r.status,
      pickup_pin: r.pickup_pin || '',
      approved_at: r.approved_at || '',
      received_at: r.received_at || '',
      created_at: r.created_at,
    });
    reqsByOpp.set(r.opportunity_id, arr);
  }

  const opportunities: RescueOpportunityItem[] = oppRows.map((row) => ({
    id: row.id,
    donation_id: row.donation_id,
    donor_id: row.donor_id,
    donor_name_en: row.donor_name_en,
    donor_name_ar: row.donor_name_ar,
    donor_phone: row.donor_phone || '',
    food_name: row.food_name,
    food_name_ar: row.food_name_ar,
    rescue_type: resolveRescueFoodType(row.rescue_type, row.category),
    category: row.category as FoodCategory,
    quantity_meals: row.quantity_meals,
    available_meals: row.available_meals,
    initial_opportunity_meals: row.initial_opportunity_meals,
    rescued_meals: row.rescued_meals,
    photo_url: row.photo_url,
    city: row.city,
    district: row.district,
    pickup_address: row.pickup_address,
    pickup_deadline: row.pickup_deadline,
    safe_until: row.safe_until,
    validity_label: row.validity_label || 'صالح للاستلام قبل انتهاء الوقت الآمن',
    allergens: row.allergens || 'غير محدد',
    storage_requirement: row.storage_requirement as StorageRequirement,
    packaging_details: row.packaging_details || '',
    status: row.status as RescueOpportunityStatus,
    expanded_radius_km: Number(row.expanded_radius_km || 0),
    alerts_sent_count: Number(row.alerts_sent_count || 0),
    last_alert_at: row.last_alert_at || '',
    safety_adjustment_note: row.safety_adjustment_note || '',
    is_sample: row.is_sample === 1,
    entered_at: row.entered_at,
    closed_at: row.closed_at || '',
    alerts: alertsByOpp.get(row.id) || [],
    requests: reqsByOpp.get(row.id) || [],
  }));

  const totalEnteredMeals = opportunities.reduce((sum, o) => sum + o.initial_opportunity_meals, 0);
  const totalRescuedMeals = opportunities.reduce((sum, o) => sum + o.rescued_meals, 0);
  const failedCount = opportunities.filter((o) => o.status === 'failed').length;
  const rescuedCount = opportunities.filter((o) => o.status === 'rescued').length;
  const activeCount = opportunities.filter((o) => o.status !== 'rescued' && o.status !== 'failed').length;
  const rescueSuccessRate =
    totalEnteredMeals > 0 ? Math.round((totalRescuedMeals / totalEnteredMeals) * 100) : 0;

  return {
    is_demo_environment: true,
    escalation_rule_minutes: RESCUE_OPPORTUNITY_ESCALATION_MINUTES,
    notifications_transport_mode: 'in_app_demo_only',
    opportunities,
    stats: {
      total_entered_meals: totalEnteredMeals,
      total_rescued_meals: totalRescuedMeals,
      failed_opportunities_count: failedCount,
      rescued_opportunities_count: rescuedCount,
      active_opportunities_count: activeCount,
      rescue_success_rate: rescueSuccessRate,
    },
  };
}

app.get('/api/rescue-opportunities/hub', (_req, res) => {
  res.json(buildRescueOpportunityHub());
});

app.post('/api/rescue-opportunities/:id/dispatch-alerts', requireAuth, requireRole('donor', 'admin'), (req: AuthedRequest, res) => {
  const oppId = Math.floor(Number(req.params.id));
  if (!Number.isFinite(oppId) || oppId <= 0) {
    return res.status(400).json({ error: 'معرّف الفرصة غير صالح.' });
  }

  syncAndExpireRescueOpportunities();

  const opp = db.prepare(`
    SELECT ro.*, d.donor_id, d.food_name, d.food_name_ar, d.city, d.lat, d.lng, d.storage_requirement, d.available_meals
    FROM rescue_opportunities ro
    JOIN donations d ON ro.donation_id = d.id
    WHERE ro.id = ?
  `).get(oppId) as any;

  if (!opp) {
    return res.status(404).json({ error: 'لم يتم العثور على فرصة الإنقاذ المطلوبة.' });
  }
  if (req.user!.role !== 'admin' && opp.donor_id !== req.user!.id) {
    return res.status(403).json({ error: 'المنشأة مالكة العرض أو إدارة المنصة فقط يمكنها إرسال التنبيهات.' });
  }
  if (opp.status === 'rescued' || opp.status === 'failed' || Date.parse(opp.safe_until) <= Date.now()) {
    return res.status(400).json({ error: 'لا يمكن إرسال تنبيهات لفرصة مغلقة أو منتهية الوقت الآمن.' });
  }

  const expandNearby = Boolean(req.body?.expand_nearby);
  const remainingMinutes = Math.floor((Date.parse(opp.safe_until) - Date.now()) / 60_000);
  if (expandNearby) {
    if (remainingMinutes < 45) {
      return res.status(400).json({
        error: 'الوقت المتبقي للاستلام أقل من ٤٥ دقيقة ولا يسمح بتوسيع نطاق النقل بأمان.',
      });
    }
    if (opp.storage_requirement === 'hot' && remainingMinutes < 90) {
      return res.status(400).json({
        error: 'الوجبات الساخنة تتطلب استلامًا سريعًا ولا يُنصح بتوسيع النطاق خارج المدينة عند بقاء أقل من ٩٠ دقيقة.',
      });
    }
  }

  const verifiedBeneficiaries = db.prepare(`
    SELECT id, organization_name, organization_name_ar, city, lat, lng
    FROM users
    WHERE role = 'beneficiary' AND verification_status = 'verified'
    ORDER BY id ASC
  `).all() as any[];

  const matched: { user: any; scope: 'same_city' | 'nearby_expanded'; dist: number }[] = [];
  for (const ben of verifiedBeneficiaries) {
    const dist = haversineKm(opp.lat, opp.lng, ben.lat, ben.lng);
    if (ben.city === opp.city) {
      matched.push({ user: ben, scope: 'same_city', dist });
    } else if (expandNearby && dist <= 120) {
      matched.push({ user: ben, scope: 'nearby_expanded', dist });
    }
  }

  if (matched.length === 0 && expandNearby) {
    for (const ben of verifiedBeneficiaries) {
      const dist = haversineKm(opp.lat, opp.lng, ben.lat, ben.lng);
      matched.push({ user: ben, scope: 'nearby_expanded', dist });
    }
  }

  if (matched.length === 0) {
    return res.status(400).json({
      error: 'لا توجد جهات مستفيدة موثقة مطابقة في نفس المدينة حاليًا؛ يمكنك تفعيل خيار توسيع النطاق إلى المناطق القريبة إذا سمح الوقت.',
    });
  }

  const nextStatus: RescueOpportunityStatus =
    opp.status === 'needs_rescue'
      ? 'notifications_sent'
      : opp.status === 'notifications_sent'
      ? 'awaiting_beneficiary'
      : opp.status;

  db.transaction(() => {
    const insAlert = db.prepare(`
      INSERT INTO rescue_opportunity_alerts (
        opportunity_id, recipient_user_id, recipient_category, scope, distance_km, delivery_channel, message_ar
      ) VALUES (?, ?, ?, ?, ?, 'in_app_demo', ?)
    `);

    for (const item of matched) {
      const cat = inferVerifiedOrgCategory(item.user.organization_name, item.user.organization_name_ar);
      const msgAr = `فرصة إنقاذ عاجلة (${opp.available_meals} متاحة): ${opp.food_name_ar} في ${opp.city}${item.scope === 'nearby_expanded' ? ` (نطاق موسّع ~${item.dist} كم)` : ''}.`;
      insAlert.run(opp.id, item.user.id, cat, item.scope, item.dist, msgAr);

      addNotification(
        item.user.id,
        'Urgent Food Rescue Opportunity',
        'تنبيه فرصة إنقاذ عاجلة',
        `${opp.available_meals} meals available for rescue: ${opp.food_name}.`,
        msgAr,
        'match',
        'rescue-opportunity'
      );
    }

    db.prepare(`
      UPDATE rescue_opportunities
      SET status = ?,
          alerts_sent_count = alerts_sent_count + ?,
          expanded_radius_km = CASE WHEN ? = 1 THEN 120 ELSE expanded_radius_km END,
          last_alert_at = datetime('now'),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(nextStatus, matched.length, expandNearby ? 1 : 0, opp.id);
  })();

  res.json({ ok: true, alerts_sent: matched.length, status: nextStatus });
});

app.post('/api/rescue-opportunities/:id/adjust', requireAuth, requireRole('donor', 'admin'), (req: AuthedRequest, res) => {
  const oppId = Math.floor(Number(req.params.id));
  if (!Number.isFinite(oppId) || oppId <= 0) {
    return res.status(400).json({ error: 'معرّف الفرصة غير صالح.' });
  }

  syncAndExpireRescueOpportunities();

  const opp = db.prepare(`
    SELECT ro.*, d.donor_id, d.quantity_meals, d.available_meals, d.storage_requirement
    FROM rescue_opportunities ro
    JOIN donations d ON ro.donation_id = d.id
    WHERE ro.id = ?
  `).get(oppId) as any;

  if (!opp) {
    return res.status(404).json({ error: 'لم يتم العثور على فرصة الإنقاذ.' });
  }
  if (req.user!.role !== 'admin' && opp.donor_id !== req.user!.id) {
    return res.status(403).json({ error: 'المنشأة مالكة العرض فقط يمكنها تعديل الكمية أو وقت الاستلام.' });
  }
  if (opp.status === 'rescued' || opp.status === 'failed') {
    return res.status(400).json({ error: 'لا يمكن تعديل فرصة مغلقة أو منتهية.' });
  }

  const { available_meals, safe_until, safety_verified, note } = req.body || {};
  if (!safety_verified) {
    return res.status(400).json({
      error: 'لا يُسمح بتعديل الكمية أو وقت الاستلام إلا بعد تأكيد المنشأة أن سلامة الطعام تسمح بذلك.',
    });
  }

  const nextQty = available_meals !== undefined ? Math.floor(Number(available_meals)) : opp.available_meals;
  if (!Number.isFinite(nextQty) || nextQty < 1 || nextQty > opp.quantity_meals) {
    return res.status(400).json({
      error: `يرجى تحديد كمية صالحة بين ١ و ${opp.quantity_meals}.`,
    });
  }

  let nextSafeUntil = opp.safe_until;
  if (typeof safe_until === 'string' && safe_until.trim()) {
    const parsed = Date.parse(safe_until);
    if (!Number.isFinite(parsed) || parsed <= Date.now()) {
      return res.status(400).json({ error: 'يجب أن يكون وقت الاستلام الآمن الجديد في المستقبل.' });
    }
    const maxExtendMs = opp.storage_requirement === 'hot' ? 2 * 3_600_000 : 12 * 3_600_000;
    if (parsed - Date.now() > 72 * 3_600_000 || (opp.storage_requirement === 'hot' && parsed - Date.parse(opp.safe_until) > maxExtendMs)) {
      return res.status(400).json({
        error: 'تمديد الوقت يتجاوز الحد الآمن لسلامة الطعام المخزن ساخنًا (الحد الأقصى ساعتان).',
      });
    }
    nextSafeUntil = new Date(parsed).toISOString();
  }

  const cleanNote = typeof note === 'string' ? note.trim().slice(0, 300) : '';
  const nextStatus: RescueOpportunityStatus =
    opp.status === 'notifications_sent' ? 'awaiting_beneficiary' : opp.status;

  db.transaction(() => {
    db.prepare('UPDATE donations SET available_meals = ?, pickup_deadline = ? WHERE id = ?').run(
      nextQty,
      nextSafeUntil,
      opp.donation_id
    );
    db.prepare(`
      UPDATE rescue_opportunities
      SET safe_until = ?,
          safety_adjustment_note = ?,
          status = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(nextSafeUntil, cleanNote || opp.safety_adjustment_note, nextStatus, opp.id);
  })();

  res.json({ ok: true, available_meals: nextQty, safe_until: nextSafeUntil, status: nextStatus });
});

app.post('/api/rescue-opportunities/:id/request', requireAuth, requireRole('beneficiary'), (req: AuthedRequest, res) => {
  if (req.user!.verification_status !== 'verified') {
    return res.status(403).json({
      error: 'فقط الجهات المستفيدة المعتمدة والموثقة يمكنها التقدم بطلب استلام الفائض.',
    });
  }

  const oppId = Math.floor(Number(req.params.id));
  if (!Number.isFinite(oppId) || oppId <= 0) {
    return res.status(400).json({ error: 'معرّف الفرصة غير صالح.' });
  }

  syncAndExpireRescueOpportunities();

  const opp = db.prepare(`
    SELECT ro.*, d.donor_id, d.available_meals, d.food_name, d.food_name_ar
    FROM rescue_opportunities ro
    JOIN donations d ON ro.donation_id = d.id
    WHERE ro.id = ?
  `).get(oppId) as any;

  if (!opp) {
    return res.status(404).json({ error: 'لم يتم العثور على فرصة الإنقاذ.' });
  }
  if (opp.status === 'failed' || opp.status === 'rescued' || Date.parse(opp.safe_until) <= Date.now()) {
    return res.status(400).json({
      error: 'تم إغلاق هذه الفرصة ولا يمكن طلبها بعد انتهاء الوقت الآمن أو اكتمال الإنقاذ.',
    });
  }
  if (opp.available_meals <= 0) {
    return res.status(400).json({ error: 'لم تعد هناك كمية متبقية متاحة في هذه الفرصة.' });
  }

  const { beneficiary_type, operator_reference, requested_meals, notes } = req.body || {};
  if (!RESCUE_OPP_BENEFICIARY_TYPES.includes(beneficiary_type)) {
    return res.status(400).json({ error: 'يرجى اختيار فئة جهة مستفيدة معتمدة صالحة.' });
  }

  const cleanRef = typeof operator_reference === 'string' ? operator_reference.trim().slice(0, 120) : '';
  if (beneficiary_type === 'sanitation_supervisor' && !cleanRef) {
    return res.status(400).json({
      error: 'يرجى إدخال اسم أو مرجع جهة التشغيل الموثقة التابع لها مشرف عمال النظافة.',
    });
  }

  const qty = Math.floor(Number(requested_meals));
  if (!Number.isFinite(qty) || qty < 1 || qty > opp.available_meals) {
    return res.status(400).json({
      error: `الكمية المطلوبة يجب أن تكون بين ١ و ${opp.available_meals} وجبة/عبوة متبقية.`,
    });
  }

  const dup = db.prepare(`
    SELECT id FROM rescue_opportunity_requests
    WHERE opportunity_id = ? AND beneficiary_id = ? AND status IN ('pending', 'approved')
  `).get(opp.id, req.user!.id);
  if (dup) {
    return res.status(409).json({
      error: 'لديكم طلب استلام نشط أو موافق عليه مسبقًا لهذه الفرصة؛ يُمنع الحجز المكرر.',
    });
  }

  const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, 300) : '';

  const reqId = db.transaction(() => {
    const info = db.prepare(`
      INSERT INTO rescue_opportunity_requests (
        opportunity_id, donation_id, beneficiary_id, beneficiary_type, operator_reference,
        requested_meals, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
    `).run(opp.id, opp.donation_id, req.user!.id, beneficiary_type, cleanRef, qty, cleanNotes);

    db.prepare(`
      UPDATE rescue_opportunities
      SET status = 'request_submitted', updated_at = datetime('now')
      WHERE id = ? AND status NOT IN ('rescued', 'failed')
    `).run(opp.id);

    addNotification(
      opp.donor_id,
      'Rescue Opportunity Pickup Request',
      'طلب استلام جديد في فرصة إنقاذ',
      `${req.user!.organization_name} requested ${qty} meals from rescue opportunity "${opp.food_name}".`,
      `قدمت ${req.user!.organization_name_ar} طلب استلام (${qty}) على فرصة الإنقاذ "${opp.food_name_ar}".`,
      'request',
      'rescue-opportunity'
    );

    return info.lastInsertRowid as number;
  })();

  res.status(201).json({ id: reqId, status: 'pending' });
});

app.post('/api/rescue-opportunities/requests/:reqId/respond', requireAuth, requireRole('donor', 'admin'), (req: AuthedRequest, res) => {
  const reqId = Math.floor(Number(req.params.reqId));
  const { decision } = req.body || {};
  if (!Number.isFinite(reqId) || reqId <= 0 || !['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ error: 'بيانات القرار غير صالحة.' });
  }

  syncAndExpireRescueOpportunities();

  try {
    const result = db.transaction(() => {
      const reqRow = db.prepare('SELECT * FROM rescue_opportunity_requests WHERE id = ?').get(reqId) as any;
      if (!reqRow) throw { status: 404, message: 'لم يتم العثور على طلب الاستلام.' };
      if (reqRow.status !== 'pending') throw { status: 400, message: 'تمت معالجة هذا الطلب مسبقًا.' };

      const opp = db.prepare('SELECT * FROM rescue_opportunities WHERE id = ?').get(reqRow.opportunity_id) as any;
      const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(reqRow.donation_id) as any;
      if (!opp || !donation) throw { status: 404, message: 'لم يتم العثور على بيانات العرض.' };

      if (req.user!.role !== 'admin' && donation.donor_id !== req.user!.id) {
        throw { status: 403, message: 'المنشأة مالكة العرض وحدها تملك صلاحية الموافقة أو الرفض.' };
      }
      if (opp.status === 'failed' || Date.parse(opp.safe_until) <= Date.now()) {
        throw { status: 400, message: 'انتهى الوقت الآمن لهذه الفرصة وأُغلقت تلقائيًا.' };
      }

      if (decision === 'reject') {
        db.prepare("UPDATE rescue_opportunity_requests SET status = 'rejected' WHERE id = ?").run(reqId);
        const remainingPending = db.prepare(
          "SELECT COUNT(*) as c FROM rescue_opportunity_requests WHERE opportunity_id = ? AND status IN ('pending', 'approved')"
        ).get(opp.id) as { c: number };
        if (remainingPending.c === 0 && opp.status === 'request_submitted') {
          db.prepare("UPDATE rescue_opportunities SET status = 'awaiting_beneficiary', updated_at = datetime('now') WHERE id = ?").run(opp.id);
        }
        addNotification(
          reqRow.beneficiary_id,
          'Rescue Opportunity Request Declined',
          'اعتذار عن طلب استلام فرصة إنقاذ',
          `Your rescue pickup request for ${donation.food_name} was declined.`,
          `اعتذرت المنشأة عن طلبكم لفرصة الإنقاذ "${donation.food_name_ar}".`,
          'request',
          'rescue-opportunity'
        );
        return { decision: 'reject', pickup_pin: '' };
      }

      if (donation.available_meals < reqRow.requested_meals) {
        throw {
          status: 409,
          message: `الكمية المتبقية (${donation.available_meals}) لا تكفي لتلبية هذا الطلب (${reqRow.requested_meals}).`,
        };
      }

      const newAvailable = donation.available_meals - reqRow.requested_meals;
      const newDonationStatus = newAvailable === 0 ? 'allocated' : 'partially_allocated';
      const pin = String(Math.floor(100000 + Math.random() * 900000));

      db.prepare('UPDATE donations SET available_meals = ?, status = ? WHERE id = ?').run(
        newAvailable,
        newDonationStatus,
        donation.id
      );

      db.prepare(`
        UPDATE rescue_opportunity_requests
        SET status = 'approved', pickup_pin = ?, approved_at = datetime('now')
        WHERE id = ?
      `).run(pin, reqId);

      // If no meals remain, decline competing pending requests on the same opportunity
      if (newAvailable === 0) {
        db.prepare(`
          UPDATE rescue_opportunity_requests
          SET status = 'rejected'
          WHERE opportunity_id = ? AND id != ? AND status = 'pending'
        `).run(opp.id, reqId);
      }

      db.prepare("UPDATE rescue_opportunities SET updated_at = datetime('now') WHERE id = ?").run(opp.id);

      addNotification(
        reqRow.beneficiary_id,
        'Rescue Opportunity Approved',
        'تمت الموافقة على طلب استلام فرصة الإنقاذ',
        `Establishment approved ${reqRow.requested_meals} meals. Pickup PIN: ${pin}.`,
        `وافقت المنشأة على طلبكم (${reqRow.requested_meals} وجبة/عبوة). رمز الاستلام: ${pin}. يرجى تأكيد الاستلام الفعلي عند الوصول.`,
        'order',
        'rescue-opportunity'
      );

      return { decision: 'approve', pickup_pin: pin, available_meals: newAvailable };
    })();

    res.json({ ok: true, ...result });
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'تعذر معالجة القرار.' });
  }
});

app.post('/api/rescue-opportunities/requests/:reqId/confirm-receipt', requireAuth, requireRole('beneficiary', 'admin'), (req: AuthedRequest, res) => {
  const reqId = Math.floor(Number(req.params.reqId));
  if (!Number.isFinite(reqId) || reqId <= 0) {
    return res.status(400).json({ error: 'معرّف الطلب غير صالح.' });
  }

  try {
    const result = db.transaction(() => {
      const reqRow = db.prepare('SELECT * FROM rescue_opportunity_requests WHERE id = ?').get(reqId) as any;
      if (!reqRow) throw { status: 404, message: 'لم يتم العثور على طلب الاستلام.' };
      if (req.user!.role !== 'admin' && reqRow.beneficiary_id !== req.user!.id) {
        throw { status: 403, message: 'الجهة المستفيدة صاحبة الطلب وحدها تملك صلاحية تأكيد الاستلام.' };
      }
      if (reqRow.status === 'received') {
        return { already_confirmed: true, opp_status: 'rescued' };
      }
      if (reqRow.status !== 'approved') {
        throw { status: 400, message: 'لا يمكن تأكيد الاستلام قبل موافقة المنشأة على الحجز.' };
      }

      const opp = db.prepare('SELECT * FROM rescue_opportunities WHERE id = ?').get(reqRow.opportunity_id) as any;
      const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(reqRow.donation_id) as any;
      if (!opp || !donation) throw { status: 404, message: 'لم يتم العثور على فرصة الإنقاذ.' };

      db.prepare(`
        UPDATE rescue_opportunity_requests
        SET status = 'received', received_at = datetime('now')
        WHERE id = ?
      `).run(reqId);

      const newRescuedMeals = opp.rescued_meals + reqRow.requested_meals;
      const remainingApproved = db.prepare(
        "SELECT COUNT(*) as c FROM rescue_opportunity_requests WHERE opportunity_id = ? AND status = 'approved'"
      ).get(opp.id) as { c: number };

      const shouldMarkRescued = donation.available_meals === 0 && remainingApproved.c === 0;
      const nextStatus: RescueOpportunityStatus = shouldMarkRescued ? 'rescued' : 'awaiting_beneficiary';

      db.prepare(`
        UPDATE rescue_opportunities
        SET rescued_meals = ?,
            status = ?,
            closed_at = CASE WHEN ? = 'rescued' THEN datetime('now') ELSE closed_at END,
            updated_at = datetime('now')
        WHERE id = ?
      `).run(newRescuedMeals, nextStatus, nextStatus, opp.id);

      addNotification(
        donation.donor_id,
        'Rescue Opportunity Receipt Confirmed',
        'تم تأكيد الاستلام الفعلي لفرصة الإنقاذ',
        `${req.user!.organization_name} confirmed receipt of ${reqRow.requested_meals} meals.`,
        `أكدت ${req.user!.organization_name_ar} استلام (${reqRow.requested_meals}) ضمن فرصة الإنقاذ، وتم احتسابها في الأثر.`,
        'order',
        'rescue-opportunity'
      );

      return { rescued_meals: newRescuedMeals, opp_status: nextStatus };
    })();

    res.json({ ok: true, ...result });
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'تعذر تأكيد الاستلام.' });
  }
});

// ---------- DONATION REQUESTS & ATOMIC SPLIT APPROVAL ----------

app.get('/api/requests', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  let sql = `
    SELECT r.*, d.food_name, d.food_name_ar, d.available_meals, d.quantity_meals, d.city,
           b.organization_name as beneficiary_name, b.organization_name_ar as beneficiary_name_ar,
           b.city as beneficiary_city, b.trust_score as beneficiary_score,
           dn.id as donor_id, dn.organization_name as donor_name, dn.organization_name_ar as donor_name_ar,
           (SELECT o.id FROM orders o WHERE o.request_id = r.id LIMIT 1) as order_id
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
  sql += ' ORDER BY r.created_at DESC';
  res.json({ requests: db.prepare(sql).all(...params) });
});

app.post('/api/requests', requireAuth, requireRole('beneficiary', 'admin'), (req: AuthedRequest, res) => {
  if (req.user!.role === 'beneficiary' && req.user!.verification_status !== 'verified') {
    return res.status(403).json({ error: 'Only verified beneficiary organizations can request donations.' });
  }
  const { donation_id, requested_meals, needs_volunteer, notes } = req.body;
  const qty = Math.max(1, Number(requested_meals));

  const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(donation_id) as any;
  if (!donation) return res.status(404).json({ error: 'Donation not found' });
  if (donation.available_meals < qty) {
    return res.status(400).json({ error: `Only ${donation.available_meals} meals are currently available.` });
  }

  // Prevent duplicate pending/approved reservation by same organization
  const duplicate = db.prepare(`
    SELECT id FROM donation_requests
    WHERE donation_id = ? AND beneficiary_id = ? AND status IN ('pending', 'approved')
  `).get(donation_id, req.user!.id);

  if (duplicate) {
    return res.status(409).json({
      error: 'Your organization already has an active request or reservation for this donation.',
    });
  }

  const info = db.prepare(`
    INSERT INTO donation_requests (donation_id, beneficiary_id, requested_meals, needs_volunteer, notes, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run(donation_id, req.user!.id, qty, needs_volunteer ? 1 : 0, notes || '');

  addNotification(
    donation.donor_id,
    'New Donation Request Received',
    'طلب استلام فائض جديد',
    `${req.user!.organization_name} requested ${qty} meals from "${donation.food_name}".`,
    `طلبت ${req.user!.organization_name_ar} عدد ${qty} وجبة من "${donation.food_name_ar}".`,
    'request',
    'requests'
  );

  const created = db.prepare('SELECT * FROM donation_requests WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ request: created });
});

app.post('/api/requests/:id/respond', requireAuth, requireRole('donor', 'admin'), (req: AuthedRequest, res) => {
  const { decision, approved_meals } = req.body;
  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ error: 'Invalid decision' });
  }

  try {
    const result = db.transaction(() => {
      const request = db.prepare('SELECT * FROM donation_requests WHERE id = ?').get(req.params.id) as any;
      if (!request) throw { status: 404, message: 'Request not found' };
      if (request.status !== 'pending') throw { status: 400, message: 'Request already processed' };

      const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(request.donation_id) as any;
      if (req.user!.role === 'donor' && donation.donor_id !== req.user!.id) {
        throw { status: 403, message: 'Not authorized to manage this donation request' };
      }

      if (decision === 'reject') {
        db.prepare("UPDATE donation_requests SET status = 'rejected' WHERE id = ?").run(request.id);
        addNotification(
          request.beneficiary_id,
          'Donation Request Declined',
          'تم الاعتذار عن طلب التبرع',
          `Your request for ${donation.food_name} could not be fulfilled.`,
          `لم تتم الموافقة على طلبكم لـ ${donation.food_name_ar}.`,
          'request',
          'requests'
        );
        return { status: 'rejected', order: null };
      }

      const finalMeals = Math.min(request.requested_meals, Number(approved_meals || request.requested_meals));
      if (finalMeals <= 0 || donation.available_meals < finalMeals) {
        throw {
          status: 409,
          message: `Insufficient remaining meals (${donation.available_meals} available).`,
        };
      }

      const newAvailable = donation.available_meals - finalMeals;
      const newDonationStatus = newAvailable === 0 ? 'allocated' : 'partially_allocated';

      db.prepare('UPDATE donations SET available_meals = ?, status = ? WHERE id = ?').run(
        newAvailable,
        newDonationStatus,
        donation.id
      );

      db.prepare("UPDATE donation_requests SET status = 'approved', requested_meals = ? WHERE id = ?").run(
        finalMeals,
        request.id
      );

      const beneficiary = db.prepare('SELECT * FROM users WHERE id = ?').get(request.beneficiary_id) as any;
      const donor = db.prepare('SELECT * FROM users WHERE id = ?').get(donation.donor_id) as any;

      const orderCode = `ORD-2026-${1050 + Number(request.id)}${Math.floor(Math.random() * 90 + 10)}`;
      const qrToken = `NAMAA-QR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const pin = String(Math.floor(100000 + Math.random() * 900000));
      const weightKg = Math.round((donation.estimated_weight_kg * (finalMeals / donation.quantity_meals)) * 10) / 10;

      const orderInfo = db.prepare(`
        INSERT INTO orders (
          order_code, donation_id, request_id, donor_id, beneficiary_id, volunteer_id,
          meals_count, weight_kg, needs_volunteer, status, qr_code_token, verification_pin,
          pickup_city, pickup_district, delivery_district
        ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        orderCode,
        donation.id,
        request.id,
        donation.donor_id,
        request.beneficiary_id,
        finalMeals,
        weightKg,
        request.needs_volunteer,
        request.needs_volunteer ? 'approved' : 'awaiting_pickup',
        qrToken,
        pin,
        donation.city,
        donation.district,
        beneficiary.district
      );

      const orderId = orderInfo.lastInsertRowid as number;
      db.prepare(`
        INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note)
        VALUES (?, 'approved', ?, 'donor', ?)
      `).run(
        orderId,
        donor.organization_name,
        `Approved ${finalMeals} meals (${newAvailable} meals remaining on listing).`
      );

      // Update matching daily need if exists
      const matchingNeed = db.prepare(`
        SELECT * FROM daily_needs WHERE beneficiary_id = ? AND status != 'fulfilled' ORDER BY id ASC LIMIT 1
      `).get(request.beneficiary_id) as any;
      if (matchingNeed) {
        const fulfilled = matchingNeed.meals_fulfilled + finalMeals;
        const needStatus = fulfilled >= matchingNeed.meals_needed ? 'fulfilled' : 'partially_met';
        db.prepare('UPDATE daily_needs SET meals_fulfilled = ?, status = ? WHERE id = ?').run(
          fulfilled,
          needStatus,
          matchingNeed.id
        );
      }

      addNotification(
        request.beneficiary_id,
        `Order ${orderCode} Approved!`,
        `تمت الموافقة على الطلب ${orderCode}!`,
        `${donor.organization_name} approved ${finalMeals} meals. Verification PIN: ${pin}.`,
        `وافق ${donor.organization_name_ar} على ${finalMeals} وجبة. رمز التحقق: ${pin}.`,
        'order',
        `orders:${orderId}`
      );

      if (request.needs_volunteer) {
        const volunteers = db
          .prepare("SELECT id FROM users WHERE role = 'volunteer' AND verification_status = 'verified' AND city = ?")
          .all(donation.city) as { id: number }[];
        for (const v of volunteers) {
          addNotification(
            v.id,
            `New Volunteer Delivery Task: ${orderCode}`,
            `مهمة توصيل جديدة: ${orderCode}`,
            `${finalMeals} meals from ${donation.district} to ${beneficiary.district} (${donation.city}).`,
            `${finalMeals} وجبة من ${donation.district} إلى ${beneficiary.district} (${donation.city}).`,
            'order',
            'volunteer-dashboard'
          );
        }
      }

      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      return { status: 'approved', order };
    })();

    res.json(result);
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'Failed to respond to request' });
  }
});

// ---------- ORDERS, VOLUNTEER TASKS & QR VERIFICATION ----------

app.get('/api/orders', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const { scope } = req.query;
  let sql = `
    SELECT o.*, d.food_name, d.food_name_ar, d.photo_url, d.storage_requirement, d.pickup_deadline,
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

  if (scope === 'available_tasks' && (user.role === 'volunteer' || user.role === 'admin')) {
    sql += " AND o.needs_volunteer = 1 AND o.volunteer_id IS NULL AND o.status IN ('approved', 'awaiting_pickup')";
  } else if (user.role === 'donor') {
    sql += ' AND o.donor_id = ?';
    params.push(user.id);
  } else if (user.role === 'beneficiary') {
    sql += ' AND o.beneficiary_id = ?';
    params.push(user.id);
  } else if (user.role === 'volunteer') {
    sql += ' AND o.volunteer_id = ?';
    params.push(user.id);
  }

  sql += ' ORDER BY o.updated_at DESC';
  const orders = db.prepare(sql).all(...params) as any[];

  const getTimeline = db.prepare('SELECT * FROM order_timeline WHERE order_id = ? ORDER BY id ASC');
  for (const ord of orders) {
    ord.timeline = getTimeline.all(ord.id);
  }

  res.json({ orders });
});

app.get('/api/orders/:id/qr', requireAuth, async (req: AuthedRequest, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as any;
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const payload = JSON.stringify({
    order_code: order.order_code,
    token: order.qr_code_token,
    pin: order.verification_pin,
  });
  const qrDataUrl = await QRCode.toDataURL(payload, { width: 240, margin: 1 });
  res.json({ qrDataUrl, token: order.qr_code_token, pin: order.verification_pin });
});

app.post('/api/orders/:id/accept-task', requireAuth, requireRole('volunteer', 'admin'), (req: AuthedRequest, res) => {
  if (req.user!.role === 'volunteer' && req.user!.verification_status !== 'verified') {
    return res.status(403).json({ error: 'Volunteer account must be verified to accept delivery tasks.' });
  }
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as any;
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (order.volunteer_id && order.volunteer_id !== req.user!.id) {
    return res.status(409).json({ error: 'This delivery task has already been claimed by another ambassador.' });
  }

  db.transaction(() => {
    db.prepare(`
      UPDATE orders SET volunteer_id = ?, status = 'awaiting_pickup', updated_at = datetime('now')
      WHERE id = ?
    `).run(req.user!.id, order.id);

    db.prepare(`
      INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note)
      VALUES (?, 'awaiting_pickup', ?, 'volunteer', ?)
    `).run(order.id, req.user!.name, `NAMAA Ambassador ${req.user!.name} accepted the delivery task.`);

    addNotification(
      order.donor_id,
      `Ambassador Assigned to ${order.order_code}`,
      `تم تعيين سفير نماء للطلب ${order.order_code}`,
      `${req.user!.name} is on the way for pickup.`,
      `السفير ${req.user!.name_ar} في طريقه للاستلام.`,
      'order',
      `orders:${order.id}`
    );
    addNotification(
      order.beneficiary_id,
      `Volunteer Assigned: ${order.order_code}`,
      `تم تعيين متطوع للتوصيل: ${order.order_code}`,
      `${req.user!.name} accepted delivery to ${order.delivery_district}.`,
      `قبل المتطوع ${req.user!.name_ar} مهمة التوصيل إلى ${order.delivery_district}.`,
      'order',
      `orders:${order.id}`
    );
  })();

  res.json({ success: true });
});

app.post('/api/orders/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const { status, note } = req.body;
  const allowedStatuses = [
    'awaiting_pickup',
    'picked_up',
    'in_transit',
    'delivered',
    'completed',
    'cancelled',
    'expired',
  ];
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status transition' });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as any;
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const user = req.user!;
  const isParticipant =
    user.role === 'admin' ||
    order.donor_id === user.id ||
    order.beneficiary_id === user.id ||
    order.volunteer_id === user.id;

  if (!isParticipant) return res.status(403).json({ error: 'Access denied to this order' });

  db.transaction(() => {
    db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, order.id);
    db.prepare(`
      INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note)
      VALUES (?, ?, ?, ?, ?)
    `).run(order.id, status, user.organization_name || user.name, user.role, note || `Status updated to ${status}`);

    if (status === 'completed' && order.volunteer_id) {
      db.prepare('UPDATE users SET points = points + 50 WHERE id = ?').run(order.volunteer_id);
    }

    const targets = [order.donor_id, order.beneficiary_id, order.volunteer_id].filter(
      (id): id is number => Boolean(id) && id !== user.id
    );
    for (const t of targets) {
      addNotification(
        t,
        `Order ${order.order_code}: ${status.replace('_', ' ')}`,
        `تحديث الطلب ${order.order_code}`,
        note || `Order status updated to ${status.replace('_', ' ')}.`,
        note || `تم تحديث حالة الطلب إلى ${status}.`,
        'order',
        `orders:${order.id}`
      );
    }
  })();

  res.json({ success: true });
});

app.post('/api/orders/:id/verify-qr', requireAuth, (req: AuthedRequest, res) => {
  const { code } = req.body;
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as any;
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const normalized = String(code || '').trim().toUpperCase();
  if (normalized !== order.qr_code_token.toUpperCase() && normalized !== order.verification_pin) {
    return res.status(400).json({ error: 'Verification code or QR token does not match this order.' });
  }

  db.transaction(() => {
    db.prepare("UPDATE orders SET status = 'completed', updated_at = datetime('now') WHERE id = ?").run(order.id);
    db.prepare(`
      INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note)
      VALUES (?, 'completed', ?, ?, ?)
    `).run(
      order.id,
      req.user!.organization_name || req.user!.name,
      req.user!.role,
      `Delivery confirmed via QR / PIN verification (${order.order_code}).`
    );

    if (order.volunteer_id) {
      db.prepare('UPDATE users SET points = points + 50 WHERE id = ?').run(order.volunteer_id);
      addNotification(
        order.volunteer_id,
        `Delivery Verified (+50 Points): ${order.order_code}`,
        `تم تأكيد التسليم (+٥٠ نقطة): ${order.order_code}`,
        `Beneficiary confirmed receipt via QR code. Thank you for rescuing ${order.meals_count} meals!`,
        `تم تأكيد الاستلام عبر رمز QR. شكراً لمساهمتك في إنقاذ ${order.meals_count} وجبة!`,
        'order',
        `orders:${order.id}`
      );
    }

    addNotification(
      order.donor_id,
      `Impact Recorded: ${order.meals_count} Meals Rescued`,
      `تم توثيق الأثر: إنقاذ ${order.meals_count} وجبة`,
      `Order ${order.order_code} is completed. You can now submit your NAMAA Trust Score review.`,
      `اكتمل الطلب ${order.order_code}. يمكنك الآن تقييم التجربة في رصيد نماء.`,
      'rating',
      'trust-score'
    );
  })();

  res.json({ success: true, status: 'completed' });
});

// ---------- IN-PLATFORM CHAT ----------

app.get('/api/chats', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  let sql = `
    SELECT o.id as order_id, o.order_code, o.status, o.meals_count,
           d.food_name, d.food_name_ar,
           dn.organization_name as donor_name, dn.organization_name_ar as donor_name_ar,
           bn.organization_name as beneficiary_name, bn.organization_name_ar as beneficiary_name_ar,
           vl.name as volunteer_name, vl.name_ar as volunteer_name_ar,
           (SELECT m.message FROM chat_messages m WHERE m.order_id = o.id ORDER BY m.id DESC LIMIT 1) as last_message,
           (SELECT m.created_at FROM chat_messages m WHERE m.order_id = o.id ORDER BY m.id DESC LIMIT 1) as last_message_at,
           (SELECT COUNT(*) FROM chat_messages m WHERE m.order_id = o.id AND m.sender_id != ? AND m.is_read = 0) as unread_count
    FROM orders o
    JOIN donations d ON o.donation_id = d.id
    JOIN users dn ON o.donor_id = dn.id
    JOIN users bn ON o.beneficiary_id = bn.id
    LEFT JOIN users vl ON o.volunteer_id = vl.id
    WHERE 1=1
  `;
  const params: any[] = [user.id];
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
  sql += ' ORDER BY o.updated_at DESC';
  res.json({ threads: db.prepare(sql).all(...params) });
});

app.get('/api/chats/:orderId/messages', requireAuth, (req: AuthedRequest, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.orderId) as any;
  if (!order) return res.status(404).json({ error: 'Order chat not found' });

  db.prepare('UPDATE chat_messages SET is_read = 1 WHERE order_id = ? AND sender_id != ?').run(
    order.id,
    req.user!.id
  );

  const messages = db.prepare(`
    SELECT m.*, u.name as sender_name, u.name_ar as sender_name_ar, u.role as sender_role
    FROM chat_messages m
    JOIN users u ON m.sender_id = u.id
    WHERE m.order_id = ?
    ORDER BY m.id ASC
  `).all(order.id);

  res.json({ messages });
});

app.post('/api/chats/:orderId/messages', requireAuth, (req: AuthedRequest, res) => {
  const { message, image_url } = req.body;
  if (!message && !image_url) {
    return res.status(400).json({ error: 'Message content cannot be empty' });
  }
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.orderId) as any;
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const info = db.prepare(`
    INSERT INTO chat_messages (order_id, sender_id, message, image_url, is_read)
    VALUES (?, ?, ?, ?, 0)
  `).run(order.id, req.user!.id, message || '', image_url || '');

  const created = db.prepare(`
    SELECT m.*, u.name as sender_name, u.name_ar as sender_name_ar, u.role as sender_role
    FROM chat_messages m JOIN users u ON m.sender_id = u.id WHERE m.id = ?
  `).get(info.lastInsertRowid);

  res.status(201).json({ message: created });
});

// ---------- TRUST & QUALITY SCORE (رصيد نماء) ----------

app.get('/api/ratings', requireAuth, (req: AuthedRequest, res) => {
  const ratings = db.prepare(`
    SELECT r.*, u1.organization_name as rater_name, u2.organization_name as ratee_name,
           o.order_code
    FROM ratings r
    JOIN users u1 ON r.rater_id = u1.id
    JOIN users u2 ON r.ratee_id = u2.id
    JOIN orders o ON r.order_id = o.id
    ORDER BY r.created_at DESC
  `).all();

  const leaders = db.prepare(`
    SELECT id, name, name_ar, organization_name, organization_name_ar, role, city,
           trust_score, trust_tier, verification_status
    FROM users WHERE role != 'admin' AND verification_status = 'verified'
    ORDER BY trust_score DESC
  `).all();

  res.json({ ratings, leaders });
});

app.post('/api/ratings', requireAuth, (req: AuthedRequest, res) => {
  const {
    order_id,
    ratee_id,
    safety_score,
    packaging_score,
    timeliness_score,
    accuracy_score,
    cooperation_score,
    comment,
  } = req.body;

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(order_id) as any;
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (order.status !== 'completed') {
    return res.status(400).json({ error: 'Ratings are strictly enabled only after verified order completion.' });
  }

  const ratee = db.prepare('SELECT * FROM users WHERE id = ?').get(ratee_id) as any;
  if (!ratee) return res.status(404).json({ error: 'Target user not found' });

  const s = Math.min(30, Math.max(0, Number(safety_score)));
  const p = Math.min(20, Math.max(0, Number(packaging_score)));
  const t = Math.min(20, Math.max(0, Number(timeliness_score)));
  const a = Math.min(15, Math.max(0, Number(accuracy_score)));
  const c = Math.min(15, Math.max(0, Number(cooperation_score)));
  const total = s + p + t + a + c;

  try {
    const info = db.prepare(`
      INSERT INTO ratings (
        order_id, rater_id, ratee_id, ratee_role,
        safety_score, packaging_score, timeliness_score, accuracy_score, cooperation_score,
        total_score, comment
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(order_id, req.user!.id, ratee_id, ratee.role, s, p, t, a, c, total, comment || '');

    refreshUserTrustScore(ratee_id);

    addNotification(
      ratee_id,
      `New NAMAA Trust Rating: ${total}/100`,
      `تقييم جديد في رصيد نماء: ${total}/١٠٠`,
      `You received an operational reliability score of ${total}/100 for order ${order.order_code}.`,
      `حصلت على تقييم موثوقية تشغيلية ${total}/١٠٠ للطلب ${order.order_code}.`,
      'rating',
      'trust-score'
    );

    res.status(201).json({ id: info.lastInsertRowid, total_score: total });
  } catch {
    res.status(409).json({ error: 'You have already rated this party for this transaction.' });
  }
});

app.post('/api/ratings/:id/appeal', requireAuth, (req: AuthedRequest, res) => {
  const { reason } = req.body;
  if (!reason) return res.status(400).json({ error: 'Appeal reason is required' });
  const rating = db.prepare('SELECT * FROM ratings WHERE id = ?').get(req.params.id) as any;
  if (!rating) return res.status(404).json({ error: 'Rating not found' });
  if (rating.ratee_id !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'Only the rated party can submit an appeal' });
  }
  db.prepare("UPDATE ratings SET appeal_status = 'pending', appeal_reason = ? WHERE id = ?").run(reason, rating.id);
  res.json({ success: true });
});

// ---------- MAP DATA WITH PRIVACY CONTROLS ----------

app.get('/api/map', (req, res) => {
  const currentUser = getAuthUser(req);

  const donors = db.prepare(`
    SELECT id, organization_name, organization_name_ar, city, district, lat, lng, trust_score, trust_tier
    FROM users WHERE role = 'donor' AND verification_status = 'verified'
  `).all();

  const donations = db.prepare(`
    SELECT d.id, d.food_name, d.food_name_ar, d.category, d.available_meals, d.urgency,
           d.city, d.district, d.lat, d.lng, u.organization_name as donor_name
    FROM donations d JOIN users u ON d.donor_id = u.id
    WHERE d.status IN ('active', 'partially_allocated')
  `).all();

  const rawBeneficiaries = db.prepare(`
    SELECT id, organization_name, organization_name_ar, city, district, lat, lng, capacity_meals, trust_score
    FROM users WHERE role = 'beneficiary' AND verification_status = 'verified'
  `).all() as any[];

  // Privacy control: mask exact coordinates for beneficiary organizations unless user is admin or involved in active order
  const beneficiaries = rawBeneficiaries.map((b) => {
    const canSeeExact = currentUser && (currentUser.role === 'admin' || currentUser.id === b.id);
    const offsetLat = canSeeExact ? b.lat : Math.round(b.lat * 100) / 100 + 0.006;
    const offsetLng = canSeeExact ? b.lng : Math.round(b.lng * 100) / 100 - 0.006;
    return {
      id: b.id,
      label: canSeeExact ? b.organization_name : `Verified Charity Zone (${b.district})`,
      label_ar: canSeeExact ? b.organization_name_ar : `نطاق جمعية موثقة (${b.district})`,
      city: b.city,
      district: b.district,
      lat: offsetLat,
      lng: offsetLng,
      capacity_meals: b.capacity_meals,
      privacy_masked: !canSeeExact,
    };
  });

  const activeDeliveries = db.prepare(`
    SELECT o.id, o.order_code, o.status, o.meals_count, o.pickup_city, o.pickup_district, o.delivery_district,
           d.lat as pickup_lat, d.lng as pickup_lng,
           b.lat as drop_lat, b.lng as drop_lng
    FROM orders o
    JOIN donations d ON o.donation_id = d.id
    JOIN users b ON o.beneficiary_id = b.id
    WHERE o.status IN ('approved', 'awaiting_pickup', 'picked_up', 'in_transit')
  `).all() as any[];

  const deliveries = activeDeliveries.map((del) => ({
    ...del,
    drop_lat: Math.round(del.drop_lat * 100) / 100 + 0.006,
    drop_lng: Math.round(del.drop_lng * 100) / 100 - 0.006,
  }));

  res.json({ donors, donations, beneficiaries, deliveries });
});

// ---------- IMPACT DASHBOARD (أثر نماء) ----------

app.get('/api/impact', (_req, res) => {
  const completedOrders = db.prepare("SELECT * FROM orders WHERE status = 'completed'").all() as any[];
  const allOrdersCount = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
  const donorsCount = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'donor' AND verification_status = 'verified'").get() as {
      c: number;
    }
  ).c;
  const benCount = (
    db
      .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'beneficiary' AND verification_status = 'verified'")
      .get() as { c: number }
  ).c;
  const volCount = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'volunteer' AND verification_status = 'verified'").get() as {
      c: number;
    }
  ).c;

  const liveMeals = completedOrders.reduce((acc, o) => acc + o.meals_count, 0);
  const liveKg = Math.round(completedOrders.reduce((acc, o) => acc + o.weight_kg, 0) * 10) / 10;

  // Baseline sample figures clearly disclosed as Hackathon Sample Dataset + live completed rescues
  const sampleBaselineMeals = 1420;
  const sampleBaselineKg = 596.4;
  const totalMeals = sampleBaselineMeals + liveMeals;
  const totalKg = Math.round((sampleBaselineKg + liveKg) * 10) / 10;

  const cityMap: Record<string, { city: string; city_ar: string; meals: number; kg: number; deliveries: number }> = {
    Riyadh: { city: 'Riyadh', city_ar: 'الرياض', meals: 860, kg: 361.2, deliveries: 21 },
    Jeddah: { city: 'Jeddah', city_ar: 'جدة', meals: 340, kg: 142.8, deliveries: 9 },
    Dammam: { city: 'Dammam', city_ar: 'الدمام', meals: 220, kg: 92.4, deliveries: 6 },
  };

  for (const o of completedOrders) {
    if (!cityMap[o.pickup_city]) {
      cityMap[o.pickup_city] = {
        city: o.pickup_city,
        city_ar: o.pickup_city,
        meals: 0,
        kg: 0,
        deliveries: 0,
      };
    }
    cityMap[o.pickup_city].meals += o.meals_count;
    cityMap[o.pickup_city].kg = Math.round((cityMap[o.pickup_city].kg + o.weight_kg) * 10) / 10;
    cityMap[o.pickup_city].deliveries += 1;
  }

  const monthly_trends = [
    { month: 'Jun', month_ar: 'يونيو', meals: 180, kg: 75.6 },
    { month: 'Jul', month_ar: 'يوليو', meals: 230, kg: 96.6 },
    { month: 'Aug', month_ar: 'أغسطس', meals: 265, kg: 111.3 },
    { month: 'Sep', month_ar: 'سبتمبر', meals: 290, kg: 121.8 },
    { month: 'Oct', month_ar: 'أكتوبر', meals: 315, kg: 132.3 },
    { month: 'Nov', month_ar: 'نوفمبر', meals: 140 + liveMeals, kg: Math.round((58.8 + liveKg) * 10) / 10 },
  ];

  res.json({
    total_meals_rescued: totalMeals,
    total_kg_redistributed: totalKg,
    participating_donors: donorsCount,
    verified_beneficiaries: benCount,
    active_volunteers: volCount,
    completed_deliveries: 36 + completedOrders.length,
    success_rate: allOrdersCount > 0 ? Math.round(((completedOrders.length + 36) / (allOrdersCount + 37)) * 100) : 96,
    live_orders_completed: completedOrders.length,
    sample_baseline_meals: sampleBaselineMeals,
    cities: Object.values(cityMap).sort((a, b) => b.meals - a.meals),
    monthly_trends,
  });
});

// ---------- NOTIFICATIONS & REPORTS ----------

app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40')
    .all(req.user!.id);
  res.json({ notifications: rows });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ success: true });
});

app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
  const { target_type, target_id, reason, details } = req.body;
  if (!target_type || !target_id || !reason) {
    return res.status(400).json({ error: 'Report target and reason are required' });
  }
  const info = db.prepare(`
    INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.user!.id, target_type, Number(target_id), reason, details || '');
  res.status(201).json({ id: info.lastInsertRowid });
});

// ---------- ADMIN DASHBOARD & AUDIT LOG ----------

app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
  const users = db.prepare(`
    SELECT id, email, name, name_ar, role, organization_name, organization_name_ar,
           city, district, phone, verification_status, license_number, capacity_meals,
           vehicle_type, trust_score, trust_tier, points, is_sample, created_at
    FROM users ORDER BY created_at DESC
  `).all();

  const verifications = db.prepare(`
    SELECT v.*, u.email, u.name, u.name_ar, u.role, u.organization_name, u.organization_name_ar, u.city
    FROM verification_submissions v
    JOIN users u ON v.user_id = u.id
    ORDER BY CASE v.status WHEN 'pending' THEN 1 ELSE 2 END, v.created_at DESC
  `).all();

  const donations = db.prepare(`
    SELECT d.*, u.organization_name as donor_name
    FROM donations d JOIN users u ON d.donor_id = u.id
    ORDER BY d.created_at DESC
  `).all();

  const reports = db.prepare(`
    SELECT r.*, u.name as reporter_name
    FROM reports r JOIN users u ON r.reporter_id = u.id
    ORDER BY r.created_at DESC
  `).all();

  const appeals = db.prepare(`
    SELECT r.*, u1.organization_name as rater_name, u2.organization_name as ratee_name, o.order_code
    FROM ratings r
    JOIN users u1 ON r.rater_id = u1.id
    JOIN users u2 ON r.ratee_id = u2.id
    JOIN orders o ON r.order_id = o.id
    WHERE r.appeal_status != 'none'
    ORDER BY r.created_at DESC
  `).all();

  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all();

  res.json({ users, verifications, donations, reports, appeals, auditLogs });
});

app.post('/api/admin/users/:id/status', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const { verification_status, reason } = req.body;
  if (!['verified', 'rejected', 'suspended', 'pending'].includes(verification_status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as any;
  if (!target) return res.status(404).json({ error: 'User not found' });

  db.transaction(() => {
    db.prepare('UPDATE users SET verification_status = ? WHERE id = ?').run(verification_status, target.id);
    if (verification_status === 'verified' || verification_status === 'rejected') {
      db.prepare(`
        UPDATE verification_submissions SET status = ?, reviewed_by = ?, review_notes = ?, updated_at = datetime('now')
        WHERE user_id = ? AND status = 'pending'
      `).run(verification_status, req.user!.id, reason || '', target.id);
    }

    db.prepare(`
      INSERT INTO audit_logs (admin_id, admin_name, action, target_type, target_id, details)
      VALUES (?, ?, ?, 'user', ?, ?)
    `).run(
      req.user!.id,
      req.user!.name,
      `SET_STATUS_${verification_status.toUpperCase()}`,
      target.id,
      `${target.organization_name} (${target.role}) set to ${verification_status}. ${reason || ''}`.trim()
    );

    addNotification(
      target.id,
      `Account Status Updated: ${verification_status}`,
      `تحديث حالة الحساب: ${verification_status}`,
      `Administrator updated your account verification status to ${verification_status}. ${reason || ''}`,
      `قامت الإدارة بتحديث حالة توثيق حسابكم إلى ${verification_status}.`,
      'verification',
      target.role === 'donor' ? 'donor-dashboard' : target.role === 'beneficiary' ? 'beneficiary-dashboard' : 'volunteer-dashboard'
    );
  })();

  res.json({ success: true });
});

app.post('/api/admin/donations/:id/moderate', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const { status, reason } = req.body;
  if (!['active', 'flagged', 'expired'].includes(status)) {
    return res.status(400).json({ error: 'Invalid listing status' });
  }
  db.transaction(() => {
    db.prepare('UPDATE donations SET status = ? WHERE id = ?').run(status, req.params.id);
    db.prepare(`
      INSERT INTO audit_logs (admin_id, admin_name, action, target_type, target_id, details)
      VALUES (?, ?, 'MODERATE_DONATION', 'donation', ?, ?)
    `).run(req.user!.id, req.user!.name, Number(req.params.id), `Donation #${req.params.id} set to ${status}. ${reason || ''}`);
  })();
  res.json({ success: true });
});

app.post('/api/admin/appeals/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const { decision } = req.body;
  if (!['accepted', 'dismissed'].includes(decision)) {
    return res.status(400).json({ error: 'Invalid appeal decision' });
  }
  const rating = db.prepare('SELECT * FROM ratings WHERE id = ?').get(req.params.id) as any;
  if (!rating) return res.status(404).json({ error: 'Rating not found' });

  db.transaction(() => {
    db.prepare('UPDATE ratings SET appeal_status = ? WHERE id = ?').run(decision, rating.id);
    refreshUserTrustScore(rating.ratee_id);
    db.prepare(`
      INSERT INTO audit_logs (admin_id, admin_name, action, target_type, target_id, details)
      VALUES (?, ?, 'REVIEW_RATING_APPEAL', 'rating', ?, ?)
    `).run(req.user!.id, req.user!.name, rating.id, `Appeal on rating #${rating.id} ${decision}.`);
  })();
  res.json({ success: true });
});

app.post('/api/admin/reports/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const { status, admin_notes } = req.body;
  db.transaction(() => {
    db.prepare('UPDATE reports SET status = ?, admin_notes = ? WHERE id = ?').run(
      status,
      admin_notes || '',
      req.params.id
    );
    db.prepare(`
      INSERT INTO audit_logs (admin_id, admin_name, action, target_type, target_id, details)
      VALUES (?, ?, 'RESOLVE_REPORT', 'report', ?, ?)
    `).run(req.user!.id, req.user!.name, Number(req.params.id), `Report #${req.params.id} marked ${status}. ${admin_notes || ''}`);
  })();
  res.json({ success: true });
});

// ---------- NAMAA AI AGENT & SUPPORT TICKETS ----------

app.post('/api/ai/chat', async (req, res) => {
  const currentUser = getAuthUser(req);
  const { messages, lang, currentRoute } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Conversation messages array is required.' });
  }

  const normalizedLang: Language = lang === 'en' ? 'en' : 'ar';

  try {
    const result = await runNamaaAiChat({
      user: currentUser,
      messages,
      lang: normalizedLang,
      currentRoute: typeof currentRoute === 'string' ? currentRoute : 'landing',
    });
    res.json(result);
  } catch (err: any) {
    const status = Number(err?.status) || 500;
    const code = err?.code || 'AI_AGENT_ERROR';
    const rawMsg = String(err?.message || '');
    console.error('[NAMAA AI ERROR]', status, rawMsg);

    let friendlyMsg = rawMsg;
    if (status === 503 || status === 429 || rawMsg.includes('UNAVAILABLE') || rawMsg.includes('high demand')) {
      friendlyMsg =
        normalizedLang === 'ar'
          ? 'يشهد محرك الذكاء الاصطناعي ضغطاً مؤقتاً الآن. يرجى المحاولة بعد لحظات، أو استخدام أزرار التصفح السريع أو تحويل طلبك للدعم الفني.'
          : 'The AI service is experiencing temporary high demand. Please retry shortly, use quick navigation below, or open a support ticket.';
    } else if (rawMsg.startsWith('{')) {
      friendlyMsg =
        normalizedLang === 'ar'
          ? 'تعذر إتمام طلب الذكاء الاصطناعي حالياً. يمكنك إعادة المحاولة أو فتح تذكرة دعم فني.'
          : 'Unable to complete the AI request right now. You can retry or contact support.';
    }

    res.status(status).json({
      code,
      error: friendlyMsg,
    });
  }
});

app.post('/api/ai/execute-action', (req, res) => {
  const currentUser = getAuthUser(req);
  const { action_type, payload, lang } = req.body || {};
  const normalizedLang: Language = lang === 'en' ? 'en' : 'ar';

  if (!action_type) {
    return res.status(400).json({ error: 'Action type is required.' });
  }

  try {
    const outcome = executeConfirmedAiAction(
      currentUser,
      action_type as AiActionType,
      payload && typeof payload === 'object' ? payload : {},
      normalizedLang
    );
    res.json(outcome);
  } catch (err: any) {
    res.status(err?.status || 500).json({ error: err?.message || 'Failed to execute confirmed action.' });
  }
});

app.post('/api/support/tickets', (req, res) => {
  const currentUser = getAuthUser(req);
  const { contact_name, contact_email, subject, message, conversation_summary } = req.body || {};
  try {
    const ticket = createSupportTicketRecord({
      user: currentUser,
      contact_name,
      contact_email,
      subject,
      message,
      conversation_summary,
    });
    res.status(201).json({ ticket });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Failed to create support ticket.' });
  }
});

// ---------- SERVER STARTUP (VITE DEV OR DIST STATIC) ----------

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const distPath = path.resolve(process.cwd(), 'dist');

  if (process.env.NODE_ENV === 'production' && fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NAMAA server listening on http://localhost:${PORT}`);
  });
}

startServer();
