import { api } from '@/src/services/api';
import type { Expense, ExpensePayload } from '@/src/types';

export interface ExpenseFilterParams {
  month?: string;
  building_id?: string;
}

export const expenseService = {
  async getExpenses(params?: ExpenseFilterParams): Promise<Expense[]> {
    return api.get<Expense[]>('/expenses', {
      month: params?.month || undefined,
      building_id: params?.building_id || undefined,
    });
  },

  async createExpense(payload: ExpensePayload): Promise<Expense> {
    return api.post<Expense>('/expenses', payload);
  },

  async updateExpense(id: number, payload: Partial<ExpensePayload>): Promise<Expense> {
    return api.put<Expense>(`/expenses/${id}`, payload);
  },

  async deleteExpense(id: number): Promise<void> {
    return api.delete<void>(`/expenses/${id}`);
  },
};
