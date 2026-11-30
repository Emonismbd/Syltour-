import React, { useEffect, useRef, useState } from 'react';
import {
  BookingTarget,
  CurrencyCode,
  DestinationItem,
  GeneratedItinerary,
  HotelItem,
} from '../types/syltour';
import { BRAND_ASSETS, DEFAULT_ITINERARY } from '../data/syltourData';
import { fetchJsonWithRetry } from '../utils/api';
import { formatCompactPrice, formatPrice } from '../utils/format';
import { MapPlacePin, SylhetGoogleMap } from '../components/SylhetGoogleMap';

interface AiTripPlannerPageProps {
  currency: CurrencyCode;
  destinations: DestinationItem[];
  hotels: HotelItem[];
  activeItinerary: GeneratedItinerary;
  onUpdateItinerary: (plan: GeneratedItinerary) => void;
  onSaveItinerary: (plan: GeneratedItinerary) => void;
  onOpenBooking: (target: BookingTarget) => void;
  presetDays?: number;
  presetFocus?: string;
  presetDestination?: string;
  autoTriggerKey?: number;
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  showUpgradeAction?: boolean;
}

const HUBS = [
  { id: 'Osmani Airport (ZYL)', label: 'Osmani Airport (ZYL)' },
  { id: 'Sylhet Railway Station', label: 'Sylhet Railway Station' },
  { id: 'Direct from Dhaka', label: 'Direct from Dhaka' },
  { id: 'Sreemangal Hub', label: 'Sreemangal Hub' },
];

const DISTRICT_OPTIONS = [
  { id: 'Sylhet Sadar', label: 'Sylhet Sadar' },
  { id: 'Sunamganj (Haor)', label: 'Sunamganj (Haor)' },
  { id: 'Moulvibazar (Tea)', label: 'Moulvibazar (Tea)' },
  { id: 'Habiganj', label: 'Habiganj' },
];

const INTEREST_OPTIONS = [
  'Rainforest & Wildlife',
  'Tea Estate Serenity',
  'Haor Boat Cruise',
  'Sylheti Cuisine',
  'Waterfalls & Treks',
  'Sufi Shrine Culture',
];

const DAY_BANNERS = [
  BRAND_ASSETS.plannerDay1Banner,
  BRAND_ASSETS.plannerDay2Banner,
  BRAND_ASSETS.plannerDay3Banner,
  BRAND_ASSETS.heroTeaMist,
];

export const AiTripPlannerPage: React.FC<AiTripPlannerPageProps> = ({
  currency,
  destinations,
  hotels,
  activeItinerary,
  onUpdateItinerary,
  onSaveItinerary,
  onOpenBooking,
  presetDays,
  presetFocus,
  presetDestination,
  autoTriggerKey = 0,
}) => {
  const [hub, setHub] = useState('Osmani Airport (ZYL)');
  const [districts, setDistricts] = useState<string[]>([
    'Sylhet Sadar',
    'Sunamganj (Haor)',
    'Moulvibazar (Tea)',
  ]);
  const [days, setDays] = useState<number>(presetDays || 4);
  const [party, setParty] = useState('Couple (2 Adults)');
  const [budgetTier, setBudgetTier] = useState<'backpacker' | 'balanced' | 'luxury'>('balanced');
  const [interests, setInterests] = useState<string[]>([
    'Rainforest & Wildlife',
    'Tea Estate Serenity',
    'Haor Boat Cruise',
    'Sylheti Cuisine',
  ]);
  const [pace, setPace] = useState<'relaxed' | 'balanced' | 'packed'>('balanced');
  const [focusDest, setFocusDest] = useState<string>(presetDestination || '');
  const lastTriggerRef = useRef<number>(0);

  const [expandedDays, setExpandedDays] = useState<number[]>([1, 2, 3]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [stayModalDay, setStayModalDay] = useState<number | null>(null);
  const [conciergeModalOpen, setConciergeModalOpen] = useState(false);
  const [solarUpgradeAdded, setSolarUpgradeAdded] = useState(false);
  const [rightView, setRightView] = useState<'itinerary' | 'chat'>('itinerary');
  const rightColumnRef = useRef<HTMLDivElement | null>(null);
  const chatPanelRef = useRef<HTMLDivElement | null>(null);

  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: "I've calibrated your itinerary specifically for late monsoon haor levels. Note: We scheduled the Ratargul boat at 11:00 AM because high daylight illuminates the submerged roots cleanly through the peat-tinted water. Would you like me to reserve the private solar-powered dinghy upgrade for Day 1?",
      showUpgradeAction: true,
    },
  ]);

  const mapDistrictToOption = (district: string): string => {
    if (district === 'Sunamganj') return 'Sunamganj (Haor)';
    if (district === 'Moulvibazar') return 'Moulvibazar (Tea)';
    if (district === 'Habiganj') return 'Habiganj';
    return 'Sylhet Sadar';
  };

  useEffect(() => {
    if (autoTriggerKey <= 0 || lastTriggerRef.current === autoTriggerKey) return;
    lastTriggerRef.current = autoTriggerKey;

    if (presetDestination) {
      const matched = destinations.find(
        (d) => d.name.toLowerCase() === presetDestination.toLowerCase()
      );
      const nextDistricts = matched
        ? [mapDistrictToOption(matched.district)]
        : ['Sylhet Sadar', 'Sunamganj (Haor)', 'Moulvibazar (Tea)'];
      const nextInterests = matched
        ? matched.biome === 'Haors & Wetlands'
          ? ['Haor Boat Cruise', 'Rainforest & Wildlife']
          : matched.biome === 'Waterfalls' || matched.biome === 'River Confluences'
            ? ['Waterfalls & Treks', 'Rainforest & Wildlife']
            : matched.biome === 'Tea Gardens'
              ? ['Tea Estate Serenity', 'Sylheti Cuisine']
              : ['Rainforest & Wildlife', 'Sylheti Cuisine']
        : interests;

      setFocusDest(presetDestination);
      setDistricts(nextDistricts);
      setInterests(nextInterests);
      void runGeneratePlan({
        districts: nextDistricts,
        interests: nextInterests,
        focusDestination: presetDestination,
      });
      return;
    }

    if (presetFocus || presetDays) {
      const nextDays = presetDays || days;
      const nextInterests = presetFocus
        ? presetFocus.includes('Haor')
          ? ['Haor Boat Cruise', 'Rainforest & Wildlife']
          : presetFocus.includes('Food')
            ? ['Sylheti Cuisine', 'Tea Estate Serenity']
            : presetFocus.includes('Gibbon')
              ? ['Rainforest & Wildlife', 'Waterfalls & Treks']
              : ['Tea Estate Serenity', 'Sufi Shrine Culture']
        : interests;

      if (presetDays) setDays(presetDays);
      if (presetFocus) setInterests(nextInterests);
      setFocusDest('');
      void runGeneratePlan({
        days: nextDays,
        interests: nextInterests,
        focusDestination: '',
      });
    }
  }, [autoTriggerKey, presetDestination, presetFocus, presetDays]);

  const budgetDisplayRange = useMemoBudgetLabel(budgetTier, currency);

  function useMemoBudgetLabel(
    tier: 'backpacker' | 'balanced' | 'luxury',
    curr: CurrencyCode
  ): string {
    if (tier === 'backpacker') {
      return `${formatCompactPrice(12000, curr)} - ${formatCompactPrice(18000, curr)} ${curr}`;
    }
    if (tier === 'luxury') {
      return `${formatCompactPrice(55000, curr)} - ${formatCompactPrice(80000, curr)} ${curr}`;
    }
    return `${formatCompactPrice(28000, curr)} - ${formatCompactPrice(36000, curr)} ${curr}`;
  }

  const toggleDistrict = (id: string) => {
    setDistricts((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((d) => d !== id) : prev) : [...prev, id]
    );
  };

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const toggleDayAccordion = (dayNum: number) => {
    setExpandedDays((prev) =>
      prev.includes(dayNum) ? prev.filter((d) => d !== dayNum) : [...prev, dayNum]
    );
  };

  const isCustomAiPlan = activeItinerary.id !== DEFAULT_ITINERARY.id;

  const handleResetWizard = () => {
    setHub('Osmani Airport (ZYL)');
    setDistricts(['Sylhet Sadar', 'Sunamganj (Haor)', 'Moulvibazar (Tea)']);
    setDays(4);
    setParty('Couple (2 Adults)');
    setBudgetTier('balanced');
    setInterests([
      'Rainforest & Wildlife',
      'Tea Estate Serenity',
      'Haor Boat Cruise',
      'Sylheti Cuisine',
    ]);
    setPace('balanced');
    setFocusDest('');
    setPlanError(null);
    setSavedNotice(null);
    setSolarUpgradeAdded(false);
    setExpandedDays([1, 2, 3]);
    setRightView('itinerary');
    onUpdateItinerary(DEFAULT_ITINERARY);
  };

  const runGeneratePlan = async (override?: {
    days?: number;
    districts?: string[];
    interests?: string[];
    focusDestination?: string;
  }) => {
    setIsGenerating(true);
    setPlanError(null);

    const activeDays = override?.days ?? days;
    const activeDistricts = override?.districts ?? districts;
    const activeInterests = override?.interests ?? interests;
    const activeFocus = override?.focusDestination ?? focusDest;

    const tierLabel =
      budgetTier === 'backpacker'
        ? 'Backpacker (Homestays, 12k-18k BDT)'
        : budgetTier === 'luxury'
          ? 'Luxury Heritage (Private Villas, 55k-80k BDT)'
          : 'Balanced Eco (Resorts & Boats, 28k-36k BDT)';

    try {
      const data = await fetchJsonWithRetry<{
        plan?: GeneratedItinerary;
        error?: string;
      }>(
        '/api/gemini/plan',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hub,
            districts: activeDistricts,
            days: activeDays,
            party,
            budgetTier: tierLabel,
            interests: activeInterests,
            pace,
            focusDestination: activeFocus,
            catalogDestinations: destinations
              .slice(0, 24)
              .map((d) => `${d.name} (${d.district}, ${d.biome})`),
            catalogHotels: hotels
              .slice(0, 24)
              .map((h) => `${h.name} (${h.district}, ${h.priceBdt} BDT/night)`),
          }),
        },
        {
          retries: 1,
          retryDelayMs: 1400,
          fallbackError: 'Could not synthesize itinerary.',
        }
      );
      if (!data.plan) {
        throw new Error(data.error || 'Could not synthesize itinerary.');
      }

      const plan: GeneratedItinerary = {
        id: `ai-${Date.now()}`,
        title: data.plan.title,
        summary: data.plan.summary,
        travelersLabel: `Generated for ${party}`,
        totalCostBdt: data.plan.totalCostBdt,
        perPersonBdt: data.plan.perPersonBdt,
        transitKm: data.plan.transitKm,
        haorWaterKm: data.plan.haorWaterKm,
        breakdown: data.plan.breakdown,
        days: (data.plan.days || []).map((d: GeneratedItinerary['days'][number], idx: number) => ({
          ...d,
          bannerImage: DAY_BANNERS[idx % DAY_BANNERS.length],
        })),
      };

      onUpdateItinerary(plan);
      setRightView('itinerary');
      setExpandedDays(plan.days.map((d) => d.dayNumber));
      setSolarUpgradeAdded(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `gen-${Date.now()}`,
          role: 'assistant',
          text: activeFocus
            ? `Custom ${plan.days.length}-day itinerary built around ${activeFocus}: "${plan.title}". Estimated total ${formatPrice(plan.totalCostBdt, currency)}.`
            : `New ${plan.days.length}-day itinerary synthesized from ${hub}: "${plan.title}". Estimated total ${formatPrice(plan.totalCostBdt, currency)}.`,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini planning service.';
      setPlanError(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGeneratePlan = () => {
    void runGeneratePlan();
  };

  const handleSendChat = async (questionOverride?: string) => {
    const text = (questionOverride ?? chatInput).trim();
    if (!text || isChatLoading) return;

    setChatError(null);
    if (!questionOverride) setChatInput('');

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setIsChatLoading(true);

    try {
      const data = await fetchJsonWithRetry<{
        reply?: string;
        error?: string;
      }>(
        '/api/gemini/chat',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            itineraryContext: `${activeItinerary.title} (${activeItinerary.days.length} days, ${districts.join(', ')})`,
          }),
        },
        {
          retries: 1,
          retryDelayMs: 1200,
          fallbackError: 'Unable to get concierge reply.',
        }
      );
      const replyText = data.reply;
      if (!replyText) {
        throw new Error(data.error || 'Unable to get concierge reply.');
      }
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: replyText },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Concierge connection error.';
      setChatError(msg);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleExportSummary = () => {
    const lines = [
      `SYLTOUR EXPEDITION ITINERARY: ${activeItinerary.title}`,
      `${activeItinerary.travelersLabel} | Estimated Cost: ${formatPrice(activeItinerary.totalCostBdt, currency)}`,
      '',
      activeItinerary.summary,
      '',
      ...activeItinerary.days.flatMap((d) => [
        `DAY ${d.dayNumber}: ${d.title} (${d.regionLabel})`,
        `Stay: ${d.stayName} — ${d.staySubtitle}`,
        ...d.activities.map((a) => `  - ${a.time} | ${a.title}: ${a.description}`),
        '',
      ]),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeItinerary.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSwapStay = (dayNumber: number, stayName: string, stayLocation: string) => {
    const updated: GeneratedItinerary = {
      ...activeItinerary,
      days: activeItinerary.days.map((d) =>
        d.dayNumber === dayNumber
          ? {
              ...d,
              stayName: `Overnight: ${stayName}`,
              staySubtitle: `${stayLocation} • Eco-Certified Stay`,
            }
          : d
      ),
    };
    onUpdateItinerary(updated);
    setStayModalDay(null);
  };

  const { breakdown } = activeItinerary;
  const dash1 = breakdown.ecoBungalowsPct;
  const dash2 = breakdown.guidesPct;
  const dash3 = breakdown.cuisinePct;

  return (
    <div className="flex flex-col w-full">
      {/* Top Editorial Hero & Intro */}
      <section className="relative w-full px-margin-mobile lg:px-margin pt-space-xl pb-space-2xl bg-surface-container-low overflow-hidden">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-primary-fixed/20 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 rounded-full bg-tertiary-fixed/30 blur-2xl pointer-events-none" />

        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-space-xl relative z-10">
          <div className="max-w-3xl flex flex-col gap-space-sm">
            <div className="inline-flex items-center gap-space-xs px-space-md py-space-xs rounded-full bg-surface-container text-primary w-fit shadow-sm">
              <span className="material-symbols-outlined text-[18px] text-tertiary">
                auto_awesome
              </span>
              <span className="font-label-md text-label-md uppercase tracking-wider font-semibold">
                SylTour Copilot • Intelligence for Eco-Exploration
              </span>
            </div>
            <h1 className="font-headline-xl text-headline-xl lg:text-display-hero text-primary tracking-tight mt-space-xs">
              Craft Your Bespoke Sylhet Odyssey
            </h1>
            <p className="font-body-xl text-body-xl text-on-surface-variant max-w-2xl leading-relaxed">
              Tell us your travel rhythm and let our Sylhet-specialized AI curate an authentic,
              eco-friendly day-by-day itinerary with verified community guides, heritage bungalows,
              and seasonal haor expeditions.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRightView('chat');
                  setTimeout(() => {
                    rightColumnRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    });
                  }, 50);
                }}
                className="gemini-tab-glow inline-flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary-fixed opacity-80" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-tertiary-fixed" />
                </span>
                <span className="material-symbols-outlined text-[18px] text-tertiary-fixed">
                  auto_awesome
                </span>
                <span>Ask Gemini AI Live</span>
              </button>
              <span className="font-body-sm text-body-sm text-secondary">
                Instant help with boat permits, monsoon weather &amp; hidden routes
              </span>
            </div>
          </div>

          <div className="flex items-center gap-space-lg bg-surface-container-lowest p-space-md rounded-xl shadow-sm shrink-0">
            <div className="flex flex-col">
              <span className="font-headline-sm text-headline-sm text-primary font-bold tabular-nums">
                1,840+
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                Verified Tea Trails
              </span>
            </div>
            <div className="w-px h-10 bg-surface-variant" />
            <div className="flex flex-col">
              <span className="font-headline-sm text-headline-sm text-primary font-bold tabular-nums">
                100%
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                Locally Guided
              </span>
            </div>
            <div className="w-px h-10 bg-surface-variant" />
            <div className="flex flex-col">
              <span className="font-headline-sm text-headline-sm text-tertiary font-bold">
                Zero-Waste
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                Travel Pledge
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Planner & Output Container */}
      <section className="w-full px-margin-mobile lg:px-margin py-space-2xl bg-surface">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-space-2xl items-start">
          {/* LEFT COLUMN: Trip Configuration Wizard */}
          <aside className="lg:col-span-5 flex flex-col gap-space-lg lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:px-1 lg:pb-2 overscroll-contain">
            <div className="bg-surface-container-lowest p-space-xl rounded-xl shadow-md border border-outline-variant/20 flex flex-col gap-space-lg">
              <div className="flex items-center justify-between pb-space-sm">
                <div className="flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-[22px] text-primary">tune</span>
                  <h2 className="font-headline-sm text-headline-sm text-primary">
                    Itinerary Parameters
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleResetWizard}
                  className="font-label-sm text-label-sm text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
                >
                  Reset
                </button>
              </div>

              {focusDest && (
                <div className="bg-primary-fixed/50 text-on-primary-fixed rounded-lg px-3 py-2 flex items-center justify-between text-label-sm font-semibold">
                  <span>Focusing route on: {focusDest}</span>
                  <button
                    type="button"
                    onClick={() => setFocusDest('')}
                    className="underline text-xs cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}

              {/* Step 1: Starting Arrival Hub */}
              <div className="flex flex-col gap-space-xs">
                <label className="font-label-md text-label-md text-on-surface font-medium flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-[16px] text-secondary">
                    location_on
                  </span>
                  Starting Arrival Hub
                </label>
                <div className="grid grid-cols-2 gap-space-xs">
                  {HUBS.map((h) => {
                    const active = hub === h.id;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => setHub(h.id)}
                        className={`px-space-sm py-space-xs rounded-lg text-left font-label-md text-label-md transition-all cursor-pointer ${
                          active
                            ? 'bg-primary text-on-primary shadow-sm'
                            : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                        }`}
                      >
                        {h.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Focal Districts */}
              <div className="flex flex-col gap-space-xs">
                <div className="flex items-center justify-between">
                  <label className="font-label-md text-label-md text-on-surface font-medium flex items-center gap-space-xs">
                    <span className="material-symbols-outlined text-[16px] text-secondary">
                      map
                    </span>
                    Focal Districts
                  </label>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Multi-select
                  </span>
                </div>
                <div className="flex flex-wrap gap-space-xs">
                  {DISTRICT_OPTIONS.map((dist) => {
                    const active = districts.includes(dist.id);
                    return (
                      <button
                        key={dist.id}
                        type="button"
                        onClick={() => toggleDistrict(dist.id)}
                        className={`px-space-md py-space-xs rounded-full font-label-sm text-label-sm transition-all flex items-center gap-1 cursor-pointer ${
                          active
                            ? 'bg-primary-container text-on-primary'
                            : 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        {active && (
                          <span className="material-symbols-outlined text-[14px]">check</span>
                        )}
                        {dist.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Duration & Party Size */}
              <div className="grid grid-cols-2 gap-space-md pt-space-xs">
                <div className="flex flex-col gap-space-xs">
                  <label className="font-label-md text-label-md text-on-surface font-medium">
                    Duration
                  </label>
                  <div className="flex items-center justify-between bg-surface-container rounded-lg p-space-xs">
                    <button
                      type="button"
                      aria-label="Decrease days"
                      onClick={() => setDays((d) => Math.max(2, d - 1))}
                      className="w-8 h-8 rounded-lg bg-surface-container-lowest text-on-surface flex items-center justify-center hover:bg-surface-variant shadow-sm transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">remove</span>
                    </button>
                    <div className="flex flex-col items-center">
                      <span className="font-headline-sm text-headline-sm text-primary font-bold leading-tight tabular-nums">
                        {days}
                      </span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
                        Days / {days - 1} Nts
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Increase days"
                      onClick={() => setDays((d) => Math.min(7, d + 1))}
                      className="w-8 h-8 rounded-lg bg-surface-container-lowest text-on-surface flex items-center justify-center hover:bg-surface-variant shadow-sm transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">add</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-space-xs">
                  <label
                    htmlFor="party-select"
                    className="font-label-md text-label-md text-on-surface font-medium"
                  >
                    Party Format
                  </label>
                  <select
                    id="party-select"
                    value={party}
                    onChange={(e) => setParty(e.target.value)}
                    className="w-full bg-surface-container text-on-surface font-label-md text-label-md rounded-lg p-space-sm focus:outline-none cursor-pointer h-12"
                  >
                    <option value="Couple (2 Adults)">Couple (2 Adults)</option>
                    <option value="Solo Explorer">Solo Explorer</option>
                    <option value="Family with Kids (3-5)">Family with Kids (3-5)</option>
                    <option value="Group of Friends (4+)">Group of Friends (4+)</option>
                  </select>
                </div>
              </div>

              {/* Step 4: Budget Tier */}
              <div className="flex flex-col gap-space-xs">
                <div className="flex items-center justify-between">
                  <label className="font-label-md text-label-md text-on-surface font-medium">
                    Budget Category
                  </label>
                  <span className="font-label-md text-label-md text-tertiary font-semibold tabular-nums">
                    {budgetDisplayRange}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-space-xs">
                  {[
                    { id: 'backpacker', title: 'Backpacker', sub: 'Homestays' },
                    { id: 'balanced', title: 'Balanced Eco', sub: 'Resorts & Boats' },
                    { id: 'luxury', title: 'Luxury Heritage', sub: 'Private Villas' },
                  ].map((b) => {
                    const active = budgetTier === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBudgetTier(b.id as typeof budgetTier)}
                        className={`p-space-xs rounded-lg text-center font-label-sm text-label-sm transition-all cursor-pointer ${
                          active
                            ? 'bg-primary text-on-primary shadow-sm'
                            : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                        }`}
                      >
                        <span className="block font-semibold">{b.title}</span>
                        <span
                          className={`text-[10px] ${
                            active ? 'text-primary-fixed-dim' : 'text-on-surface-variant opacity-80'
                          }`}
                        >
                          {b.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 5: Travel Interests */}
              <div className="flex flex-col gap-space-xs">
                <label className="font-label-md text-label-md text-on-surface font-medium">
                  Travel Desires &amp; Themes
                </label>
                <div className="grid grid-cols-2 gap-space-xs">
                  {INTEREST_OPTIONS.map((item) => (
                    <label
                      key={item}
                      className="flex items-center gap-space-xs p-space-xs bg-surface-container rounded-lg cursor-pointer hover:bg-surface-container-high transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={interests.includes(item)}
                        onChange={() => toggleInterest(item)}
                        className="accent-primary w-4 h-4 rounded"
                      />
                      <span className="font-label-sm text-label-sm text-on-surface">{item}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Step 6: Travel Pace */}
              <div className="flex flex-col gap-space-xs">
                <label className="font-label-md text-label-md text-on-surface font-medium">
                  Desired Daily Tempo
                </label>
                <div className="flex items-center justify-between gap-space-xs bg-surface-container p-1 rounded-lg">
                  {(['relaxed', 'balanced', 'packed'] as const).map((p) => {
                    const active = pace === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPace(p)}
                        className={`flex-1 py-space-xs rounded font-label-sm text-label-sm capitalize transition-all cursor-pointer ${
                          active
                            ? 'bg-surface-container-lowest text-primary font-semibold shadow-sm'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              {planError && (
                <div className="bg-error-container text-on-error-container rounded-lg p-3 font-body-sm text-body-sm">
                  {planError}
                </div>
              )}

              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGeneratePlan}
                className="w-full py-space-md rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-semibold flex items-center justify-center gap-space-sm shadow-md transition-all group disabled:opacity-70 cursor-pointer"
              >
                <span
                  className={`material-symbols-outlined text-[20px] text-tertiary-fixed ${
                    isGenerating ? 'animate-spin' : 'group-hover:rotate-12 transition-transform'
                  }`}
                >
                  {isGenerating ? 'refresh' : 'auto_awesome'}
                </span>
                <span>
                  {isGenerating ? 'Synthesizing Trails with Gemini...' : 'Regenerate Custom Plan'}
                </span>
              </button>

              <p className="font-label-sm text-label-sm text-center text-on-surface-variant">
                Powered by local conservation routes &amp; Gemini AI planning
              </p>
            </div>

            {/* Local Haor Conditions Card */}
            <div className="bg-surface-container p-space-lg rounded-xl flex items-center justify-between gap-space-md shadow-sm">
              <div className="flex items-center gap-space-md">
                <div className="w-12 h-12 rounded-full bg-surface-container-lowest flex items-center justify-center text-tertiary shrink-0">
                  <span className="material-symbols-outlined text-[28px]">water</span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label-sm text-label-sm text-on-surface-variant font-medium uppercase tracking-wider">
                    Tanguar Haor Conditions
                  </span>
                  <span className="font-body-md text-body-md text-primary font-semibold">
                    Peak Green &amp; Monsoon Swell
                  </span>
                </div>
              </div>
              <span className="px-space-sm py-space-xs bg-surface-container-lowest text-primary rounded-full font-label-sm text-label-sm font-semibold shrink-0">
                Ideal for Boats
              </span>
            </div>
          </aside>

          {/* RIGHT COLUMN: Segmented Workspace (Itinerary & Budget | Gemini AI Chat) */}
          <div ref={rightColumnRef} className="lg:col-span-7 flex flex-col gap-space-lg">
            {/* Top Workspace Mode Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface-container-lowest p-2 rounded-xl shadow-sm border border-outline-variant/25">
              <div
                role="tablist"
                aria-label="Trip planner views"
                className="flex items-center gap-1 p-1 bg-surface-container rounded-lg w-full sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightView === 'itinerary'}
                  onClick={() => setRightView('itinerary')}
                  className={`flex-1 sm:flex-initial px-4 py-2 rounded-md font-label-md text-label-md font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    rightView === 'itinerary'
                      ? 'bg-surface-container-lowest text-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">route</span>
                  <span>Itinerary &amp; Budget ({activeItinerary.days.length} Days)</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightView === 'chat'}
                  aria-expanded={rightView === 'chat'}
                  onClick={() =>
                    setRightView((prev) => (prev === 'chat' ? 'itinerary' : 'chat'))
                  }
                  className={`flex-1 sm:flex-initial px-4 py-2 rounded-md font-label-md text-label-md font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    rightView === 'chat'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'gemini-tab-glow bg-gradient-to-r from-[#fff8f3] to-[#f1faf5] text-primary border border-tertiary/25 shadow-xs hover:border-tertiary/45'
                  }`}
                >
                  {rightView !== 'chat' && (
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
                    </span>
                  )}
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      rightView === 'chat' ? 'text-tertiary-fixed' : 'text-tertiary'
                    }`}
                  >
                    {rightView === 'chat' ? 'close' : 'auto_awesome'}
                  </span>
                  <span>
                    Ask Gemini AI{messages.length > 1 ? ` (${messages.length})` : ''}
                  </span>
                </button>
              </div>

              {isCustomAiPlan ? (
                <button
                  type="button"
                  onClick={handleResetWizard}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-sm text-label-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">restart_alt</span>
                  <span>New Plan</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleGeneratePlan}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary/10 hover:bg-primary/15 text-primary font-label-sm text-label-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <span
                    className={`material-symbols-outlined text-[16px] text-tertiary ${
                      isGenerating ? 'animate-spin' : ''
                    }`}
                  >
                    {isGenerating ? 'refresh' : 'auto_awesome'}
                  </span>
                  <span>{isGenerating ? 'Customizing...' : 'Customize Plan'}</span>
                </button>
              )}
            </div>

            {isGenerating && (
              <div className="bg-primary text-on-primary rounded-xl p-4 shadow-md flex items-center gap-3 animate-pulse">
                <span className="material-symbols-outlined text-[22px] text-tertiary-fixed animate-spin">
                  refresh
                </span>
                <div>
                  <p className="font-label-lg text-label-lg font-semibold">
                    {focusDest
                      ? `Crafting your custom Sylhet plan focused on ${focusDest}...`
                      : 'Synthesizing your bespoke Sylhet itinerary with Gemini AI...'}
                  </p>
                  <p className="font-body-sm text-xs text-primary-fixed-dim">
                    Optimizing eco-stays, transit routes, local guides, and BDT cost breakdown.
                  </p>
                </div>
              </div>
            )}

            {planError && !isGenerating && (
              <div
                role="alert"
                className="bg-error-container text-on-error-container rounded-xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5">
                    warning
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label-md text-label-md font-bold">
                      Could not generate updated itinerary{focusDest ? ` for ${focusDest}` : ''}
                    </span>
                    <span className="font-body-sm text-body-sm">{planError}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleGeneratePlan}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold shrink-0 cursor-pointer hover:bg-primary-container transition-colors"
                >
                  Retry AI Plan
                </button>
              </div>
            )}

            {/* VIEW 1: Master Plan & Chronological Expeditions */}
            {rightView === 'itinerary' && (
              <div className="flex flex-col gap-space-xl">
                {/* Master Plan Card */}
                <div className="bg-surface-container-lowest rounded-xl shadow-md p-space-xl flex flex-col gap-space-lg">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-space-md">
                <div className="flex flex-col gap-space-xs">
                  <div className="flex items-center gap-2 flex-wrap font-label-sm text-label-sm text-secondary">
                    <span className="font-semibold text-primary">
                      {isCustomAiPlan ? 'Custom AI Plan' : 'Sample Plan'}
                    </span>
                    {focusDest && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-tertiary">Focused on {focusDest}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{activeItinerary.travelersLabel}</span>
                  </div>
                  <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">
                    {activeItinerary.title}
                  </h2>
                  <p className="font-body-md text-body-md text-on-surface-variant">
                    {activeItinerary.summary}
                  </p>
                </div>

                <div className="bg-surface-container-low p-space-md rounded-lg flex flex-col items-end shrink-0">
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Total Curated Cost
                  </span>
                  <span className="font-headline-md text-headline-md text-primary font-bold tabular-nums">
                    {formatPrice(activeItinerary.totalCostBdt, currency)}{' '}
                    <span className="font-label-sm text-label-sm font-normal text-secondary">
                      {currency}
                    </span>
                  </span>
                  <span className="font-label-sm text-label-sm text-primary font-medium tabular-nums">
                    ~{formatPrice(activeItinerary.perPersonBdt, currency)} / person
                  </span>
                </div>
              </div>

              {/* Budget Breakdown Ring & Metrics */}
              <div className="bg-surface-container-low rounded-xl p-space-md flex flex-col sm:flex-row items-center gap-space-lg">
                <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-surface-variant"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="text-primary"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      strokeDasharray={`${dash1}, 100`}
                      strokeWidth="4"
                    />
                    <path
                      className="text-surface-tint"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      strokeDasharray={`${dash2}, 100`}
                      strokeDashoffset={`-${dash1}`}
                      strokeWidth="4"
                    />
                    <path
                      className="text-tertiary-container"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      strokeDasharray={`${dash3}, 100`}
                      strokeDashoffset={`-${dash1 + dash2}`}
                      strokeWidth="4"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-label-sm text-label-sm font-bold text-primary tabular-nums">
                      {formatCompactPrice(activeItinerary.totalCostBdt, currency)}
                    </span>
                    <span className="text-[9px] text-on-surface-variant uppercase font-medium">
                      All-Inclusive
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-space-md gap-y-space-xs w-full">
                  <div className="flex items-center gap-space-xs">
                    <div className="w-3 h-3 rounded-sm bg-primary shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-label-sm text-label-sm text-on-surface font-medium tabular-nums">
                        Eco-Bungalows ({breakdown.ecoBungalowsPct}%)
                      </span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
                        {formatPrice(breakdown.ecoBungalowsBdt, currency)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-space-xs">
                    <div className="w-3 h-3 rounded-sm bg-surface-tint shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-label-sm text-label-sm text-on-surface font-medium tabular-nums">
                        Certified Guides ({breakdown.guidesPct}%)
                      </span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
                        {formatPrice(breakdown.guidesBdt, currency)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-space-xs">
                    <div className="w-3 h-3 rounded-sm bg-tertiary-container shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-label-sm text-label-sm text-on-surface font-medium tabular-nums">
                        Sylheti Cuisine ({breakdown.cuisinePct}%)
                      </span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
                        {formatPrice(breakdown.cuisineBdt, currency)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-space-xs">
                    <div className="w-3 h-3 rounded-sm bg-surface-variant shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-label-sm text-label-sm text-on-surface font-medium tabular-nums">
                        Boats &amp; Forest Fees ({breakdown.boatsFeesPct}%)
                      </span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
                        {formatPrice(breakdown.boatsFeesBdt, currency)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Direct Booking Action Strip */}
              <div className="flex flex-wrap items-center justify-between gap-space-sm pt-space-xs">
                <button
                  type="button"
                  onClick={() =>
                    onOpenBooking({
                      type: 'itinerary',
                      title: activeItinerary.title,
                      subtitle: `${activeItinerary.days.length}-Day All-Inclusive Eco Expedition`,
                      priceBdt: activeItinerary.totalCostBdt,
                      unitLabel: 'complete trip',
                      image: BRAND_ASSETS.plannerDay3Banner,
                    })
                  }
                  className="px-space-lg py-space-sm rounded-lg bg-tertiary-container hover:bg-tertiary text-on-tertiary font-label-md text-label-md font-semibold flex items-center gap-space-xs shadow-sm transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">shopping_bag</span>
                  <span>Reserve Entire Trip (1-Click)</span>
                </button>
                <div className="flex items-center gap-space-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveItinerary(activeItinerary);
                      setSavedNotice('Saved to your Explorer Profile');
                      setTimeout(() => setSavedNotice(null), 3000);
                    }}
                    className="px-space-md py-space-sm rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-sm text-label-sm font-medium flex items-center gap-space-xs transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">bookmark_border</span>
                    <span>{savedNotice || 'Save to Profile'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportSummary}
                    className="px-space-md py-space-sm rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-sm text-label-sm font-medium flex items-center gap-space-xs transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                    <span>Export Itinerary</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Day-by-Day Interactive Visual Itinerary Timeline */}
            <div className="flex flex-col gap-space-lg">
              <div className="flex items-center justify-between">
                <h3 className="font-headline-sm text-headline-sm text-primary font-semibold">
                  Chronological Expeditions
                </h3>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  All stops mapped &amp; carbon-calculated
                </span>
              </div>

              {activeItinerary.days.map((day) => {
                const isExpanded = expandedDays.includes(day.dayNumber);
                return (
                  <div
                    key={day.dayNumber}
                    className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden transition-all duration-300"
                  >
                    <button
                      type="button"
                      onClick={() => toggleDayAccordion(day.dayNumber)}
                      aria-expanded={isExpanded}
                      className="w-full p-space-lg cursor-pointer flex items-center justify-between gap-space-md text-left"
                    >
                      <div className="flex items-center gap-space-md">
                        <div
                          className={`w-12 h-12 rounded-lg flex flex-col items-center justify-center shrink-0 ${
                            isExpanded
                              ? 'bg-primary-container text-on-primary'
                              : 'bg-surface-container text-on-surface'
                          }`}
                        >
                          <span
                            className={`text-[10px] uppercase font-bold tracking-widest ${
                              isExpanded ? 'text-primary-fixed' : 'text-on-surface-variant'
                            }`}
                          >
                            Day
                          </span>
                          <span className="font-headline-sm text-headline-sm font-bold leading-none tabular-nums">
                            {String(day.dayNumber).padStart(2, '0')}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-space-xs flex-wrap">
                            <span className="font-label-sm text-label-sm text-tertiary font-semibold uppercase">
                              {day.regionLabel}
                            </span>
                            <span className="font-label-sm text-label-sm text-on-surface-variant">
                              · {day.activities.length} Activities
                            </span>
                          </div>
                          <h4 className="font-headline-sm text-headline-sm text-on-surface">
                            {day.title}
                          </h4>
                        </div>
                      </div>
                      <span
                        className={`material-symbols-outlined text-primary text-[24px] transform transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      >
                        expand_more
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="px-space-lg pb-space-lg flex flex-col gap-space-md">
                        {day.bannerImage && (
                          <div className="relative w-full h-56 rounded-lg overflow-hidden">
                            <div
                              className="bg-cover bg-center w-full h-full"
                              style={{ backgroundImage: `url('${day.bannerImage}')` }}
                            />
                            <div className="absolute bottom-3 left-3 bg-surface-container-lowest/90 backdrop-blur-md px-space-md py-space-xs rounded font-label-sm text-label-sm text-primary font-medium flex items-center gap-space-xs">
                              <span className="material-symbols-outlined text-[16px] text-tertiary">
                                potted_plant
                              </span>
                              {day.bannerCaption}
                            </div>
                          </div>
                        )}

                        <div className="flex flex-col gap-space-md relative pl-6 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-surface-variant">
                          {day.activities.map((act, idx) => (
                            <div key={`${act.time}-${idx}`} className="relative flex flex-col gap-1">
                              <div
                                className={`absolute -left-6 top-1 w-3.5 h-3.5 rounded-full ring-4 ring-surface-container-lowest ${
                                  act.accent === 'tertiary'
                                    ? 'bg-tertiary-container'
                                    : act.accent === 'tint'
                                      ? 'bg-surface-tint'
                                      : 'bg-primary'
                                }`}
                              />
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span
                                  className={`font-label-md text-label-md font-semibold ${
                                    act.accent === 'tertiary' ? 'text-tertiary' : 'text-primary'
                                  }`}
                                >
                                  {act.time} · {act.title}
                                </span>
                                <span className="font-label-sm text-label-sm text-on-surface-variant bg-surface-container px-2 py-0.5 rounded">
                                  {act.badge}
                                </span>
                              </div>
                              <p className="font-body-sm text-body-sm text-on-surface-variant">
                                {act.description}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="bg-surface-container-low p-space-md rounded-lg flex items-center justify-between gap-2">
                          <div className="flex items-center gap-space-sm">
                            <span className="material-symbols-outlined text-[24px] text-primary">
                              hotel
                            </span>
                            <div className="flex flex-col">
                              <span className="font-label-md text-label-md font-semibold text-primary">
                                {day.stayName}
                              </span>
                              <span className="font-label-sm text-label-sm text-on-surface-variant">
                                {day.staySubtitle}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setStayModalDay(day.dayNumber)}
                            className="font-label-sm text-label-sm text-primary font-semibold hover:underline shrink-0 cursor-pointer"
                          >
                            Change Stay
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Quick Handoff Banner to Gemini Chat */}
              <div className="bg-surface-container-low border border-outline-variant/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]">forum</span>
                  </div>
                  <div>
                    <p className="font-label-md text-label-md text-primary font-semibold">
                      Need route tweaks, boat permit advice, or weather tips?
                    </p>
                    <p className="font-body-sm text-body-sm text-secondary">
                      Chat directly with SylTour&apos;s Gemini Naturalist AI about this itinerary.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRightView('chat');
                    rightColumnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-sm text-label-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Open Gemini AI Chat
                </button>
              </div>
            </div>
              </div>
            )}

            {/* VIEW 2: Conversational SylTour AI Guide Panel */}
            {rightView === 'chat' && (
            <div
              ref={chatPanelRef}
              className="bg-surface-container-lowest rounded-xl shadow-md p-space-xl flex flex-col gap-space-md"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-space-sm">
                  <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-sm shrink-0">
                    <span className="material-symbols-outlined text-[20px]">smart_toy</span>
                  </div>
                  <div className="flex flex-col">
                    <h4 className="font-headline-sm text-headline-sm text-primary font-semibold">
                      SylTour Assistant · Contextual Concierge
                    </h4>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      Trained on local hydrology, tribal customs &amp; certified guides
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRightView('itinerary')}
                  className="px-space-sm py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-sm text-label-sm font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                  <span>View Itinerary</span>
                </button>
              </div>

              <div className="bg-surface-container-low rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-secondary tabular-nums">
                <span className="font-medium text-primary truncate">
                  Active Plan: {activeItinerary.title}
                </span>
                <span>
                  {activeItinerary.days.length} Days · {formatPrice(activeItinerary.totalCostBdt, currency)}
                </span>
              </div>

              <div className="flex flex-wrap gap-space-xs pt-space-xs">
                {[
                  'What should I pack for monsoon at Ratargul?',
                  'Recommend a certified Khasi guide in Jaflong',
                  'Is Lawachara safe for morning trekking with children?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSendChat(q)}
                    className="px-space-md py-space-xs rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-sm text-label-sm transition-colors text-left cursor-pointer"
                  >
                    &ldquo;{q}&rdquo;
                  </button>
                ))}
              </div>

              <div className="bg-surface-container-low rounded-lg p-space-md flex flex-col gap-space-md max-h-80 overflow-y-auto">
                {messages.map((m) =>
                  m.role === 'user' ? (
                    <div key={m.id} className="flex gap-space-sm items-start justify-end">
                      <div className="flex flex-col gap-1 bg-primary text-on-primary p-space-md rounded-xl rounded-tr-none shadow-sm max-w-lg">
                        <span className="font-label-sm text-label-sm font-semibold text-primary-fixed">
                          You
                        </span>
                        <p className="font-body-sm text-body-sm">{m.text}</p>
                      </div>
                    </div>
                  ) : (
                    <div key={m.id} className="flex gap-space-sm items-start">
                      <div className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 mt-0.5">
                        <span className="material-symbols-outlined text-[14px]">auto_awesome</span>
                      </div>
                      <div className="flex flex-col gap-1 bg-surface-container-lowest p-space-md rounded-xl rounded-tl-none shadow-sm max-w-xl">
                        <span className="font-label-sm text-label-sm font-semibold text-primary">
                          SylTour Naturalist AI
                        </span>
                        <p className="font-body-sm text-body-sm text-on-surface leading-relaxed">
                          {m.text}
                        </p>
                        {m.showUpgradeAction && !solarUpgradeAdded && (
                          <div className="flex flex-wrap gap-space-xs mt-space-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setSolarUpgradeAdded(true);
                                onUpdateItinerary({
                                  ...activeItinerary,
                                  totalCostBdt: activeItinerary.totalCostBdt + 1200,
                                  breakdown: {
                                    ...activeItinerary.breakdown,
                                    boatsFeesBdt: activeItinerary.breakdown.boatsFeesBdt + 1200,
                                  },
                                });
                              }}
                              className="px-space-sm py-1 rounded bg-primary text-on-primary font-label-sm text-label-sm hover:bg-primary-container transition-colors cursor-pointer"
                            >
                              Yes, Add Upgrade (+{formatPrice(1200, currency)})
                            </button>
                          </div>
                        )}
                        {m.showUpgradeAction && solarUpgradeAdded && (
                          <span className="font-label-sm text-label-sm text-primary font-semibold mt-1">
                            Solar-powered dinghy upgrade added to Day 1.
                          </span>
                        )}
                      </div>
                    </div>
                  )
                )}
                {isChatLoading && (
                  <div className="flex gap-2 items-center text-secondary font-body-sm text-body-sm">
                    <span className="material-symbols-outlined text-[18px] animate-spin">
                      refresh
                    </span>
                    Consulting SylTour field guide notes...
                  </div>
                )}
                {chatError && (
                  <div className="bg-error-container text-on-error-container rounded-lg p-3 font-body-sm text-body-sm">
                    {chatError}
                  </div>
                )}
              </div>

              <form
                className="flex items-center gap-space-xs bg-surface-container-low p-space-xs rounded-lg mt-space-xs"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask anything about routes, weather, boat permits, or food..."
                  className="w-full bg-transparent px-space-sm py-space-xs font-body-sm text-body-sm text-on-surface placeholder:text-outline focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isChatLoading}
                  aria-label="Send message to SylTour AI"
                  className="w-10 h-10 rounded-lg bg-primary hover:bg-primary-container text-on-primary flex items-center justify-center transition-colors shrink-0 disabled:opacity-60 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">send</span>
                </button>
              </form>
            </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Map & Eco-Trail Route Visualization */}
      <section className="w-full px-margin-mobile lg:px-margin py-space-2xl bg-surface-container-low">
        <div className="max-w-7xl mx-auto flex flex-col gap-space-xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
            <div className="flex flex-col gap-space-xs">
              <span className="font-label-md text-label-md uppercase tracking-wider font-semibold text-tertiary">
                Spatial Overview
              </span>
              <h3 className="font-headline-lg text-headline-lg text-primary">
                Curated Route &amp; Conservation Corridors
              </h3>
            </div>
            <div className="flex items-center gap-space-sm">
              <div className="flex items-center gap-space-xs">
                <span className="w-3 h-3 rounded-full bg-primary" />
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  Overnight Nodes
                </span>
              </div>
              <div className="flex items-center gap-space-xs">
                <span className="w-3 h-3 rounded-full bg-tertiary" />
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  Ramsar Waterway Route
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-4 bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col justify-between gap-3">
              <div>
                <span className="font-label-sm text-label-sm text-tertiary uppercase font-bold tracking-wider">
                  Multi-district Transit
                </span>
                <h4 className="font-headline-sm text-headline-sm text-primary tabular-nums mt-1">
                  {activeItinerary.transitKm} km Total Carbon-Offset Loop
                </h4>
                <p className="font-body-sm text-body-sm text-on-surface-variant tabular-nums mt-2">
                  Zero-emission boat travel across {activeItinerary.haorWaterKm} haor kilometers.
                  Vehicle transit utilizes CNG-hybrid shuttles to protect fragile tea plantation
                  air quality.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/20">
                {activeItinerary.days.map((d) => (
                  <div key={d.dayNumber} className="text-xs text-on-surface">
                    <span className="font-bold text-primary">Day {d.dayNumber}:</span>{' '}
                    <span>{d.regionLabel}</span> ·{' '}
                    <span className="text-secondary">{d.stayName.replace('Overnight: ', '')}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8">
              <SylhetGoogleMap
                places={[
                  ...(focusDest
                    ? [
                        {
                          id: 'focused-destination',
                          name: focusDest,
                          district: districts[0] || 'Sylhet Division',
                          subtitle: 'Primary destination focus for this itinerary',
                          query: `${focusDest}, Sylhet Division, Bangladesh`,
                          badge: 'Focus Stop',
                          isAccent: true,
                        } satisfies MapPlacePin,
                      ]
                    : []),
                  ...activeItinerary.days.map(
                    (d): MapPlacePin => ({
                      id: `day-${d.dayNumber}`,
                      name: `Day ${d.dayNumber}: ${d.regionLabel}`,
                      district: d.regionLabel,
                      subtitle: `${d.title} · ${d.stayName}`,
                      query: `${d.activities[0]?.title || d.regionLabel}, ${d.regionLabel}, Sylhet Division, Bangladesh`,
                      image: d.bannerImage,
                      badge: `Day ${d.dayNumber}`,
                      isAccent: d.regionLabel.toLowerCase().includes('haor'),
                    })
                  ),
                ]}
                heightClassName="h-[380px] lg:h-[420px] shadow-md"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Eco-Guarantee Callout */}
      <section className="w-full px-margin-mobile lg:px-margin py-space-2xl bg-surface">
        <div className="max-w-7xl mx-auto bg-primary-container text-on-primary rounded-xl p-space-2xl flex flex-col lg:flex-row items-center justify-between gap-space-xl">
          <div className="flex flex-col gap-space-sm max-w-2xl">
            <span className="font-label-sm text-label-sm text-tertiary-fixed uppercase font-semibold tracking-widest">
              Our Sustainable Itinerary Promise
            </span>
            <h3 className="font-headline-lg text-headline-lg text-surface">
              Every AI Generated Plan Directs 82% of Capital Directly to Sylheti Locals
            </h3>
            <p className="font-body-md text-body-md text-primary-fixed-dim leading-relaxed">
              Unlike generic global booking aggregators, SylTour guarantees transparent
              disbursements: your boatmen in Tahirpur, Khasi hosts in Jaflong, and tea artisans in
              Sreemangal earn recognized living wages with full ecosystem protection insurance.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-space-md shrink-0">
            <button
              type="button"
                onClick={() =>
                  onOpenBooking({
                    type: 'itinerary',
                    targetId: activeItinerary.id,
                    title: `${activeItinerary.title} (Deposit)`,
                    subtitle: '20% refundable expedition lock-in deposit',
                    priceBdt: 5000,
                    unitLabel: 'refundable deposit',
                    image: BRAND_ASSETS.plannerDay3Banner,
                  })
                }
              className="w-full sm:w-auto px-space-xl py-space-md rounded-lg bg-tertiary-container hover:bg-tertiary text-on-tertiary font-label-lg text-label-lg font-semibold shadow-md transition-all cursor-pointer"
            >
              Confirm &amp; Pay Deposit ({formatPrice(5000, currency)})
            </button>
            <button
              type="button"
              onClick={() => setConciergeModalOpen(true)}
              className="w-full sm:w-auto px-space-lg py-space-md rounded-lg bg-surface-container text-primary font-label-lg text-label-lg font-semibold hover:bg-surface-container-high transition-colors cursor-pointer"
            >
              Talk to a Human Concierge
            </button>
          </div>
        </div>
      </section>

      {/* Change Stay Modal */}
      {stayModalDay !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Swap overnight accommodation"
        >
          <div className="bg-surface-container-lowest rounded-xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="bg-primary text-on-primary px-6 py-4 flex items-center justify-between">
              <h3 className="font-headline-sm text-headline-sm font-semibold">
                Select Eco-Stay for Day {stayModalDay}
              </h3>
              <button
                type="button"
                onClick={() => setStayModalDay(null)}
                className="w-8 h-8 rounded-full bg-surface/10 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-5 flex flex-col gap-2.5 max-h-[70vh] overflow-y-auto">
              {hotels.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleSwapStay(stayModalDay, h.name, h.location)}
                  className="text-left p-3 rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <p className="font-label-md text-label-md text-primary font-bold">{h.name}</p>
                    <p className="font-body-sm text-body-sm text-secondary">{h.location}</p>
                  </div>
                  <span className="font-label-md text-label-md text-tertiary font-bold tabular-nums shrink-0">
                    {formatPrice(h.priceBdt, currency)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Human Concierge Desk Modal */}
      {conciergeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="SylTour Human Concierge Desk"
        >
          <div className="bg-surface-container-lowest rounded-xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="bg-primary text-on-primary px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[22px] text-tertiary-fixed">
                  support_agent
                </span>
                <div>
                  <h3 className="font-headline-sm text-headline-sm font-semibold">
                    Sylhet Human Concierge Desk
                  </h3>
                  <p className="text-xs text-primary-fixed-dim">
                    24/7 local coordinator for transfers, permits &amp; resort holds
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConciergeModalOpen(false)}
                aria-label="Close concierge dialog"
                className="w-8 h-8 rounded-full bg-surface/10 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <div className="bg-surface-container-low rounded-lg p-3.5 flex flex-col gap-1">
                <span className="font-label-sm text-label-sm text-secondary uppercase font-semibold">
                  Active Expedition Reference
                </span>
                <p className="font-label-md text-label-md text-primary font-bold">
                  {activeItinerary.title}
                </p>
                <p className="font-body-sm text-body-sm text-secondary">
                  {activeItinerary.days.length} Days · Hub: {hub} · Est.{' '}
                  {formatPrice(activeItinerary.totalCostBdt, currency)}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href="tel:+8801700795868"
                  className="flex items-center gap-3 p-3.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container transition-colors"
                >
                  <span className="material-symbols-outlined text-[22px]">call</span>
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md font-bold">Call Concierge</span>
                    <span className="text-xs text-primary-fixed-dim tabular-nums">
                      +880 1700-795868
                    </span>
                  </div>
                </a>

                <a
                  href={`https://wa.me/8801700795868?text=${encodeURIComponent(
                    `Hello SylTour Concierge, I'd like a human coordinator to review my itinerary: "${activeItinerary.title}" (${activeItinerary.days.length} days, arrival at ${hub}).`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 p-3.5 rounded-lg bg-secondary-container text-primary hover:bg-surface-container-high transition-colors"
                >
                  <span className="material-symbols-outlined text-[22px]">chat</span>
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md font-bold">WhatsApp Desk</span>
                    <span className="text-xs text-secondary">Instant Sylhet coordinator</span>
                  </div>
                </a>
              </div>

              <a
                href={`mailto:concierge@syltour.bd?subject=${encodeURIComponent(
                  `Itinerary Review Request: ${activeItinerary.title}`
                )}&body=${encodeURIComponent(
                  `Hello SylTour Team,\n\nPlease review my ${activeItinerary.days.length}-day itinerary "${activeItinerary.title}" arriving at ${hub} (${activeItinerary.travelersLabel}).\n\nEstimated Total: ${formatPrice(activeItinerary.totalCostBdt, currency)}\n`
                )}`}
                className="flex items-center justify-between p-3.5 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors text-primary"
              >
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-[20px]">mail</span>
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md font-semibold">
                      Email Itinerary Brief
                    </span>
                    <span className="text-xs text-secondary">concierge@syltour.bd</span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </a>

              <div className="pt-2 border-t border-outline-variant/20 flex items-center justify-between gap-3">
                <span className="font-body-sm text-xs text-secondary">
                  Prefer instant guidance on transfers or gear?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setConciergeModalOpen(false);
                    setRightView('chat');
                    rightColumnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    void handleSendChat(
                      'Can you review my departure transfer, guide permits, and local transport for this itinerary?'
                    );
                  }}
                  className="px-3.5 py-2 rounded-lg bg-tertiary-container text-on-tertiary font-label-sm text-label-sm font-semibold shrink-0 cursor-pointer hover:bg-tertiary transition-colors"
                >
                  Ask AI &amp; Open Chat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
