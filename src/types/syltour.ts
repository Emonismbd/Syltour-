export type PageRoute =
  | 'home'
  | 'destinations'
  | 'hotels'
  | 'tour-guides'
  | 'restaurants-and-food'
  | 'tour-packages'
  | 'ai-trip-planner'
  | 'dashboard'
  | 'auth-login'
  | 'auth-signup'
  | 'auth-forgot'
  | 'auth-verify';

export type CurrencyCode = 'BDT' | 'USD';

export type DistrictSlug = 'all' | 'Sylhet' | 'Sunamganj' | 'Moulvibazar' | 'Habiganj';

export type BiomeCategory =
  | 'all'
  | 'Swamp Forests'
  | 'Waterfalls'
  | 'Tea Gardens'
  | 'Haors & Wetlands'
  | 'Sacred Heritage'
  | 'River Confluences';

export interface DistrictInfo {
  id: Exclude<DistrictSlug, 'all'>;
  regionTag: string;
  name: string;
  attractionCount: number;
  description: string;
  image: string;
  alt: string;
}

export interface DestinationItem {
  id: string;
  name: string;
  district: Exclude<DistrictSlug, 'all'>;
  upazila: string;
  categoryLabel: string;
  biome: Exclude<BiomeCategory, 'all'>;
  seasonTag: 'monsoon' | 'winter' | 'spring' | 'all';
  bestSeason: string;
  duration: string;
  entryFeeBdt: number;
  rating: number;
  reviewCount: number;
  description: string;
  highlights: string[];
  image: string;
  alt: string;
  verified: boolean;
  ecoCertified: boolean;
  hiddenGem?: boolean;
  mapX: number; // percentage 0..100
  mapY: number; // percentage 0..100
  isHouseboatSlip?: boolean;
}

export interface HotelItem {
  id: string;
  ownerId?: string;
  name: string;
  district: Exclude<DistrictSlug, 'all'>;
  badgeLocation: string;
  classification: string;
  stars: 3 | 4 | 5;
  typology:
    | 'Luxury Eco-Resort'
    | 'Heritage Tea Bungalow'
    | 'Boutique Lake Villa'
    | 'Haor Premium Houseboat'
    | 'Rainforest Forest Lodge';
  location: string;
  score: number;
  scoreLabel: string;
  reviewCount: number;
  selectedRoom: string;
  roomSpecs: string;
  roomDescription: string;
  amenities: { icon: string; label: string }[];
  inclusionTags: string[];
  priceRateLabel: string;
  priceBdt: number;
  priceUnit: string;
  taxNote: string;
  photoCount: number;
  freeCancellation: boolean;
  image: string;
  alt: string;
  roomOptions: { name: string; specs: string; priceBdt: number }[];
}

export interface TourGuideItem {
  id: string;
  ownerId?: string;
  name: string;
  role: string;
  district: Exclude<DistrictSlug, 'all'>;
  bio: string;
  languages: string;
  specialization: string;
  rating: number;
  toursCompleted: number;
  rateBdt: number;
  image: string;
  alt: string;
}

export interface CulinaryDishItem {
  id: string;
  category: string;
  name: string;
  description: string;
  restaurant: string;
  district: Exclude<DistrictSlug, 'all'>;
  priceBdt: number;
  spiceLevel: string;
  image: string;
  alt: string;
}

export interface TourPackageItem {
  id: string;
  ownerId?: string;
  title: string;
  duration: string;
  districts: string;
  highlights: string[];
  includes: string;
  priceBdt: number;
  rating: number;
  image: string;
  alt: string;
}

export interface ItineraryActivity {
  time: string;
  title: string;
  badge: string;
  description: string;
  accent: 'primary' | 'tint' | 'tertiary' | string;
}

export interface ItineraryDay {
  dayNumber: number;
  regionLabel: string;
  title: string;
  bannerImage?: string;
  bannerCaption: string;
  stayName: string;
  staySubtitle: string;
  activities: ItineraryActivity[];
}

export interface GeneratedItinerary {
  id: string;
  title: string;
  summary: string;
  travelersLabel: string;
  totalCostBdt: number;
  perPersonBdt: number;
  transitKm: number;
  haorWaterKm: number;
  breakdown: {
    ecoBungalowsPct: number;
    ecoBungalowsBdt: number;
    guidesPct: number;
    guidesBdt: number;
    cuisinePct: number;
    cuisineBdt: number;
    boatsFeesPct: number;
    boatsFeesBdt: number;
  };
  days: ItineraryDay[];
}

export interface BookingTarget {
  type: 'stay' | 'guide' | 'package' | 'itinerary' | 'restaurant';
  targetId?: string;
  partnerId?: string;
  title: string;
  subtitle: string;
  priceBdt: number;
  unitLabel: string;
  image?: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export type PaymentMethod = 'bkash' | 'nagad' | 'card' | 'pay_on_arrival';

export type PaymentStatus = 'unpaid' | 'verifying' | 'paid' | 'refunded';

export type MfsAccountType = 'Merchant' | 'Personal' | 'Agent';

export interface PaymentSettings {
  id: string;
  bkashNumber: string;
  bkashAccountType: MfsAccountType;
  nagadNumber: string;
  nagadAccountType: MfsAccountType;
  bkashEnabled: boolean;
  nagadEnabled: boolean;
  cardGatewayEnabled: boolean;
  payOnArrivalEnabled: boolean;
  demoSandboxEnabled?: boolean;
  paymentInstructions: string;
  updatedBy?: string;
}

export interface BookingRecord {
  id: string;
  refCode: string;
  userId: string;
  partnerId: string;
  targetType: BookingTarget['type'];
  targetId: string;
  targetTitle: string;
  targetSubtitle: string;
  targetImage: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkInDate: string;
  nightsOrDays: number;
  totalBdt: number;
  ecoFundBdt: number;
  notes: string;
  status: BookingStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId: string;
  paidBdt: number;
  createdAtMs?: number;
}

export interface ReviewRecord {
  id: string;
  userId: string;
  authorName: string;
  authorAvatar: string;
  targetType: 'destination' | 'hotel';
  targetId: string;
  targetName: string;
  rating: number;
  comment: string;
  visitDate: string;
  featuredOnHome?: boolean;
  hidden?: boolean;
  createdAtMs?: number;
}

export interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  source: string;
  subscribedAtMs?: number;
}

export type UserRole = 'tourist' | 'hotel_manager' | 'tour_guide' | 'admin';

export type ApprovalStatus = 'approved' | 'pending' | 'rejected';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  avatar: string;
  role: UserRole;
  approvalStatus: ApprovalStatus;
  emailVerified: boolean;
  authProvider: 'password' | 'google';
}
