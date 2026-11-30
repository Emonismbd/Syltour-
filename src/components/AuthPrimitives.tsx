import React, { useState } from 'react';
import { SelectableRole } from '../lib/firebase';
import { PageRoute } from '../types/syltour';
import { SafeImage } from './SafeImage';
import { SylTourLogo } from './SylTourLogo';

interface AuthSplitLayoutProps {
  image: string;
  imageAlt: string;
  locationLabel: string;
  heroTitle: string;
  heroSubtitle: string;
  wide?: boolean;
  onNavigate: (page: PageRoute) => void;
  children: React.ReactNode;
}

export const AuthSplitLayout: React.FC<AuthSplitLayoutProps> = ({
  image,
  imageAlt,
  locationLabel,
  heroTitle,
  heroSubtitle,
  wide = false,
  onNavigate,
  children,
}) => {
  return (
    <div className="min-h-screen w-full bg-surface flex flex-col lg:flex-row">
      {/* Left Visual Scenic Section — sticky 100vh on desktop so portrait photography never stretches */}
      <aside className="relative w-full lg:w-[44%] xl:w-[46%] h-[240px] sm:h-[300px] lg:h-screen lg:sticky lg:top-0 overflow-hidden bg-primary-container shrink-0 flex flex-col justify-between p-5 sm:p-8 lg:p-10 text-surface">
        <SafeImage
          src={image}
          alt={imageAlt}
          className="absolute inset-0 w-full h-full object-cover object-center"
          fallbackLabel="Sylhet"
        />
        {/* Measured top & bottom editorial scrim leaving the center landscape luminous */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(10,52,39,0.62) 0%, rgba(10,52,39,0.12) 38%, rgba(10,52,39,0.22) 62%, rgba(10,36,28,0.88) 100%)',
          }}
        />

        {/* Top Brand Bar */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-tertiary-fixed rounded-lg"
          >
            <SylTourLogo variant="light" size={36} />
            <div className="flex flex-col">
              <span className="font-headline-sm text-headline-sm text-surface font-bold tracking-tight leading-none">
                SylTour
              </span>
              <span className="font-label-sm text-label-sm text-primary-fixed tracking-wider uppercase mt-0.5">
                Discover Sylhet. Experience More.
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface/15 hover:bg-surface/25 backdrop-blur-md text-surface font-label-md text-label-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span>Back to Site</span>
          </button>
        </div>

        {/* Bottom Editorial Copy */}
        <div className="relative z-10 max-w-lg">
          <div className="flex items-center gap-1.5 text-tertiary-fixed font-label-md text-label-md tracking-wide mb-2">
            <span className="material-symbols-outlined text-[16px]">location_on</span>
            <span>{locationLabel}</span>
          </div>
          <h1 className="font-headline-xl lg:font-display-hero text-headline-lg sm:text-headline-xl lg:text-display-hero text-surface tracking-tight leading-tight">
            {heroTitle}
          </h1>
          <p className="hidden sm:block font-body-md lg:font-body-lg text-body-md lg:text-body-lg text-primary-fixed mt-3 leading-relaxed max-w-md">
            {heroSubtitle}
          </p>

          <div className="hidden lg:flex items-center gap-3 mt-6 pt-4 border-t border-surface/20 font-label-sm text-label-sm text-primary-fixed">
            <span className="inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] text-tertiary-fixed">
                verified
              </span>
              Licensed Guides
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] text-tertiary-fixed">
                cottage
              </span>
              Verified Tea Bungalows
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] text-tertiary-fixed">
                auto_awesome
              </span>
              AI Trip Planning
            </span>
          </div>
        </div>
      </aside>

      {/* Right Form Canvas */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:px-10 lg:py-6">
        <div
          className={`w-full ${
            wide ? 'max-w-[580px]' : 'max-w-[460px]'
          } bg-surface-container-lowest rounded-2xl shadow-[0_12px_36px_-10px_rgba(24,55,45,0.12)] border border-outline-variant/30 p-5 sm:p-7`}
        >
          {children}
        </div>
      </main>
    </div>
  );
};

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  compact?: boolean;
  error?: string | null;
}

export const PasswordField: React.FC<PasswordFieldProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder = 'Enter your password',
  autoComplete = 'current-password',
  compact = false,
  error,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className="block font-label-md text-label-md text-on-surface mb-1"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          className={`w-full bg-surface-container-low rounded-xl pl-3.5 pr-10 ${
            compact ? 'py-2.5' : 'py-3'
          } font-body-md text-body-md text-on-surface placeholder:text-outline border transition-all focus:outline-none focus:bg-surface-container-lowest ${
            error
              ? 'border-error focus:ring-2 focus:ring-error/25'
              : 'border-outline-variant/50 focus:border-primary focus:ring-2 focus:ring-primary/20'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-primary hover:bg-surface-container transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">
            {visible ? 'visibility_off' : 'visibility'}
          </span>
        </button>
      </div>
      {error && (
        <p className="mt-1 font-body-sm text-body-sm text-error flex items-center gap-1">
          <span className="material-symbols-outlined text-[14px]">error</span>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};

interface GoogleAuthButtonProps {
  loading: boolean;
  disabled?: boolean;
  compact?: boolean;
  label?: string;
  onClick: () => void;
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  loading,
  disabled,
  compact = false,
  label = 'Continue with Google',
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={`w-full ${
        compact ? 'py-2.5' : 'py-3'
      } px-4 rounded-xl bg-surface-container-lowest hover:bg-surface-container-low border border-outline-variant/70 text-on-surface font-label-lg text-label-lg flex items-center justify-center gap-3 shadow-xs transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}
    >
      {loading ? (
        <>
          <span className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          <span>Connecting with Google...</span>
        </>
      ) : (
        <>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>{label}</span>
        </>
      )}
    </button>
  );
};

export interface PasswordRulesStatus {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  score: number;
  strengthLabel: 'Weak' | 'Medium' | 'Strong';
}

export function evaluatePasswordStrength(password: string): PasswordRulesStatus {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const score = [minLength, hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;

  let strengthLabel: 'Weak' | 'Medium' | 'Strong' = 'Weak';
  if (score === 5) {
    strengthLabel = 'Strong';
  } else if (score >= 3) {
    strengthLabel = 'Medium';
  }

  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    score,
    strengthLabel,
  };
}

export const PasswordStrengthMeter: React.FC<{ password: string }> = ({ password }) => {
  const status = evaluatePasswordStrength(password);
  const barColor =
    status.strengthLabel === 'Strong'
      ? 'bg-primary'
      : status.strengthLabel === 'Medium'
      ? 'bg-[#C77B55]'
      : 'bg-error';
  const labelColor =
    status.strengthLabel === 'Strong'
      ? 'text-primary'
      : status.strengthLabel === 'Medium'
      ? 'text-tertiary'
      : 'text-error';

  const items = [
    { met: status.minLength, label: '8+ chars' },
    { met: status.hasUpper, label: 'Uppercase' },
    { met: status.hasLower, label: 'Lowercase' },
    { met: status.hasNumber, label: 'Number' },
    { met: status.hasSpecial, label: 'Symbol' },
  ];

  return (
    <div className="bg-surface-container-low rounded-xl px-3 py-2.5 flex flex-col gap-2 border border-outline-variant/30">
      <div className="flex items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-1.5 flex-1">
          {[1, 2, 3].map((seg) => {
            const active =
              password.length > 0 &&
              ((seg === 1 && status.score >= 1) ||
                (seg === 2 && status.score >= 3) ||
                (seg === 3 && status.score === 5));
            return (
              <div
                key={seg}
                className={`h-1.5 rounded-full transition-colors ${
                  active ? barColor : 'bg-surface-container-highest'
                }`}
              />
            );
          })}
        </div>
        <span className={`font-label-sm text-label-sm font-bold shrink-0 ${labelColor}`}>
          {password.length === 0 ? 'Password strength' : status.strengthLabel}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {items.map((item) => (
          <span
            key={item.label}
            className={`inline-flex items-center gap-1 font-body-sm text-body-sm tabular-nums ${
              item.met ? 'text-primary font-semibold' : 'text-secondary'
            }`}
          >
            <span className="material-symbols-outlined text-[13px] shrink-0">
              {item.met ? 'check_circle' : 'radio_button_unchecked'}
            </span>
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
};

interface RoleSelectionCardsProps {
  selectedRole: SelectableRole;
  onSelect: (role: SelectableRole) => void;
}

const ROLE_CARDS: {
  id: SelectableRole;
  title: string;
  icon: string;
  description: string;
  note?: string;
}[] = [
  {
    id: 'tourist',
    title: 'Tourist',
    icon: 'luggage',
    description: 'Discover & book trips.',
  },
  {
    id: 'hotel_manager',
    title: 'Hotel Manager',
    icon: 'cottage',
    description: 'Manage hotel & rooms.',
    note: 'Pending approval',
  },
  {
    id: 'tour_guide',
    title: 'Tour Guide',
    icon: 'hiking',
    description: 'Offer guided tours.',
    note: 'Pending approval',
  },
];

export const RoleSelectionCards: React.FC<RoleSelectionCardsProps> = ({
  selectedRole,
  onSelect,
}) => {
  return (
    <div>
      <span className="block font-label-md text-label-md text-on-surface mb-1.5">
        Account Type
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {ROLE_CARDS.map((card) => {
          const active = selectedRole === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelect(card.id)}
              aria-pressed={active}
              className={`p-2.5 rounded-xl text-left transition-all flex flex-col justify-between gap-1.5 border cursor-pointer ${
                active
                  ? 'bg-primary/5 border-primary ring-2 ring-primary/20 shadow-xs'
                  : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-lowest text-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">{card.icon}</span>
                  </div>
                  <span className="font-label-md text-label-md text-on-surface font-bold truncate">
                    {card.title}
                  </span>
                </div>
                <span
                  className={`material-symbols-outlined text-[16px] shrink-0 ${
                    active ? 'text-primary' : 'text-outline-variant'
                  }`}
                  style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}
                >
                  {active ? 'check_circle' : 'radio_button_unchecked'}
                </span>
              </div>

              <p className="font-body-sm text-body-sm text-on-surface-variant leading-tight">
                {card.description}
              </p>
              {card.note && (
                <p className="font-label-sm text-label-sm text-tertiary font-semibold leading-none">
                  {card.note}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
