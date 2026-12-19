import { api } from '@/src/services/api';
import { incidentService } from '@/src/services/incident.service';
import { invoiceService } from '@/src/services/invoice.service';
import { notificationService } from '@/src/services/notification.service';
import { roomService } from '@/src/services/room.service';
import { utilityService } from '@/src/services/utility.service';
import {
  ContractStatus,
  type Contract,
  type CreateContractPayload,
  type MyRoomOverview,
  type RenewContractPayload,
  type TenantSummary,
} from '@/src/types';

export interface ContractFilterParams {
  status?: ContractStatus | '';
  room_id?: number;
}

export const contractService = {
  async getContracts(params?: ContractFilterParams): Promise<Contract[]> {
    return api.get<Contract[]>('/contracts', {
      status: params?.status || undefined,
      room_id: params?.room_id,
    });
  },

  async getTenants(search?: string): Promise<TenantSummary[]> {
    return api.get<TenantSummary[]>('/tenants', {
      search: search?.trim() || undefined,
    });
  },

  async getMyRoomOverview(): Promise<MyRoomOverview> {
    const [contracts, rooms, invoices, utilities, incidents, notifications] = await Promise.all([
      contractService.getContracts(),
      roomService.getRooms(),
      invoiceService.getMyInvoices(),
      utilityService.getReadings(),
      incidentService.getIncidents(),
      notificationService.getNotifications(),
    ]);

    const contract =
      contracts.find(
        (item) => item.status === ContractStatus.ACTIVE || item.status === ContractStatus.EXPIRING
      ) ??
      contracts[0] ??
      null;
    const room = contract ? rooms.find((item) => item.id === contract.room_id) ?? null : null;
    const latestInvoice =
      (contract ? invoices.find((item) => item.contract_id === contract.id) : undefined) ??
      invoices[0] ??
      null;
    const latestUtility =
      (room ? utilities.find((item) => item.room_id === room.id) : undefined) ??
      utilities[0] ??
      null;

    return {
      contract,
      room,
      latest_invoice: latestInvoice,
      latest_utility: latestUtility,
      recent_incidents: incidents.slice(0, 5),
      recent_notifications: notifications.slice(0, 5),
    };
  },

  async createContract(payload: CreateContractPayload): Promise<Contract> {
    return api.post<Contract>('/contracts', payload);
  },

  async renewContract(id: number, payload: RenewContractPayload): Promise<Contract> {
    return api.patch<Contract>(`/contracts/${id}/renew`, payload);
  },

  async terminateContract(id: number): Promise<Contract> {
    return api.patch<Contract>(`/contracts/${id}/end`);
  },
};
