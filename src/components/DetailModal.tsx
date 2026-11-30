import React, { useMemo, useState } from 'react';
import { createReviewInDb } from '../lib/syltourDb';
import {
  CurrencyCode,
  DestinationItem,
  HotelItem,
  ReviewRecord,
  UserProfile,
} from '../types/syltour';
import { formatPrice } from '../utils/format';
import { SafeImage } from './SafeImage';

interface LiveReviewsSectionProps {
  targetType: 'destination' | 'hotel';
  targetId: string;
  targetName: string;
  reviews: ReviewRecord[];
  user: UserProfile | null;
  onOpenAuth: () => void;
  onReviewSubmitted: (msg: string) => void;
}

const LiveReviewsSection: React.FC<LiveReviewsSectionProps> = ({
  targetType,
  targetId,
  targetName,
  reviews,
  user,
  onOpenAuth,
  onReviewSubmitted,
}) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matchingReviews = useMemo(
    () =>
      reviews.filter(
        (r) => !r.hidden && r.targetType === targetType && r.targetId === targetId
      ),
    [reviews, targetType, targetId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (comment.trim().length < 4) {
      setError('Please write at least a brief sentence (4+ characters).');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await createReviewInDb({
        userId: user.uid,
        authorName: user.name,
        authorAvatar: user.avatar,
        targetType,
        targetId,
        targetName,
        rating,
        comment: comment.trim(),
        visitDate: new Date().toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
        }),
      });
      setComment('');
      setRating(5);
      onReviewSubmitted(`Thank you for reviewing ${targetName}.`);
    } catch {
      setError('Could not post your review right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-4 border-t border-outline-variant/30 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h4 className="font-label-md text-label-md text-primary uppercase tracking-wider font-semibold">
          Verified Traveler Reviews (
          <span className="tabular-nums">{matchingReviews.length}</span>)
        </h4>
      </div>

      {matchingReviews.length === 0 ? (
        <p className="font-body-sm text-body-sm text-secondary bg-surface-container-low rounded-lg p-3">
          Be the first verified traveler to leave a field note for {targetName}.
        </p>
      ) : (
        <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
          {matchingReviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-surface-container-low rounded-lg p-3 flex flex-col gap-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm text-primary font-bold">
                  {rev.authorName}
                </span>
                <span className="font-label-sm text-label-sm text-tertiary font-semibold tabular-nums">
                  {rev.rating}/5 ★ · {rev.visitDate}
                </span>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {rev.comment}
              </p>
            </div>
          ))}
        </div>
      )}

      {user ? (
        <form
          onSubmit={handleSubmit}
          className="bg-surface-container rounded-lg p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between">
            <span className="font-label-sm text-label-sm text-primary font-semibold">
              Share Your Experience
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="cursor-pointer"
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      star <= rating ? 'text-tertiary' : 'text-outline'
                    }`}
                    style={{
                      fontVariationSettings: star <= rating ? "'FILL' 1" : "'FILL' 0",
                    }}
                  >
                    star
                  </span>
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share trail notes, hospitality tips, or seasonal conditions..."
            className="w-full bg-surface-container-lowest rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
          {error && <p className="text-xs text-error">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="self-end px-4 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Posting...' : 'Post Review'}
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={onOpenAuth}
          className="self-start font-label-sm text-label-sm text-primary font-semibold hover:underline cursor-pointer"
        >
          Sign in to post a verified traveler review →
        </button>
      )}
    </div>
  );
};

interface DestinationDetailModalProps {
  destination: DestinationItem | null;
  currency: CurrencyCode;
  isWishlisted: boolean;
  reviews: ReviewRecord[];
  user: UserProfile | null;
  onOpenAuth: () => void;
  onReviewSubmitted: (msg: string) => void;
  onToggleWishlist: (id: string) => void;
  onPlanTrip: (destinationName: string) => void;
  onClose: () => void;
}

export const DestinationDetailModal: React.FC<DestinationDetailModalProps> = ({
  destination,
  currency,
  isWishlisted,
  reviews,
  user,
  onOpenAuth,
  onReviewSubmitted,
  onToggleWishlist,
  onPlanTrip,
  onClose,
}) => {
  if (!destination) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={destination.name}
    >
      <div className="bg-surface-container-lowest rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden max-h-[90vh] flex flex-col">
        <div className="relative h-60 overflow-hidden shrink-0">
          <SafeImage
            src={destination.image}
            alt={destination.alt}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-surface-container-lowest/90 text-primary flex items-center justify-center shadow cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
          <div className="absolute bottom-4 left-6 right-6 text-surface">
            <span className="font-label-sm text-label-sm text-tertiary-fixed uppercase tracking-wider font-semibold">
              {destination.district} · {destination.upazila}
            </span>
            <h3 className="font-headline-lg text-headline-lg font-semibold mt-0.5">
              {destination.name}
            </h3>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-label-md text-label-md text-tertiary font-bold">
              <span
                className="material-symbols-outlined text-[18px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                star
              </span>
              <span className="tabular-nums">
                {destination.rating.toFixed(1)} ({destination.reviewCount.toLocaleString()} reviews)
              </span>
              <span className="text-secondary font-normal">· {destination.categoryLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => onToggleWishlist(destination.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high font-label-sm text-label-sm text-primary font-semibold cursor-pointer"
            >
              <span
                className={`material-symbols-outlined text-[18px] ${
                  isWishlisted ? 'text-error' : 'text-secondary'
                }`}
                style={{ fontVariationSettings: isWishlisted ? "'FILL' 1" : "'FILL' 0" }}
              >
                favorite
              </span>
              {isWishlisted ? 'Saved' : 'Save Sanctuary'}
            </button>
          </div>

          <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
            {destination.description}
          </p>

          <div className="grid grid-cols-3 gap-3 bg-surface-container-low rounded-lg p-3 text-center">
            <div>
              <span className="font-label-sm text-label-sm text-secondary block">Best Season</span>
              <span className="font-label-md text-label-md text-primary font-semibold">
                {destination.bestSeason}
              </span>
            </div>
            <div className="border-x border-outline-variant/40">
              <span className="font-label-sm text-label-sm text-secondary block">Duration</span>
              <span className="font-label-md text-label-md text-primary font-semibold">
                {destination.duration}
              </span>
            </div>
            <div>
              <span className="font-label-sm text-label-sm text-secondary block">Entry Permit</span>
              <span className="font-label-md text-label-md text-primary font-semibold tabular-nums">
                {formatPrice(destination.entryFeeBdt, currency)}
              </span>
            </div>
          </div>

          <div>
            <h4 className="font-label-md text-label-md text-primary uppercase tracking-wider mb-2">
              Field Notes &amp; Highlights
            </h4>
            <ul className="flex flex-col gap-2">
              {destination.highlights.map((h) => (
                <li
                  key={h}
                  className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface"
                >
                  <span className="material-symbols-outlined text-[16px] text-primary mt-0.5">
                    eco
                  </span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>

          <LiveReviewsSection
            targetType="destination"
            targetId={destination.id}
            targetName={destination.name}
            reviews={reviews}
            user={user}
            onOpenAuth={() => {
              onClose();
              onOpenAuth();
            }}
            onReviewSubmitted={onReviewSubmitted}
          />

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-outline-variant/30">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg bg-surface-container text-primary font-label-md text-label-md font-semibold cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onPlanTrip(destination.name);
                onClose();
              }}
              className="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-tertiary-fixed">
                auto_awesome
              </span>
              Plan AI Trip Here
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface HotelDetailModalProps {
  hotel: HotelItem | null;
  currency: CurrencyCode;
  reviews: ReviewRecord[];
  user: UserProfile | null;
  onOpenAuth: () => void;
  onReviewSubmitted: (msg: string) => void;
  onReserve: (hotel: HotelItem, roomName: string, priceBdt: number) => void;
  onClose: () => void;
}

export const HotelDetailModal: React.FC<HotelDetailModalProps> = ({
  hotel,
  currency,
  reviews,
  user,
  onOpenAuth,
  onReviewSubmitted,
  onReserve,
  onClose,
}) => {
  const [selectedRoomIndex, setSelectedRoomIndex] = useState(0);

  if (!hotel) return null;

  const activeRoom = hotel.roomOptions[selectedRoomIndex] || hotel.roomOptions[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={hotel.name}
    >
      <div className="bg-surface-container-lowest rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden max-h-[90vh] flex flex-col">
        <div className="relative h-56 overflow-hidden shrink-0">
          <SafeImage src={hotel.image} alt={hotel.alt} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stay details"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-surface-container-lowest/90 text-primary flex items-center justify-center shadow cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
          <div className="absolute bottom-4 left-6 right-6 text-surface">
            <span className="font-label-sm text-label-sm text-tertiary-fixed uppercase tracking-wider font-semibold">
              {hotel.classification}
            </span>
            <h3 className="font-headline-lg text-headline-lg font-semibold">{hotel.name}</h3>
            <p className="font-body-sm text-body-sm text-primary-fixed">{hotel.location}</p>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          <div className="flex items-center justify-between bg-surface-container-low rounded-lg p-3">
            <div>
              <span className="font-label-md text-label-md text-primary font-bold">
                {hotel.score} {hotel.scoreLabel}
              </span>
              <span className="font-body-sm text-body-sm text-secondary ml-2">
                ({hotel.reviewCount} verified guest reviews)
              </span>
            </div>
            <span className="font-label-sm text-label-sm text-primary font-semibold">
              {hotel.freeCancellation ? 'Free 48h Cancellation' : 'Standard Policy'}
            </span>
          </div>

          <p className="font-body-md text-body-md text-on-surface-variant">
            {hotel.roomDescription}
          </p>

          <div>
            <h4 className="font-label-md text-label-md text-primary uppercase tracking-wider mb-2">
              Select Suite / Cabin Category
            </h4>
            <div className="flex flex-col gap-2">
              {hotel.roomOptions.map((room, idx) => {
                const active = idx === selectedRoomIndex;
                return (
                  <button
                    key={room.name}
                    type="button"
                    onClick={() => setSelectedRoomIndex(idx)}
                    className={`p-3 rounded-lg text-left flex items-center justify-between transition-all cursor-pointer ${
                      active
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    <div>
                      <p className="font-label-md text-label-md font-semibold">{room.name}</p>
                      <p
                        className={`font-body-sm text-body-sm ${
                          active ? 'text-primary-fixed' : 'text-secondary'
                        }`}
                      >
                        {room.specs}
                      </p>
                    </div>
                    <span className="font-headline-sm text-headline-sm font-bold tabular-nums">
                      {formatPrice(room.priceBdt, currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <LiveReviewsSection
            targetType="hotel"
            targetId={hotel.id}
            targetName={hotel.name}
            reviews={reviews}
            user={user}
            onOpenAuth={() => {
              onClose();
              onOpenAuth();
            }}
            onReviewSubmitted={onReviewSubmitted}
          />

          <div className="flex items-center justify-between pt-3 border-t border-outline-variant/30">
            <div>
              <span className="font-label-sm text-label-sm text-secondary block">
                Selected Rate
              </span>
              <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums">
                {formatPrice(activeRoom.priceBdt, currency)}{' '}
                <span className="font-body-sm text-body-sm font-normal text-secondary">
                  {hotel.priceUnit}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onReserve(hotel, activeRoom.name, activeRoom.priceBdt);
                onClose();
              }}
              className="px-6 py-2.5 rounded-lg bg-tertiary-container hover:bg-tertiary text-on-tertiary font-label-md text-label-md font-semibold shadow-sm cursor-pointer"
            >
              Reserve Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PolicyModalProps {
  topic: 'privacy' | 'terms' | 'charter' | 'host' | 'registry' | null;
  onClose: () => void;
}

const POLICY_COPY: Record<
  Exclude<PolicyModalProps['topic'], null>,
  { title: string; subtitle: string; points: string[] }
> = {
  charter: {
    title: 'SylTour Zero-Waste & Conservation Eco-Charter',
    subtitle: 'Binding ecological standards across all certified properties and boat operators',
    points: [
      'Zero single-use plastics inside Ratargul Swamp Forest, Lawachara National Park, and Tanguar Haor Ramsar Sanctuary.',
      '1% of every reservation is disbursed transparently to wetland flora protection and Khasi/Manipuri rural youth education funds.',
      'Non-motorized wooden skiffs required inside core swamp zones to preserve bird nesting acoustics and aquatic clarity.',
      '82% of expedition revenue stays directly with local boatmen, village homestays, and certified community naturalists.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How SylTour safeguards your explorer profile and travel preferences',
    points: [
      'Your authenticated Explorer Passport, saved trips, and bookings are encrypted and stored securely inside Google Cloud Firestore.',
      'AI Trip Planner prompts are transmitted securely to our backend service strictly to synthesize your Greater Sylhet itinerary.',
      'We never sell traveler contact information to third-party marketing brokers.',
    ],
  },
  terms: {
    title: 'Terms of Service',
    subtitle: 'Booking transparency and monsoon safety flexibility',
    points: [
      'All BDT and USD rate estimates display local VAT and tourism board levies upfront with zero hidden platform surcharges.',
      'Free cancellation up to 48 hours prior to check-in on all SylTour Certified Eco-Stays.',
      'Haor houseboat departures are subject to Tahirpur weather and water-level clearance for traveler safety.',
    ],
  },
  host: {
    title: 'Host Your Eco-Property on SylTour',
    subtitle: 'Partner with Greater Sylhet’s editorial eco-tourism platform',
    points: [
      'Open to heritage tea bungalows, stilted forest cottages, and zero-discharge Tanguar Haor houseboats.',
      'Register as a Hotel Manager or Tour Guide to access your dedicated property & booking workspace once verified.',
      'Contact concierge@syltour.bd or call +880 1700-SYLTOUR to schedule an estate certification visit.',
    ],
  },
  registry: {
    title: 'Certified Sylheti Guide Registry',
    subtitle: 'Verification standards for wildlife naturalists and indigenous hosts',
    points: [
      'All listed guides hold active Bangladesh Tourism Board or Forest Department field credentials.',
      'Specialists cover birding in Lawachara & Rema-Kalenga, Khasi Punji heritage in Jaflong, and nocturnal haor navigation.',
      'Fair living-wage day rates are guaranteed upfront with zero commission deductions.',
    ],
  },
};

export const PolicyModal: React.FC<PolicyModalProps> = ({ topic, onClose }) => {
  if (!topic) return null;
  const info = POLICY_COPY[topic];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={info.title}
    >
      <div className="bg-surface-container-lowest rounded-xl shadow-2xl max-w-lg w-full overflow-hidden">
        <div className="bg-primary text-on-primary px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="font-headline-sm text-headline-sm text-surface font-semibold">
              {info.title}
            </h3>
            <p className="font-body-sm text-body-sm text-primary-fixed-dim">{info.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy dialog"
            className="w-8 h-8 rounded-full bg-surface/10 hover:bg-surface/20 flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
        <div className="p-6 flex flex-col gap-3">
          {info.points.map((pt) => (
            <div key={pt} className="flex items-start gap-2.5 bg-surface-container-low p-3 rounded-lg">
              <span className="material-symbols-outlined text-[18px] text-primary mt-0.5">
                verified
              </span>
              <p className="font-body-sm text-body-sm text-on-surface">{pt}</p>
            </div>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="mt-2 w-full py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold cursor-pointer"
          >
            Understood
          </button>
        </div>
      </div>
    </div>
  );
};
