import React, { useState } from 'react';
import {
  BookingTarget,
  CulinaryDishItem,
  CurrencyCode,
  DistrictSlug,
  PageRoute,
  TourGuideItem,
  TourPackageItem,
} from '../types/syltour';
import { formatPrice } from '../utils/format';
import { SafeImage } from '../components/SafeImage';

interface GuidesPageProps {
  currency: CurrencyCode;
  tourGuides: TourGuideItem[];
  onOpenBooking: (target: BookingTarget) => void;
  onNavigate: (page: PageRoute) => void;
}

interface CuisinePageProps {
  currency: CurrencyCode;
  dishes: CulinaryDishItem[];
  onOpenBooking: (target: BookingTarget) => void;
  onNavigate: (page: PageRoute) => void;
}

interface PackagesPageProps {
  currency: CurrencyCode;
  packages: TourPackageItem[];
  onOpenBooking: (target: BookingTarget) => void;
  onNavigate: (page: PageRoute) => void;
}

export const GuidesPage: React.FC<GuidesPageProps> = ({
  currency,
  tourGuides,
  onOpenBooking,
}) => {
  const [districtFilter, setDistrictFilter] = useState<DistrictSlug>('all');

  const visibleGuides = tourGuides.filter(
    (g) => districtFilter === 'all' || g.district === districtFilter
  );

  return (
    <div className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-xl flex flex-col gap-space-xl">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-space-md">
        <div>
          <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-widest font-semibold">
            Ancestral Knowledge &amp; Wildlife Safety
          </span>
          <h1 className="font-headline-xl text-headline-xl text-primary font-semibold mt-1">
            Certified Sylheti Local Tour Guides
          </h1>
          <p className="font-body-lg text-body-lg text-secondary max-w-2xl mt-2">
            Reserve government-licensed forest naturalists, indigenous Khasi &amp; Tripura hosts,
            and veteran Tanguar Haor navigators.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(['all', 'Sylhet', 'Sunamganj', 'Moulvibazar', 'Habiganj'] as DistrictSlug[]).map(
            (d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDistrictFilter(d)}
                className={`px-4 py-1.5 rounded-full font-label-md text-label-md transition-colors cursor-pointer ${
                  districtFilter === d
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface hover:bg-secondary-container'
                }`}
              >
                {d === 'all' ? 'All Districts' : d}
              </button>
            )
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">
        {visibleGuides.map((guide) => (
          <div
            key={guide.id}
            className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start gap-space-md mb-space-md">
                <SafeImage
                  src={guide.image}
                  alt={guide.alt}
                  className="w-20 h-20 rounded-full object-cover shrink-0"
                  fallbackLabel={guide.name}
                />
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-primary font-semibold bg-primary-fixed px-2 py-0.5 rounded mb-1">
                    <span className="material-symbols-outlined text-[12px]">verified</span>
                    {guide.district} Specialist
                  </span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                    {guide.name}
                  </h2>
                  <span className="font-body-sm text-body-sm text-on-surface-variant block">
                    {guide.role}
                  </span>
                </div>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant mb-space-md">
                {guide.bio}
              </p>
              <div className="flex flex-col gap-1 mb-space-md text-body-sm font-body-sm text-on-surface-variant bg-surface-container-low p-space-sm rounded">
                <div className="flex justify-between gap-2">
                  <span>Languages:</span>
                  <span className="font-semibold text-on-surface text-right">
                    {guide.languages}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Specialization:</span>
                  <span className="font-semibold text-on-surface text-right">
                    {guide.specialization}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Guest Rating:</span>
                  <span className="font-semibold text-primary flex items-center gap-0.5 tabular-nums">
                    <span className="material-symbols-outlined text-[14px] text-tertiary">star</span>
                    {guide.rating.toFixed(1)} ({guide.toursCompleted} tours)
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-space-xs">
              <div>
                <span className="font-label-sm text-label-sm text-secondary block">
                  Full Day Rate
                </span>
                <span className="font-label-lg text-label-lg font-bold text-on-surface tabular-nums">
                  {formatPrice(guide.rateBdt, currency)}{' '}
                  <span className="text-label-sm text-secondary font-normal">/ day</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenBooking({
                    type: 'guide',
                    targetId: guide.id,
                    partnerId: guide.ownerId,
                    title: `Guided Expedition with ${guide.name}`,
                    subtitle: `${guide.specialization} · ${guide.languages}`,
                    priceBdt: guide.rateBdt,
                    unitLabel: '/ day',
                    image: guide.image,
                  })
                }
                className="px-space-md py-1.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold transition-colors cursor-pointer"
              >
                Book Guide
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const CuisinePage: React.FC<CuisinePageProps> = ({
  currency,
  dishes,
  onOpenBooking,
}) => {
  return (
    <div className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-xl flex flex-col gap-space-xl">
      <div>
        <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-widest font-semibold">
          Gastronomic Heritage
        </span>
        <h1 className="font-headline-xl text-headline-xl text-primary font-semibold mt-1">
          Signature Sylheti Culinary Flavors <span className="font-amp">&amp;</span> Kitchens
        </h1>
        <p className="font-body-lg text-body-lg text-secondary max-w-2xl mt-2">
          Savor wild Citrus macroptera (Shatkora) stews, celebratory Chinigura Akhni, fresh
          Sunamganj haor fish, and Romesh Ram Gour&apos;s iconic Seven-Layer Tea.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
        {dishes.map((dish) => (
          <article
            key={dish.id}
            className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all grid grid-cols-1 sm:grid-cols-12"
          >
            <div className="sm:col-span-5 h-56 sm:h-auto overflow-hidden">
              <SafeImage
                src={dish.image}
                alt={dish.alt}
                className="w-full h-full object-cover"
                fallbackLabel={dish.name}
              />
            </div>
            <div className="sm:col-span-7 p-space-lg flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label-sm text-label-sm text-tertiary uppercase font-semibold">
                    {dish.category}
                  </span>
                  <span className="font-label-sm text-label-sm text-secondary">
                    {dish.spiceLevel}
                  </span>
                </div>
                <h2 className="font-headline-md text-headline-md text-primary font-semibold mt-1">
                  {dish.name}
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-2">
                  {dish.description}
                </p>
                <p className="font-label-sm text-label-sm text-secondary mt-3">
                  Featured Kitchen:{' '}
                  <strong className="text-on-surface">{dish.restaurant}</strong>
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-outline-variant/20">
                <span className="font-headline-sm text-headline-sm text-primary font-bold tabular-nums">
                  {formatPrice(dish.priceBdt, currency)}{' '}
                  <span className="font-body-sm text-body-sm text-secondary font-normal">
                    avg tasting
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onOpenBooking({
                      type: 'restaurant',
                      targetId: dish.id,
                      title: `Culinary Tasting: ${dish.restaurant}`,
                      subtitle: dish.name,
                      priceBdt: dish.priceBdt * 2,
                      unitLabel: 'for 2 guests',
                      image: dish.image,
                    })
                  }
                  className="px-4 py-2 rounded-lg bg-tertiary-container hover:bg-tertiary text-on-tertiary font-label-md text-label-md font-semibold cursor-pointer"
                >
                  Reserve Table
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export const PackagesPage: React.FC<PackagesPageProps> = ({
  currency,
  packages,
  onOpenBooking,
  onNavigate,
}) => {
  return (
    <div className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-xl flex flex-col gap-space-xl">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
        <div>
          <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-widest font-semibold">
            All-Inclusive Eco Expeditions
          </span>
          <h1 className="font-headline-xl text-headline-xl text-primary font-semibold mt-1">
            Curated Greater Sylhet Tour Packages
          </h1>
          <p className="font-body-lg text-body-lg text-secondary max-w-2xl mt-2">
            Zero-plastic, community-led itineraries bundling certified eco-stays, private hybrid
            transfers, boats, and naturalist guides.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('ai-trip-planner')}
          className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-tertiary-fixed">
            auto_awesome
          </span>
          Customize with AI Planner
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
        {packages.map((pkg) => (
          <article
            key={pkg.id}
            className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-md flex flex-col"
          >
            <div className="relative h-64 overflow-hidden">
              <SafeImage
                src={pkg.image}
                alt={pkg.alt}
                className="w-full h-full object-cover"
                fallbackLabel={pkg.title}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <span className="absolute top-4 left-4 bg-primary text-on-primary px-3 py-1 rounded font-label-sm text-label-sm font-semibold">
                {pkg.duration}
              </span>
              <div className="absolute bottom-4 left-4 right-4 text-surface">
                <span className="font-label-sm text-label-sm text-tertiary-fixed font-semibold">
                  {pkg.districts}
                </span>
                <h2 className="font-headline-md text-headline-md font-semibold mt-0.5">
                  {pkg.title}
                </h2>
              </div>
            </div>
            <div className="p-space-lg flex-1 flex flex-col justify-between gap-4">
              <div>
                <ul className="flex flex-col gap-2 mb-4">
                  {pkg.highlights.map((h) => (
                    <li
                      key={h}
                      className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface"
                    >
                      <span className="material-symbols-outlined text-[16px] text-primary mt-0.5">
                        check_circle
                      </span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
                <p className="font-label-sm text-label-sm text-secondary bg-surface-container-low px-3 py-2 rounded-lg">
                  Includes: {pkg.includes}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2">
                <div>
                  <span className="font-label-sm text-label-sm text-secondary block">
                    Per Explorer (Twin Share)
                  </span>
                  <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums">
                    {formatPrice(pkg.priceBdt, currency)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onOpenBooking({
                      type: 'package',
                      targetId: pkg.id,
                      partnerId: pkg.ownerId,
                      title: pkg.title,
                      subtitle: `${pkg.duration} · ${pkg.districts}`,
                      priceBdt: pkg.priceBdt * 2,
                      unitLabel: 'for 2 travelers',
                      image: pkg.image,
                    })
                  }
                  className="px-6 py-2.5 rounded-lg bg-tertiary-container hover:bg-tertiary text-on-tertiary font-label-md text-label-md font-semibold cursor-pointer"
                >
                  Book Package
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
