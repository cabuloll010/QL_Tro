import { createRequest, sql } from '../config/db.js';
import type { Role } from '../types/auth.js';

export type ExpenseCategory = 'MAINTENANCE' | 'ELECTRICITY' | 'WATER' | 'SALARY' | 'OTHER';

export interface ExpenseRecord {
  id: number;
  building_id: number;
  building_name: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: Date;
  description: string | null;
  created_by: number | null;
  created_by_name: string | null;
  created_at: Date;
}

export interface ExpenseFilters {
  month?: string;
  building_id?: number;
}

export interface ExpenseInput {
  building_id: number;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: Date;
  description: string | null;
  created_by: number;
}

export interface ExpenseOwnership {
  id: number;
  owner_id: number;
}

const expenseSelect = `
  SELECT e.id, e.building_id, b.name AS building_name, e.title, e.category, e.amount,
         e.expense_date, e.description, e.created_by, u.full_name AS created_by_name, e.created_at
  FROM dbo.Expenses e
  JOIN dbo.Buildings b ON b.id = e.building_id
  LEFT JOIN dbo.Users u ON u.id = e.created_by
`;

function monthRange(month: string): { start: Date; end: Date } {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  return {
    start: new Date(Date.UTC(year, monthNumber - 1, 1)),
    end: new Date(Date.UTC(year, monthNumber, 1)),
  };
}

export async function findExpensesForUser(
  userId: number,
  role: Role,
  filters: ExpenseFilters,
): Promise<ExpenseRecord[]> {
  const request = await createRequest();
  request.input('userId', sql.Int, userId);

  const conditions: string[] = [];
  if (role === 'LANDLORD') {
    conditions.push('b.owner_id = @userId');
  }
  if (filters.month !== undefined) {
    const range = monthRange(filters.month);
    request.input('startDate', sql.Date, range.start);
    request.input('endDate', sql.Date, range.end);
    conditions.push('e.expense_date >= @startDate AND e.expense_date < @endDate');
  }
  if (filters.building_id !== undefined) {
    request.input('buildingId', sql.Int, filters.building_id);
    conditions.push('e.building_id = @buildingId');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await request.query(
    `${expenseSelect} ${where} ORDER BY e.expense_date DESC, e.id DESC`,
  );
  return result.recordset;
}

export async function findExpenseById(id: number): Promise<ExpenseRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query(`${expenseSelect} WHERE e.id = @id`);
  return result.recordset[0] ?? null;
}

export async function findExpenseOwnership(id: number): Promise<ExpenseOwnership | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query(`
    SELECT e.id, b.owner_id
    FROM dbo.Expenses e
    JOIN dbo.Buildings b ON b.id = e.building_id
    WHERE e.id = @id
  `);
  return result.recordset[0] ?? null;
}

export async function createExpense(input: ExpenseInput): Promise<number> {
  const request = await createRequest();
  request.input('building_id', sql.Int, input.building_id);
  request.input('title', sql.NVarChar(200), input.title);
  request.input('category', sql.NVarChar(30), input.category);
  request.input('amount', sql.Decimal(12, 2), input.amount);
  request.input('expense_date', sql.Date, input.expense_date);
  request.input('description', sql.NVarChar(500), input.description);
  request.input('created_by', sql.Int, input.created_by);
  const result = await request.query(`
    INSERT INTO dbo.Expenses (building_id, title, category, amount, expense_date, description, created_by)
    OUTPUT INSERTED.id
    VALUES (@building_id, @title, @category, @amount, @expense_date, @description, @created_by)
  `);
  return result.recordset[0].id;
}

export async function updateExpense(id: number, input: ExpenseInput): Promise<ExpenseRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  request.input('building_id', sql.Int, input.building_id);
  request.input('title', sql.NVarChar(200), input.title);
  request.input('category', sql.NVarChar(30), input.category);
  request.input('amount', sql.Decimal(12, 2), input.amount);
  request.input('expense_date', sql.Date, input.expense_date);
  request.input('description', sql.NVarChar(500), input.description);
  await request.query(`
    UPDATE dbo.Expenses
    SET building_id = @building_id, title = @title, category = @category, amount = @amount,
        expense_date = @expense_date, description = @description
    WHERE id = @id
  `);
  const updated = await findExpenseById(id);
  return updated;
}

export async function deleteExpense(id: number): Promise<boolean> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query('DELETE FROM dbo.Expenses WHERE id = @id');
  return (result.rowsAffected[0] ?? 0) > 0;
}
