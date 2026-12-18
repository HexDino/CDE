import { POSITION_ROLES } from './roles.ts';
import type { DemoUser } from './types.ts';

const SURNAMES = [
  'Nguyễn',
  'Trần',
  'Lê',
  'Phạm',
  'Hoàng',
  'Vũ',
  'Đặng',
  'Bùi',
  'Đỗ',
  'Ngô',
  'Dương',
  'Lý',
];

const GIVEN_NAMES = [
  'Minh Anh',
  'Quốc Bảo',
  'Thu Hà',
  'Đức Huy',
  'Ngọc Lan',
  'Văn Long',
  'Thanh Mai',
  'Hoàng Nam',
  'Bảo Ngọc',
  'Anh Phương',
  'Đình Quân',
  'Mỹ Tâm',
  'Hoài Thương',
  'Khánh Toàn',
  'Bích Trâm',
  'Tuấn Vũ',
];

const UNITS_BY_ROLE: Record<string, readonly [string, string, string]> = {
  TGD: ['Khối điều hành', 'Khối dự án', 'Khối sản xuất'],
  PTLT_QLCL: ['Phòng QLCL', 'Bộ phận KCS TCT', 'Văn thư lưu trữ'],
  QLHD: ['Phòng QLHĐ', 'Ban QLDA', 'Phòng KHĐT'],
  QLCL: ['Phòng QLCL&NCPT', 'Bộ phận KCS TCT', 'Ban QLCL'],
  GDDH: ['Ban điều hành DA', 'Khối dự án Cầu', 'Khối dự án Đường'],
  CN_DA: ['Tiểu ban dự án Cầu 01', 'Tiểu ban dự án Cầu 02', 'Tiểu ban dự án Cầu 03'],
  CNKS: ['Tổ khảo sát Cầu 01', 'Tổ khảo sát Cầu 02', 'Tổ khảo sát Cầu 03'],
  CNTK: ['Tổ thiết kế Cầu 01', 'Tổ thiết kế Cầu 02', 'Tổ thiết kế Cầu 03'],
  BIM_MGR: ['BIM Cầu 01', 'BIM Cầu 02', 'BIM Cầu 03'],
  LD_DVSX: ['Đơn vị sản xuất Cầu 01', 'Đơn vị sản xuất Cầu 02', 'Đơn vị sản xuất Cầu 03'],
  TP_DVSX: ['Phòng ĐVSX Cầu 01', 'Phòng ĐVSX Cầu 02', 'Phòng ĐVSX Cầu 03'],
  KCS_TT: ['KCS TT Cầu 01', 'KCS TT Cầu 02', 'KCS TT Cầu 03'],
  PTLT_DVSX: ['Văn thư Cầu 01', 'Văn thư Cầu 02', 'Văn thư Cầu 03'],
  CTTK: ['Bộ môn Cầu 01', 'Bộ môn Cầu 02', 'Bộ môn Cầu 03'],
  KS_TH: ['Tổ thiết kế 01', 'Tổ thiết kế 02', 'Tổ thiết kế 03'],
  BIM_MODELER: ['Nhóm BIM Cầu 01', 'Nhóm BIM Cầu 02', 'Nhóm BIM Cầu 03'],
  BIM_COORD: ['Điều phối BIM Cầu 01', 'Điều phối BIM Cầu 02', 'Điều phối BIM Cầu 03'],
  LD_TP: ['Nhà thầu khảo sát 01', 'Nhà thầu khảo sát 02', 'Nhà thầu khảo sát 03'],
  CNKS_TP: ['Gói khảo sát địa hình', 'Gói khảo sát địa chất', 'Gói khảo sát thủy văn'],
  KS_TH_TP: ['Đội khảo sát 01', 'Đội khảo sát 02', 'Đội khảo sát 03'],
  THAM_TRA: ['Tư vấn thẩm tra A', 'Tư vấn thẩm tra B', 'Tư vấn thẩm tra C'],
  THAM_DINH: ['Hội đồng thẩm định A', 'Hội đồng thẩm định B', 'Hội đồng thẩm định C'],
  CDE_ADMIN: ['CoreBIM', 'CoreBIM', 'CoreBIM'],
  SEC_OFFICER: ['Kiểm toán ATTT', 'Kiểm toán ATTT', 'Kiểm toán ATTT'],
};

function buildUsersForRole(roleCode: string, roleIndex: number): DemoUser[] {
  const units = UNITS_BY_ROLE[roleCode] ?? ['Đơn vị 01', 'Đơn vị 02', 'Đơn vị 03'];
  return [0, 1, 2].map((userIndex) => {
    const serial = roleIndex * 3 + userIndex;
    const surname = SURNAMES[(serial * 5) % SURNAMES.length];
    const given =
      GIVEN_NAMES[(serial * 7 + Math.floor(serial / SURNAMES.length) * 3) % GIVEN_NAMES.length];
    return {
      id: `${roleCode}-${String(userIndex + 1).padStart(2, '0')}`,
      roleCode,
      name: `${surname} ${given}`,
      unit: units[userIndex],
    };
  });
}

export const DEMO_USERS_BY_ROLE: Record<string, DemoUser[]> = Object.fromEntries(
  POSITION_ROLES.map((role, index) => [role.code, buildUsersForRole(role.code, index)]),
);

export const DEMO_USERS: DemoUser[] = POSITION_ROLES.flatMap((role) => DEMO_USERS_BY_ROLE[role.code]);

const DEMO_USER_BY_ID: Record<string, DemoUser> = Object.fromEntries(
  DEMO_USERS.map((user) => [user.id, user]),
);

export function demoUsersFor(roleCode: string): DemoUser[] {
  return DEMO_USERS_BY_ROLE[roleCode] ?? [];
}

export function findDemoUser(userId: string | null | undefined): DemoUser | undefined {
  return userId ? DEMO_USER_BY_ID[userId] : undefined;
}

export function defaultDemoUser(roleCode: string): DemoUser | undefined {
  return demoUsersFor(roleCode)[0];
}

function hashName(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function normalizeFullName(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

export function makeCustomUser(roleCode: string, fullName: string): DemoUser | null {
  const name = normalizeFullName(fullName);
  if (!name) return null;
  const units = UNITS_BY_ROLE[roleCode] ?? ['Đơn vị 01', 'Đơn vị 02', 'Đơn vị 03'];
  const seed = hashName(`${roleCode}|${name.toLocaleLowerCase('vi')}`);
  return {
    id: `${roleCode}-u-${seed.toString(36)}`,
    roleCode,
    name,
    unit: units[seed % units.length],
  };
}

/** Tên mẫu gợi ý trong popup dùng đúng hồ sơ demo (id/đơn vị); tên khác sinh hồ sơ riêng. */
export function userForRoleName(roleCode: string, fullName: string): DemoUser | null {
  const name = normalizeFullName(fullName);
  if (!name) return null;
  const demo = demoUsersFor(roleCode).find(
    (user) => user.name.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'),
  );
  return demo ?? makeCustomUser(roleCode, name);
}
