import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookingTarget,
  CulinaryDishItem,
  CurrencyCode,
  DestinationItem,
  DistrictSlug,
  HotelItem,
  PageRoute,
  ReviewRecord,
  TourGuideItem,
} from '../types/syltour';
import {
  BRAND_ASSETS,
  DISTRICTS,
} from '../data/syltourData';
import { formatPrice } from '../utils/format';
import { SafeImage } from '../components/SafeImage';
import { ReviewDraftTarget } from '../components/WriteReviewModal';

interface HomePageProps {
  currency: CurrencyCode;
  destinations: DestinationItem[];
  hotels: HotelItem[];
  tourGuides: TourGuideItem[];
  dishes: CulinaryDishItem[];
  reviews: ReviewRecord[];
  onNavigate: (page: PageRoute) => void;
  onExploreDistrict: (district: DistrictSlug) => void;
  onSearchDestinations: (query: string) => void;
  onOpenDestination: (dest: DestinationItem) => void;
  onOpenBooking: (target: BookingTarget) => void;
  onLaunchAiWithPreset: (days: number, focus: string) => void;
  onPlanTripForDestination?: (destName: string) => void;
  onOpenCharter: () => void;
  onOpenWriteReview: (target?: ReviewDraftTarget) => void;
}

const TEASER_PRESETS: Record<
  string,
  { title: string; summary: string; baseCostPerDay: number }
> = {
  'Tea & Monasteries': {
    title: 'The Emerald Monoliths & Deep Swamp',
    summary:
      'Day 1: Ratargul silent rowboat trek. Day 2: Lalakhal turquoise kayak & tea plantation walk. Day 3: Jaflong zero point boulder basin.',
    baseCostPerDay: 4850,
  },
  'Haor Houseboat': {
    title: 'Tanguar Haor Monsoon Houseboat Voyage',
    summary:
      'Sail Tahirpur Ramsar waters aboard a zero-plastic solar Bajra vessel with sunset climbs at Barek Tila & Niladri Lake.',
    baseCostPerDay: 5600,
  },
  'Rainforest Gibbon Trek': {
    title: 'Lawachara Canopy & Satchari Biosphere',
    summary:
      'Dawn wildlife tracking for Western Hoolock Gibbons with licensed naturalists, heritage tea cupping, and forest bungalow nights.',
    baseCostPerDay: 4500,
  },
  'Shatkora Food Trail': {
    title: 'Surma Valley Culinary & Spice Odyssey',
    summary:
      'Braized wild Shatkora beef at Woondaal, ceremonial Chinigura Akhni, Nilkantha Seven-Layer Tea, and Manipuri village hospitality.',
    baseCostPerDay: 4200,
  },
};

const HERO_SLIDES = [
  {
    image: BRAND_ASSETS.heroTeaMist,
    label: 'Sreemangal Tea Terraces · Moulvibazar',
  },
  {
    image: '/src/assets/images/hero_ratargul_mist_1795966877765.jpg',
    label: 'Ratargul Swamp Forest · Sylhet',
  },
  {
    image: '/src/assets/images/hero_tanguar_haor_1795966877955.jpg',
    label: 'Tanguar Haor Wetlands · Sunamganj',
  },
  {
    image: '/src/assets/images/hero_jaflong_emerald_1795966878505.jpg',
    label: 'Jaflong Piyain Valley · Meghalaya Foothills',
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  currency,
  destinations,
  hotels,
  tourGuides,
  dishes,
  reviews,
  onNavigate,
  onExploreDistrict,
  onSearchDestinations,
  onOpenDestination,
  onOpenBooking,
  onLaunchAiWithPreset,
  onPlanTripForDestination,
  onOpenCharter,
  onOpenWriteReview,
}) => {
  const [searchTab, setSearchTab] = useState<'destinations' | 'stays' | 'guides' | 'packages'>(
    'destinations'
  );
  const [searchLocation, setSearchLocation] = useState('Tanguar Haor, Sunamganj');
  const [locationDropdownOpen, setLocationDropdownOpen] = useState(false);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [startDate, setStartDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 3);
    return d;
  });
  const [endDate, setEndDate] = useState<Date | null>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 6);
    return d;
  });
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [guestsLabel, setGuestsLabel] = useState('2 Adults, 1 Eco-Suite');

  const searchTerminalRef = useRef<HTMLDivElement | null>(null);

  const [iconicFilter, setIconicFilter] = useState<string>('All Sanctuary Points');
  const [teaserDays, setTeaserDays] = useState<number>(3);
  const [teaserFocus, setTeaserFocus] = useState<string>('Tea & Monasteries');

  // Hero dark atmospheric background rotation (atomic current/previous prevents crossfade dip)
  const [heroSlide, setHeroSlide] = useState<{ current: number; previous: number }>({
    current: 0,
    previous: 0,
  });

  // Sequential place-by-place showcase state
  const [trailIndex, setTrailIndex] = useState<number>(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(true);
  const [isTrailHovered, setIsTrailHovered] = useState<boolean>(false);
  const trailStripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    HERO_SLIDES.forEach((slide) => {
      const img = new Image();
      img.src = slide.image;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const heroTimer = window.setInterval(() => {
      setHeroSlide((prev) => ({
        previous: prev.current,
        current: (prev.current + 1) % HERO_SLIDES.length,
      }));
    }, 6000);
    return () => window.clearInterval(heroTimer);
  }, []);

  const safeDestinationsCount = Math.max(1, destinations.length);
  const safeTrailIndex = trailIndex % safeDestinationsCount;

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !isAutoPlaying || isTrailHovered || destinations.length === 0) return;

    const timer = window.setInterval(() => {
      setTrailIndex((prev) => (prev + 1) % destinations.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, isTrailHovered, destinations.length]);

  useEffect(() => {
    const strip = trailStripRef.current;
    if (!strip) return;
    const activeEl = strip.querySelector<HTMLElement>(`[data-trail-idx="${safeTrailIndex}"]`);
    if (activeEl) {
      const targetLeft =
        activeEl.offsetLeft - strip.clientWidth / 2 + activeEl.clientWidth / 2;
      strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  }, [safeTrailIndex]);

  const activeTrailPlace = destinations[safeTrailIndex] || destinations[0];

  const iconicDestinations = destinations.filter((d) => {
    if (iconicFilter === 'All Sanctuary Points') {
      const featured = destinations.filter((x) =>
        ['ratargul', 'tanguar-haor', 'bichanakandi'].includes(x.id)
      );
      return featured.length > 0 ? ['ratargul', 'tanguar-haor', 'bichanakandi'].includes(d.id) : true;
    }
    if (iconicFilter === 'Waterfalls') return d.biome === 'Waterfalls' || d.id === 'bichanakandi';
    if (iconicFilter === 'Tea Gardens') return d.biome === 'Tea Gardens';
    if (iconicFilter === 'Swamp Forests') return d.biome === 'Swamp Forests';
    if (iconicFilter === 'Haors & Wetlands') return d.biome === 'Haors & Wetlands';
    return true;
  }).slice(0, 3);

  const featuredHotels: HotelItem[] = hotels.slice(0, 4);
  const featuredGuides: TourGuideItem[] = tourGuides.slice(0, 3);
  const activePreset = TEASER_PRESETS[teaserFocus] || TEASER_PRESETS['Tea & Monasteries'];
  const estimatedTeaserCost = Math.round(activePreset.baseCostPerDay * teaserDays);

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (
        searchTerminalRef.current &&
        !searchTerminalRef.current.contains(event.target as Node)
      ) {
        setLocationDropdownOpen(false);
        setCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const formatShortDate = (date: Date) =>
    date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

  const travelDates = endDate
    ? `${formatShortDate(startDate)} - ${formatShortDate(endDate)}`
    : `${formatShortDate(startDate)} - Select return`;

  const nightsCount = endDate
    ? Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<Date | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(new Date(year, month, day));
    }
    return cells;
  }, [calendarMonth]);

  const handleSelectCalendarDay = (day: Date) => {
    if (day < todayStart) return;
    if (!endDate || day < startDate) {
      if (endDate) {
        setStartDate(day);
        setEndDate(null);
      } else {
        if (day.getTime() === startDate.getTime()) {
          const nextDay = new Date(day);
          nextDay.setDate(nextDay.getDate() + 1);
          setEndDate(nextDay);
        } else {
          setEndDate(day);
        }
      }
      return;
    }
    setStartDate(day);
    setEndDate(null);
  };

  const applyQuickRange = (daysOffset: number, durationDays: number) => {
    const s = new Date(todayStart);
    s.setDate(s.getDate() + daysOffset);
    const e = new Date(s);
    e.setDate(e.getDate() + durationDays);
    setStartDate(s);
    setEndDate(e);
    setCalendarMonth(new Date(s.getFullYear(), s.getMonth(), 1));
    setCalendarOpen(false);
  };

  const locationSuggestions = useMemo(() => {
    const q = searchLocation.trim().toLowerCase();
    const isDefaultVal = q === 'tanguar haor, sunamganj';

    const districtItems = DISTRICTS.map((dist) => ({
      id: `dist-${dist.id}`,
      label: dist.name,
      sub: `${dist.regionTag} · ${dist.attractionCount} Sites`,
      badge: 'District',
      value: dist.name,
      icon: 'map',
    }));

    const destItems = destinations.map((d) => ({
      id: `dest-${d.id}`,
      label: d.name,
      sub: `${d.upazila}, ${d.district}`,
      badge: d.biome,
      value: d.name,
      icon: 'location_on',
    }));

    const stayItems = hotels.map((h) => ({
      id: `hotel-${h.id}`,
      label: h.name,
      sub: `${h.location} · ${h.district}`,
      badge: h.typology,
      value: h.name,
      icon: 'cottage',
    }));

    const pool =
      searchTab === 'stays'
        ? [...stayItems, ...districtItems]
        : [...destItems, ...districtItems, ...stayItems];

    if (!q || isDefaultVal) {
      return pool.slice(0, 7);
    }

    return pool
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.sub.toLowerCase().includes(q) ||
          item.badge.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [searchLocation, searchTab, destinations, hotels]);

  const handleSearchSubmit = () => {
    setLocationDropdownOpen(false);
    setCalendarOpen(false);
    if (searchTab === 'destinations') {
      onSearchDestinations(searchLocation);
    } else if (searchTab === 'stays') {
      onNavigate('hotels');
    } else if (searchTab === 'guides') {
      onNavigate('tour-guides');
    } else {
      onNavigate('tour-packages');
    }
  };

  return (
    <div className="flex flex-col w-full">
      {/* HERO SECTION WITH INTEGRATED SEARCH WIDGET */}
      <section className="relative z-20 w-full -mt-20 overflow-x-clip bg-primary-container">
        <div className="relative w-full min-h-[580px] lg:min-h-[620px] flex items-center justify-center">
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none bg-primary-container">
            <div className="absolute inset-0 opacity-65">
              {HERO_SLIDES.map((slide, idx) => {
                const isCurrent = idx === heroSlide.current;
                const isPrevious = idx === heroSlide.previous && idx !== heroSlide.current;
                return (
                  <img
                    key={slide.image}
                    src={slide.image}
                    alt=""
                    aria-hidden={!isCurrent}
                    loading="eager"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className={`absolute inset-0 w-full h-full object-cover select-none will-change-[opacity] ${
                      isCurrent
                        ? 'z-20 opacity-100 transition-opacity duration-[1800ms] ease-in-out'
                        : isPrevious
                          ? 'z-10 opacity-100 transition-none'
                          : 'z-0 opacity-0 transition-none'
                    }`}
                  />
                );
              })}
            </div>
            <div className="absolute inset-0 z-30 bg-gradient-to-b from-primary/85 via-primary/65 to-surface" />
          </div>

          <div className="relative z-10 w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin pt-24 sm:pt-28 pb-10 lg:pb-12 flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-space-xs px-space-md py-1 rounded-full bg-surface/15 backdrop-blur-md text-surface mb-space-sm shadow-sm">
              <span className="material-symbols-outlined text-[16px] text-tertiary-fixed">eco</span>
              <span className="font-label-sm text-label-sm tracking-widest uppercase text-surface font-semibold">
                The Editorial Gateway to Surma <span className="font-amp">&amp;</span> Barak Valleys
              </span>
            </div>

            <h1 className="font-display-hero text-[2rem] sm:text-[2.5rem] lg:text-[3rem] text-surface max-w-4xl tracking-tight leading-[1.08] mb-space-sm">
              Discover the Soul <span className="font-amp">&amp;</span> Verdant Mist of{' '}
              <span className="italic font-normal text-tertiary-fixed">Sylhet</span>
            </h1>

            <p className="font-body-md text-body-md lg:text-body-lg text-primary-fixed max-w-2xl font-light mb-space-lg text-balance">
              Explore hidden freshwater swamps, undulating vintage tea gardens, and crystal-clear
              stone rivers across Sylhet, Sunamganj, Moulvibazar, and Habiganj.
            </p>

            {/* Floating Multi-Service Search Terminal */}
            <div
              ref={searchTerminalRef}
              className="relative z-30 w-full max-w-5xl bg-surface-container-lowest/95 backdrop-blur-xl rounded-xl shadow-xl p-space-sm sm:p-space-md text-left transition-all"
            >
              <div
                className="flex items-center gap-space-xs pb-space-sm mb-space-sm overflow-x-auto scrollbar-none"
                role="tablist"
                aria-label="Search category"
              >
                {[
                  { id: 'destinations', icon: 'explore', label: 'Destinations' },
                  { id: 'stays', icon: 'cottage', label: 'Stays & Tea Bungalows' },
                  { id: 'guides', icon: 'person_pin_circle', label: 'Licensed Guides' },
                  { id: 'packages', icon: 'travel_explore', label: 'Eco Packages' },
                ].map((tab) => {
                  const active = searchTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() =>
                        setSearchTab(
                          tab.id as 'destinations' | 'stays' | 'guides' | 'packages'
                        )
                      }
                      className={`px-space-md py-space-xs rounded-lg font-label-md text-label-md flex items-center gap-space-xs transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-primary text-on-primary font-semibold shadow-sm'
                          : 'text-on-surface-variant hover:text-primary hover:bg-surface-container'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-space-sm items-center">
                {/* Location / Sanctuary with Live Suggestions */}
                <div className="md:col-span-4 relative">
                  <div className="bg-surface-container-low rounded-lg p-space-sm hover:bg-surface-container transition-colors">
                    <label
                      htmlFor="hero-location-input"
                      className="block font-label-sm text-label-sm text-secondary uppercase font-semibold"
                    >
                      Location / Sanctuary
                    </label>
                    <div className="flex items-center gap-space-xs mt-0.5">
                      <span className="material-symbols-outlined text-primary text-[20px] shrink-0">
                        location_on
                      </span>
                      <input
                        id="hero-location-input"
                        type="text"
                        autoComplete="off"
                        value={searchLocation}
                        onFocus={() => {
                          setLocationDropdownOpen(true);
                          setCalendarOpen(false);
                        }}
                        onChange={(e) => {
                          setSearchLocation(e.target.value);
                          setLocationDropdownOpen(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSearchSubmit();
                          if (e.key === 'Escape') setLocationDropdownOpen(false);
                        }}
                        placeholder="Jaflong, Tanguar Haor, Sreemangal..."
                        className="w-full min-w-0 bg-transparent font-body-md text-body-md text-on-surface focus:outline-none placeholder:text-outline font-medium"
                      />
                      {searchLocation && (
                        <button
                          type="button"
                          aria-label="Clear location"
                          onClick={() => {
                            setSearchLocation('');
                            setLocationDropdownOpen(true);
                          }}
                          className="text-secondary hover:text-primary p-0.5 rounded-full cursor-pointer shrink-0"
                        >
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {locationDropdownOpen && (
                    <div
                      role="listbox"
                      aria-label="Location suggestions"
                      className="absolute left-0 right-0 top-full mt-2 z-50 bg-surface-container-lowest rounded-xl shadow-2xl border border-outline-variant/30 overflow-hidden"
                    >
                      <div className="px-3.5 py-2 bg-surface-container-low flex items-center justify-between border-b border-outline-variant/20">
                        <span className="font-label-sm text-[11px] uppercase tracking-wider font-semibold text-secondary">
                          {searchTab === 'stays'
                            ? 'Suggested Resorts & Districts'
                            : 'Suggested Sylhet Sanctuaries'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setLocationDropdownOpen(false)}
                          className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                      <div className="max-h-64 overflow-y-auto divide-y divide-outline-variant/15">
                        {locationSuggestions.length === 0 ? (
                          <div className="p-4 text-center font-body-sm text-body-sm text-secondary">
                            No matching sanctuary found. Try Sylhet, Jaflong, Ratargul, or Tanguar
                            Haor.
                          </div>
                        ) : (
                          locationSuggestions.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              role="option"
                              onClick={() => {
                                setSearchLocation(item.value);
                                setLocationDropdownOpen(false);
                              }}
                              className="w-full px-3.5 py-2.5 text-left hover:bg-surface-container-low transition-colors flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                                  {item.icon}
                                </span>
                                <div className="flex flex-col min-w-0">
                                  <span className="font-label-md text-label-md text-primary font-semibold truncate">
                                    {item.label}
                                  </span>
                                  <span className="font-body-sm text-xs text-secondary truncate">
                                    {item.sub}
                                  </span>
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded bg-secondary-container/70 text-primary text-[11px] font-semibold shrink-0">
                                {item.badge}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Travel Timeline with Interactive Calendar Picker */}
                <div className="md:col-span-3 relative">
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarOpen((v) => !v);
                      setLocationDropdownOpen(false);
                    }}
                    aria-expanded={calendarOpen}
                    aria-label="Choose travel dates"
                    className="w-full text-left bg-surface-container-low rounded-lg p-space-sm hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    <span className="block font-label-sm text-label-sm text-secondary uppercase font-semibold">
                      Travel Timeline
                    </span>
                    <div className="flex items-center justify-between gap-space-xs mt-0.5">
                      <div className="flex items-center gap-space-xs min-w-0">
                        <span className="material-symbols-outlined text-primary text-[20px] shrink-0">
                          calendar_month
                        </span>
                        <span className="font-body-md text-body-md text-on-surface font-medium truncate tabular-nums">
                          {travelDates}
                        </span>
                      </div>
                      <span className="material-symbols-outlined text-secondary text-[18px] shrink-0">
                        {calendarOpen ? 'expand_less' : 'expand_more'}
                      </span>
                    </div>
                  </button>

                  {calendarOpen && (
                    <div
                      role="dialog"
                      aria-label="Travel dates calendar"
                      className="absolute left-0 sm:left-auto sm:right-0 md:left-0 top-full mt-2 z-50 w-[300px] sm:w-[320px] max-w-[calc(100vw-2.5rem)] bg-surface-container-lowest rounded-xl shadow-2xl border border-outline-variant/30 p-4 flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          aria-label="Previous month"
                          onClick={() =>
                            setCalendarMonth(
                              (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                            )
                          }
                          className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container text-primary flex items-center justify-center cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            chevron_left
                          </span>
                        </button>
                        <span className="font-headline-sm text-sm font-bold text-primary">
                          {calendarMonth.toLocaleDateString('en-US', {
                            month: 'long',
                            year: 'numeric',
                          })}
                        </span>
                        <button
                          type="button"
                          aria-label="Next month"
                          onClick={() =>
                            setCalendarMonth(
                              (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                            )
                          }
                          className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container text-primary flex items-center justify-center cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            chevron_right
                          </span>
                        </button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-secondary">
                        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
                          <span key={w} className="py-1">
                            {w}
                          </span>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center">
                        {calendarDays.map((day, idx) => {
                          if (!day) return <span key={`empty-${idx}`} />;
                          const isPast = day < todayStart;
                          const isStart = day.getTime() === startDate.getTime();
                          const isEnd = endDate ? day.getTime() === endDate.getTime() : false;
                          const inRange =
                            endDate && day > startDate && day < endDate;

                          return (
                            <button
                              key={day.toISOString()}
                              type="button"
                              disabled={isPast}
                              onClick={() => handleSelectCalendarDay(day)}
                              className={`h-8 w-full rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                                isPast
                                  ? 'text-outline/40 cursor-not-allowed'
                                  : isStart || isEnd
                                    ? 'bg-primary text-on-primary shadow-sm cursor-pointer'
                                    : inRange
                                      ? 'bg-primary-fixed/60 text-on-primary-fixed cursor-pointer'
                                      : 'text-on-surface hover:bg-surface-container cursor-pointer'
                              }`}
                            >
                              {day.getDate()}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-outline-variant/20">
                        <button
                          type="button"
                          onClick={() => applyQuickRange(2, 2)}
                          className="px-2.5 py-1 rounded-full bg-surface-container text-[11px] font-semibold text-primary hover:bg-secondary-container cursor-pointer"
                        >
                          2 Nights
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuickRange(3, 3)}
                          className="px-2.5 py-1 rounded-full bg-surface-container text-[11px] font-semibold text-primary hover:bg-secondary-container cursor-pointer"
                        >
                          3 Nights
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuickRange(5, 4)}
                          className="px-2.5 py-1 rounded-full bg-surface-container text-[11px] font-semibold text-primary hover:bg-secondary-container cursor-pointer"
                        >
                          4-Night Haor
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-medium text-secondary tabular-nums">
                          {endDate
                            ? `${nightsCount} ${nightsCount === 1 ? 'Night' : 'Nights'} selected`
                            : 'Select return date'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCalendarOpen(false)}
                          className="px-3 py-1 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="md:col-span-3 bg-surface-container-low rounded-lg p-space-sm hover:bg-surface-container transition-colors">
                  <label className="block font-label-sm text-label-sm text-secondary uppercase font-semibold">
                    Explorers &amp; Rooms
                  </label>
                  <div className="flex items-center gap-space-xs mt-0.5">
                    <span className="material-symbols-outlined text-primary text-[20px]">
                      group
                    </span>
                    <select
                      aria-label="Explorers and Rooms"
                      value={guestsLabel}
                      onChange={(e) => setGuestsLabel(e.target.value)}
                      className="w-full bg-transparent font-body-md text-body-md text-on-surface focus:outline-none font-medium cursor-pointer"
                    >
                      <option value="2 Adults, 1 Eco-Suite">2 Adults, 1 Eco-Suite</option>
                      <option value="4 Adults, 2 Villas">4 Adults, 2 Villas</option>
                      <option value="Solo Explorer">Solo Explorer</option>
                      <option value="8 Guests, Houseboat">8 Guests, Houseboat</option>
                    </select>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <button
                    type="button"
                    onClick={handleSearchSubmit}
                    className="w-full h-14 bg-primary hover:bg-primary-container text-on-primary rounded-lg font-label-lg text-label-lg font-semibold flex items-center justify-center gap-space-xs shadow-md transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <span>Explore Sylhet</span>
                    <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                  </button>
                </div>
              </div>

              <div className="mt-space-md pt-space-xs flex flex-wrap items-center gap-space-xs">
                <span className="font-label-sm text-label-sm text-secondary font-semibold uppercase tracking-wider">
                  Trending:
                </span>
                {[
                  { label: 'Ratargul Swamp Forest', q: 'Ratargul' },
                  { label: 'Bichanakandi River', q: 'Bichanakandi' },
                  { label: 'Lawachara Rainforest', q: 'Lawachara' },
                  { label: 'Madhabkunda Falls', q: 'Madhabkunda' },
                ].map((tag) => (
                  <button
                    key={tag.q}
                    type="button"
                    onClick={() => onSearchDestinations(tag.q)}
                    className="px-space-sm py-0.5 rounded-full bg-surface-container text-on-surface text-label-sm font-label-sm hover:bg-secondary-container transition-colors cursor-pointer"
                  >
                    {tag.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subtle Scene Switcher & Caption */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs text-primary font-medium">
              <span className="tabular-nums opacity-85">
                {HERO_SLIDES[heroSlide.current].label}
              </span>
              <div className="flex items-center gap-1.5" role="group" aria-label="Hero backdrop scenes">
                {HERO_SLIDES.map((slide, idx) => {
                  const active = idx === heroSlide.current;
                  return (
                    <button
                      key={slide.label}
                      type="button"
                      onClick={() =>
                        setHeroSlide((prev) =>
                          prev.current === idx ? prev : { previous: prev.current, current: idx }
                        )
                      }
                      aria-label={`Show scene: ${slide.label}`}
                      aria-pressed={active}
                      className="py-2 px-0.5 cursor-pointer flex items-center"
                    >
                      <span
                        className={`block h-1 rounded-full transition-all duration-300 ${
                          active ? 'w-7 bg-primary' : 'w-3 bg-primary/30 hover:bg-primary/60'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SEQUENTIAL SYLHET PLACE-BY-PLACE SHOWCASE */}
      <section
        aria-label="Sequential Sylhet Sanctuary Tour"
        onMouseEnter={() => setIsTrailHovered(true)}
        onMouseLeave={() => setIsTrailHovered(false)}
        className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin pt-space-2xl pb-space-lg"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-space-lg gap-space-md">
          <div>
            <div className="flex items-center gap-space-xs text-tertiary font-label-md text-label-md uppercase tracking-widest font-semibold mb-space-xs">
              <span className="material-symbols-outlined text-[18px]">explore</span>
              <span>Sylhet Sanctuary Trail</span>
            </div>
            <h2 className="font-headline-xl text-headline-xl text-on-surface font-semibold">
              Journey Through Sylhet, One Place After Another
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1.5 rounded-lg bg-surface-container text-primary font-label-md text-label-md font-bold tabular-nums">
              {String(safeTrailIndex + 1).padStart(2, '0')} / {String(destinations.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              aria-label="Previous Sylhet destination"
              onClick={() =>
                setTrailIndex((prev) => (prev - 1 + safeDestinationsCount) % safeDestinationsCount)
              }
              className="w-10 h-10 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-primary shadow-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_left</span>
            </button>
            <button
              type="button"
              aria-label={isAutoPlaying ? 'Pause automatic tour' : 'Resume automatic tour'}
              onClick={() => setIsAutoPlaying((p) => !p)}
              className="h-10 px-3.5 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-primary shadow-sm flex items-center gap-1.5 font-label-md text-label-md font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">
                {isAutoPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span>{isAutoPlaying ? 'Auto-Play' : 'Paused'}</span>
            </button>
            <button
              type="button"
              aria-label="Next Sylhet destination"
              onClick={() => setTrailIndex((prev) => (prev + 1) % safeDestinationsCount)}
              className="w-10 h-10 rounded-lg bg-primary hover:bg-primary-container text-on-primary shadow-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_right</span>
            </button>
          </div>
        </div>

        {/* Featured Sequential Spotlight Card */}
        {activeTrailPlace && (
        <div className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-md grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 relative min-h-[320px] lg:min-h-[430px] overflow-hidden bg-primary-container">
            <SafeImage
              key={activeTrailPlace.id}
              src={activeTrailPlace.image}
              alt={activeTrailPlace.alt}
              className="w-full h-full object-cover transition-opacity duration-500"
              fallbackLabel={activeTrailPlace.name}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

            <div className="absolute top-space-md left-space-md flex items-center gap-2">
              <span className="px-3 py-1 rounded-md bg-primary/90 backdrop-blur-md text-on-primary font-label-sm text-label-sm font-semibold tabular-nums">
                Stop {String(safeTrailIndex + 1).padStart(2, '0')} · {activeTrailPlace.district}
              </span>
            </div>

            <div className="absolute top-space-md right-space-md bg-surface-container-lowest/95 backdrop-blur-md px-3 py-1 rounded-md flex items-center gap-1 font-label-sm text-label-sm font-bold text-primary tabular-nums">
              <span
                className="material-symbols-outlined text-[15px] text-tertiary"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                star
              </span>
              <span>{activeTrailPlace.rating.toFixed(1)}</span>
              <span className="text-secondary font-normal">
                ({activeTrailPlace.reviewCount.toLocaleString()})
              </span>
            </div>

            <div className="absolute bottom-space-md left-space-md right-space-md text-surface flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="font-label-sm text-label-sm text-tertiary-fixed uppercase tracking-wider font-semibold">
                  {activeTrailPlace.upazila} · {activeTrailPlace.biome}
                </p>
                <h3 className="font-headline-lg text-headline-lg text-surface font-semibold mt-0.5">
                  {activeTrailPlace.name}
                </h3>
              </div>
              <span className="font-label-sm text-label-sm text-primary-fixed tabular-nums shrink-0">
                Best Season: {activeTrailPlace.bestSeason}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 p-space-lg lg:p-space-xl flex flex-col justify-between gap-space-md bg-surface-container-lowest">
            <div className="flex flex-col gap-space-md">
              <div className="flex items-center justify-between text-label-sm font-label-sm text-secondary">
                <span>{activeTrailPlace.categoryLabel}</span>
                <span className="tabular-nums">Suggested: {activeTrailPlace.duration}</span>
              </div>

              <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed">
                {activeTrailPlace.description}
              </p>

              <div className="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-2">
                <span className="font-label-sm text-label-sm text-primary uppercase tracking-wider font-semibold">
                  Trail Highlights
                </span>
                <ul className="flex flex-col gap-1.5">
                  {activeTrailPlace.highlights.map((hl) => (
                    <li
                      key={hl}
                      className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface"
                    >
                      <span className="material-symbols-outlined text-[16px] text-primary mt-0.5 shrink-0">
                        eco
                      </span>
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-space-sm border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-label-sm text-label-sm text-secondary block">
                  Permit <span className="font-amp">&amp;</span> Entry
                </span>
                <span className="font-headline-sm text-headline-sm text-primary font-bold tabular-nums">
                  {activeTrailPlace.entryFeeBdt === 0
                    ? 'Free Entry'
                    : formatPrice(activeTrailPlace.entryFeeBdt, currency)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDestination(activeTrailPlace)}
                  className="px-4 py-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md text-label-md font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  View Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onPlanTripForDestination) {
                      onPlanTripForDestination(activeTrailPlace.name);
                    } else {
                      onSearchDestinations(activeTrailPlace.name);
                    }
                  }}
                  className="px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[16px] text-tertiary-fixed">
                    auto_awesome
                  </span>
                  <span>Plan Visit</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Sequential Thumbnail Stepper Strip */}
        <div
          ref={trailStripRef}
          className="mt-space-md flex items-center gap-2.5 overflow-x-auto scrollbar-none pb-2"
        >
          {destinations.map((place, idx) => {
            const active = idx === safeTrailIndex;
            return (
              <button
                key={place.id}
                type="button"
                data-trail-idx={idx}
                onClick={() => setTrailIndex(idx)}
                className={`flex items-center gap-2.5 p-2 pr-3.5 rounded-xl shrink-0 text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary shadow-md'
                    : 'bg-surface-container-lowest hover:bg-surface-container text-on-surface shadow-xs'
                }`}
              >
                <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0">
                  <SafeImage
                    src={place.image}
                    alt={place.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={place.name}
                  />
                </div>
                <div className="min-w-0">
                  <span
                    className={`block font-label-sm text-label-sm tabular-nums ${
                      active ? 'text-tertiary-fixed' : 'text-secondary'
                    }`}
                  >
                    {String(idx + 1).padStart(2, '0')} · {place.district}
                  </span>
                  <span className="block font-label-md text-label-md font-semibold whitespace-nowrap max-w-[165px] truncate">
                    {place.name}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* DISTRICT CARDS SECTION */}
      <section className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-2xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-space-xl gap-space-md">
          <div>
            <div className="flex items-center gap-space-xs text-tertiary font-label-md text-label-md uppercase tracking-widest font-semibold mb-space-xs">
              <span className="material-symbols-outlined text-[18px]">map</span>
              <span>Regional Topography</span>
            </div>
            <h2 className="font-headline-xl text-headline-xl text-on-surface font-semibold">
              Explore Greater Sylhet by District
            </h2>
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-md">
            Four distinct ecosystems: from the crystalline boulder basins of northern borders to the
            submerged monsoon wetlands of the deep south.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md">
          {DISTRICTS.map((dist) => {
            const liveCount = destinations.filter((d) => d.district === dist.id).length;
            return (
            <button
              key={dist.id}
              type="button"
              onClick={() => onExploreDistrict(dist.id)}
              className="group relative rounded-xl overflow-hidden bg-surface-container-lowest shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col text-left cursor-pointer"
            >
              <div className="relative h-64 w-full overflow-hidden">
                <SafeImage
                  src={dist.image}
                  alt={dist.alt}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  fallbackLabel={dist.name}
                />
                <span className="absolute top-space-sm right-space-sm bg-surface-container-lowest/90 backdrop-blur-md px-space-sm py-0.5 rounded font-label-sm text-label-sm font-semibold text-primary tabular-nums">
                  {liveCount || dist.attractionCount} Attractions
                </span>
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-space-md left-space-md right-space-md">
                  <span className="font-label-sm text-label-sm text-tertiary-fixed uppercase font-semibold">
                    {dist.regionTag}
                  </span>
                  <h3 className="font-headline-md text-headline-md text-surface font-semibold">
                    {dist.name}
                  </h3>
                </div>
              </div>
              <div className="p-space-md flex-1 flex flex-col justify-between bg-surface-container-lowest w-full">
                <p className="font-body-sm text-body-sm text-on-surface-variant mb-space-md">
                  {dist.description}
                </p>
                <div className="flex items-center justify-between pt-space-xs text-primary font-label-md text-label-md font-semibold">
                  <span>Explore District</span>
                  <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1 transition-transform">
                    arrow_right_alt
                  </span>
                </div>
              </div>
            </button>
          );})}
        </div>
      </section>

      {/* POPULAR HANDPICKED DESTINATIONS WITH FILTER PILLS */}
      <section className="w-full bg-surface-container-low py-space-2xl">
        <div className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-space-lg gap-space-md">
            <div>
              <span className="font-label-sm text-label-sm text-tertiary-container uppercase tracking-widest font-semibold block mb-space-xs">
                Handpicked Curations
              </span>
              <h2 className="font-headline-xl text-headline-xl text-on-surface font-semibold">
                Iconic Wonders of Sylhet
              </h2>
            </div>

            <div className="flex items-center gap-space-xs flex-wrap">
              {[
                'All Sanctuary Points',
                'Waterfalls',
                'Tea Gardens',
                'Swamp Forests',
                'Haors & Wetlands',
              ].map((pill) => {
                const active = iconicFilter === pill;
                return (
                  <button
                    key={pill}
                    type="button"
                    onClick={() => setIconicFilter(pill)}
                    className={`px-space-md py-1.5 rounded-full font-label-md text-label-md font-medium transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'bg-surface-container-lowest text-on-surface-variant hover:text-primary'
                    }`}
                  >
                    {pill}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">
            {iconicDestinations.map((dest) => (
              <div
                key={dest.id}
                className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col"
              >
                <div className="relative h-60 overflow-hidden">
                  <SafeImage
                    src={dest.image}
                    alt={dest.alt}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                    fallbackLabel={dest.name}
                  />
                  <span className="absolute top-space-sm left-space-sm bg-primary/90 backdrop-blur-md text-on-primary px-space-sm py-0.5 rounded font-label-sm text-label-sm">
                    {dest.categoryLabel}
                  </span>
                  <div className="absolute bottom-space-sm right-space-sm bg-surface-container-lowest/90 backdrop-blur-md px-space-sm py-0.5 rounded flex items-center gap-1 font-label-sm text-label-sm font-semibold text-on-surface tabular-nums">
                    <span className="material-symbols-outlined text-tertiary text-[14px]">star</span>
                    {dest.rating.toFixed(1)} ({(dest.reviewCount / 1000).toFixed(1)}k reviews)
                  </div>
                </div>
                <div className="p-space-md flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm mb-space-xs">
                      <span>{dest.upazila}</span>
                      <span className="font-semibold text-primary">Best: {dest.bestSeason}</span>
                    </div>
                    <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold mb-space-xs">
                      {dest.name}
                    </h3>
                    <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-2 mb-space-md">
                      {dest.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between bg-surface-container-low -mx-space-md -mb-space-md px-space-md py-space-sm">
                    <div>
                      <span className="font-label-sm text-label-sm text-secondary block">
                        Permit <span className="font-amp">&amp;</span> Entry
                      </span>
                      <span className="font-label-lg text-label-lg font-bold text-on-surface tabular-nums">
                        {dest.entryFeeBdt === 0
                          ? 'Free Entry'
                          : formatPrice(dest.entryFeeBdt, currency)}
                        {dest.entryFeeBdt > 0 && (
                          <span className="text-label-sm text-secondary font-normal">
                            {' '}
                            / visitor
                          </span>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDestination(dest)}
                      className="px-space-md py-1.5 rounded bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-primary-container transition-colors cursor-pointer"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CURATED LUXURY ECO-RESORTS & TEA BUNGALOWS */}
      <section className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-2xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-space-xl gap-space-md">
          <div>
            <div className="flex items-center gap-space-xs text-tertiary font-label-md text-label-md uppercase tracking-widest font-semibold mb-space-xs">
              <span className="material-symbols-outlined text-[18px]">bed</span>
              <span>Sanctuaries of Rest</span>
            </div>
            <h2 className="font-headline-xl text-headline-xl text-on-surface font-semibold">
              Curated Luxury Eco-Resorts <span className="font-amp">&amp;</span> Tea Bungalows
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('hotels')}
            className="inline-flex items-center gap-space-xs text-primary font-label-lg text-label-lg font-semibold hover:underline cursor-pointer"
          >
            <span>View all {hotels.length} registered boutique stays</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-lg">
          {featuredHotels.map((stay) => (
            <div
              key={stay.id}
              className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col"
            >
              <div className="relative h-56 overflow-hidden">
                <SafeImage
                  src={stay.image}
                  alt={stay.alt}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                  fallbackLabel={stay.name}
                />
                <span className="absolute top-space-sm left-space-sm bg-surface-container-lowest/90 backdrop-blur-md px-space-sm py-0.5 rounded font-label-sm text-label-sm font-semibold text-primary">
                  {stay.district}
                </span>
                <div className="absolute bottom-space-sm right-space-sm bg-surface-container-lowest/90 px-space-sm py-0.5 rounded font-label-sm text-label-sm font-semibold text-tertiary-container flex items-center gap-0.5 tabular-nums">
                  <span className="material-symbols-outlined text-[14px]">star</span>
                  {(stay.score / 2).toFixed(1)} ({stay.reviewCount})
                </div>
              </div>
              <div className="p-space-md flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold mb-1">
                    {stay.name}
                  </h3>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mb-space-sm">
                    {stay.location}
                  </p>
                  <div className="flex flex-wrap gap-1 mb-space-md">
                    {stay.amenities.slice(0, 3).map((a) => (
                      <span
                        key={a.label}
                        className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container text-label-sm font-label-sm"
                      >
                        {a.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-space-xs">
                  <div>
                    <span className="font-label-sm text-label-sm text-secondary block">From</span>
                    <span className="font-label-lg text-label-lg font-bold text-primary tabular-nums">
                      {formatPrice(stay.priceBdt, currency)}{' '}
                      <span className="font-normal text-secondary text-label-sm">/ night</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenBooking({
                        type: 'stay',
                        targetId: stay.id,
                        partnerId: stay.ownerId,
                        title: stay.name,
                        subtitle: stay.selectedRoom,
                        priceBdt: stay.priceBdt,
                        unitLabel: '/ night',
                        image: stay.image,
                      })
                    }
                    className="px-space-md py-1.5 rounded bg-tertiary-container text-on-tertiary font-label-md text-label-md font-semibold hover:bg-tertiary transition-colors cursor-pointer"
                  >
                    Reserve
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* INTERACTIVE AI TRIP PLANNER TEASER BANNER */}
      <section className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-xl">
        <div className="relative rounded-2xl overflow-hidden bg-primary p-space-lg lg:p-space-2xl text-on-primary shadow-xl">
          <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-primary-container blur-3xl opacity-60 pointer-events-none" />
          <div className="absolute -left-20 -bottom-20 w-80 h-80 rounded-full bg-tertiary-container blur-3xl opacity-40 pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-center">
            <div className="lg:col-span-7 flex flex-col">
              <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-surface/10 backdrop-blur-md w-max mb-space-md">
                <span className="material-symbols-outlined text-[16px] text-tertiary-fixed">
                  auto_awesome
                </span>
                <span className="font-label-sm text-label-sm text-tertiary-fixed font-semibold tracking-wider uppercase">
                  Algorithmic Travel Curation
                </span>
              </div>

              <h2 className="font-headline-xl text-headline-xl text-surface font-semibold mb-space-sm leading-tight">
                Plan Your Bespoke Sylhet Journey in{' '}
                <span className="tabular-nums font-bold">30</span> Seconds with AI
              </h2>
              <p className="font-body-md text-body-md text-primary-fixed-dim max-w-xl mb-space-xl">
                Choose your tempo, budget tier, and thematic interests. SylTour maps optimal ferry
                connections, guide schedules, and verified eco-stays.
              </p>

              <div className="bg-surface-container-lowest/10 backdrop-blur-md p-space-md rounded-xl flex flex-col gap-space-md">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-label-md text-label-md text-surface font-medium">
                      Trip Duration
                    </span>
                    <span className="font-label-sm text-label-sm text-tertiary-fixed font-bold tabular-nums">
                      {teaserDays} Days / {Math.max(1, teaserDays - 1)} Nights
                    </span>
                  </div>
                  <input
                    aria-label="Trip duration in days"
                    type="range"
                    min={2}
                    max={7}
                    value={teaserDays}
                    onChange={(e) => setTeaserDays(Number(e.target.value))}
                    className="w-full accent-tertiary-fixed cursor-pointer h-1.5 bg-surface/20 rounded-lg"
                  />
                </div>
                <div className="flex flex-wrap gap-space-xs pt-1">
                  <span className="font-label-sm text-label-sm text-surface/80 mr-1 flex items-center">
                    Focus:
                  </span>
                  {Object.keys(TEASER_PRESETS).map((focusKey) => {
                    const active = teaserFocus === focusKey;
                    return (
                      <button
                        key={focusKey}
                        type="button"
                        onClick={() => setTeaserFocus(focusKey)}
                        className={`px-2.5 py-1 rounded-md text-label-sm font-label-sm transition-colors cursor-pointer ${
                          active
                            ? 'bg-tertiary-fixed text-on-tertiary-fixed font-semibold'
                            : 'bg-surface/10 text-surface hover:bg-surface/20'
                        }`}
                      >
                        {focusKey}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-surface-container-lowest rounded-xl p-space-lg text-on-surface shadow-lg flex flex-col">
                <div className="flex items-center justify-between pb-space-sm mb-space-sm">
                  <div className="flex items-center gap-space-xs">
                    <span className="material-symbols-outlined text-primary text-[20px]">
                      route
                    </span>
                    <span className="font-label-md text-label-md font-semibold text-primary">
                      Simulated Eco-Itinerary
                    </span>
                  </div>
                  <span className="font-label-sm text-label-sm px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-semibold">
                    Ready
                  </span>
                </div>
                <h4 className="font-headline-sm text-headline-sm text-on-surface font-semibold mb-space-xs">
                  &ldquo;{activePreset.title}&rdquo;
                </h4>
                <p className="font-body-sm text-body-sm text-on-surface-variant mb-space-md">
                  {activePreset.summary}
                </p>
                <div className="bg-surface-container-low p-space-sm rounded-lg mb-space-md flex items-center justify-between">
                  <div>
                    <span className="font-label-sm text-label-sm text-secondary block">
                      Estimated Cost (2 Persons)
                    </span>
                    <span className="font-headline-sm text-headline-sm text-primary font-bold tabular-nums">
                      {formatPrice(estimatedTeaserCost, currency)}
                    </span>
                  </div>
                  <span className="font-label-sm text-label-sm text-secondary">
                    All transfers + eco guides
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onLaunchAiWithPreset(teaserDays, teaserFocus)}
                  className="w-full py-space-sm bg-primary hover:bg-primary-container text-on-primary rounded font-label-md text-label-md font-semibold text-center transition-all flex items-center justify-center gap-space-xs cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-tertiary-fixed">
                    auto_awesome
                  </span>
                  <span>Launch Full AI Itinerary Planner</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CERTIFIED SYLHETI LOCAL TOUR GUIDES */}
      <section className="w-full bg-surface-container-low py-space-2xl">
        <div className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-space-xl gap-space-md">
            <div>
              <div className="flex items-center gap-space-xs text-tertiary font-label-md text-label-md uppercase tracking-widest font-semibold mb-space-xs">
                <span className="material-symbols-outlined text-[18px]">verified</span>
                <span>Ancestral Knowledge</span>
              </div>
              <h2 className="font-headline-xl text-headline-xl text-on-surface font-semibold">
                Certified Sylheti Local Tour Guides
              </h2>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-md">
              Explore alongside government-licensed naturalist guides deeply rooted in the
              folklore, birding habits, and indigenous dialects of the region.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-space-lg">
            {featuredGuides.map((guide) => (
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
                        SylTour Verified
                      </span>
                      <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate">
                        {guide.name}
                      </h3>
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
                        <span className="material-symbols-outlined text-[14px] text-tertiary">
                          star
                        </span>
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
      </section>

      {/* SIGNATURE SYLHETI CULINARY FLAVORS */}
      <section className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-2xl">
        <div className="text-center max-w-3xl mx-auto mb-space-xl">
          <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-widest font-semibold block mb-space-xs">
            Gastronomic Heritage
          </span>
          <h2 className="font-headline-xl text-headline-xl text-on-surface font-semibold mb-space-sm">
            Signature Sylheti Culinary Flavors
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant">
            From the citrusy tang of indigenous Shatkora fruit to the storied multi-toned layers of
            Sreemangal tea, savor dishes found nowhere else on earth.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md">
          {dishes.slice(0, 4).map((dish) => (
            <button
              key={dish.id}
              type="button"
              onClick={() => onNavigate('restaurants-and-food')}
              className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col text-left cursor-pointer"
            >
              <div className="h-48 w-full overflow-hidden">
                <SafeImage
                  src={dish.image}
                  alt={dish.alt}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                  fallbackLabel={dish.name}
                />
              </div>
              <div className="p-space-md flex-1 flex flex-col justify-between">
                <div>
                  <span className="font-label-sm text-label-sm text-tertiary font-semibold uppercase">
                    {dish.category}
                  </span>
                  <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold mt-1 mb-space-xs">
                    {dish.name}
                  </h3>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mb-space-md">
                    {dish.description}
                  </p>
                </div>
                <div className="font-label-sm text-label-sm text-secondary">
                  Recommended:{' '}
                  <span className="font-semibold text-on-surface">{dish.restaurant}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* TRAVELER STORIES & PROOF METRICS */}
      <section className="w-full bg-surface-container-low py-space-2xl">
        <div className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-space-md pb-space-2xl">
            {[
              { value: '45,000+', label: 'Conscious Explorers Guided' },
              { value: `${tourGuides.length}`, label: 'Certified Eco-Licensed Guides' },
              { value: `${hotels.length}`, label: 'Verified Boutique Tea Estates' },
              { value: '24/7', label: 'Sylhet On-Ground Assistance' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="flex flex-col items-center text-center p-space-md bg-surface-container-lowest rounded-xl shadow-sm"
              >
                <span className="font-headline-xl text-headline-xl text-primary font-bold tabular-nums">
                  {stat.value}
                </span>
                <span className="font-label-md text-label-md text-on-surface-variant mt-1">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-space-xl">
            <div className="max-w-2xl">
              <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-widest font-semibold block mb-space-xs">
                Voices of the Valley
              </span>
              <h2 className="font-headline-xl text-headline-xl text-on-surface font-semibold">
                Verified Traveler Experiences
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                Authentic field notes shared by verified SylTour guests across Sylhet, Sunamganj, Moulvibazar, and Habiganj.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenWriteReview()}
              className="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold inline-flex items-center gap-2 transition-colors shadow-sm cursor-pointer whitespace-nowrap shrink-0 w-fit"
            >
              <span className="material-symbols-outlined text-[18px]">rate_review</span>
              Write a Review
            </button>
          </div>

          {(() => {
            const visibleReviews = reviews.filter((r) => !r.hidden);
            const curatedReviews = [
              ...visibleReviews.filter((r) => r.featuredOnHome),
              ...visibleReviews.filter((r) => !r.featuredOnHome),
            ].slice(0, 3);

            if (curatedReviews.length === 0) {
              return (
                <div className="bg-surface-container-lowest rounded-xl p-8 md:p-10 shadow-sm border border-outline-variant/25 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div className="max-w-xl">
                    <div className="flex items-center gap-1 text-tertiary mb-2">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <span
                          key={s}
                          className="material-symbols-outlined text-[18px]"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          star
                        </span>
                      ))}
                    </div>
                    <h3 className="font-headline-md text-headline-md text-primary font-semibold">
                      Be the first to leave a verified Sylhet field review
                    </h3>
                    <p className="font-body-md text-body-md text-secondary mt-1.5">
                      Recently explored Ratargul, Tanguar Haor, Sreemangal tea estates, or stayed at an eco-resort? Share honest tips to guide fellow travelers.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenWriteReview()}
                    className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-[18px]">edit_note</span>
                    Share Your Experience
                  </button>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-space-lg">
                {curatedReviews.map((review) => (
                  <div
                    key={review.id}
                    className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm border border-outline-variant/20 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-space-md">
                        <div className="flex items-center gap-1 text-tertiary">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <span
                              key={s}
                              className={`material-symbols-outlined text-[18px] ${
                                s <= Math.round(review.rating)
                                  ? 'text-tertiary'
                                  : 'text-outline-variant'
                              }`}
                              style={{
                                fontVariationSettings:
                                  s <= Math.round(review.rating) ? "'FILL' 1" : "'FILL' 0",
                              }}
                            >
                              star
                            </span>
                          ))}
                        </div>
                        <span className="font-label-sm text-[11px] font-semibold text-primary">
                          {review.featuredOnHome ? 'Featured Story' : 'Verified Review'}
                        </span>
                      </div>
                      <p className="font-body-md text-body-md text-on-surface italic mb-space-lg">
                        "{review.comment}"
                      </p>
                    </div>
                    <div className="flex items-center gap-space-sm pt-space-sm border-t border-outline-variant/15">
                      <SafeImage
                        src={review.authorAvatar || BRAND_ASSETS.defaultAvatar}
                        alt={review.authorName}
                        className="w-12 h-12 rounded-full object-cover shrink-0"
                        fallbackLabel={review.authorName}
                      />
                      <div className="min-w-0">
                        <h4 className="font-label-md text-label-md font-semibold text-on-surface truncate">
                          {review.authorName}
                        </h4>
                        <span className="font-body-sm text-body-sm text-on-surface-variant block truncate">
                          {review.targetName} · {review.visitDate}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {curatedReviews.length < 3 && (
                  <div className="bg-surface-container-low/80 p-space-lg rounded-xl border border-dashed border-outline-variant/60 flex flex-col justify-between">
                    <div>
                      <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-wider font-semibold block mb-2">
                        Share Your Journey
                      </span>
                      <h3 className="font-headline-sm text-headline-sm text-primary font-semibold mb-2">
                        Visited Sylhet recently?
                      </h3>
                      <p className="font-body-sm text-body-sm text-secondary mb-space-lg">
                        Add your honest rating and trail tips for any destination or eco-stay across Greater Sylhet.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenWriteReview()}
                      className="w-full py-2.5 px-4 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-[16px]">rate_review</span>
                      Write a Review
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </section>

      {/* COMMUNITY & TEA LEAF DISPATCH BANNER */}
      <section className="w-full max-w-[1320px] mx-auto px-margin-mobile lg:px-margin py-space-2xl">
        <div className="rounded-2xl bg-surface-container p-space-lg lg:p-space-2xl flex flex-col lg:flex-row items-center justify-between gap-space-xl">
          <div className="max-w-xl">
            <span className="font-label-sm text-label-sm text-tertiary uppercase tracking-widest font-semibold block mb-space-xs">
              Conservation Through Travel
            </span>
            <h3 className="font-headline-lg text-headline-lg text-on-surface font-semibold mb-space-sm">
              Keep Sylhet Verdant, Clean <span className="font-amp">&amp;</span> Unbroken
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Every booking contributes 1% to the preservation of Tanguar Haor wetland flora and
              indigenous Khasi youth education funds. Zero plastic waste trails guaranteed on all
              certified tours.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-space-sm w-full lg:w-auto shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('destinations')}
              className="w-full sm:w-auto px-space-xl py-space-sm bg-primary hover:bg-primary-container text-on-primary rounded-lg font-label-lg text-label-lg font-semibold text-center transition-colors shadow-md cursor-pointer"
            >
              Explore All Destinations
            </button>
            <button
              type="button"
              onClick={onOpenCharter}
              className="w-full sm:w-auto px-space-lg py-space-sm bg-surface-container-lowest text-primary hover:bg-surface-container-high rounded-lg font-label-lg text-label-lg font-semibold text-center transition-colors cursor-pointer"
            >
              Read Eco-Charter
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
