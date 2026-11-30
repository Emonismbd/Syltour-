import React, { useEffect, useState } from 'react';
import { BRAND_ASSETS } from '../data/syltourData';
import {
  fetchPendingPartnerAccounts,
  updatePartnerApproval,
} from '../lib/firebase';
import {
  BookingRecord,
  CurrencyCode,
  DestinationItem,
  GeneratedItinerary,
  PageRoute,
  UserProfile,
} from '../types/syltour';
import { formatPrice } from '../utils/format';
import { SafeImage } from './SafeImage';

interface ProfileDrawerProps {
  open: boolean;
  user: UserProfile | null;
  currency: CurrencyCode;
  wishlistItems: DestinationItem[];
  savedItineraries: GeneratedItinerary[];
  recentBookings: BookingRecord[];
  onClose: () => void;
  onSignOut: () => void;
  onOpenAuth: (mode: 'signin' | 'signup') => void;
  onLoadItinerary: (plan: GeneratedItinerary) => void;
  onNavigate: (page: PageRoute) => void;
}

const ROLE_LABELS: Record<UserProfile['role'], string> = {
  tourist: 'Tourist Explorer',
  hotel_manager: 'Hotel Manager',
  tour_guide: 'Tour Guide',
  admin: 'Platform Administrator',
};

export const ProfileDrawer: React.FC<ProfileDrawerProps> = ({
  open,
  user,
  currency,
  wishlistItems,
  savedItineraries,
  recentBookings,
  onClose,
  onSignOut,
  onOpenAuth,
  onLoadItinerary,
  onNavigate,
}) => {
  const [pendingPartners, setPendingPartners] = useState<UserProfile[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [queueMessage, setQueueMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open || user?.role !== 'admin') return;
    let active = true;
    setLoadingQueue(true);
    fetchPendingPartnerAccounts()
      .then((list) => {
        if (active) setPendingPartners(list);
      })
      .catch(() => {
        if (active) setQueueMessage('Unable to load pending partner applications right now.');
      })
      .finally(() => {
        if (active) setLoadingQueue(false);
      });
    return () => {
      active = false;
    };
  }, [open, user?.role]);

  if (!open) return null;

  const handleDecision = async (uid: string, decision: 'approved' | 'rejected') => {
    setQueueMessage(null);
    try {
      await updatePartnerApproval(uid, decision);
      setPendingPartners((prev) => prev.filter((p) => p.uid !== uid));
      setQueueMessage(
        decision === 'approved'
          ? 'Partner account approved and dashboard unlocked.'
          : 'Partner request declined.'
      );
    } catch {
      setQueueMessage('Could not update partner approval status.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface h-full shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-primary text-on-primary p-6 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {user?.avatar &&
            user.avatar !== BRAND_ASSETS.defaultAvatar &&
            !user.avatar.startsWith('data:image/svg+xml') &&
            !user.avatar.includes('AB6AXuAvFuCEu4yXV8WW99xz555DrK8lF6diQKPXz1ugMOcOVxjGaC2') ? (
              <SafeImage
                src={user.avatar}
                alt={user.name || 'Profile'}
                className="w-12 h-12 rounded-full object-cover shrink-0"
                fallbackLabel="EX"
              />
            ) : user ? (
              <span className="w-12 h-12 rounded-full bg-surface/15 text-primary-fixed text-base font-bold flex items-center justify-center shrink-0 select-none">
                {(user.name || 'EX')
                  .trim()
                  .split(/\s+/)
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            ) : (
              <span className="w-12 h-12 rounded-full bg-surface/15 text-primary-fixed flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[26px]">person</span>
              </span>
            )}
            <div className="min-w-0">
              <h3 className="font-headline-sm text-headline-sm text-surface font-semibold truncate">
                {user ? user.name : 'Guest Explorer'}
              </h3>
              <p className="font-body-sm text-body-sm text-primary-fixed-dim truncate">
                {user ? user.email : 'Sign in to sync your eco-journeys'}
              </p>
              {user && (
                <p className="font-label-sm text-label-sm text-tertiary-fixed mt-0.5">
                  {ROLE_LABELS[user.role]}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile drawer"
            className="w-8 h-8 rounded-full bg-surface/10 hover:bg-surface/20 flex items-center justify-center cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="p-6 flex-1 overflow-y-auto flex flex-col gap-6">
          {!user ? (
            <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col gap-3">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Sign in or create an account to save sanctuaries, unlock partner access, and sync
                your AI itineraries.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('signin');
                  }}
                  className="flex-1 px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('signup');
                  }}
                  className="flex-1 px-4 py-2 rounded-lg bg-surface-container text-primary font-label-md text-label-md font-semibold cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between bg-surface-container-lowest rounded-xl p-3.5 shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary">
                    verified_user
                  </span>
                  <span className="font-label-md text-label-md text-on-surface">
                    {ROLE_LABELS[user.role]}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('dashboard');
                    }}
                    className="px-2.5 py-1 rounded-md bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:bg-primary-container transition-colors cursor-pointer"
                  >
                    Open Workspace
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="font-label-sm text-label-sm text-tertiary font-semibold hover:underline cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>

              {/* Partner Role Gating (Hotel Manager / Tour Guide) */}
              {(user.role === 'hotel_manager' || user.role === 'tour_guide') &&
                user.approvalStatus === 'pending' && (
                  <div className="rounded-xl bg-tertiary-fixed/40 border border-tertiary/20 p-4 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 text-tertiary font-label-md text-label-md font-bold">
                      <span className="material-symbols-outlined text-[18px]">
                        hourglass_top
                      </span>
                      <span>Partner Approval Pending</span>
                    </div>
                    <p className="font-body-sm text-body-sm text-on-tertiary-fixed">
                      Your {ROLE_LABELS[user.role]} registration is awaiting verification. Only
                      approved accounts can access property or guide management dashboards.
                    </p>
                  </div>
                )}

              {(user.role === 'hotel_manager' || user.role === 'tour_guide') &&
                user.approvalStatus === 'approved' && (
                  <div className="rounded-xl bg-primary-fixed/50 border border-primary/20 p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-label-md text-label-md text-primary font-bold">
                        {user.role === 'hotel_manager'
                          ? 'Hotel Manager Console Active'
                          : 'Certified Guide Console Active'}
                      </p>
                      <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                        Manage your listings, rates, and live guest bookings.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('dashboard');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold shrink-0 cursor-pointer"
                    >
                      Manage
                    </button>
                  </div>
                )}

              {user.role === 'admin' && (
                <div className="rounded-xl bg-surface-container-lowest p-4 shadow-xs flex flex-col gap-3 border border-outline-variant/40">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md text-primary font-bold">
                      Partner Verification Queue
                    </span>
                    <span className="font-label-sm text-label-sm text-secondary tabular-nums">
                      {pendingPartners.length} pending
                    </span>
                  </div>
                  {queueMessage && (
                    <p className="font-body-sm text-body-sm text-primary">{queueMessage}</p>
                  )}
                  {loadingQueue ? (
                    <p className="font-body-sm text-body-sm text-secondary">
                      Loading partner requests...
                    </p>
                  ) : pendingPartners.length === 0 ? (
                    <p className="font-body-sm text-body-sm text-secondary">
                      No pending Hotel Manager or Tour Guide applications right now.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {pendingPartners.map((partner) => (
                        <div
                          key={partner.uid}
                          className="bg-surface-container-low rounded-lg p-3 flex flex-col gap-2"
                        >
                          <div>
                            <p className="font-label-md text-label-md text-on-surface font-semibold">
                              {partner.name}
                            </p>
                            <p className="font-body-sm text-body-sm text-secondary">
                              {ROLE_LABELS[partner.role]} · {partner.email}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDecision(partner.uid, 'approved')}
                              className="flex-1 py-1.5 rounded-md bg-primary text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecision(partner.uid, 'rejected')}
                              className="flex-1 py-1.5 rounded-md bg-surface-container text-error font-label-sm text-label-sm font-semibold cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Saved Sanctuaries */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-headline-sm text-headline-sm text-primary font-semibold">
                Saved Sanctuaries (<span className="tabular-nums">{wishlistItems.length}</span>)
              </h4>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('destinations');
                }}
                className="font-label-sm text-label-sm text-primary hover:underline cursor-pointer"
              >
                Browse All
              </button>
            </div>
            {wishlistItems.length === 0 ? (
              <p className="font-body-sm text-body-sm text-on-surface-variant bg-surface-container-low rounded-lg p-4">
                Tap the heart icon on any destination or eco-resort to bookmark it here.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {wishlistItems.map((dest) => (
                  <div
                    key={dest.id}
                    className="flex items-center gap-3 bg-surface-container-lowest p-2.5 rounded-lg shadow-sm"
                  >
                    <SafeImage
                      src={dest.image}
                      alt={dest.name}
                      className="w-12 h-12 rounded object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-label-md text-label-md text-primary font-semibold truncate">
                        {dest.name}
                      </p>
                      <p className="font-body-sm text-body-sm text-secondary truncate">
                        {dest.district} · {dest.bestSeason}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved AI Itineraries */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-headline-sm text-headline-sm text-primary font-semibold">
                Saved AI Itineraries (
                <span className="tabular-nums">{savedItineraries.length}</span>)
              </h4>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('ai-trip-planner');
                }}
                className="font-label-sm text-label-sm text-primary hover:underline cursor-pointer"
              >
                Open Planner
              </button>
            </div>
            {savedItineraries.length === 0 ? (
              <p className="font-body-sm text-body-sm text-on-surface-variant bg-surface-container-low rounded-lg p-4">
                Use &ldquo;Save to Profile&rdquo; inside the AI Trip Planner to store custom
                expeditions.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {savedItineraries.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => {
                      onLoadItinerary(plan);
                      onClose();
                    }}
                    className="text-left bg-surface-container-lowest p-3 rounded-lg shadow-sm hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    <p className="font-label-md text-label-md text-primary font-bold">
                      {plan.title}
                    </p>
                    <p className="font-body-sm text-body-sm text-secondary mt-0.5 tabular-nums">
                      {plan.days.length} Days · {formatPrice(plan.totalCostBdt, currency)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Live Reservations */}
          {recentBookings.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-headline-sm text-headline-sm text-primary font-semibold">
                  Reservations (<span className="tabular-nums">{recentBookings.length}</span>)
                </h4>
                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('dashboard');
                    }}
                    className="font-label-sm text-label-sm text-primary hover:underline cursor-pointer"
                  >
                    Manage All
                  </button>
                )}
              </div>
              <ul className="flex flex-col gap-2">
                {recentBookings.slice(0, 6).map((b) => (
                  <li
                    key={b.id}
                    className="bg-surface-container-lowest p-3 rounded-lg shadow-sm flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-label-md text-label-md text-primary font-semibold truncate">
                        {b.targetTitle}
                      </p>
                      <p className="font-body-sm text-body-sm text-secondary tabular-nums mt-0.5">
                        {b.refCode} · {b.checkInDate} · {formatPrice(b.totalBdt, currency)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded font-label-sm text-label-sm font-semibold capitalize ${
                          b.status === 'confirmed'
                            ? 'bg-primary-fixed text-primary'
                            : b.status === 'completed'
                              ? 'bg-secondary-container text-primary'
                              : b.status === 'cancelled'
                                ? 'bg-error-container text-on-error-container'
                                : 'bg-tertiary-fixed/50 text-tertiary'
                        }`}
                      >
                        {b.status}
                      </span>
                      <span className="font-label-sm text-[11px] text-secondary capitalize">
                        {b.paymentStatus === 'paid'
                          ? 'Paid'
                          : b.paymentStatus === 'verifying'
                            ? 'Verifying TrxID'
                            : b.paymentStatus === 'refunded'
                              ? 'Refunded'
                              : 'Unpaid'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
