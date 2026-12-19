import { api } from '@/src/services/api';
import type {
  Contract,
  ContractStatus,
  CreateContractPayload,
  MyRoomOverview,
  RenewContractPayload,
  TenantSummary,
  TerminateContractPayload,
} from '@/src/types';

export interface ContractFilterParams {
  status?: ContractStatus | '';
  building_id?: string;
  search?: string;
}

export const contractService = {
  async getContracts(params?: ContractFilterParams): Promise<Contract[]> {
    return api.get<Contract[]>('/contracts', {
      status: params?.status || undefined,
      building_id: params?.building_id,
      search: params?.search?.trim() || undefined,
    });
  },

  async getTenants(search?: string): Promise<TenantSummary[]> {
    return api.get<TenantSummary[]>('/tenants', {
      search: search?.trim() || undefined,
    });
  },

  async getMyRoomOverview(): Promise<MyRoomOverview> {
    return api.get<MyRoomOverview>('/contracts/my');
  },

  async createContract(payload: CreateContractPayload): Promise<Contract> {
    return api.post<Contract>('/contracts', payload);
  },

  async renewContract(id: string, payload: RenewContractPayload): Promise<Contract> {
    return api.post<Contract>(`/contracts/${id}/renew`, payload);
  },

  async terminateContract(id: string, payload: TerminateContractPayload): Promise<Contract> {
    return api.post<Contract>(`/contracts/${id}/terminate`, payload);
  },
};
