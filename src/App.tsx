/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useMemo, useState } from 'react';
import {
  BookingRecord,
  BookingTarget,
  CulinaryDishItem,
  CurrencyCode,
  DestinationItem,
  DistrictSlug,
  GeneratedItinerary,
  HotelItem,
  NewsletterSubscriberRecord,
  PageRoute,
  PaymentSettings,
  ReviewRecord,
  TourGuideItem,
  TourPackageItem,
  UserProfile,
} from './types/syltour';
import {
  CULINARY_DISHES,
  DEFAULT_ITINERARY,
  DESTINATIONS,
  HOTELS,
  TOUR_GUIDES,
  TOUR_PACKAGES,
} from './data/syltourData';
import {
  auth,
  fetchOrCreateUserProfile,
  logoutUser,
} from './lib/firebase';
import {
  DEFAULT_PAYMENT_SETTINGS,
  fetchPaymentSettingsOnce,
  fetchPublicCatalogOnce,
  saveTripToDb,
  subscribeAllUsersForAdmin,
  subscribeBookings,
  subscribeNewsletterSubscribersForAdmin,
  subscribePaymentSettings,
  subscribePublicCatalog,
  subscribeUserSavedTrips,
  subscribeUserWishlist,
  toggleWishlistInDb,
} from './lib/syltourDb';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { BookingModal } from './components/BookingModal';
import { BookingReceiptModal } from './components/BookingReceiptModal';
import { ProfileDrawer } from './components/AuthModal';
import {
  DestinationDetailModal,
  HotelDetailModal,
  PolicyModal,
} from './components/DetailModal';
import { ReviewDraftTarget, WriteReviewModal } from './components/WriteReviewModal';
import { buildRouteUrl, parseLocationState } from './utils/routing';
import { HomePage } from './pages/HomePage';
import { DestinationsPage } from './pages/DestinationsPage';
import { HotelsPage } from './pages/HotelsPage';
import { AiTripPlannerPage } from './pages/AiTripPlannerPage';
import {
  CuisinePage,
  GuidesPage,
  PackagesPage,
} from './pages/ExploreDirectoryPages';
import {
  EmailVerificationPage,
  ForgotPasswordPage,
  LoginPage,
  SignUpPage,
} from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';

const STORAGE_KEYS = {
  currency: 'syltour_currency',
  wishlist: 'syltour_wishlist',
  savedItineraries: 'syltour_saved_itineraries',
  activeItinerary: 'syltour_active_itinerary',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readSessionItinerary(fallback: GeneratedItinerary): GeneratedItinerary {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEYS.activeItinerary);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as GeneratedItinerary;
    if (parsed && Array.isArray(parsed.days) && parsed.days.length > 0) {
      return parsed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const initialLocation = useMemo(() => parseLocationState(), []);
  const [currentPage, setCurrentPage] = useState<PageRoute>(initialLocation.page);
  const [dashboardTab, setDashboardTab] = useState<string | undefined>(
    initialLocation.dashboardTab
  );
  const [currency, setCurrency] = useState<CurrencyCode>(() =>
    readStorage<CurrencyCode>(STORAGE_KEYS.currency, 'BDT')
  );

  // Guest fallback state for wishlist/trips; overridden by live Firestore when signed in
  const [guestWishlistIds, setGuestWishlistIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.wishlist, [])
  );
  const [guestSavedItineraries, setGuestSavedItineraries] = useState<GeneratedItinerary[]>(() =>
    readStorage<GeneratedItinerary[]>(STORAGE_KEYS.savedItineraries, [])
  );

  // Live Firestore User-Scoped State
  const [dbWishlistIds, setDbWishlistIds] = useState<string[]>([]);
  const [dbSavedItineraries, setDbSavedItineraries] = useState<GeneratedItinerary[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [newsletterSubscribers, setNewsletterSubscribers] = useState<NewsletterSubscriberRecord[]>([]);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Live Firestore Public Catalog State (seed fallback when collection empty)
  const [destinations, setDestinations] = useState<DestinationItem[]>(DESTINATIONS);
  const [hotels, setHotels] = useState<HotelItem[]>(HOTELS);
  const [tourGuides, setTourGuides] = useState<TourGuideItem[]>(TOUR_GUIDES);
  const [dishes, setDishes] = useState<CulinaryDishItem[]>(CULINARY_DISHES);
  const [packages, setPackages] = useState<TourPackageItem[]>(TOUR_PACKAGES);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [seededCount, setSeededCount] = useState({
    destinations: 0,
    hotels: 0,
    tourGuides: 0,
    dishes: 0,
    packages: 0,
  });

  // Real Firebase Authenticated User State (never faked)
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string>('');
  const [pendingBookingAfterAuth, setPendingBookingAfterAuth] =
    useState<BookingTarget | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewDraftTarget, setReviewDraftTarget] = useState<ReviewDraftTarget | null>(null);

  // Route-contextual parameters
  const [destDistrict, setDestDistrict] = useState<DistrictSlug>(initialLocation.district);
  const [destSearch, setDestSearch] = useState<string>(initialLocation.search);
  const [destNavKey, setDestNavKey] = useState<number>(0);

  const [activeItinerary, setActiveItinerary] = useState<GeneratedItinerary>(() =>
    readSessionItinerary(DEFAULT_ITINERARY)
  );
  const [aiPresetDays, setAiPresetDays] = useState<number | undefined>(undefined);
  const [aiPresetFocus, setAiPresetFocus] = useState<string | undefined>(undefined);
  const [aiPresetDestination, setAiPresetDestination] = useState<string | undefined>(
    undefined
  );
  const [aiAutoTriggerKey, setAiAutoTriggerKey] = useState<number>(0);

  // Modals & Drawers
  const [bookingTarget, setBookingTarget] = useState<BookingTarget | null>(null);
  const [receiptBooking, setReceiptBooking] = useState<BookingRecord | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [detailDestination, setDetailDestination] =
    useState<DestinationItem | null>(null);
  const [detailHotel, setDetailHotel] = useState<HotelItem | null>(null);
  const [policyTopic, setPolicyTopic] = useState<
    'privacy' | 'terms' | 'charter' | 'host' | 'registry' | null
  >(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 0. Google Maps Quota listener
  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // 1. Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }
      if (!firebaseUser.emailVerified) {
        setPendingVerifyEmail(firebaseUser.email || '');
        setUser(null);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await fetchOrCreateUserProfile(firebaseUser);
        setUser(profile);
      } catch {
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. Public Catalog Initial Fetch (safe for visitors) + Real-time Sync once Auth is ready
  useEffect(() => {
    let active = true;
    fetchPublicCatalogOnce()
      .then((snap) => {
        if (!active) return;
        setDestinations(snap.destinations);
        setHotels(snap.hotels);
        setTourGuides(snap.tourGuides);
        setDishes(snap.dishes);
        setPackages(snap.packages);
        setReviews(snap.reviews);
        setSeededCount(snap.seededCount);
      })
      .catch(() => {
        // Fallback defaults already initialized in state
      });

    fetchPaymentSettingsOnce()
      .then((settings) => {
        if (active) setPaymentSettings(settings);
      })
      .catch(() => {
        // Default payment settings already initialized
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const unsubCatalog = subscribePublicCatalog({
      onDestinations: (items, liveCount) => {
        setDestinations(items);
        setSeededCount((prev) => ({ ...prev, destinations: liveCount }));
      },
      onHotels: (items, liveCount) => {
        setHotels(items);
        setSeededCount((prev) => ({ ...prev, hotels: liveCount }));
      },
      onGuides: (items, liveCount) => {
        setTourGuides(items);
        setSeededCount((prev) => ({ ...prev, tourGuides: liveCount }));
      },
      onDishes: (items, liveCount) => {
        setDishes(items);
        setSeededCount((prev) => ({ ...prev, dishes: liveCount }));
      },
      onPackages: (items, liveCount) => {
        setPackages(items);
        setSeededCount((prev) => ({ ...prev, packages: liveCount }));
      },
      onReviews: (items) => {
        setReviews(items);
      },
    });
    const unsubPayment = subscribePaymentSettings(setPaymentSettings);
    return () => {
      unsubCatalog();
      unsubPayment();
    };
  }, [authReady]);

  // 3. Authenticated User-Scoped Real-time Listeners
  useEffect(() => {
    if (!authReady || !user) {
      setDbWishlistIds([]);
      setDbSavedItineraries([]);
      setBookings([]);
      setAllUsers([]);
      setNewsletterSubscribers([]);
      return;
    }

    const unsubWish = subscribeUserWishlist(user.uid, setDbWishlistIds);
    const unsubTrips = subscribeUserSavedTrips(user.uid, setDbSavedItineraries);
    const unsubBookings = subscribeBookings(user.uid, user.role, setBookings);
    let unsubUsers = () => {};
    let unsubNewsletter = () => {};
    if (user.role === 'admin') {
      unsubUsers = subscribeAllUsersForAdmin(setAllUsers);
      unsubNewsletter = subscribeNewsletterSubscribersForAdmin(setNewsletterSubscribers);
    }

    return () => {
      unsubWish();
      unsubTrips();
      unsubBookings();
      unsubUsers();
      unsubNewsletter();
    };
  }, [authReady, user?.uid, user?.role]);

  // LocalStorage persistence for currency & guest browsing
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.currency, JSON.stringify(currency));
    } catch {
      // Ignore storage quota errors
    }
  }, [currency]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(guestWishlistIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [guestWishlistIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.savedItineraries,
        JSON.stringify(guestSavedItineraries)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [guestSavedItineraries]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        STORAGE_KEYS.activeItinerary,
        JSON.stringify(activeItinerary)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [activeItinerary]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocationState();
      setCurrentPage(parsed.page);
      setDestDistrict(parsed.district);
      setDestSearch(parsed.search);
      setDashboardTab(parsed.dashboardTab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const wishlistIds = user ? dbWishlistIds : guestWishlistIds;
  const savedItineraries = user ? dbSavedItineraries : guestSavedItineraries;

  const commitRoute = (
    page: PageRoute,
    opts?: {
      district?: DistrictSlug;
      search?: string;
      tab?: string;
      replace?: boolean;
    }
  ) => {
    const nextUrl = buildRouteUrl({
      page,
      district: opts?.district,
      search: opts?.search,
      dashboardTab: opts?.tab,
    });
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      if (opts?.replace) {
        window.history.replaceState(null, '', nextUrl);
      } else {
        window.history.pushState(null, '', nextUrl);
      }
    }
    setCurrentPage(page);
  };

  const navigateTo = (page: PageRoute) => {
    commitRoute(page, {
      district: page === 'destinations' ? destDistrict : undefined,
      search: page === 'destinations' ? destSearch : undefined,
      tab: page === 'dashboard' ? dashboardTab : undefined,
    });
  };

  const handlePlainNavigate = (page: PageRoute) => {
    if (page === 'destinations') {
      setDestDistrict('all');
      setDestSearch('');
      setDestNavKey((k) => k + 1);
      commitRoute('destinations', { district: 'all', search: '' });
      return;
    }
    if (page === 'ai-trip-planner') {
      setAiAutoTriggerKey(0);
    }
    commitRoute(page, {
      tab: page === 'dashboard' ? dashboardTab : undefined,
    });
  };

  const handleOpenAuthPage = (mode: 'signin' | 'signup') => {
    commitRoute(mode === 'signin' ? 'auth-login' : 'auth-signup');
  };

  const handleAuthenticated = (profile: UserProfile) => {
    setUser(profile);
    setToastMessage(`Welcome to SylTour, ${profile.name}.`);
    if (pendingBookingAfterAuth) {
      setBookingTarget(pendingBookingAfterAuth);
      setPendingBookingAfterAuth(null);
      commitRoute('home', { replace: true });
      return;
    }
    commitRoute(profile.role === 'admin' ? 'dashboard' : 'home', { replace: true });
  };

  const handleSignOut = async () => {
    try {
      await logoutUser();
      setUser(null);
      setProfileOpen(false);
      if (currentPage === 'dashboard') {
        setDashboardTab(undefined);
        commitRoute('home', { replace: true });
      }
      setToastMessage('Signed out of Explorer Passport.');
    } catch {
      setToastMessage('Unable to sign out right now.');
    }
  };

  const handleExploreDistrict = (district: DistrictSlug) => {
    setDestDistrict(district);
    setDestSearch('');
    setDestNavKey((k) => k + 1);
    commitRoute('destinations', { district, search: '' });
  };

  const handleSearchDestinations = (query: string) => {
    setDestDistrict('all');
    setDestSearch(query);
    setDestNavKey((k) => k + 1);
    commitRoute('destinations', { district: 'all', search: query });
  };

  const handleToggleWishlist = async (id: string) => {
    const isCurrentlySaved = wishlistIds.includes(id);
    if (user) {
      const itemType: 'destination' | 'hotel' = hotels.some((h) => h.id === id)
        ? 'hotel'
        : 'destination';
      try {
        await toggleWishlistInDb(user.uid, id, itemType, isCurrentlySaved);
        setToastMessage(
          isCurrentlySaved
            ? 'Removed from your saved sanctuaries.'
            : 'Synced to your Explorer Passport.'
        );
      } catch {
        setToastMessage('Could not update wishlist right now.');
      }
      return;
    }

    setGuestWishlistIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      setToastMessage(
        exists ? 'Removed from saved sanctuaries.' : 'Saved locally. Sign in to sync across devices.'
      );
      return next;
    });
  };

  const handleLaunchAiWithPreset = (days: number, focus: string) => {
    setAiPresetDays(days);
    setAiPresetFocus(focus);
    setAiPresetDestination(undefined);
    setAiAutoTriggerKey((k) => k + 1);
    commitRoute('ai-trip-planner');
  };

  const handlePlanTripForDestination = (destName: string) => {
    setAiPresetDestination(destName);
    setAiPresetFocus(undefined);
    setAiAutoTriggerKey((k) => k + 1);
    commitRoute('ai-trip-planner');
  };

  const handleSaveItinerary = async (plan: GeneratedItinerary) => {
    if (user) {
      try {
        await saveTripToDb(user.uid, plan);
        setToastMessage(`Saved "${plan.title}" to your Explorer Passport.`);
      } catch {
        setToastMessage('Unable to save itinerary to cloud right now.');
      }
      return;
    }

    setGuestSavedItineraries((prev) => {
      const filtered = prev.filter((p) => p.id !== plan.id);
      return [plan, ...filtered];
    });
    setToastMessage(`Saved "${plan.title}" locally. Sign in to sync.`);
  };

  const handleConfirmBooking = (booking: BookingRecord) => {
    setToastMessage(`Reservation ${booking.refCode} submitted for ${booking.targetTitle}.`);
  };

  const wishlistDestinations = useMemo(() => {
    const savedDest = destinations.filter((d) => wishlistIds.includes(d.id));
    const savedHotelsAsDest: DestinationItem[] = hotels
      .filter((h) => wishlistIds.includes(h.id))
      .map((h) => ({
        id: h.id,
        name: h.name,
        district: h.district,
        upazila: h.location,
        categoryLabel: h.typology,
        biome: 'Tea Gardens',
        seasonTag: 'all',
        bestSeason: 'All Year',
        duration: 'Overnight Stay',
        entryFeeBdt: h.priceBdt,
        rating: Number((h.score / 2).toFixed(1)),
        reviewCount: h.reviewCount,
        description: h.roomDescription,
        highlights: h.amenities.map((a) => a.label),
        image: h.image,
        alt: h.alt,
        verified: true,
        ecoCertified: true,
        mapX: 50,
        mapY: 50,
      }));
    return [...savedDest, ...savedHotelsAsDest];
  }, [destinations, hotels, wishlistIds]);

  const isAuthRoute =
    currentPage === 'auth-login' ||
    currentPage === 'auth-signup' ||
    currentPage === 'auth-forgot' ||
    currentPage === 'auth-verify';

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface selection:bg-primary selection:text-on-primary overflow-x-clip print:bg-white">
      <div className={`min-h-screen flex flex-col flex-1 ${receiptBooking ? 'print:hidden' : ''}`}>
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 w-full bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-center text-xs sm:text-sm font-medium flex items-center justify-center gap-2"
        >
          <span>
            Google Maps daily preview quota exceeded. Interactive maps are temporarily paused.
          </span>
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noreferrer"
            className="underline font-bold text-amber-900"
          >
            Learn more
          </a>
        </div>
      )}

      {!isAuthRoute && (
        <Header
          currentPage={currentPage}
          onNavigate={handlePlainNavigate}
          currency={currency}
          onCurrencyChange={setCurrency}
          user={user}
          wishlistCount={wishlistIds.length}
          savedTripsCount={savedItineraries.length}
          onOpenAuth={handleOpenAuthPage}
          onOpenProfileDrawer={() => setProfileOpen(true)}
        />
      )}

      <main className={isAuthRoute ? 'flex-1' : 'flex-1 pt-20'}>
        {currentPage === 'home' && (
          <HomePage
            currency={currency}
            destinations={destinations}
            hotels={hotels}
            tourGuides={tourGuides}
            dishes={dishes}
            reviews={reviews}
            onNavigate={handlePlainNavigate}
            onExploreDistrict={handleExploreDistrict}
            onSearchDestinations={handleSearchDestinations}
            onOpenDestination={(dest) => setDetailDestination(dest)}
            onOpenBooking={(target) => setBookingTarget(target)}
            onLaunchAiWithPreset={handleLaunchAiWithPreset}
            onPlanTripForDestination={handlePlanTripForDestination}
            onOpenCharter={() => setPolicyTopic('charter')}
            onOpenWriteReview={(target) => {
              setReviewDraftTarget(target ?? null);
              setReviewModalOpen(true);
            }}
          />
        )}

        {currentPage === 'destinations' && (
          <DestinationsPage
            key={`dest-${destDistrict}-${destSearch}-${destNavKey}`}
            currency={currency}
            destinations={destinations}
            initialDistrict={destDistrict}
            initialSearch={destSearch}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onNavigate={handlePlainNavigate}
            onOpenDestination={(dest) => setDetailDestination(dest)}
            onPlanTripForDestination={handlePlanTripForDestination}
          />
        )}

        {currentPage === 'hotels' && (
          <HotelsPage
            currency={currency}
            hotels={hotels}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onOpenHotelDetails={(hotel) => setDetailHotel(hotel)}
            onOpenBooking={(target) => setBookingTarget(target)}
          />
        )}

        {currentPage === 'tour-guides' && (
          <GuidesPage
            currency={currency}
            tourGuides={tourGuides}
            onOpenBooking={(target) => setBookingTarget(target)}
            onNavigate={navigateTo}
          />
        )}

        {currentPage === 'restaurants-and-food' && (
          <CuisinePage
            currency={currency}
            dishes={dishes}
            onOpenBooking={(target) => setBookingTarget(target)}
            onNavigate={navigateTo}
          />
        )}

        {currentPage === 'tour-packages' && (
          <PackagesPage
            currency={currency}
            packages={packages}
            onOpenBooking={(target) => setBookingTarget(target)}
            onNavigate={navigateTo}
          />
        )}

        {currentPage === 'ai-trip-planner' && (
          <AiTripPlannerPage
            currency={currency}
            destinations={destinations}
            hotels={hotels}
            activeItinerary={activeItinerary}
            onUpdateItinerary={setActiveItinerary}
            onSaveItinerary={handleSaveItinerary}
            onOpenBooking={(target) => setBookingTarget(target)}
            presetDays={aiPresetDays}
            presetFocus={aiPresetFocus}
            presetDestination={aiPresetDestination}
            autoTriggerKey={aiAutoTriggerKey}
          />
        )}

        {currentPage === 'dashboard' && !authReady && (
          <div className="w-full max-w-[1000px] mx-auto px-margin-mobile lg:px-margin py-space-2xl">
            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 p-10 text-center shadow-sm flex flex-col items-center gap-3">
              <span className="material-symbols-outlined text-[32px] text-primary animate-spin">
                progress_activity
              </span>
              <p className="font-body-md text-body-md text-secondary">
                Restoring your SylTour Workspace...
              </p>
            </div>
          </div>
        )}

        {currentPage === 'dashboard' && authReady && (
          <DashboardPage
            user={user}
            currency={currency}
            destinations={destinations}
            hotels={hotels}
            tourGuides={tourGuides}
            dishes={dishes}
            packages={packages}
            reviews={reviews}
            bookings={bookings}
            allUsers={allUsers}
            newsletterSubscribers={newsletterSubscribers}
            wishlistIds={wishlistIds}
            savedItineraries={savedItineraries}
            paymentSettings={paymentSettings}
            seededCount={seededCount}
            initialTab={dashboardTab}
            onTabChange={(tab) => {
              setDashboardTab(tab);
              commitRoute('dashboard', { tab, replace: true });
            }}
            onNavigate={handlePlainNavigate}
            onLoadItinerary={(plan) => {
              setActiveItinerary(plan);
              commitRoute('ai-trip-planner');
            }}
            onToggleWishlist={handleToggleWishlist}
            onProfileUpdated={(name, phone) =>
              setUser((prev) => (prev ? { ...prev, name, phone } : prev))
            }
            onOpenWriteReview={(target) => {
              setReviewDraftTarget(target ?? null);
              setReviewModalOpen(true);
            }}
            onOpenReceipt={(bk) => setReceiptBooking(bk)}
            onNotify={(msg) => setToastMessage(msg)}
          />
        )}

        {currentPage === 'auth-login' && (
          <LoginPage
            onNavigate={handlePlainNavigate}
            onAuthenticated={handleAuthenticated}
            onNeedsVerification={(email) => {
              setPendingVerifyEmail(email);
              setToastMessage('Please verify your email address before continuing.');
            }}
          />
        )}

        {currentPage === 'auth-signup' && (
          <SignUpPage
            onNavigate={handlePlainNavigate}
            onAuthenticated={handleAuthenticated}
            onRegisteredNeedsVerify={(email) => {
              setPendingVerifyEmail(email);
              setToastMessage('Verification email sent. Please check your inbox.');
            }}
            onOpenPolicy={(topic) => setPolicyTopic(topic)}
          />
        )}

        {currentPage === 'auth-forgot' && (
          <ForgotPasswordPage onNavigate={handlePlainNavigate} />
        )}

        {currentPage === 'auth-verify' && (
          <EmailVerificationPage
            pendingEmail={pendingVerifyEmail}
            onNavigate={handlePlainNavigate}
            onAuthenticated={handleAuthenticated}
          />
        )}
      </main>

      {!isAuthRoute && (
        <Footer
          onNavigate={handlePlainNavigate}
          onSelectDistrict={handleExploreDistrict}
          onOpenPolicyModal={(topic) => setPolicyTopic(topic)}
        />
      )}

      {/* Modals & Drawers */}
      <BookingModal
        key={bookingTarget ? `${bookingTarget.type}-${bookingTarget.title}` : 'booking-closed'}
        target={bookingTarget}
        currency={currency}
        user={user}
        paymentSettings={paymentSettings}
        onClose={() => setBookingTarget(null)}
        onRequireAuth={() => {
          setPendingBookingAfterAuth(bookingTarget);
          setBookingTarget(null);
          handleOpenAuthPage('signin');
        }}
        onConfirm={handleConfirmBooking}
        onOpenReceipt={(bk) => setReceiptBooking(bk)}
      />

      <ProfileDrawer
        open={profileOpen}
        user={user}
        currency={currency}
        wishlistItems={wishlistDestinations}
        savedItineraries={savedItineraries}
        recentBookings={bookings}
        onClose={() => setProfileOpen(false)}
        onSignOut={handleSignOut}
        onOpenAuth={handleOpenAuthPage}
        onLoadItinerary={(plan) => {
          setActiveItinerary(plan);
          commitRoute('ai-trip-planner');
        }}
        onNavigate={handlePlainNavigate}
      />

      <DestinationDetailModal
        destination={detailDestination}
        currency={currency}
        isWishlisted={
          detailDestination ? wishlistIds.includes(detailDestination.id) : false
        }
        reviews={reviews}
        user={user}
        onOpenAuth={() => {
          setDetailDestination(null);
          handleOpenAuthPage('signin');
        }}
        onReviewSubmitted={(msg) => setToastMessage(msg)}
        onToggleWishlist={handleToggleWishlist}
        onPlanTrip={handlePlanTripForDestination}
        onClose={() => setDetailDestination(null)}
      />

      <HotelDetailModal
        key={detailHotel ? detailHotel.id : 'hotel-closed'}
        hotel={detailHotel}
        currency={currency}
        reviews={reviews}
        user={user}
        onOpenAuth={() => {
          setDetailHotel(null);
          handleOpenAuthPage('signin');
        }}
        onReviewSubmitted={(msg) => setToastMessage(msg)}
        onReserve={(hotel, roomName, priceBdt) =>
          setBookingTarget({
            type: 'stay',
            targetId: hotel.id,
            partnerId: hotel.ownerId,
            title: hotel.name,
            subtitle: `${roomName} · ${hotel.location}`,
            priceBdt,
            unitLabel: hotel.priceUnit,
            image: hotel.image,
          })
        }
        onClose={() => setDetailHotel(null)}
      />

      <PolicyModal topic={policyTopic} onClose={() => setPolicyTopic(null)} />

      <WriteReviewModal
        open={reviewModalOpen}
        user={user}
        destinations={destinations}
        hotels={hotels}
        initialTarget={reviewDraftTarget}
        onClose={() => {
          setReviewModalOpen(false);
          setReviewDraftTarget(null);
        }}
        onOpenAuth={() => handleOpenAuthPage('signin')}
        onSubmitted={(msg) => setToastMessage(msg)}
      />

      {/* Subtle Toast Banner */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-primary text-on-primary px-4 py-3 rounded-lg shadow-xl flex items-center gap-2.5 max-w-sm border border-primary-fixed/20"
        >
          <span className="material-symbols-outlined text-[18px] text-tertiary-fixed">
            eco
          </span>
          <span className="font-body-sm text-body-sm font-medium">{toastMessage}</span>
        </div>
      )}
      </div>

      <BookingReceiptModal
        booking={receiptBooking}
        currency={currency}
        onClose={() => setReceiptBooking(null)}
      />
    </div>
  );
}
