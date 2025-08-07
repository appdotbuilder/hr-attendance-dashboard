import { db } from '../db';
import { salariesTable, employeesTable } from '../db/schema';
import { type CreateSalaryInput, type UpdateSalaryInput, type Salary, type GetEmployeeByIdInput } from '../schema';
import { eq, and, desc } from 'drizzle-orm';

// Get salary history for an employee handler
export const getEmployeeSalaries = async (input: GetEmployeeByIdInput): Promise<Salary[]> => {
  try {
    const results = await db.select()
      .from(salariesTable)
      .where(eq(salariesTable.employee_id, input.id))
      .orderBy(desc(salariesTable.effective_date))
      .execute();

    return results.map(salary => ({
      ...salary,
      base_salary: parseFloat(salary.base_salary), // Convert numeric to number
      effective_date: new Date(salary.effective_date) // Convert string to Date
    }));
  } catch (error) {
    console.error('Failed to fetch employee salaries:', error);
    throw error;
  }
};

// Get current salary for an employee handler
export const getCurrentEmployeeSalary = async (input: GetEmployeeByIdInput): Promise<Salary | null> => {
  try {
    const results = await db.select()
      .from(salariesTable)
      .where(
        and(
          eq(salariesTable.employee_id, input.id),
          eq(salariesTable.is_current, true)
        )
      )
      .limit(1)
      .execute();

    if (results.length === 0) {
      return null;
    }

    const salary = results[0];
    return {
      ...salary,
      base_salary: parseFloat(salary.base_salary), // Convert numeric to number
      effective_date: new Date(salary.effective_date) // Convert string to Date
    };
  } catch (error) {
    console.error('Failed to fetch current employee salary:', error);
    throw error;
  }
};

// Create new salary record handler
export const createSalary = async (input: CreateSalaryInput): Promise<Salary> => {
  try {
    // First, verify the employee exists
    const employeeExists = await db.select()
      .from(employeesTable)
      .where(eq(employeesTable.id, input.employee_id))
      .limit(1)
      .execute();

    if (employeeExists.length === 0) {
      throw new Error('Employee not found');
    }

    // Set all previous salaries for this employee to not current
    await db.update(salariesTable)
      .set({ is_current: false })
      .where(eq(salariesTable.employee_id, input.employee_id))
      .execute();

    // Create the new salary record
    const result = await db.insert(salariesTable)
      .values({
        employee_id: input.employee_id,
        base_salary: input.base_salary.toString(), // Convert number to string for numeric column
        effective_date: input.effective_date.toISOString().split('T')[0], // Convert Date to YYYY-MM-DD string
        is_current: true
      })
      .returning()
      .execute();

    const salary = result[0];
    return {
      ...salary,
      base_salary: parseFloat(salary.base_salary), // Convert string back to number
      effective_date: new Date(salary.effective_date) // Convert string to Date
    };
  } catch (error) {
    console.error('Failed to create salary record:', error);
    throw error;
  }
};

// Update salary record handler
export const updateSalary = async (input: UpdateSalaryInput): Promise<Salary> => {
  try {
    // Verify the salary record exists
    const existingSalary = await db.select()
      .from(salariesTable)
      .where(eq(salariesTable.id, input.id))
      .limit(1)
      .execute();

    if (existingSalary.length === 0) {
      throw new Error('Salary record not found');
    }

    // Build update values object only with provided fields
    const updateValues: any = {};
    
    if (input.base_salary !== undefined) {
      updateValues.base_salary = input.base_salary.toString(); // Convert number to string for numeric column
    }
    
    if (input.effective_date !== undefined) {
      updateValues.effective_date = input.effective_date.toISOString().split('T')[0]; // Convert Date to YYYY-MM-DD string
    }

    // Update the salary record
    const result = await db.update(salariesTable)
      .set(updateValues)
      .where(eq(salariesTable.id, input.id))
      .returning()
      .execute();

    const salary = result[0];
    return {
      ...salary,
      base_salary: parseFloat(salary.base_salary), // Convert string back to number
      effective_date: new Date(salary.effective_date) // Convert string to Date
    };
  } catch (error) {
    console.error('Failed to update salary record:', error);
    throw error;
  }
};

// Get all employees with their current salaries (Admin only)
export const getAllEmployeeSalaries = async (): Promise<Array<{employee: any, salary: Salary | null}>> => {
  try {
    // Get all active employees
    const employees = await db.select()
      .from(employeesTable)
      .where(eq(employeesTable.is_active, true))
      .execute();

    // For each employee, get their current salary
    const employeesSalaries = await Promise.all(
      employees.map(async (employee) => {
        const currentSalary = await getCurrentEmployeeSalary({ id: employee.id });
        return {
          employee,
          salary: currentSalary
        };
      })
    );

    return employeesSalaries;
  } catch (error) {
    console.error('Failed to fetch all employee salaries:', error);
    throw error;
  }
};