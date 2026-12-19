/**
 * 後台權限六組的讀寫（supabase/migrations/admin_roles_2026_12.sql）。
 * 真正的防線在資料庫：誰能設、不能改自己、每次更改留紀錄，都由那支 SQL 的函式把關。
 */
import { supabase, mapLampRow, mapBlessingReg, mapFahuiRow, mapDonationRow } from './supabase';
import { AdminRole, BlessingStatus } from '../types';

export interface RoleLog { id: number; at: string; changed_by: string | null; target: string; old_role: AdminRole | null; new_role: AdminRole | null }
export interface AdminRoles { me: string; people: { user_id: string; role: AdminRole }[]; log: RoleLog[] }

/** SQL 還沒跑：函式不存在 */
const hint = (e: { code?: string; message?: string }): Error =>
  new Error(e.code === 'PGRST202' ? '資料庫還沒更新，請先到 Supabase 的 SQL Editor 執行 admin_roles_2026_12.sql。' : e.message || '連不上資料庫');

export const listAdminRoles = async (): Promise<AdminRoles> => {
  const { data, error } = await supabase.rpc('list_admin_roles');
  if (error) throw hint(error);
  return data as AdminRoles;
};

/** role 為 null＝移出後台 */
export const setAdminRole = async (userId: string, role: AdminRole | null): Promise<void> => {
  const { error } = await supabase.rpc('set_admin_role', { p_user: userId, p_role: role });
  if (error) throw hint(error);
};

/** 會計組看的收入：沒有電話、地址（phone 是流水號，只用來認出同一次送出的親友）。形狀跟一般讀法一樣，照樣進 buildIncomeRows() */
export const getAccountingIncome = async () => {
  const { data, error } = await supabase.rpc('accounting_income');
  if (error) throw hint(error);
  const d = data as { lamps: any[]; blessings: any[]; donations: any[] };
  return {
    lamps: d.lamps.map(mapLampRow),
    donations: d.donations.map(mapDonationRow),
    blessings: d.blessings.filter(r => r.entries == null).map(mapBlessingReg),
    // 法會的狀態換算同 services/supabase.ts 的 fahuiRows()
    fahui: d.blessings.filter(r => r.entries != null)
      .map(r => mapFahuiRow({ ...r, status: r.status === BlessingStatus.CONFIRMED ? 'paid' : 'pending' })),
  };
};
