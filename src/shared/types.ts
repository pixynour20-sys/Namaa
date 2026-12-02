export type UserRole = 'donor' | 'beneficiary' | 'volunteer' | 'admin';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended';

export type FoodCategory = 'cooked_meals' | 'bakery' | 'catering' | 'produce' | 'packaged';

export type StorageRequirement = 'hot' | 'chilled' | 'frozen' | 'ambient';

export type UrgencyLevel = 'normal' | 'high' | 'urgent';

export type OrderStatus =
  | 'pending_approval'
  | 'approved'
  | 'awaiting_pickup'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'expired';

export type Language = 'en' | 'ar';
export type ThemeMode = 'light' | 'dark';

export interface User {
  id: number;
  email: string;
  name: string;
  name_ar: string;
  role: UserRole;
  organization_name: string;
  organization_name_ar: string;
  city: string;
  district: string;
  phone: string;
  verification_status: VerificationStatus;
  license_number?: string;
  capacity_meals?: number;
  storage_types?: string;
  vehicle_type?: string;
  coverage_area?: string;
  trust_score: number;
  trust_tier: 'Bronze' | 'Silver' | 'Gold';
  points: number;
  is_sample: number;
  created_at: string;
}

export interface Donation {
  id: number;
  donor_id: number;
  donor_name?: string;
  donor_name_ar?: string;
  donor_score?: number;
  donor_verified?: boolean;
  food_name: string;
  food_name_ar: string;
  category: FoodCategory;
  description: string;
  description_ar: string;
  quantity_meals: number;
  available_meals: number;
  estimated_weight_kg: number;
  photo_url: string;
  prepared_at: string;
  pickup_deadline: string;
  packaging_details: string;
  storage_requirement: StorageRequirement;
  ingredients: string;
  allergens: string;
  city: string;
  district: string;
  pickup_address: string;
  lat: number;
  lng: number;
  urgency: UrgencyLevel;
  safety_confirmed: number;
  notes: string;
  status: 'active' | 'partially_allocated' | 'allocated' | 'expired' | 'flagged';
  partner_id?: number | null;
  branch_id?: number | null;
  partner_name?: string;
  partner_name_ar?: string;
  partner_status?: 'targeted';
  branch_name?: string;
  branch_name_ar?: string;
  unit_price_sar?: number;
  sponsored_beneficiary_id?: number | null;
  sponsored_beneficiary_name?: string;
  sponsored_beneficiary_name_ar?: string;
  sponsored_beneficiary_license?: string;
  is_sample: number;
  created_at: string;
}

export interface VerifiedCharitySummary {
  id: number;
  organization_name: string;
  organization_name_ar: string;
  city: string;
  district: string;
  license_number: string;
  trust_score?: number;
  trust_tier?: 'Bronze' | 'Silver' | 'Gold';
  capacity_meals?: number;
  storage_types?: string;
}

export type SponsorshipStage = 'awaiting_pickup' | 'picked_up' | 'distributing' | 'distributed';

export interface DonationProviderItem {
  id: number;
  donor_id: number;
  partner_id: number | null;
  branch_id: number | null;
  branch_name: string | null;
  branch_name_ar: string | null;
  food_name: string;
  food_name_ar: string;
  description: string;
  description_ar: string;
  category: FoodCategory;
  photo_url: string;
  quantity_meals: number;
  available_meals: number;
  unit_price_sar: number;
  storage_requirement: StorageRequirement;
  prepared_at: string;
  pickup_deadline: string;
  pickup_address: string;
  packaging_details: string;
  city: string;
  district: string;
  is_sample: boolean;
}

export interface DonationProviderSummary {
  provider_key: string; // e.g. "partner:1" or "donor:2"
  provider_type: 'commercial_partner' | 'direct_donor';
  provider_category: 'retail' | 'restaurant' | 'hotel' | 'bakery';
  partner_id: number | null;
  donor_id: number | null;
  name_en: string;
  name_ar: string;
  city: string;
  cities: string[];
  branches: { id: number; branch_name: string; branch_name_ar: string; city: string; district: string }[];
  item_count: number;
  total_available_meals: number;
  has_live_items: boolean;
  has_sample_items: boolean;
  items: DonationProviderItem[];
}

export interface SponsorshipContribution {
  id: number;
  tracking_code: string;
  donation_id: number;
  beneficiary_id: number;
  contributor_user_id: number | null;
  contributor_name: string;
  quantity: number;
  unit_price_sar: number;
  total_amount_sar: number;
  stage: SponsorshipStage;
  stage_index: number;
  stage_label_ar: string;
  stage_label_en: string;
  notes: string;
  is_sample: boolean;
  food_name: string;
  food_name_ar: string;
  photo_url: string;
  category: FoodCategory;
  storage_requirement: StorageRequirement;
  pickup_address: string;
  pickup_deadline: string;
  city: string;
  district: string;
  provider_name: string;
  provider_name_ar: string;
  branch_name?: string | null;
  branch_name_ar?: string | null;
  beneficiary_name: string;
  beneficiary_name_ar: string;
  beneficiary_city: string;
  beneficiary_district: string;
  beneficiary_license: string;
  awaiting_pickup_at: string;
  picked_up_at: string;
  distributing_at: string;
  distributed_at: string;
  created_at: string;
  updated_at: string;
  timeline: {
    key: SponsorshipStage;
    label_ar: string;
    label_en: string;
    description_ar: string;
    description_en: string;
    time?: string;
    done: boolean;
  }[];
}

export interface SponsorshipOpportunity {
  id: number;
  donor_id: number;
  donor_name: string;
  donor_name_ar: string;
  partner_id: number | null;
  branch_id: number | null;
  partner_name: string | null;
  partner_name_ar: string | null;
  branch_name: string | null;
  branch_name_ar: string | null;
  food_name: string;
  food_name_ar: string;
  description: string;
  description_ar: string;
  category: FoodCategory;
  photo_url: string;
  quantity_meals: number;
  available_meals: number;
  unit_price_sar: number;
  storage_requirement: StorageRequirement;
  prepared_at: string;
  pickup_deadline: string;
  city: string;
  district: string;
  beneficiary_id: number;
  beneficiary_name: string;
  beneficiary_name_ar: string;
  beneficiary_license: string;
  beneficiary_confirmed: boolean;
  opportunity_status: 'available' | 'reserved' | 'completed';
  is_sample?: boolean;
}

export interface ContributionTrackResult {
  tracking_code: string;
  source_type: 'demo_contribution' | 'sponsorship_contribution' | 'order';
  food_name: string;
  food_name_ar: string;
  donor_name: string;
  donor_name_ar: string;
  beneficiary_name: string;
  beneficiary_name_ar: string;
  city: string;
  district: string;
  quantity: number;
  total_amount_sar?: number;
  stage_index: number; // 0..3
  stage_key: 'recorded' | 'preparing' | 'charity_pickup' | 'awaiting_pickup' | 'picked_up' | 'distributing' | 'distributed' | 'cancelled';
  status_label_en: string;
  status_label_ar: string;
  is_demo: boolean;
  updated_at: string;
  timeline: { label_ar: string; label_en: string; time?: string; done: boolean }[];
}

export interface CommercialPartner {
  id: number;
  slug: 'panda' | 'othaim' | 'alnouri' | 'carrefour' | string;
  name_en: string;
  name_ar: string;
  partnership_status: 'targeted';
  target_note_en: string;
  target_note_ar: string;
  branch_count?: number;
  active_surplus_count?: number;
  created_at: string;
}

export interface PartnerBranch {
  id: number;
  partner_id: number;
  branch_name: string;
  branch_name_ar: string;
  city: string;
  district: string;
  pickup_address: string;
  manager_name: string;
  phone: string;
  lat: number;
  lng: number;
  active_surplus_count?: number;
  created_at: string;
}

export interface SmartMatchRecommendation {
  beneficiary_id: number;
  organization_name: string;
  organization_name_ar: string;
  city: string;
  district: string;
  distance_km: number;
  match_score: number;
  recommended_meals: number;
  capacity_meals: number;
  matching_need_title?: string;
  matching_need_title_ar?: string;
  reasons: string[];
  reasons_ar: string[];
}

export interface DailyNeed {
  id: number;
  beneficiary_id: number;
  organization_name?: string;
  organization_name_ar?: string;
  title: string;
  title_ar: string;
  category: FoodCategory;
  meals_needed: number;
  meals_fulfilled: number;
  storage_available: StorageRequirement;
  preferred_window: string;
  city: string;
  district: string;
  urgency: UrgencyLevel;
  notes: string;
  status: 'open' | 'partially_met' | 'fulfilled';
  is_sample: number;
  created_at: string;
}

export interface DonationRequest {
  id: number;
  donation_id: number;
  beneficiary_id: number;
  requested_meals: number;
  needs_volunteer: number;
  notes: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  created_at: string;
  food_name?: string;
  food_name_ar?: string;
  beneficiary_name?: string;
  beneficiary_name_ar?: string;
  beneficiary_city?: string;
  beneficiary_score?: number;
  donor_id?: number;
  donor_name?: string;
  donor_name_ar?: string;
  order_id?: number;
}

export interface OrderTimelineEvent {
  id: number;
  order_id: number;
  status: OrderStatus;
  actor_name: string;
  actor_role: string;
  note: string;
  created_at: string;
}

export interface Order {
  id: number;
  order_code: string;
  donation_id: number;
  request_id: number;
  donor_id: number;
  beneficiary_id: number;
  volunteer_id: number | null;
  meals_count: number;
  weight_kg: number;
  needs_volunteer: number;
  status: OrderStatus;
  qr_code_token: string;
  verification_pin: string;
  pickup_city: string;
  pickup_district: string;
  delivery_district: string;
  created_at: string;
  updated_at: string;
  food_name?: string;
  food_name_ar?: string;
  photo_url?: string;
  storage_requirement?: StorageRequirement;
  pickup_deadline?: string;
  donor_name?: string;
  donor_name_ar?: string;
  beneficiary_name?: string;
  beneficiary_name_ar?: string;
  volunteer_name?: string;
  volunteer_name_ar?: string;
  timeline?: OrderTimelineEvent[];
}

export interface ChatMessage {
  id: number;
  order_id: number;
  sender_id: number;
  sender_name: string;
  sender_name_ar: string;
  sender_role: UserRole;
  message: string;
  image_url?: string;
  is_read: number;
  created_at: string;
}

export interface RatingRecord {
  id: number;
  order_id: number;
  rater_id: number;
  ratee_id: number;
  ratee_role: UserRole;
  rater_name?: string;
  ratee_name?: string;
  safety_score: number;
  packaging_score: number;
  timeliness_score: number;
  accuracy_score: number;
  cooperation_score: number;
  total_score: number;
  comment: string;
  appeal_status: 'none' | 'pending' | 'accepted' | 'dismissed';
  appeal_reason?: string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  title_ar: string;
  body: string;
  body_ar: string;
  type: 'match' | 'request' | 'order' | 'verification' | 'rating' | 'urgent' | 'system';
  link_page?: string;
  is_read: number;
  created_at: string;
}

export interface ReportComplaint {
  id: number;
  reporter_id: number;
  reporter_name?: string;
  target_type: 'user' | 'donation' | 'order' | 'chat';
  target_id: number;
  reason: string;
  details: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  admin_notes?: string;
  created_at: string;
}

export interface AuditLogEntry {
  id: number;
  admin_id: number;
  admin_name: string;
  action: string;
  target_type: string;
  target_id: number;
  details: string;
  created_at: string;
}

export interface ImpactSummary {
  total_meals_rescued: number;
  total_kg_redistributed: number;
  participating_donors: number;
  verified_beneficiaries: number;
  active_volunteers: number;
  completed_deliveries: number;
  success_rate: number;
  live_orders_completed: number;
  sample_baseline_meals: number;
  cities: { city: string; city_ar: string; meals: number; kg: number; deliveries: number }[];
  monthly_trends: { month: string; month_ar: string; meals: number; kg: number }[];
}

export interface AiCardItem {
  kind: 'surplus' | 'need' | 'charity' | 'partner' | 'donor' | 'order' | 'request' | 'sponsorship' | 'impact';
  id?: number | string;
  title_ar: string;
  title_en: string;
  subtitle_ar?: string;
  subtitle_en?: string;
  meta_ar?: string;
  meta_en?: string;
  badge_ar?: string;
  badge_en?: string;
  is_sample?: boolean;
  route?: string;
  route_param?: string | null;
}

export interface AiNavigationDirective {
  route: string;
  param?: string | null;
  label_ar: string;
  label_en: string;
}

export interface AiSurplusDraft {
  food_name?: string;
  food_name_ar?: string;
  category?: FoodCategory;
  description?: string;
  description_ar?: string;
  quantity_meals?: number;
  estimated_weight_kg?: number;
  pickup_deadline?: string;
  packaging_details?: string;
  storage_requirement?: StorageRequirement;
  ingredients?: string;
  allergens?: string;
  city?: string;
  district?: string;
  pickup_address?: string;
  urgency?: UrgencyLevel;
  notes?: string;
  unit_price_sar?: number;
}

export interface AiNeedDraft {
  title?: string;
  title_ar?: string;
  category?: FoodCategory;
  meals_needed?: number;
  storage_available?: StorageRequirement;
  preferred_window?: string;
  urgency?: UrgencyLevel;
  notes?: string;
}

export type AiActionType =
  | 'submit_surplus'
  | 'submit_daily_need'
  | 'request_surplus'
  | 'accept_volunteer_task'
  | 'advance_order_status'
  | 'create_support_ticket';

export interface AiPendingAction {
  id: string;
  action_type: AiActionType;
  title_ar: string;
  title_en: string;
  summary_ar: string;
  summary_en: string;
  payload: Record<string, any>;
}

export interface AiChatResponse {
  reply: string;
  cards: AiCardItem[];
  navigations: AiNavigationDirective[];
  pendingActions: AiPendingAction[];
  surplusDraft: AiSurplusDraft | null;
  needDraft: AiNeedDraft | null;
  usedTools: string[];
}

export interface SupportTicket {
  id: number;
  user_id: number | null;
  contact_name: string;
  contact_email: string;
  user_role: string;
  subject: string;
  message: string;
  conversation_summary: string;
  status: 'open' | 'in_progress' | 'resolved';
  created_at: string;
}

export interface CharityFoodRatingRecord {
  id: number;
  beneficiary_id: number;
  beneficiary_name: string;
  beneficiary_name_ar: string;
  donor_id: number;
  partner_id: number | null;
  provider_key: string;
  provider_name: string;
  provider_name_ar: string;
  source_type: 'order' | 'sponsorship';
  source_id: number;
  order_code: string;
  food_name: string;
  food_name_ar: string;
  stars: 1 | 2 | 3 | 4 | 5;
  comment: string;
  created_at: string;
}

export interface CharityContributionReceipt {
  source_type: 'order' | 'sponsorship';
  source_id: number;
  order_code: string;
  provider_key: string;
  provider_type: 'commercial_partner' | 'restaurant_or_establishment';
  provider_name: string;
  provider_name_ar: string;
  food_name: string;
  food_name_ar: string;
  meals_count: number;
  received_at: string;
  is_sample: boolean;
  rating: CharityFoodRatingRecord | null;
}

export interface NeedsCharityNeedItem extends DailyNeed {
  remaining_meals: number;
  computed_status: 'open' | 'partially_met' | 'fulfilled';
}

export interface NeedsCharityAchievements {
  total_needs_published: number;
  fulfilled_needs_count: number;
  partially_met_needs_count: number;
  open_needs_count: number;
  contributing_restaurants_count: number;
  contributing_partners_count: number;
  total_meals_received: number;
}

export interface NeedsCharityHubCard {
  id: number;
  organization_name: string;
  organization_name_ar: string;
  city: string;
  district: string;
  license_number: string;
  capacity_meals: number;
  storage_types: string;
  trust_score: number;
  trust_tier: 'Bronze' | 'Silver' | 'Gold';
  needs: NeedsCharityNeedItem[];
  current_need: NeedsCharityNeedItem | null;
  achievements: NeedsCharityAchievements;
  contribution_history: CharityContributionReceipt[];
  pending_receipts_count: number;
}

export interface NeedsProviderProfile {
  provider_key: string;
  provider_type: 'commercial_partner' | 'restaurant_or_establishment';
  provider_category: 'retail' | 'restaurant' | 'hotel' | 'bakery';
  partner_id: number | null;
  donor_id: number | null;
  name_en: string;
  name_ar: string;
  city: string;
  district: string;
  license_number: string;
  contributions_count: number;
  charities_helped_count: number;
  total_meals_contributed: number;
  average_stars: number | null;
  rating_count: number;
  recent_ratings: CharityFoodRatingRecord[];
  contribution_records: {
    source_type: 'order' | 'sponsorship';
    source_id: number;
    order_code: string;
    beneficiary_id: number;
    beneficiary_name: string;
    beneficiary_name_ar: string;
    food_name: string;
    food_name_ar: string;
    meals_count: number;
    received_at: string;
  }[];
}

export interface FoodRatingDistributionTier {
  stars: 1 | 2 | 3 | 4 | 5;
  emoji: string;
  label_ar: string;
  label_en: string;
  count: number;
  percentage: number;
}

export interface NeedsHubResponse {
  charities: NeedsCharityHubCard[];
  providers: NeedsProviderProfile[];
  rating_distribution: {
    total_ratings: number;
    average_stars: number | null;
    breakdown: FoodRatingDistributionTier[];
  };
  recent_food_ratings: CharityFoodRatingRecord[];
}

export type NeedsWorkflowStage =
  | 'published'
  | 'offer_submitted'
  | 'awaiting_approval'
  | 'offer_approved'
  | 'in_progress'
  | 'restaurant_delivered'
  | 'charity_received'
  | 'charity_rated'
  | 'closed_archived';

export interface NeedsWorkflowTimelineStep {
  step_number: number;
  key: NeedsWorkflowStage;
  label_ar: string;
  label_en: string;
  done: boolean;
  current: boolean;
  timestamp: string;
}

export interface NeedsWorkflowOffer {
  id: number;
  request_id: number;
  restaurant_id: number;
  restaurant_name_ar: string;
  restaurant_name_en: string;
  restaurant_category: 'restaurant' | 'hotel' | 'bakery' | 'retail';
  restaurant_city: string;
  offered_meals: number;
  food_details: string;
  available_at: string;
  extra_notes: string;
  status: 'pending' | 'approved' | 'rejected';
  is_sample: boolean;
  created_at: string;
  responded_at: string;
}

export type NeedsQualitativeRatingChoice = 'excellent' | 'good' | 'needs_improvement';
export type NeedsQuantityMatchChoice = 'yes' | 'somewhat' | 'no';

export interface NeedsWorkflowRating {
  id: number;
  request_id: number;
  charity_id: number;
  charity_name_ar: string;
  charity_name_en: string;
  restaurant_id: number;
  restaurant_name_ar: string;
  restaurant_name_en: string;
  request_code: string;
  food_type_ar: string;
  food_type: string;
  meals_count: number;
  stars: 1 | 2 | 3 | 4 | 5;
  food_quality_choice: NeedsQualitativeRatingChoice | '';
  packaging_choice: NeedsQualitativeRatingChoice | '';
  punctuality_choice: NeedsQualitativeRatingChoice | '';
  quantity_match_choice: NeedsQuantityMatchChoice | '';
  thank_you_photo_url: string;
  comment: string;
  is_sample: boolean;
  created_at: string;
}

export interface NeedsWorkflowRequest {
  id: number;
  request_code: string;
  charity_id: number;
  charity_name_ar: string;
  charity_name_en: string;
  charity_city: string;
  charity_district: string;
  charity_logo_code: string;
  food_type: string;
  food_type_ar: string;
  category: FoodCategory;
  quantity_meals: number;
  needed_date: string;
  notes: string;
  stage: NeedsWorkflowStage;
  stage_number: number;
  stage_label_ar: string;
  stage_label_en: string;
  approved_offer_id: number | null;
  approved_offer: NeedsWorkflowOffer | null;
  offers: NeedsWorkflowOffer[];
  offers_count: number;
  pending_offers_count: number;
  rating: NeedsWorkflowRating | null;
  timeline: NeedsWorkflowTimelineStep[];
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface NeedsDemoCharitySummary {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  city: string;
  district: string;
  logo_code: string;
  license_note: string;
  description_ar: string;
  is_sample: boolean;
  active_request: NeedsWorkflowRequest | null;
  requests: NeedsWorkflowRequest[];
  achievements: {
    total_published_requests: number;
    approved_requests_count: number;
    fully_completed_requests_count: number;
    total_meals_received: number;
    restaurants_helped_count: number;
    completed_history: NeedsWorkflowRequest[];
  };
}

export interface NeedsDemoRestaurantProfile {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  category: 'restaurant' | 'hotel' | 'bakery' | 'retail';
  city: string;
  district: string;
  logo_code: string;
  is_sample: boolean;
  rank: number;
  executed_orders_count: number;
  active_offers_count: number;
  charities_helped_count: number;
  total_meals_provided: number;
  average_stars: number | null;
  rating_count: number;
  composite_score: number;
  past_orders: NeedsWorkflowRequest[];
  ratings: NeedsWorkflowRating[];
}

export interface NeedsWorkflowHubResponse {
  is_demo_environment: boolean;
  charities: NeedsDemoCharitySummary[];
  restaurants: NeedsDemoRestaurantProfile[];
  leaderboard: NeedsDemoRestaurantProfile[];
  requests: NeedsWorkflowRequest[];
  rating_distribution: {
    total_ratings: number;
    average_stars: number | null;
    breakdown: FoodRatingDistributionTier[];
  };
  recent_ratings: NeedsWorkflowRating[];
}

export type RescueFoodType =
  | 'ready_meals'
  | 'food_baskets'
  | 'produce'
  | 'bakery'
  | 'groceries';

export type EstablishmentKind =
  | 'restaurant'
  | 'hotel'
  | 'bakery'
  | 'company'
  | 'store';

export type RescueQualitativeRating = 'excellent' | 'good' | 'needs_improvement';
export type RescueQuantityMatch = 'yes' | 'somewhat' | 'no';
export type RescueOfferLifecycleStatus =
  | 'available'
  | 'partially_reserved'
  | 'fully_reserved'
  | 'delivered_received'
  | 'expired';

export interface RescueCriteriaAverages {
  food_quality: number | null;
  hygiene_safety: number | null;
  packaging: number | null;
  punctuality: number | null;
  accuracy: number | null;
}

export interface RescueEvaluationRecord {
  id: number;
  order_id: number;
  order_code: string;
  donation_id: number;
  beneficiary_id: number;
  beneficiary_name: string;
  beneficiary_name_ar: string;
  donor_id: number;
  donor_name: string;
  donor_name_ar: string;
  food_name: string;
  food_name_ar: string;
  meals_count: number;
  food_condition: RescueQualitativeRating;
  packaging_quality: RescueQualitativeRating;
  timeliness: RescueQualitativeRating;
  quantity_match: RescueQuantityMatch;
  thank_you_message: string;
  food_quality_stars: number;
  hygiene_safety_stars: number;
  packaging_stars: number;
  punctuality_stars: number;
  accuracy_stars: number;
  overall_stars: number;
  comment: string;
  is_sample: boolean;
  created_at: string;
}

export interface RescueOfferItem {
  id: number;
  donor_id: number;
  donor_name: string;
  donor_name_ar: string;
  establishment_kind: EstablishmentKind;
  donor_city: string;
  donor_overall_rating: number | null;
  donor_rating_count: number;
  donor_excellent_count: number;
  food_name: string;
  food_name_ar: string;
  rescue_type: RescueFoodType;
  category: FoodCategory;
  description: string;
  description_ar: string;
  quantity_meals: number;
  available_meals: number;
  estimated_weight_kg: number;
  photo_url: string;
  prepared_at: string;
  pickup_deadline: string;
  validity_label: string;
  packaging_details: string;
  storage_requirement: StorageRequirement;
  allergens: string;
  city: string;
  district: string;
  pickup_address: string;
  urgency: UrgencyLevel;
  status: string;
  lifecycle_status: RescueOfferLifecycleStatus;
  is_expired: boolean;
  requests_count: number;
  is_sample: boolean;
  created_at: string;
}

export interface RescueContributionHistoryItem {
  order_id: number;
  order_code: string;
  donation_id: number;
  food_name: string;
  food_name_ar: string;
  rescue_type: RescueFoodType;
  beneficiary_id: number;
  beneficiary_name: string;
  beneficiary_name_ar: string;
  meals_count: number;
  status: OrderStatus;
  received_at: string;
  evaluated: boolean;
  overall_stars: number | null;
  food_condition: RescueQualitativeRating | null;
  thank_you_message: string;
}

export interface RescueEstablishmentProfile {
  id: number;
  name_en: string;
  name_ar: string;
  establishment_kind: EstablishmentKind;
  logo_code: string;
  city: string;
  district: string;
  storage_types: string;
  verification_status: VerificationStatus;
  is_sample: boolean;
  rank: number;
  active_offers_count: number;
  total_meals_offered: number;
  total_meals_rescued: number;
  charities_helped_count: number;
  overall_average: number | null;
  rating_count: number;
  emoji_summary: {
    excellent_count: number;
    good_count: number;
    needs_improvement_count: number;
    quantity_yes_count: number;
    total_evaluations: number;
  };
  criteria_averages: RescueCriteriaAverages;
  evaluations: RescueEvaluationRecord[];
  contribution_history: RescueContributionHistoryItem[];
  active_offers: RescueOfferItem[];
}

export interface RescueRequestOrderItem {
  request_id: number;
  donation_id: number;
  donor_id: number;
  donor_name: string;
  donor_name_ar: string;
  establishment_kind: EstablishmentKind;
  beneficiary_id: number;
  beneficiary_name: string;
  beneficiary_name_ar: string;
  food_name: string;
  food_name_ar: string;
  photo_url: string;
  rescue_type: RescueFoodType;
  storage_requirement: StorageRequirement;
  allergens: string;
  validity_label: string;
  city: string;
  district: string;
  pickup_address: string;
  pickup_deadline: string;
  offer_lifecycle_status: RescueOfferLifecycleStatus;
  requested_meals: number;
  needs_volunteer: boolean;
  notes: string;
  request_status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  order_id: number | null;
  order_code: string | null;
  order_status: OrderStatus | null;
  donor_delivered: boolean;
  donor_delivered_at: string;
  beneficiary_received: boolean;
  beneficiary_received_at: string;
  both_confirmed: boolean;
  verification_pin: string | null;
  receipt_confirmed: boolean;
  evaluated: boolean;
  evaluation: RescueEvaluationRecord | null;
  created_at: string;
  updated_at: string;
}

export interface RescueHubResponse {
  is_demo_environment: boolean;
  offers: RescueOfferItem[];
  establishments: RescueEstablishmentProfile[];
  top_rated: RescueEstablishmentProfile[];
  requests: RescueRequestOrderItem[];
  summary: {
    active_offers_count: number;
    participating_establishments_count: number;
    total_meals_rescued: number;
    total_evaluations_count: number;
  };
}

export type RescueOpportunityStatus =
  | 'needs_rescue'
  | 'notifications_sent'
  | 'awaiting_beneficiary'
  | 'request_submitted'
  | 'rescued'
  | 'failed';

export type RescueOpportunityBeneficiaryType =
  | 'charity'
  | 'food_bank'
  | 'community_kitchen'
  | 'sanitation_supervisor';

export interface RescueOpportunityAlert {
  id: number;
  opportunity_id: number;
  recipient_user_id: number;
  recipient_name_en: string;
  recipient_name_ar: string;
  recipient_city: string;
  recipient_category: string;
  scope: 'same_city' | 'nearby_expanded';
  distance_km: number;
  delivery_channel: string;
  message_ar: string;
  created_at: string;
}

export interface RescueOpportunityRequest {
  id: number;
  opportunity_id: number;
  donation_id: number;
  beneficiary_id: number;
  beneficiary_name_en: string;
  beneficiary_name_ar: string;
  beneficiary_city: string;
  beneficiary_type: RescueOpportunityBeneficiaryType;
  operator_reference: string;
  requested_meals: number;
  notes: string;
  status: 'pending' | 'approved' | 'rejected' | 'received' | 'cancelled' | 'expired';
  pickup_pin: string;
  approved_at: string;
  received_at: string;
  created_at: string;
}

export interface RescueOpportunityItem {
  id: number;
  donation_id: number;
  donor_id: number;
  donor_name_en: string;
  donor_name_ar: string;
  donor_phone: string;
  food_name: string;
  food_name_ar: string;
  rescue_type: RescueFoodType;
  category: FoodCategory;
  quantity_meals: number;
  available_meals: number;
  initial_opportunity_meals: number;
  rescued_meals: number;
  photo_url: string;
  city: string;
  district: string;
  pickup_address: string;
  pickup_deadline: string;
  safe_until: string;
  validity_label: string;
  allergens: string;
  storage_requirement: StorageRequirement;
  packaging_details: string;
  status: RescueOpportunityStatus;
  expanded_radius_km: number;
  alerts_sent_count: number;
  last_alert_at: string;
  safety_adjustment_note: string;
  is_sample: boolean;
  entered_at: string;
  closed_at: string;
  alerts: RescueOpportunityAlert[];
  requests: RescueOpportunityRequest[];
}

export interface RescueOpportunityHubResponse {
  is_demo_environment: boolean;
  escalation_rule_minutes: number;
  notifications_transport_mode: 'in_app_demo_only';
  opportunities: RescueOpportunityItem[];
  stats: {
    total_entered_meals: number;
    total_rescued_meals: number;
    failed_opportunities_count: number;
    rescued_opportunities_count: number;
    active_opportunities_count: number;
    rescue_success_rate: number;
  };
}
