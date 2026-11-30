import React, { useState } from 'react';
import { CurrencyCode, PageRoute, UserProfile } from '../types/syltour';
import { BRAND_ASSETS } from '../data/syltourData';
import { SafeImage } from './SafeImage';
import { SylTourLogo } from './SylTourLogo';

interface HeaderProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  user: UserProfile | null;
  wishlistCount: number;
  savedTripsCount: number;
  onOpenAuth: (mode: 'signin' | 'signup') => void;
  onOpenProfileDrawer: () => void;
}

const NAV_ITEMS: { id: PageRoute; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'destinations', label: 'Destinations' },
  { id: 'hotels', label: 'Hotels' },
  { id: 'tour-guides', label: 'Tour Guides' },
  { id: 'restaurants-and-food', label: 'Restaurants & Food' },
  { id: 'tour-packages', label: 'Tour Packages' },
];

export const Header: React.FC<HeaderProps> = ({
  currentPage,
  onNavigate,
  currency,
  onCurrencyChange,
  user,
  wishlistCount,
  savedTripsCount,
  onOpenAuth,
  onOpenProfileDrawer,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (page: PageRoute) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <header className="fixed top-0 left-0 right-0 w-full max-w-full overflow-x-clip z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(24,55,45,0.05)]">
      <div className="h-20 w-full max-w-[1440px] mx-auto px-3 sm:px-6 xl:px-8 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
        {/* Brand Zone */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2 sm:gap-3 shrink-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg cursor-pointer"
        >
          <SylTourLogo variant="dark" size={34} />
          <div className="flex flex-col">
            <span className="font-headline-sm text-lg sm:text-headline-sm text-primary font-bold tracking-tight whitespace-nowrap leading-none">
              SylTour
            </span>
            <span className="font-label-sm text-[10px] sm:text-label-sm text-on-surface-variant uppercase tracking-wider whitespace-nowrap mt-0.5">
              Discover Sylhet
            </span>
          </div>
        </button>

        {/* Center Navigation */}
        <nav className="hidden xl:flex items-center gap-3.5 2xl:gap-6 min-w-0" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNav(item.id)}
                className={`transition-colors py-1 whitespace-nowrap shrink-0 cursor-pointer text-[13px] 2xl:text-sm ${
                  active
                    ? 'font-label-lg text-primary font-semibold border-b-2 border-primary'
                    : 'font-label-lg text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {item.id === 'restaurants-and-food' ? (
                  <>
                    Restaurants <span className="font-amp">&amp;</span> Food
                  </>
                ) : (
                  item.label
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('ai-trip-planner')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full transition-all shadow-[0_2px_8px_-2px_rgba(24,55,45,0.08)] whitespace-nowrap shrink-0 cursor-pointer ${
              currentPage === 'ai-trip-planner'
                ? 'bg-primary text-on-primary ring-2 ring-tertiary-fixed/60'
                : 'bg-primary-container text-on-primary hover:bg-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[15px] sm:text-[16px] text-tertiary-fixed">
              auto_awesome
            </span>
            <span className="font-label-md text-xs sm:text-label-md font-semibold tracking-wide">
              <span className="hidden sm:inline">AI Trip Planner</span>
              <span className="sm:hidden">AI Plan</span>
            </span>
          </button>

          <div className="hidden md:flex items-center bg-surface-container px-2 py-1.5 rounded-lg text-on-surface shrink-0">
            <span className="material-symbols-outlined text-[16px] mr-1 text-secondary">
              payments
            </span>
            <select
              aria-label="Currency Selector"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="bg-transparent font-label-sm text-label-sm text-on-surface font-medium focus:outline-none cursor-pointer"
            >
              <option value="BDT">BDT ৳</option>
              <option value="USD">USD $</option>
            </select>
          </div>

          {!user ? (
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="px-2.5 py-1.5 rounded-lg font-label-md text-label-md text-primary hover:bg-surface-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="px-2.5 py-1.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md hover:bg-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Up
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-label-md text-label-md font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentPage === 'dashboard'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container text-primary hover:bg-secondary-container'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">dashboard</span>
              <span>Workspace</span>
            </button>
          )}

          <button
            type="button"
            aria-label="Explorer profile and saved trips"
            onClick={onOpenProfileDrawer}
            className="relative flex items-center gap-0.5 sm:gap-1 p-1 rounded-full hover:bg-surface-container transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
          >
            {user?.avatar &&
            user.avatar !== BRAND_ASSETS.defaultAvatar &&
            !user.avatar.startsWith('data:image/svg+xml') &&
            !user.avatar.includes('AB6AXuAvFuCEu4yXV8WW99xz555DrK8lF6diQKPXz1ugMOcOVxjGaC2') ? (
              <SafeImage
                src={user.avatar}
                alt={user.name || 'Profile'}
                className="w-8 h-8 rounded-full object-cover shrink-0"
                fallbackLabel={user.name || 'ME'}
              />
            ) : user ? (
              <span className="w-8 h-8 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center shrink-0 select-none">
                {(user.name || 'ME')
                  .trim()
                  .split(/\s+/)
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            ) : (
              <span className="w-8 h-8 rounded-full bg-surface-container border border-outline-variant/70 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">person</span>
              </span>
            )}
            {wishlistCount + savedTripsCount > 0 && (
              <span className="absolute -top-0.5 right-3.5 min-w-[16px] h-4 px-1 rounded-full bg-tertiary-container text-on-tertiary text-[10px] font-bold flex items-center justify-center tabular-nums">
                {wishlistCount + savedTripsCount}
              </span>
            )}
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
              expand_more
            </span>
          </button>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="xl:hidden p-1.5 sm:p-2 rounded-lg text-primary hover:bg-surface-container transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-surface-container-lowest border-t border-outline-variant/40 px-margin-mobile py-4 flex flex-col gap-2 shadow-lg">
          {NAV_ITEMS.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-left px-3 py-2.5 rounded-lg font-label-lg text-label-lg transition-colors ${
                  active
                    ? 'bg-primary text-on-primary font-semibold'
                    : 'text-on-surface hover:bg-surface-container'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="flex items-center justify-between pt-2 border-t border-outline-variant/30 mt-1">
            <div className="flex items-center gap-2">
              <span className="font-label-sm text-label-sm text-secondary">Currency:</span>
              <select
                aria-label="Mobile Currency Selector"
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
                className="bg-surface-container px-2 py-1 rounded text-label-sm font-semibold text-primary"
              >
                <option value="BDT">BDT ৳</option>
                <option value="USD">USD $</option>
              </select>
            </div>
            {!user ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('signin');
                  }}
                  className="px-3 py-1.5 rounded-lg font-label-md text-label-md text-primary bg-surface-container"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('signup');
                  }}
                  className="px-3 py-1.5 rounded-lg font-label-md text-label-md bg-primary text-on-primary"
                >
                  Sign Up
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className="px-3 py-1.5 rounded-lg font-label-md text-label-md bg-primary text-on-primary"
              >
                Workspace
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
