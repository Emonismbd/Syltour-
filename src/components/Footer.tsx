import React, { useState } from 'react';
import { subscribeNewsletterInDb } from '../lib/syltourDb';
import { DistrictSlug, PageRoute } from '../types/syltour';
import { SylTourLogo } from './SylTourLogo';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
  onSelectDistrict: (district: DistrictSlug) => void;
  onOpenPolicyModal: (topic: 'privacy' | 'terms' | 'charter' | 'host' | 'registry') => void;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigate,
  onSelectDistrict,
  onOpenPolicyModal,
}) => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatusMessage('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    setStatusMessage(null);
    try {
      await subscribeNewsletterInDb(trimmed, 'footer');
      setStatusMessage(`Subscribed ${trimmed} to the Tea Leaf Chronicle.`);
      setEmail('');
    } catch {
      setStatusMessage('Unable to save subscription right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="w-full bg-primary text-on-primary">
      <div className="w-full px-margin-mobile lg:px-margin py-space-2xl max-w-[1440px] mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-space-xl pb-space-2xl border-b border-on-primary/10">
          {/* Column 1: Brand & Helpline */}
          <div className="lg:col-span-4 flex flex-col gap-space-md">
            <div className="flex items-center gap-space-md">
              <SylTourLogo variant="light" size={40} />
              <span className="font-headline-md text-headline-md text-surface">SylTour</span>
            </div>
            <p className="font-body-md text-body-md text-primary-fixed-dim max-w-sm">
              A dedicated editorial eco-tourism platform championing the verdant tea estates,
              tranquil haor wetlands, rainforest reserves, and diverse ethnic heritage of Greater
              Sylhet.
            </p>
            <div className="flex flex-col gap-space-xs mt-space-sm">
              <span className="font-label-sm text-label-sm text-tertiary-fixed uppercase tracking-wider tabular-nums">
                24/7 Tourist Concierge Helpline
              </span>
              <a
                href="tel:+8801700795868"
                className="font-headline-sm text-headline-sm text-surface hover:text-primary-fixed transition-colors flex items-center gap-space-xs tabular-nums"
              >
                <span className="material-symbols-outlined text-[20px]">support_agent</span>
                +880 1700-SYLTOUR
              </a>
            </div>
          </div>

          {/* Column 2: Districts Guide */}
          <div className="lg:col-span-3 flex flex-col gap-space-sm">
            <span className="font-label-lg text-label-lg text-surface font-semibold tracking-wider uppercase mb-space-xs">
              Sylhet Districts Guide
            </span>
            <ul className="flex flex-col gap-space-xs font-body-md text-body-md text-primary-fixed-dim">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectDistrict('Sylhet')}
                  className="flex items-center gap-space-xs hover:text-surface transition-colors text-left cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-tertiary-fixed">
                    spa
                  </span>
                  Sylhet Sadar <span className="font-amp">&amp;</span> Surma Valley
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectDistrict('Sunamganj')}
                  className="flex items-center gap-space-xs hover:text-surface transition-colors text-left cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-tertiary-fixed">
                    water
                  </span>
                  Sunamganj <span className="font-amp">&amp;</span> Tanguar Haor
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectDistrict('Moulvibazar')}
                  className="flex items-center gap-space-xs hover:text-surface transition-colors text-left cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-tertiary-fixed">
                    forest
                  </span>
                  Moulvibazar <span className="font-amp">&amp;</span> Sreemangal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectDistrict('Habiganj')}
                  className="flex items-center gap-space-xs hover:text-surface transition-colors text-left cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-tertiary-fixed">
                    landscape
                  </span>
                  Habiganj <span className="font-amp">&amp;</span> Rema-Kalenga
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Platform Discovery */}
          <div className="lg:col-span-2 flex flex-col gap-space-sm">
            <span className="font-label-lg text-label-lg text-surface font-semibold tracking-wider uppercase mb-space-xs">
              Platform Discovery
            </span>
            <ul className="flex flex-col gap-space-xs font-body-md text-body-md text-primary-fixed-dim">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('destinations')}
                  className="hover:text-surface transition-colors cursor-pointer"
                >
                  Destinations
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('hotels')}
                  className="hover:text-surface transition-colors cursor-pointer"
                >
                  Hotels <span className="font-amp">&amp;</span> Bungalows
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tour-guides')}
                  className="hover:text-surface transition-colors cursor-pointer"
                >
                  Licensed Guides
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('restaurants-and-food')}
                  className="hover:text-surface transition-colors cursor-pointer"
                >
                  Sylheti Cuisine
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('ai-trip-planner')}
                  className="hover:text-surface transition-colors cursor-pointer"
                >
                  AI Trip Planner
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicyModal('host')}
                  className="hover:text-surface transition-colors cursor-pointer"
                >
                  Host Your Property
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicyModal('registry')}
                  className="hover:text-surface transition-colors cursor-pointer"
                >
                  Guide Registry
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Tea Leaf Chronicle */}
          <div className="lg:col-span-3 flex flex-col gap-space-md">
            <span className="font-label-lg text-label-lg text-surface font-semibold tracking-wider uppercase">
              Tea Leaf Chronicle
            </span>
            <p className="font-body-sm text-body-sm text-primary-fixed-dim">
              Subscribe to our bi-weekly journal on rainforest expeditions, boutique tea stays, and
              conservation initiatives.
            </p>
            <form className="flex flex-col gap-space-xs" onSubmit={handleSubscribe}>
              <div className="flex items-center bg-surface-container-lowest rounded-lg p-space-xs">
                <input
                  aria-label="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent px-space-sm py-space-xs font-body-sm text-body-sm text-on-surface focus:outline-none placeholder:text-outline"
                  placeholder="Your email address"
                  type="email"
                />
                <button
                  disabled={submitting}
                  className="bg-tertiary-container hover:bg-tertiary text-on-tertiary px-space-md py-space-xs rounded-lg font-label-md text-label-md transition-colors shrink-0 cursor-pointer disabled:opacity-60"
                  type="submit"
                >
                  {submitting ? '...' : 'Join'}
                </button>
              </div>
              {statusMessage ? (
                <span className="font-label-sm text-label-sm text-tertiary-fixed">
                  {statusMessage}
                </span>
              ) : (
                <span className="font-label-sm text-label-sm text-primary-fixed-dim">
                  Low-carbon tourism pledge. Zero spam.
                </span>
              )}
            </form>
          </div>
        </div>

        {/* Bottom Legal Row */}
        <div className="pt-space-xl flex flex-col md:flex-row items-center justify-between gap-space-md">
          <p className="font-body-sm text-body-sm text-primary-fixed-dim text-center md:text-left">
            SylTour honors the ancestral stewardship of the Khasi, Manipuri, and Garo indigenous
            communities. We commit 1% of tour proceeds to wetland ecosystem protection and rural
            education.
          </p>
          <div className="flex items-center gap-space-lg font-label-md text-label-md text-primary-fixed-dim shrink-0">
            <button
              type="button"
              onClick={() => onOpenPolicyModal('privacy')}
              className="hover:text-surface transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicyModal('terms')}
              className="hover:text-surface transition-colors cursor-pointer"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicyModal('charter')}
              className="hover:text-surface transition-colors cursor-pointer"
            >
              Eco-Charter
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
