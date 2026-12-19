import { findBuildingById } from '../repositories/building.repository.js';
import {
  createExpense,
  deleteExpense,
  findExpenseById,
  findExpenseOwnership,
  findExpensesForUser,
  updateExpense,
  type ExpenseCategory,
  type ExpenseFilters,
  type ExpenseRecord,
} from '../repositories/expense.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';

export interface ExpenseCreateInput {
  building_id: number;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: Date;
  description?: string | null;
}

export interface ExpenseUpdateInput {
  building_id?: number;
  title?: string;
  category?: ExpenseCategory;
  amount?: number;
  expense_date?: Date;
  description?: string | null;
}

async function assertBuildingAccessible(user: AuthUser, buildingId: number): Promise<void> {
  const building = await findBuildingById(buildingId);
  if (!building) {
    throw new HttpError(404, 'Building not found');
  }
  assertCanAccessOwner(user, building.owner_id);
}

export async function listExpenses(user: AuthUser, filters: ExpenseFilters): Promise<ExpenseRecord[]> {
  return findExpensesForUser(user.id, user.role, filters);
}

export async function createExpenseForUser(
  user: AuthUser,
  input: ExpenseCreateInput,
): Promise<ExpenseRecord> {
  await assertBuildingAccessible(user, input.building_id);
  const id = await createExpense({
    building_id: input.building_id,
    title: input.title,
    category: input.category,
    amount: input.amount,
    expense_date: input.expense_date,
    description: input.description ?? null,
    created_by: user.id,
  });
  const created = await findExpenseById(id);
  if (!created) {
    throw new Error('Created expense could not be loaded');
  }
  return created;
}

export async function updateExpenseForUser(
  user: AuthUser,
  id: number,
  input: ExpenseUpdateInput,
): Promise<ExpenseRecord> {
  const ownership = await findExpenseOwnership(id);
  if (!ownership) {
    throw new HttpError(404, 'Expense not found');
  }
  assertCanAccessOwner(user, ownership.owner_id);

  const existing = await findExpenseById(id);
  if (!existing) {
    throw new HttpError(404, 'Expense not found');
  }

  const targetBuildingId = input.building_id ?? existing.building_id;
  if (targetBuildingId !== existing.building_id) {
    await assertBuildingAccessible(user, targetBuildingId);
  }

  const updated = await updateExpense(id, {
    building_id: targetBuildingId,
    title: input.title ?? existing.title,
    category: input.category ?? existing.category,
    amount: input.amount ?? Number(existing.amount),
    expense_date: input.expense_date ?? existing.expense_date,
    description: input.description !== undefined ? input.description : existing.description,
    created_by: existing.created_by ?? user.id,
  });
  if (!updated) {
    throw new HttpError(404, 'Expense not found');
  }
  return updated;
}

export async function deleteExpenseForUser(user: AuthUser, id: number): Promise<void> {
  const ownership = await findExpenseOwnership(id);
  if (!ownership) {
    throw new HttpError(404, 'Expense not found');
  }
  assertCanAccessOwner(user, ownership.owner_id);
  const deleted = await deleteExpense(id);
  if (!deleted) {
    throw new HttpError(404, 'Expense not found');
  }
}
