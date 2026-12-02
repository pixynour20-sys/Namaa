import Database from 'better-sqlite3';
import crypto from 'crypto';
import path from 'path';
import type {
  SmartMatchRecommendation,
  UserRole,
  FoodCategory,
  StorageRequirement,
  UrgencyLevel,
} from '../shared/types.ts';

const DB_PATH = path.resolve(process.cwd(), 'namaa.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function normalizeSearchText(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .trim();
}

db.function('norm_ar', normalizeSearchText);

const TOKEN_SECRET = process.env.SESSION_SECRET || 'namaa-saudi-food-rescue-secret-2026';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, original] = stored.split(':');
  if (!salt || !original) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(original, 'hex'));
}

export function signToken(payload: { id: number; email: string; role: UserRole }): string {
  const data = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token: string): { id: number; email: string; role: UserRole } | null {
  try {
    const [data, sig] = token.split('.');
    if (!data || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function calculateTier(score: number): 'Bronze' | 'Silver' | 'Gold' {
  if (score >= 90) return 'Gold';
  if (score >= 75) return 'Silver';
  return 'Bronze';
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('donor','beneficiary','volunteer','admin')),
      organization_name TEXT NOT NULL,
      organization_name_ar TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      phone TEXT NOT NULL,
      lat REAL NOT NULL DEFAULT 24.7136,
      lng REAL NOT NULL DEFAULT 46.6753,
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('unverified','pending','verified','rejected','suspended')),
      license_number TEXT DEFAULT '',
      safety_certificate TEXT DEFAULT '',
      capacity_meals INTEGER DEFAULT 100,
      storage_types TEXT DEFAULT 'hot,chilled,ambient',
      vehicle_type TEXT DEFAULT '',
      coverage_area TEXT DEFAULT '',
      trust_score REAL NOT NULL DEFAULT 85,
      trust_tier TEXT NOT NULL DEFAULT 'Silver',
      points INTEGER NOT NULL DEFAULT 0,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS verification_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      document_type TEXT NOT NULL,
      license_number TEXT NOT NULL,
      authority_name TEXT NOT NULL,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected')),
      reviewed_by INTEGER REFERENCES users(id),
      review_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      food_name TEXT NOT NULL,
      food_name_ar TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      quantity_meals INTEGER NOT NULL,
      available_meals INTEGER NOT NULL,
      estimated_weight_kg REAL NOT NULL,
      photo_url TEXT NOT NULL,
      prepared_at TEXT NOT NULL,
      pickup_deadline TEXT NOT NULL,
      packaging_details TEXT NOT NULL,
      storage_requirement TEXT NOT NULL,
      ingredients TEXT NOT NULL,
      allergens TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      pickup_address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      urgency TEXT NOT NULL DEFAULT 'normal',
      safety_confirmed INTEGER NOT NULL DEFAULT 1,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','partially_allocated','allocated','expired','flagged')),
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_needs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      beneficiary_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      category TEXT NOT NULL,
      meals_needed INTEGER NOT NULL,
      meals_fulfilled INTEGER NOT NULL DEFAULT 0,
      storage_available TEXT NOT NULL,
      preferred_window TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      urgency TEXT NOT NULL DEFAULT 'normal',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','partially_met','fulfilled')),
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donation_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      beneficiary_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requested_meals INTEGER NOT NULL,
      needs_volunteer INTEGER NOT NULL DEFAULT 1,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT UNIQUE NOT NULL,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      request_id INTEGER NOT NULL REFERENCES donation_requests(id) ON DELETE CASCADE,
      donor_id INTEGER NOT NULL REFERENCES users(id),
      beneficiary_id INTEGER NOT NULL REFERENCES users(id),
      volunteer_id INTEGER REFERENCES users(id),
      meals_count INTEGER NOT NULL,
      weight_kg REAL NOT NULL,
      needs_volunteer INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN (
        'pending_approval','approved','awaiting_pickup','picked_up','in_transit','delivered','completed','cancelled','expired'
      )),
      qr_code_token TEXT NOT NULL,
      verification_pin TEXT NOT NULL,
      pickup_city TEXT NOT NULL,
      pickup_district TEXT NOT NULL,
      delivery_district TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_timeline (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      image_url TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      rater_id INTEGER NOT NULL REFERENCES users(id),
      ratee_id INTEGER NOT NULL REFERENCES users(id),
      ratee_role TEXT NOT NULL,
      safety_score INTEGER NOT NULL,
      packaging_score INTEGER NOT NULL,
      timeliness_score INTEGER NOT NULL,
      accuracy_score INTEGER NOT NULL,
      cooperation_score INTEGER NOT NULL,
      total_score INTEGER NOT NULL,
      comment TEXT DEFAULT '',
      appeal_status TEXT NOT NULL DEFAULT 'none' CHECK(appeal_status IN ('none','pending','accepted','dismissed')),
      appeal_reason TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(order_id, rater_id, ratee_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      body TEXT NOT NULL,
      body_ar TEXT NOT NULL,
      type TEXT NOT NULL,
      link_page TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER NOT NULL REFERENCES users(id),
      target_type TEXT NOT NULL CHECK(target_type IN ('user','donation','order','chat')),
      target_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','investigating','resolved','dismissed')),
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL REFERENCES users(id),
      admin_name TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS commercial_partners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name_en TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      partnership_status TEXT NOT NULL DEFAULT 'targeted' CHECK(partnership_status IN ('targeted')),
      target_note_en TEXT NOT NULL,
      target_note_ar TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS partner_branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partner_id INTEGER NOT NULL REFERENCES commercial_partners(id) ON DELETE CASCADE,
      branch_name TEXT NOT NULL,
      branch_name_ar TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      pickup_address TEXT NOT NULL,
      manager_name TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      lat REAL NOT NULL DEFAULT 24.7136,
      lng REAL NOT NULL DEFAULT 46.6753,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      contact_name TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      user_role TEXT NOT NULL DEFAULT 'guest',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      conversation_summary TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS demo_contributions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_code TEXT UNIQUE NOT NULL,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      beneficiary_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contributor_name TEXT NOT NULL DEFAULT 'فاعل خير',
      quantity INTEGER NOT NULL,
      unit_price_sar REAL NOT NULL,
      total_amount_sar REAL NOT NULL,
      stage TEXT NOT NULL DEFAULT 'preparing' CHECK(stage IN ('recorded','preparing','charity_pickup','distributed')),
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sponsorship_contributions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_code TEXT UNIQUE NOT NULL,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      beneficiary_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contributor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      contributor_name TEXT NOT NULL DEFAULT 'فاعل خير',
      quantity INTEGER NOT NULL,
      unit_price_sar REAL NOT NULL DEFAULT 0,
      total_amount_sar REAL NOT NULL DEFAULT 0,
      stage TEXT NOT NULL DEFAULT 'awaiting_pickup' CHECK(stage IN ('awaiting_pickup','picked_up','distributing','distributed')),
      notes TEXT DEFAULT '',
      is_sample INTEGER NOT NULL DEFAULT 0,
      awaiting_pickup_at TEXT NOT NULL DEFAULT (datetime('now')),
      picked_up_at TEXT DEFAULT '',
      distributing_at TEXT DEFAULT '',
      distributed_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS charity_food_ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      beneficiary_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      donor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      partner_id INTEGER REFERENCES commercial_partners(id) ON DELETE SET NULL,
      source_type TEXT NOT NULL CHECK(source_type IN ('order','sponsorship')),
      source_id INTEGER NOT NULL,
      order_code TEXT NOT NULL DEFAULT '',
      food_name TEXT NOT NULL DEFAULT '',
      food_name_ar TEXT NOT NULL DEFAULT '',
      stars INTEGER NOT NULL CHECK(stars >= 1 AND stars <= 5),
      comment TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(beneficiary_id, source_type, source_id)
    );

    CREATE TABLE IF NOT EXISTS needs_demo_charities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      logo_code TEXT NOT NULL,
      license_note TEXT DEFAULT '',
      description_ar TEXT DEFAULT '',
      is_sample INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS needs_demo_restaurants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'restaurant' CHECK(category IN ('restaurant','hotel','bakery','retail')),
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      logo_code TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS needs_workflow_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT UNIQUE NOT NULL,
      charity_id INTEGER NOT NULL REFERENCES needs_demo_charities(id) ON DELETE CASCADE,
      food_type TEXT NOT NULL,
      food_type_ar TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'cooked_meals',
      quantity_meals INTEGER NOT NULL,
      needed_date TEXT NOT NULL,
      notes TEXT DEFAULT '',
      stage TEXT NOT NULL DEFAULT 'published' CHECK(stage IN (
        'published','offer_submitted','awaiting_approval','offer_approved',
        'in_progress','restaurant_delivered','charity_received','charity_rated','closed_archived'
      )),
      approved_offer_id INTEGER,
      is_sample INTEGER NOT NULL DEFAULT 1,
      published_at TEXT NOT NULL DEFAULT (datetime('now')),
      offer_submitted_at TEXT DEFAULT '',
      awaiting_approval_at TEXT DEFAULT '',
      offer_approved_at TEXT DEFAULT '',
      in_progress_at TEXT DEFAULT '',
      restaurant_delivered_at TEXT DEFAULT '',
      charity_received_at TEXT DEFAULT '',
      charity_rated_at TEXT DEFAULT '',
      closed_archived_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS needs_workflow_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES needs_workflow_requests(id) ON DELETE CASCADE,
      restaurant_id INTEGER NOT NULL REFERENCES needs_demo_restaurants(id) ON DELETE CASCADE,
      offered_meals INTEGER NOT NULL,
      food_details TEXT NOT NULL,
      available_at TEXT NOT NULL,
      extra_notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      is_sample INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      responded_at TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS needs_workflow_ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER UNIQUE NOT NULL REFERENCES needs_workflow_requests(id) ON DELETE CASCADE,
      charity_id INTEGER NOT NULL REFERENCES needs_demo_charities(id) ON DELETE CASCADE,
      restaurant_id INTEGER NOT NULL REFERENCES needs_demo_restaurants(id) ON DELETE CASCADE,
      stars INTEGER NOT NULL CHECK(stars >= 1 AND stars <= 5),
      food_quality_choice TEXT NOT NULL DEFAULT '',
      packaging_choice TEXT NOT NULL DEFAULT '',
      punctuality_choice TEXT NOT NULL DEFAULT '',
      quantity_match_choice TEXT NOT NULL DEFAULT '',
      thank_you_photo_url TEXT NOT NULL DEFAULT '',
      comment TEXT DEFAULT '',
      is_sample INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rescue_evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      beneficiary_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      donor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      food_quality_stars INTEGER NOT NULL CHECK(food_quality_stars BETWEEN 1 AND 5),
      hygiene_safety_stars INTEGER NOT NULL CHECK(hygiene_safety_stars BETWEEN 1 AND 5),
      packaging_stars INTEGER NOT NULL CHECK(packaging_stars BETWEEN 1 AND 5),
      punctuality_stars INTEGER NOT NULL CHECK(punctuality_stars BETWEEN 1 AND 5),
      accuracy_stars INTEGER NOT NULL CHECK(accuracy_stars BETWEEN 1 AND 5),
      overall_stars REAL NOT NULL,
      comment TEXT DEFAULT '',
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rescue_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER UNIQUE NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'needs_rescue' CHECK(status IN (
        'needs_rescue','notifications_sent','awaiting_beneficiary','request_submitted','rescued','failed'
      )),
      initial_opportunity_meals INTEGER NOT NULL,
      rescued_meals INTEGER NOT NULL DEFAULT 0,
      safe_until TEXT NOT NULL,
      expanded_radius_km INTEGER NOT NULL DEFAULT 0,
      alerts_sent_count INTEGER NOT NULL DEFAULT 0,
      last_alert_at TEXT DEFAULT '',
      safety_adjustment_note TEXT DEFAULT '',
      entered_at TEXT NOT NULL DEFAULT (datetime('now')),
      closed_at TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rescue_opportunity_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES rescue_opportunities(id) ON DELETE CASCADE,
      recipient_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_category TEXT NOT NULL DEFAULT 'charity',
      scope TEXT NOT NULL DEFAULT 'same_city' CHECK(scope IN ('same_city','nearby_expanded')),
      distance_km REAL NOT NULL DEFAULT 0,
      delivery_channel TEXT NOT NULL DEFAULT 'in_app_demo',
      message_ar TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rescue_opportunity_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES rescue_opportunities(id) ON DELETE CASCADE,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      beneficiary_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      beneficiary_type TEXT NOT NULL DEFAULT 'charity' CHECK(beneficiary_type IN (
        'charity','food_bank','community_kitchen','sanitation_supervisor'
      )),
      operator_reference TEXT DEFAULT '',
      requested_meals INTEGER NOT NULL,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN (
        'pending','approved','rejected','received','cancelled','expired'
      )),
      pickup_pin TEXT DEFAULT '',
      approved_at TEXT DEFAULT '',
      received_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe additive migration for existing donations table
  const donCols = db.prepare('PRAGMA table_info(donations)').all() as { name: string }[];
  if (!donCols.some((c) => c.name === 'partner_id')) {
    db.exec('ALTER TABLE donations ADD COLUMN partner_id INTEGER REFERENCES commercial_partners(id)');
  }
  if (!donCols.some((c) => c.name === 'branch_id')) {
    db.exec('ALTER TABLE donations ADD COLUMN branch_id INTEGER REFERENCES partner_branches(id)');
  }
  if (!donCols.some((c) => c.name === 'unit_price_sar')) {
    db.exec('ALTER TABLE donations ADD COLUMN unit_price_sar REAL NOT NULL DEFAULT 0');
  }
  if (!donCols.some((c) => c.name === 'sponsored_beneficiary_id')) {
    db.exec('ALTER TABLE donations ADD COLUMN sponsored_beneficiary_id INTEGER REFERENCES users(id)');
  }
  if (!donCols.some((c) => c.name === 'rescue_type')) {
    db.exec("ALTER TABLE donations ADD COLUMN rescue_type TEXT NOT NULL DEFAULT ''");
  }
  if (!donCols.some((c) => c.name === 'validity_label')) {
    db.exec("ALTER TABLE donations ADD COLUMN validity_label TEXT NOT NULL DEFAULT ''");
  }

  // Safe additive migration for needs_workflow_ratings qualitative post-receipt feedback
  const nwrCols = db.prepare('PRAGMA table_info(needs_workflow_ratings)').all() as { name: string }[];
  if (!nwrCols.some((c) => c.name === 'food_quality_choice')) {
    db.exec("ALTER TABLE needs_workflow_ratings ADD COLUMN food_quality_choice TEXT NOT NULL DEFAULT ''");
  }
  if (!nwrCols.some((c) => c.name === 'packaging_choice')) {
    db.exec("ALTER TABLE needs_workflow_ratings ADD COLUMN packaging_choice TEXT NOT NULL DEFAULT ''");
  }
  if (!nwrCols.some((c) => c.name === 'punctuality_choice')) {
    db.exec("ALTER TABLE needs_workflow_ratings ADD COLUMN punctuality_choice TEXT NOT NULL DEFAULT ''");
  }
  if (!nwrCols.some((c) => c.name === 'quantity_match_choice')) {
    db.exec("ALTER TABLE needs_workflow_ratings ADD COLUMN quantity_match_choice TEXT NOT NULL DEFAULT ''");
  }
  if (!nwrCols.some((c) => c.name === 'thank_you_photo_url')) {
    db.exec("ALTER TABLE needs_workflow_ratings ADD COLUMN thank_you_photo_url TEXT NOT NULL DEFAULT ''");
  }

  // Safe additive migration for two-party delivery/receipt confirmations on orders
  const ordCols = db.prepare('PRAGMA table_info(orders)').all() as { name: string }[];
  if (!ordCols.some((c) => c.name === 'donor_delivered_at')) {
    db.exec("ALTER TABLE orders ADD COLUMN donor_delivered_at TEXT NOT NULL DEFAULT ''");
  }
  if (!ordCols.some((c) => c.name === 'beneficiary_received_at')) {
    db.exec("ALTER TABLE orders ADD COLUMN beneficiary_received_at TEXT NOT NULL DEFAULT ''");
  }
  db.prepare(`
    UPDATE orders
    SET donor_delivered_at = COALESCE(NULLIF(donor_delivered_at, ''), updated_at),
        beneficiary_received_at = COALESCE(NULLIF(beneficiary_received_at, ''), updated_at)
    WHERE status = 'completed'
      AND (donor_delivered_at = '' OR beneficiary_received_at = '')
  `).run();

  // Safe additive migration for qualitative emoji evaluations on rescue_evaluations
  const reCols = db.prepare('PRAGMA table_info(rescue_evaluations)').all() as { name: string }[];
  if (!reCols.some((c) => c.name === 'food_condition')) {
    db.exec("ALTER TABLE rescue_evaluations ADD COLUMN food_condition TEXT NOT NULL DEFAULT 'excellent'");
  }
  if (!reCols.some((c) => c.name === 'packaging_quality')) {
    db.exec("ALTER TABLE rescue_evaluations ADD COLUMN packaging_quality TEXT NOT NULL DEFAULT 'excellent'");
  }
  if (!reCols.some((c) => c.name === 'timeliness')) {
    db.exec("ALTER TABLE rescue_evaluations ADD COLUMN timeliness TEXT NOT NULL DEFAULT 'excellent'");
  }
  if (!reCols.some((c) => c.name === 'quantity_match')) {
    db.exec("ALTER TABLE rescue_evaluations ADD COLUMN quantity_match TEXT NOT NULL DEFAULT 'yes'");
  }
  if (!reCols.some((c) => c.name === 'thank_you_message')) {
    db.exec("ALTER TABLE rescue_evaluations ADD COLUMN thank_you_message TEXT NOT NULL DEFAULT ''");
  }
  db.prepare(`
    UPDATE rescue_evaluations
    SET food_condition = CASE
          WHEN food_quality_stars >= 5 THEN 'excellent'
          WHEN food_quality_stars >= 3 THEN 'good'
          ELSE 'needs_improvement'
        END,
        packaging_quality = CASE
          WHEN packaging_stars >= 5 THEN 'excellent'
          WHEN packaging_stars >= 3 THEN 'good'
          ELSE 'needs_improvement'
        END,
        timeliness = CASE
          WHEN punctuality_stars >= 5 THEN 'excellent'
          WHEN punctuality_stars >= 3 THEN 'good'
          ELSE 'needs_improvement'
        END,
        quantity_match = CASE
          WHEN accuracy_stars >= 5 THEN 'yes'
          WHEN accuracy_stars >= 3 THEN 'somewhat'
          ELSE 'no'
        END,
        thank_you_message = COALESCE(NULLIF(thank_you_message, ''), comment)
    WHERE thank_you_message = '' AND comment != ''
  `).run();

  seedInitialData();
  seedTargetedCommercialPartners();
  seedExtendedSampleDonations();
  seedDemoContributions();
  seedNeedsWorkflowDemo();
  seedFoodRescueDemo();
}

function seedFoodRescueDemo() {
  const defaultPassHash = hashPassword('Namaa2026!');

  const ensureUser = (
    email: string,
    name: string,
    nameAr: string,
    orgName: string,
    orgNameAr: string,
    city: string,
    district: string,
    phone: string,
    lat: number,
    lng: number,
    license: string,
    cert: string,
    storage: string,
    score: number,
    tier: 'Bronze' | 'Silver' | 'Gold'
  ) => {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
    if (existing) return existing.id;
    return db.prepare(`
      INSERT INTO users (
        email, password_hash, name, name_ar, role, organization_name, organization_name_ar,
        city, district, phone, lat, lng, verification_status, license_number, safety_certificate,
        capacity_meals, storage_types, vehicle_type, coverage_area, trust_score, trust_tier, points, is_sample
      ) VALUES (?, ?, ?, ?, 'donor', ?, ?, ?, ?, ?, ?, ?, 'verified', ?, ?, 0, ?, '', '', ?, ?, 0, 1)
    `).run(
      email,
      defaultPassHash,
      name,
      nameAr,
      orgName,
      orgNameAr,
      city,
      district,
      phone,
      lat,
      lng,
      license,
      cert,
      storage,
      score,
      tier
    ).lastInsertRowid as number;
  };

  const donor1 = (db.prepare("SELECT id FROM users WHERE email = 'donor1@namaa.sa'").get() as { id: number } | undefined)?.id;
  const donor2 = (db.prepare("SELECT id FROM users WHERE email = 'donor2@namaa.sa'").get() as { id: number } | undefined)?.id;
  const donor3 = (db.prepare("SELECT id FROM users WHERE email = 'donor3@namaa.sa'").get() as { id: number } | undefined)?.id;
  if (!donor1 || !donor2 || !donor3) return;

  const donor4 = ensureUser(
    'donor4@namaa.sa',
    'Faisal Al-Harbi',
    'فيصل الحربي',
    'Al-Maida Food & Catering Co.',
    'شركة المائدة للأغذية والتموين',
    'Riyadh',
    'Al-Sulaimaniyah',
    '+966 55 408 2190',
    24.6992,
    46.6975,
    'CR-1010772310',
    'SFDA-RYD-7723',
    'hot,chilled,ambient',
    93,
    'Gold'
  );

  const donor5 = ensureUser(
    'donor5@namaa.sa',
    'Nasser Al-Qahtani',
    'ناصر القحطاني',
    'Al-Khairat Grocery Store',
    'متاجر الخيرات التموينية',
    'Dammam',
    'Al-Shati',
    '+966 53 719 4401',
    26.4471,
    50.1142,
    'CR-2050881920',
    'SFDA-DMM-5519',
    'chilled,frozen,ambient',
    90,
    'Gold'
  );

  const ben1 = (db.prepare("SELECT id FROM users WHERE email = 'charity1@namaa.sa'").get() as { id: number } | undefined)?.id;
  const ben2 = (db.prepare("SELECT id FROM users WHERE email = 'charity2@namaa.sa'").get() as { id: number } | undefined)?.id;
  const ben3 = (db.prepare("SELECT id FROM users WHERE email = 'charity3@namaa.sa'").get() as { id: number } | undefined)?.id;
  const ben4 = (db.prepare("SELECT id FROM users WHERE email = 'charity4@namaa.sa'").get() as { id: number } | undefined)?.id;
  if (!ben1 || !ben2 || !ben3 || !ben4) return;

  // Populate rescue_type & validity_label on existing sample donations if blank
  db.prepare(`
    UPDATE donations SET
      rescue_type = CASE category
        WHEN 'cooked_meals' THEN 'ready_meals'
        WHEN 'catering' THEN 'ready_meals'
        WHEN 'bakery' THEN 'bakery'
        WHEN 'produce' THEN 'produce'
        WHEN 'packaged' THEN 'groceries'
        ELSE 'ready_meals'
      END
    WHERE rescue_type = '' OR rescue_type IS NULL
  `).run();

  db.prepare(`
    UPDATE donations SET
      validity_label = CASE storage_requirement
        WHEN 'hot' THEN 'صالح للاستلام والاستهلاك خلال ٤ ساعات · محفوظ ساخنًا (+٦٠°م)'
        WHEN 'chilled' THEN 'صالح حتى نهاية اليوم · محفوظ مبردًا (٠–٥°م)'
        WHEN 'frozen' THEN 'صالح لمدة ٧ أيام بالتجميد · محفوظ عند -١٨°م'
        ELSE 'صالح لمدة ٤٨ ساعة · تغليف محكم بدرجة حرارة الغرفة'
      END
    WHERE validity_label = '' OR validity_label IS NULL
  `).run();

  const now = Date.now();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000).toISOString();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  // Keep active demo sample offers (excluding intentionally expired #13 and #14) requestable across preview restarts
  const staleSampleOffers = db.prepare(`
    SELECT id, pickup_deadline
    FROM donations
    WHERE is_sample = 1
      AND id NOT IN (13, 14)
      AND status IN ('active', 'partially_allocated')
      AND available_meals > 0
  `).all() as { id: number; pickup_deadline: string }[];
  const refreshDeadlineStmt = db.prepare('UPDATE donations SET pickup_deadline = ? WHERE id = ?');
  for (const row of staleSampleOffers) {
    const ms = Date.parse(row.pickup_deadline);
    if (!Number.isFinite(ms) || ms <= now + 30 * 60_000) {
      refreshDeadlineStmt.run(hoursFromNow(6 + (row.id % 6)), row.id);
    }
  }

  // Ensure dedicated Food Baskets (السلال الغذائية) and Grocery Store (المواد الغذائية) sample offers exist
  const ensureRescueOffer = (item: {
    donor_id: number;
    food_name: string;
    food_name_ar: string;
    category: FoodCategory;
    rescue_type: string;
    description: string;
    description_ar: string;
    quantity_meals: number;
    available_meals: number;
    estimated_weight_kg: number;
    photo_url: string;
    pickup_deadline: string;
    validity_label: string;
    packaging_details: string;
    storage_requirement: StorageRequirement;
    city: string;
    district: string;
    pickup_address: string;
    lat: number;
    lng: number;
    urgency: UrgencyLevel;
  }) => {
    const existing = db.prepare('SELECT id FROM donations WHERE food_name = ? LIMIT 1').get(item.food_name) as { id: number } | undefined;
    if (existing) return existing.id;
    return db.prepare(`
      INSERT INTO donations (
        donor_id, food_name, food_name_ar, category, rescue_type, description, description_ar,
        quantity_meals, available_meals, estimated_weight_kg, photo_url, prepared_at,
        pickup_deadline, validity_label, packaging_details, storage_requirement, ingredients, allergens,
        city, district, pickup_address, lat, lng, urgency, safety_confirmed, notes, status, is_sample
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'منتجات غذائية معتمدة ومغلفة', 'يرجى مراجعة الملصق الغذائي', ?, ?, ?, ?, ?, ?, 1, 'بيانات تجريبية مترابطة لقسم إنقاذ النعمة', 'active', 1)
    `).run(
      item.donor_id,
      item.food_name,
      item.food_name_ar,
      item.category,
      item.rescue_type,
      item.description,
      item.description_ar,
      item.quantity_meals,
      item.available_meals,
      item.estimated_weight_kg,
      item.photo_url,
      hoursAgo(1.5),
      item.pickup_deadline,
      item.validity_label,
      item.packaging_details,
      item.storage_requirement,
      item.city,
      item.district,
      item.pickup_address,
      item.lat,
      item.lng,
      item.urgency
    ).lastInsertRowid as number;
  };

  const basketDon = ensureRescueOffer({
    donor_id: donor4,
    food_name: 'Family Integrated Food Baskets (45 Baskets)',
    food_name_ar: 'سلال غذائية متكاملة للأسر (٤٥ سلة غذائية)',
    category: 'packaged',
    rescue_type: 'food_baskets',
    description: 'Sample Demo Listing: Balanced family food baskets containing rice, pasta, dates, cooking oil, and canned staples.',
    description_ar: 'بيانات تجريبية: سلال غذائية متكاملة تحتوي على أرز ومكرونة وتمور وزيت طهي ومعلبات أساسية بتغليف محكم.',
    quantity_meals: 45,
    available_meals: 45,
    estimated_weight_kg: 180,
    photo_url: '/src/assets/images/food_pantry_staples_1795889707649.jpg',
    pickup_deadline: hoursFromNow(12),
    validity_label: 'صالح لمدة ٦٠ يومًا · تخزين جاف ونظيف',
    packaging_details: '٤٥ صندوقًا كرتونيًا مقوى ومختومًا لكل سلة عائلية',
    storage_requirement: 'ambient',
    city: 'Riyadh',
    district: 'Al-Sulaimaniyah',
    pickup_address: 'شارع التحلية، مستودع شركة المائدة للأغذية – بوابة ٢',
    lat: 24.6992,
    lng: 46.6975,
    urgency: 'high',
  });

  const groceryDon = ensureRescueOffer({
    donor_id: donor5,
    food_name: 'Dry Groceries, Grains & Canned Pantry Cartons (60 Packs)',
    food_name_ar: 'مواد غذائية ومنتجات تموينية جافة (٦٠ عبوة)',
    category: 'packaged',
    rescue_type: 'groceries',
    description: 'Sample Demo Listing: Surpluses of sealed pantry goods, lentils, oats, milk powder, and olive oil from retail inventory.',
    description_ar: 'بيانات تجريبية: فائض منتجات تموينية مغلفة بالكامل تشمل عدس وشوفان وحليب مجفف وزيت زيتون صالحة للتوزيع.',
    quantity_meals: 60,
    available_meals: 60,
    estimated_weight_kg: 95,
    photo_url: '/src/assets/images/food_pantry_staples_1795889707649.jpg',
    pickup_deadline: hoursFromNow(18),
    validity_label: 'صلاحية ممتدة حتى ٤ أشهر · تخزين جاف بدرجة حرارة الغرفة',
    packaging_details: '١٢ كرتونًا تموينيًا مغلفًا حراريًا',
    storage_requirement: 'ambient',
    city: 'Dammam',
    district: 'Al-Shati',
    pickup_address: 'طريق الخليج، متاجر الخيرات التموينية – رصيف الاستلام الخلفي',
    lat: 26.4471,
    lng: 50.1142,
    urgency: 'normal',
  });

  // Seed multi-criteria rescue evaluations + interconnected sample orders only once
  const evalCount = (db.prepare('SELECT COUNT(*) as c FROM rescue_evaluations').get() as { c: number }).c;
  if (evalCount > 0) return;

  const existingOrd2 = db.prepare("SELECT id, donation_id FROM orders WHERE order_code = 'ORD-2026-1038'").get() as
    | { id: number; donation_id: number }
    | undefined;

  const don1 = (db.prepare('SELECT id FROM donations WHERE donor_id = ? ORDER BY id ASC LIMIT 1').get(donor1) as { id: number } | undefined)?.id || basketDon;
  const don2 = (db.prepare('SELECT id FROM donations WHERE donor_id = ? ORDER BY id ASC LIMIT 1').get(donor2) as { id: number } | undefined)?.id || basketDon;
  const don3 = (db.prepare('SELECT id FROM donations WHERE donor_id = ? ORDER BY id ASC LIMIT 1').get(donor3) as { id: number } | undefined)?.id || basketDon;

  const insReq = db.prepare(`
    INSERT INTO donation_requests (donation_id, beneficiary_id, requested_meals, needs_volunteer, notes, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insOrder = db.prepare(`
    INSERT INTO orders (
      order_code, donation_id, request_id, donor_id, beneficiary_id, volunteer_id,
      meals_count, weight_kg, needs_volunteer, status, qr_code_token, verification_pin,
      pickup_city, pickup_district, delivery_district, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insEval = db.prepare(`
    INSERT INTO rescue_evaluations (
      order_id, donation_id, beneficiary_id, donor_id,
      food_quality_stars, hygiene_safety_stars, packaging_stars, punctuality_stars, accuracy_stars,
      overall_stars, comment, is_sample, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  // 1) Evaluate existing completed Order ORD-2026-1038 (donor1 -> ben1)
  if (existingOrd2) {
    insEval.run(
      existingOrd2.id,
      existingOrd2.donation_id,
      ben1,
      donor1,
      5, 5, 5, 5, 5,
      5.0,
      'تمور وفواكه طازجة ومرتبة بعناية مع وضوح تام لتاريخ التحضير وموعد الاستلام.',
      hoursAgo(3.5)
    );
  }

  // 2) Create another completed + evaluated order for donor1 (ben2 -> donor1)
  const rA1 = insReq.run(don1, ben2, 40, 0, 'وجبات مسائية لأسر حي النسيم', 'approved', hoursAgo(26)).lastInsertRowid as number;
  const oA1 = insOrder.run(
    'RSC-2026-2001', don1, rA1, donor1, ben2, 40, 17, 'completed',
    'NAMAA-RSC-2001', '512904', 'Riyadh', 'Al-Olaya', 'Al-Naseem', hoursAgo(26), hoursAgo(22)
  ).lastInsertRowid as number;
  insEval.run(
    oA1, don1, ben2, donor1,
    5, 5, 4, 5, 5,
    4.8,
    'جودة عالية في التحضير وحرارة مثالية عند التسليم، والتغليف محكم جدًا.',
    hoursAgo(21)
  );

  // 3) Completed + evaluated order for donor2 (Hotel) by ben1
  const rA2 = insReq.run(don2, ben1, 55, 0, 'أطباق ضيافة مغلفة لتوزيع العائلات', 'approved', hoursAgo(30)).lastInsertRowid as number;
  const oA2 = insOrder.run(
    'RSC-2026-2002', don2, rA2, donor2, ben1, 55, 24, 'completed',
    'NAMAA-RSC-2002', '619320', 'Riyadh', 'Diplomatic Quarter', 'Al-Malaz', hoursAgo(30), hoursAgo(25)
  ).lastInsertRowid as number;
  insEval.run(
    oA2, don2, ben1, donor2,
    5, 5, 5, 4, 5,
    4.8,
    'صواني ضيافة نظيفة ومبردة بشكل سليم ومطابقة تمامًا للكمية المعلنة.',
    hoursAgo(24)
  );

  // 4) Completed + evaluated order for donor3 (Bakery) by ben3
  const rA3 = insReq.run(don3, ben3, 30, 0, 'مخبوزات الصباح لمطبخ الحي', 'approved', hoursAgo(20)).lastInsertRowid as number;
  const oA3 = insOrder.run(
    'RSC-2026-2003', don3, rA3, donor3, ben3, 30, 9, 'completed',
    'NAMAA-RSC-2003', '741082', 'Jeddah', 'Al-Rawdah', 'Al-Safa', hoursAgo(20), hoursAgo(17)
  ).lastInsertRowid as number;
  insEval.run(
    oA3, don3, ben3, donor3,
    4, 5, 5, 5, 4,
    4.6,
    'مخبوزات طازجة ومغلفة في صناديق مهواة، وسرعة مميزة في تسليم المخبز.',
    hoursAgo(16)
  );

  // 5) Completed + evaluated order for donor4 (Food Company - Food Baskets) by ben2
  const rA4 = insReq.run(basketDon, ben2, 20, 0, '٢٠ سلة غذائية للأسر المسجلة', 'approved', hoursAgo(36)).lastInsertRowid as number;
  const oA4 = insOrder.run(
    'RSC-2026-2004', basketDon, rA4, donor4, ben2, 20, 80, 'completed',
    'NAMAA-RSC-2004', '884215', 'Riyadh', 'Al-Sulaimaniyah', 'Al-Naseem', hoursAgo(36), hoursAgo(32)
  ).lastInsertRowid as number;
  insEval.run(
    oA4, basketDon, ben2, donor4,
    5, 5, 5, 5, 5,
    5.0,
    'سلال غذائية متكاملة ومرتبة بوضوح مع تواريخ صلاحية طويلة ومطابقة تامة.',
    hoursAgo(31)
  );

  // 6) Completed + evaluated order for donor5 (Grocery Store) by ben4
  const rA5 = insReq.run(groceryDon, ben4, 25, 0, 'مواد تموينية جافة لدار الرعاية', 'approved', hoursAgo(40)).lastInsertRowid as number;
  const oA5 = insOrder.run(
    'RSC-2026-2005', groceryDon, rA5, donor5, ben4, 25, 40, 'completed',
    'NAMAA-RSC-2005', '930174', 'Dammam', 'Al-Shati', 'Al-Faisaliyah', hoursAgo(40), hoursAgo(35)
  ).lastInsertRowid as number;
  insEval.run(
    oA5, groceryDon, ben4, donor5,
    4, 5, 4, 4, 5,
    4.4,
    'عبوات تموينية مختومة ونظيفة مع مطابقة دقيقة للكمية والأصناف.',
    hoursAgo(34)
  );

  // 7) Interactive Unrated Completed Order for charity1@namaa.sa (ben1) from donor4 -> ready to test 5-criteria evaluation immediately!
  const rReadyEval = insReq.run(basketDon, ben1, 15, 0, '١٥ سلة غذائية متكاملة لأسر حي الملز', 'approved', hoursAgo(5)).lastInsertRowid as number;
  insOrder.run(
    'RSC-2026-2010', basketDon, rReadyEval, donor4, ben1, 15, 60, 'completed',
    'NAMAA-RSC-2010', '338412', 'Riyadh', 'Al-Sulaimaniyah', 'Al-Malaz', hoursAgo(5), hoursAgo(2)
  );

  // 8) Interactive Approved Order awaiting Charity Receipt Confirmation for charity1@namaa.sa (ben1) from donor2 -> ready to test "Confirm Receipt"!
  const rAwaitingReceipt = insReq.run(don2, ben1, 20, 0, 'صواني ضيافة مبردة للاستلام المسائي', 'approved', hoursAgo(2)).lastInsertRowid as number;
  insOrder.run(
    'RSC-2026-2011', don2, rAwaitingReceipt, donor2, ben1, 20, 9, 'awaiting_pickup',
    'NAMAA-RSC-2011', '649120', 'Riyadh', 'Diplomatic Quarter', 'Al-Malaz', hoursAgo(2), hoursAgo(1)
  );

  // 9) Interactive Pending Charity Request for donor1@namaa.sa (from ben2) -> ready for Establishment to test Approve / Reject!
  insReq.run(don1, ben2, 25, 0, 'نرغب في استلام ٢٥ وجبة ساخنة لتوزيعها اليوم على أسر الحي.', 'pending', hoursAgo(0.5));
}

function seedNeedsWorkflowDemo() {
  db.prepare(`
    UPDATE needs_workflow_ratings
    SET food_quality_choice = CASE WHEN stars >= 4 THEN 'excellent' ELSE 'good' END,
        packaging_choice = CASE WHEN stars = 5 THEN 'excellent' ELSE 'good' END,
        punctuality_choice = CASE WHEN stars >= 4 THEN 'excellent' ELSE 'good' END,
        quantity_match_choice = CASE WHEN stars >= 4 THEN 'yes' ELSE 'somewhat' END
    WHERE is_sample = 1 AND food_quality_choice = ''
  `).run();

  const existingCharities = (
    db.prepare('SELECT COUNT(*) as c FROM needs_demo_charities').get() as { c: number }
  ).c;
  if (existingCharities > 0) return;

  const insCharity = db.prepare(`
    INSERT INTO needs_demo_charities (slug, name_ar, name_en, city, district, logo_code, license_note, description_ar, is_sample)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const chOrphans = insCharity.run(
    'makkah-orphans',
    'جمعية دار الأيتام – مكة المكرمة',
    'Dar Al-Aytam Society – Makkah',
    'Makkah',
    'العزيزية',
    'أيتام',
    'بيانات عرض تجريبية · مكة المكرمة',
    'جمعية تجريبية لرعاية الأيتام وتأمين الوجبات اليومية للأسر المستفيدة في مكة المكرمة.'
  ).lastInsertRowid as number;

  const chFamilies = insCharity.run(
    'riyadh-families',
    'جمعية رعاية الأسر – الرياض',
    'Family Care Society – Riyadh',
    'Riyadh',
    'الملز',
    'أسر',
    'بيانات عرض تجريبية · الرياض',
    'جمعية تجريبية لدعم الأسر المتعففة وتنسيق الوجبات اليومية في مدينة الرياض.'
  ).lastInsertRowid as number;

  const chAlBir = insCharity.run(
    'jeddah-albir',
    'جمعية البر – جدة',
    'Al-Bir Society – Jeddah',
    'Jeddah',
    'الصفا',
    'البر',
    'بيانات عرض تجريبية · جدة',
    'جمعية تجريبية لتوزيع الوجبات والتموين الغذائي في أحياء مدينة جدة.'
  ).lastInsertRowid as number;

  const chSanabil = insCharity.run(
    'dammam-sanabil',
    'جمعية سنابل الإحسان – الدمام',
    'Sanabil Al-Ihsan – Dammam',
    'Dammam',
    'الفيصلية',
    'سنابل',
    'بيانات عرض تجريبية · الدمام',
    'جمعية تجريبية لخدمة كبار السن والأسر المحتاجة في المنطقة الشرقية.'
  ).lastInsertRowid as number;

  const insRest = db.prepare(`
    INSERT INTO needs_demo_restaurants (slug, name_ar, name_en, category, city, district, logo_code, is_sample)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const rMadhaq = insRest.run(
    'rest-madhaq',
    'مطعم مذاق',
    'Madhaq Restaurant',
    'restaurant',
    'Makkah',
    'العزيزية',
    'مذاق'
  ).lastInsertRowid as number;

  const rDiyafa = insRest.run(
    'rest-diyafa',
    'مطعم الضيافة',
    'Al-Diyafa Restaurant',
    'restaurant',
    'Riyadh',
    'العليا',
    'ضيافة'
  ).lastInsertRowid as number;

  const rKhair = insRest.run(
    'rest-khair',
    'مطعم الخير',
    'Al-Khair Restaurant',
    'restaurant',
    'Jeddah',
    'الروضة',
    'الخير'
  ).lastInsertRowid as number;

  const rSaada = insRest.run(
    'bakery-saada',
    'مخابز السعادة',
    'Al-Saada Bakery',
    'bakery',
    'Dammam',
    'الشاطئ',
    'سعادة'
  ).lastInsertRowid as number;

  const rAtaa = insRest.run(
    'partner-ataa',
    'أسواق العطاء الشريكة',
    'Al-Ataa Partner Markets',
    'retail',
    'Riyadh',
    'الياسمين',
    'عطاء'
  ).lastInsertRowid as number;

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const todayStr = new Date().toISOString().slice(0, 10);

  const insReq = db.prepare(`
    INSERT INTO needs_workflow_requests (
      request_code, charity_id, food_type, food_type_ar, category, quantity_meals,
      needed_date, notes, stage, approved_offer_id, is_sample,
      published_at, offer_submitted_at, awaiting_approval_at, offer_approved_at,
      in_progress_at, restaurant_delivered_at, charity_received_at, charity_rated_at, closed_archived_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insOffer = db.prepare(`
    INSERT INTO needs_workflow_offers (
      request_id, restaurant_id, offered_meals, food_details, available_at, extra_notes, status, is_sample, created_at, responded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  const updApprovedOffer = db.prepare(`
    UPDATE needs_workflow_requests SET approved_offer_id = ? WHERE id = ?
  `);

  const insRating = db.prepare(`
    INSERT INTO needs_workflow_ratings (
      request_id, charity_id, restaurant_id, stars,
      food_quality_choice, packaging_choice, punctuality_choice, quantity_match_choice, thank_you_photo_url,
      comment, is_sample, created_at
    )
    VALUES (?, ?, ?, ?, 'excellent', 'excellent', 'excellent', 'yes', '', ?, 1, ?)
  `);

  // 1) NEED-2026-101: Makkah Orphans — 100 lunch meals, Stage 3 (awaiting_approval) with 2 competing restaurant offers!
  const req101 = insReq.run(
    'NEED-2026-101', chOrphans,
    'Hot Lunch Meals (100 Portions)', 'وجبات غداء ساخنة (١٠٠ وجبة)', 'cooked_meals', 100,
    todayStr, 'يفضل تغليف فردي جاهز للتوزيع على الأسر والأيتام قبل الساعة ٤ عصرًا.',
    'awaiting_approval', null,
    hoursAgo(4), hoursAgo(2.5), hoursAgo(2.5), '', '', '', '', '', '',
    hoursAgo(4), hoursAgo(2)
  ).lastInsertRowid as number;
  insOffer.run(
    req101, rMadhaq, 100,
    'كبسة دجاج طازجة مع سلطة خضراء وعبوات مياه مغلفة حراريًا',
    `${todayStr} · 15:00`,
    'جاهزة بالكامل في عبوات محكمة الإغلاق.',
    'pending', hoursAgo(2.5), ''
  );
  insOffer.run(
    req101, rKhair, 60,
    '٦٠ وجبة أرز بخاري ودجاج مشوي مع فواكه موسمية',
    `${todayStr} · 15:30`,
    'يمكن توفير ٦٠ وجبة كمساهمة جزئية اليوم.',
    'pending', hoursAgo(2), ''
  );

  // 2) NEED-2026-102: Riyadh Families — 80 hot dinner meals, Stage 1 (published — awaiting restaurant offers)
  insReq.run(
    'NEED-2026-102', chFamilies,
    'Warm Evening Dinner Meals (80 Portions)', 'وجبات عشاء ساخنة للأسر (٨٠ وجبة)', 'cooked_meals', 80,
    todayStr, 'احتياج مسائي متاح للمطاعم والمنشآت لتقديم العروض.',
    'published', null,
    hoursAgo(2), '', '', '', '', '', '', '', '',
    hoursAgo(2), hoursAgo(2)
  );

  // 3) NEED-2026-103: Jeddah Al-Bir — 120 breakfast & bakery boxes, Stage 6 (restaurant_delivered — awaiting charity confirmation)
  const req103 = insReq.run(
    'NEED-2026-103', chAlBir,
    'Breakfast & Bakery Packs (120 Packs)', 'عبوات إفطار ومخبوزات طازجة (١٢٠ عبوة)', 'bakery', 120,
    todayStr, 'سلات إفطار ومخبوزات صباحية لأحياء الصفا والروضة.',
    'restaurant_delivered', null,
    hoursAgo(8), hoursAgo(7), hoursAgo(7), hoursAgo(6), hoursAgo(4.5), hoursAgo(1.5), '', '', '',
    hoursAgo(8), hoursAgo(1.5)
  ).lastInsertRowid as number;
  const off103 = insOffer.run(
    req103, rKhair, 120,
    '١٢٠ عبوة فطائر ومعجنات صباحية طازجة وعصائر طبيعية',
    `${todayStr} · 08:30`,
    'تم تسليم العبوات لبوابة الجمعية.',
    'approved', hoursAgo(7), hoursAgo(6)
  ).lastInsertRowid as number;
  updApprovedOffer.run(off103, req103);

  // 4) NEED-2026-108: Riyadh Families — 110 lunch meals, Stage 7 (charity_received — ready to rate!)
  const req108 = insReq.run(
    'NEED-2026-108', chFamilies,
    'Family Lunch Boxes (110 Meals)', 'وجبات غداء عائلية متكاملة (١١٠ وجبة)', 'cooked_meals', 110,
    todayStr, 'تم تأكيد الاستلام في مقر الجمعية بالملز وبانتظار التقييم.',
    'charity_received', null,
    hoursAgo(12), hoursAgo(11), hoursAgo(11), hoursAgo(10), hoursAgo(8), hoursAgo(5), hoursAgo(3), '', '',
    hoursAgo(12), hoursAgo(3)
  ).lastInsertRowid as number;
  const off108 = insOffer.run(
    req108, rDiyafa, 110,
    '١١٠ وجبة مندي لحم ودجاج مع خضار مشوية',
    `${todayStr} · 13:00`,
    'سلمت عبر مركبة مبردة/معزولة حراريًا.',
    'approved', hoursAgo(11), hoursAgo(10)
  ).lastInsertRowid as number;
  updApprovedOffer.run(off108, req108);

  // 5) NEED-2026-104: Completed & Rated (Closed Stage 9) — Makkah Orphans + مطعم مذاق (5 stars)
  const req104 = insReq.run(
    'NEED-2026-104', chOrphans,
    'Evening Meals for Orphans (75 Meals)', 'وجبات عشاء للأيتام (٧٥ وجبة)', 'cooked_meals', 75,
    todayStr, 'طلب مكتمل ومُغلق ضمن سجل الإنجازات.',
    'closed_archived', null,
    hoursAgo(32), hoursAgo(30), hoursAgo(30), hoursAgo(28), hoursAgo(26), hoursAgo(24), hoursAgo(23), hoursAgo(22), hoursAgo(22),
    hoursAgo(32), hoursAgo(22)
  ).lastInsertRowid as number;
  const off104 = insOffer.run(
    req104, rMadhaq, 75,
    '٧٥ وجبة أرز ولحم طازج مع تمر ومياه',
    'أمس · 18:30',
    'توصيل مباشر لمقر الجمعية.',
    'approved', hoursAgo(30), hoursAgo(28)
  ).lastInsertRowid as number;
  updApprovedOffer.run(off104, req104);
  insRating.run(req104, chOrphans, rMadhaq, 5, 'وجبات دافئة وتغليف محكم ووصول في الموعد المحدد.', hoursAgo(22));

  // 6) NEED-2026-105: Completed & Rated (Closed Stage 9) — Riyadh Families + مطعم الضيافة (5 stars)
  const req105 = insReq.run(
    'NEED-2026-105', chFamilies,
    'Hospitality Family Platters (90 Meals)', 'وجبات ضيافة للأسر المتعففة (٩٠ وجبة)', 'catering', 90,
    todayStr, 'طلب مكتمل ومُغلق ضمن سجل الإنجازات.',
    'closed_archived', null,
    hoursAgo(48), hoursAgo(46), hoursAgo(46), hoursAgo(44), hoursAgo(42), hoursAgo(40), hoursAgo(39), hoursAgo(38), hoursAgo(38),
    hoursAgo(48), hoursAgo(38)
  ).lastInsertRowid as number;
  const off105 = insOffer.run(
    req105, rDiyafa, 90,
    '٩٠ وجبة مشويات وأرز مبهر ومقبلات مغلفة',
    'قبل يومين · 19:00',
    'تنسيق ممتاز مع فريق الاستلام.',
    'approved', hoursAgo(46), hoursAgo(44)
  ).lastInsertRowid as number;
  updApprovedOffer.run(off105, req105);
  insRating.run(req105, chFamilies, rDiyafa, 5, 'تعاون رائع وجودة عالية في التحضير والالتزام بالوقت.', hoursAgo(38));

  // 7) NEED-2026-106: Completed & Rated (Closed Stage 9) — Jeddah Al-Bir + مطعم مذاق (4 stars)
  const req106 = insReq.run(
    'NEED-2026-106', chAlBir,
    'Balanced Family Meals (60 Meals)', 'وجبات غذائية متكاملة (٦٠ وجبة)', 'cooked_meals', 60,
    todayStr, 'طلب مكتمل ومُغلق ضمن سجل الإنجازات.',
    'closed_archived', null,
    hoursAgo(60), hoursAgo(58), hoursAgo(58), hoursAgo(56), hoursAgo(54), hoursAgo(52), hoursAgo(51), hoursAgo(50), hoursAgo(50),
    hoursAgo(60), hoursAgo(50)
  ).lastInsertRowid as number;
  const off106 = insOffer.run(
    req106, rMadhaq, 60,
    '٦٠ وجبة دجاج مشوي وأرز وخضار سوتيه',
    'قبل يومين · 14:00',
    'جاهزة للتوزيع المباشر.',
    'approved', hoursAgo(58), hoursAgo(56)
  ).lastInsertRowid as number;
  updApprovedOffer.run(off106, req106);
  insRating.run(req106, chAlBir, rMadhaq, 4, 'كمية وافية وتنسيق سريع مع الجمعية.', hoursAgo(50));

  // 8) NEED-2026-107: Completed & Rated (Closed Stage 9) — Dammam Sanabil + مخابز السعادة (5 stars)
  const req107 = insReq.run(
    'NEED-2026-107', chSanabil,
    'Fresh Bakery Baskets (50 Packs)', 'سلات مخبوزات طازجة (٥٠ سلة)', 'bakery', 50,
    todayStr, 'طلب مكتمل ومُغلق ضمن سجل الإنجازات.',
    'closed_archived', null,
    hoursAgo(72), hoursAgo(70), hoursAgo(70), hoursAgo(68), hoursAgo(66), hoursAgo(64), hoursAgo(63), hoursAgo(62), hoursAgo(62),
    hoursAgo(72), hoursAgo(62)
  ).lastInsertRowid as number;
  const off107 = insOffer.run(
    req107, rSaada, 50,
    '٥٠ سلة خبز ومعجنات طازجة مع عبوات تمر',
    'قبل ٣ أيام · 09:00',
    'سلمت مغلفة بالكامل.',
    'approved', hoursAgo(70), hoursAgo(68)
  ).lastInsertRowid as number;
  updApprovedOffer.run(off107, req107);
  insRating.run(req107, chSanabil, rSaada, 5, 'مخبوزات طازجة ومعبأة بعناية فائقة.', hoursAgo(62));

  // 9) NEED-2026-109: Completed & Rated (Closed Stage 9) — Riyadh Families + أسواق العطاء الشريكة (4 stars)
  const req109 = insReq.run(
    'NEED-2026-109', chFamilies,
    'Pantry & Produce Support Boxes (70 Packs)', 'سلات غذائية ومنتجات طازجة (٧٠ سلة)', 'produce', 70,
    todayStr, 'طلب مكتمل ومُغلق ضمن سجل الإنجازات.',
    'closed_archived', null,
    hoursAgo(84), hoursAgo(82), hoursAgo(82), hoursAgo(80), hoursAgo(78), hoursAgo(76), hoursAgo(75), hoursAgo(74), hoursAgo(74),
    hoursAgo(84), hoursAgo(74)
  ).lastInsertRowid as number;
  const off109 = insOffer.run(
    req109, rAtaa, 70,
    '٧٠ سلة فواكه وخضار ومواد تموينية أساسية',
    'قبل ٣ أيام · 16:00',
    'مغلفة في صناديق مبردة.',
    'approved', hoursAgo(82), hoursAgo(80)
  ).lastInsertRowid as number;
  updApprovedOffer.run(off109, req109);
  insRating.run(req109, chFamilies, rAtaa, 4, 'منتجات طازجة وترتيب ممتاز للصناديق.', hoursAgo(74));
}

function seedTargetedCommercialPartners() {
  const count = (db.prepare('SELECT COUNT(*) as c FROM commercial_partners').get() as { c: number }).c;
  if (count > 0) return;

  const insertPartner = db.prepare(`
    INSERT INTO commercial_partners (slug, name_en, name_ar, partnership_status, target_note_en, target_note_ar)
    VALUES (?, ?, ?, 'targeted', ?, ?)
  `);

  const insertBranch = db.prepare(`
    INSERT INTO partner_branches (
      partner_id, branch_name, branch_name_ar, city, district, pickup_address, manager_name, phone, lat, lng
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const pandaId = insertPartner.run(
    'panda',
    'Panda',
    'بنده',
    'Targeted retail partner (outreach / pilot readiness — no official partnership claimed).',
    'جهة تجارية مستهدفة (قيد الاستهداف والتنسيق — لم تُعتمد الشراكة رسمياً بعد).'
  ).lastInsertRowid as number;

  insertBranch.run(pandaId, 'Panda Hypermarket – Al-Olaya', 'هايبر بنده – العليا', 'Riyadh', 'Al-Olaya', 'Olaya St, Receiving Gate 3', 'Majid Al-Harthi', '+966 50 111 2001', 24.7021, 46.6789);
  insertBranch.run(pandaId, 'Panda Market – Al-Rawdah', 'أسواق بنده – الروضة', 'Jeddah', 'Al-Rawdah', 'Al-Rawdah Rd, Back Loading Bay', 'Sami Al-Juhani', '+966 54 111 2002', 21.5642, 39.1588);

  const othaimId = insertPartner.run(
    'othaim',
    'Othaim Markets',
    'أسواق العثيم',
    'Targeted retail partner (outreach / pilot readiness — no official partnership claimed).',
    'جهة تجارية مستهدفة (قيد الاستهداف والتنسيق — لم تُعتمد الشراكة رسمياً بعد).'
  ).lastInsertRowid as number;

  insertBranch.run(othaimId, 'Othaim Markets – Al-Malaz', 'أسواق العثيم – الملز', 'Riyadh', 'Al-Malaz', 'Salahuddin Al-Ayyubi Rd, Gate B', 'Fahad Al-Anazi', '+966 50 222 3001', 24.6695, 46.7312);
  insertBranch.run(othaimId, 'Othaim Markets – Al-Faisaliyah', 'أسواق العثيم – الفيصلية', 'Dammam', 'Al-Faisaliyah', 'King Fahd Rd, Receiving Dock', 'Bader Al-Dossary', '+966 53 222 3002', 26.3951, 50.0724);

  const alnouriId = insertPartner.run(
    'alnouri',
    'Al Nouri',
    'النوري',
    'Targeted retail partner (outreach / pilot readiness — no official partnership claimed).',
    'جهة تجارية مستهدفة (قيد الاستهداف والتنسيق — لم تُعتمد الشراكة رسمياً بعد).'
  ).lastInsertRowid as number;

  insertBranch.run(alnouriId, 'Al Nouri Supermarket – Al-Safa', 'أسواق النوري – الصفا', 'Jeddah', 'Al-Safa', 'Prince Majid Rd, Service Entrance', 'Adel Al-Sharif', '+966 55 333 4001', 21.5881, 39.2091);

  const carrefourId = insertPartner.run(
    'carrefour',
    'Carrefour',
    'كارفور',
    'Targeted retail partner (outreach / pilot readiness — no official partnership claimed).',
    'جهة تجارية مستهدفة (قيد الاستهداف والتنسيق — لم تُعتمد الشراكة رسمياً بعد).'
  ).lastInsertRowid as number;

  insertBranch.run(carrefourId, 'Carrefour Hypermarket – Al-Yasmin', 'كارفور هايبرماركت – الياسمين', 'Riyadh', 'Al-Yasmin', 'Thumamah Rd, Fresh Dept Dock', 'Rami Al-Ghamdi', '+966 55 444 5001', 24.8154, 46.6512);
  insertBranch.run(carrefourId, 'Carrefour Market – Al-Andalus', 'كارفور ماركت – الأندلس', 'Jeddah', 'Al-Andalus', 'Tahlia St, Loading Area 1', 'Waleed Al-Qahtani', '+966 56 444 5002', 21.5491, 39.1462);
}

function seedExtendedSampleDonations() {
  const donor1 = db.prepare("SELECT id FROM users WHERE email = 'donor1@namaa.sa'").get() as { id: number } | undefined;
  const donor2 = db.prepare("SELECT id FROM users WHERE email = 'donor2@namaa.sa'").get() as { id: number } | undefined;
  const donor3 = db.prepare("SELECT id FROM users WHERE email = 'donor3@namaa.sa'").get() as { id: number } | undefined;
  if (!donor1 || !donor2 || !donor3) return;

  const panda = db.prepare("SELECT id FROM commercial_partners WHERE slug = 'panda'").get() as { id: number } | undefined;
  const othaim = db.prepare("SELECT id FROM commercial_partners WHERE slug = 'othaim'").get() as { id: number } | undefined;
  const alnouri = db.prepare("SELECT id FROM commercial_partners WHERE slug = 'alnouri'").get() as { id: number } | undefined;
  const carrefour = db.prepare("SELECT id FROM commercial_partners WHERE slug = 'carrefour'").get() as { id: number } | undefined;

  const getBranch = (partnerId: number | undefined, city: string) => {
    if (!partnerId) return null;
    return (
      (db
        .prepare('SELECT id, city, district, pickup_address, lat, lng FROM partner_branches WHERE partner_id = ? AND city = ? LIMIT 1')
        .get(partnerId, city) as any) || null
    );
  };

  const pandaRiyadh = getBranch(panda?.id, 'Riyadh');
  const pandaJeddah = getBranch(panda?.id, 'Jeddah');
  const othaimDammam = getBranch(othaim?.id, 'Dammam');
  const alnouriJeddah = getBranch(alnouri?.id, 'Jeddah');
  const carrefourRiyadh = getBranch(carrefour?.id, 'Riyadh');

  const now = Date.now();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000).toISOString();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  const samples = [
    {
      donor_id: donor1.id,
      partner_id: panda?.id ?? null,
      branch_id: pandaRiyadh?.id ?? null,
      food_name: 'Panda Pantry Staples: Rice, Lentils & Olive Oil Packs',
      food_name_ar: 'عبوات تموينية غير مفتوحة: أرز بسمتي وعدس وزيت زيتون',
      category: 'packaged',
      description:
        'Sample Demo Listing: Unopened dry retail pantry packs (basmati rice, red lentils, olive oil) with full shelf validity.',
      description_ar:
        'بيانات تجريبية للعرض التوضيحي (ليست عرضاً حقيقياً): عبوات تموينية جافة غير مفتوحة تشمل أرز بسمتي وعدس وزيت زيتون.',
      quantity_meals: 120,
      available_meals: 120,
      estimated_weight_kg: 60.0,
      photo_url: '/src/assets/images/food_pantry_staples_1795889707649.jpg',
      prepared_at: hoursAgo(2),
      pickup_deadline: hoursFromNow(8),
      packaging_details: '30 sealed retail cartons (4 family pantry packs per carton)',
      storage_requirement: 'ambient',
      ingredients: 'Basmati rice, red lentils, extra virgin olive oil, dry pasta',
      allergens: 'Gluten (pasta)',
      city: pandaRiyadh?.city || 'Riyadh',
      district: pandaRiyadh?.district || 'Al-Olaya',
      pickup_address: pandaRiyadh?.pickup_address || 'Olaya St, Receiving Gate 3',
      lat: pandaRiyadh?.lat || 24.7021,
      lng: pandaRiyadh?.lng || 46.6789,
      urgency: 'high',
      unit_price_sar: 10.0,
      notes: 'Sample demo data — illustrates Panda retail branch packaged surplus workflow.',
    },
    {
      donor_id: donor3.id,
      partner_id: panda?.id ?? null,
      branch_id: pandaJeddah?.id ?? null,
      food_name: 'Panda Fresh Chilled Salads, Dairy & Fruit Bowls',
      food_name_ar: 'سلطات مبردة طازجة وألبان وعبوات فواكه موسمية',
      category: 'produce',
      description:
        'Sample Demo Listing: Sealed chilled produce bowls, yogurt cups, and washed seasonal fruits held at 2–4°C.',
      description_ar:
        'بيانات تجريبية للعرض التوضيحي (ليست عرضاً حقيقياً): سلطات طازجة وألبان وعبوات فواكه مغلفة محفوظة بالتبريد.',
      quantity_meals: 75,
      available_meals: 75,
      estimated_weight_kg: 30.0,
      photo_url: '/src/assets/images/food_chilled_salads_dairy_1795889706866.jpg',
      prepared_at: hoursAgo(1.5),
      pickup_deadline: hoursFromNow(4.5),
      packaging_details: 'Chilled tamper-evident produce crates with cold-chain labels',
      storage_requirement: 'chilled',
      ingredients: 'Mixed greens, tomatoes, fresh yogurt, apples, seasonal citrus',
      allergens: 'Dairy',
      city: pandaJeddah?.city || 'Jeddah',
      district: pandaJeddah?.district || 'Al-Rawdah',
      pickup_address: pandaJeddah?.pickup_address || 'Al-Rawdah Rd, Back Loading Bay',
      lat: pandaJeddah?.lat || 21.5642,
      lng: pandaJeddah?.lng || 39.1588,
      urgency: 'urgent',
      unit_price_sar: 8.5,
      notes: 'Sample demo data — requires chilled transport (0–5°C).',
    },
    {
      donor_id: donor1.id,
      partner_id: othaim?.id ?? null,
      branch_id: othaimDammam?.id ?? null,
      food_name: 'Othaim Frozen Halal Chicken & Mixed Vegetables Cartons',
      food_name_ar: 'كراتين صدور دجاج حلال مجمدة وخضار مشكلة أصلية',
      category: 'packaged',
      description:
        'Sample Demo Listing: Unopened frozen retail protein and mixed vegetable packs maintained at -18°C.',
      description_ar:
        'بيانات تجريبية للعرض التوضيحي (ليست عرضاً حقيقياً): كراتين مجمدة مغلفة لصدور دجاج حلال وخضار مشكلة محفوظة في -١٨ مئوية.',
      quantity_meals: 90,
      available_meals: 90,
      estimated_weight_kg: 45.0,
      photo_url: '/src/assets/images/food_frozen_chicken_veg_1795889708353.jpg',
      prepared_at: hoursAgo(3),
      pickup_deadline: hoursFromNow(9),
      packaging_details: '15 insulated master cartons held in deep-freeze storage',
      storage_requirement: 'frozen',
      ingredients: 'Halal chicken fillets, green peas, carrots, sweet corn',
      allergens: 'None declared',
      city: othaimDammam?.city || 'Dammam',
      district: othaimDammam?.district || 'Al-Faisaliyah',
      pickup_address: othaimDammam?.pickup_address || 'King Fahd Rd, Receiving Dock',
      lat: othaimDammam?.lat || 26.3951,
      lng: othaimDammam?.lng || 50.0724,
      urgency: 'normal',
      unit_price_sar: 14.0,
      notes: 'Sample demo data — demonstrates frozen cold-chain storage filter.',
    },
    {
      donor_id: donor3.id,
      partner_id: alnouri?.id ?? null,
      branch_id: alnouriJeddah?.id ?? null,
      food_name: 'Al Nouri Sealed Arabic Flatbread & Samoon Bakery Packs',
      food_name_ar: 'خبز عربي وصامولي ومعجنات جافة مغلفة أصلية',
      category: 'bakery',
      description:
        'Sample Demo Listing: Same-day packaged Arabic bread, samoon rolls, and dry sesame rusks in sealed bakery bags.',
      description_ar:
        'بيانات تجريبية للعرض التوضيحي (ليست عرضاً حقيقياً): خبز عربي وصامولي وبقسماط بالسمسم في أكياس مخبز محكمة الإغلاق.',
      quantity_meals: 55,
      available_meals: 55,
      estimated_weight_kg: 20.0,
      photo_url: '/src/assets/images/food_arabic_bakery_1795889709211.jpg',
      prepared_at: hoursAgo(2),
      pickup_deadline: hoursFromNow(5),
      packaging_details: '11 food-grade ventilated bakery crates (5 packs each)',
      storage_requirement: 'ambient',
      ingredients: 'Wheat flour, yeast, water, sesame seeds, vegetable oil',
      allergens: 'Gluten, Sesame',
      city: alnouriJeddah?.city || 'Jeddah',
      district: alnouriJeddah?.district || 'Al-Safa',
      pickup_address: alnouriJeddah?.pickup_address || 'Prince Majid Rd, Service Entrance',
      lat: alnouriJeddah?.lat || 21.5881,
      lng: alnouriJeddah?.lng || 39.2091,
      urgency: 'high',
      unit_price_sar: 6.0,
      notes: 'Sample demo data — demonstrates Jeddah Al Nouri branch bakery surplus.',
    },
    {
      donor_id: donor2.id,
      partner_id: carrefour?.id ?? null,
      branch_id: carrefourRiyadh?.id ?? null,
      food_name: 'Carrefour Blast-Frozen Family Meal Trays',
      food_name_ar: 'صواني وجبات عائلية مجمدة بالتبريد السريع وجاهزة للتسخين',
      category: 'catering',
      description:
        'Sample Demo Listing: Sealed ready-to-heat family catering trays prepared cleanly and blast-frozen for safe transport.',
      description_ar:
        'بيانات تجريبية للعرض التوضيحي (ليست عرضاً حقيقياً): صواني وجبات عائلية محكمة الإغلاق ومجمدة بالتبريد السريع.',
      quantity_meals: 65,
      available_meals: 65,
      estimated_weight_kg: 32.5,
      photo_url: '/src/assets/images/food_frozen_meal_trays_1795889710149.jpg',
      prepared_at: hoursAgo(2.5),
      pickup_deadline: hoursFromNow(7),
      packaging_details: '13 sealed foil-lidded multi-portion catering trays',
      storage_requirement: 'frozen',
      ingredients: 'Spiced rice, roasted chicken, grilled vegetables, tomato sauce',
      allergens: 'Dairy',
      city: carrefourRiyadh?.city || 'Riyadh',
      district: carrefourRiyadh?.district || 'Al-Yasmin',
      pickup_address: carrefourRiyadh?.pickup_address || 'Thumamah Rd, Fresh Dept Dock',
      lat: carrefourRiyadh?.lat || 24.8154,
      lng: carrefourRiyadh?.lng || 46.6512,
      urgency: 'high',
      unit_price_sar: 16.0,
      notes: 'Sample demo data — demonstrates Carrefour North Riyadh frozen catering listing.',
    },
    {
      donor_id: donor1.id,
      partner_id: null,
      branch_id: null,
      food_name: 'Hot Chicken Mandi & Spiced Rice Boxes (Makkah)',
      food_name_ar: 'وجبات مندي دجاج ساخنة مع الأرز المبهر (مكة المكرمة)',
      category: 'cooked_meals',
      description:
        'Sample Demo Listing: Freshly cooked hot mandi meals packed individually for evening family distribution in Makkah.',
      description_ar:
        'بيانات تجريبية للعرض التوضيحي (ليست عرضاً حقيقياً): وجبات مندي دجاج طازجة وساخنة معبأة في عبوات فردية نظيفة.',
      quantity_meals: 80,
      available_meals: 80,
      estimated_weight_kg: 34.0,
      photo_url: '/src/assets/images/food_kabsa_meals_1795020720379.jpg',
      prepared_at: hoursAgo(1),
      pickup_deadline: hoursFromNow(3.5),
      packaging_details: '80 individual insulated thermal meal boxes held above 62°C',
      storage_requirement: 'hot',
      ingredients: 'Basmati rice, halal chicken, saffron, raisins, cardamom',
      allergens: 'None declared',
      city: 'Makkah',
      district: 'Al-Aziziyah',
      pickup_address: 'Al-Masjid Al-Haram Rd, Al-Aziziyah Kitchen Gate 1',
      lat: 21.4021,
      lng: 39.8588,
      urgency: 'urgent',
      unit_price_sar: 12.0,
      notes: 'Sample demo data — showcases Makkah cooked hot meals listing.',
    },
    {
      donor_id: donor2.id,
      partner_id: null,
      branch_id: null,
      food_name: 'Chilled Corporate Catering Sandwiches & Mezzeh Boxes (Khobar)',
      food_name_ar: 'صناديق ساندويتشات ومقبلات ضيافة مبردة (الخبر)',
      category: 'catering',
      description:
        'Sample Demo Listing: Untouched chilled conference lunch boxes including club sandwiches, hummus, and tabbouleh.',
      description_ar:
        'بيانات تجريبية للعرض التوضيحي (ليست عرضاً حقيقياً): صناديق ضيافة ومؤتمرات مبردة غير ممسوسة تشمل ساندويتشات وحمص وتبولة.',
      quantity_meals: 50,
      available_meals: 50,
      estimated_weight_kg: 22.0,
      photo_url: '/src/assets/images/food_catering_sandwiches_1795889709327.jpg',
      prepared_at: hoursAgo(1.5),
      pickup_deadline: hoursFromNow(5.5),
      packaging_details: '10 sealed catering platters with chilled gel packs',
      storage_requirement: 'chilled',
      ingredients: 'Whole wheat bread, grilled chicken, halloumi, chickpeas, tahini, parsley',
      allergens: 'Gluten, Dairy, Sesame',
      city: 'Khobar',
      district: 'Al-Corniche',
      pickup_address: 'Prince Turki St, Banquet Service Bay, Khobar',
      lat: 26.2882,
      lng: 50.2145,
      urgency: 'high',
      unit_price_sar: 18.0,
      notes: 'Sample demo data — showcases Khobar chilled hotel catering listing.',
    },
    {
      donor_id: donor3.id,
      partner_id: null,
      branch_id: null,
      food_name: 'Madinah Ajwa Dates & Seasonal Fruit Gift Crates',
      food_name_ar: 'عبوات تمور عجوة المدينة وفواكه موسمية طازجة',
      category: 'produce',
      description:
        'Sample Demo Listing: Cleanly boxed Madinah Ajwa dates paired with fresh apples and oranges ready for charity pickup.',
      description_ar:
        'بيانات تجريبية للعرض التوضيحي (ليست عرضاً حقيقياً): عبوات تمور عجوة المدينة المنورة الفاخرة مع فواكه موسمية طازجة.',
      quantity_meals: 70,
      available_meals: 70,
      estimated_weight_kg: 28.0,
      photo_url: '/src/assets/images/food_dates_fruits_1795020721015.jpg',
      prepared_at: hoursAgo(2),
      pickup_deadline: hoursFromNow(10),
      packaging_details: '14 ventilated food-grade produce crates (5 packs per crate)',
      storage_requirement: 'ambient',
      ingredients: 'Madinah Ajwa dates, red apples, navel oranges',
      allergens: 'None declared',
      city: 'Madinah',
      district: 'Quba',
      pickup_address: 'Quba Avenue, Distribution Yard 4, Madinah',
      lat: 24.4426,
      lng: 39.6168,
      urgency: 'normal',
      unit_price_sar: 9.0,
      notes: 'Sample demo data — showcases Madinah ambient dates & produce listing.',
    },
  ];

  const existsStmt = db.prepare('SELECT id, photo_url FROM donations WHERE food_name = ? AND is_sample = 1 LIMIT 1');
  const syncPhotoStmt = db.prepare('UPDATE donations SET photo_url = ? WHERE id = ? AND is_sample = 1');
  const insertSample = db.prepare(`
    INSERT INTO donations (
      donor_id, food_name, food_name_ar, category, description, description_ar,
      quantity_meals, available_meals, estimated_weight_kg, photo_url, prepared_at,
      pickup_deadline, packaging_details, storage_requirement, ingredients, allergens,
      city, district, pickup_address, lat, lng, urgency, safety_confirmed, notes,
      partner_id, branch_id, unit_price_sar, status, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 'active', 1)
  `);

  db.transaction(() => {
    for (const s of samples) {
      const existing = existsStmt.get(s.food_name) as { id: number; photo_url: string } | undefined;
      if (existing) {
        if (existing.photo_url !== s.photo_url) {
          syncPhotoStmt.run(s.photo_url, existing.id);
        }
        continue;
      }
      insertSample.run(
        s.donor_id,
        s.food_name,
        s.food_name_ar,
        s.category,
        s.description,
        s.description_ar,
        s.quantity_meals,
        s.available_meals,
        s.estimated_weight_kg,
        s.photo_url,
        s.prepared_at,
        s.pickup_deadline,
        s.packaging_details,
        s.storage_requirement,
        s.ingredients,
        s.allergens,
        s.city,
        s.district,
        s.pickup_address,
        s.lat,
        s.lng,
        s.urgency,
        s.notes,
        s.partner_id,
        s.branch_id,
        s.unit_price_sar
      );
    }
  })();
}

function seedDemoContributions() {
  const count = (db.prepare('SELECT COUNT(*) as c FROM demo_contributions').get() as { c: number }).c;
  if (count > 0) return;

  const sampleDon1 = db
    .prepare('SELECT id, unit_price_sar FROM donations WHERE unit_price_sar > 0 ORDER BY id ASC LIMIT 1')
    .get() as { id: number; unit_price_sar: number } | undefined;
  const sampleDon2 = db
    .prepare('SELECT id, unit_price_sar FROM donations WHERE unit_price_sar > 0 ORDER BY id DESC LIMIT 1')
    .get() as { id: number; unit_price_sar: number } | undefined;
  const ben1 = db
    .prepare("SELECT id FROM users WHERE role = 'beneficiary' AND verification_status = 'verified' ORDER BY id ASC LIMIT 1")
    .get() as { id: number } | undefined;
  const ben2 = db
    .prepare("SELECT id FROM users WHERE role = 'beneficiary' AND verification_status = 'verified' ORDER BY id DESC LIMIT 1")
    .get() as { id: number } | undefined;

  if (!sampleDon1 || !ben1) return;

  const insertDemo = db.prepare(`
    INSERT INTO demo_contributions (
      tracking_code, donation_id, beneficiary_id, contributor_name, quantity, unit_price_sar, total_amount_sar, stage, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const p1 = sampleDon1.unit_price_sar || 10;
  insertDemo.run('CONTRIB-2026-1001', sampleDon1.id, ben1.id, 'مساهم تجريبي · الرياض', 5, p1, p1 * 5, 'charity_pickup');

  if (sampleDon2) {
    const p2 = sampleDon2.unit_price_sar || 12;
    insertDemo.run('CONTRIB-2026-1002', sampleDon2.id, (ben2 || ben1).id, 'مساهم تجريبي · مكة', 10, p2, p2 * 10, 'distributed');
  }
}

function seedInitialData() {
  const existingCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (existingCount > 0) return;

  const defaultPassHash = hashPassword('Namaa2026!');

  const insertUser = db.prepare(`
    INSERT INTO users (
      email, password_hash, name, name_ar, role, organization_name, organization_name_ar,
      city, district, phone, lat, lng, verification_status, license_number, safety_certificate,
      capacity_meals, storage_types, vehicle_type, coverage_area, trust_score, trust_tier, points, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  // Donors (1, 2, 3)
  const donor1 = insertUser.run(
    'donor1@namaa.sa', defaultPassHash,
    'Khalid Al-Otaibi', 'خالد العتيبي', 'donor',
    'Al-Najd Hospitality Kitchen', 'مطبخ نجد للضيافة',
    'Riyadh', 'Al-Olaya', '+966 50 412 8801', 24.6949, 46.6852,
    'verified', 'CR-1010482910', 'SFDA-RYD-8821',
    0, 'hot,chilled', '', '', 94, 'Gold', 0
  ).lastInsertRowid as number;

  const donor2 = insertUser.run(
    'donor2@namaa.sa', defaultPassHash,
    'Sara Al-Sulaiman', 'سارة السليمان', 'donor',
    'Riyadh Grand Palms Hotel', 'فندق نخيل الرياض الكبير',
    'Riyadh', 'Diplomatic Quarter', '+966 55 219 7702', 24.6762, 46.6258,
    'verified', 'CR-1010665120', 'SFDA-RYD-4102',
    0, 'hot,chilled,frozen', '', '', 88, 'Silver', 0
  ).lastInsertRowid as number;

  const donor3 = insertUser.run(
    'donor3@namaa.sa', defaultPassHash,
    'Omar Al-Zahrani', 'عمر الزهراني', 'donor',
    'Qoot Artisan Bakery', 'مخبز قوت الحرفي',
    'Jeddah', 'Al-Rawdah', '+966 54 881 3021', 21.5619, 39.1558,
    'verified', 'CR-4030198842', 'SFDA-JED-1934',
    0, 'ambient,chilled', '', '', 92, 'Gold', 0
  ).lastInsertRowid as number;

  // Beneficiaries (4, 5, 6, 7)
  const ben1 = insertUser.run(
    'charity1@namaa.sa', defaultPassHash,
    'Abdullah Al-Dosari', 'عبدالله الدوسري', 'beneficiary',
    'Al-Bir Charitable Society – Riyadh', 'جمعية البر الخيرية – الرياض',
    'Riyadh', 'Al-Malaz', '+966 50 772 9011', 24.6648, 46.7279,
    'verified', 'NCSC-00412', 'BALADIYA-CHAR-412',
    180, 'hot,chilled,ambient', '', '', 95, 'Gold', 0
  ).lastInsertRowid as number;

  const ben2 = insertUser.run(
    'charity2@namaa.sa', defaultPassHash,
    'Maha Al-Shehri', 'مها الشهري', 'beneficiary',
    'Sanad Family & Orphan Care', 'جمعية سند لرعاية الأيتام والأسر',
    'Riyadh', 'Al-Naseem', '+966 56 334 1102', 24.7288, 46.8181,
    'verified', 'NCSC-00789', 'BALADIYA-CHAR-789',
    120, 'hot,chilled,ambient', '', '', 91, 'Gold', 0
  ).lastInsertRowid as number;

  const ben3 = insertUser.run(
    'charity3@namaa.sa', defaultPassHash,
    'Hassan Al-Ghamdi', 'حسن الغامدي', 'beneficiary',
    'Ihsan Community Kitchen – Jeddah', 'مطبخ إحسان المجتمعي – جدة',
    'Jeddah', 'Al-Safa', '+966 55 901 4450', 21.5847, 39.2055,
    'verified', 'NCSC-01124', 'BALADIYA-CHAR-1124',
    200, 'hot,chilled,frozen,ambient', '', '', 89, 'Silver', 0
  ).lastInsertRowid as number;

  const ben4 = insertUser.run(
    'charity4@namaa.sa', defaultPassHash,
    'Latifa Al-Subaie', 'لطيفة السبيعي', 'beneficiary',
    'Al-Wafa Elderly Care Home', 'دار الوفاء لرعاية المسنين',
    'Dammam', 'Al-Faisaliyah', '+966 53 612 9087', 26.3927, 50.0681,
    'verified', 'NCSC-01305', 'BALADIYA-CHAR-1305',
    90, 'hot,chilled', '', '', 93, 'Gold', 0
  ).lastInsertRowid as number;

  // Volunteers (8, 9)
  const vol1 = insertUser.run(
    'volunteer1@namaa.sa', defaultPassHash,
    'Tariq Al-Harbi', 'طارق الحربي', 'volunteer',
    'NAMAA Ambassador – Central Riyadh', 'سفير نماء – وسط الرياض',
    'Riyadh', 'Al-Murabba', '+966 50 993 2014', 24.6476, 46.7107,
    'verified', 'AMB-RYD-104', 'COLD-CHAIN-CERT-04',
    60, 'hot,chilled', 'Refrigerated Van', 'Al-Olaya, Al-Malaz, Al-Murabba, Al-Naseem', 96, 'Gold', 420
  ).lastInsertRowid as number;

  const vol2 = insertUser.run(
    'volunteer2@namaa.sa', defaultPassHash,
    'Noura Al-Qahtani', 'نورة القحطاني', 'volunteer',
    'NAMAA Ambassador – North Riyadh', 'سفيرة نماء – شمال الرياض',
    'Riyadh', 'Al-Yasmin', '+966 55 811 4099', 24.8123, 46.6475,
    'verified', 'AMB-RYD-209', 'FOOD-TRANSPORT-CERT-09',
    45, 'hot,chilled,ambient', 'Insulated SUV', 'Diplomatic Quarter, Al-Olaya, North Riyadh', 87, 'Silver', 260
  ).lastInsertRowid as number;

  // Admin (10)
  const admin1 = insertUser.run(
    'admin@namaa.sa', defaultPassHash,
    'Faisal Al-Mansour', 'فيصل المنصور', 'admin',
    'NAMAA Platform Governance', 'إدارة منصة نماء',
    'Riyadh', 'KAFD', '+966 11 400 9000', 24.7648, 46.6416,
    'verified', 'NAMAA-ADMIN-01', 'OPS-GOV-2026',
    0, '', '', '', 100, 'Gold', 0
  ).lastInsertRowid as number;

  // Pending verification sample user (for Admin review demonstration)
  const pendingDonor = insertUser.run(
    'pending-kitchen@namaa.sa', defaultPassHash,
    'Yasser Al-Mutairi', 'ياسر المطيري', 'donor',
    'Diriyah Heritage Catering', 'ضيافة الدرعية التراثية',
    'Riyadh', 'Diriyah', '+966 50 321 6540', 24.7341, 46.5772,
    'pending', 'CR-1010994102', 'SFDA-RYD-PENDING',
    0, 'hot,chilled', '', '', 80, 'Silver', 0
  ).lastInsertRowid as number;

  db.prepare(`
    INSERT INTO verification_submissions (user_id, document_type, license_number, authority_name, notes, status)
    VALUES (?, 'Commercial Registration & SFDA Permit', 'CR-1010994102', 'Saudi Food & Drug Authority (SFDA)', 'Heritage event catering kitchen applying to publish daily evening banquet surplus.', 'pending')
  `).run(pendingDonor);

  const now = Date.now();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000).toISOString();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  // Seed Daily Needs (احتياج اليوم)
  const insertNeed = db.prepare(`
    INSERT INTO daily_needs (
      beneficiary_id, title, title_ar, category, meals_needed, meals_fulfilled,
      storage_available, preferred_window, city, district, urgency, notes, status, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  insertNeed.run(
    ben1,
    'Hot Evening Family Meals (60 Portions)', 'وجبات عشاء ساخنة للأسر (٦٠ وجبة)',
    'cooked_meals', 60, 0, 'hot', '17:30 - 20:30',
    'Riyadh', 'Al-Malaz', 'urgent',
    'Individual sealed containers preferred for 15 registered families.', 'open'
  );

  insertNeed.run(
    ben2,
    'Prepared Rice & Protein Meals (40 Portions)', 'وجبات أرز وبروتين مطبوخة (٤٠ وجبة)',
    'cooked_meals', 40, 0, 'hot', '18:00 - 21:00',
    'Riyadh', 'Al-Naseem', 'high',
    'Nut-free preferred; warm holding cabinets available on-site.', 'open'
  );

  insertNeed.run(
    ben3,
    'Morning Bakery & Breakfast Packs (80 Packs)', 'مخبوزات ووجبات إفطار صباحية (٨٠ عبوة)',
    'bakery', 80, 20, 'ambient', '07:00 - 11:00',
    'Jeddah', 'Al-Safa', 'normal',
    'Fresh bread, pastries, and dry breakfast items for community kitchen.', 'partially_met'
  );

  insertNeed.run(
    ben4,
    'Fresh Dates & Seasonal Fruit Crates (50 Portions)', 'تمور وفواكه موسمية طازجة (٥٠ حصة)',
    'produce', 50, 0, 'chilled', '14:00 - 19:00',
    'Dammam', 'Al-Faisaliyah', 'normal',
    'Soft seasonal fruits and Sukkari dates suitable for elderly residents.', 'open'
  );

  // Seed Food Donations
  const insertDonation = db.prepare(`
    INSERT INTO donations (
      donor_id, food_name, food_name_ar, category, description, description_ar,
      quantity_meals, available_meals, estimated_weight_kg, photo_url, prepared_at,
      pickup_deadline, packaging_details, storage_requirement, ingredients, allergens,
      city, district, pickup_address, lat, lng, urgency, safety_confirmed, notes, status, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1)
  `);

  const don1 = insertDonation.run(
    donor1,
    'Saudi Chicken Kabsa & Herb Rice (100 Meals)', 'كبسة دجاج سعودية بالزعفران والأرز (١٠٠ وجبة)',
    'cooked_meals',
    'Freshly prepared banquet-grade chicken kabsa from afternoon corporate hospitality order. Individually sealed in food-grade polypropylene containers held at 65°C.',
    'كبسة دجاج طازجة عالية الجودة من مأدبة ضيافة مسائية، معبأة في عبوات غذائية محكمة الإغلاق ومحفوظة في درجة حرارة ٦٥ مئوية.',
    100, 100, 42.5, '/src/assets/images/food_kabsa_meals_1795020720379.jpg',
    hoursAgo(1.5), hoursFromNow(3.5),
    '100 individual tamper-evident microwave-safe meal boxes with utensils',
    'hot',
    'Basmati rice, halal roasted chicken, saffron, cardamom, tomatoes, toasted almonds',
    'Tree nuts (almonds garnish)',
    'Riyadh', 'Al-Olaya', 'King Fahd Branch Rd, Loading Bay 2, Al-Olaya', 24.6949, 46.6852,
    'urgent', 'Can be split between two verified Riyadh charities (e.g. 60 + 40 meals).', 'active'
  ).lastInsertRowid as number;

  const don2 = insertDonation.run(
    donor3,
    'Artisan Sourdough, Sesame Flatbreads & Croissants', 'خبز الساوردو وفطائر السمسم والكرواسون الطازج',
    'bakery',
    'Same-day morning bake surplus carefully boxed in unbleached ventilated kraft bakery cartons.',
    'فائض مخبوزات صباح اليوم الطازجة، مرتبة في صناديق كرافت غذائية مهواة.',
    60, 40, 18.0, '/src/assets/images/food_artisan_bakery_1795020720247.jpg',
    hoursAgo(3), hoursFromNow(5),
    '12 sealed kraft boxes (5 portions per box)',
    'ambient',
    'Organic wheat flour, sesame seeds, butter, sea salt, sourdough starter',
    'Gluten, Dairy, Sesame',
    'Jeddah', 'Al-Rawdah', 'Prince Saud Al-Faisal St, Al-Rawdah', 21.5619, 39.1558,
    'high', 'Ready for immediate pickup at side bakery counter.', 'partially_allocated'
  ).lastInsertRowid as number;

  const don3 = insertDonation.run(
    donor2,
    'Hotel Banquet Grilled Platters & Mezze Trays', 'أطباق مشاوي ومقبلات فندقية مغلفة حرارياً',
    'catering',
    'Untouched hotel conference buffet trays wrapped in food-grade film with SFDA temperature tags.',
    'صواني بوفيه مؤتمرات غير ممسوسة ومغلفة بغلاف غذائي مع ملصقات قياس الحرارة.',
    80, 80, 36.0, '/src/assets/images/food_catering_platters_1795020720688.jpg',
    hoursAgo(1), hoursFromNow(4),
    '8 gastronorm stainless trays (sealed, labeled)',
    'chilled',
    'Grilled beef skewers, herb chicken, roasted vegetables, chickpea hummus, flatbread',
    'Sesame (tahini), Gluten',
    'Riyadh', 'Diplomatic Quarter', 'Al-Kindi Plaza Service Entrance, DQ', 24.6762, 46.6258,
    'high', 'Requires chilled transport or insulated thermal bags.', 'active'
  ).lastInsertRowid as number;

  const don4 = insertDonation.run(
    donor1,
    'Sukkari Dates & Fresh Orchard Fruit Crates', 'صناديق تمور سكري وفواكه موسمية طازجة',
    'produce',
    'Surplus Qassim Sukkari dates and washed seasonal apples, plums, and apricots in ventilated crates.',
    'تمور سكري القصيم وفواكه موسمية طازجة مغسولة ومفرزة في صناديق تهوية نظيفة.',
    50, 0, 24.0, '/src/assets/images/food_dates_fruits_1795020721015.jpg',
    hoursAgo(8), hoursFromNow(14),
    '5 ventilated kraft produce crates',
    'chilled',
    'Sukkari dates, red apples, plums, apricots',
    'None',
    'Riyadh', 'Al-Olaya', 'King Fahd Branch Rd, Loading Bay 2', 24.6949, 46.6852,
    'normal', 'Successfully rescued by Al-Bir Charitable Society.', 'allocated'
  ).lastInsertRowid as number;

  // Seed Requests & Orders (demonstrating active + completed lifecycle)
  const insertReq = db.prepare(`
    INSERT INTO donation_requests (donation_id, beneficiary_id, requested_meals, needs_volunteer, notes, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const req1 = insertReq.run(don2, ben3, 20, 1, 'For morning community breakfast distribution.', 'approved').lastInsertRowid as number;
  const req2 = insertReq.run(don4, ben1, 50, 1, 'Evening distribution to elderly & family households.', 'approved').lastInsertRowid as number;

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      order_code, donation_id, request_id, donor_id, beneficiary_id, volunteer_id,
      meals_count, weight_kg, needs_volunteer, status, qr_code_token, verification_pin,
      pickup_city, pickup_district, delivery_district, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Order 1: In Transit (don2 -> ben3, volunteer unassigned or vol1)
  const ord1 = insertOrder.run(
    'ORD-2026-1041', don2, req1, donor3, ben3, vol1,
    20, 6.0, 1, 'in_transit',
    'NAMAA-QR-1041-JED', '482910',
    'Jeddah', 'Al-Rawdah', 'Al-Safa',
    hoursAgo(2), hoursAgo(0.4)
  ).lastInsertRowid as number;

  // Order 2: Completed (don4 -> ben1, vol1)
  const ord2 = insertOrder.run(
    'ORD-2026-1038', don4, req2, donor1, ben1, vol1,
    50, 24.0, 1, 'completed',
    'NAMAA-QR-1038-RYD', '739204',
    'Riyadh', 'Al-Olaya', 'Al-Malaz',
    hoursAgo(7), hoursAgo(4)
  ).lastInsertRowid as number;

  const insertTimeline = db.prepare(`
    INSERT INTO order_timeline (order_id, status, actor_name, actor_role, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertTimeline.run(ord1, 'pending_approval', 'Ihsan Community Kitchen – Jeddah', 'beneficiary', 'Requested 20 bakery packs with volunteer transport.', hoursAgo(2));
  insertTimeline.run(ord1, 'approved', 'Qoot Artisan Bakery', 'donor', 'Approved 20 packs; sealed in kraft boxes.', hoursAgo(1.6));
  insertTimeline.run(ord1, 'awaiting_pickup', 'Tariq Al-Harbi', 'volunteer', 'Ambassador accepted delivery task.', hoursAgo(1.1));
  insertTimeline.run(ord1, 'picked_up', 'Tariq Al-Harbi', 'volunteer', 'Picked up from Al-Rawdah bakery counter.', hoursAgo(0.6));
  insertTimeline.run(ord1, 'in_transit', 'Tariq Al-Harbi', 'volunteer', 'En route to Al-Safa distribution point.', hoursAgo(0.4));

  insertTimeline.run(ord2, 'pending_approval', 'Al-Bir Charitable Society – Riyadh', 'beneficiary', 'Requested 50 portions of Sukkari dates & fruit crates.', hoursAgo(7));
  insertTimeline.run(ord2, 'approved', 'Al-Najd Hospitality Kitchen', 'donor', 'Approved full 50 portions.', hoursAgo(6.5));
  insertTimeline.run(ord2, 'awaiting_pickup', 'Tariq Al-Harbi', 'volunteer', 'Assigned refrigerated van for produce crates.', hoursAgo(6));
  insertTimeline.run(ord2, 'picked_up', 'Tariq Al-Harbi', 'volunteer', 'Crates inspected and loaded at 8°C.', hoursAgo(5.2));
  insertTimeline.run(ord2, 'delivered', 'Tariq Al-Harbi', 'volunteer', 'Arrived at Al-Bir receiving bay.', hoursAgo(4.2));
  insertTimeline.run(ord2, 'completed', 'Al-Bir Charitable Society – Riyadh', 'beneficiary', 'Confirmed receipt via QR verification code NAMAA-QR-1038-RYD.', hoursAgo(4));

  // Seed Chat messages
  const insertMsg = db.prepare(`
    INSERT INTO chat_messages (order_id, sender_id, message, is_read, created_at)
    VALUES (?, ?, ?, 1, ?)
  `);
  insertMsg.run(ord1, donor3, 'Hello! The 20 bakery boxes are sealed and waiting at the side counter.', hoursAgo(1.5));
  insertMsg.run(ord1, vol1, 'Thank you! I have picked them up and am heading toward Al-Safa now. ETA 12 minutes.', hoursAgo(0.5));
  insertMsg.run(ord1, ben3, 'We have our receiving team ready at the gate with the QR scanner.', hoursAgo(0.3));

  // Seed Ratings for completed Order 2
  const insertRating = db.prepare(`
    INSERT INTO ratings (
      order_id, rater_id, ratee_id, ratee_role,
      safety_score, packaging_score, timeliness_score, accuracy_score, cooperation_score,
      total_score, comment, appeal_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'none')
  `);

  insertRating.run(ord2, ben1, donor1, 'donor', 29, 19, 19, 15, 14, 96, 'Fresh fruit and dates neatly sorted with complete allergen and prep timestamps.');
  insertRating.run(ord2, ben1, vol1, 'volunteer', 29, 20, 19, 15, 15, 98, 'Punctual delivery in refrigerated van with seamless QR handover.');

  // Seed Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, title_ar, body, body_ar, type, link_page)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertNotif.run(
    ben1,
    'Smart Match: 100 Kabsa Meals Nearby (Al-Olaya)',
    'مطابقة ذكية: ١٠٠ وجبة كبسة قريبة في العليا',
    'Al-Najd Hospitality Kitchen published 100 hot meals matching your Today’s Need (60 meals).',
    'نشر مطبخ نجد للضيافة ١٠٠ وجبة ساخنة تطابق احتياج اليوم الخاص بكم (٦٠ وجبة).',
    'match', 'browse'
  );

  insertNotif.run(
    ben2,
    'Smart Split Match: 40 Meals Recommended',
    'ترشيح توزيع ذكي: ٤٠ وجبة متاحة',
    'NAMAA Smart Matching recommends 40 portions from Al-Najd Hospitality Kitchen for Al-Naseem.',
    'يقترح نظام المطابقة الذكية ٤٠ وجبة من مطبخ نجد للضيافة لتغطية احتياج النسيم.',
    'match', 'browse'
  );

  insertNotif.run(
    admin1,
    'New Organization Verification Pending',
    'طلب توثيق جديد بانتظار المراجعة',
    'Diriyah Heritage Catering submitted SFDA & CR documents for approval.',
    'قدمت ضيافة الدرعية التراثية مستندات الهيئة العامة للغذاء والدواء والسجل التجاري للمراجعة.',
    'verification', 'admin'
  );

  // Seed initial Admin Audit Log entries
  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (admin_id, admin_name, action, target_type, target_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertAudit.run(admin1, 'Faisal Al-Mansour', 'VERIFY_ACCOUNT', 'user', donor1, 'Verified SFDA-RYD-8821 and Commercial Registration CR-1010482910 for Al-Najd Hospitality Kitchen.', hoursAgo(48));
  insertAudit.run(admin1, 'Faisal Al-Mansour', 'VERIFY_ACCOUNT', 'user', ben1, 'Verified NCSC Charity License NCSC-00412 for Al-Bir Charitable Society – Riyadh.', hoursAgo(36));
  insertAudit.run(admin1, 'Faisal Al-Mansour', 'VERIFY_AMBASSADOR', 'user', vol1, 'Approved refrigerated vehicle inspection & cold-chain certificate for Tariq Al-Harbi.', hoursAgo(24));
}

export function computeSmartMatches(donationId: number): {
  matches: SmartMatchRecommendation[];
  split_plan: { beneficiary_id: number; organization_name: string; organization_name_ar: string; allocated_meals: number }[];
} {
  const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(donationId) as any;
  if (!donation) return { matches: [], split_plan: [] };

  const beneficiaries = db.prepare(`
    SELECT * FROM users WHERE role = 'beneficiary' AND verification_status = 'verified'
  `).all() as any[];

  const openNeeds = db.prepare(`
    SELECT * FROM daily_needs WHERE status IN ('open', 'partially_met')
  `).all() as any[];

  const alreadyRequested = new Set(
    (db.prepare(`
      SELECT beneficiary_id FROM donation_requests
      WHERE donation_id = ? AND status IN ('pending', 'approved')
    `).all(donationId) as { beneficiary_id: number }[]).map((r) => r.beneficiary_id)
  );

  const scored: SmartMatchRecommendation[] = beneficiaries
    .filter((b) => !alreadyRequested.has(b.id))
    .map((b) => {
      const dist = haversineKm(donation.lat, donation.lng, b.lat, b.lng);
      const reasons: string[] = [];
      const reasons_ar: string[] = [];
      let score = 0;

      // 1. Distance score (max 25)
      if (b.city === donation.city) {
        if (dist <= 8) {
          score += 25;
          reasons.push(`Close proximity (${dist} km in ${b.city})`);
          reasons_ar.push(`مسافة قريبة جداً (${dist} كم في ${b.city})`);
        } else if (dist <= 20) {
          score += 20;
          reasons.push(`Same city delivery radius (${dist} km)`);
          reasons_ar.push(`ضمن نطاق المدينة (${dist} كم)`);
        } else {
          score += 12;
          reasons.push(`Same city (${dist} km)`);
          reasons_ar.push(`في نفس المدينة (${dist} كم)`);
        }
      } else {
        score += 4;
        reasons.push(`Inter-city distance (${dist} km)`);
        reasons_ar.push(`مسافة بين المدن (${dist} كم)`);
      }

      // 2. Storage compatibility (max 20)
      const storageList = String(b.storage_types || '').split(',');
      if (storageList.includes(donation.storage_requirement)) {
        score += 20;
        reasons.push(`Compatible ${donation.storage_requirement} food storage`);
        reasons_ar.push(`توافر التخزين المناسب (${donation.storage_requirement})`);
      } else {
        score += 5;
      }

      // 3. Today's Needs match (max 30)
      const need = openNeeds.find(
        (n) => n.beneficiary_id === b.id && (n.category === donation.category || n.city === donation.city)
      );
      let recommendedMeals = Math.min(donation.available_meals, b.capacity_meals || 60);

      if (need) {
        const remainingNeed = Math.max(10, need.meals_needed - need.meals_fulfilled);
        recommendedMeals = Math.min(donation.available_meals, remainingNeed);
        score += need.category === donation.category ? 30 : 20;
        reasons.push(`Matches Today's Need: ${need.title} (${remainingNeed} meals needed)`);
        reasons_ar.push(`يطابق احتياج اليوم: ${need.title_ar} (${remainingNeed} وجبة مطلوبة)`);
      } else {
        score += 10;
        reasons.push(`Verified daily capacity: ${b.capacity_meals} meals`);
        reasons_ar.push(`طاقة استيعابية موثقة: ${b.capacity_meals} وجبة`);
      }

      // 4. Capacity & Urgency & Safety trust score (max 25)
      if (donation.safety_confirmed) {
        score += 10;
        reasons.push('Food safety & packaging checklist verified');
        reasons_ar.push('مستوفٍ لاشتراطات سلامة الغذاء والتغليف');
      }
      if (donation.urgency === 'urgent' && b.city === donation.city) {
        score += 8;
        reasons.push('Prioritized for urgent pickup window');
        reasons_ar.push('أولوية عالية لسرعة الاستلام');
      } else {
        score += 5;
      }
      if (b.trust_score >= 90) {
        score += 7;
      } else {
        score += 4;
      }

      return {
        beneficiary_id: b.id,
        organization_name: b.organization_name,
        organization_name_ar: b.organization_name_ar,
        city: b.city,
        district: b.district,
        distance_km: dist,
        match_score: Math.min(99, score),
        recommended_meals: Math.max(1, recommendedMeals),
        capacity_meals: b.capacity_meals || 60,
        matching_need_title: need?.title,
        matching_need_title_ar: need?.title_ar,
        reasons,
        reasons_ar,
      };
    })
    .sort((a, b) => b.match_score - a.match_score);

  // Build smart split plan across top matches until available_meals is allocated
  const split_plan: {
    beneficiary_id: number;
    organization_name: string;
    organization_name_ar: string;
    allocated_meals: number;
  }[] = [];

  let remaining = donation.available_meals;
  for (const m of scored) {
    if (remaining <= 0) break;
    if (m.match_score < 50) continue;
    const alloc = Math.min(remaining, m.recommended_meals);
    if (alloc > 0) {
      split_plan.push({
        beneficiary_id: m.beneficiary_id,
        organization_name: m.organization_name,
        organization_name_ar: m.organization_name_ar,
        allocated_meals: alloc,
      });
      remaining -= alloc;
    }
  }

  return { matches: scored, split_plan };
}

export function refreshUserTrustScore(userId: number) {
  const row = db
    .prepare('SELECT AVG(total_score) as avg_score, COUNT(*) as cnt FROM ratings WHERE ratee_id = ? AND appeal_status != ?')
    .get(userId, 'accepted') as { avg_score: number | null; cnt: number };

  if (row && row.cnt > 0 && row.avg_score !== null) {
    const score = Math.round(row.avg_score * 10) / 10;
    const tier = calculateTier(score);
    db.prepare('UPDATE users SET trust_score = ?, trust_tier = ? WHERE id = ?').run(score, tier, userId);
  }
}
