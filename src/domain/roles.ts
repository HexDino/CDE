import type { PositionGroupDef, PositionRole, RoleDashboardDef, RoleDashboardId } from './types.ts';

/* Danh mục 24 mã vị trí theo tài liệu mô tả hệ thống TEDI CDE v1.0.0.
   Đối chiếu bảng role dùng chung ERP–CDE (25 role): vai trò Chủ đầu tư (CHU_DAU_TU)
   là bên ngoài hệ thống nên không tính vào 24 vị trí công việc. */

export const POSITION_GROUPS: readonly PositionGroupDef[] = [
  {
    id: 'he-thong',
    label: 'Cấp hệ thống',
    shortLabel: 'Hệ thống',
    description: 'Gán theo chức vụ hoặc phòng ban',
  },
  {
    id: 'du-an',
    label: 'Cấp dự án',
    shortLabel: 'Dự án',
    description: 'Theo Danh sách tổng thể dự án (13–14 người chủ chốt)',
  },
  {
    id: 'don-vi',
    label: 'Cấp dự án hoặc đơn vị',
    shortLabel: 'Đơn vị',
    description: 'Theo trung tâm, phòng sản xuất hoặc Đầu tài liệu',
  },
  {
    id: 'chuong',
    label: 'Cấp Chương hoặc Mục con',
    shortLabel: 'Chương',
    description: 'ERP tự gán khi giao việc có cờ “Làm trên CDE”',
  },
  {
    id: 'ngoai',
    label: 'Ngoài ERP và quản trị',
    shortLabel: 'Ngoài ERP',
    description: 'Không gán từ ERP; quản lý trên CDE hoặc bên ngoài hệ thống',
  },
];

export const ROLE_DASHBOARDS: readonly RoleDashboardDef[] = [
  {
    id: 'dieu-hanh',
    label: 'Điều hành Tổng công ty',
    question: 'Dự án, trung tâm nào cần can thiệp?',
    content:
      'Bản đồ nhiệt dự án × 7 chỉ số, số dự án đỏ theo trung tâm, xu hướng 12 tuần của chỉ số đúng hạn và đạt lần đầu, top 10 hồ sơ trễ lâu nhất.',
    route: 'tong-cong-ty',
    routeLabel: 'Mở Tổng quan Tổng công ty',
  },
  {
    id: 'trung-tam',
    label: 'Trung tâm',
    question: 'Dự án nào của trung tâm đang tắc, tại cổng nào?',
    content:
      'Danh sách dự án với 7 chỉ số, hàng đợi duyệt của trung tâm và lý do trả lại phổ biến.',
    route: 'tong-cong-ty',
    routeLabel: 'Mở Tổng quan Tổng công ty',
  },
  {
    id: 'du-an',
    label: 'Dự án',
    question: 'Hồ sơ nào sắp hoặc quá hạn, ai đang giữ?',
    content:
      'S-curve giao nộp MIDP, hồ sơ theo cổng, việc quá hạn theo người giữ, trạng thái G1/G4/G5 và issue mở.',
    route: 'du-an',
    routeLabel: 'Mở dashboard dự án',
  },
  {
    id: 'chat-luong',
    label: 'Kiểm soát chất lượng',
    question: 'Chất lượng hồ sơ đến KCS có đang tốt lên?',
    content:
      'Hàng đợi KCS, tỷ lệ đạt lần đầu theo trung tâm và bộ môn, Pareto lý do trả lại, số vòng trình duyệt.',
    route: 'du-an',
    routeParams: { kpi: 'first_pass' },
    routeLabel: 'Mở chỉ số đạt lần đầu KCS',
  },
  {
    id: 'bim',
    label: 'Quản lý thông tin và BIM',
    question: 'Hồ sơ, mô hình nào không đạt chuẩn TEDI?',
    content:
      'Tuân thủ naming/metadata, lỗi QA/QC IFC theo bộ quy tắc, phủ mã TEDI-CS, issue/va chạm và phiên bản schema.',
    route: 'chat-luong-mo-hinh',
    routeLabel: 'Mở Chất lượng mô hình',
  },
  {
    id: 'bo-mon',
    label: 'Bộ môn',
    question: 'Bộ môn tôi còn gì chưa nộp, bị trả lại?',
    content: 'Hồ sơ bộ môn theo trạng thái; hồ sơ bị trả lại kèm góp ý.',
    route: 'du-an',
    routeLabel: 'Mở dashboard dự án',
  },
  {
    id: 'ca-nhan',
    label: 'Cá nhân',
    question: 'Hôm nay tôi phải xử lý gì?',
    content: 'Việc chờ xử lý, sắp hạn, quá hạn và bị trả lại của chính vị trí đó.',
    route: 'cong-viec-cua-toi',
    routeLabel: 'Mở Công việc của tôi',
  },
  {
    id: 'van-hanh',
    label: 'Vận hành hệ thống',
    question: 'Hệ thống có đạt SLA, an toàn không?',
    content: 'Nhóm chỉ số vận hành hệ thống và nhật ký đồng bộ ERP.',
  },
];

export const POSITION_ROLES: readonly PositionRole[] = [
  {
    code: 'TGD',
    name: 'Tổng Giám đốc',
    group: 'he-thong',
    scope: 'Toàn Tổng công ty',
    erpRef: 'P2 Lãnh đạo / R4 Tổng Giám đốc',
    mission: 'Nắm dự án và trung tâm nào cần can thiệp, xem chỉ số điều hành toàn Tổng công ty.',
    dashboards: ['dieu-hanh'],
    permissions: [
      'Xem toàn bộ chỉ số và mọi dự án, trung tâm',
      'Xem mọi bản ghi gốc trong phạm vi Tổng công ty',
      'Xuất báo cáo điều hành',
    ],
    scoping: 'org',
  },
  {
    code: 'PTLT_QLCL',
    name: 'Phụ trách lưu trữ QLCL',
    group: 'he-thong',
    scope: 'Toàn Tổng công ty',
    erpRef: 'P9 Văn thư / Lưu trữ cấp TCT',
    mission: 'Kiểm soát hồ sơ lưu trữ và chất lượng hồ sơ đến cổng KCS Tổng công ty.',
    dashboards: ['chat-luong', 'van-hanh'],
    permissions: [
      'Quản lý lưu trữ hồ sơ QLCL',
      'Xem hàng đợi KCS và lý do trả lại',
      'Theo dõi nhật ký đồng bộ, vận hành',
    ],
    scoping: 'quality',
    scopeCodes: ['QLCL'],
  },
  {
    code: 'QLHD',
    name: 'Quản lý hợp đồng',
    group: 'he-thong',
    scope: 'Theo hợp đồng được phân công',
    erpRef: 'P6 Phòng QLHĐ (KHĐT / QLKD) / R1, R2',
    mission: 'Theo dõi tiến độ giao nộp hồ sơ và các mốc hợp đồng của dự án.',
    dashboards: ['dieu-hanh', 'du-an'],
    permissions: [
      'Xem chỉ số tiến độ theo hợp đồng, dự án',
      'Xem bản ghi gốc phục vụ đối chiếu hợp đồng',
      'Xuất dữ liệu tổng hợp',
    ],
    scoping: 'org',
  },
  {
    code: 'QLCL',
    name: 'Quản lý chất lượng',
    group: 'he-thong',
    scope: 'Toàn Tổng công ty',
    erpRef: 'P7 Phòng QLCL&NCPT (KCS)',
    mission: 'Theo dõi chất lượng hồ sơ đến KCS, hàng đợi duyệt và lý do trả lại toàn TEDI.',
    dashboards: ['chat-luong', 'van-hanh'],
    permissions: [
      'Quản lý chất lượng toàn Tổng công ty',
      'Xem hàng đợi KCS, Pareto lý do trả lại, số vòng trình',
      'Chốt bộ mẫu và quy tắc kiểm tra',
    ],
    scoping: 'quality',
    scopeCodes: ['QLCL'],
  },
  {
    code: 'GDDH',
    name: 'Giám đốc điều hành dự án',
    group: 'du-an',
    scope: 'Dự án được phân công',
    erpRef: 'P2 Lãnh đạo / R3 Giám đốc điều hành dự án',
    mission: 'Điều hành các dự án được phân công, phát hiện điểm tắc theo chỉ số và cổng.',
    dashboards: ['dieu-hanh', 'du-an'],
    permissions: [
      'Xem toàn bộ chỉ số dự án được phân công',
      'Xem mọi bản ghi gốc của dự án',
      'Phê duyệt phát hành cấp dự án',
    ],
    scoping: 'org',
  },
  {
    code: 'CN_DA',
    name: 'Chủ nhiệm dự án',
    group: 'du-an',
    scope: 'Dự án phụ trách',
    erpRef: 'Chủ nhiệm dự án (NS-01)',
    mission: 'Nắm hồ sơ nào sắp hoặc quá hạn, ai đang giữ và mở khoá điểm tắc của dự án.',
    dashboards: ['du-an'],
    permissions: [
      'Quản lý dự án và Danh sách tổng thể',
      'Giao việc cấp Chương, Mục con',
      'Xem S-curve, hồ sơ theo cổng, issue mở',
    ],
    scoping: 'own',
    scopeCodes: ['CN_DA'],
    discipline: 'CAU',
  },
  {
    code: 'CNKS',
    name: 'Chủ nhiệm khảo sát',
    group: 'du-an',
    scope: 'Bộ môn khảo sát',
    erpRef: 'Chủ nhiệm khảo sát (PC-01, NS-01)',
    mission: 'Theo dõi hồ sơ bộ môn khảo sát còn chưa nộp hoặc bị trả lại.',
    dashboards: ['bo-mon', 'du-an'],
    permissions: [
      'Quản lý bộ môn khảo sát',
      'Xem hồ sơ bộ môn theo trạng thái',
      'Duyệt hoặc trả lại hồ sơ khảo sát',
    ],
    scoping: 'own',
    scopeCodes: ['CNKS'],
    discipline: 'CAU',
  },
  {
    code: 'CNTK',
    name: 'Chủ nhiệm thiết kế',
    group: 'du-an',
    scope: 'Bộ môn thiết kế',
    erpRef: 'Chủ nhiệm thiết kế (PC-01, NS-01)',
    mission: 'Theo dõi hồ sơ bộ môn thiết kế còn chưa nộp hoặc bị trả lại.',
    dashboards: ['bo-mon', 'du-an'],
    permissions: [
      'Quản lý bộ môn thiết kế',
      'Xem hồ sơ bộ môn theo trạng thái',
      'Duyệt hoặc trả lại hồ sơ thiết kế',
    ],
    scoping: 'own',
    scopeCodes: ['CNTK'],
    discipline: 'CAU',
  },
  {
    code: 'BIM_MGR',
    name: 'Quản lý BIM',
    group: 'du-an',
    scope: 'Dự án được phân công',
    erpRef: 'Quản lý thông tin BIM dự án (IM)',
    mission: 'Kiểm soát chất lượng mô hình, quy tắc IFC và mã TEDI-CS của dự án.',
    dashboards: ['bim'],
    permissions: [
      'Quản lý thông tin BIM dự án',
      'Xem chất lượng mô hình, rule TEDI-CS',
      'Cấu hình quy tắc kiểm tra mô hình',
    ],
    scoping: 'own',
    scopeCodes: ['BIM_MGR'],
    discipline: 'CAU',
  },
  {
    code: 'LD_DVSX',
    name: 'Lãnh đạo đơn vị sản xuất',
    group: 'don-vi',
    scope: 'Đơn vị sản xuất',
    erpRef: 'P3 Trưởng trung tâm (7 trung tâm sản xuất)',
    mission: 'Biết dự án nào của trung tâm đang tắc, tại cổng nào và ai đang giữ.',
    dashboards: ['trung-tam', 'du-an'],
    permissions: [
      'Điều hành đơn vị sản xuất',
      'Xem chỉ số dự án của trung tâm',
      'Xem hàng đợi duyệt của đơn vị',
    ],
    scoping: 'own',
    scopeCodes: ['LD_DVSX', 'LĐ TT'],
    discipline: 'CAU',
  },
  {
    code: 'TP_DVSX',
    name: 'Trưởng/phó phòng ĐVSX',
    group: 'don-vi',
    scope: 'Theo Đầu tài liệu',
    erpRef: 'P4 Trưởng phòng',
    mission: 'Theo dõi hồ sơ theo Đầu tài liệu và phân công nhân sự trong phòng.',
    dashboards: ['trung-tam', 'du-an'],
    permissions: [
      'Quản lý phòng sản xuất',
      'Theo dõi hồ sơ theo Đầu tài liệu',
      'Phân công nhân sự trong phòng',
    ],
    scoping: 'own',
    scopeCodes: ['TP_DVSX'],
    discipline: 'CAU',
  },
  {
    code: 'KCS_TT',
    name: 'Cán bộ KCS Trung tâm',
    group: 'don-vi',
    scope: 'Trung tâm được phân công',
    erpRef: 'KCS trong Danh sách tổng thể của Trung tâm (NS-01)',
    mission: 'Xử lý hàng đợi KCS trung tâm, duyệt hoặc trả lại hồ sơ kèm lý do.',
    dashboards: ['chat-luong'],
    permissions: [
      'Duyệt hoặc trả lại hồ sơ tại cổng KCS trung tâm',
      'Xem hàng đợi KCS trung tâm',
      'Xem lý do trả lại và số vòng trình',
    ],
    scoping: 'quality',
    scopeCodes: ['KCS_TT'],
  },
  {
    code: 'PTLT_DVSX',
    name: 'Phụ trách lưu trữ ĐVSX',
    group: 'don-vi',
    scope: 'Đơn vị sản xuất',
    erpRef: 'P9 Văn thư đơn vị / Thư ký lưu trữ',
    mission: 'Kiểm tra tên tệp, metadata khi nộp và quản lý lưu trữ của đơn vị.',
    dashboards: ['van-hanh'],
    permissions: [
      'Quản lý lưu trữ đơn vị',
      'Kiểm tra tên tệp, metadata khi nộp',
      'Theo dõi hồ sơ bị trả lại',
    ],
    scoping: 'own',
    scopeCodes: ['PTLT_DVSX'],
    discipline: 'CAU',
  },
  {
    code: 'CTTK',
    name: 'Chủ trì thiết kế bộ môn',
    group: 'chuong',
    scope: 'Chương hoặc Mục con phụ trách',
    erpRef: 'Chủ trì (PC-01, NS-01) / người chủ trì chính của Chương',
    mission: 'Chủ trì Chương thiết kế, giao việc và trình duyệt hồ sơ bộ môn.',
    dashboards: ['bo-mon'],
    permissions: [
      'Chủ trì thiết kế bộ môn',
      'Giao việc trong Chương',
      'Trình duyệt hồ sơ bộ môn',
    ],
    scoping: 'own',
    scopeCodes: ['CTTK'],
    discipline: 'CAU',
  },
  {
    code: 'KS_TH',
    name: 'Kỹ sư thực hiện',
    group: 'chuong',
    scope: 'Chương hoặc Mục con được giao',
    erpRef: 'P5 Nhân sự tham gia dự án / người phối hợp Chương',
    mission: 'Soạn thảo, nộp hồ sơ và xử lý việc được giao trong Chương, Mục con.',
    dashboards: ['ca-nhan'],
    permissions: [
      'Soạn thảo, nộp hồ sơ trong Chương, Mục con',
      'Nhận việc được giao',
      'Xử lý hồ sơ bị trả lại',
    ],
    scoping: 'own',
    scopeCodes: ['KS_TH'],
    discipline: 'CAU',
  },
  {
    code: 'BIM_MODELER',
    name: 'Kỹ sư dựng mô hình BIM',
    group: 'chuong',
    scope: 'Chương BIM được giao',
    erpRef: 'Nhân sự thực hiện Chương BIM',
    mission: 'Dựng mô hình BIM theo Chương và nộp mô hình IFC để kiểm tra quy tắc.',
    dashboards: ['bim', 'ca-nhan'],
    permissions: [
      'Dựng mô hình BIM theo Chương',
      'Nộp mô hình IFC để kiểm tra quy tắc',
      'Nhận việc được giao',
    ],
    scoping: 'own',
    scopeCodes: ['BIM_MODELER'],
    discipline: 'CAU',
  },
  {
    code: 'BIM_COORD',
    name: 'Điều phối viên BIM',
    group: 'chuong',
    scope: 'Bộ môn hoặc dự án được phân công',
    erpRef: 'Điều phối BIM bộ môn (chủ trì Chương BIM)',
    mission: 'Điều phối BIM, theo dõi issue/va chạm và gán người xử lý.',
    dashboards: ['bim', 'du-an'],
    permissions: [
      'Điều phối BIM bộ môn hoặc dự án',
      'Theo dõi issue, va chạm',
      'Gán người xử lý issue',
    ],
    scoping: 'own',
    scopeCodes: ['BIM_COORD'],
    discipline: 'CAU',
  },
  {
    code: 'LD_TP',
    name: 'Lãnh đạo thầu phụ khảo sát',
    group: 'ngoai',
    scope: 'Gói khảo sát được chỉ định',
    erpRef: 'Không dùng ERP; 01 tài khoản chung của thầu phụ',
    mission: 'Truy cập phần hồ sơ khảo sát được chỉ định bằng tài khoản thầu phụ.',
    dashboards: ['ca-nhan'],
    permissions: [
      'Truy cập bằng tài khoản chung của thầu phụ',
      'Xem và gửi hồ sơ được chỉ định',
      'Không xem dữ liệu ngoài phạm vi',
    ],
    scoping: 'own',
    scopeCodes: ['LD_TP'],
  },
  {
    code: 'CNKS_TP',
    name: 'Chủ nhiệm khảo sát thầu phụ',
    group: 'ngoai',
    scope: 'Gói khảo sát được chỉ định',
    erpRef: 'Không dùng ERP; 01 tài khoản chung của thầu phụ',
    mission: 'Thực hiện và nộp hồ sơ khảo sát trong phạm vi gói được chỉ định.',
    dashboards: ['ca-nhan'],
    permissions: [
      'Truy cập bằng tài khoản chung của thầu phụ',
      'Xem và gửi hồ sơ được chỉ định',
      'Không xem dữ liệu ngoài phạm vi',
    ],
    scoping: 'own',
    scopeCodes: ['CNKS_TP'],
  },
  {
    code: 'KS_TH_TP',
    name: 'Kỹ sư thực hiện thầu phụ',
    group: 'ngoai',
    scope: 'Gói khảo sát được chỉ định',
    erpRef: 'Không dùng ERP; 01 tài khoản chung của thầu phụ',
    mission: 'Xử lý công việc khảo sát được giao trong phạm vi gói chỉ định.',
    dashboards: ['ca-nhan'],
    permissions: [
      'Truy cập bằng tài khoản chung của thầu phụ',
      'Xem và gửi hồ sơ được chỉ định',
      'Không xem dữ liệu ngoài phạm vi',
    ],
    scoping: 'own',
    scopeCodes: ['KS_TH_TP'],
  },
  {
    code: 'THAM_TRA',
    name: 'Tư vấn thẩm tra',
    group: 'ngoai',
    scope: 'Hồ sơ trình thẩm tra',
    erpRef: 'Bên ngoài hệ thống; Chủ nhiệm dự án ghi nhận kết quả ở B7–B9',
    mission: 'Xem hồ sơ trình thẩm tra và ghi nhận kết quả thẩm tra.',
    dashboards: ['ca-nhan'],
    permissions: [
      'Xem hồ sơ phục vụ thẩm tra',
      'Tải hồ sơ được chỉ định',
      'Không chỉnh sửa hồ sơ gốc',
    ],
    scoping: 'own',
    scopeCodes: ['THAM_TRA'],
  },
  {
    code: 'THAM_DINH',
    name: 'Cơ quan thẩm định',
    group: 'ngoai',
    scope: 'Hồ sơ trình thẩm định',
    erpRef: 'Bên ngoài hệ thống; Chủ nhiệm dự án ghi nhận kết quả ở B7–B9',
    mission: 'Xem hồ sơ trình thẩm định và ghi nhận kết quả thẩm định.',
    dashboards: ['ca-nhan'],
    permissions: [
      'Xem hồ sơ phục vụ thẩm định',
      'Tải hồ sơ được chỉ định',
      'Không chỉnh sửa hồ sơ gốc',
    ],
    scoping: 'own',
    scopeCodes: ['THAM_DINH'],
  },
  {
    code: 'CDE_ADMIN',
    name: 'Quản trị CDE',
    group: 'ngoai',
    scope: 'Toàn hệ thống',
    erpRef: 'P1 Quản trị hệ thống (CoreBIM)',
    mission: 'Quản trị tài khoản, phân quyền, danh mục và cấu hình workflow trên CDE.',
    dashboards: ['van-hanh'],
    permissions: [
      'Quản trị hệ thống CDE',
      'Quản lý tài khoản, phân quyền',
      'Cấu hình workflow, danh mục dùng chung',
    ],
    scoping: 'org',
  },
  {
    code: 'SEC_OFFICER',
    name: 'An toàn thông tin',
    group: 'ngoai',
    scope: 'Toàn hệ thống',
    erpRef: 'P1 Quản trị hệ thống (CoreBIM) và kiểm toán an ninh',
    mission: 'Giám sát an toàn thông tin, rà soát phân quyền và nhật ký kiểm toán.',
    dashboards: ['van-hanh'],
    permissions: [
      'Giám sát an toàn thông tin',
      'Xem nhật ký kiểm toán',
      'Rà soát phân quyền và sự cố',
    ],
    scoping: 'org',
  },
];

export const POSITION_BY_CODE: Record<string, PositionRole> = POSITION_ROLES.reduce(
  (acc, role) => {
    acc[role.code] = role;
    return acc;
  },
  {} as Record<string, PositionRole>,
);

export const POSITION_GROUP_BY_ID: Record<string, PositionGroupDef> = POSITION_GROUPS.reduce(
  (acc, group) => {
    acc[group.id] = group;
    return acc;
  },
  {} as Record<string, PositionGroupDef>,
);

export const ROLE_DASHBOARD_BY_ID: Record<RoleDashboardId, RoleDashboardDef> = ROLE_DASHBOARDS.reduce(
  (acc, dashboard) => {
    acc[dashboard.id] = dashboard;
    return acc;
  },
  {} as Record<RoleDashboardId, RoleDashboardDef>,
);

const RAW_ROLE_LABELS: Record<string, string> = {
  ...Object.fromEntries(POSITION_ROLES.map((role) => [role.code, role.name])),
  'LĐ TT': 'Lãnh đạo trung tâm',
  CHU_DAU_TU: 'Chủ đầu tư',
};

export function positionName(code: string): string {
  return RAW_ROLE_LABELS[code] ?? code;
}

export function positionLabel(code: string): string {
  const name = RAW_ROLE_LABELS[code];
  return name ? `${code} · ${name}` : code;
}

export type RoleBlockId =
  | 'scoped'
  | 'kpis'
  | 'attention'
  | 'scurve'
  | 'gates'
  | 'returns'
  | 'exec'
  | 'trend'
  | 'queue'
  | 'matrix'
  | 'quality'
  | 'rules'
  | 'issues'
  | 'records'
  | 'permissions'
  | 'links';

/* Mỗi vị trí có một bố cục khối riêng: thứ tự và tập khối khác nhau để nhìn là thấy
   vai trò đó quan tâm chỉ số gì trước. 24 mảng dưới đây là 24 bố cục khác nhau. */
export const ROLE_LAYOUTS: Record<string, readonly RoleBlockId[]> = {
  TGD: ['exec', 'trend', 'matrix', 'queue', 'scoped'],
  PTLT_QLCL: ['quality', 'returns', 'scoped', 'gates', 'links'],
  QLHD: ['kpis', 'scurve', 'queue', 'records', 'links'],
  QLCL: ['returns', 'quality', 'trend', 'scoped', 'gates', 'rules'],
  GDDH: ['scoped', 'exec', 'queue', 'trend', 'attention'],
  CN_DA: ['kpis', 'trend', 'attention', 'scurve', 'scoped', 'gates'],
  CNKS: ['scoped', 'returns', 'kpis', 'permissions', 'links'],
  CNTK: ['attention', 'kpis', 'returns', 'scurve', 'links'],
  BIM_MGR: ['quality', 'rules', 'trend', 'issues', 'links', 'scoped'],
  LD_DVSX: ['queue', 'returns', 'trend', 'scoped', 'records', 'permissions'],
  TP_DVSX: ['scoped', 'queue', 'records', 'gates', 'returns'],
  KCS_TT: ['gates', 'trend', 'scoped', 'returns', 'issues', 'quality'],
  PTLT_DVSX: ['records', 'quality', 'scoped', 'returns', 'permissions'],
  CTTK: ['scoped', 'kpis', 'gates', 'returns', 'permissions'],
  KS_TH: ['scoped', 'records', 'attention', 'returns', 'permissions'],
  BIM_MODELER: ['issues', 'quality', 'rules', 'scoped', 'links'],
  BIM_COORD: ['issues', 'rules', 'scoped', 'quality', 'queue'],
  LD_TP: ['permissions', 'scoped', 'links'],
  CNKS_TP: ['scoped', 'permissions', 'links'],
  KS_TH_TP: ['permissions', 'records', 'scoped', 'links'],
  THAM_TRA: ['records', 'scoped', 'permissions', 'returns'],
  THAM_DINH: ['permissions', 'records', 'returns', 'scoped'],
  CDE_ADMIN: ['queue', 'quality', 'trend', 'scoped', 'links'],
  SEC_OFFICER: ['permissions', 'issues', 'scoped', 'queue', 'links'],
};

export function roleLayout(code: string): readonly RoleBlockId[] {
  return ROLE_LAYOUTS[code] ?? ['scoped', 'permissions', 'links'];
}
