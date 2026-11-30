import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMapCanvas,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { fetchJsonWithRetry } from '../utils/api';
import { SafeImage } from './SafeImage';

export interface MapPlacePin {
  id: string;
  name: string;
  district: string;
  subtitle: string;
  query: string;
  image?: string;
  badge?: string;
  isAccent?: boolean;
}

interface ResolvedPlace {
  lat: number;
  lng: number;
  formattedAddress?: string;
  googleMapsURI?: string;
}

interface SylhetGoogleMapProps {
  places: MapPlacePin[];
  heightClassName?: string;
  primaryActionLabel?: string;
  onPrimaryAction?: (pin: MapPlacePin) => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: (pin: MapPlacePin) => void;
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err || '');
  return (
    text.includes('429') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('Quota')
  );
}

const SylhetMapInner: React.FC<SylhetGoogleMapProps> = ({
  places,
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
}) => {
  const placesLib = useMapsLibrary('places');
  const [resolvedById, setResolvedById] = useState<Record<string, ResolvedPlace>>({});
  const [selectedId, setSelectedId] = useState<string | null>(places[0]?.id ?? null);
  const markerRefs = useRef<Record<string, React.ComponentRef<typeof AdvancedMarker> | null>>({});

  useEffect(() => {
    if (!placesLib || places.length === 0) return;
    let cancelled = false;

    const resolveBatch = async () => {
      const pending = places.filter((p) => !resolvedById[p.id]).slice(0, 12);
      if (pending.length === 0) return;

      const updates: Record<string, ResolvedPlace> = {};
      for (const item of pending) {
        if (cancelled) return;
        try {
          const { places: found } = await placesLib.Place.searchByText({
            textQuery: item.query,
            fields: ['id', 'displayName', 'location', 'formattedAddress', 'googleMapsURI'],
            language: 'en',
            region: 'BD',
            maxResultCount: 1,
          });
          const top = found?.[0];
          if (top?.location) {
            updates[item.id] = {
              lat: top.location.lat(),
              lng: top.location.lng(),
              formattedAddress: top.formattedAddress || undefined,
              googleMapsURI: top.googleMapsURI || undefined,
            };
          }
        } catch (err) {
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            return;
          }
        }
      }

      if (!cancelled && Object.keys(updates).length > 0) {
        setResolvedById((prev) => ({ ...prev, ...updates }));
      }
    };

    void resolveBatch();
    return () => {
      cancelled = true;
    };
  }, [placesLib, places, resolvedById]);

  const activePin = useMemo(
    () => places.find((p) => p.id === selectedId) || places[0] || null,
    [places, selectedId]
  );

  const activePosition = activePin ? resolvedById[activePin.id] : undefined;
  const activeMarkerEl = activePin ? markerRefs.current[activePin.id] : null;

  return (
    <div className="relative w-full h-full">
      <GoogleMapCanvas
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={{ lat: 24.8949, lng: 91.8687 }}
        defaultZoom={9}
        gestureHandling="greedy"
        className="w-full h-full"
      >
        {places.map((pin) => {
          const coords = resolvedById[pin.id];
          if (!coords) return null;
          const isSelected = activePin?.id === pin.id;
          return (
            <AdvancedMarker
              key={pin.id}
              ref={(el) => {
                markerRefs.current[pin.id] = el;
              }}
              position={{ lat: coords.lat, lng: coords.lng }}
              title={pin.name}
              onClick={() => setSelectedId(pin.id)}
            >
              <Pin
                background={isSelected ? '#A85832' : pin.isAccent ? '#6E3B23' : '#18372D'}
                borderColor="#FFFFFF"
                glyphColor="#F7EFE4"
              />
            </AdvancedMarker>
          );
        })}

        {activePin && activePosition && activeMarkerEl && (
          <InfoWindow
            anchor={activeMarkerEl}
            onCloseClick={() => setSelectedId(null)}
            maxWidth={290}
          >
            <div className="p-1 flex flex-col gap-2 text-[#18372D] min-w-[210px]">
              {activePin.image && (
                <SafeImage
                  src={activePin.image}
                  alt={activePin.name}
                  className="w-full h-24 rounded-md object-cover"
                />
              )}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8B5A2B]">
                  {activePin.district} {activePin.badge ? `· ${activePin.badge}` : ''}
                </p>
                <h4 className="font-bold text-sm leading-snug text-[#18372D]">
                  {activePin.name}
                </h4>
                <p className="text-xs text-[#414844] mt-0.5 line-clamp-2">
                  {activePosition.formattedAddress || activePin.subtitle}
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {primaryActionLabel && onPrimaryAction && (
                  <button
                    type="button"
                    onClick={() => onPrimaryAction(activePin)}
                    className="px-2.5 py-1 rounded bg-[#EFECE5] text-[#18372D] text-xs font-semibold cursor-pointer"
                  >
                    {primaryActionLabel}
                  </button>
                )}
                {secondaryActionLabel && onSecondaryAction && (
                  <button
                    type="button"
                    onClick={() => onSecondaryAction(activePin)}
                    className="px-2.5 py-1 rounded bg-[#18372D] text-white text-xs font-semibold cursor-pointer"
                  >
                    {secondaryActionLabel}
                  </button>
                )}
                {activePosition.googleMapsURI && (
                  <a
                    href={activePosition.googleMapsURI}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-semibold text-[#A85832] underline ml-auto"
                  >
                    Open Maps
                  </a>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMapCanvas>

      {/* Quick Waypoint Rail */}
      {places.length > 0 && (
        <div className="absolute bottom-3 left-3 right-3 flex items-center gap-1.5 overflow-x-auto scrollbar-none pointer-events-auto">
          {places.slice(0, 10).map((pin) => {
            const selected = activePin?.id === pin.id;
            const resolved = Boolean(resolvedById[pin.id]);
            return (
              <button
                key={pin.id}
                type="button"
                onClick={() => setSelectedId(pin.id)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shadow-md transition-colors cursor-pointer flex items-center gap-1 ${
                  selected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest/95 text-primary hover:bg-surface-container'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    resolved ? 'bg-tertiary-fixed' : 'bg-outline-variant'
                  }`}
                />
                <span>{pin.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const SylhetGoogleMap: React.FC<SylhetGoogleMapProps> = ({
  places,
  heightClassName = 'h-[420px] lg:h-[480px]',
  ...rest
}) => {
  const envKey =
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
    import.meta.env.VITE_GOOGLEMAPS_API_KEY ||
    '';
  const [apiKey, setApiKey] = useState<string>(envKey);
  const [loadingKey, setLoadingKey] = useState<boolean>(!envKey);

  useEffect(() => {
    if (envKey) return;
    let active = true;
    fetchJsonWithRetry<{ apiKey?: string }>('/api/config/maps', undefined, {
      retries: 1,
      retryDelayMs: 1000,
    })
      .then((data) => {
        if (active && data.apiKey) {
          setApiKey(data.apiKey);
        }
      })
      .catch(() => {
        // Ignore config lookup failure
      })
      .finally(() => {
        if (active) setLoadingKey(false);
      });
    return () => {
      active = false;
    };
  }, [envKey]);

  return (
    <div className={`relative w-full ${heightClassName} rounded-xl overflow-hidden bg-surface-container`}>
      {loadingKey ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-secondary">
          <span className="material-symbols-outlined text-[28px] animate-spin">refresh</span>
          <span className="font-body-sm text-body-sm">Loading interactive Sylhet map...</span>
        </div>
      ) : !apiKey ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2 text-secondary">
          <span className="material-symbols-outlined text-[32px] text-primary">map</span>
          <p className="font-label-md text-label-md text-primary font-semibold">
            Google Maps API key pending runtime reload
          </p>
          <p className="font-body-sm text-body-sm max-w-md">
            Restart the workspace server if you just enabled Google Maps Platform so the live map
            credentials take effect.
          </p>
        </div>
      ) : (
        <APIProvider apiKey={apiKey} version="weekly">
          <SylhetMapInner places={places} heightClassName={heightClassName} {...rest} />
        </APIProvider>
      )}
    </div>
  );
};
