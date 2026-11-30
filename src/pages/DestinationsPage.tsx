import React, { useMemo, useState } from 'react';
import {
  BiomeCategory,
  CurrencyCode,
  DestinationItem,
  DistrictSlug,
  PageRoute,
} from '../types/syltour';
import { formatPrice } from '../utils/format';
import { SafeImage } from '../components/SafeImage';
import { MapPlacePin, SylhetGoogleMap } from '../components/SylhetGoogleMap';

interface DestinationsPageProps {
  currency: CurrencyCode;
  destinations: DestinationItem[];
  initialDistrict?: DistrictSlug;
  initialSearch?: string;
  wishlistIds: string[];
  onToggleWishlist: (id: string) => void;
  onNavigate: (page: PageRoute) => void;
  onOpenDestination: (dest: DestinationItem) => void;
  onPlanTripForDestination: (destName: string) => void;
}

const BIOME_CHIPS: { label: string; icon: string; value: BiomeCategory }[] = [
  { label: 'Swamp Forests', icon: 'forest', value: 'Swamp Forests' },
  { label: 'Cascading Falls', icon: 'waterfall_chart', value: 'Waterfalls' },
  { label: 'Tea Plateaus', icon: 'spa', value: 'Tea Gardens' },
  { label: 'Haors & Wetlands', icon: 'kayaking', value: 'Haors & Wetlands' },
  { label: 'Sacred Heritage', icon: 'temple_buddhist', value: 'Sacred Heritage' },
  { label: 'River Confluences', icon: 'water', value: 'River Confluences' },
];

const DISTRICT_BASE: { id: DistrictSlug; label: string }[] = [
  { id: 'all', label: 'All Districts' },
  { id: 'Sylhet', label: 'Sylhet' },
  { id: 'Sunamganj', label: 'Sunamganj' },
  { id: 'Moulvibazar', label: 'Moulvibazar' },
  { id: 'Habiganj', label: 'Habiganj' },
];

export const DestinationsPage: React.FC<DestinationsPageProps> = ({
  currency,
  destinations,
  initialDistrict = 'all',
  initialSearch = '',
  wishlistIds,
  onToggleWishlist,
  onNavigate,
  onOpenDestination,
  onPlanTripForDestination,
}) => {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedDistrict, setSelectedDistrict] = useState<DistrictSlug>(initialDistrict);
  const [selectedBiome, setSelectedBiome] = useState<BiomeCategory>('all');
  const [selectedSeason, setSelectedSeason] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('popular');
  const [mapOpen, setMapOpen] = useState(false);
  const [perPage, setPerPage] = useState<number>(8);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const districtTabs = useMemo(
    () =>
      DISTRICT_BASE.map((tab) => ({
        ...tab,
        totalCount:
          tab.id === 'all'
            ? destinations.length
            : destinations.filter((d) => d.district === tab.id).length,
      })),
    [destinations]
  );

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = destinations.filter((d) => {
      if (selectedDistrict !== 'all' && d.district !== selectedDistrict) return false;
      if (selectedBiome !== 'all' && d.biome !== selectedBiome) return false;
      if (selectedSeason !== 'all' && d.seasonTag !== selectedSeason && d.seasonTag !== 'all')
        return false;
      if (sortBy === 'eco' && !d.ecoCertified) return false;
      if (sortBy === 'hidden' && !d.hiddenGem && d.reviewCount > 1300) return false;
      if (q) {
        const hay =
          `${d.name} ${d.district} ${d.upazila} ${d.categoryLabel} ${d.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    } else if (sortBy === 'hidden') {
      sorted.sort((a, b) => Number(Boolean(b.hiddenGem)) - Number(Boolean(a.hiddenGem)));
    } else {
      sorted.sort((a, b) => b.reviewCount - a.reviewCount);
    }
    return sorted;
  }, [destinations, searchQuery, selectedDistrict, selectedBiome, selectedSeason, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredDestinations.length / perPage));
  const safePage = Math.min(currentPage, totalPages);
  const pagedDestinations = filteredDestinations.slice(
    (safePage - 1) * perPage,
    safePage * perPage
  );

  const activeFilterLabel =
    selectedDistrict === 'all' && selectedBiome === 'all' && !searchQuery
      ? 'Entire Division'
      : [
          selectedDistrict !== 'all' ? selectedDistrict : null,
          selectedBiome !== 'all' ? selectedBiome : null,
          searchQuery ? `"${searchQuery}"` : null,
        ]
          .filter(Boolean)
          .join(' · ');

  return (
    <div className="flex flex-col w-full overflow-x-clip">
      {/* Editorial Header & Intro */}
      <section className="w-full px-margin-mobile lg:px-margin pt-space-xl pb-space-lg bg-surface">
        <div className="max-w-[1320px] mx-auto flex flex-col gap-space-md">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-space-xs font-label-md text-label-md text-secondary"
          >
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-primary transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">home</span>
              Home
            </button>
            <span className="text-outline-variant">/</span>
            <span className="text-primary font-semibold">Destinations</span>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-space-lg">
            <div className="flex flex-col gap-space-xs max-w-3xl">
              <div className="inline-flex items-center gap-space-xs text-primary-container font-label-sm text-label-sm uppercase tracking-wider font-semibold">
                <span>Sylhet Territorial Conservation Directory</span>
              </div>
              <h1 className="font-display-hero text-headline-xl lg:text-display-hero text-primary tracking-tight">
                Explore the Wonder of Sylhet Division
              </h1>
              <p className="font-body-xl text-body-lg lg:text-body-xl text-secondary mt-space-xs">
                Browse 120+ natural sanctuaries, cascading waterfalls, emerald tea gardens, and
                freshwater wetlands across northeastern Bangladesh.
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-space-md p-space-md bg-surface-container rounded-xl shadow-sm self-start lg:self-auto max-w-full">
              <div className="flex flex-col border-r border-outline-variant pr-space-md">
                <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums">
                  {destinations.length}
                </span>
                <span className="font-label-sm text-label-sm text-secondary">Cataloged Sites</span>
              </div>
              <div className="flex flex-col border-r border-outline-variant pr-space-md">
                <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums">
                  4
                </span>
                <span className="font-label-sm text-label-sm text-secondary">
                  Protected Districts
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline-md text-headline-md text-tertiary font-bold tabular-nums">
                  98.4%
                </span>
                <span className="font-label-sm text-label-sm text-secondary">Eco-Audited</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Console & Sticky Controller */}
      <section className="sticky top-20 z-30 w-full bg-surface-bright/95 backdrop-blur-md shadow-sm transition-all duration-300">
        <div className="max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-md flex flex-col gap-space-md">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-center min-w-0">
            {/* Search Bar */}
            <div className="lg:col-span-5 relative flex items-center min-w-0">
              <span className="material-symbols-outlined absolute left-space-md text-secondary pointer-events-none text-[20px]">
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search by landmark, river, waterfall, or forest..."
                className="w-full min-w-0 bg-surface-container-lowest pl-11 pr-16 py-3 rounded-lg font-body-md text-body-md text-on-surface placeholder:text-outline shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 px-space-xs py-1 rounded bg-surface-container font-label-sm text-label-sm text-secondary hover:text-primary transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Best Season Filter */}
            <div className="lg:col-span-3 flex items-center min-w-0 bg-surface-container-lowest rounded-lg px-space-md py-2 shadow-sm">
              <span className="material-symbols-outlined text-secondary text-[18px] mr-2 shrink-0">
                routine
              </span>
              <div className="flex flex-col flex-1 min-w-0">
                <label
                  htmlFor="season-select"
                  className="font-label-sm text-label-sm text-secondary leading-none"
                >
                  Best Season
                </label>
                <select
                  id="season-select"
                  value={selectedSeason}
                  onChange={(e) => {
                    setSelectedSeason(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full min-w-0 truncate bg-transparent font-label-md text-label-md text-primary font-semibold focus:outline-none cursor-pointer pt-0.5"
                >
                  <option value="all">All Year Discovery</option>
                  <option value="monsoon">Monsoon Rush (Jun - Sep)</option>
                  <option value="winter">Winter Retreat (Oct - Feb)</option>
                  <option value="spring">Pre-Monsoon Glow (Mar - May)</option>
                </select>
              </div>
            </div>

            {/* Sort Menu & Map View Switch */}
            <div className="lg:col-span-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-space-sm min-w-0">
              <div className="flex items-center flex-1 min-w-0 bg-surface-container-lowest rounded-lg px-space-md py-2 shadow-sm">
                <span className="material-symbols-outlined text-secondary text-[18px] mr-2 shrink-0">
                  sort
                </span>
                <div className="flex flex-col flex-1 min-w-0">
                  <label
                    htmlFor="sort-select"
                    className="font-label-sm text-label-sm text-secondary leading-none"
                  >
                    Sort By
                  </label>
                  <select
                    id="sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full min-w-0 truncate bg-transparent font-label-md text-label-md text-primary font-semibold focus:outline-none cursor-pointer pt-0.5"
                  >
                    <option value="popular">Most Popular</option>
                    <option value="rating">Top Rated (4.8+)</option>
                    <option value="hidden">Hidden Sanctuary Gems</option>
                    <option value="eco">Eco-Certified Only</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMapOpen((v) => !v)}
                aria-label="Toggle Spatial Map"
                className={`flex items-center justify-center gap-1.5 px-space-md py-3 rounded-lg font-label-md text-label-md font-semibold transition-colors shrink-0 whitespace-nowrap shadow-sm cursor-pointer ${
                  mapOpen
                    ? 'bg-tertiary-container text-on-tertiary'
                    : 'bg-primary-container text-on-primary hover:bg-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">map</span>
                <span className="hidden sm:inline">{mapOpen ? 'Hide Map' : 'Map View'}</span>
              </button>
            </div>
          </div>

          {/* District Filter Horizontal Rail */}
          <div className="flex items-center gap-space-xs overflow-x-auto pb-1 scrollbar-none">
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-bold mr-2 shrink-0">
              Districts:
            </span>
            {districtTabs.map((tab) => {
              const active = selectedDistrict === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSelectedDistrict(tab.id);
                    setCurrentPage(1);
                  }}
                  className={`px-space-md py-1.5 rounded-full font-label-md text-label-md font-medium shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container text-on-surface hover:bg-secondary-container'
                  }`}
                >
                  {tab.label}{' '}
                  <span className="ml-1 opacity-75 text-label-sm tabular-nums">
                    {tab.totalCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Landscape Category Chips */}
          <div className="flex items-center gap-space-xs overflow-x-auto pb-1 scrollbar-none">
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-bold mr-2 shrink-0">
              Biomes:
            </span>
            {BIOME_CHIPS.map((chip) => {
              const active = selectedBiome === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => {
                    setSelectedBiome(active ? 'all' : chip.value);
                    setCurrentPage(1);
                  }}
                  className={`px-space-sm py-1 rounded font-label-sm text-label-sm font-semibold shrink-0 transition-colors flex items-center gap-1 cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-secondary-container/60 hover:bg-secondary-container text-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">{chip.icon}</span>
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Google Maps Platform Canvas Drawer */}
      {mapOpen && (
        <section className="w-full bg-surface-container-high transition-all duration-300 overflow-hidden">
          <div className="max-w-[1320px] w-full mx-auto px-margin-mobile lg:px-margin py-space-lg flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-3 flex-wrap min-w-0">
              <div>
                <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                  Greater Sylhet Conservation Map
                </h2>
                <p className="font-body-sm text-body-sm text-secondary">
                  Live Google Maps view resolving filtered sanctuaries, waterfalls, tea valleys, and
                  haor anchorages across Sylhet Division.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMapOpen(false)}
                aria-label="Close spatial map"
                className="px-3.5 py-2 rounded-lg bg-surface-container-lowest text-primary font-label-sm text-label-sm font-semibold flex items-center gap-1.5 shadow-sm hover:bg-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
                <span>Close Map</span>
              </button>
            </div>
            <SylhetGoogleMap
              places={filteredDestinations.map(
                (d): MapPlacePin => ({
                  id: d.id,
                  name: d.name,
                  district: d.district,
                  subtitle: `${d.upazila} · ${d.bestSeason}`,
                  query: `${d.name}, ${d.upazila}, ${d.district}, Bangladesh`,
                  image: d.image,
                  badge: d.biome,
                  isAccent: Boolean(d.isHouseboatSlip),
                })
              )}
              heightClassName="h-[440px] lg:h-[500px] shadow-lg"
              primaryActionLabel="Details"
              onPrimaryAction={(pin) => {
                const match = destinations.find((d) => d.id === pin.id);
                if (match) onOpenDestination(match);
              }}
              secondaryActionLabel="Plan Trip"
              onSecondaryAction={(pin) => onPlanTripForDestination(pin.name)}
            />
          </div>
        </section>
      )}

      {/* Destination Grid Gallery */}
      <section className="w-full px-margin-mobile lg:px-margin py-space-2xl bg-surface">
        <div className="max-w-[1320px] mx-auto flex flex-col gap-space-xl">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-space-sm pb-space-xs">
            <div className="flex items-baseline gap-space-xs flex-wrap">
              <span className="font-headline-lg text-headline-md lg:text-headline-lg text-primary">
                Sanctuaries <span className="font-amp">&amp;</span> Landmarks
              </span>
              <span className="font-label-lg text-label-lg text-secondary tabular-nums">
                (Showing {pagedDestinations.length} of {filteredDestinations.length} Results)
              </span>
            </div>
            <div className="flex items-center gap-space-xs text-secondary font-label-md text-label-md">
              <span>Active filter:</span>
              <span className="px-space-xs py-0.5 rounded bg-surface-container text-primary font-semibold">
                {activeFilterLabel}
              </span>
            </div>
          </div>

          {pagedDestinations.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-xl p-12 text-center shadow-sm flex flex-col items-center gap-3">
              <span className="material-symbols-outlined text-[40px] text-secondary">
                travel_explore
              </span>
              <h3 className="font-headline-md text-headline-md text-primary font-semibold">
                No sanctuaries match your active filters
              </h3>
              <p className="font-body-md text-body-md text-secondary max-w-md">
                Try clearing your biome or season filters to view all curated wonders across
                Greater Sylhet.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedDistrict('all');
                  setSelectedBiome('all');
                  setSelectedSeason('all');
                  setSortBy('popular');
                }}
                className="mt-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">
              {pagedDestinations.map((dest) => {
                const isSaved = wishlistIds.includes(dest.id);
                return (
                  <article
                    key={dest.id}
                    className="group flex flex-col bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300"
                  >
                    <div className="relative w-full aspect-[4/3] overflow-hidden bg-surface-container">
                      <SafeImage
                        src={dest.image}
                        alt={dest.alt}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                        fallbackLabel={dest.name}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                      <div className="absolute top-space-md left-space-md flex items-center gap-space-xs">
                        {dest.verified && (
                          <span className="px-2.5 py-1 rounded bg-secondary-container text-primary font-label-sm text-label-sm font-bold flex items-center gap-1 shadow-sm">
                            <span className="material-symbols-outlined text-[13px]">verified</span>
                            Verified
                          </span>
                        )}
                        <span className="px-2.5 py-1 rounded bg-surface-container-lowest/90 backdrop-blur-sm text-primary font-label-sm text-label-sm font-semibold shadow-sm">
                          {dest.district}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleWishlist(dest.id)}
                        aria-label={`Save ${dest.name} to wishlist`}
                        className={`absolute top-space-md right-space-md w-9 h-9 rounded-full bg-surface-container-lowest/85 backdrop-blur-md flex items-center justify-center transition-colors shadow-sm cursor-pointer ${
                          isSaved ? 'text-error' : 'text-secondary hover:text-error'
                        }`}
                      >
                        <span
                          className="material-symbols-outlined text-[20px]"
                          style={{ fontVariationSettings: isSaved ? "'FILL' 1" : "'FILL' 0" }}
                        >
                          favorite
                        </span>
                      </button>

                      <div className="absolute bottom-space-md left-space-md">
                        <span className="px-space-xs py-0.5 rounded bg-primary/80 backdrop-blur-md text-on-primary font-label-sm text-label-sm">
                          {dest.categoryLabel}
                        </span>
                      </div>
                    </div>

                    <div className="p-space-lg flex flex-col flex-1 justify-between gap-space-md">
                      <div className="flex flex-col gap-space-xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1 text-tertiary font-label-md text-label-md font-bold tabular-nums">
                            <span
                              className="material-symbols-outlined text-[16px] text-tertiary"
                              style={{ fontVariationSettings: "'FILL' 1" }}
                            >
                              star
                            </span>
                            {dest.rating.toFixed(1)}
                            <span className="text-secondary font-normal">
                              ({dest.reviewCount.toLocaleString()})
                            </span>
                          </div>
                          <span className="font-label-sm text-label-sm text-secondary uppercase tracking-wider">
                            {dest.upazila}
                          </span>
                        </div>

                        <h2 className="font-headline-md text-headline-md text-primary font-bold group-hover:text-primary-container transition-colors">
                          {dest.name}
                        </h2>
                        <p className="font-body-md text-body-md text-secondary line-clamp-2">
                          {dest.description}
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-space-xs py-space-sm bg-surface-container-low rounded-lg px-space-sm text-center">
                        <div className="flex flex-col">
                          <span className="font-label-sm text-label-sm text-secondary">
                            Best Season
                          </span>
                          <span className="font-label-md text-label-md text-primary font-semibold">
                            {dest.bestSeason}
                          </span>
                        </div>
                        <div className="flex flex-col border-x border-outline-variant/40">
                          <span className="font-label-sm text-label-sm text-secondary">
                            Duration
                          </span>
                          <span className="font-label-md text-label-md text-primary font-semibold">
                            {dest.duration}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="font-label-sm text-label-sm text-secondary">
                            Entry Fee
                          </span>
                          <span className="font-label-md text-label-md text-primary font-semibold tabular-nums">
                            {formatPrice(dest.entryFeeBdt, currency)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-space-xs pt-space-xs">
                        <button
                          type="button"
                          onClick={() => onOpenDestination(dest)}
                          className="flex-1 py-2.5 px-space-sm rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md text-label-md font-semibold text-center transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onPlanTripForDestination(dest.name)}
                          className="flex-1 py-2.5 px-space-sm rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold text-center transition-colors shadow-sm cursor-pointer"
                        >
                          Plan Trip
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}

              {/* Dynamic Editorial Curated Highlight Panel */}
              <article className="flex flex-col justify-between bg-primary text-on-primary p-space-xl rounded-xl shadow-lg relative overflow-hidden">
                <div className="absolute -right-8 -bottom-8 w-48 h-48 bg-primary-container/40 rounded-full blur-2xl pointer-events-none" />
                <div className="flex flex-col gap-space-md relative z-10">
                  <span className="inline-flex items-center gap-1.5 px-space-sm py-1 rounded bg-surface-container-lowest/15 text-tertiary-fixed font-label-sm text-label-sm tracking-wider uppercase font-semibold w-fit">
                    <span className="material-symbols-outlined text-[15px]">auto_awesome</span>
                    SylTour Field Curation
                  </span>
                  <h3 className="font-headline-lg text-headline-lg leading-tight text-surface">
                    Can&apos;t Decide on Your Route?
                  </h3>
                  <p className="font-body-md text-body-md text-primary-fixed-dim">
                    Our AI Travel Engine cross-references seasonal rainfall across Meghalaya with
                    water levels across Sunamganj haors to build safe, bespoke expedition plans.
                  </p>
                </div>
                <div className="pt-space-xl relative z-10 flex flex-col gap-space-xs">
                  <button
                    type="button"
                    onClick={() => onNavigate('ai-trip-planner')}
                    className="w-full py-3 px-space-md rounded-lg bg-surface text-primary hover:bg-primary-fixed font-label-md text-label-md font-bold text-center transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">psychology</span>
                    Launch Smart Itinerary Builder
                  </button>
                  <span className="font-label-sm text-label-sm text-primary-fixed-dim/80 text-center">
                    Powered by SylTour Gemini Concierge
                  </span>
                </div>
              </article>
            </div>
          )}
        </div>
      </section>

      {/* Editorial Conservation Banner */}
      <section className="w-full px-margin-mobile lg:px-margin py-space-xl bg-surface-container">
        <div className="max-w-[1320px] mx-auto grid grid-cols-1 md:grid-cols-3 gap-space-lg">
          <div className="flex items-start gap-space-md bg-surface-container-lowest p-space-lg rounded-xl shadow-sm">
            <span className="material-symbols-outlined text-primary text-[32px] p-space-xs bg-secondary-container rounded-lg">
              eco
            </span>
            <div className="flex flex-col">
              <span className="font-headline-sm text-headline-sm text-primary font-bold">
                Leave No Trace
              </span>
              <p className="font-body-sm text-body-sm text-secondary mt-1">
                Single-use plastics are prohibited across Ratargul, Lawachara, and Tanguar Haor
                buffer zones.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-space-md bg-surface-container-lowest p-space-lg rounded-xl shadow-sm">
            <span className="material-symbols-outlined text-primary text-[32px] p-space-xs bg-secondary-container rounded-lg">
              groups_3
            </span>
            <div className="flex flex-col">
              <span className="font-headline-sm text-headline-sm text-primary font-bold">
                Indigenous Guides
              </span>
              <p className="font-body-sm text-body-sm text-secondary mt-1">
                Support Khasi, Manipuri, and Garo host communities with licensed heritage
                interpretation.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-space-md bg-surface-container-lowest p-space-lg rounded-xl shadow-sm">
            <span className="material-symbols-outlined text-primary text-[32px] p-space-xs bg-secondary-container rounded-lg">
              tsunami
            </span>
            <div className="flex flex-col">
              <span className="font-headline-sm text-headline-sm text-primary font-bold">
                Live Water Levels
              </span>
              <p className="font-body-sm text-body-sm text-secondary mt-1">
                Daily updates on upstream rainfall and boat navigation safety during monsoon surges.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pagination & Items Per Page */}
      <section className="w-full px-margin-mobile lg:px-margin py-space-2xl bg-surface">
        <div className="max-w-[1320px] mx-auto flex flex-col md:flex-row items-center justify-between gap-space-lg">
          <div className="flex items-center gap-space-xs font-label-md text-label-md text-secondary">
            <span>Showing:</span>
            <select
              aria-label="Destinations per page"
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-surface-container px-space-xs py-1.5 rounded-lg text-primary font-semibold focus:outline-none cursor-pointer"
            >
              <option value={8}>8 destinations</option>
              <option value={12}>12 destinations</option>
            </select>
            <span className="tabular-nums">per page of {filteredDestinations.length} matches</span>
          </div>

          <nav aria-label="Pagination" className="flex items-center gap-space-xs">
            <button
              type="button"
              aria-label="Previous Page"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="w-10 h-10 rounded-lg bg-surface-container text-secondary hover:text-primary hover:bg-surface-container-high transition-colors flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_left</span>
            </button>
            {Array.from({ length: totalPages }).map((_, idx) => {
              const pageNum = idx + 1;
              const active = pageNum === safePage;
              return (
                <button
                  key={pageNum}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-10 h-10 rounded-lg font-label-md text-label-md font-bold transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              type="button"
              aria-label="Next Page"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="w-10 h-10 rounded-lg bg-surface-container text-primary hover:bg-surface-container-high transition-colors flex items-center justify-center disabled:opacity-40 shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_right</span>
            </button>
          </nav>
        </div>
      </section>
    </div>
  );
};
