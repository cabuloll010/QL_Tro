import { findTenants, type TenantSummaryRecord } from '../repositories/user.repository.js';

export async function listTenants(search?: string): Promise<TenantSummaryRecord[]> {
  return findTenants(search);
}
