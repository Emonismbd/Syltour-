import React, { useState } from 'react';
import { createBookingInDb } from '../lib/syltourDb';
import {
  BookingRecord,
  BookingTarget,
  CurrencyCode,
  PaymentMethod,
  PaymentSettings,
  UserProfile,
} from '../types/syltour';
import { fetchJsonWithRetry } from '../utils/api';
import { formatPrice } from '../utils/format';
import { SafeImage } from './SafeImage';

interface BookingModalProps {
  target: BookingTarget | null;
  currency: CurrencyCode;
  user: UserProfile | null;
  paymentSettings: PaymentSettings;
  onClose: () => void;
  onRequireAuth: () => void;
  onConfirm: (booking: BookingRecord) => void;
  onOpenReceipt?: (booking: BookingRecord) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  target,
  currency,
  user,
  paymentSettings,
  onClose,
  onRequireAuth,
  onConfirm,
  onOpenReceipt,
}) => {
  const paymentOptions = React.useMemo(() => {
    const list: {
      id: PaymentMethod;
      label: string;
      subtitle: string;
      badge: string;
    }[] = [];
    if (paymentSettings.bkashEnabled) {
      list.push({
        id: 'bkash',
        label: 'bKash Payment',
        subtitle: `Send to ${paymentSettings.bkashAccountType} ${paymentSettings.bkashNumber} & enter TrxID`,
        badge: 'Instant MFS',
      });
    }
    if (paymentSettings.nagadEnabled) {
      list.push({
        id: 'nagad',
        label: 'Nagad Payment',
        subtitle: `Send to ${paymentSettings.nagadAccountType} ${paymentSettings.nagadNumber} & enter TrxID`,
        badge: 'Instant MFS',
      });
    }
    if (paymentSettings.cardGatewayEnabled) {
      list.push({
        id: 'card',
        label: 'Card / SSLCommerz',
        subtitle: 'Visa, Mastercard, Amex & NexusPay Gateway',
        badge: 'Online Gateway',
      });
    }
    if (paymentSettings.payOnArrivalEnabled || list.length === 0) {
      list.push({
        id: 'pay_on_arrival',
        label: 'Pay on Arrival',
        subtitle: 'Zero upfront charge • Pay host or guide directly',
        badge: 'Flexible Hold',
      });
    }
    return list;
  }, [paymentSettings]);

  const demoSandboxEnabled = paymentSettings.demoSandboxEnabled !== false;
  const [step, setStep] = useState<'details' | 'payment' | 'mfs_gateway'>('details');
  const [mfsManualMode, setMfsManualMode] = useState(false);
  const [gatewayStage, setGatewayStage] = useState<'number' | 'otp' | 'pin'>('number');
  const [walletPhone, setWalletPhone] = useState(
    () => (user?.phone || '').replace(/[^0-9]/g, '').slice(-11) || '01712345678'
  );
  const [walletOtp, setWalletOtp] = useState('');
  const [walletPin, setWalletPin] = useState('');

  const [guestName, setGuestName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [checkIn, setCheckIn] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [nightsOrDays, setNightsOrDays] = useState(2);
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    () => paymentOptions[0]?.id || 'pay_on_arrival'
  );
  const [transactionId, setTransactionId] = useState('');
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (!paymentOptions.some((opt) => opt.id === paymentMethod)) {
      setPaymentMethod(paymentOptions[0]?.id || 'pay_on_arrival');
    }
  }, [paymentOptions, paymentMethod]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  if (!target) return null;

  const isMultipliable = target.type === 'stay' || target.type === 'guide';
  const totalBdt = isMultipliable ? target.priceBdt * nightsOrDays : target.priceBdt;
  const ecoFundBdt = Math.round(totalBdt * 0.01);

  const handleContinueToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!guestName.trim() || !email.trim().includes('@') || phone.trim().length < 5) {
      setError('Please provide your full name, valid email, and contact number (min 5 digits).');
      return;
    }
    setError(null);
    setStep('payment');
  };

  const commitBookingRecord = async (resolvedTrxId: string, isDemoSandbox = false) => {
    if (!user) {
      onRequireAuth();
      return;
    }

    setError(null);
    setGatewayNotice(null);
    setSubmitting(true);

    try {
      const record = await createBookingInDb({
        userId: user.uid,
        partnerId: target.partnerId,
        targetType: target.type,
        targetId: target.targetId || target.title,
        targetTitle: target.title,
        targetSubtitle: target.subtitle,
        targetImage: target.image || '',
        guestName: guestName.trim(),
        guestEmail: email.trim(),
        guestPhone: phone.trim(),
        checkInDate: checkIn,
        nightsOrDays: isMultipliable ? nightsOrDays : 1,
        totalBdt,
        ecoFundBdt,
        notes: isDemoSandbox
          ? [notes.trim(), `[Demo Sandbox ${paymentMethod.toUpperCase()} Gateway]`]
              .filter(Boolean)
              .join(' · ')
          : notes.trim(),
        paymentMethod,
        paymentStatus:
          paymentMethod === 'bkash' || paymentMethod === 'nagad' ? 'verifying' : 'unpaid',
        transactionId:
          paymentMethod === 'bkash' || paymentMethod === 'nagad' ? resolvedTrxId : '',
      });

      if (paymentMethod === 'card') {
        try {
          const gwData = await fetchJsonWithRetry<{
            configured?: boolean;
            gatewayUrl?: string;
            message?: string;
          }>(
            '/api/payments/sslcommerz/init',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                bookingId: record.id,
                amountBdt: totalBdt,
                customerName: guestName.trim(),
                customerEmail: email.trim(),
                customerPhone: phone.trim(),
                productName: target.title,
              }),
            },
            {
              retries: 1,
              retryDelayMs: 1000,
              fallbackError: 'Payment gateway is temporarily unavailable.',
            }
          );

          if (gwData.configured && gwData.gatewayUrl) {
            onConfirm(record);
            window.location.assign(gwData.gatewayUrl);
            return;
          }
          if (gwData.message) {
            setGatewayNotice(gwData.message);
          }
        } catch {
          setGatewayNotice(
            'Reservation saved as Unpaid. You can complete payment via bKash/Nagad from your Workspace anytime.'
          );
        }
      }

      if (isDemoSandbox) {
        setGatewayNotice(
          `Demo Sandbox ${paymentMethod === 'bkash' ? 'bKash' : 'Nagad'} checkout completed automatically with reference TrxID ${resolvedTrxId}.`
        );
      }

      setConfirmedBooking(record);
      onConfirm(record);
    } catch {
      setError('Unable to record reservation in cloud database. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalizeBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }

    const isMfs = paymentMethod === 'bkash' || paymentMethod === 'nagad';
    if (isMfs && demoSandboxEnabled && !mfsManualMode) {
      setError(null);
      setGatewayStage('number');
      setWalletOtp('');
      setWalletPin('');
      setStep('mfs_gateway');
      return;
    }

    const cleanTrx = transactionId.trim();
    if (isMfs && cleanTrx.length < 6) {
      setError(
        `Please enter your ${paymentMethod === 'bkash' ? 'bKash' : 'Nagad'} Transaction ID (at least 6 characters).`
      );
      return;
    }

    await commitBookingRecord(cleanTrx, false);
  };

  const handleMfsGatewayNext = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (gatewayStage === 'number') {
      const digits = walletPhone.replace(/[^0-9]/g, '');
      if (digits.length < 11) {
        setError('Please enter a valid 11-digit mobile wallet number (e.g. 01712345678).');
        return;
      }
      setGatewayStage('otp');
      return;
    }

    if (gatewayStage === 'otp') {
      if (walletOtp.trim().length < 4) {
        setError('Enter the 6-digit demo OTP (e.g. 123456).');
        return;
      }
      setGatewayStage('pin');
      return;
    }

    if (walletPin.trim().length < 4) {
      setError('Enter your 4 or 5 digit demo wallet PIN (e.g. 12345).');
      return;
    }

    setSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 650));
    const prefix = paymentMethod === 'bkash' ? 'DEMO-BK' : 'DEMO-NG';
    const generatedTrx = `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    await commitBookingRecord(generatedTrx, true);
  };

  const isMfsGatewayStep = !confirmedBooking && step === 'mfs_gateway';
  const isBkashGateway = paymentMethod === 'bkash';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Reserve ${target.title}`}
    >
      <div className="bg-surface-container-lowest rounded-xl shadow-2xl max-w-lg w-full overflow-hidden max-h-[90vh] flex flex-col">
        <div
          className={`flex items-center justify-between px-6 py-4 text-white transition-colors ${
            isMfsGatewayStep
              ? isBkashGateway
                ? 'bg-[#E2136E]'
                : 'bg-[#EC1D24]'
              : 'bg-primary text-on-primary'
          }`}
        >
          <div>
            <span className="font-label-sm text-label-sm text-white/85 uppercase tracking-wider">
              {confirmedBooking
                ? 'SylTour Live Reservation'
                : step === 'details'
                  ? 'Step 1 of 2 · Guest Details'
                  : step === 'mfs_gateway'
                    ? `${isBkashGateway ? 'bKash' : 'Nagad'} Online Checkout · Demo Sandbox`
                    : 'Step 2 of 2 · Payment Checkout'}
            </span>
            <h3 className="font-headline-sm text-headline-sm text-white font-semibold">
              {confirmedBooking
                ? 'Reservation Logged'
                : step === 'mfs_gateway'
                  ? `${isBkashGateway ? 'bKash' : 'Nagad'} Secured Payment`
                  : target.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          {confirmedBooking ? (
            <div className="flex flex-col items-center text-center gap-4 py-3">
              <div className="w-14 h-14 rounded-full bg-primary-fixed text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[32px]">verified</span>
              </div>
              <div>
                <p className="font-label-sm text-label-sm text-secondary uppercase tracking-wider">
                  Live Reference Code
                </p>
                <p className="font-headline-md text-headline-md text-primary font-bold tabular-nums mt-1">
                  {confirmedBooking.refCode}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap justify-center">
                <span className="px-2.5 py-1 rounded bg-surface-container text-primary font-label-sm text-label-sm font-semibold uppercase">
                  {confirmedBooking.paymentMethod.replace(/_/g, ' ')}
                </span>
                <span
                  className={`px-2.5 py-1 rounded font-label-sm text-label-sm font-semibold capitalize ${
                    confirmedBooking.paymentStatus === 'verifying'
                      ? 'bg-tertiary-fixed/60 text-tertiary'
                      : 'bg-surface-container-high text-secondary'
                  }`}
                >
                  Payment: {confirmedBooking.paymentStatus === 'verifying' ? 'Verifying TrxID' : 'Unpaid Hold'}
                </span>
                {confirmedBooking.transactionId && (
                  <span className="px-2.5 py-1 rounded bg-primary-fixed/50 text-primary font-mono text-xs font-semibold">
                    TrxID: {confirmedBooking.transactionId}
                  </span>
                )}
              </div>
              <p className="font-body-md text-body-md text-on-surface-variant max-w-sm">
                Thank you, <strong>{confirmedBooking.guestName}</strong>. Your reservation for{' '}
                <strong>{confirmedBooking.targetTitle}</strong> (
                {formatPrice(confirmedBooking.totalBdt, currency)}) is saved in your Workspace.
              </p>
              {gatewayNotice && (
                <div className="w-full bg-tertiary-fixed/40 border border-tertiary/25 rounded-lg p-3 text-left font-body-sm text-body-sm text-primary">
                  {gatewayNotice}
                </div>
              )}
              <div className="w-full bg-surface-container-low rounded-lg p-3 text-left font-body-sm text-body-sm text-on-surface-variant">
                1% Conservation Contribution ({formatPrice(confirmedBooking.ecoFundBdt, currency)})
                allocated to Tanguar Haor wetland &amp; Khasi community education.
              </div>
              <div className="w-full flex flex-col sm:flex-row items-stretch gap-2.5">
                {onOpenReceipt && (
                  <button
                    type="button"
                    onClick={() => {
                      const bk = confirmedBooking;
                      onClose();
                      onOpenReceipt(bk);
                    }}
                    className="flex-1 py-3 px-4 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md text-label-md font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                    View Printable Receipt
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 px-4 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : step === 'details' ? (
            <form onSubmit={handleContinueToPayment} className="flex flex-col gap-4">
              {target.image && (
                <div className="flex items-center gap-3 bg-surface-container-low p-3 rounded-lg">
                  <SafeImage
                    src={target.image}
                    alt={target.title}
                    className="w-16 h-16 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-label-md text-label-md text-primary font-bold truncate">
                      {target.title}
                    </p>
                    <p className="font-body-sm text-body-sm text-on-surface-variant truncate">
                      {target.subtitle}
                    </p>
                    <p className="font-label-sm text-label-sm text-tertiary font-semibold tabular-nums mt-0.5">
                      {formatPrice(target.priceBdt, currency)} {target.unitLabel}
                    </p>
                  </div>
                </div>
              )}

              {!user && (
                <div className="rounded-lg bg-tertiary-fixed/40 border border-tertiary/30 p-3.5 flex flex-col gap-2">
                  <p className="font-body-sm text-body-sm text-primary">
                    Sign in with your SylTour account to save this booking directly to Cloud
                    Firestore and track live host confirmation.
                  </p>
                  <button
                    type="button"
                    onClick={onRequireAuth}
                    className="w-fit px-4 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold cursor-pointer"
                  >
                    Sign In to Continue
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-label-sm text-label-sm text-secondary mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g. Nadia Karim"
                    className="w-full bg-surface-container-low rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block font-label-sm text-label-sm text-secondary mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+880 17XX-XXXXXX"
                    className="w-full bg-surface-container-low rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-label-sm text-label-sm text-secondary mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-surface-container-low rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block font-label-sm text-label-sm text-secondary mb-1">
                    Arrival Date
                  </label>
                  <input
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full bg-surface-container-low rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>

              {isMultipliable && (
                <div>
                  <label className="block font-label-sm text-label-sm text-secondary mb-1">
                    Duration ({target.type === 'stay' ? 'Nights' : 'Days'})
                  </label>
                  <div className="flex items-center gap-3 bg-surface-container-low rounded-lg px-3 py-2 w-fit">
                    <button
                      type="button"
                      onClick={() => setNightsOrDays((n) => Math.max(1, n - 1))}
                      className="w-7 h-7 rounded bg-surface-container-lowest text-primary font-bold flex items-center justify-center cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-label-lg text-label-lg text-primary font-bold tabular-nums w-8 text-center">
                      {nightsOrDays}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNightsOrDays((n) => Math.min(14, n + 1))}
                      className="w-7 h-7 rounded bg-surface-container-lowest text-primary font-bold flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-label-sm text-label-sm text-secondary mb-1">
                  Special Requests (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Osmani Airport pickup, vegetarian meals, birding binoculars..."
                  className="w-full bg-surface-container-low rounded-lg px-3 py-2 font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="bg-surface-container rounded-lg p-3 flex items-center justify-between">
                <div>
                  <span className="font-label-sm text-label-sm text-secondary block">
                    Total Guaranteed Estimate
                  </span>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Zero booking fees • Free 48h cancellation
                  </span>
                </div>
                <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums">
                  {formatPrice(totalBdt, currency)}
                </span>
              </div>

              {error && (
                <p className="font-body-sm text-body-sm text-error bg-error-container px-3 py-2 rounded-lg">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md hover:bg-surface-container-high cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold shadow-sm cursor-pointer"
                >
                  {user ? 'Continue to Payment' : 'Sign In & Continue'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleFinalizeBooking} className="flex flex-col gap-4">
              <div className="bg-surface-container-low rounded-lg p-3.5 flex items-center justify-between">
                <div>
                  <span className="font-label-sm text-label-sm text-secondary block">
                    Payable Total ({guestName})
                  </span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Check-in: {checkIn}
                  </span>
                </div>
                <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums">
                  {formatPrice(totalBdt, currency)}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <span className="font-label-sm text-label-sm text-secondary uppercase tracking-wider font-semibold">
                  Select Payment Method
                </span>
                {paymentOptions.map((opt) => {
                  const active = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(opt.id);
                        setError(null);
                      }}
                      className={`p-3 rounded-xl text-left border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        active
                          ? 'bg-primary-fixed/40 border-primary shadow-xs'
                          : 'bg-surface-container-low border-transparent hover:bg-surface-container'
                      }`}
                    >
                      <div>
                        <p className="font-label-md text-label-md text-primary font-bold">
                          {opt.label}
                        </p>
                        <p className="font-body-sm text-body-sm text-secondary">{opt.subtitle}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-semibold shrink-0 ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-lowest text-secondary'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(paymentMethod === 'bkash' || paymentMethod === 'nagad') && (
                <div className="bg-surface-container-low rounded-xl p-4 flex flex-col gap-3 border border-outline-variant/30">
                  {demoSandboxEnabled && !mfsManualMode ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label-md text-label-md text-primary font-bold">
                          Interactive {paymentMethod === 'bkash' ? 'bKash' : 'Nagad'} Online Checkout
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-tertiary">
                          Demo Sandbox
                        </span>
                      </div>
                      <p className="font-body-sm text-body-sm text-on-surface-variant">
                        No manual TrxID required. Click below to open the{' '}
                        {paymentMethod === 'bkash' ? 'bKash' : 'Nagad'} Demo Gateway and simulate OTP
                        &amp; PIN confirmation for{' '}
                        <strong className="text-primary">{formatPrice(totalBdt, currency)}</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setMfsManualMode(true);
                          setError(null);
                        }}
                        className="self-start font-label-sm text-xs text-secondary underline hover:text-primary cursor-pointer"
                      >
                        Already transferred manually? Enter TrxID instead
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label-sm text-label-sm text-primary font-bold">
                          Manual Wallet Transfer
                        </span>
                        {demoSandboxEnabled && (
                          <button
                            type="button"
                            onClick={() => {
                              setMfsManualMode(false);
                              setError(null);
                            }}
                            className="font-label-sm text-xs text-primary underline cursor-pointer"
                          >
                            Switch to Demo Gateway
                          </button>
                        )}
                      </div>
                      <p className="font-body-sm text-body-sm text-on-surface">
                        Send <strong>{formatPrice(totalBdt, currency)}</strong> via{' '}
                        <strong>{paymentMethod === 'bkash' ? 'bKash' : 'Nagad'}</strong> (
                        {paymentMethod === 'bkash'
                          ? paymentSettings.bkashAccountType
                          : paymentSettings.nagadAccountType}
                        ) to{' '}
                        <strong className="font-mono text-primary select-all">
                          {paymentMethod === 'bkash'
                            ? paymentSettings.bkashNumber
                            : paymentSettings.nagadNumber}
                        </strong>
                        , then enter your Transaction ID below for host verification.
                      </p>
                      {paymentSettings.paymentInstructions && (
                        <p className="font-body-sm text-xs text-secondary">
                          {paymentSettings.paymentInstructions}
                        </p>
                      )}
                      <div>
                        <label className="block font-label-sm text-label-sm text-secondary mb-1">
                          Transaction ID (TrxID)
                        </label>
                        <input
                          type="text"
                          value={transactionId}
                          onChange={(e) => setTransactionId(e.target.value)}
                          placeholder="e.g. BKX892014L"
                          maxLength={64}
                          className="w-full bg-surface-container-lowest rounded-lg px-3 py-2 font-mono text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {paymentMethod === 'card' && (
                <div className="bg-surface-container-low rounded-xl p-3.5 font-body-sm text-body-sm text-on-surface-variant">
                  Clicking &ldquo;Complete Reservation&rdquo; records your booking and initializes an
                  SSLCommerz Card/MFS checkout session when merchant credentials are active.
                </div>
              )}

              {error && (
                <p className="font-body-sm text-body-sm text-error bg-error-container px-3 py-2 rounded-lg">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('details');
                    setError(null);
                  }}
                  className="px-4 py-2.5 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md hover:bg-surface-container-high cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-6 py-2.5 rounded-lg font-label-md text-label-md font-semibold shadow-sm cursor-pointer disabled:opacity-60 text-white ${
                    (paymentMethod === 'bkash' || paymentMethod === 'nagad') &&
                    demoSandboxEnabled &&
                    !mfsManualMode
                      ? paymentMethod === 'bkash'
                        ? 'bg-[#E2136E] hover:bg-[#c81060]'
                        : 'bg-[#EC1D24] hover:bg-[#d1171e]'
                      : 'bg-tertiary-container hover:bg-tertiary text-on-tertiary'
                  }`}
                >
                  {submitting
                    ? 'Processing...'
                    : (paymentMethod === 'bkash' || paymentMethod === 'nagad') &&
                        demoSandboxEnabled &&
                        !mfsManualMode
                      ? `Pay with ${paymentMethod === 'bkash' ? 'bKash' : 'Nagad'} (Demo)`
                      : 'Complete Reservation'}
                </button>
              </div>
            </form>
          )}

          {!confirmedBooking && step === 'mfs_gateway' && (
            <form onSubmit={handleMfsGatewayNext} className="flex flex-col gap-4">
              <div
                className={`rounded-xl p-4 border flex items-center justify-between gap-3 ${
                  isBkashGateway
                    ? 'bg-[#FFF0F6] border-[#E2136E]/25'
                    : 'bg-[#FFF4ED] border-[#EC1D24]/25'
                }`}
              >
                <div>
                  <span className="font-label-sm text-[11px] font-bold uppercase tracking-wider text-secondary block">
                    SylTour Eco-Tourism · {isBkashGateway ? 'bKash' : 'Nagad'} Merchant
                  </span>
                  <span className="font-mono text-xs text-primary font-semibold">
                    Receiving Wallet:{' '}
                    {isBkashGateway ? paymentSettings.bkashNumber : paymentSettings.nagadNumber}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-label-sm text-[11px] text-secondary block">Amount</span>
                  <span className="font-headline-sm text-headline-sm font-bold text-primary tabular-nums">
                    {formatPrice(totalBdt, currency)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-semibold text-secondary px-1">
                <span className={gatewayStage === 'number' ? 'text-primary font-bold' : ''}>
                  1. Wallet Number
                </span>
                <span>→</span>
                <span className={gatewayStage === 'otp' ? 'text-primary font-bold' : ''}>
                  2. Demo OTP
                </span>
                <span>→</span>
                <span className={gatewayStage === 'pin' ? 'text-primary font-bold' : ''}>
                  3. Confirm PIN
                </span>
              </div>

              {gatewayStage === 'number' && (
                <div className="bg-surface-container-low rounded-xl p-4 flex flex-col gap-2.5 border border-outline-variant/25">
                  <label className="font-label-md text-label-md text-primary font-semibold">
                    Your {isBkashGateway ? 'bKash' : 'Nagad'} Account Number
                  </label>
                  <input
                    type="tel"
                    value={walletPhone}
                    onChange={(e) => setWalletPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    maxLength={14}
                    className="w-full bg-surface-container-lowest border border-outline-variant/40 rounded-lg px-3.5 py-2.5 font-mono text-base text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                  />
                  <div className="flex items-center justify-between gap-2 text-xs text-secondary">
                    <span>Demo Sandbox accepts any 11-digit 01XXXXXXXXX number.</span>
                    <button
                      type="button"
                      onClick={() => setWalletPhone('01712345678')}
                      className="text-primary font-semibold underline cursor-pointer shrink-0"
                    >
                      Use Demo
                    </button>
                  </div>
                </div>
              )}

              {gatewayStage === 'otp' && (
                <div className="bg-surface-container-low rounded-xl p-4 flex flex-col gap-2.5 border border-outline-variant/25">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-label-md text-label-md text-primary font-semibold">
                      Enter Verification OTP
                    </label>
                    <button
                      type="button"
                      onClick={() => setWalletOtp('123456')}
                      className="text-xs font-semibold text-primary underline cursor-pointer"
                    >
                      Auto-fill 123456
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={walletOtp}
                    onChange={(e) => setWalletOtp(e.target.value)}
                    placeholder="6-digit OTP (e.g. 123456)"
                    maxLength={6}
                    className="w-full bg-surface-container-lowest border border-outline-variant/40 rounded-lg px-3.5 py-2.5 font-mono text-base tracking-widest text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                  />
                  <span className="text-xs text-secondary">
                    Demo verification code for {walletPhone}: <strong>123456</strong>
                  </span>
                </div>
              )}

              {gatewayStage === 'pin' && (
                <div className="bg-surface-container-low rounded-xl p-4 flex flex-col gap-2.5 border border-outline-variant/25">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-label-md text-label-md text-primary font-semibold">
                      Enter {isBkashGateway ? 'bKash' : 'Nagad'} PIN (Demo)
                    </label>
                    <button
                      type="button"
                      onClick={() => setWalletPin('12345')}
                      className="text-xs font-semibold text-primary underline cursor-pointer"
                    >
                      Auto-fill Demo PIN
                    </button>
                  </div>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={walletPin}
                    onChange={(e) => setWalletPin(e.target.value)}
                    placeholder="•••••"
                    maxLength={6}
                    className="w-full bg-surface-container-lowest border border-outline-variant/40 rounded-lg px-3.5 py-2.5 font-mono text-base tracking-widest text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                  />
                  <span className="text-xs text-secondary">
                    No real funds will be charged. A verified demo TrxID will be generated automatically.
                  </span>
                </div>
              )}

              {error && (
                <p className="font-body-sm text-body-sm text-error bg-error-container px-3 py-2 rounded-lg">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setError(null);
                    if (gatewayStage === 'pin') setGatewayStage('otp');
                    else if (gatewayStage === 'otp') setGatewayStage('number');
                    else setStep('payment');
                  }}
                  className="px-4 py-2.5 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md hover:bg-surface-container-high cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-6 py-2.5 rounded-lg font-label-md text-label-md font-semibold shadow-sm cursor-pointer disabled:opacity-60 text-white ${
                    isBkashGateway
                      ? 'bg-[#E2136E] hover:bg-[#c81060]'
                      : 'bg-[#EC1D24] hover:bg-[#d1171e]'
                  }`}
                >
                  {submitting
                    ? 'Authorizing...'
                    : gatewayStage === 'pin'
                      ? `Confirm ${formatPrice(totalBdt, currency)}`
                      : 'Proceed'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
