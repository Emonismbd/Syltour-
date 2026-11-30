import React, { useEffect, useMemo, useState } from 'react';
import { BRAND_ASSETS } from '../data/syltourData';
import { ADMIN_BOOTSTRAP_EMAIL, updatePartnerApproval } from '../lib/firebase';
import {
  deleteDestinationInDb,
  deleteDishInDb,
  deleteGuideInDb,
  deleteHotelInDb,
  deleteNewsletterSubscriberInDb,
  deletePackageInDb,
  deleteReviewInDb,
  deleteSavedTripFromDb,
  deleteUserRecordInDb,
  saveDestinationInDb,
  saveDishInDb,
  saveGuideInDb,
  saveHotelInDb,
  savePackageInDb,
  savePaymentSettingsInDb,
  seedCatalogToFirestore,
  submitBookingPaymentProofInDb,
  updateBookingPaymentInDb,
  updateBookingStatusInDb,
  updateOwnProfileInDb,
  updateReviewModerationInDb,
} from '../lib/syltourDb';
import {
  BiomeCategory,
  BookingRecord,
  BookingStatus,
  CulinaryDishItem,
  CurrencyCode,
  DestinationItem,
  DistrictSlug,
  GeneratedItinerary,
  HotelItem,
  MfsAccountType,
  NewsletterSubscriberRecord,
  PageRoute,
  PaymentMethod,
  PaymentSettings,
  PaymentStatus,
  ReviewRecord,
  TourGuideItem,
  TourPackageItem,
  UserProfile,
} from '../types/syltour';
import { formatPrice } from '../utils/format';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { SafeImage } from '../components/SafeImage';
import { ReviewDraftTarget } from '../components/WriteReviewModal';

interface DashboardPageProps {
  user: UserProfile | null;
  currency: CurrencyCode;
  destinations: DestinationItem[];
  hotels: HotelItem[];
  tourGuides: TourGuideItem[];
  dishes: CulinaryDishItem[];
  packages: TourPackageItem[];
  reviews: ReviewRecord[];
  bookings: BookingRecord[];
  allUsers: UserProfile[];
  newsletterSubscribers: NewsletterSubscriberRecord[];
  wishlistIds: string[];
  savedItineraries: GeneratedItinerary[];
  paymentSettings: PaymentSettings;
  seededCount: {
    destinations: number;
    hotels: number;
    tourGuides: number;
    dishes: number;
    packages: number;
  };
  onNavigate: (page: PageRoute) => void;
  onLoadItinerary: (plan: GeneratedItinerary) => void;
  onToggleWishlist: (id: string) => void;
  onProfileUpdated: (name: string, phone: string) => void;
  onOpenWriteReview: (target?: ReviewDraftTarget) => void;
  onOpenReceipt: (booking: BookingRecord) => void;
  initialTab?: string;
  onTabChange?: (tab: string) => void;
  onNotify: (msg: string) => void;
}

type WorkspaceTab =
  | 'overview'
  | 'bookings'
  | 'catalog'
  | 'partners'
  | 'my-listings'
  | 'trips-saved'
  | 'reviews'
  | 'newsletter'
  | 'payments'
  | 'account';

type CatalogSection = 'destinations' | 'hotels' | 'tourGuides' | 'dishes' | 'packages';

const DISTRICTS_LIST: Exclude<DistrictSlug, 'all'>[] = [
  'Sylhet',
  'Sunamganj',
  'Moulvibazar',
  'Habiganj',
];

const BIOME_LIST: Exclude<BiomeCategory, 'all'>[] = [
  'Swamp Forests',
  'Waterfalls',
  'Tea Gardens',
  'Haors & Wetlands',
  'Sacred Heritage',
  'River Confluences',
];

const STATUS_META: Record<
  BookingStatus,
  { label: string; textClass: string; bgClass: string; icon: string }
> = {
  pending: {
    label: 'Pending Confirmation',
    textClass: 'text-[#8B5A2B]',
    bgClass: 'bg-[#F5E8DC]',
    icon: 'schedule',
  },
  confirmed: {
    label: 'Confirmed',
    textClass: 'text-[#18372D]',
    bgClass: 'bg-[#DCE6DC]',
    icon: 'verified',
  },
  completed: {
    label: 'Completed',
    textClass: 'text-[#244B3D]',
    bgClass: 'bg-[#E6EFEA]',
    icon: 'task_alt',
  },
  cancelled: {
    label: 'Cancelled',
    textClass: 'text-[#9E2A2B]',
    bgClass: 'bg-[#F9E4E4]',
    icon: 'cancel',
  },
};

const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; textClass: string; bgClass: string; icon: string }
> = {
  paid: {
    label: 'Paid',
    textClass: 'text-[#18372D]',
    bgClass: 'bg-[#DCE6DC]',
    icon: 'paid',
  },
  verifying: {
    label: 'Verifying TrxID',
    textClass: 'text-[#8B5A2B]',
    bgClass: 'bg-[#F5E8DC]',
    icon: 'hourglass_top',
  },
  unpaid: {
    label: 'Unpaid',
    textClass: 'text-[#59605A]',
    bgClass: 'bg-surface-container-high',
    icon: 'payments',
  },
  refunded: {
    label: 'Refunded',
    textClass: 'text-[#9E2A2B]',
    bgClass: 'bg-[#F9E4E4]',
    icon: 'currency_exchange',
  },
};

const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  bkash: 'bKash',
  nagad: 'Nagad',
  card: 'Card / SSLCommerz',
  pay_on_arrival: 'Pay on Arrival',
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  user,
  currency,
  destinations,
  hotels,
  tourGuides,
  dishes,
  packages,
  reviews,
  bookings,
  allUsers,
  newsletterSubscribers,
  wishlistIds,
  savedItineraries,
  paymentSettings,
  seededCount,
  onNavigate,
  onLoadItinerary,
  onToggleWishlist,
  onProfileUpdated,
  onOpenWriteReview,
  onOpenReceipt,
  initialTab,
  onTabChange,
  onNotify,
}) => {
  const isAdmin = user?.role === 'admin';
  const isApprovedHotelManager =
    user?.role === 'hotel_manager' && user?.approvalStatus === 'approved';
  const isApprovedTourGuide =
    user?.role === 'tour_guide' && user?.approvalStatus === 'approved';
  const isPendingPartner =
    (user?.role === 'hotel_manager' || user?.role === 'tour_guide') &&
    user?.approvalStatus === 'pending';

  const defaultTab: WorkspaceTab = isAdmin
    ? 'overview'
    : isApprovedHotelManager || isApprovedTourGuide
      ? 'my-listings'
      : 'bookings';

  const isTabAllowedForUser = (candidate?: string): candidate is WorkspaceTab => {
    if (!candidate) return false;
    switch (candidate) {
      case 'overview':
      case 'catalog':
      case 'partners':
      case 'reviews':
      case 'newsletter':
      case 'payments':
        return isAdmin;
      case 'my-listings':
        return isApprovedHotelManager || isApprovedTourGuide;
      case 'bookings':
      case 'trips-saved':
      case 'account':
        return true;
      default:
        return false;
    }
  };

  const [activeTab, setActiveTabState] = useState<WorkspaceTab>(() =>
    isTabAllowedForUser(initialTab) ? initialTab : defaultTab
  );

  const setActiveTab = (next: WorkspaceTab) => {
    setActiveTabState(next);
    onTabChange?.(next);
  };

  useEffect(() => {
    if (initialTab && isTabAllowedForUser(initialTab) && initialTab !== activeTab) {
      setActiveTabState(initialTab);
    }
  }, [initialTab, isAdmin, isApprovedHotelManager, isApprovedTourGuide]);

  const [catalogSection, setCatalogSection] = useState<CatalogSection>('destinations');
  const [bookingFilter, setBookingFilter] = useState<'all' | BookingStatus>('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [isSeeding, setIsSeeding] = useState(false);

  // Account Form State
  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // CMS Modals
  const [editingDest, setEditingDest] = useState<{ item: DestinationItem; isNew: boolean } | null>(
    null
  );
  const [editingHotel, setEditingHotel] = useState<{ item: HotelItem; isNew: boolean } | null>(
    null
  );
  const [editingGuide, setEditingGuide] = useState<{ item: TourGuideItem; isNew: boolean } | null>(
    null
  );
  const [editingDish, setEditingDish] = useState<{
    item: CulinaryDishItem;
    isNew: boolean;
  } | null>(null);
  const [editingPkg, setEditingPkg] = useState<{ item: TourPackageItem; isNew: boolean } | null>(
    null
  );
  const [busyAction, setBusyAction] = useState(false);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'featured' | 'visible' | 'hidden'>('all');
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<string | null>(null);

  // Customer TrxID submission state
  const [proofBookingId, setProofBookingId] = useState<string | null>(null);
  const [proofMethod, setProofMethod] = useState<'bkash' | 'nagad'>('bkash');
  const [proofTrxId, setProofTrxId] = useState('');

  // Admin Payment Settings form state
  const [payForm, setPayForm] = useState(() => ({
    bkashNumber: paymentSettings.bkashNumber,
    bkashAccountType: paymentSettings.bkashAccountType,
    nagadNumber: paymentSettings.nagadNumber,
    nagadAccountType: paymentSettings.nagadAccountType,
    bkashEnabled: paymentSettings.bkashEnabled,
    nagadEnabled: paymentSettings.nagadEnabled,
    cardGatewayEnabled: paymentSettings.cardGatewayEnabled,
    payOnArrivalEnabled: paymentSettings.payOnArrivalEnabled,
    demoSandboxEnabled: paymentSettings.demoSandboxEnabled !== false,
    paymentInstructions: paymentSettings.paymentInstructions,
  }));
  const [savingPayments, setSavingPayments] = useState(false);

  useEffect(() => {
    setPayForm({
      bkashNumber: paymentSettings.bkashNumber,
      bkashAccountType: paymentSettings.bkashAccountType,
      nagadNumber: paymentSettings.nagadNumber,
      nagadAccountType: paymentSettings.nagadAccountType,
      bkashEnabled: paymentSettings.bkashEnabled,
      nagadEnabled: paymentSettings.nagadEnabled,
      cardGatewayEnabled: paymentSettings.cardGatewayEnabled,
      payOnArrivalEnabled: paymentSettings.payOnArrivalEnabled,
      demoSandboxEnabled: paymentSettings.demoSandboxEnabled !== false,
      paymentInstructions: paymentSettings.paymentInstructions,
    });
  }, [paymentSettings]);

  const pendingPartners = useMemo(
    () => allUsers.filter((u) => u.approvalStatus === 'pending'),
    [allUsers]
  );

  const totalSeededDocs =
    seededCount.destinations +
    seededCount.hotels +
    seededCount.tourGuides +
    seededCount.dishes +
    seededCount.packages;
  const needsSeeding =
    seededCount.destinations === 0 ||
    seededCount.hotels === 0 ||
    seededCount.tourGuides === 0 ||
    seededCount.dishes === 0 ||
    seededCount.packages === 0;

  const myManagedHotels = useMemo(
    () => (isAdmin ? hotels : hotels.filter((h) => h.ownerId === user?.uid)),
    [hotels, isAdmin, user?.uid]
  );

  const myManagedGuides = useMemo(
    () => (isAdmin ? tourGuides : tourGuides.filter((g) => g.ownerId === user?.uid)),
    [tourGuides, isAdmin, user?.uid]
  );

  const myManagedPackages = useMemo(
    () => (isAdmin ? packages : packages.filter((p) => p.ownerId === user?.uid)),
    [packages, isAdmin, user?.uid]
  );

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingFilter !== 'all' && b.status !== bookingFilter) return false;
      if (q) {
        const hay = `${b.refCode} ${b.targetTitle} ${b.guestName} ${b.guestEmail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, bookingFilter, bookingSearch]);

  const savedDestinations = useMemo(
    () => destinations.filter((d) => wishlistIds.includes(d.id)),
    [destinations, wishlistIds]
  );

  const totalEcoContribution = useMemo(
    () =>
      bookings
        .filter((b) => b.status !== 'cancelled')
        .reduce((sum, b) => sum + (b.ecoFundBdt || 0), 0),
    [bookings]
  );

  if (!user) {
    return (
      <div className="w-full max-w-[1000px] mx-auto px-margin-mobile lg:px-margin py-space-2xl">
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 p-10 text-center shadow-sm flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[28px]">lock</span>
          </div>
          <h1 className="font-headline-lg text-headline-lg text-primary font-semibold">
            Sign In to Access Your SylTour Workspace
          </h1>
          <p className="font-body-md text-body-md text-secondary max-w-md">
            Track live reservations, manage saved AI itineraries, submit verified trail reviews, or
            operate your partner property console.
          </p>
          <div className="flex items-center gap-3 mt-2">
            <button
              type="button"
              onClick={() => onNavigate('auth-login')}
              className="px-6 py-2.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('auth-signup')}
              className="px-6 py-2.5 rounded-lg bg-surface-container text-primary font-label-md text-label-md font-semibold cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSeedCatalog = async () => {
    setIsSeeding(true);
    try {
      const added = await seedCatalogToFirestore(user.uid);
      onNotify(
        added > 0
          ? `Synced ${added} curated Sylhet catalog records to Cloud Firestore.`
          : 'All catalog collections are already live in Cloud Firestore.'
      );
    } catch {
      onNotify('Unable to sync catalog right now. Please verify admin permissions.');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleUpdateBookingStatus = async (bookingId: string, status: BookingStatus) => {
    setBusyAction(true);
    try {
      await updateBookingStatusInDb(bookingId, status);
      onNotify(`Reservation updated to ${STATUS_META[status].label}.`);
    } catch {
      onNotify('Unable to update booking status.');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePartnerDecision = async (uid: string, status: 'approved' | 'rejected') => {
    setBusyAction(true);
    try {
      await updatePartnerApproval(uid, status);
      onNotify(
        status === 'approved'
          ? 'Partner account approved and unlocked.'
          : 'Partner application declined.'
      );
    } catch {
      onNotify('Could not update partner approval.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveUserAccount = async (targetUser: UserProfile) => {
    const isProtectedAdmin =
      targetUser.uid === user.uid ||
      targetUser.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase() ||
      targetUser.role === 'admin';
    if (isProtectedAdmin) {
      onNotify('Admin accounts cannot be removed from here.');
      setConfirmDeleteUid(null);
      return;
    }
    setBusyAction(true);
    try {
      await deleteUserRecordInDb(targetUser.uid);
      setConfirmDeleteUid(null);
      onNotify(`Removed ${targetUser.name}'s account profile from SylTour.`);
    } catch {
      onNotify('Could not remove user account. Please verify admin permissions.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editName.trim().length < 2) {
      onNotify('Full name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateOwnProfileInDb(user.uid, {
        fullName: editName.trim(),
        phone: editPhone.trim(),
      });
      onProfileUpdated(editName.trim(), editPhone.trim());
      onNotify('Account profile updated in cloud database.');
    } catch {
      onNotify('Unable to save profile changes.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleVerifyPayment = async (bk: BookingRecord) => {
    setBusyAction(true);
    try {
      await updateBookingPaymentInDb(bk.id, {
        paymentStatus: 'paid',
        paidBdt: bk.totalBdt,
        status: bk.status === 'pending' ? 'confirmed' : bk.status,
      });
      onNotify(`Payment verified & marked Paid for ${bk.refCode}.`);
    } catch {
      onNotify('Unable to verify payment right now.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRefundPayment = async (bk: BookingRecord) => {
    setBusyAction(true);
    try {
      await updateBookingPaymentInDb(bk.id, {
        paymentStatus: 'refunded',
        paidBdt: 0,
      });
      onNotify(`Booking ${bk.refCode} marked as Refunded.`);
    } catch {
      onNotify('Unable to mark booking as refunded.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSubmitPaymentProof = async (bookingId: string) => {
    const cleanTrx = proofTrxId.trim();
    if (cleanTrx.length < 4) {
      onNotify('Please enter a valid bKash or Nagad Transaction ID.');
      return;
    }
    setBusyAction(true);
    try {
      await submitBookingPaymentProofInDb(bookingId, proofMethod, cleanTrx);
      setProofBookingId(null);
      setProofTrxId('');
      onNotify('Transaction ID submitted for verification.');
    } catch {
      onNotify('Could not submit payment proof.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportSubscribersCsv = () => {
    const sanitizeCsvCell = (val: string) => {
      const escaped = val.replace(/"/g, '""');
      const safe = /^[=+\-@\t\r]/.test(escaped) ? `'${escaped}` : escaped;
      return `"${safe}"`;
    };
    const rows = [
      ['Email', 'Source', 'Subscribed At'],
      ...newsletterSubscribers.map((sub) => [
        sanitizeCsvCell(sub.email),
        sanitizeCsvCell(sub.source || 'footer'),
        sanitizeCsvCell(
          sub.subscribedAtMs ? new Date(sub.subscribedAtMs).toISOString() : ''
        ),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `syltour-newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(`Exported ${newsletterSubscribers.length} subscribers as CSV.`);
  };

  const navItems: { id: WorkspaceTab; label: string; icon: string; show: boolean }[] = [
    { id: 'overview', label: 'Platform Overview', icon: 'dashboard', show: isAdmin },
    {
      id: 'my-listings',
      label: isApprovedHotelManager ? 'My Properties' : 'My Guide Profile',
      icon: isApprovedHotelManager ? 'cottage' : 'badge',
      show: isApprovedHotelManager || isApprovedTourGuide,
    },
    { id: 'bookings', label: 'Reservations', icon: 'calendar_month', show: true },
    { id: 'catalog', label: 'Live Catalog CMS', icon: 'inventory_2', show: isAdmin },
    {
      id: 'partners',
      label: `Partners (${pendingPartners.length})`,
      icon: 'verified_user',
      show: isAdmin,
    },
    { id: 'trips-saved', label: 'Saved Trips & Places', icon: 'bookmarks', show: true },
    { id: 'reviews', label: 'Reviews', icon: 'reviews', show: isAdmin },
    {
      id: 'newsletter',
      label: `Newsletter (${newsletterSubscribers.length})`,
      icon: 'mail',
      show: isAdmin,
    },
    { id: 'payments', label: 'Payment Settings', icon: 'payments', show: isAdmin },
    { id: 'account', label: 'Profile Settings', icon: 'manage_accounts', show: true },
  ];

  return (
    <div className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-xl">
      {/* Top Contextual Workspace Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-outline-variant/40">
        <div>
          <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-widest font-semibold">
            {user.role === 'admin'
              ? 'Platform Administration Console'
              : user.role === 'hotel_manager'
                ? 'Eco-Stay Partner Workspace'
                : user.role === 'tour_guide'
                  ? 'Certified Guide Workspace'
                  : 'Explorer Passport Workspace'}
          </span>
          <h1 className="font-headline-lg text-headline-lg text-primary font-semibold mt-1">
            Welcome back, {user.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && needsSeeding && (
            <button
              type="button"
              disabled={isSeeding}
              onClick={handleSeedCatalog}
              className="px-4 py-2 rounded-lg bg-tertiary-container hover:bg-tertiary text-on-tertiary font-label-md text-label-md font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">cloud_upload</span>
              <span>{isSeeding ? 'Syncing Catalog...' : 'Seed Catalog to Firestore'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('ai-trip-planner')}
            className="px-4 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md text-label-md font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
            <span>Open AI Planner</span>
          </button>
        </div>
      </div>

      {isPendingPartner && (
        <div className="mt-6 rounded-xl bg-tertiary-fixed/40 border border-tertiary/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-tertiary text-[22px] mt-0.5">
              hourglass_top
            </span>
            <div>
              <h2 className="font-label-lg text-label-lg text-primary font-bold">
                Partner Verification In Progress
              </h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                Your {user.role === 'hotel_manager' ? 'Hotel Manager' : 'Tour Guide'} application is
                awaiting administrator approval. Once approved, property and booking management tools
                unlock automatically here.
              </p>
            </div>
          </div>
          <span className="font-label-sm text-label-sm font-semibold text-tertiary px-3 py-1 rounded bg-surface-container-lowest shrink-0">
            Status: Pending
          </span>
        </div>
      )}

      {/* Main Split Grid: Sidebar Nav + Viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-start">
        <aside className="lg:col-span-3 bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-3 flex flex-row lg:flex-col gap-1 overflow-x-auto">
          {navItems
            .filter((n) => n.show)
            .map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg font-label-md text-label-md transition-colors text-left whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
        </aside>

        <div className="lg:col-span-9 flex flex-col gap-6 min-w-0">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-4">
              <span className="font-label-sm text-label-sm text-secondary block">
                {isAdmin ? 'Total Bookings' : 'My Reservations'}
              </span>
              <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums mt-1 block">
                {bookings.length}
              </span>
            </div>
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-4">
              <span className="font-label-sm text-label-sm text-secondary block">
                Saved Sanctuaries
              </span>
              <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums mt-1 block">
                {wishlistIds.length}
              </span>
            </div>
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-4">
              <span className="font-label-sm text-label-sm text-secondary block">
                Saved AI Trips
              </span>
              <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums mt-1 block">
                {savedItineraries.length}
              </span>
            </div>
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-4">
              <span className="font-label-sm text-label-sm text-secondary block">
                1% Conservation Fund
              </span>
              <span className="font-headline-md text-headline-md text-tertiary font-bold tabular-nums mt-1 block">
                {formatPrice(totalEcoContribution, currency)}
              </span>
            </div>
          </div>

          {/* TAB: ADMIN OVERVIEW */}
          {activeTab === 'overview' && isAdmin && (
            <div className="flex flex-col gap-6">
              <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                      Cloud Catalog Synchronization Status
                    </h2>
                    <p className="font-body-sm text-body-sm text-secondary mt-0.5">
                      Live Firestore documents power public discovery, booking validation, and AI
                      itineraries.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSeeding}
                    onClick={handleSeedCatalog}
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {isSeeding
                      ? 'Syncing...'
                      : needsSeeding
                        ? 'Sync Remaining Collections'
                        : 'Catalog Fully Synced'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    {
                      label: 'Destinations',
                      live: seededCount.destinations,
                      showing: destinations.length,
                      section: 'destinations' as CatalogSection,
                    },
                    {
                      label: 'Eco-Stays',
                      live: seededCount.hotels,
                      showing: hotels.length,
                      section: 'hotels' as CatalogSection,
                    },
                    {
                      label: 'Tour Guides',
                      live: seededCount.tourGuides,
                      showing: tourGuides.length,
                      section: 'tourGuides' as CatalogSection,
                    },
                    {
                      label: 'Culinary',
                      live: seededCount.dishes,
                      showing: dishes.length,
                      section: 'dishes' as CatalogSection,
                    },
                    {
                      label: 'Packages',
                      live: seededCount.packages,
                      showing: packages.length,
                      section: 'packages' as CatalogSection,
                    },
                  ].map((stat) => (
                    <button
                      key={stat.label}
                      type="button"
                      onClick={() => {
                        setCatalogSection(stat.section);
                        setActiveTab('catalog');
                      }}
                      className="text-left bg-surface-container-low hover:bg-surface-container rounded-lg p-3.5 transition-colors cursor-pointer"
                    >
                      <span className="font-label-sm text-label-sm text-secondary block">
                        {stat.label}
                      </span>
                      <span className="font-headline-sm text-headline-sm text-primary font-bold tabular-nums">
                        {stat.live > 0 ? stat.live : stat.showing}
                      </span>
                      <span className="block text-[11px] text-secondary mt-0.5 tabular-nums">
                        {stat.live > 0 ? 'Live in Firestore' : 'Ready to seed'}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="font-body-sm text-body-sm text-secondary mt-4 tabular-nums">
                  {totalSeededDocs} live catalog documents active · {allUsers.length} registered
                  users · {reviews.length} verified traveler reviews
                </p>
              </div>

              {pendingPartners.length > 0 && (
                <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                      Action Required: Pending Partner Applications
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('partners')}
                      className="font-label-sm text-label-sm text-primary hover:underline cursor-pointer"
                    >
                      Manage All Partners
                    </button>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {pendingPartners.slice(0, 4).map((p) => (
                      <div
                        key={p.uid}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container-low rounded-lg p-3.5"
                      >
                        <div>
                          <p className="font-label-md text-label-md text-on-surface font-semibold">
                            {p.name}
                          </p>
                          <p className="font-body-sm text-body-sm text-secondary">
                            {p.role === 'hotel_manager' ? 'Hotel Manager' : 'Tour Guide'} ·{' '}
                            {p.email}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handlePartnerDecision(p.uid, 'approved')}
                            className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handlePartnerDecision(p.uid, 'rejected')}
                            className="px-3.5 py-1.5 rounded-lg bg-surface-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: PARTNER MY LISTINGS */}
          {activeTab === 'my-listings' && (isApprovedHotelManager || isApprovedTourGuide) && (
            <div className="flex flex-col gap-6">
              {isApprovedHotelManager && (
                <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <div>
                      <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                        Managed Eco-Stays &amp; Resorts
                      </h2>
                      <p className="font-body-sm text-body-sm text-secondary">
                        Properties you publish appear immediately on SylTour&apos;s public Hotels
                        directory.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingHotel({
                          isNew: true,
                          item: createBlankHotel(user.uid),
                        })
                      }
                      className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-[16px]">add</span>
                      <span>Add New Property</span>
                    </button>
                  </div>

                  {myManagedHotels.length === 0 ? (
                    <div className="bg-surface-container-low rounded-lg p-8 text-center">
                      <p className="font-body-md text-body-md text-secondary">
                        You haven&apos;t listed any eco-stays yet. Click &ldquo;Add New
                        Property&rdquo; to publish your first listing.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {myManagedHotels.map((h) => (
                        <div
                          key={h.id}
                          className="bg-surface-container-low rounded-xl p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <SafeImage
                              src={h.image}
                              alt={h.name}
                              className="w-16 h-16 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <span className="font-label-sm text-label-sm text-tertiary font-semibold">
                                {h.district} · {h.typology}
                              </span>
                              <h3 className="font-headline-sm text-base text-primary font-semibold truncate">
                                {h.name}
                              </h3>
                              <p className="font-label-md text-label-md text-on-surface font-bold tabular-nums mt-0.5">
                                {formatPrice(h.priceBdt, currency)} {h.priceUnit}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/20">
                            <button
                              type="button"
                              onClick={() => setEditingHotel({ isNew: false, item: h })}
                              className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteHotelInDb(h.id);
                                onNotify(`Removed ${h.name}.`);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isApprovedTourGuide && (
                <div className="flex flex-col gap-6">
                  <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                      <div>
                        <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                          My Certified Guide Directory Profile
                        </h2>
                        <p className="font-body-sm text-body-sm text-secondary">
                          Publish and maintain your specialist guide listing on Tour Guides.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingGuide({
                            isNew: true,
                            item: createBlankGuide(user.uid, user.name, user.avatar),
                          })
                        }
                        className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]">add</span>
                        <span>Add Guide Profile</span>
                      </button>
                    </div>
                    {myManagedGuides.length === 0 ? (
                      <p className="font-body-sm text-body-sm text-secondary bg-surface-container-low rounded-lg p-6 text-center">
                        Create your public guide card so travelers can reserve expeditions with you
                        directly.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {myManagedGuides.map((g) => (
                          <div
                            key={g.id}
                            className="bg-surface-container-low rounded-xl p-4 flex flex-col justify-between gap-3"
                          >
                            <div className="flex items-start gap-3">
                              <SafeImage
                                src={g.image}
                                alt={g.name}
                                className="w-14 h-14 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <span className="font-label-sm text-label-sm text-tertiary font-semibold">
                                  {g.district} · {g.specialization}
                                </span>
                                <h3 className="font-headline-sm text-base text-primary font-semibold truncate">
                                  {g.name}
                                </h3>
                                <p className="font-label-md text-label-md font-bold tabular-nums">
                                  {formatPrice(g.rateBdt, currency)} / day
                                </p>
                              </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant/20">
                              <button
                                type="button"
                                onClick={() => setEditingGuide({ isNew: false, item: g })}
                                className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteGuideInDb(g.id);
                                  onNotify(`Removed guide profile ${g.name}.`);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                      <div>
                        <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                          My Guided Tour Packages
                        </h2>
                        <p className="font-body-sm text-body-sm text-secondary">
                          All-inclusive multi-day expeditions you lead.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingPkg({
                            isNew: true,
                            item: createBlankPackage(user.uid),
                          })
                        }
                        className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]">add</span>
                        <span>New Package</span>
                      </button>
                    </div>
                    {myManagedPackages.length === 0 ? (
                      <p className="font-body-sm text-body-sm text-secondary bg-surface-container-low rounded-lg p-6 text-center">
                        No tour packages published under your guide account yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {myManagedPackages.map((pkg) => (
                          <div
                            key={pkg.id}
                            className="bg-surface-container-low rounded-xl p-4 flex flex-col justify-between gap-3"
                          >
                            <div>
                              <span className="font-label-sm text-label-sm text-tertiary font-semibold">
                                {pkg.duration} · {pkg.districts}
                              </span>
                              <h3 className="font-headline-sm text-base text-primary font-semibold">
                                {pkg.title}
                              </h3>
                              <p className="font-label-md text-label-md font-bold tabular-nums mt-1">
                                {formatPrice(pkg.priceBdt, currency)} / explorer
                              </p>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant/20">
                              <button
                                type="button"
                                onClick={() => setEditingPkg({ isNew: false, item: pkg })}
                                className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await deletePackageInDb(pkg.id);
                                  onNotify(`Deleted package ${pkg.title}.`);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: LIVE BOOKINGS */}
          {activeTab === 'bookings' && (
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6 flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                    {isAdmin
                      ? 'All Platform Reservations'
                      : isApprovedHotelManager || isApprovedTourGuide
                        ? 'Reservations & Guest Inbox'
                        : 'My Confirmed & Pending Reservations'}
                  </h2>
                  <p className="font-body-sm text-body-sm text-secondary">
                    Real-time reservation status synchronized with SylTour Cloud Firestore.
                  </p>
                </div>

                <input
                  type="search"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="Search reference code or guest..."
                  className="bg-surface-container-low rounded-lg px-3.5 py-2 font-body-sm text-body-sm text-on-surface w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-primary/25"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap bg-surface-container-low p-1 rounded-lg w-fit">
                {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setBookingFilter(st)}
                      className={`px-3 py-1.5 rounded-md font-label-sm text-label-sm capitalize transition-colors cursor-pointer ${
                        bookingFilter === st
                          ? 'bg-surface-container-lowest text-primary font-semibold shadow-xs'
                          : 'text-secondary hover:text-primary'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>

              {filteredBookings.length === 0 ? (
                <div className="bg-surface-container-low rounded-xl p-10 text-center flex flex-col items-center gap-3">
                  <span className="material-symbols-outlined text-[36px] text-secondary">
                    event_note
                  </span>
                  <h3 className="font-headline-sm text-headline-sm text-primary font-semibold">
                    No reservations found
                  </h3>
                  <p className="font-body-sm text-body-sm text-secondary max-w-md">
                    Reserve an eco-resort, houseboat, certified tour guide, or custom AI trip to see
                    live booking status and confirmation codes here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('hotels')}
                    className="px-5 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                  >
                    Browse Eco-Stays
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredBookings.map((bk) => {
                    const meta = STATUS_META[bk.status];
                    const paymentStatus: PaymentStatus = bk.paymentStatus || 'unpaid';
                    const payMeta = PAYMENT_STATUS_META[paymentStatus];
                    const payMethodLabel =
                      PAYMENT_METHOD_LABEL[bk.paymentMethod || 'pay_on_arrival'] ||
                      'Pay on Arrival';
                    const isCustomer = bk.userId === user.uid;
                    const isAssignedPartner = bk.partnerId === user.uid;
                    const canCancel =
                      (isCustomer || isAdmin) &&
                      (bk.status === 'pending' || bk.status === 'confirmed');
                    const canConfirm =
                      (isAssignedPartner || isAdmin) && bk.status === 'pending';
                    const canComplete =
                      (isAssignedPartner || isAdmin) && bk.status === 'confirmed';
                    const canVerifyPayment =
                      (isAssignedPartner || isAdmin) &&
                      paymentStatus !== 'paid' &&
                      paymentStatus !== 'refunded' &&
                      bk.status !== 'cancelled';
                    const canRefund = isAdmin && paymentStatus === 'paid';
                    const canSubmitProof =
                      isCustomer && paymentStatus === 'unpaid' && bk.status !== 'cancelled';

                    return (
                      <div
                        key={bk.id}
                        className="bg-surface-container-low rounded-xl p-4 flex flex-col gap-3 border border-outline-variant/20"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-start gap-3.5 min-w-0">
                            {bk.targetImage ? (
                              <SafeImage
                                src={bk.targetImage}
                                alt={bk.targetTitle}
                                className="w-16 h-16 rounded-lg object-cover shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <span className="material-symbols-outlined">luggage</span>
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-xs font-bold text-primary tabular-nums">
                                  {bk.refCode}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${meta.bgClass} ${meta.textClass}`}
                                >
                                  <span className="material-symbols-outlined text-[13px]">
                                    {meta.icon}
                                  </span>
                                  {meta.label}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${payMeta.bgClass} ${payMeta.textClass}`}
                                >
                                  <span className="material-symbols-outlined text-[13px]">
                                    {payMeta.icon}
                                  </span>
                                  {payMeta.label}
                                </span>
                              </div>
                              <h3 className="font-headline-sm text-base text-primary font-semibold mt-0.5 truncate">
                                {bk.targetTitle}
                              </h3>
                              <p className="font-body-sm text-body-sm text-secondary truncate">
                                {bk.targetSubtitle}
                              </p>
                              <p className="font-label-sm text-label-sm text-on-surface-variant mt-1 tabular-nums">
                                Guest: {bk.guestName} ({bk.guestPhone}) · Check-in: {bk.checkInDate}{' '}
                                · {bk.nightsOrDays}{' '}
                                {bk.targetType === 'stay' ? 'night(s)' : 'unit(s)'}
                              </p>
                              <p className="font-label-sm text-xs text-secondary mt-0.5 tabular-nums">
                                Method: {payMethodLabel}
                                {bk.transactionId ? ` · TrxID: ${bk.transactionId}` : ''}
                                {bk.paidBdt > 0 ? ` · Paid: ${formatPrice(bk.paidBdt, currency)}` : ''}
                              </p>
                              {bk.notes && (
                                <p className="font-body-sm text-xs text-secondary mt-1 italic">
                                  Note: {bk.notes}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-2 shrink-0">
                            <div className="md:text-right">
                              <span className="font-headline-sm text-headline-sm text-primary font-bold tabular-nums block">
                                {formatPrice(bk.totalBdt, currency)}
                              </span>
                              <span className="text-[11px] text-secondary tabular-nums">
                                Includes {formatPrice(bk.ecoFundBdt, currency)} Eco-Fund
                              </span>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              {canVerifyPayment && (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleVerifyPayment(bk)}
                                  className="px-3 py-1.5 rounded-lg bg-[#18372D] text-white font-label-sm text-label-sm font-semibold cursor-pointer disabled:opacity-60"
                                >
                                  Verify &amp; Mark Paid
                                </button>
                              )}
                              {canRefund && (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleRefundPayment(bk)}
                                  className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-secondary font-label-sm text-label-sm font-semibold cursor-pointer disabled:opacity-60"
                                >
                                  Refund
                                </button>
                              )}
                              {canSubmitProof && proofBookingId !== bk.id && (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => {
                                    setProofBookingId(bk.id);
                                    setProofMethod(
                                      !paymentSettings.bkashEnabled && paymentSettings.nagadEnabled
                                        ? 'nagad'
                                        : 'bkash'
                                    );
                                    setProofTrxId('');
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-tertiary text-on-tertiary font-label-sm text-label-sm font-semibold cursor-pointer disabled:opacity-60"
                                >
                                  Submit TrxID
                                </button>
                              )}
                              {canConfirm && (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleUpdateBookingStatus(bk.id, 'confirmed')}
                                  className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                              )}
                              {canComplete && (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleUpdateBookingStatus(bk.id, 'completed')}
                                  className="px-3 py-1.5 rounded-lg bg-[#244B3D] text-white font-label-sm text-label-sm font-semibold cursor-pointer"
                                >
                                  Mark Completed
                                </button>
                              )}
                              {canCancel && (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleUpdateBookingStatus(bk.id, 'cancelled')}
                                  className="px-3 py-1.5 rounded-lg bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                              {isCustomer && bk.status !== 'cancelled' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenWriteReview(
                                      bk.targetType === 'stay'
                                        ? {
                                            targetType: 'hotel',
                                            targetId: bk.targetId,
                                            targetName: bk.targetTitle,
                                            contextLabel: `Reservation ${bk.refCode}`,
                                          }
                                        : {
                                            targetType: 'destination',
                                            contextLabel: `From reservation ${bk.refCode} · ${bk.targetTitle}`,
                                          }
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-primary hover:bg-surface-container font-label-sm text-label-sm font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    rate_review
                                  </span>
                                  Write Review
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenReceipt(bk)}
                                className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-primary hover:bg-surface-container font-label-sm text-label-sm font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <span className="material-symbols-outlined text-[15px]">
                                  receipt_long
                                </span>
                                Receipt
                              </button>
                            </div>
                          </div>
                        </div>

                        {canSubmitProof && proofBookingId === bk.id && (
                          <div className="bg-surface-container-lowest rounded-lg p-3 border border-outline-variant/30 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                            <select
                              value={proofMethod}
                              onChange={(e) => setProofMethod(e.target.value as 'bkash' | 'nagad')}
                              className="bg-surface-container-low rounded-lg px-3 py-2 text-xs font-semibold text-primary"
                            >
                              {paymentSettings.bkashEnabled && (
                                <option value="bkash">
                                  bKash ({paymentSettings.bkashAccountType}: {paymentSettings.bkashNumber})
                                </option>
                              )}
                              {paymentSettings.nagadEnabled && (
                                <option value="nagad">
                                  Nagad ({paymentSettings.nagadAccountType}: {paymentSettings.nagadNumber})
                                </option>
                              )}
                              {!paymentSettings.bkashEnabled && !paymentSettings.nagadEnabled && (
                                <>
                                  <option value="bkash">bKash ({paymentSettings.bkashNumber})</option>
                                  <option value="nagad">Nagad ({paymentSettings.nagadNumber})</option>
                                </>
                              )}
                            </select>
                            <input
                              type="text"
                              value={proofTrxId}
                              onChange={(e) => setProofTrxId(e.target.value)}
                              placeholder="Enter TrxID (e.g., 9K4M8X2P)"
                              className="flex-1 bg-surface-container-low rounded-lg px-3 py-2 text-xs font-mono text-on-surface"
                            />
                            <div className="flex items-center gap-2 flex-wrap">
                              {paymentSettings.demoSandboxEnabled !== false && (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={async () => {
                                    const prefix = proofMethod === 'bkash' ? 'DEMO-BK' : 'DEMO-NG';
                                    const demoTrx = `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
                                    setBusyAction(true);
                                    try {
                                      await submitBookingPaymentProofInDb(bk.id, proofMethod, demoTrx);
                                      setProofBookingId(null);
                                      setProofTrxId('');
                                      onNotify(`Demo Sandbox ${proofMethod.toUpperCase()} payment submitted (${demoTrx}).`);
                                    } finally {
                                      setBusyAction(false);
                                    }
                                  }}
                                  className="px-3.5 py-2 rounded-lg bg-[#E2136E] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                                >
                                  Demo Instant Pay
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleSubmitPaymentProof(bk.id)}
                                className="px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                              >
                                Send Proof
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setProofBookingId(null);
                                  setProofTrxId('');
                                }}
                                className="px-3 py-2 rounded-lg bg-surface-container text-secondary text-xs font-semibold cursor-pointer"
                              >
                                Close
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: ADMIN CATALOG CMS */}
          {activeTab === 'catalog' && isAdmin && (
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6 flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 flex-wrap bg-surface-container-low p-1 rounded-lg">
                  {(
                    [
                      { id: 'destinations', label: `Destinations (${destinations.length})` },
                      { id: 'hotels', label: `Hotels (${hotels.length})` },
                      { id: 'tourGuides', label: `Guides (${tourGuides.length})` },
                      { id: 'dishes', label: `Cuisine (${dishes.length})` },
                      { id: 'packages', label: `Packages (${packages.length})` },
                    ] as const
                  ).map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setCatalogSection(sec.id)}
                      className={`px-3 py-1.5 rounded-md font-label-sm text-label-sm transition-colors cursor-pointer tabular-nums ${
                        catalogSection === sec.id
                          ? 'bg-surface-container-lowest text-primary font-semibold shadow-xs'
                          : 'text-secondary hover:text-primary'
                      }`}
                    >
                      {sec.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (catalogSection === 'destinations') {
                      setEditingDest({ isNew: true, item: createBlankDestination() });
                    } else if (catalogSection === 'hotels') {
                      setEditingHotel({ isNew: true, item: createBlankHotel(user.uid) });
                    } else if (catalogSection === 'tourGuides') {
                      setEditingGuide({
                        isNew: true,
                        item: createBlankGuide(user.uid, '', BRAND_ASSETS.defaultAvatar),
                      });
                    } else if (catalogSection === 'dishes') {
                      setEditingDish({ isNew: true, item: createBlankDish() });
                    } else {
                      setEditingPkg({ isNew: true, item: createBlankPackage(user.uid) });
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[16px]">add</span>
                  <span>Add New</span>
                </button>
              </div>

              {catalogSection === 'destinations' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {destinations.map((d) => (
                    <div
                      key={d.id}
                      className="bg-surface-container-low rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={d.image}
                          alt={d.name}
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-label-md text-label-md text-primary font-semibold truncate">
                            {d.name}
                          </p>
                          <p className="font-body-sm text-body-sm text-secondary truncate tabular-nums">
                            {d.district} · {d.biome} ·{' '}
                            {d.entryFeeBdt === 0 ? 'Free' : formatPrice(d.entryFeeBdt, currency)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingDest({ isNew: false, item: d })}
                          className="px-2.5 py-1 rounded bg-surface-container-lowest text-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDestinationInDb(d.id);
                            onNotify(`Deleted destination ${d.name}.`);
                          }}
                          className="px-2.5 py-1 rounded bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {catalogSection === 'hotels' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {hotels.map((h) => (
                    <div
                      key={h.id}
                      className="bg-surface-container-low rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={h.image}
                          alt={h.name}
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-label-md text-label-md text-primary font-semibold truncate">
                            {h.name}
                          </p>
                          <p className="font-body-sm text-body-sm text-secondary truncate tabular-nums">
                            {h.district} · {formatPrice(h.priceBdt, currency)} {h.priceUnit}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingHotel({ isNew: false, item: h })}
                          className="px-2.5 py-1 rounded bg-surface-container-lowest text-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteHotelInDb(h.id);
                            onNotify(`Deleted stay ${h.name}.`);
                          }}
                          className="px-2.5 py-1 rounded bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {catalogSection === 'tourGuides' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {tourGuides.map((g) => (
                    <div
                      key={g.id}
                      className="bg-surface-container-low rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={g.image}
                          alt={g.name}
                          className="w-12 h-12 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-label-md text-label-md text-primary font-semibold truncate">
                            {g.name}
                          </p>
                          <p className="font-body-sm text-body-sm text-secondary truncate tabular-nums">
                            {g.district} · {formatPrice(g.rateBdt, currency)} / day
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingGuide({ isNew: false, item: g })}
                          className="px-2.5 py-1 rounded bg-surface-container-lowest text-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteGuideInDb(g.id);
                            onNotify(`Deleted guide ${g.name}.`);
                          }}
                          className="px-2.5 py-1 rounded bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {catalogSection === 'dishes' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {dishes.map((d) => (
                    <div
                      key={d.id}
                      className="bg-surface-container-low rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={d.image}
                          alt={d.name}
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-label-md text-label-md text-primary font-semibold truncate">
                            {d.name}
                          </p>
                          <p className="font-body-sm text-body-sm text-secondary truncate tabular-nums">
                            {d.restaurant} · {formatPrice(d.priceBdt, currency)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingDish({ isNew: false, item: d })}
                          className="px-2.5 py-1 rounded bg-surface-container-lowest text-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDishInDb(d.id);
                            onNotify(`Deleted dish ${d.name}.`);
                          }}
                          className="px-2.5 py-1 rounded bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {catalogSection === 'packages' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="bg-surface-container-low rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={pkg.image}
                          alt={pkg.title}
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-label-md text-label-md text-primary font-semibold truncate">
                            {pkg.title}
                          </p>
                          <p className="font-body-sm text-body-sm text-secondary truncate tabular-nums">
                            {pkg.duration} · {formatPrice(pkg.priceBdt, currency)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingPkg({ isNew: false, item: pkg })}
                          className="px-2.5 py-1 rounded bg-surface-container-lowest text-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deletePackageInDb(pkg.id);
                            onNotify(`Deleted package ${pkg.title}.`);
                          }}
                          className="px-2.5 py-1 rounded bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: ADMIN PARTNERS & USERS */}
          {activeTab === 'partners' && isAdmin && (
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6 flex flex-col gap-4">
              <div>
                <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                  Registered User Accounts &amp; Partner Verification
                </h2>
                <p className="font-body-sm text-body-sm text-secondary">
                  Approve Hotel Managers and Tour Guides to unlock their live property and tour
                  dashboards, or remove registered member records.
                </p>
                <p className="font-body-sm text-[12px] text-secondary/80 mt-1">
                  Removing an account deletes its SylTour profile record immediately. To also
                  permanently delete login credentials, open Firebase Console &rarr; Authentication
                  &rarr; Users.
                </p>
              </div>
              <div className="flex flex-col gap-2.5">
                {allUsers.map((u) => {
                  const isProtectedAdmin =
                    u.uid === user.uid ||
                    u.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase() ||
                    u.role === 'admin';
                  const isConfirmingRemove = confirmDeleteUid === u.uid;

                  return (
                    <div
                      key={u.uid}
                      className="bg-surface-container-low rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={u.avatar}
                          alt={u.name}
                          fallbackLabel={u.name}
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-label-md text-label-md text-on-surface font-semibold truncate">
                            {u.name}
                          </p>
                          <p className="font-body-sm text-body-sm text-secondary truncate">
                            {u.email} · {u.role.replace('_', ' ')} · Status: {u.approvalStatus}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {u.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handlePartnerDecision(u.uid, 'approved')}
                            className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {u.approvalStatus === 'pending' && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handlePartnerDecision(u.uid, 'rejected')}
                            className="px-3 py-1.5 rounded-lg bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                          >
                            Decline
                          </button>
                        )}
                        {!isProtectedAdmin &&
                          (isConfirmingRemove ? (
                            <>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleRemoveUserAccount(u)}
                                className="px-3 py-1.5 rounded-lg bg-error text-on-error font-label-sm text-label-sm font-semibold cursor-pointer"
                              >
                                Confirm Remove
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => setConfirmDeleteUid(null)}
                                className="px-3 py-1.5 rounded-lg bg-surface-container-high text-secondary font-label-sm text-label-sm font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => setConfirmDeleteUid(u.uid)}
                              className="px-3 py-1.5 rounded-lg border border-error/30 text-error hover:bg-error-container/60 font-label-sm text-label-sm font-semibold cursor-pointer transition-colors"
                            >
                              Remove
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: SAVED TRIPS & PLACES */}
          {activeTab === 'trips-saved' && (
            <div className="flex flex-col gap-6">
              <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                    Saved AI Expeditions ({savedItineraries.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('ai-trip-planner')}
                    className="font-label-sm text-label-sm text-primary hover:underline cursor-pointer"
                  >
                    Create New Itinerary
                  </button>
                </div>
                {savedItineraries.length === 0 ? (
                  <p className="font-body-sm text-body-sm text-secondary bg-surface-container-low rounded-lg p-6 text-center">
                    No saved AI itineraries yet. Generate a custom trip in AI Trip Planner and click
                    &ldquo;Save to Profile&rdquo;.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {savedItineraries.map((plan) => (
                      <div
                        key={plan.id}
                        className="bg-surface-container-low rounded-xl p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <h3 className="font-headline-sm text-base text-primary font-semibold">
                            {plan.title}
                          </h3>
                          <p className="font-body-sm text-body-sm text-secondary mt-1 line-clamp-2">
                            {plan.summary}
                          </p>
                          <p className="font-label-sm text-label-sm text-primary font-semibold mt-2 tabular-nums">
                            {plan.days.length} Days · {formatPrice(plan.totalCostBdt, currency)}
                          </p>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onLoadItinerary(plan);
                              onNavigate('ai-trip-planner');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                          >
                            Open Plan
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteSavedTripFromDb(user.uid, plan.id);
                              onNotify('Removed saved itinerary.');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                    Saved Sanctuaries ({savedDestinations.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('destinations')}
                    className="font-label-sm text-label-sm text-primary hover:underline cursor-pointer"
                  >
                    Browse All Destinations
                  </button>
                </div>
                {savedDestinations.length === 0 ? (
                  <p className="font-body-sm text-body-sm text-secondary bg-surface-container-low rounded-lg p-6 text-center">
                    Bookmark destinations or eco-resorts using the heart icon to sync them across
                    devices.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {savedDestinations.map((d) => (
                      <div
                        key={d.id}
                        className="bg-surface-container-low rounded-xl p-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <SafeImage
                            src={d.image}
                            alt={d.name}
                            className="w-12 h-12 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-label-md text-label-md text-primary font-semibold truncate">
                              {d.name}
                            </p>
                            <p className="font-body-sm text-body-sm text-secondary truncate">
                              {d.district} · {d.bestSeason}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(d.id)}
                          className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-error font-label-sm text-label-sm font-semibold cursor-pointer shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: ADMIN REVIEWS MODERATION */}
          {activeTab === 'reviews' && isAdmin && (() => {
            const featuredCount = reviews.filter((r) => r.featuredOnHome).length;
            const hiddenCount = reviews.filter((r) => r.hidden).length;
            const filteredAdminReviews = reviews.filter((r) => {
              if (reviewFilter === 'featured') return Boolean(r.featuredOnHome);
              if (reviewFilter === 'visible') return !r.hidden;
              if (reviewFilter === 'hidden') return Boolean(r.hidden);
              return true;
            });

            return (
              <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6 flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                      Traveler Field Reviews ({reviews.length})
                    </h2>
                    <p className="font-body-sm text-body-sm text-secondary mt-0.5 tabular-nums">
                      {featuredCount} featured on Homepage · {hiddenCount} hidden from public view
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenWriteReview()}
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 w-fit"
                  >
                    <span className="material-symbols-outlined text-[16px]">add_comment</span>
                    Add Featured Review
                  </button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap bg-surface-container-low p-1 rounded-lg w-fit">
                  {(
                    [
                      { id: 'all', label: `All (${reviews.length})` },
                      { id: 'featured', label: `Featured on Home (${featuredCount})` },
                      { id: 'visible', label: `Visible (${reviews.length - hiddenCount})` },
                      { id: 'hidden', label: `Hidden (${hiddenCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setReviewFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-md font-label-sm text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                        reviewFilter === tab.id
                          ? 'bg-surface-container-lowest text-primary font-semibold shadow-xs'
                          : 'text-secondary hover:text-primary'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {filteredAdminReviews.length === 0 ? (
                  <p className="font-body-sm text-body-sm text-secondary bg-surface-container-low rounded-lg p-6 text-center">
                    No reviews match this filter yet.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filteredAdminReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className={`rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border ${
                          rev.hidden
                            ? 'bg-surface-container-low/60 border-outline-variant/25 opacity-80'
                            : 'bg-surface-container-low border-outline-variant/20'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <SafeImage
                            src={rev.authorAvatar || BRAND_ASSETS.defaultAvatar}
                            alt={rev.authorName}
                            className="w-10 h-10 rounded-full object-cover shrink-0"
                            fallbackLabel={rev.authorName}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1">
                              <span className="font-label-md text-label-md text-primary font-semibold">
                                {rev.authorName}
                              </span>
                              <span className="font-label-sm text-xs text-tertiary font-semibold tabular-nums">
                                {rev.rating}/5 ★
                              </span>
                              <span className="font-label-sm text-xs text-secondary">
                                {rev.targetType === 'hotel' ? 'Eco-Stay' : 'Destination'}: {rev.targetName} · {rev.visitDate}
                              </span>
                              {rev.featuredOnHome && (
                                <span className="text-[11px] font-semibold text-primary">
                                  · Pinned on Home
                                </span>
                              )}
                              {rev.hidden && (
                                <span className="text-[11px] font-semibold text-error">
                                  · Hidden
                                </span>
                              )}
                            </div>
                            <p className="font-body-sm text-body-sm text-on-surface mt-1.5">
                              "{rev.comment}"
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap shrink-0">
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={async () => {
                              setBusyAction(true);
                              try {
                                const nextFeatured = !rev.featuredOnHome;
                                await updateReviewModerationInDb(rev.id, {
                                  featuredOnHome: nextFeatured,
                                  hidden: nextFeatured ? false : rev.hidden,
                                });
                                onNotify(
                                  nextFeatured
                                    ? 'Pinned to Voices of the Valley on Homepage.'
                                    : 'Unpinned from Homepage showcase.'
                                );
                              } finally {
                                setBusyAction(false);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg font-label-sm text-label-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                              rev.featuredOnHome
                                ? 'bg-primary text-on-primary'
                                : 'bg-surface-container-lowest border border-outline-variant/40 text-primary hover:bg-surface-container'
                            }`}
                          >
                            {rev.featuredOnHome ? 'Pinned on Home' : 'Feature on Home'}
                          </button>

                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={async () => {
                              setBusyAction(true);
                              try {
                                const nextHidden = !rev.hidden;
                                await updateReviewModerationInDb(rev.id, {
                                  hidden: nextHidden,
                                  featuredOnHome: nextHidden ? false : rev.featuredOnHome,
                                });
                                onNotify(
                                  nextHidden
                                    ? 'Review hidden from public view.'
                                    : 'Review restored to public view.'
                                );
                              } finally {
                                setBusyAction(false);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-secondary hover:text-primary font-label-sm text-label-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                          >
                            {rev.hidden ? 'Unhide' : 'Hide'}
                          </button>

                          {confirmDeleteReviewId === rev.id ? (
                            <>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={async () => {
                                  setBusyAction(true);
                                  try {
                                    await deleteReviewInDb(rev.id);
                                    setConfirmDeleteReviewId(null);
                                    onNotify('Review permanently removed.');
                                  } finally {
                                    setBusyAction(false);
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-error text-on-error font-label-sm text-label-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                              >
                                Confirm Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteReviewId(null)}
                                className="px-3 py-1.5 rounded-lg bg-surface-container text-secondary font-label-sm text-label-sm font-semibold cursor-pointer whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReviewId(rev.id)}
                              className="px-3 py-1.5 rounded-lg bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB: ADMIN NEWSLETTER SUBSCRIBERS */}
          {activeTab === 'newsletter' && isAdmin && (
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                    Tea Leaf Chronicle Subscribers ({newsletterSubscribers.length})
                  </h2>
                  <p className="font-body-sm text-body-sm text-secondary mt-0.5">
                    Live newsletter opt-ins stored in Firestore from the SylTour footer dispatch.
                  </p>
                </div>
                {newsletterSubscribers.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportSubscribersCsv}
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 w-fit"
                  >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                    <span>Export CSV</span>
                  </button>
                )}
              </div>

              {newsletterSubscribers.length === 0 ? (
                <p className="font-body-sm text-body-sm text-secondary bg-surface-container-low rounded-lg p-6 text-center">
                  No newsletter subscribers yet. Subscriptions submitted from the footer appear here
                  automatically.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {newsletterSubscribers.map((sub) => (
                    <div
                      key={sub.id}
                      className="bg-surface-container-low rounded-xl p-3.5 flex items-center justify-between gap-3 border border-outline-variant/20"
                    >
                      <div className="min-w-0">
                        <p className="font-label-md text-label-md text-primary font-semibold truncate">
                          {sub.email}
                        </p>
                        <p className="font-body-sm text-xs text-secondary tabular-nums mt-0.5">
                          Source: {sub.source || 'footer'}
                          {sub.subscribedAtMs
                            ? ` · Subscribed ${new Date(sub.subscribedAtMs).toLocaleDateString()}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteNewsletterSubscriberInDb(sub.id);
                          onNotify(`Removed ${sub.email} from newsletter list.`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-error-container text-error font-label-sm text-label-sm font-semibold cursor-pointer shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: ADMIN PAYMENT SETTINGS */}
          {activeTab === 'payments' && isAdmin && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (payForm.bkashNumber.trim().length < 5 || payForm.nagadNumber.trim().length < 5) {
                  onNotify('Please enter valid bKash and Nagad phone numbers (at least 5 characters).');
                  return;
                }
                setSavingPayments(true);
                try {
                  await savePaymentSettingsInDb(user.uid, payForm);
                  onNotify('Payment wallet numbers & checkout settings saved live.');
                } finally {
                  setSavingPayments(false);
                }
              }}
              className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6 flex flex-col gap-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/25 pb-4">
                <div>
                  <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                    Payment Wallets &amp; Checkout Settings
                  </h2>
                  <p className="font-body-sm text-body-sm text-secondary mt-0.5">
                    Update your bKash and Nagad receiving numbers or toggle checkout methods. Changes apply immediately across all bookings.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingPayments}
                  className="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 w-fit"
                >
                  {savingPayments ? 'Saving...' : 'Save Payment Settings'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* bKash Config Card */}
                <div className="bg-surface-container-low rounded-xl p-5 border border-outline-variant/25 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-label-lg text-label-lg text-primary font-bold">
                        bKash Receiving Wallet
                      </h3>
                      <p className="font-body-sm text-xs text-secondary">
                        Displayed in checkout &amp; TrxID proof form
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={payForm.bkashEnabled}
                        onChange={(e) =>
                          setPayForm((prev) => ({ ...prev, bkashEnabled: e.target.checked }))
                        }
                        className="accent-primary w-4 h-4 rounded"
                      />
                      <span className="font-label-sm text-label-sm font-semibold text-primary">
                        Enabled
                      </span>
                    </label>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="font-label-sm text-label-sm text-secondary font-semibold">
                      bKash Number
                    </label>
                    <input
                      type="text"
                      value={payForm.bkashNumber}
                      onChange={(e) =>
                        setPayForm((prev) => ({ ...prev, bkashNumber: e.target.value }))
                      }
                      maxLength={32}
                      placeholder="e.g. 017XX-XXXXXX"
                      className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-3.5 py-2 font-mono text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="font-label-sm text-label-sm text-secondary font-semibold">
                      Account Type
                    </label>
                    <select
                      value={payForm.bkashAccountType}
                      onChange={(e) =>
                        setPayForm((prev) => ({
                          ...prev,
                          bkashAccountType: e.target.value as MfsAccountType,
                        }))
                      }
                      className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-3.5 py-2 font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                    >
                      <option value="Merchant">Merchant (Make Payment)</option>
                      <option value="Personal">Personal (Send Money)</option>
                      <option value="Agent">Agent (Cash Out)</option>
                    </select>
                  </div>
                </div>

                {/* Nagad Config Card */}
                <div className="bg-surface-container-low rounded-xl p-5 border border-outline-variant/25 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-label-lg text-label-lg text-primary font-bold">
                        Nagad Receiving Wallet
                      </h3>
                      <p className="font-body-sm text-xs text-secondary">
                        Displayed in checkout &amp; TrxID proof form
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={payForm.nagadEnabled}
                        onChange={(e) =>
                          setPayForm((prev) => ({ ...prev, nagadEnabled: e.target.checked }))
                        }
                        className="accent-primary w-4 h-4 rounded"
                      />
                      <span className="font-label-sm text-label-sm font-semibold text-primary">
                        Enabled
                      </span>
                    </label>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="font-label-sm text-label-sm text-secondary font-semibold">
                      Nagad Number
                    </label>
                    <input
                      type="text"
                      value={payForm.nagadNumber}
                      onChange={(e) =>
                        setPayForm((prev) => ({ ...prev, nagadNumber: e.target.value }))
                      }
                      maxLength={32}
                      placeholder="e.g. 018XX-XXXXXX"
                      className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-3.5 py-2 font-mono text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="font-label-sm text-label-sm text-secondary font-semibold">
                      Account Type
                    </label>
                    <select
                      value={payForm.nagadAccountType}
                      onChange={(e) =>
                        setPayForm((prev) => ({
                          ...prev,
                          nagadAccountType: e.target.value as MfsAccountType,
                        }))
                      }
                      className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-3.5 py-2 font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                    >
                      <option value="Merchant">Merchant (Payment)</option>
                      <option value="Personal">Personal (Send Money)</option>
                      <option value="Agent">Agent (Cash Out)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Additional Checkout Options */}
              <div className="bg-surface-container-low rounded-xl p-5 border border-outline-variant/25 flex flex-col gap-4">
                <h3 className="font-label-lg text-label-lg text-primary font-bold">
                  Additional Checkout Methods &amp; Guest Instructions
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between bg-surface-container-lowest rounded-lg px-4 py-3 border border-outline-variant/25 cursor-pointer">
                    <div>
                      <span className="font-label-md text-label-md text-primary font-semibold block">
                        Card / SSLCommerz Option
                      </span>
                      <span className="font-body-sm text-xs text-secondary">
                        Uses server SSLCOMMERZ_STORE_ID credentials when configured
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={payForm.cardGatewayEnabled}
                      onChange={(e) =>
                        setPayForm((prev) => ({
                          ...prev,
                          cardGatewayEnabled: e.target.checked,
                        }))
                      }
                      className="accent-primary w-4 h-4 rounded shrink-0"
                    />
                  </label>

                  <label className="flex items-center justify-between bg-surface-container-lowest rounded-lg px-4 py-3 border border-outline-variant/25 cursor-pointer">
                    <div>
                      <span className="font-label-md text-label-md text-primary font-semibold block">
                        Pay on Arrival
                      </span>
                      <span className="font-body-sm text-xs text-secondary">
                        Allow guests to hold reservation and pay host or guide directly
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={payForm.payOnArrivalEnabled}
                      onChange={(e) =>
                        setPayForm((prev) => ({
                          ...prev,
                          payOnArrivalEnabled: e.target.checked,
                        }))
                      }
                      className="accent-primary w-4 h-4 rounded shrink-0"
                    />
                  </label>

                  <label className="sm:col-span-2 flex items-center justify-between bg-amber-500/10 rounded-lg px-4 py-3 border border-amber-500/30 cursor-pointer">
                    <div>
                      <span className="font-label-md text-label-md text-primary font-semibold inline-flex items-center gap-2">
                        bKash &amp; Nagad Interactive Demo Sandbox Mode
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-800 text-[10px] font-bold uppercase tracking-wider">
                          Presentation Ready
                        </span>
                      </span>
                      <span className="font-body-sm text-xs text-secondary block mt-0.5">
                        Lets guests complete simulated 3-step Wallet → OTP → PIN checkout and auto-generate a Demo TrxID without manual transfer
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={payForm.demoSandboxEnabled !== false}
                      onChange={(e) =>
                        setPayForm((prev) => ({
                          ...prev,
                          demoSandboxEnabled: e.target.checked,
                        }))
                      }
                      className="accent-primary w-4 h-4 rounded shrink-0"
                    />
                  </label>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-label-sm text-label-sm text-secondary font-semibold">
                      Checkout Payment Instructions (Shown under bKash/Nagad)
                    </label>
                    <span className="font-label-sm text-xs text-secondary tabular-nums">
                      {payForm.paymentInstructions.length}/300
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={payForm.paymentInstructions}
                    onChange={(e) =>
                      setPayForm((prev) => ({
                        ...prev,
                        paymentInstructions: e.target.value,
                      }))
                    }
                    placeholder="e.g. Send total via Make Payment / Send Money and paste your TrxID."
                    className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-3.5 py-2 font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25 resize-none"
                  />
                </div>
              </div>
            </form>
          )}

          {/* TAB: PROFILE SETTINGS */}
          {activeTab === 'account' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-6 flex flex-col gap-4 max-w-xl"
            >
              <div>
                <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                  Profile Settings
                </h2>
                <p className="font-body-sm text-body-sm text-secondary">
                  Changes sync directly to your SylTour Firestore account record.
                </p>
              </div>
              <div>
                <label className="block font-label-sm text-label-sm text-secondary mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-surface-container-low rounded-lg px-3.5 py-2.5 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block font-label-sm text-label-sm text-secondary mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+880 17XX-XXXXXX"
                  className="w-full bg-surface-container-low rounded-lg px-3.5 py-2.5 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block font-label-sm text-label-sm text-secondary mb-1">
                  Verified Email
                </label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full bg-surface-container rounded-lg px-3.5 py-2.5 font-body-md text-body-md text-secondary opacity-80"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="w-fit px-6 py-2.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* CMS MODAL: DESTINATION */}
      {editingDest && (
        <CmsModal
          title={editingDest.isNew ? 'Add New Destination' : `Edit ${editingDest.item.name}`}
          onClose={() => setEditingDest(null)}
        >
          <DestinationForm
            initial={editingDest.item}
            onCancel={() => setEditingDest(null)}
            onSubmit={async (val) => {
              await saveDestinationInDb(val, editingDest.isNew);
              onNotify(`${editingDest.isNew ? 'Added' : 'Updated'} ${val.name}.`);
              setEditingDest(null);
            }}
          />
        </CmsModal>
      )}

      {/* CMS MODAL: HOTEL */}
      {editingHotel && (
        <CmsModal
          title={editingHotel.isNew ? 'Add Eco-Property' : `Edit ${editingHotel.item.name}`}
          onClose={() => setEditingHotel(null)}
        >
          <HotelForm
            initial={editingHotel.item}
            onCancel={() => setEditingHotel(null)}
            onSubmit={async (val) => {
              await saveHotelInDb(val, user.uid, editingHotel.isNew);
              onNotify(`${editingHotel.isNew ? 'Published' : 'Updated'} ${val.name}.`);
              setEditingHotel(null);
            }}
          />
        </CmsModal>
      )}

      {/* CMS MODAL: GUIDE */}
      {editingGuide && (
        <CmsModal
          title={editingGuide.isNew ? 'Add Tour Guide' : `Edit ${editingGuide.item.name}`}
          onClose={() => setEditingGuide(null)}
        >
          <GuideForm
            initial={editingGuide.item}
            onCancel={() => setEditingGuide(null)}
            onSubmit={async (val) => {
              await saveGuideInDb(val, user.uid, editingGuide.isNew);
              onNotify(`${editingGuide.isNew ? 'Added' : 'Updated'} ${val.name}.`);
              setEditingGuide(null);
            }}
          />
        </CmsModal>
      )}

      {/* CMS MODAL: DISH */}
      {editingDish && (
        <CmsModal
          title={editingDish.isNew ? 'Add Culinary Signature' : `Edit ${editingDish.item.name}`}
          onClose={() => setEditingDish(null)}
        >
          <DishForm
            initial={editingDish.item}
            onCancel={() => setEditingDish(null)}
            onSubmit={async (val) => {
              await saveDishInDb(val, editingDish.isNew);
              onNotify(`${editingDish.isNew ? 'Added' : 'Updated'} ${val.name}.`);
              setEditingDish(null);
            }}
          />
        </CmsModal>
      )}

      {/* CMS MODAL: PACKAGE */}
      {editingPkg && (
        <CmsModal
          title={editingPkg.isNew ? 'Add Tour Package' : `Edit ${editingPkg.item.title}`}
          onClose={() => setEditingPkg(null)}
        >
          <PackageForm
            initial={editingPkg.item}
            onCancel={() => setEditingPkg(null)}
            onSubmit={async (val) => {
              await savePackageInDb(val, user.uid, editingPkg.isNew);
              onNotify(`${editingPkg.isNew ? 'Published' : 'Updated'} ${val.title}.`);
              setEditingPkg(null);
            }}
          />
        </CmsModal>
      )}
    </div>
  );
};

// Helpers & Modal Forms
function createBlankDestination(): DestinationItem {
  return {
    id: `dest-${Date.now()}`,
    name: '',
    district: 'Sylhet',
    upazila: 'Gowainghat Upazila',
    categoryLabel: 'Natural Sanctuary',
    biome: 'River Confluences',
    seasonTag: 'all',
    bestSeason: 'Oct – Mar',
    duration: '3–5 Hours',
    entryFeeBdt: 0,
    rating: 4.8,
    reviewCount: 1,
    description: '',
    highlights: ['Eco-guided walking trail', 'Zero single-use plastic zone'],
    image: BRAND_ASSETS.heroTeaMist,
    alt: 'Sylhet natural sanctuary vista',
    verified: true,
    ecoCertified: true,
    hiddenGem: false,
    mapX: 55,
    mapY: 45,
    isHouseboatSlip: false,
  };
}

function createBlankHotel(ownerId: string): HotelItem {
  return {
    id: `hotel-${Date.now()}`,
    ownerId,
    name: '',
    district: 'Moulvibazar',
    badgeLocation: 'Sreemangal Valley',
    classification: 'Certified Eco-Stay',
    stars: 4,
    typology: 'Luxury Eco-Resort',
    location: 'Sreemangal, Moulvibazar',
    score: 9.2,
    scoreLabel: 'Superb',
    reviewCount: 1,
    selectedRoom: 'Deluxe Canopy Suite',
    roomSpecs: '1 King Bed · Breakfast Included',
    roomDescription: 'Sustainably built sanctuary surrounded by Sylhet tea hills and forest canopy.',
    amenities: [
      { icon: 'eco', label: 'Zero Plastic' },
      { icon: 'restaurant', label: 'Sylheti Breakfast' },
      { icon: 'wifi', label: 'High-Speed Wi-Fi' },
    ],
    inclusionTags: ['Forest / Tea Plantation View', 'Complimentary Farm-to-Table Breakfast'],
    priceRateLabel: 'Nightly Eco-Rate',
    priceBdt: 8500,
    priceUnit: '/ night',
    taxNote: 'Includes 15% VAT & Eco-Levy',
    photoCount: 8,
    freeCancellation: true,
    image: BRAND_ASSETS.plannerDay1Banner,
    alt: 'Sylhet eco resort sanctuary',
    roomOptions: [
      { name: 'Deluxe Canopy Suite', specs: '1 King Bed · Terrace', priceBdt: 8500 },
      { name: 'Heritage Garden Villa', specs: '2 Beds · Private Lawn', priceBdt: 13500 },
    ],
  };
}

function createBlankGuide(ownerId: string, name: string, avatar: string): TourGuideItem {
  return {
    id: `guide-${Date.now()}`,
    ownerId,
    name,
    role: 'Certified Eco-Naturalist',
    district: 'Sylhet',
    bio: 'Licensed Sylhet field naturalist specializing in swamp forests, tea trails, and community heritage.',
    languages: 'Bengali, English, Sylheti',
    specialization: 'Swamp & Rainforest Expeditions',
    rating: 4.9,
    toursCompleted: 1,
    rateBdt: 2500,
    image: avatar || BRAND_ASSETS.defaultAvatar,
    alt: name || 'Certified tour guide',
  };
}

function createBlankDish(): CulinaryDishItem {
  return {
    id: `dish-${Date.now()}`,
    category: 'Heritage Dish',
    name: '',
    description: '',
    restaurant: '',
    district: 'Sylhet',
    priceBdt: 550,
    spiceLevel: 'Medium Aromatic',
    image: BRAND_ASSETS.heroTeaMist,
    alt: 'Sylheti signature dish',
  };
}

function createBlankPackage(ownerId: string): TourPackageItem {
  return {
    id: `pkg-${Date.now()}`,
    ownerId,
    title: '',
    duration: '3 Days / 2 Nights',
    districts: 'Sylhet & Sunamganj',
    highlights: ['Silent Ratargul rowboat safari', 'Certified local naturalist'],
    includes: 'Eco-stay, private hybrid transport, breakfast & forest permits',
    priceBdt: 14500,
    rating: 4.9,
    image: BRAND_ASSETS.plannerDay3Banner,
    alt: 'Sylhet eco tour package',
  };
}

const CmsModal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({
  title,
  onClose,
  children,
}) => (
  <div
    className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
    onClick={onClose}
  >
    <div
      className="bg-surface-container-lowest rounded-xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="bg-primary text-on-primary px-6 py-4 flex items-center justify-between">
        <h3 className="font-headline-sm text-headline-sm font-semibold">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-surface/10 hover:bg-surface/20 flex items-center justify-center cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
      <div className="p-6 overflow-y-auto">{children}</div>
    </div>
  </div>
);

const ImageUploadField: React.FC<{
  label?: string;
  value: string;
  onChange: (val: string) => void;
}> = ({ label = 'Photo (Upload from Device or Paste URL)', value, onChange }) => {
  const [compressing, setCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const isDataUri = value.startsWith('data:image/');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setCompressing(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to process the selected image file.'
      );
    } finally {
      setCompressing(false);
    }
  };

  return (
    <div className="rounded-xl bg-surface-container-low p-3 border border-outline-variant/25 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="font-label-sm text-label-sm text-secondary font-semibold">
          {label}
        </label>
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-xs font-semibold cursor-pointer hover:opacity-95 transition-opacity shrink-0">
          <span className="material-symbols-outlined text-[15px]">
            {compressing ? 'hourglass_top' : 'upload'}
          </span>
          <span>{compressing ? 'Compressing...' : 'Upload Photo'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={compressing}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      <div className="flex items-center gap-3">
        {value ? (
          <SafeImage
            src={value}
            alt="Preview"
            className="w-14 h-14 rounded-lg object-cover shrink-0 border border-outline-variant/30"
          />
        ) : (
          <div className="w-14 h-14 rounded-lg bg-surface-container flex items-center justify-center text-secondary shrink-0">
            <span className="material-symbols-outlined text-[20px]">image</span>
          </div>
        )}

        <div className="flex-1 min-w-0">
          {isDataUri ? (
            <div className="flex items-center justify-between gap-2 bg-surface-container-lowest rounded-lg px-3 py-2 border border-outline-variant/25">
              <span className="text-xs font-semibold text-primary truncate">
                Device photo attached ({Math.round(value.length / 1024)} KB compressed)
              </span>
              <button
                type="button"
                onClick={() => onChange('')}
                className="text-xs font-semibold text-error hover:underline cursor-pointer shrink-0"
              >
                Clear
              </button>
            </div>
          ) : (
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="https://... or upload a JPEG/PNG/WebP above"
              className="w-full bg-surface-container-lowest rounded-lg px-3 py-2 text-xs text-on-surface border border-outline-variant/25 focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
          )}
        </div>
      </div>

      {errorMsg && <p className="text-xs text-error font-medium">{errorMsg}</p>}
    </div>
  );
};

const DestinationForm: React.FC<{
  initial: DestinationItem;
  onCancel: () => void;
  onSubmit: (val: DestinationItem) => Promise<void>;
}> = ({ initial, onCancel, onSubmit }) => {
  const [form, setForm] = useState(initial);
  const [highlightsText, setHighlightsText] = useState(initial.highlights.join('\n'));
  const [saving, setSaving] = useState(false);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await onSubmit({
            ...form,
            highlights: highlightsText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean),
          });
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">Name</label>
          <input
            required
            minLength={2}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">District</label>
          <select
            value={form.district}
            onChange={(e) =>
              setForm({ ...form, district: e.target.value as DestinationItem['district'] })
            }
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          >
            {DISTRICTS_LIST.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">Upazila</label>
          <input
            required
            value={form.upazila}
            onChange={(e) => setForm({ ...form, upazila: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">Biome</label>
          <select
            value={form.biome}
            onChange={(e) => setForm({ ...form, biome: e.target.value as DestinationItem['biome'] })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          >
            {BIOME_LIST.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Best Season
          </label>
          <input
            required
            value={form.bestSeason}
            onChange={(e) => setForm({ ...form, bestSeason: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">Duration</label>
          <input
            required
            value={form.duration}
            onChange={(e) => setForm({ ...form, duration: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Entry Fee (BDT)
          </label>
          <input
            type="number"
            min={0}
            value={form.entryFeeBdt}
            onChange={(e) => setForm({ ...form, entryFeeBdt: Number(e.target.value) })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm tabular-nums"
          />
        </div>
      </div>

      <div>
        <label className="block font-label-sm text-label-sm text-secondary mb-1">
          Description
        </label>
        <textarea
          required
          minLength={10}
          rows={3}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block font-label-sm text-label-sm text-secondary mb-1">
          Highlights (one per line)
        </label>
        <textarea
          rows={2}
          value={highlightsText}
          onChange={(e) => setHighlightsText(e.target.value)}
          className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <ImageUploadField
        label="Destination Cover Photo"
        value={form.image}
        onChange={(image) => setForm({ ...form, image })}
      />

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg bg-surface-container text-primary text-sm font-semibold cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Destination'}
        </button>
      </div>
    </form>
  );
};

const HotelForm: React.FC<{
  initial: HotelItem;
  onCancel: () => void;
  onSubmit: (val: HotelItem) => Promise<void>;
}> = ({ initial, onCancel, onSubmit }) => {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await onSubmit({
            ...form,
            roomOptions: [
              {
                name: form.selectedRoom,
                specs: form.roomSpecs,
                priceBdt: form.priceBdt,
              },
              ...(form.roomOptions.slice(1) || []),
            ],
          });
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Property Name
          </label>
          <input
            required
            minLength={2}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">District</label>
          <select
            value={form.district}
            onChange={(e) => setForm({ ...form, district: e.target.value as HotelItem['district'] })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          >
            {DISTRICTS_LIST.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">Typology</label>
          <select
            value={form.typology}
            onChange={(e) => setForm({ ...form, typology: e.target.value as HotelItem['typology'] })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          >
            {[
              'Luxury Eco-Resort',
              'Heritage Tea Bungalow',
              'Boutique Lake Villa',
              'Haor Premium Houseboat',
              'Rainforest Forest Lodge',
            ].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Nightly Rate (BDT)
          </label>
          <input
            required
            type="number"
            min={500}
            value={form.priceBdt}
            onChange={(e) => setForm({ ...form, priceBdt: Number(e.target.value) })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">Location</label>
          <input
            required
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Signature Room Name
          </label>
          <input
            required
            value={form.selectedRoom}
            onChange={(e) => setForm({ ...form, selectedRoom: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block font-label-sm text-label-sm text-secondary mb-1">
          Suite Description
        </label>
        <textarea
          required
          minLength={5}
          rows={3}
          value={form.roomDescription}
          onChange={(e) => setForm({ ...form, roomDescription: e.target.value })}
          className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <ImageUploadField
        label="Property Cover Photo"
        value={form.image}
        onChange={(image) => setForm({ ...form, image })}
      />

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg bg-surface-container text-primary text-sm font-semibold cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Property'}
        </button>
      </div>
    </form>
  );
};

const GuideForm: React.FC<{
  initial: TourGuideItem;
  onCancel: () => void;
  onSubmit: (val: TourGuideItem) => Promise<void>;
}> = ({ initial, onCancel, onSubmit }) => {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await onSubmit(form);
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Guide Name
          </label>
          <input
            required
            minLength={2}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">District</label>
          <select
            value={form.district}
            onChange={(e) =>
              setForm({ ...form, district: e.target.value as TourGuideItem['district'] })
            }
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          >
            {DISTRICTS_LIST.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Specialization
          </label>
          <input
            required
            value={form.specialization}
            onChange={(e) => setForm({ ...form, specialization: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Day Rate (BDT)
          </label>
          <input
            required
            type="number"
            min={300}
            value={form.rateBdt}
            onChange={(e) => setForm({ ...form, rateBdt: Number(e.target.value) })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm tabular-nums"
          />
        </div>
      </div>

      <div>
        <label className="block font-label-sm text-label-sm text-secondary mb-1">Languages</label>
        <input
          required
          value={form.languages}
          onChange={(e) => setForm({ ...form, languages: e.target.value })}
          className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block font-label-sm text-label-sm text-secondary mb-1">Bio</label>
        <textarea
          required
          minLength={10}
          rows={3}
          value={form.bio}
          onChange={(e) => setForm({ ...form, bio: e.target.value })}
          className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <ImageUploadField
        label="Guide Portrait Photo"
        value={form.image}
        onChange={(image) => setForm({ ...form, image })}
      />

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg bg-surface-container text-primary text-sm font-semibold cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Guide'}
        </button>
      </div>
    </form>
  );
};

const DishForm: React.FC<{
  initial: CulinaryDishItem;
  onCancel: () => void;
  onSubmit: (val: CulinaryDishItem) => Promise<void>;
}> = ({ initial, onCancel, onSubmit }) => {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await onSubmit(form);
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Dish Name
          </label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Featured Kitchen / Restaurant
          </label>
          <input
            required
            value={form.restaurant}
            onChange={(e) => setForm({ ...form, restaurant: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">District</label>
          <select
            value={form.district}
            onChange={(e) =>
              setForm({ ...form, district: e.target.value as CulinaryDishItem['district'] })
            }
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          >
            {DISTRICTS_LIST.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Avg Tasting (BDT)
          </label>
          <input
            type="number"
            min={10}
            value={form.priceBdt}
            onChange={(e) => setForm({ ...form, priceBdt: Number(e.target.value) })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm tabular-nums"
          />
        </div>
      </div>

      <div>
        <label className="block font-label-sm text-label-sm text-secondary mb-1">
          Description
        </label>
        <textarea
          required
          minLength={10}
          rows={3}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <ImageUploadField
        label="Dish Photo"
        value={form.image}
        onChange={(image) => setForm({ ...form, image })}
      />

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg bg-surface-container text-primary text-sm font-semibold cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Dish'}
        </button>
      </div>
    </form>
  );
};

const PackageForm: React.FC<{
  initial: TourPackageItem;
  onCancel: () => void;
  onSubmit: (val: TourPackageItem) => Promise<void>;
}> = ({ initial, onCancel, onSubmit }) => {
  const [form, setForm] = useState(initial);
  const [highlightsText, setHighlightsText] = useState(initial.highlights.join('\n'));
  const [saving, setSaving] = useState(false);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await onSubmit({
            ...form,
            highlights: highlightsText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean),
          });
        } finally {
          setSaving(false);
        }
      }}
    >
      <div>
        <label className="block font-label-sm text-label-sm text-secondary mb-1">
          Package Title
        </label>
        <input
          required
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">Duration</label>
          <input
            required
            value={form.duration}
            onChange={(e) => setForm({ ...form, duration: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Districts
          </label>
          <input
            required
            value={form.districts}
            onChange={(e) => setForm({ ...form, districts: e.target.value })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block font-label-sm text-label-sm text-secondary mb-1">
            Per Person (BDT)
          </label>
          <input
            type="number"
            min={500}
            value={form.priceBdt}
            onChange={(e) => setForm({ ...form, priceBdt: Number(e.target.value) })}
            className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm tabular-nums"
          />
        </div>
      </div>

      <div>
        <label className="block font-label-sm text-label-sm text-secondary mb-1">Includes</label>
        <input
          required
          value={form.includes}
          onChange={(e) => setForm({ ...form, includes: e.target.value })}
          className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block font-label-sm text-label-sm text-secondary mb-1">
          Highlights (one per line)
        </label>
        <textarea
          rows={3}
          value={highlightsText}
          onChange={(e) => setHighlightsText(e.target.value)}
          className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <ImageUploadField
        label="Package Banner Photo"
        value={form.image}
        onChange={(image) => setForm({ ...form, image })}
      />

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg bg-surface-container text-primary text-sm font-semibold cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Package'}
        </button>
      </div>
    </form>
  );
};
