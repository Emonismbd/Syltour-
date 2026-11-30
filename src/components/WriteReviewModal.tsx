import React, { useEffect, useMemo, useState } from 'react';
import { createReviewInDb, slugifyId } from '../lib/syltourDb';
import {
  DestinationItem,
  HotelItem,
  UserProfile,
} from '../types/syltour';

export interface ReviewDraftTarget {
  targetType: 'destination' | 'hotel';
  targetId?: string;
  targetName?: string;
  contextLabel?: string;
}

interface WriteReviewModalProps {
  open: boolean;
  user: UserProfile | null;
  destinations: DestinationItem[];
  hotels: HotelItem[];
  initialTarget?: ReviewDraftTarget | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onSubmitted: (msg: string) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair Experience',
  3: 'Good Visit',
  4: 'Memorable Stay',
  5: 'Exceptional',
};

function formatVisitMonth(monthInput: string): string {
  const [yearStr, monthStr] = monthInput.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }
  return new Date(year, monthIdx, 1).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

function getDefaultMonthValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export const WriteReviewModal: React.FC<WriteReviewModalProps> = ({
  open,
  user,
  destinations,
  hotels,
  initialTarget,
  onClose,
  onOpenAuth,
  onSubmitted,
}) => {
  const [targetType, setTargetType] = useState<'destination' | 'hotel'>('destination');
  const [selectedId, setSelectedId] = useState<string>('');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [visitMonth, setVisitMonth] = useState<string>(getDefaultMonthValue);
  const [comment, setComment] = useState<string>('');
  const [pinToHome, setPinToHome] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!open) return;
    const nextType = initialTarget?.targetType || 'destination';
    setTargetType(nextType);

    const list = nextType === 'hotel' ? hotels : destinations;
    const matched = initialTarget?.targetId
      ? list.find(
          (item) =>
            item.id === initialTarget.targetId ||
            slugifyId(item.id) === slugifyId(initialTarget.targetId || '')
        )
      : undefined;

    setSelectedId(matched?.id || list[0]?.id || '');
    setRating(5);
    setHoverRating(null);
    setVisitMonth(getDefaultMonthValue());
    setComment('');
    setPinToHome(false);
    setError(null);
  }, [open, initialTarget, destinations, hotels]);

  const activeList = useMemo(
    () => (targetType === 'hotel' ? hotels : destinations),
    [targetType, hotels, destinations]
  );

  const selectedTarget = useMemo(() => {
    const found = activeList.find((item) => item.id === selectedId);
    if (found) {
      return { id: found.id, name: found.name, district: found.district };
    }
    if (
      initialTarget?.targetId &&
      initialTarget?.targetName &&
      initialTarget.targetType === targetType
    ) {
      return {
        id: initialTarget.targetId,
        name: initialTarget.targetName,
        district: 'Sylhet',
      };
    }
    return null;
  }, [activeList, selectedId, initialTarget, targetType]);

  const handleSwitchType = (next: 'destination' | 'hotel') => {
    setTargetType(next);
    const list = next === 'hotel' ? hotels : destinations;
    setSelectedId(list[0]?.id || '');
    setError(null);
  };

  if (!open) return null;

  const activeStarDisplay = hoverRating ?? rating;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!selectedTarget) {
      setError('Please select a destination or eco-stay to review.');
      return;
    }
    if (comment.trim().length < 4) {
      setError('Please share at least a brief note (4+ characters).');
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
        targetId: selectedTarget.id,
        targetName: selectedTarget.name,
        rating,
        comment: comment.trim(),
        visitDate: formatVisitMonth(visitMonth),
        featuredOnHome: isAdmin ? pinToHome : false,
      });
      onSubmitted(`Thank you — your review for ${selectedTarget.name} is now live.`);
      onClose();
    } catch {
      setError('Could not publish your review right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share a verified traveler review"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface-container-lowest rounded-xl shadow-2xl max-w-lg w-full overflow-hidden max-h-[92vh] flex flex-col border border-outline-variant/25">
        <div className="px-6 py-5 bg-surface-container-low border-b border-outline-variant/25 flex items-start justify-between gap-4">
          <div>
            <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-widest font-semibold block">
              Voices of the Valley
            </span>
            <h3 className="font-headline-md text-headline-md text-primary font-semibold mt-0.5">
              Share Your Experience
            </h3>
            {initialTarget?.contextLabel && (
              <p className="font-body-sm text-body-sm text-secondary mt-0.5">
                {initialTarget.contextLabel}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review form"
            className="w-9 h-9 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center border border-outline-variant/30 hover:bg-surface-container cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col gap-4">
          {!user && (
            <div className="rounded-lg bg-tertiary-container/40 border border-tertiary/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-label-md text-label-md text-primary font-semibold">
                  Sign in required to publish
                </p>
                <p className="font-body-sm text-body-sm text-secondary mt-0.5">
                  Only verified SylTour accounts can post authentic traveler reviews.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            </div>
          )}

          {/* Target Type Switcher */}
          <div className="flex flex-col gap-1.5">
            <label className="font-label-sm text-label-sm text-secondary uppercase tracking-wider font-semibold">
              What are you reviewing?
            </label>
            <div className="grid grid-cols-2 gap-1.5 bg-surface-container-low p-1 rounded-lg">
              <button
                type="button"
                onClick={() => handleSwitchType('destination')}
                className={`py-2 px-3 rounded-md font-label-sm text-label-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  targetType === 'destination'
                    ? 'bg-surface-container-lowest text-primary shadow-xs'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">landscape</span>
                Destination
              </button>
              <button
                type="button"
                onClick={() => handleSwitchType('hotel')}
                className={`py-2 px-3 rounded-md font-label-sm text-label-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  targetType === 'hotel'
                    ? 'bg-surface-container-lowest text-primary shadow-xs'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">hotel</span>
                Eco-Stay / Hotel
              </button>
            </div>
          </div>

          {/* Place / Stay Selector */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="review-target-select"
              className="font-label-sm text-label-sm text-secondary uppercase tracking-wider font-semibold"
            >
              {targetType === 'hotel' ? 'Select Eco-Stay or Houseboat' : 'Select Sylhet Destination'}
            </label>
            <select
              id="review-target-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-3.5 py-2.5 font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
            >
              {activeList.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.district})
                </option>
              ))}
            </select>
          </div>

          {/* Rating & Visit Month */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div className="flex flex-col gap-1.5">
              <span className="font-label-sm text-label-sm text-secondary uppercase tracking-wider font-semibold">
                Your Rating
              </span>
              <div className="flex items-center gap-1.5 bg-surface-container-low rounded-lg px-3 py-2 border border-outline-variant/25">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(null)}
                    aria-label={`Rate ${star} out of 5 stars`}
                    className="cursor-pointer transition-transform hover:scale-110"
                  >
                    <span
                      className={`material-symbols-outlined text-[22px] ${
                        star <= activeStarDisplay ? 'text-tertiary' : 'text-outline'
                      }`}
                      style={{
                        fontVariationSettings:
                          star <= activeStarDisplay ? "'FILL' 1" : "'FILL' 0",
                      }}
                    >
                      star
                    </span>
                  </button>
                ))}
                <span className="ml-auto font-label-sm text-xs text-primary font-semibold tabular-nums">
                  {activeStarDisplay}/5
                </span>
              </div>
              <span className="font-body-sm text-xs text-secondary">
                {RATING_LABELS[activeStarDisplay]}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="review-visit-month"
                className="font-label-sm text-label-sm text-secondary uppercase tracking-wider font-semibold"
              >
                Month Visited
              </label>
              <input
                id="review-visit-month"
                type="month"
                value={visitMonth}
                max={getDefaultMonthValue()}
                onChange={(e) => setVisitMonth(e.target.value)}
                className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
          </div>

          {/* Comment */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="review-comment"
                className="font-label-sm text-label-sm text-secondary uppercase tracking-wider font-semibold"
              >
                Traveler Field Note
              </label>
              <span className="font-label-sm text-xs text-secondary tabular-nums">
                {comment.length}/600
              </span>
            </div>
            <textarea
              id="review-comment"
              rows={4}
              maxLength={600}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell future travelers about trail conditions, hospitality, boat rides, or the best time of day to visit..."
              className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-3.5 py-2.5 font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25 resize-none"
            />
          </div>

          {isAdmin && (
            <label className="flex items-center gap-2.5 bg-surface-container-low rounded-lg px-3.5 py-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pinToHome}
                onChange={(e) => setPinToHome(e.target.checked)}
                className="rounded border-outline text-primary focus:ring-primary"
              />
              <span className="font-label-sm text-label-sm text-primary font-semibold">
                Feature on Homepage (Voices of the Valley)
              </span>
            </label>
          )}

          {error && (
            <p className="font-body-sm text-body-sm text-error bg-error-container/50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-outline-variant/20">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-secondary font-label-sm text-label-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !user}
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {submitting ? 'Publishing...' : 'Publish Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
