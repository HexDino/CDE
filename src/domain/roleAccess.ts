import type { RouteId } from '../app/router.ts';
import { POSITION_BY_CODE } from './roles.ts';
import { roleScopeLevel } from './roleScope.ts';

export const ACTIVE_ROLE_KEY = 'tedi_cde_role';
export const ROLE_CHANGE_EVENT = 'tedi:role-changed';

export function readStoredRoleCode(): string | null {
  try {
    const value = window.localStorage.getItem(ACTIVE_ROLE_KEY);
    return value && POSITION_BY_CODE[value] ? value : null;
  } catch {
    return null;
  }
}

export function storeRoleCode(code: string): void {
  try {
    window.localStorage.setItem(ACTIVE_ROLE_KEY, code);
  } catch {
    /* bộ nhớ cục bộ không khả dụng: chỉ nhớ trong phiên */
  }
  window.dispatchEvent(new Event(ROLE_CHANGE_EVENT));
}

export function subscribeRoleChange(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === ACTIVE_ROLE_KEY) listener();
  };
  window.addEventListener(ROLE_CHANGE_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(ROLE_CHANGE_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Quyền truy cập trang theo vai trò:
 * - Toàn TCT: Tổng quan Tổng công ty, Dự án, Tìm kiếm, Chất lượng mô hình, Định nghĩa chỉ số.
 * - Dự án: Dự án, Tìm kiếm, Chất lượng mô hình, Định nghĩa chỉ số.
 * - Còn lại: chỉ dashboard vai trò, Định nghĩa chỉ số; riêng KS_TH mở thêm Công việc của tôi.
 */
export function canAccessRoute(roleCode: string | null | undefined, routeId: RouteId): boolean {
  if (routeId === 'vi-tri' || routeId === 'dinh-nghia-chi-so') return true;
  const role = roleCode ? POSITION_BY_CODE[roleCode] : undefined;
  if (!role) return false;
  if (routeId === 'cong-viec-cua-toi') return role.code === 'KS_TH';
  const level = roleScopeLevel(role);
  if (level === 'toan-tct') return true;
  if (level === 'du-an') {
    return routeId === 'du-an' || routeId === 'tim-kiem' || routeId === 'chat-luong-mo-hinh';
  }
  return false;
}
