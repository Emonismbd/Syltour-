import React from 'react';
import { BookingRecord, CurrencyCode } from '../types/syltour';
import { formatPrice } from '../utils/format';
import { SylTourLogo } from './SylTourLogo';

interface BookingReceiptModalProps {
  booking: BookingRecord | null;
  currency: CurrencyCode;
  onClose: () => void;
}

const PAYMENT_METHOD_NAMES: Record<BookingRecord['paymentMethod'], string> = {
  bkash: 'bKash MFS',
  nagad: 'Nagad MFS',
  card: 'Card / SSLCommerz',
  pay_on_arrival: 'Pay on Arrival',
};

const BOOKING_STATUS_LABEL: Record<BookingRecord['status'], string> = {
  pending: 'Pending Confirmation',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const PAYMENT_STATUS_LABEL: Record<BookingRecord['paymentStatus'], string> = {
  paid: 'Verified & Paid',
  verifying: 'Verifying TrxID',
  unpaid: 'Unpaid Hold',
  refunded: 'Refunded',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const BookingReceiptModal: React.FC<BookingReceiptModalProps> = ({
  booking,
  currency,
  onClose,
}) => {
  if (!booking) return null;

  const baseExperienceBdt = Math.max(0, booking.totalBdt - (booking.ecoFundBdt || 0));
  const balanceDueBdt =
    booking.paymentStatus === 'paid'
      ? 0
      : booking.paymentStatus === 'refunded'
        ? 0
        : Math.max(0, booking.totalBdt - (booking.paidBdt || 0));

  const issuedDate = booking.createdAtMs
    ? new Date(booking.createdAtMs).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtmlVoucher = () => {
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>SylTour Eco-Voucher · ${escapeHtml(booking.refCode)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f4fbf6; color: #161d1a; margin: 0; padding: 32px 16px; }
    .voucher { max-width: 720px; margin: 0 auto; background: #ffffff; border: 1px solid #c1c8c3; border-radius: 14px; overflow: hidden; }
    .head { background: #0a3427; color: #ffffff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; }
    .head h1 { margin: 0; font-size: 22px; letter-spacing: -0.01em; }
    .head p { margin: 4px 0 0; font-size: 12px; color: #c1ecd9; text-transform: uppercase; letter-spacing: 0.08em; }
    .ref { text-align: right; font-family: monospace; font-size: 15px; font-weight: 700; }
    .body { padding: 26px 28px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .box { background: #eef5f0; padding: 14px 16px; border-radius: 10px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #576159; font-weight: 600; margin-bottom: 4px; }
    .val { font-size: 14px; font-weight: 600; color: #0a3427; }
    .sub { font-size: 12px; color: #576159; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #dde4df; font-size: 13px; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    tr.total td { font-weight: 700; font-size: 15px; color: #0a3427; border-top: 2px solid #0a3427; border-bottom: none; }
    .eco { margin-top: 18px; background: #f4fbf6; border: 1px solid #a6d0bd; border-radius: 10px; padding: 12px 14px; font-size: 12px; color: #244b3d; }
    .foot { margin-top: 18px; font-size: 11px; color: #576159; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="voucher">
    <div class="head">
      <div>
        <h1>SylTour · Eco-Reservation Voucher</h1>
        <p>Greater Sylhet Conservation &amp; Travel Concierge</p>
      </div>
      <div class="ref">
        <div>${escapeHtml(booking.refCode)}</div>
        <div style="font-size:11px;font-weight:400;margin-top:4px;">Issued: ${escapeHtml(issuedDate)}</div>
      </div>
    </div>
    <div class="body">
      <div class="grid">
        <div class="box">
          <div class="label">Guest Information</div>
          <div class="val">${escapeHtml(booking.guestName)}</div>
          <div class="sub">${escapeHtml(booking.guestEmail)}</div>
          <div class="sub">${escapeHtml(booking.guestPhone)}</div>
        </div>
        <div class="box">
          <div class="label">Reservation Status &amp; Payment</div>
          <div class="val">${escapeHtml(BOOKING_STATUS_LABEL[booking.status])} · ${escapeHtml(PAYMENT_STATUS_LABEL[booking.paymentStatus])}</div>
          <div class="sub">Method: ${escapeHtml(PAYMENT_METHOD_NAMES[booking.paymentMethod])}</div>
          ${booking.transactionId ? `<div class="sub">TrxID: <strong>${escapeHtml(booking.transactionId)}</strong></div>` : ''}
        </div>
      </div>
      <div class="box" style="margin-bottom:18px;">
        <div class="label">Reserved Experience</div>
        <div class="val">${escapeHtml(booking.targetTitle)}</div>
        <div class="sub">${escapeHtml(booking.targetSubtitle)}</div>
        <div class="sub">Check-in: ${escapeHtml(booking.checkInDate)} · Quantity: ${booking.nightsOrDays} ${booking.targetType === 'stay' ? 'night(s)' : 'unit(s)'}</div>
      </div>
      <table>
        <thead>
          <tr><th>Description</th><th class="num">Amount</th></tr>
        </thead>
        <tbody>
          <tr><td>Base Reservation Subtotal</td><td class="num">${escapeHtml(formatPrice(baseExperienceBdt, currency))}</td></tr>
          <tr><td>Greater Sylhet Conservation Eco-Fund (1%)</td><td class="num">${escapeHtml(formatPrice(booking.ecoFundBdt || 0, currency))}</td></tr>
          <tr class="total"><td>Total Amount</td><td class="num">${escapeHtml(formatPrice(booking.totalBdt, currency))}</td></tr>
          <tr><td>Amount Paid</td><td class="num">${escapeHtml(formatPrice(booking.paidBdt || 0, currency))}</td></tr>
          <tr><td>Balance Due</td><td class="num">${escapeHtml(formatPrice(balanceDueBdt, currency))}</td></tr>
        </tbody>
      </table>
      <div class="eco">
        <strong>SylTour Eco-Charter Pledge:</strong> Your reservation directly supports local licensed naturalists and wetland conservation in Tanguar Haor &amp; Lawachara. Please carry a reusable bottle and respect community quiet hours.
      </div>
      <div class="foot">
        <span>SylTour Official Digital Receipt</span>
        <span>Ref: ${escapeHtml(booking.refCode)}</span>
      </div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SylTour-Receipt-${booking.refCode}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      id="booking-receipt-overlay"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 print:static print:inset-auto print:bg-white print:backdrop-blur-none print:p-0 print:block"
      role="dialog"
      aria-modal="true"
      aria-label={`Receipt for ${booking.refCode}`}
    >
      <div className="bg-surface-container-lowest rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden print:shadow-none print:rounded-none print:max-w-none print:max-h-none print:overflow-visible">
        {/* Top Action Bar (hidden when printing) */}
        <div className="px-6 py-4 bg-surface-container-low border-b border-outline-variant/30 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-primary text-[20px]">
              receipt_long
            </span>
            <h2 className="font-headline-sm text-base text-primary font-semibold truncate">
              Eco-Reservation Voucher · {booking.refCode}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadHtmlVoucher}
              className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-sm text-label-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              Download Copy
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-sm text-label-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]">print</span>
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-container-high text-primary flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div
          id="printable-booking-receipt"
          className="p-6 sm:p-8 overflow-y-auto print:p-6 print:overflow-visible bg-white text-on-surface"
        >
          {/* Brand Letterhead */}
          <div className="bg-primary text-on-primary rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <SylTourLogo variant="light" size={38} />
              <div>
                <h3 className="font-headline-md text-xl font-bold text-white leading-tight">
                  SylTour Eco-Voucher
                </h3>
                <p className="font-label-sm text-[11px] uppercase tracking-widest text-primary-fixed">
                  Greater Sylhet Sustainable Travel Registry
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <span className="font-label-sm text-[11px] uppercase tracking-wider text-primary-fixed/85 block">
                Booking Reference
              </span>
              <span className="font-mono text-lg font-bold text-white tracking-wide tabular-nums">
                {booking.refCode}
              </span>
              <span className="block text-[11px] text-primary-fixed/85 mt-0.5 tabular-nums">
                Issued: {issuedDate}
              </span>
            </div>
          </div>

          {/* Status Strip */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-outline-variant/30">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 rounded bg-surface-container text-primary font-label-sm text-xs font-semibold">
                Booking: {BOOKING_STATUS_LABEL[booking.status]}
              </span>
              <span
                className={`px-2.5 py-1 rounded font-label-sm text-xs font-semibold ${
                  booking.paymentStatus === 'paid'
                    ? 'bg-[#DCE6DC] text-[#18372D]'
                    : booking.paymentStatus === 'verifying'
                      ? 'bg-[#F5E8DC] text-[#8B5A2B]'
                      : booking.paymentStatus === 'refunded'
                        ? 'bg-[#F9E4E4] text-[#9E2A2B]'
                        : 'bg-surface-container-high text-secondary'
                }`}
              >
                Payment: {PAYMENT_STATUS_LABEL[booking.paymentStatus]}
              </span>
            </div>
            {booking.transactionId && (
              <span className="font-mono text-xs bg-primary-fixed/40 text-primary px-2.5 py-1 rounded font-semibold">
                TrxID: {booking.transactionId}
              </span>
            )}
          </div>

          {/* Guest & Payment Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/20">
              <span className="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold block mb-1">
                Guest Details
              </span>
              <p className="font-headline-sm text-base font-semibold text-primary">
                {booking.guestName}
              </p>
              <p className="font-body-sm text-xs text-secondary mt-0.5">
                {booking.guestEmail}
              </p>
              <p className="font-body-sm text-xs text-secondary tabular-nums mt-0.5">
                {booking.guestPhone}
              </p>
            </div>

            <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/20">
              <span className="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold block mb-1">
                Payment Method
              </span>
              <p className="font-headline-sm text-base font-semibold text-primary">
                {PAYMENT_METHOD_NAMES[booking.paymentMethod]}
              </p>
              <p className="font-body-sm text-xs text-secondary mt-0.5 tabular-nums">
                Check-in Date: <strong>{booking.checkInDate}</strong>
              </p>
              <p className="font-body-sm text-xs text-secondary mt-0.5 tabular-nums">
                Duration / Units: <strong>{booking.nightsOrDays}</strong>{' '}
                {booking.targetType === 'stay' ? 'night(s)' : 'unit(s)'}
              </p>
            </div>
          </div>

          {/* Reserved Item */}
          <div className="mt-4 bg-surface-container-low rounded-xl p-4 border border-outline-variant/20">
            <span className="font-label-sm text-[11px] uppercase tracking-wider text-secondary font-semibold block mb-1">
              Reserved Experience ({booking.targetType.toUpperCase()})
            </span>
            <p className="font-headline-sm text-lg font-semibold text-primary">
              {booking.targetTitle}
            </p>
            <p className="font-body-sm text-xs text-secondary mt-0.5">
              {booking.targetSubtitle}
            </p>
            {booking.notes && (
              <p className="font-body-sm text-xs text-on-surface-variant mt-2 pt-2 border-t border-outline-variant/20 italic">
                Guest Note: {booking.notes}
              </p>
            )}
          </div>

          {/* Financial Breakdown */}
          <div className="mt-5 border border-outline-variant/30 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container text-secondary font-label-sm text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-4">Fee Breakdown</th>
                  <th className="py-2.5 px-4 text-right">Amount ({currency})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20 font-body-sm text-sm">
                <tr>
                  <td className="py-2.5 px-4 text-on-surface">
                    Base Experience Subtotal ({booking.nightsOrDays}{' '}
                    {booking.targetType === 'stay' ? 'night(s)' : 'unit(s)'})
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-medium">
                    {formatPrice(baseExperienceBdt, currency)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-on-surface">
                    Greater Sylhet Conservation Eco-Fund (1%)
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-medium text-primary">
                    {formatPrice(booking.ecoFundBdt || 0, currency)}
                  </td>
                </tr>
                <tr className="bg-surface-container-low font-bold text-primary">
                  <td className="py-3 px-4">Total Reservation Value</td>
                  <td className="py-3 px-4 text-right tabular-nums text-base">
                    {formatPrice(booking.totalBdt, currency)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-secondary">Amount Verified &amp; Paid</td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold text-[#18372D]">
                    {formatPrice(booking.paidBdt || 0, currency)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-secondary">Remaining Balance Due</td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold">
                    {formatPrice(balanceDueBdt, currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Eco Charter & Verification Seal */}
          <div className="mt-5 rounded-xl bg-primary-fixed/25 border border-primary/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-on-surface-variant leading-relaxed">
              <strong className="text-primary block mb-0.5">
                SylTour Responsible Travel Pledge
              </strong>
              Present this voucher ref (<strong>{booking.refCode}</strong>) at check-in or to your
              licensed Sylhet naturalist. Single-use plastics are prohibited inside swamp forests
              and haor sanctuaries.
            </div>
            <div className="shrink-0 border border-primary/30 bg-white rounded-lg px-3.5 py-2 text-center">
              <span className="material-symbols-outlined text-primary text-[22px] block">
                verified_user
              </span>
              <span className="font-mono text-[10px] font-bold text-primary uppercase tracking-wider">
                SylTour Verified
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
