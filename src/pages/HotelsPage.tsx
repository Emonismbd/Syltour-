import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookingTarget, CurrencyCode, DistrictSlug, HotelItem } from '../types/syltour';
import { DESTINATIONS, DISTRICTS } from '../data/syltourData';
import { formatPrice } from '../utils/format';
import { SafeImage } from '../components/SafeImage';
import { MapPlacePin, SylhetGoogleMap } from '../components/SylhetGoogleMap';

interface HotelsPageProps {
  currency: CurrencyCode;
  hotels: HotelItem[];
  wishlistIds: string[];
  onToggleWishlist: (id: string) => void;
  onOpenHotelDetails: (hotel: HotelItem) => void;
  onOpenBooking: (target: BookingTarget) => void;
}

const TYPOLOGY_LABELS = [
  'Luxury Eco-Resort',
  'Heritage Tea Bungalow',
  'Boutique Lake Villa',
  'Haor Premium Houseboat',
  'Rainforest Forest Lodge',
] as const;

const INCLUSION_OPTIONS = [
  'Forest / Tea Plantation View',
  'Private Plunge Pool',
  'Resident Naturalist Guide',
  'Complimentary Farm-to-Table Breakfast',
  'Airport Chauffeur (Osmani Intl)',
  'Solar-Powered / Zero Emission',
];

const HISTOGRAM_HEIGHTS = [20, 35, 60, 85, 100, 70, 45, 30, 15];

interface HotelPlaceSuggestion {
  id: string;
  label: string;
  sub: string;
  badge: string;
  value: string;
  searchTerm: string;
  district: Exclude<DistrictSlug, 'all'>;
  icon: string;
}

const FOUR_DISTRICT_STAYS_PLACES: HotelPlaceSuggestion[] = [
  {
    id: 'place-sreemangal',
    label: 'Sreemangal Valley',
    sub: 'Tea Capital · Moulvibazar',
    badge: 'Moulvibazar',
    value: 'Sreemangal, Moulvibazar',
    searchTerm: 'Sreemangal',
    district: 'Moulvibazar',
    icon: 'local_cafe',
  },
  {
    id: 'place-lawachara',
    label: 'Lawachara & Madhabkunda',
    sub: 'Rainforest & Falls · Moulvibazar',
    badge: 'Moulvibazar',
    value: 'Lawachara, Moulvibazar',
    searchTerm: 'Lawachara',
    district: 'Moulvibazar',
    icon: 'forest',
  },
  {
    id: 'place-lalakhal',
    label: 'Lalakhal & Jaintiapur',
    sub: 'Emerald River Valley · Sylhet',
    badge: 'Sylhet',
    value: 'Lalakhal, Sylhet',
    searchTerm: 'Lalakhal',
    district: 'Sylhet',
    icon: 'water',
  },
  {
    id: 'place-jaflong-ratargul',
    label: 'Jaflong & Ratargul Swamp',
    sub: 'Stone River & Swamp · Sylhet',
    badge: 'Sylhet',
    value: 'Jaflong & Ratargul, Sylhet',
    searchTerm: 'Jaflong',
    district: 'Sylhet',
    icon: 'landscape',
  },
  {
    id: 'place-tanguar-haor',
    label: 'Tanguar Haor & Tahirpur',
    sub: 'Ramsar Houseboat Hub · Sunamganj',
    badge: 'Sunamganj',
    value: 'Tanguar Haor, Sunamganj',
    searchTerm: 'Tanguar Haor',
    district: 'Sunamganj',
    icon: 'sailing',
  },
  {
    id: 'place-niladri-jadukata',
    label: 'Niladri Lake & Jadukata',
    sub: 'Border Lakes & Hills · Sunamganj',
    badge: 'Sunamganj',
    value: 'Niladri Lake, Sunamganj',
    searchTerm: 'Niladri',
    district: 'Sunamganj',
    icon: 'waves',
  },
  {
    id: 'place-bahubal',
    label: 'Bahubal Eco Reserve',
    sub: 'Luxury Hilltop Retreats · Habiganj',
    badge: 'Habiganj',
    value: 'Bahubal, Habiganj',
    searchTerm: 'Bahubal',
    district: 'Habiganj',
    icon: 'villa',
  },
  {
    id: 'place-satchari',
    label: 'Satchari & Rema-Kalenga',
    sub: 'Forest Biosphere · Habiganj',
    badge: 'Habiganj',
    value: 'Satchari, Habiganj',
    searchTerm: 'Satchari',
    district: 'Habiganj',
    icon: 'park',
  },
];

export const HotelsPage: React.FC<HotelsPageProps> = ({
  currency,
  hotels,
  wishlistIds,
  onToggleWishlist,
  onOpenHotelDetails,
  onOpenBooking,
}) => {
  const [destinationQuery, setDestinationQuery] = useState('Sreemangal, Moulvibazar');
  const [locationDropdownOpen, setLocationDropdownOpen] = useState(false);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [checkInDate, setCheckInDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 3);
    return d;
  });
  const [checkOutDate, setCheckOutDate] = useState<Date | null>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 6);
    return d;
  });
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const [guestsOption, setGuestsOption] = useState('1r2g');
  const [appliedSearch, setAppliedSearch] = useState<{
    query: string;
    district?: Exclude<DistrictSlug, 'all'>;
  }>({ query: '' });

  const searchRibbonRef = useRef<HTMLDivElement | null>(null);

  const [freeCancellationOnly, setFreeCancellationOnly] = useState(true);
  const [maxBudgetBdt, setMaxBudgetBdt] = useState(35000);
  const [selectedTypologies, setSelectedTypologies] = useState<string[]>([]);
  const [selectedStars, setSelectedStars] = useState<number[]>([]);
  const [minScore, setMinScore] = useState<number>(0);
  const [selectedInclusions, setSelectedInclusions] = useState<string[]>([]);

  const [sortBy, setSortBy] = useState<'recommended' | 'rating' | 'price-asc' | 'price-desc'>(
    'recommended'
  );
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (
        searchRibbonRef.current &&
        !searchRibbonRef.current.contains(event.target as Node)
      ) {
        setLocationDropdownOpen(false);
        setCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const formatDateLabel = (date: Date) =>
    date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  const checkInLabel = formatDateLabel(checkInDate);
  const checkOutLabel = checkOutDate ? formatDateLabel(checkOutDate) : 'Select date';
  const nightsCount = checkOutDate
    ? Math.max(1, Math.round((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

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
    if (!checkOutDate || day < checkInDate) {
      if (checkOutDate) {
        setCheckInDate(day);
        setCheckOutDate(null);
      } else if (day.getTime() === checkInDate.getTime()) {
        const nextDay = new Date(day);
        nextDay.setDate(nextDay.getDate() + 1);
        setCheckOutDate(nextDay);
      } else {
        setCheckOutDate(day);
      }
      return;
    }
    setCheckInDate(day);
    setCheckOutDate(null);
  };

  const applyQuickRange = (daysOffset: number, durationNights: number) => {
    const s = new Date(todayStart);
    s.setDate(s.getDate() + daysOffset);
    const e = new Date(s);
    e.setDate(e.getDate() + durationNights);
    setCheckInDate(s);
    setCheckOutDate(e);
    setCalendarMonth(new Date(s.getFullYear(), s.getMonth(), 1));
    setCalendarOpen(false);
  };

  const locationSuggestions = useMemo(() => {
    const districtEntries: HotelPlaceSuggestion[] = DISTRICTS.map((dist) => ({
      id: `dist-${dist.id}`,
      label: `${dist.name} (All Stays)`,
      sub: `${dist.regionTag} · ${dist.attractionCount} Sites`,
      badge: 'District',
      value: dist.name,
      searchTerm: dist.id,
      district: dist.id,
      icon: 'map',
    }));

    const destinationEntries: HotelPlaceSuggestion[] = DESTINATIONS.map((d) => ({
      id: `dest-${d.id}`,
      label: d.name,
      sub: `${d.upazila}, ${d.district}`,
      badge: d.district,
      value: `${d.name}, ${d.district}`,
      searchTerm: d.name,
      district: d.district,
      icon: 'location_on',
    }));

    const hotelEntries: HotelPlaceSuggestion[] = hotels.map((h) => ({
      id: `hotel-${h.id}`,
      label: h.name,
      sub: `${h.location} · ${h.district}`,
      badge: h.district,
      value: h.name,
      searchTerm: h.name,
      district: h.district,
      icon: 'cottage',
    }));

    const rawTrimmed = destinationQuery.trim().toLowerCase();
    const isDefaultVal = rawTrimmed === 'sreemangal, moulvibazar';

    if (!rawTrimmed || isDefaultVal) {
      return [...FOUR_DISTRICT_STAYS_PLACES, ...districtEntries].slice(0, 12);
    }

    const combined = [...FOUR_DISTRICT_STAYS_PLACES, ...districtEntries, ...destinationEntries, ...hotelEntries];
    const seen = new Set<string>();
    return combined
      .filter((item) => {
        const hay = `${item.label} ${item.sub} ${item.badge} ${item.value}`.toLowerCase();
        if (!hay.includes(rawTrimmed)) return false;
        const key = item.label.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 10);
  }, [destinationQuery, hotels]);

  const toggleItem = <T extends string | number>(arr: T[], val: T): T[] =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const handleResetAll = () => {
    setAppliedSearch({ query: '' });
    setDestinationQuery('');
    setFreeCancellationOnly(false);
    setMaxBudgetBdt(35000);
    setSelectedTypologies([]);
    setSelectedStars([]);
    setMinScore(0);
    setSelectedInclusions([]);
  };

  const avgNightlyBdt = useMemo(() => {
    if (hotels.length === 0) return 14200;
    return Math.round(hotels.reduce((sum, h) => sum + h.priceBdt, 0) / hotels.length);
  }, [hotels]);

  const typologyOptions = useMemo(
    () =>
      TYPOLOGY_LABELS.map((label) => ({
        label,
        count: hotels.filter((h) => h.typology === label).length,
      })),
    [hotels]
  );

  const filteredHotels = useMemo(() => {
    const q = appliedSearch.query.trim().toLowerCase();
    const baseFiltered = hotels.filter((h) => {
      if (freeCancellationOnly && !h.freeCancellation) return false;
      if (maxBudgetBdt < 35000 && h.priceBdt > maxBudgetBdt) return false;
      if (selectedTypologies.length > 0 && !selectedTypologies.includes(h.typology)) return false;
      if (selectedStars.length > 0 && !selectedStars.includes(h.stars)) return false;
      if (minScore > 0 && h.score < minScore) return false;
      if (
        selectedInclusions.length > 0 &&
        !selectedInclusions.every((inc) => h.inclusionTags.includes(inc))
      ) {
        return false;
      }
      return true;
    });

    let list = baseFiltered;
    if (q) {
      const directMatches = baseFiltered.filter((h) => {
        const hay = `${h.name} ${h.district} ${h.location} ${h.badgeLocation}`.toLowerCase();
        return hay.includes(q);
      });
      if (directMatches.length > 0) {
        list = directMatches;
      } else if (appliedSearch.district) {
        list = baseFiltered.filter((h) => h.district === appliedSearch.district);
      } else {
        list = [];
      }
    } else if (appliedSearch.district) {
      list = baseFiltered.filter((h) => h.district === appliedSearch.district);
    }

    const sorted = [...list];
    if (sortBy === 'rating') sorted.sort((a, b) => b.score - a.score);
    else if (sortBy === 'price-asc') sorted.sort((a, b) => a.priceBdt - b.priceBdt);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.priceBdt - a.priceBdt);
    return sorted;
  }, [
    hotels,
    appliedSearch,
    freeCancellationOnly,
    maxBudgetBdt,
    selectedTypologies,
    selectedStars,
    minScore,
    selectedInclusions,
    sortBy,
  ]);

  return (
    <div className="flex flex-col w-full">
      {/* Search & Availability Ribbon */}
      <section className="relative z-20 w-full bg-surface-container-low px-margin-mobile lg:px-margin py-space-xl">
        <div className="max-w-[1320px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-sm mb-space-lg">
            <div>
              <span className="font-label-sm text-label-sm text-tertiary tracking-widest uppercase font-semibold">
                Editorial Sanctuary Guide
              </span>
              <h1 className="font-headline-lg text-headline-lg text-primary mt-space-xs font-semibold">
                Resorts, Bungalows &amp; Waterscapes
              </h1>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant max-w-md">
              Curated sanctuaries across Greater Sylhet, certified for zero-plastic initiatives,
              low-impact architecture, and indigenous community stewardship.
            </p>
          </div>

          <div
            ref={searchRibbonRef}
            className="relative z-30 bg-surface-container-lowest rounded-xl shadow-md p-space-md lg:p-space-lg"
          >
            <form
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-space-md items-center"
              onSubmit={(e) => {
                e.preventDefault();
                setLocationDropdownOpen(false);
                setCalendarOpen(false);
                const parts = destinationQuery.split(',').map((s) => s.trim());
                const keyword = parts[0] || '';
                const possibleDistrict = parts[1] as Exclude<DistrictSlug, 'all'> | undefined;
                const matchedDist = DISTRICTS.find(
                  (d) =>
                    d.id.toLowerCase() === (possibleDistrict || '').toLowerCase() ||
                    d.id.toLowerCase() === keyword.toLowerCase()
                )?.id;
                setAppliedSearch({ query: keyword, district: matchedDist });
              }}
            >
              {/* Destination / District with 4-District Suggestions */}
              <div className="lg:col-span-3 relative">
                <div className="flex flex-col bg-surface-container-low hover:bg-surface-container rounded-lg px-space-md py-space-xs transition-colors">
                  <label
                    htmlFor="hotels-destination-input"
                    className="font-label-sm text-label-sm text-secondary uppercase font-medium"
                  >
                    Destination / District
                  </label>
                  <div className="flex items-center gap-space-xs mt-space-xs">
                    <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                      pin_drop
                    </span>
                    <input
                      id="hotels-destination-input"
                      type="text"
                      autoComplete="off"
                      value={destinationQuery}
                      onFocus={() => {
                        setLocationDropdownOpen(true);
                        setCalendarOpen(false);
                      }}
                      onChange={(e) => {
                        setDestinationQuery(e.target.value);
                        setLocationDropdownOpen(true);
                        if (!e.target.value.trim()) setAppliedSearch({ query: '' });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setLocationDropdownOpen(false);
                      }}
                      placeholder="Sylhet, Sunamganj, Moulvibazar, Habiganj..."
                      className="bg-transparent font-body-md text-body-md text-on-surface font-medium focus:outline-none w-full min-w-0"
                    />
                    {destinationQuery && (
                      <button
                        type="button"
                        aria-label="Clear destination"
                        onClick={() => {
                          setDestinationQuery('');
                          setAppliedSearch({ query: '' });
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
                    aria-label="4-District place suggestions"
                    className="absolute left-0 right-0 sm:w-[360px] max-w-[calc(100vw-2.5rem)] top-full mt-2 z-50 bg-surface-container-lowest rounded-xl shadow-2xl border border-outline-variant/30 overflow-hidden"
                  >
                    <div className="px-3.5 py-2 bg-surface-container-low flex items-center justify-between border-b border-outline-variant/20">
                      <span className="font-label-sm text-[11px] uppercase tracking-wider font-semibold text-secondary">
                        Places Across 4 Sylhet Districts
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDestinationQuery('');
                          setAppliedSearch({ query: '' });
                          setLocationDropdownOpen(false);
                        }}
                        className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                      >
                        All Stays
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-outline-variant/15">
                      {locationSuggestions.length === 0 ? (
                        <div className="p-4 text-center font-body-sm text-body-sm text-secondary">
                          No matching place found. Try Sylhet, Sunamganj, Moulvibazar, or Habiganj.
                        </div>
                      ) : (
                        locationSuggestions.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            role="option"
                            onClick={() => {
                              setDestinationQuery(item.value);
                              setAppliedSearch({
                                query: item.searchTerm,
                                district: item.district,
                              });
                              setLocationDropdownOpen(false);
                            }}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-surface-container flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                                {item.icon}
                              </span>
                              <div className="min-w-0">
                                <p className="font-label-md text-label-md text-on-surface font-semibold truncate">
                                  {item.label}
                                </p>
                                <p className="font-body-sm text-[11px] text-secondary truncate">
                                  {item.sub}
                                </p>
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold text-tertiary shrink-0">
                              {item.badge}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Check-In & Check-Out with Interactive Calendar */}
              <div className="lg:col-span-4 relative">
                <div className="grid grid-cols-2 gap-space-xs bg-surface-container-low rounded-lg p-space-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarOpen((prev) => !prev);
                      setLocationDropdownOpen(false);
                    }}
                    aria-expanded={calendarOpen}
                    className="flex flex-col px-space-sm py-space-xs text-left rounded hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    <span className="font-label-sm text-label-sm text-secondary uppercase font-medium">
                      Check-In
                    </span>
                    <div className="flex items-center gap-space-xs mt-space-xs">
                      <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                        calendar_today
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface font-semibold truncate tabular-nums">
                        {checkInLabel}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarOpen((prev) => !prev);
                      setLocationDropdownOpen(false);
                    }}
                    aria-expanded={calendarOpen}
                    className="flex flex-col px-space-sm py-space-xs bg-surface-container-lowest hover:bg-surface-container rounded text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-label-sm text-label-sm text-secondary uppercase font-medium">
                        Check-Out
                      </span>
                      {nightsCount > 0 && (
                        <span className="text-[10px] font-bold text-tertiary tabular-nums">
                          {nightsCount}N
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-space-xs mt-space-xs">
                      <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                        event_available
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface font-semibold truncate tabular-nums">
                        {checkOutLabel}
                      </span>
                    </div>
                  </button>
                </div>

                {calendarOpen && (
                  <div
                    role="dialog"
                    aria-label="Select check-in and check-out dates"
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
                        <span className="material-symbols-outlined text-[18px]">chevron_left</span>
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
                        <span className="material-symbols-outlined text-[18px]">chevron_right</span>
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
                        const isStart = day.getTime() === checkInDate.getTime();
                        const isEnd = checkOutDate ? day.getTime() === checkOutDate.getTime() : false;
                        const inRange = checkOutDate && day > checkInDate && day < checkOutDate;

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
                        className="px-2.5 py-1 rounded-lg bg-surface-container text-[11px] font-semibold text-primary hover:bg-secondary-container cursor-pointer"
                      >
                        2 Nights
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickRange(3, 3)}
                        className="px-2.5 py-1 rounded-lg bg-surface-container text-[11px] font-semibold text-primary hover:bg-secondary-container cursor-pointer"
                      >
                        3 Nights
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickRange(5, 5)}
                        className="px-2.5 py-1 rounded-lg bg-surface-container text-[11px] font-semibold text-primary hover:bg-secondary-container cursor-pointer"
                      >
                        5 Nights
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalendarOpen(false)}
                        className="ml-auto px-3 py-1 rounded-lg bg-primary text-on-primary text-[11px] font-semibold cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-3 flex flex-col bg-surface-container-low rounded-lg px-space-md py-space-xs">
                <span className="font-label-sm text-label-sm text-secondary uppercase font-medium">
                  Rooms &amp; Guests
                </span>
                <div className="flex items-center gap-space-xs mt-space-xs">
                  <span className="material-symbols-outlined text-[18px] text-primary">group</span>
                  <select
                    aria-label="Rooms and Guests"
                    value={guestsOption}
                    onChange={(e) => setGuestsOption(e.target.value)}
                    className="bg-transparent font-body-md text-body-md text-on-surface font-medium focus:outline-none w-full cursor-pointer"
                  >
                    <option value="1r2g">1 Room, 2 Guests</option>
                    <option value="2r4g">2 Rooms, 4 Guests</option>
                    <option value="villa">Private Plantation Villa (4-8)</option>
                    <option value="houseboat">Full Houseboat Charter (6-12)</option>
                  </select>
                </div>
              </div>

              <div className="lg:col-span-2 flex items-center justify-end gap-2">
                <button
                  type="submit"
                  className="w-full h-12 bg-primary hover:bg-primary-container text-on-primary rounded-lg font-label-md text-label-md font-semibold tracking-wider flex items-center justify-center gap-space-xs transition-colors shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">search</span>
                  <span>Find Stays</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Editorial Main Workspace */}
      <section className="w-full px-margin-mobile lg:px-margin py-space-xl">
        <div className="max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-space-xl">
          {/* LEFT SIDEBAR FILTERS */}
          <aside className="lg:col-span-3 flex flex-col gap-space-lg">
            <div className="flex items-center justify-between pb-space-xs">
              <div className="flex items-center gap-space-xs">
                <span className="material-symbols-outlined text-primary text-[20px]">tune</span>
                <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                  Refine Escapes
                </h2>
              </div>
              <button
                type="button"
                onClick={handleResetAll}
                className="font-label-sm text-label-sm text-tertiary-container hover:underline uppercase font-semibold cursor-pointer"
              >
                Reset All
              </button>
            </div>

            {/* Free Cancellation Toggle */}
            <div className="bg-surface-container-high rounded-xl p-space-md flex items-center justify-between">
              <div className="flex flex-col pr-space-xs">
                <span className="font-label-md text-label-md text-primary font-bold">
                  Free Cancellation
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Prior to 48 hours
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={freeCancellationOnly}
                  onChange={(e) => setFreeCancellationOnly(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-secondary-container rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-container" />
              </label>
            </div>

            {/* Price Histogram & Slider */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
              <div className="flex items-center justify-between mb-space-sm">
                <span className="font-label-md text-label-md text-primary font-bold uppercase tracking-wider">
                  Nightly Budget
                </span>
                <span className="font-label-sm text-label-sm text-secondary font-medium tabular-nums">
                  Avg {formatPrice(avgNightlyBdt, currency)}
                </span>
              </div>

              <div className="h-14 flex items-end justify-between gap-1 mb-space-sm pt-space-xs">
                {HISTOGRAM_HEIGHTS.map((h, i) => {
                  const bucketMax = 3000 + ((i + 1) / HISTOGRAM_HEIGHTS.length) * 32000;
                  const active = bucketMax <= maxBudgetBdt + 3500;
                  return (
                    <div
                      key={i}
                      style={{ height: `${h}%` }}
                      className={`w-full rounded-t-sm transition-colors ${
                        active ? 'bg-primary' : 'bg-secondary-container'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-space-xs mb-space-xs">
                <div className="bg-surface-container-low rounded p-space-xs text-center">
                  <span className="font-label-sm text-label-sm text-secondary block">Min</span>
                  <span className="font-body-sm text-body-sm font-semibold text-primary tabular-nums">
                    {formatPrice(3000, currency)}
                  </span>
                </div>
                <div className="bg-surface-container-low rounded p-space-xs text-center">
                  <span className="font-label-sm text-label-sm text-secondary block">Max</span>
                  <span className="font-body-sm text-body-sm font-semibold text-primary tabular-nums">
                    {formatPrice(maxBudgetBdt, currency)}
                    {maxBudgetBdt >= 35000 ? '+' : ''}
                  </span>
                </div>
              </div>
              <input
                aria-label="Maximum nightly price filter"
                type="range"
                min={6000}
                max={35000}
                step={1000}
                value={maxBudgetBdt}
                onChange={(e) => setMaxBudgetBdt(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer mt-space-xs"
              />
            </div>

            {/* Estate Typology */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
              <span className="font-label-md text-label-md text-primary font-bold uppercase tracking-wider block mb-space-md">
                Estate Typology
              </span>
              <div className="flex flex-col gap-space-sm">
                {typologyOptions.map((t) => (
                  <label
                    key={t.label}
                    className="flex items-center gap-space-sm cursor-pointer text-on-surface"
                  >
                    <input
                      type="checkbox"
                      checked={selectedTypologies.includes(t.label)}
                      onChange={() =>
                        setSelectedTypologies((prev) => toggleItem(prev, t.label))
                      }
                      className="w-4 h-4 accent-primary rounded"
                    />
                    <span className="font-body-sm text-body-sm flex-1">{t.label}</span>
                    <span className="font-label-sm text-label-sm text-secondary tabular-nums">
                      {t.count}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Star Classification */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
              <span className="font-label-md text-label-md text-primary font-bold uppercase tracking-wider block mb-space-md">
                Classification
              </span>
              <div className="flex flex-col gap-space-sm">
                {[
                  { stars: 5, label: '5 Star (Luxury Reserve)', count: hotels.filter((h) => h.stars === 5).length },
                  { stars: 4, label: '4 Star (Premium Estate)', count: hotels.filter((h) => h.stars === 4).length },
                  { stars: 3, label: '3 Star (Comfort Hideaway)', count: hotels.filter((h) => h.stars === 3).length },
                ].map((c) => (
                  <label key={c.stars} className="flex items-center gap-space-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedStars.includes(c.stars)}
                      onChange={() => setSelectedStars((prev) => toggleItem(prev, c.stars))}
                      className="w-4 h-4 accent-primary rounded"
                    />
                    <span className="font-body-sm text-body-sm flex-1">{c.label}</span>
                    <span className="font-label-sm text-label-sm text-secondary tabular-nums">
                      {c.count}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Guest Score */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
              <span className="font-label-md text-label-md text-primary font-bold uppercase tracking-wider block mb-space-md">
                Guest Score
              </span>
              <div className="flex flex-col gap-space-xs">
                {[
                  { label: '9.0+ Exceptional', score: 9.0, count: hotels.filter((h) => h.score >= 9.0).length },
                  { label: '8.5+ Superb', score: 8.5, count: hotels.filter((h) => h.score >= 8.5).length },
                  { label: '8.0+ Very Good', score: 8.0, count: hotels.filter((h) => h.score >= 8.0).length },
                ].map((g) => {
                  const active = minScore === g.score;
                  return (
                    <button
                      key={g.score}
                      type="button"
                      onClick={() => setMinScore(active ? 0 : g.score)}
                      className={`flex items-center justify-between p-space-xs rounded-lg transition-colors text-left cursor-pointer ${
                        active ? 'bg-primary text-on-primary' : 'hover:bg-surface-container-low'
                      }`}
                    >
                      <span className="font-body-sm text-body-sm">{g.label}</span>
                      <span
                        className={`font-label-sm text-label-sm px-space-xs py-0.5 rounded font-bold tabular-nums ${
                          active
                            ? 'bg-surface/20 text-on-primary'
                            : 'bg-surface-container text-primary'
                        }`}
                      >
                        {g.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Curated Inclusions */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
              <span className="font-label-md text-label-md text-primary font-bold uppercase tracking-wider block mb-space-md">
                Curated Inclusions
              </span>
              <div className="flex flex-col gap-space-sm">
                {INCLUSION_OPTIONS.map((inc) => (
                  <label key={inc} className="flex items-center gap-space-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedInclusions.includes(inc)}
                      onChange={() => setSelectedInclusions((prev) => toggleItem(prev, inc))}
                      className="w-4 h-4 accent-primary rounded"
                    />
                    <span className="font-body-sm text-body-sm flex-1">{inc}</span>
                  </label>
                ))}
              </div>
            </div>
          </aside>

          {/* MAIN CONTENT LISTINGS AREA */}
          <div className="lg:col-span-9 flex flex-col gap-space-lg">
            {/* Results Topbar Control */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md bg-surface-container-lowest p-space-md rounded-xl shadow-sm">
              <div className="flex items-center gap-space-xs">
                <span className="font-body-lg text-body-lg text-primary font-bold tabular-nums">
                  {filteredHotels.length}
                </span>
                <span className="font-body-md text-body-md text-on-surface-variant">
                  Verified Eco-Resorts and Stays found in Sylhet Division
                  {appliedSearch ? ` for "${appliedSearch}"` : ''}
                </span>
              </div>

              <div className="flex items-center gap-space-md shrink-0">
                <div className="flex items-center gap-space-xs bg-surface-container-low px-space-md py-space-xs rounded-lg">
                  <span className="font-label-sm text-label-sm text-secondary uppercase font-semibold">
                    Sort:
                  </span>
                  <select
                    aria-label="Sort stays"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="bg-transparent font-label-md text-label-md text-on-surface font-semibold focus:outline-none cursor-pointer"
                  >
                    <option value="recommended">SylTour Recommended</option>
                    <option value="rating">Highest Guest Rating (9+)</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </select>
                </div>

                <div className="flex items-center bg-surface-container-low p-1 rounded-lg">
                  <button
                    type="button"
                    aria-label="Grid view"
                    onClick={() => setViewMode('grid')}
                    className={`p-1 rounded transition-colors cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-surface-container-lowest text-primary shadow-sm'
                        : 'text-secondary hover:text-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">grid_view</span>
                  </button>
                  <button
                    type="button"
                    aria-label="List view"
                    onClick={() => setViewMode('list')}
                    className={`p-1 rounded transition-colors cursor-pointer ${
                      viewMode === 'list'
                        ? 'bg-surface-container-lowest text-primary shadow-sm'
                        : 'text-secondary hover:text-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">view_list</span>
                  </button>
                </div>
              </div>
            </div>

            {filteredHotels.length === 0 ? (
              <div className="bg-surface-container-lowest rounded-xl p-12 text-center shadow-sm flex flex-col items-center gap-3">
                <span className="material-symbols-outlined text-[40px] text-secondary">
                  hotel
                </span>
                <h3 className="font-headline-md text-headline-md text-primary font-semibold">
                  No stays match these filter selections
                </h3>
                <p className="font-body-md text-body-md text-secondary max-w-md">
                  Widen your nightly budget or clear typology and amenity checkboxes to view all
                  verified Sylhet sanctuaries.
                </p>
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="mt-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 md:grid-cols-2 gap-space-lg'
                    : 'flex flex-col gap-space-lg'
                }
              >
                {filteredHotels.map((hotel) => {
                  const isSaved = wishlistIds.includes(hotel.id);
                  return (
                    <article
                      key={hotel.id}
                      className={`bg-surface-container-lowest rounded-xl shadow-md overflow-hidden group transition-all duration-300 hover:shadow-xl ${
                        viewMode === 'grid'
                          ? 'flex flex-col'
                          : 'grid grid-cols-1 md:grid-cols-12'
                      }`}
                    >
                      <div
                        className={`relative overflow-hidden ${
                          viewMode === 'grid'
                            ? 'h-60 w-full'
                            : 'md:col-span-5 h-72 md:h-full min-h-[280px]'
                        }`}
                      >
                        <SafeImage
                          src={hotel.image}
                          alt={hotel.alt}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                          fallbackLabel={hotel.name}
                        />
                        <div className="absolute top-space-sm left-space-sm flex flex-col gap-1 z-10">
                          <span className="bg-primary text-on-primary font-label-sm text-label-sm px-space-xs py-0.5 rounded shadow-sm flex items-center gap-1 font-semibold">
                            <span className="material-symbols-outlined text-[14px] text-tertiary-fixed">
                              eco
                            </span>
                            SylTour Certified Eco-Stay
                          </span>
                          <span className="bg-surface/90 backdrop-blur text-primary font-label-sm text-label-sm px-space-xs py-0.5 rounded font-semibold w-fit">
                            {hotel.badgeLocation}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleWishlist(hotel.id)}
                          aria-label={`Save ${hotel.name} to favorites`}
                          className={`absolute top-space-sm right-space-sm w-8 h-8 rounded-full bg-surface/85 backdrop-blur flex items-center justify-center transition-colors cursor-pointer ${
                            isSaved ? 'text-error' : 'text-primary hover:text-tertiary-container'
                          }`}
                        >
                          <span
                            className="material-symbols-outlined text-[18px]"
                            style={{ fontVariationSettings: isSaved ? "'FILL' 1" : "'FILL' 0" }}
                          >
                            favorite
                          </span>
                        </button>

                        <div className="absolute bottom-space-xs right-space-xs bg-inverse-surface/80 text-inverse-on-surface font-label-sm text-label-sm px-space-xs py-0.5 rounded flex items-center gap-1 tabular-nums">
                          <span className="material-symbols-outlined text-[14px]">
                            photo_camera
                          </span>
                          <span>1/{hotel.photoCount}</span>
                        </div>
                      </div>

                      <div
                        className={`p-space-lg flex flex-col justify-between ${
                          viewMode === 'grid' ? 'flex-1' : 'md:col-span-7'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-space-sm mb-space-xs">
                            <div>
                              <span className="font-label-sm text-label-sm text-tertiary tracking-wider uppercase font-semibold">
                                {hotel.classification}
                              </span>
                              <h3
                                onClick={() => onOpenHotelDetails(hotel)}
                                className="font-headline-md text-headline-md text-primary font-semibold hover:text-primary-container cursor-pointer transition-colors"
                              >
                                {hotel.name}
                              </h3>
                              <p className="font-body-sm text-body-sm text-on-surface-variant flex items-center gap-1 mt-0.5">
                                <span className="material-symbols-outlined text-[16px] text-secondary">
                                  location_on
                                </span>
                                {hotel.location}
                              </p>
                            </div>

                            <div className="flex flex-col items-end shrink-0">
                              <div className="flex items-center gap-1 bg-surface-container px-space-sm py-1 rounded-lg tabular-nums">
                                <span className="font-label-md text-label-md text-primary font-bold">
                                  {hotel.score.toFixed(1)}
                                </span>
                                <span
                                  className="material-symbols-outlined text-[14px] text-tertiary-fixed-variant"
                                  style={{ fontVariationSettings: "'FILL' 1" }}
                                >
                                  star
                                </span>
                              </div>
                              <span className="font-label-sm text-label-sm text-secondary mt-0.5 tabular-nums">
                                {hotel.scoreLabel} ({hotel.reviewCount.toLocaleString()})
                              </span>
                            </div>
                          </div>

                          <div className="bg-surface-container-low rounded-lg p-space-sm my-space-sm">
                            <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                              <span className="font-label-md text-label-md text-primary font-semibold">
                                Selected: {hotel.selectedRoom}
                              </span>
                              <span className="font-label-sm text-label-sm text-primary font-medium">
                                {hotel.roomSpecs}
                              </span>
                            </div>
                            <p className="font-body-sm text-body-sm text-on-surface-variant">
                              {hotel.roomDescription}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-space-xs mb-space-md">
                            {hotel.amenities.map((a) => (
                              <span
                                key={a.label}
                                className="bg-secondary-container text-on-secondary-fixed-variant font-label-sm text-label-sm px-space-xs py-0.5 rounded flex items-center gap-1"
                              >
                                <span className="material-symbols-outlined text-[14px]">
                                  {a.icon}
                                </span>
                                {a.label}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-space-md pt-space-sm bg-surface-container-lowest">
                          <div>
                            <span className="font-label-sm text-label-sm text-secondary block">
                              {hotel.priceRateLabel}
                            </span>
                            <div className="flex items-baseline gap-1">
                              <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums">
                                {formatPrice(hotel.priceBdt, currency)}
                              </span>
                              <span className="font-body-sm text-body-sm text-on-surface-variant">
                                {hotel.priceUnit}
                              </span>
                            </div>
                            <span className="font-label-sm text-label-sm text-on-surface-variant block">
                              {hotel.taxNote}
                            </span>
                          </div>
                          <div className="flex items-center gap-space-xs">
                            <button
                              type="button"
                              onClick={() => onOpenHotelDetails(hotel)}
                              className="px-space-md py-space-xs rounded-lg font-label-md text-label-md text-primary hover:bg-surface-container transition-colors cursor-pointer"
                            >
                              View Details
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenBooking({
                                  type: 'stay',
                                  targetId: hotel.id,
                                  partnerId: hotel.ownerId,
                                  title: hotel.name,
                                  subtitle: `${hotel.selectedRoom} · ${checkInLabel} to ${checkOutLabel}`,
                                  priceBdt: hotel.priceBdt,
                                  unitLabel: hotel.priceUnit,
                                  image: hotel.image,
                                })
                              }
                              className="px-space-lg py-space-xs bg-tertiary-container hover:bg-tertiary text-on-tertiary rounded-lg font-label-md text-label-md font-semibold tracking-wide transition-colors shadow-sm cursor-pointer"
                            >
                              Reserve Now
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Map & Eco-Region Split Strip */}
      <section className="w-full bg-surface-container-low px-margin-mobile lg:px-margin py-space-xl">
        <div className="max-w-[1320px] mx-auto bg-primary text-on-primary rounded-xl overflow-hidden shadow-lg grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 p-space-xl flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-1 bg-primary-container px-space-sm py-1 rounded text-primary-fixed mb-space-sm font-label-sm text-label-sm w-fit">
                <span className="material-symbols-outlined text-[14px]">map</span>
                Geographic Stay Index
              </div>
              <h2 className="font-headline-lg text-headline-lg text-surface font-semibold mb-space-sm">
                Locate Stays Along Forest &amp; Wetland Corridors
              </h2>
              <p className="font-body-md text-body-md text-primary-fixed-dim mb-space-lg">
                Compare resort density between Lawachara National Park, the crystal streams of
                Lalakhal, and the vast wetland horizon of Tanguar Haor.
              </p>
            </div>
            <div className="flex flex-col gap-space-xs">
              {[
                { label: 'Sreemangal Tea Estates', count: '22 Properties', search: 'Sreemangal' },
                { label: 'Sunamganj Tanguar Haor', count: '7 Houseboats', search: 'Sunamganj' },
                { label: 'Lalakhal & Jaintiapur', count: '6 Sanctuaries', search: 'Lalakhal' },
              ].map((corridor) => (
                <button
                  key={corridor.label}
                  type="button"
                  onClick={() => {
                    setDestinationQuery(corridor.search);
                    setAppliedSearch({ query: corridor.search });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex items-center justify-between p-space-xs rounded bg-surface/5 hover:bg-surface/15 transition-colors cursor-pointer"
                >
                  <span className="font-body-sm text-body-sm">{corridor.label}</span>
                  <span className="font-label-sm text-label-sm text-tertiary-fixed font-bold">
                    {corridor.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[360px] relative">
            <SylhetGoogleMap
              places={filteredHotels.map(
                (h): MapPlacePin => ({
                  id: h.id,
                  name: h.name,
                  district: h.district,
                  subtitle: `${h.location} · ${formatPrice(h.priceBdt, currency)} ${h.priceUnit}`,
                  query: `${h.name}, ${h.location}, ${h.district}, Bangladesh`,
                  image: h.image,
                  badge: h.typology,
                  isAccent: h.typology === 'Haor Premium Houseboat',
                })
              )}
              heightClassName="h-[360px] lg:h-full min-h-[360px] rounded-none"
              primaryActionLabel="View Stay"
              onPrimaryAction={(pin) => {
                const match = hotels.find((h) => h.id === pin.id);
                if (match) onOpenHotelDetails(match);
              }}
            />
          </div>
        </div>
      </section>

      {/* Trust Guarantees & Eco-Pledge Banner */}
      <section className="w-full bg-surface px-margin-mobile lg:px-margin py-space-2xl">
        <div className="max-w-[1320px] mx-auto">
          <div className="bg-surface-container-lowest rounded-xl p-space-xl shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-space-xl items-center text-center md:text-left">
              <div className="flex flex-col md:flex-row items-center md:items-start gap-space-md">
                <div className="w-12 h-12 rounded-full bg-secondary-container text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]">price_check</span>
                </div>
                <div>
                  <h3 className="font-headline-sm text-headline-sm text-primary font-semibold mb-1">
                    No Hidden Fees in BDT
                  </h3>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    All taxes, tourism board surcharges, and local levies are clearly stated upfront
                    before payment.
                  </p>
                </div>
              </div>
              <div className="flex flex-col md:flex-row items-center md:items-start gap-space-md">
                <div className="w-12 h-12 rounded-full bg-secondary-container text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]">verified</span>
                </div>
                <div>
                  <h3 className="font-headline-sm text-headline-sm text-primary font-semibold mb-1">
                    Instant Direct Confirmation
                  </h3>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Real-time room inventory tied directly with estate reservation managers across
                    Sylhet.
                  </p>
                </div>
              </div>
              <div className="flex flex-col md:flex-row items-center md:items-start gap-space-md">
                <div className="w-12 h-12 rounded-full bg-secondary-container text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]">support_agent</span>
                </div>
                <div>
                  <h3 className="font-headline-sm text-headline-sm text-primary font-semibold mb-1">
                    24/7 Sylhet Concierge
                  </h3>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    On-the-ground support in Bengali and English for road advice, haor weather
                    forecasts, and private transfers.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
