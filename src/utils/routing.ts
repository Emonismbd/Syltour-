import { DistrictSlug, PageRoute } from '../types/syltour';

export const ROUTE_TO_PATH: Record<PageRoute, string> = {
  home: '/',
  destinations: '/destinations',
  hotels: '/hotels',
  'tour-guides': '/tour-guides',
  'restaurants-and-food': '/restaurants-and-food',
  'tour-packages': '/tour-packages',
  'ai-trip-planner': '/ai-trip-planner',
  dashboard: '/dashboard',
  'auth-login': '/login',
  'auth-signup': '/signup',
  'auth-forgot': '/forgot-password',
  'auth-verify': '/verify-email',
};

const PATH_TO_ROUTE: Record<string, PageRoute> = Object.entries(ROUTE_TO_PATH).reduce(
  (acc, [route, path]) => {
    acc[path] = route as PageRoute;
    return acc;
  },
  {} as Record<string, PageRoute>
);

const VALID_DISTRICTS: DistrictSlug[] = [
  'all',
  'Sylhet',
  'Sunamganj',
  'Moulvibazar',
  'Habiganj',
];

export interface ParsedLocationState {
  page: PageRoute;
  district: DistrictSlug;
  search: string;
  dashboardTab?: string;
}

export function parseLocationState(): ParsedLocationState {
  if (typeof window === 'undefined') {
    return { page: 'home', district: 'all', search: '' };
  }

  let rawPath = window.location.pathname || '/';
  let searchString = window.location.search || '';

  // Also support hash-based links (e.g. #/destinations?district=Sylhet)
  if (window.location.hash.startsWith('#/')) {
    const hashBody = window.location.hash.slice(1);
    const [hashPath, hashQuery] = hashBody.split('?');
    rawPath = hashPath || '/';
    searchString = hashQuery ? `?${hashQuery}` : '';
  }

  const normalizedPath =
    rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;
  const page = PATH_TO_ROUTE[normalizedPath] ?? 'home';

  const params = new URLSearchParams(searchString);
  const districtParam = params.get('district') as DistrictSlug | null;
  const district: DistrictSlug =
    districtParam && VALID_DISTRICTS.includes(districtParam)
      ? districtParam
      : 'all';
  const search = params.get('q') ?? '';
  const dashboardTab = params.get('tab') ?? undefined;

  return {
    page,
    district,
    search,
    dashboardTab,
  };
}

export function buildRouteUrl(opts: {
  page: PageRoute;
  district?: DistrictSlug;
  search?: string;
  dashboardTab?: string;
}): string {
  const basePath = ROUTE_TO_PATH[opts.page] ?? '/';
  const params = new URLSearchParams();

  if (opts.page === 'destinations') {
    if (opts.district && opts.district !== 'all') {
      params.set('district', opts.district);
    }
    if (opts.search && opts.search.trim()) {
      params.set('q', opts.search.trim());
    }
  }

  if (opts.page === 'dashboard' && opts.dashboardTab) {
    params.set('tab', opts.dashboardTab);
  }

  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}
