export type RouteId =
  | 'tong-cong-ty'
  | 'du-an'
  | 'cong-viec-cua-toi'
  | 'vi-tri'
  | 'tim-kiem'
  | 'chat-luong-mo-hinh'
  | 'dinh-nghia-chi-so';

export interface NavItem {
  id: RouteId;
  label: string;
  icon: 'dashboard' | 'folder' | 'tasks' | 'roles' | 'search' | 'quality' | 'book';
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'vi-tri', label: 'Chọn vai trò', icon: 'roles' },
  { id: 'tong-cong-ty', label: 'Tổng quan Tổng công ty', icon: 'dashboard' },
  { id: 'du-an', label: 'Dự án', icon: 'folder' },
  { id: 'cong-viec-cua-toi', label: 'Công việc của tôi', icon: 'tasks' },
  { id: 'tim-kiem', label: 'Tìm kiếm', icon: 'search' },
  { id: 'chat-luong-mo-hinh', label: 'Chất lượng mô hình', icon: 'quality' },
  { id: 'dinh-nghia-chi-so', label: 'Định nghĩa chỉ số', icon: 'book' },
];

const ROUTE_IDS: readonly string[] = NAV_ITEMS.map((n) => n.id);

export const DEFAULT_ROUTE: RouteId = 'vi-tri';

export interface ParsedHash {
  route: RouteId;
  params: Record<string, string>;
}

export function parseHash(hash: string): ParsedHash {
  const raw = (hash || '').replace(/^#/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = pathPart.replace(/^\/+/, '').replace(/\/+$/, '');
  const route = (ROUTE_IDS.includes(path) ? path : DEFAULT_ROUTE) as RouteId;
  const params: Record<string, string> = {};
  const search = new URLSearchParams(queryPart);
  search.forEach((value, key) => {
    if (value !== '') params[key] = value;
  });
  return { route, params };
}

export function buildHash(route: RouteId, params: Record<string, string | undefined> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, value);
  }
  const qs = search.toString();
  return `#/${route}${qs ? `?${qs}` : ''}`;
}

export function navHref(route: RouteId): string {
  return `#/${route}`;
}
