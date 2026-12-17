import type { KpiRepository } from '../domain/types.ts';
import { mockKpiRepository } from './mock/mockRepository.ts';

/**
 * Điểm chọn nguồn dữ liệu duy nhất cho ứng dụng.
 * Khi nối backend thật: thay dòng dưới bằng
 *   export const kpiRepository: KpiRepository = new HttpKpiRepository(import.meta.env.VITE_API_BASE ?? '');
 */
export const kpiRepository: KpiRepository = mockKpiRepository;
