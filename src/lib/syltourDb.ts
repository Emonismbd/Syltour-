import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BRAND_ASSETS,
  CULINARY_DISHES,
  DESTINATIONS,
  HOTELS,
  TOUR_GUIDES,
  TOUR_PACKAGES,
} from '../data/syltourData';
import {
  ApprovalStatus,
  BookingRecord,
  BookingStatus,
  CulinaryDishItem,
  DestinationItem,
  GeneratedItinerary,
  HotelItem,
  NewsletterSubscriberRecord,
  PaymentMethod,
  PaymentSettings,
  PaymentStatus,
  ReviewRecord,
  TourGuideItem,
  TourPackageItem,
  UserProfile,
  UserRole,
} from '../types/syltour';
import { db, handleFirestoreError, OperationType } from './firebase';

export function slugifyId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  if (cleaned.length >= 2) return cleaned;
  return `${fallbackPrefix}-${Date.now()}`;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

function stripTimestamps<T extends Record<string, unknown>>(obj: T): Omit<T, 'createdAt' | 'updatedAt'> {
  const clone = { ...obj };
  delete clone.createdAt;
  delete clone.updatedAt;
  return clone;
}

export interface LiveCatalogSnapshot {
  destinations: DestinationItem[];
  hotels: HotelItem[];
  tourGuides: TourGuideItem[];
  dishes: CulinaryDishItem[];
  packages: TourPackageItem[];
  reviews: ReviewRecord[];
  seededCount: {
    destinations: number;
    hotels: number;
    tourGuides: number;
    dishes: number;
    packages: number;
  };
}

export async function fetchPublicCatalogOnce(): Promise<LiveCatalogSnapshot> {
  try {
    const [destSnap, hotelSnap, guideSnap, dishSnap, pkgSnap, revSnap] = await Promise.all([
      getDocs(collection(db, 'destinations')),
      getDocs(collection(db, 'hotels')),
      getDocs(collection(db, 'tourGuides')),
      getDocs(collection(db, 'dishes')),
      getDocs(collection(db, 'packages')),
      getDocs(collection(db, 'reviews')),
    ]);

    const destinations = destSnap.docs.map((d) => stripTimestamps(d.data()) as unknown as DestinationItem);
    const hotels = hotelSnap.docs.map((d) => stripTimestamps(d.data()) as unknown as HotelItem);
    const tourGuides = guideSnap.docs.map((d) => stripTimestamps(d.data()) as unknown as TourGuideItem);
    const dishes = dishSnap.docs.map((d) => stripTimestamps(d.data()) as unknown as CulinaryDishItem);
    const packages = pkgSnap.docs.map((d) => stripTimestamps(d.data()) as unknown as TourPackageItem);
    const reviews = revSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          ...(stripTimestamps(data) as unknown as ReviewRecord),
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    return {
      destinations: destinations.length > 0 ? destinations : DESTINATIONS,
      hotels: hotels.length > 0 ? hotels : HOTELS,
      tourGuides: tourGuides.length > 0 ? tourGuides : TOUR_GUIDES,
      dishes: dishes.length > 0 ? dishes : CULINARY_DISHES,
      packages: packages.length > 0 ? packages : TOUR_PACKAGES,
      reviews,
      seededCount: {
        destinations: destinations.length,
        hotels: hotels.length,
        tourGuides: tourGuides.length,
        dishes: dishes.length,
        packages: packages.length,
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'catalog');
  }
}

export function subscribePublicCatalog(handlers: {
  onDestinations: (items: DestinationItem[], liveCount: number) => void;
  onHotels: (items: HotelItem[], liveCount: number) => void;
  onGuides: (items: TourGuideItem[], liveCount: number) => void;
  onDishes: (items: CulinaryDishItem[], liveCount: number) => void;
  onPackages: (items: TourPackageItem[], liveCount: number) => void;
  onReviews: (items: ReviewRecord[]) => void;
}): () => void {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      collection(db, 'destinations'),
      (snap) => {
        const items = snap.docs.map((d) => stripTimestamps(d.data()) as unknown as DestinationItem);
        handlers.onDestinations(items.length > 0 ? items : DESTINATIONS, items.length);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'destinations')
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'hotels'),
      (snap) => {
        const items = snap.docs.map((d) => stripTimestamps(d.data()) as unknown as HotelItem);
        handlers.onHotels(items.length > 0 ? items : HOTELS, items.length);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'hotels')
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'tourGuides'),
      (snap) => {
        const items = snap.docs.map((d) => stripTimestamps(d.data()) as unknown as TourGuideItem);
        handlers.onGuides(items.length > 0 ? items : TOUR_GUIDES, items.length);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tourGuides')
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'dishes'),
      (snap) => {
        const items = snap.docs.map((d) => stripTimestamps(d.data()) as unknown as CulinaryDishItem);
        handlers.onDishes(items.length > 0 ? items : CULINARY_DISHES, items.length);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dishes')
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'packages'),
      (snap) => {
        const items = snap.docs.map((d) => stripTimestamps(d.data()) as unknown as TourPackageItem);
        handlers.onPackages(items.length > 0 ? items : TOUR_PACKAGES, items.length);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'packages')
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'reviews'),
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              ...(stripTimestamps(data) as unknown as ReviewRecord),
              createdAtMs: toMillis(data.createdAt),
            };
          })
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        handlers.onReviews(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

// Seed initial curated catalog into Firestore (Admin only)
export async function seedCatalogToFirestore(adminUid: string): Promise<number> {
  try {
    const batch = writeBatch(db);
    let ops = 0;

    const existingDest = await getDocs(collection(db, 'destinations'));
    if (existingDest.empty) {
      DESTINATIONS.forEach((dest) => {
        const ref = doc(db, 'destinations', dest.id);
        batch.set(ref, {
          id: dest.id,
          name: dest.name.slice(0, 140),
          district: dest.district,
          upazila: dest.upazila.slice(0, 100),
          categoryLabel: dest.categoryLabel.slice(0, 80),
          biome: dest.biome,
          seasonTag: dest.seasonTag,
          bestSeason: dest.bestSeason.slice(0, 60),
          duration: dest.duration.slice(0, 60),
          entryFeeBdt: Number(dest.entryFeeBdt) || 0,
          rating: Number(dest.rating) || 4.8,
          reviewCount: Number(dest.reviewCount) || 0,
          description: dest.description.slice(0, 1200),
          highlights: dest.highlights.slice(0, 10),
          image: dest.image.slice(0, 700),
          alt: dest.alt.slice(0, 300),
          verified: Boolean(dest.verified),
          ecoCertified: Boolean(dest.ecoCertified),
          hiddenGem: Boolean(dest.hiddenGem),
          mapX: Number(dest.mapX) || 50,
          mapY: Number(dest.mapY) || 50,
          isHouseboatSlip: Boolean(dest.isHouseboatSlip),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ops++;
      });
    }

    const existingHotels = await getDocs(collection(db, 'hotels'));
    if (existingHotels.empty) {
      HOTELS.forEach((hotel) => {
        const ref = doc(db, 'hotels', hotel.id);
        batch.set(ref, {
          id: hotel.id,
          ownerId: adminUid,
          name: hotel.name.slice(0, 140),
          district: hotel.district,
          badgeLocation: hotel.badgeLocation.slice(0, 80),
          classification: hotel.classification.slice(0, 100),
          stars: hotel.stars,
          typology: hotel.typology,
          location: hotel.location.slice(0, 140),
          score: Number(hotel.score) || 9.0,
          scoreLabel: hotel.scoreLabel.slice(0, 40),
          reviewCount: Number(hotel.reviewCount) || 0,
          selectedRoom: hotel.selectedRoom.slice(0, 120),
          roomSpecs: hotel.roomSpecs.slice(0, 140),
          roomDescription: hotel.roomDescription.slice(0, 1000),
          amenities: hotel.amenities.slice(0, 12),
          inclusionTags: hotel.inclusionTags.slice(0, 12),
          priceRateLabel: hotel.priceRateLabel.slice(0, 80),
          priceBdt: Number(hotel.priceBdt) || 5000,
          priceUnit: hotel.priceUnit.slice(0, 40),
          taxNote: hotel.taxNote.slice(0, 100),
          photoCount: Number(hotel.photoCount) || 12,
          freeCancellation: Boolean(hotel.freeCancellation),
          image: hotel.image.slice(0, 700),
          alt: hotel.alt.slice(0, 300),
          roomOptions: hotel.roomOptions.slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ops++;
      });
    }

    const existingGuides = await getDocs(collection(db, 'tourGuides'));
    if (existingGuides.empty) {
      TOUR_GUIDES.forEach((guide) => {
        const ref = doc(db, 'tourGuides', guide.id);
        batch.set(ref, {
          id: guide.id,
          ownerId: adminUid,
          name: guide.name.slice(0, 100),
          role: guide.role.slice(0, 120),
          district: guide.district,
          bio: guide.bio.slice(0, 1000),
          languages: guide.languages.slice(0, 120),
          specialization: guide.specialization.slice(0, 120),
          rating: Number(guide.rating) || 4.9,
          toursCompleted: Number(guide.toursCompleted) || 10,
          rateBdt: Number(guide.rateBdt) || 2500,
          image: guide.image.slice(0, 700),
          alt: guide.alt.slice(0, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ops++;
      });
    }

    const existingDishes = await getDocs(collection(db, 'dishes'));
    if (existingDishes.empty) {
      CULINARY_DISHES.forEach((dish) => {
        const ref = doc(db, 'dishes', dish.id);
        batch.set(ref, {
          id: dish.id,
          category: dish.category.slice(0, 80),
          name: dish.name.slice(0, 120),
          description: dish.description.slice(0, 1000),
          restaurant: dish.restaurant.slice(0, 140),
          district: dish.district,
          priceBdt: Number(dish.priceBdt) || 450,
          spiceLevel: dish.spiceLevel.slice(0, 80),
          image: dish.image.slice(0, 700),
          alt: dish.alt.slice(0, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ops++;
      });
    }

    const existingPackages = await getDocs(collection(db, 'packages'));
    if (existingPackages.empty) {
      TOUR_PACKAGES.forEach((pkg) => {
        const ref = doc(db, 'packages', pkg.id);
        batch.set(ref, {
          id: pkg.id,
          ownerId: adminUid,
          title: pkg.title.slice(0, 140),
          duration: pkg.duration.slice(0, 80),
          districts: pkg.districts.slice(0, 120),
          highlights: pkg.highlights.slice(0, 10),
          includes: pkg.includes.slice(0, 300),
          priceBdt: Number(pkg.priceBdt) || 10000,
          rating: Number(pkg.rating) || 4.8,
          image: pkg.image.slice(0, 700),
          alt: pkg.alt.slice(0, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ops++;
      });
    }

    if (ops > 0) {
      await batch.commit();
    }
    return ops;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'catalog_seed');
  }
}

// Destination CRUD
export async function saveDestinationInDb(
  item: DestinationItem,
  isNew: boolean
): Promise<void> {
  const id = slugifyId(item.id || item.name, 'dest');
  const path = `destinations/${id}`;
  try {
    const payload = {
      id,
      name: item.name.trim().slice(0, 140),
      district: item.district,
      upazila: item.upazila.trim().slice(0, 100),
      categoryLabel: item.categoryLabel.trim().slice(0, 80),
      biome: item.biome,
      seasonTag: item.seasonTag,
      bestSeason: item.bestSeason.trim().slice(0, 60),
      duration: item.duration.trim().slice(0, 60),
      entryFeeBdt: Math.max(0, Math.min(50000, Number(item.entryFeeBdt) || 0)),
      rating: Math.max(0, Math.min(5, Number(item.rating) || 4.8)),
      reviewCount: Math.max(0, Number(item.reviewCount) || 1),
      description: item.description.trim().slice(0, 1200),
      highlights: (item.highlights.length > 0 ? item.highlights : ['Guided eco-trail']).slice(0, 10),
      image: (item.image.trim() || BRAND_ASSETS.heroTeaMist).slice(0, 295000),
      alt: (item.alt.trim() || item.name.trim()).slice(0, 300),
      verified: Boolean(item.verified),
      ecoCertified: Boolean(item.ecoCertified),
      hiddenGem: Boolean(item.hiddenGem),
      mapX: Math.max(0, Math.min(100, Number(item.mapX) || 55)),
      mapY: Math.max(0, Math.min(100, Number(item.mapY) || 45)),
      isHouseboatSlip: Boolean(item.isHouseboatSlip),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(doc(db, 'destinations', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'destinations', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteDestinationInDb(destId: string): Promise<void> {
  const path = `destinations/${destId}`;
  try {
    await deleteDoc(doc(db, 'destinations', destId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Hotel CRUD
export async function saveHotelInDb(
  item: HotelItem,
  ownerId: string,
  isNew: boolean
): Promise<void> {
  const id = slugifyId(item.id || item.name, 'hotel');
  const path = `hotels/${id}`;
  try {
    const basePayload = {
      id,
      ownerId: item.ownerId || ownerId,
      name: item.name.trim().slice(0, 140),
      district: item.district,
      badgeLocation: item.badgeLocation.trim().slice(0, 80),
      classification: item.classification.trim().slice(0, 100),
      stars: item.stars,
      typology: item.typology,
      location: item.location.trim().slice(0, 140),
      score: Math.max(0, Math.min(10, Number(item.score) || 9.0)),
      scoreLabel: item.scoreLabel.trim().slice(0, 40),
      reviewCount: Math.max(0, Number(item.reviewCount) || 1),
      selectedRoom: item.selectedRoom.trim().slice(0, 120),
      roomSpecs: item.roomSpecs.trim().slice(0, 140),
      roomDescription: item.roomDescription.trim().slice(0, 1000),
      amenities: (item.amenities.length > 0 ? item.amenities : [{ icon: 'eco', label: 'Eco-Certified' }]).slice(0, 12),
      inclusionTags: item.inclusionTags.slice(0, 12),
      priceRateLabel: item.priceRateLabel.trim().slice(0, 80),
      priceBdt: Math.max(500, Math.min(500000, Number(item.priceBdt) || 6500)),
      priceUnit: item.priceUnit.trim().slice(0, 40),
      taxNote: item.taxNote.trim().slice(0, 100),
      photoCount: Math.max(1, Math.min(100, Number(item.photoCount) || 8)),
      freeCancellation: Boolean(item.freeCancellation),
      image: (item.image.trim() || BRAND_ASSETS.plannerDay1Banner).slice(0, 295000),
      alt: (item.alt.trim() || item.name.trim()).slice(0, 300),
      roomOptions: (
        item.roomOptions.length > 0
          ? item.roomOptions
          : [{ name: item.selectedRoom, specs: item.roomSpecs, priceBdt: item.priceBdt }]
      ).slice(0, 10),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(doc(db, 'hotels', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'hotels', id), basePayload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteHotelInDb(hotelId: string): Promise<void> {
  const path = `hotels/${hotelId}`;
  try {
    await deleteDoc(doc(db, 'hotels', hotelId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Tour Guide CRUD
export async function saveGuideInDb(
  item: TourGuideItem,
  ownerId: string,
  isNew: boolean
): Promise<void> {
  const id = slugifyId(item.id || item.name, 'guide');
  const path = `tourGuides/${id}`;
  try {
    const payload = {
      id,
      ownerId: item.ownerId || ownerId,
      name: item.name.trim().slice(0, 100),
      role: item.role.trim().slice(0, 120),
      district: item.district,
      bio: item.bio.trim().slice(0, 1000),
      languages: item.languages.trim().slice(0, 120),
      specialization: item.specialization.trim().slice(0, 120),
      rating: Math.max(0, Math.min(5, Number(item.rating) || 4.9)),
      toursCompleted: Math.max(0, Number(item.toursCompleted) || 12),
      rateBdt: Math.max(300, Math.min(100000, Number(item.rateBdt) || 2500)),
      image: (item.image.trim() || BRAND_ASSETS.defaultAvatar).slice(0, 295000),
      alt: (item.alt.trim() || item.name.trim()).slice(0, 300),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(doc(db, 'tourGuides', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'tourGuides', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteGuideInDb(guideId: string): Promise<void> {
  const path = `tourGuides/${guideId}`;
  try {
    await deleteDoc(doc(db, 'tourGuides', guideId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Culinary Dish CRUD
export async function saveDishInDb(item: CulinaryDishItem, isNew: boolean): Promise<void> {
  const id = slugifyId(item.id || item.name, 'dish');
  const path = `dishes/${id}`;
  try {
    const payload = {
      id,
      category: item.category.trim().slice(0, 80),
      name: item.name.trim().slice(0, 120),
      description: item.description.trim().slice(0, 1000),
      restaurant: item.restaurant.trim().slice(0, 140),
      district: item.district,
      priceBdt: Math.max(10, Math.min(50000, Number(item.priceBdt) || 450)),
      spiceLevel: item.spiceLevel.trim().slice(0, 80),
      image: (item.image.trim() || BRAND_ASSETS.heroTeaMist).slice(0, 295000),
      alt: (item.alt.trim() || item.name.trim()).slice(0, 300),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(doc(db, 'dishes', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'dishes', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteDishInDb(dishId: string): Promise<void> {
  const path = `dishes/${dishId}`;
  try {
    await deleteDoc(doc(db, 'dishes', dishId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Tour Package CRUD
export async function savePackageInDb(
  item: TourPackageItem,
  ownerId: string,
  isNew: boolean
): Promise<void> {
  const id = slugifyId(item.id || item.title, 'pkg');
  const path = `packages/${id}`;
  try {
    const payload = {
      id,
      ownerId: item.ownerId || ownerId,
      title: item.title.trim().slice(0, 140),
      duration: item.duration.trim().slice(0, 80),
      districts: item.districts.trim().slice(0, 120),
      highlights: (item.highlights.length > 0 ? item.highlights : ['Certified Eco Guide']).slice(0, 10),
      includes: item.includes.trim().slice(0, 300),
      priceBdt: Math.max(500, Math.min(1000000, Number(item.priceBdt) || 12000)),
      rating: Math.max(0, Math.min(5, Number(item.rating) || 4.8)),
      image: (item.image.trim() || BRAND_ASSETS.plannerDay2Banner).slice(0, 295000),
      alt: (item.alt.trim() || item.title.trim()).slice(0, 300),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(doc(db, 'packages', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'packages', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deletePackageInDb(pkgId: string): Promise<void> {
  const path = `packages/${pkgId}`;
  try {
    await deleteDoc(doc(db, 'packages', pkgId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// User Wishlist Subcollection
export function subscribeUserWishlist(
  uid: string,
  onChange: (ids: string[]) => void
): Unsubscribe {
  const path = `users/${uid}/wishlist`;
  return onSnapshot(
    collection(db, 'users', uid, 'wishlist'),
    (snap) => {
      onChange(snap.docs.map((d) => d.id));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function toggleWishlistInDb(
  uid: string,
  itemId: string,
  itemType: 'destination' | 'hotel',
  currentlySaved: boolean
): Promise<void> {
  const cleanId = slugifyId(itemId, 'wish');
  const path = `users/${uid}/wishlist/${cleanId}`;
  try {
    const ref = doc(db, 'users', uid, 'wishlist', cleanId);
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        itemId: cleanId,
        itemType,
        userId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      currentlySaved ? OperationType.DELETE : OperationType.CREATE,
      path
    );
  }
}

// User Saved Trips Subcollection
export function subscribeUserSavedTrips(
  uid: string,
  onChange: (plans: GeneratedItinerary[]) => void
): Unsubscribe {
  const path = `users/${uid}/savedTrips`;
  return onSnapshot(
    collection(db, 'users', uid, 'savedTrips'),
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            ...(stripTimestamps(data) as unknown as GeneratedItinerary),
            _sortTs: toMillis(data.updatedAt),
          };
        })
        .sort((a, b) => b._sortTs - a._sortTs)
        .map(({ _sortTs: _ignored, ...rest }) => rest as GeneratedItinerary);
      onChange(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function saveTripToDb(uid: string, plan: GeneratedItinerary): Promise<void> {
  const tripId = slugifyId(plan.id || plan.title, 'trip');
  const path = `users/${uid}/savedTrips/${tripId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'savedTrips', tripId), {
      id: tripId,
      userId: uid,
      title: plan.title.slice(0, 160),
      summary: plan.summary.slice(0, 1500),
      travelersLabel: plan.travelersLabel.slice(0, 120),
      totalCostBdt: Math.max(0, Number(plan.totalCostBdt) || 0),
      perPersonBdt: Math.max(0, Number(plan.perPersonBdt) || 0),
      transitKm: Math.max(0, Number(plan.transitKm) || 0),
      haorWaterKm: Math.max(0, Number(plan.haorWaterKm) || 0),
      breakdown: plan.breakdown,
      days: plan.days.slice(0, 10),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteSavedTripFromDb(uid: string, tripId: string): Promise<void> {
  const path = `users/${uid}/savedTrips/${tripId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedTrips', tripId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Live Bookings Collection
export function subscribeBookings(
  uid: string,
  role: UserRole,
  onChange: (records: BookingRecord[]) => void
): Unsubscribe {
  if (role === 'admin') {
    return onSnapshot(
      collection(db, 'bookings'),
      (snap) => {
        const items = snap.docs
          .map((d) => ({
            ...(stripTimestamps(d.data()) as unknown as BookingRecord),
            createdAtMs: toMillis(d.data().createdAt),
          }))
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        onChange(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
    );
  }

  let ownBookings: BookingRecord[] = [];
  let partnerBookings: BookingRecord[] = [];

  const emitMerged = () => {
    const map = new Map<string, BookingRecord>();
    [...ownBookings, ...partnerBookings].forEach((b) => map.set(b.id, b));
    const merged = Array.from(map.values()).sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
    onChange(merged);
  };

  const qUser = query(collection(db, 'bookings'), where('userId', '==', uid));
  const unsubUser = onSnapshot(
    qUser,
    (snap) => {
      ownBookings = snap.docs.map((d) => ({
        ...(stripTimestamps(d.data()) as unknown as BookingRecord),
        createdAtMs: toMillis(d.data().createdAt),
      }));
      emitMerged();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
  );

  if (role === 'hotel_manager' || role === 'tour_guide') {
    const qPartner = query(collection(db, 'bookings'), where('partnerId', '==', uid));
    const unsubPartner = onSnapshot(
      qPartner,
      (snap) => {
        partnerBookings = snap.docs.map((d) => ({
          ...(stripTimestamps(d.data()) as unknown as BookingRecord),
          createdAtMs: toMillis(d.data().createdAt),
        }));
        emitMerged();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
    );
    return () => {
      unsubUser();
      unsubPartner();
    };
  }

  return unsubUser;
}

export async function createBookingInDb(params: {
  userId: string;
  partnerId?: string;
  targetType: BookingRecord['targetType'];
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
  paymentMethod?: PaymentMethod;
  paymentStatus?: 'unpaid' | 'verifying';
  transactionId?: string;
}): Promise<BookingRecord> {
  const id = `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const refCode = `SYL-${Math.floor(100000 + Math.random() * 900000)}`;
  const path = `bookings/${id}`;
  const cleanPartnerId = slugifyId(params.partnerId || 'platform', 'platform');
  const paymentMethod: PaymentMethod = params.paymentMethod || 'pay_on_arrival';
  const cleanTrx = (params.transactionId || '').trim().slice(0, 64);
  const paymentStatus: PaymentStatus =
    params.paymentStatus === 'verifying' || cleanTrx.length > 0 ? 'verifying' : 'unpaid';

  const docData = {
    id,
    refCode,
    userId: params.userId,
    partnerId: cleanPartnerId,
    targetType: params.targetType,
    targetId: (params.targetId || 'custom').slice(0, 128),
    targetTitle: params.targetTitle.trim().slice(0, 160),
    targetSubtitle: params.targetSubtitle.trim().slice(0, 200),
    targetImage: (params.targetImage || '').slice(0, 295000),
    guestName: params.guestName.trim().slice(0, 100),
    guestEmail: params.guestEmail.trim().slice(0, 160),
    guestPhone: params.guestPhone.trim().slice(0, 32),
    checkInDate: params.checkInDate.trim().slice(0, 32),
    nightsOrDays: Math.max(1, Math.min(60, Number(params.nightsOrDays) || 1)),
    totalBdt: Math.max(0, Number(params.totalBdt) || 0),
    ecoFundBdt: Math.max(0, Number(params.ecoFundBdt) || 0),
    notes: params.notes.trim().slice(0, 500),
    status: 'pending' as BookingStatus,
    paymentMethod,
    paymentStatus,
    transactionId: cleanTrx,
    paidBdt: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'bookings', id), docData);
    return {
      ...stripTimestamps(docData),
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBookingStatusInDb(
  bookingId: string,
  status: BookingStatus
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateBookingPaymentInDb(
  bookingId: string,
  updates: {
    paymentStatus: PaymentStatus;
    paidBdt: number;
    status?: BookingStatus;
  }
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    const payload: Record<string, unknown> = {
      paymentStatus: updates.paymentStatus,
      paidBdt: Math.max(0, Number(updates.paidBdt) || 0),
      updatedAt: serverTimestamp(),
    };
    if (updates.status) {
      payload.status = updates.status;
    }
    await updateDoc(doc(db, 'bookings', bookingId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitBookingPaymentProofInDb(
  bookingId: string,
  paymentMethod: 'bkash' | 'nagad',
  transactionId: string
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      paymentMethod,
      paymentStatus: 'verifying' as PaymentStatus,
      transactionId: transactionId.trim().slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Reviews Collection
export async function createReviewInDb(params: {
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
}): Promise<void> {
  const id = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `reviews/${id}`;
  try {
    await setDoc(doc(db, 'reviews', id), {
      id,
      userId: params.userId,
      authorName: params.authorName.trim().slice(0, 100),
      authorAvatar: (params.authorAvatar || '').slice(0, 512),
      targetType: params.targetType,
      targetId: slugifyId(params.targetId, 'target'),
      targetName: params.targetName.trim().slice(0, 160),
      rating: Math.max(1, Math.min(5, Math.round(params.rating))),
      comment: params.comment.trim().slice(0, 600),
      visitDate: params.visitDate.trim().slice(0, 40),
      featuredOnHome: Boolean(params.featuredOnHome),
      hidden: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateReviewModerationInDb(
  reviewId: string,
  updates: { featuredOnHome?: boolean; hidden?: boolean }
): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.featuredOnHome === 'boolean') {
      payload.featuredOnHome = updates.featuredOnHome;
    }
    if (typeof updates.hidden === 'boolean') {
      payload.hidden = updates.hidden;
    }
    await updateDoc(doc(db, 'reviews', reviewId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteReviewInDb(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// User Profile Self-Update & Admin User Directory
export async function updateOwnProfileInDb(
  uid: string,
  updates: { fullName: string; phone: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: updates.fullName.trim().slice(0, 100),
      phone: updates.phone.trim().slice(0, 32),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeAllUsersForAdmin(
  onChange: (users: UserProfile[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'users'),
    (snap) => {
      const users: UserProfile[] = snap.docs.map((d) => {
        const data = d.data() as {
          uid: string;
          fullName: string;
          email: string;
          phone?: string;
          avatar?: string;
          role: UserRole;
          approvalStatus: ApprovalStatus;
          authProvider: 'password' | 'google';
        };
        return {
          uid: data.uid,
          name: data.fullName,
          email: data.email,
          phone: data.phone || '',
          avatar: data.avatar || BRAND_ASSETS.defaultAvatar,
          role: data.role,
          approvalStatus: data.approvalStatus,
          emailVerified: true,
          authProvider: data.authProvider || 'password',
        };
      });
      onChange(users);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'users')
  );
}

export async function deleteUserRecordInDb(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Tea Leaf Chronicle Newsletter Subscribers
export async function subscribeNewsletterInDb(email: string, source = 'footer'): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 160);
  const id = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `newsletterSubscribers/${id}`;
  try {
    await setDoc(doc(db, 'newsletterSubscribers', id), {
      id,
      email: cleanEmail,
      source: source.trim().slice(0, 40) || 'footer',
      subscribedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeNewsletterSubscribersForAdmin(
  onChange: (subscribers: NewsletterSubscriberRecord[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'newsletterSubscribers'),
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as {
            id: string;
            email: string;
            source: string;
            subscribedAt?: unknown;
          };
          return {
            id: data.id || d.id,
            email: data.email,
            source: data.source || 'footer',
            subscribedAtMs: toMillis(data.subscribedAt),
          };
        })
        .sort((a, b) => (b.subscribedAtMs || 0) - (a.subscribedAtMs || 0));
      onChange(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'newsletterSubscribers')
  );
}

export async function deleteNewsletterSubscriberInDb(subscriberId: string): Promise<void> {
  const path = `newsletterSubscribers/${subscriberId}`;
  try {
    await deleteDoc(doc(db, 'newsletterSubscribers', subscriberId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Platform Payment Settings (Admin-Managed, Publicly Readable for Checkout)
export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  id: 'payment',
  bkashNumber: '01700-795868',
  bkashAccountType: 'Merchant',
  nagadNumber: '01700-795868',
  nagadAccountType: 'Merchant',
  bkashEnabled: true,
  nagadEnabled: true,
  cardGatewayEnabled: true,
  payOnArrivalEnabled: true,
  demoSandboxEnabled: true,
  paymentInstructions:
    'Send the exact total to the active wallet number below and enter your Transaction ID (TrxID) for host verification.',
};

function normalizePaymentSettings(raw: Record<string, unknown> | undefined): PaymentSettings {
  if (!raw) return DEFAULT_PAYMENT_SETTINGS;
  return {
    id: 'payment',
    bkashNumber:
      typeof raw.bkashNumber === 'string' && raw.bkashNumber.trim()
        ? raw.bkashNumber.trim()
        : DEFAULT_PAYMENT_SETTINGS.bkashNumber,
    bkashAccountType:
      raw.bkashAccountType === 'Personal' || raw.bkashAccountType === 'Agent'
        ? raw.bkashAccountType
        : 'Merchant',
    nagadNumber:
      typeof raw.nagadNumber === 'string' && raw.nagadNumber.trim()
        ? raw.nagadNumber.trim()
        : DEFAULT_PAYMENT_SETTINGS.nagadNumber,
    nagadAccountType:
      raw.nagadAccountType === 'Personal' || raw.nagadAccountType === 'Agent'
        ? raw.nagadAccountType
        : 'Merchant',
    bkashEnabled:
      typeof raw.bkashEnabled === 'boolean'
        ? raw.bkashEnabled
        : DEFAULT_PAYMENT_SETTINGS.bkashEnabled,
    nagadEnabled:
      typeof raw.nagadEnabled === 'boolean'
        ? raw.nagadEnabled
        : DEFAULT_PAYMENT_SETTINGS.nagadEnabled,
    cardGatewayEnabled:
      typeof raw.cardGatewayEnabled === 'boolean'
        ? raw.cardGatewayEnabled
        : DEFAULT_PAYMENT_SETTINGS.cardGatewayEnabled,
    payOnArrivalEnabled:
      typeof raw.payOnArrivalEnabled === 'boolean'
        ? raw.payOnArrivalEnabled
        : DEFAULT_PAYMENT_SETTINGS.payOnArrivalEnabled,
    demoSandboxEnabled:
      typeof raw.demoSandboxEnabled === 'boolean'
        ? raw.demoSandboxEnabled
        : true,
    paymentInstructions:
      typeof raw.paymentInstructions === 'string'
        ? raw.paymentInstructions
        : DEFAULT_PAYMENT_SETTINGS.paymentInstructions,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
  };
}

export async function fetchPaymentSettingsOnce(): Promise<PaymentSettings> {
  const path = 'platformSettings/payment';
  try {
    const snap = await getDoc(doc(db, 'platformSettings', 'payment'));
    if (!snap.exists()) return DEFAULT_PAYMENT_SETTINGS;
    return normalizePaymentSettings(snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribePaymentSettings(
  onChange: (settings: PaymentSettings) => void
): Unsubscribe {
  const path = 'platformSettings/payment';
  return onSnapshot(
    doc(db, 'platformSettings', 'payment'),
    (snap) => {
      if (!snap.exists()) {
        onChange(DEFAULT_PAYMENT_SETTINGS);
        return;
      }
      onChange(normalizePaymentSettings(snap.data() as Record<string, unknown>));
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export async function savePaymentSettingsInDb(
  adminUid: string,
  settings: Omit<PaymentSettings, 'id' | 'updatedBy'>
): Promise<void> {
  const path = 'platformSettings/payment';
  try {
    await setDoc(doc(db, 'platformSettings', 'payment'), {
      id: 'payment',
      bkashNumber: settings.bkashNumber.trim().slice(0, 32),
      bkashAccountType: settings.bkashAccountType,
      nagadNumber: settings.nagadNumber.trim().slice(0, 32),
      nagadAccountType: settings.nagadAccountType,
      bkashEnabled: Boolean(settings.bkashEnabled),
      nagadEnabled: Boolean(settings.nagadEnabled),
      cardGatewayEnabled: Boolean(settings.cardGatewayEnabled),
      payOnArrivalEnabled: Boolean(settings.payOnArrivalEnabled),
      demoSandboxEnabled: Boolean(settings.demoSandboxEnabled ?? true),
      paymentInstructions: settings.paymentInstructions.trim().slice(0, 300),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
