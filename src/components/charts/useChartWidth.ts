import { useCallback, useRef, useSyncExternalStore } from 'react';

/*
 * Đo chiều rộng thật của khung biểu đồ để viewBox luôn trùng kích thước CSS:
 * chữ trục, điểm dữ liệu và nét vẽ không bị thu nhỏ khi màn hình hẹp.
 */
export function useChartWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const subscribe = useCallback((onStoreChange: () => void) => {
    const element = ref.current;
    if (!element) return () => {};
    const observer = new ResizeObserver(onStoreChange);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const getSnapshot = useCallback(() => {
    const measured = ref.current?.clientWidth ?? 0;
    return measured > 0 ? Math.round(measured) : fallback;
  }, [fallback]);
  const width = useSyncExternalStore(subscribe, getSnapshot, () => fallback);
  return [ref, width] as const;
}
