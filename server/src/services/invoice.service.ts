import { runInTransaction } from '../config/db.js';
import { findBuildingById } from '../repositories/building.repository.js';
import {
  createInvoice,
  findBillableContracts,
  findExistingInvoiceContractIds,
  findInvoiceById,
  findInvoicesForUser,
  type InvoiceFilters,
  type InvoiceRecord,
} from '../repositories/invoice.repository.js';
import {
  findServicesForBilling,
  type ServiceForBilling,
} from '../repositories/service.repository.js';
import { findUtilityByRoomAndMonth } from '../repositories/utility.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';
import { dueDateForBillingMonth } from '../utils/validation.js';

export interface GenerateInvoicesInput {
  billing_month: string;
  building_id?: number;
}

export interface GenerateInvoicesResult {
  billing_month: string;
  created_count: number;
  skipped_count: number;
  invoices: InvoiceRecord[];
}

interface BuildingCharges {
  electricRate: number;
  waterRate: number;
  serviceFee: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function classifyServices(services: ServiceForBilling[]): BuildingCharges {
  let electricRate = 0;
  let waterRate = 0;
  let serviceFee = 0;
  let electricFound = false;
  let waterFound = false;

  for (const service of services) {
    const name = service.name.toLowerCase();
    const unit = service.unit.trim().toLowerCase();
    const unitIsMonthly = /tháng|thang|month/.test(unit);
    const isElectric =
      unit.includes('kwh') || (!unitIsMonthly && /điện|dien|electric/.test(name));
    const isWater =
      /^(m3|m³|khối|khoi)$/.test(unit) || (!unitIsMonthly && /nước|nuoc|water/.test(name));

    if (isElectric) {
      if (!electricFound) {
        electricRate = Number(service.unit_price);
        electricFound = true;
      }
      continue;
    }
    if (isWater) {
      if (!waterFound) {
        waterRate = Number(service.unit_price);
        waterFound = true;
      }
      continue;
    }
    if (service.is_mandatory) {
      serviceFee += Number(service.unit_price);
    }
  }

  return {
    electricRate,
    waterRate,
    serviceFee: roundMoney(serviceFee),
  };
}

export async function listInvoices(user: AuthUser, filters: InvoiceFilters): Promise<InvoiceRecord[]> {
  return findInvoicesForUser(user.id, user.role, filters);
}

export async function generateInvoices(
  user: AuthUser,
  input: GenerateInvoicesInput,
): Promise<GenerateInvoicesResult> {
  if (input.building_id !== undefined) {
    const building = await findBuildingById(input.building_id);
    if (!building) {
      throw new HttpError(404, 'Building not found');
    }
    assertCanAccessOwner(user, building.owner_id);
  }

  const scope = {
    buildingId: input.building_id,
    ownerId: user.role === 'LANDLORD' ? user.id : undefined,
  };

  return runInTransaction(async (transaction) => {
    const contracts = await findBillableContracts(scope, transaction);
    const existingContractIds = await findExistingInvoiceContractIds(input.billing_month, transaction);
    const chargesByBuilding = new Map<number, BuildingCharges>();
    const invoices: InvoiceRecord[] = [];
    let skippedCount = 0;
    const dueDate = dueDateForBillingMonth(input.billing_month);

    for (const contract of contracts) {
      if (existingContractIds.has(contract.contract_id)) {
        skippedCount += 1;
        continue;
      }

      let charges = chargesByBuilding.get(contract.building_id);
      if (!charges) {
        const services = await findServicesForBilling(contract.building_id, transaction);
        charges = classifyServices(services);
        chargesByBuilding.set(contract.building_id, charges);
      }

      const reading = await findUtilityByRoomAndMonth(
        contract.room_id,
        input.billing_month,
        transaction,
      );
      const electricConsumption = reading
        ? Math.max(Number(reading.electric_consumption), 0)
        : 0;
      const waterConsumption = reading ? Math.max(Number(reading.water_consumption), 0) : 0;

      const roomFee = roundMoney(Number(contract.monthly_rent));
      const electricFee = roundMoney(electricConsumption * charges.electricRate);
      const waterFee = roundMoney(waterConsumption * charges.waterRate);
      const serviceFee = roundMoney(charges.serviceFee);
      const totalAmount = roundMoney(roomFee + electricFee + waterFee + serviceFee);

      const invoiceId = await createInvoice(
        {
          contract_id: contract.contract_id,
          billing_month: input.billing_month,
          room_fee: roomFee,
          electric_fee: electricFee,
          water_fee: waterFee,
          service_fee: serviceFee,
          total_amount: totalAmount,
          due_date: dueDate,
        },
        transaction,
      );
      const invoice = await findInvoiceById(invoiceId, transaction);
      if (invoice) {
        invoices.push(invoice);
      }
    }

    return {
      billing_month: input.billing_month,
      created_count: invoices.length,
      skipped_count: skippedCount,
      invoices,
    };
  });
}
