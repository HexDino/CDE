import { useSyncExternalStore } from 'react';
import { readStoredRoleCode, subscribeRoleChange } from '../domain/roleAccess';

export function useActiveRoleCode(): string | null {
  return useSyncExternalStore(subscribeRoleChange, readStoredRoleCode, readStoredRoleCode);
}
