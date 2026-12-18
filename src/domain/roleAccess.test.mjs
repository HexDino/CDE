import test from 'node:test';
import assert from 'node:assert/strict';
import { NAV_ITEMS } from '../app/router.ts';
import { canAccessRoute } from './roleAccess.ts';
import { POSITION_ROLES } from './roles.ts';
import { roleScopeLevel } from './roleScope.ts';

const allowedRoutes = (roleCode) =>
  NAV_ITEMS.filter((item) => canAccessRoute(roleCode, item.id)).map((item) => item.id);

test('sidebar routes are restricted by role and visibility level', () => {
  assert.deepEqual(allowedRoutes('TGD'), [
    'vi-tri',
    'tong-cong-ty',
    'du-an',
    'tim-kiem',
    'chat-luong-mo-hinh',
    'dinh-nghia-chi-so',
  ]);
  assert.deepEqual(allowedRoutes('GDDH'), [
    'vi-tri',
    'du-an',
    'tim-kiem',
    'chat-luong-mo-hinh',
    'dinh-nghia-chi-so',
  ]);
  assert.deepEqual(allowedRoutes('KS_TH'), ['vi-tri', 'cong-viec-cua-toi', 'dinh-nghia-chi-so']);
  assert.deepEqual(allowedRoutes('CNTK'), ['vi-tri', 'dinh-nghia-chi-so']);
  assert.deepEqual(allowedRoutes('LD_TP'), ['vi-tri', 'dinh-nghia-chi-so']);
  assert.deepEqual(allowedRoutes(null), ['vi-tri', 'dinh-nghia-chi-so']);

  for (const role of POSITION_ROLES) {
    const routes = allowedRoutes(role.code);
    assert.ok(routes.includes('vi-tri'), `${role.code} thiếu trang chọn vai trò`);
    assert.ok(routes.includes('dinh-nghia-chi-so'), `${role.code} thiếu định nghĩa chỉ số`);
    assert.equal(
      canAccessRoute(role.code, 'tong-cong-ty'),
      roleScopeLevel(role) === 'toan-tct',
      `${role.code} sai quyền Tổng quan Tổng công ty`,
    );
    if (!['toan-tct', 'du-an'].includes(roleScopeLevel(role))) {
      assert.equal(canAccessRoute(role.code, 'du-an'), false, `${role.code} không được mở Dự án`);
      assert.equal(canAccessRoute(role.code, 'tim-kiem'), false, `${role.code} không được mở Tìm kiếm`);
      assert.equal(
        canAccessRoute(role.code, 'chat-luong-mo-hinh'),
        false,
        `${role.code} không được mở Chất lượng mô hình`,
      );
    }
    assert.equal(
      canAccessRoute(role.code, 'cong-viec-cua-toi'),
      role.code === 'KS_TH',
      `${role.code} sai quyền Công việc của tôi`,
    );
  }
});
