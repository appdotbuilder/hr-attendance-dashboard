import { db } from '../db';
import { departmentsTable, employeesTable } from '../db/schema';
import { type CreateDepartmentInput, type UpdateDepartmentInput, type Department, type GetDepartmentByIdInput, type DeleteDepartmentInput } from '../schema';
import { eq, count } from 'drizzle-orm';

// Get all departments handler
export const getDepartments = async (): Promise<Department[]> => {
  try {
    const results = await db.select()
      .from(departmentsTable)
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to fetch departments:', error);
    throw error;
  }
};

// Get department by ID handler
export const getDepartmentById = async (input: GetDepartmentByIdInput): Promise<Department | null> => {
  try {
    const results = await db.select()
      .from(departmentsTable)
      .where(eq(departmentsTable.id, input.id))
      .execute();

    return results.length > 0 ? results[0] : null;
  } catch (error) {
    console.error('Failed to fetch department by ID:', error);
    throw error;
  }
};

// Create new department handler
export const createDepartment = async (input: CreateDepartmentInput): Promise<Department> => {
  try {
    const results = await db.insert(departmentsTable)
      .values({
        name: input.name,
        description: input.description
      })
      .returning()
      .execute();

    return results[0];
  } catch (error) {
    console.error('Failed to create department:', error);
    throw error;
  }
};

// Update department handler
export const updateDepartment = async (input: UpdateDepartmentInput): Promise<Department> => {
  try {
    // First check if department exists
    const existingDepartment = await getDepartmentById({ id: input.id });
    if (!existingDepartment) {
      throw new Error(`Department with ID ${input.id} not found`);
    }

    // Build update object with only provided fields
    const updateData: Partial<{ name: string; description: string | null }> = {};
    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined) updateData.description = input.description;

    const results = await db.update(departmentsTable)
      .set(updateData)
      .where(eq(departmentsTable.id, input.id))
      .returning()
      .execute();

    return results[0];
  } catch (error) {
    console.error('Failed to update department:', error);
    throw error;
  }
};

// Delete department handler
export const deleteDepartment = async (input: DeleteDepartmentInput): Promise<{ success: boolean }> => {
  try {
    // First check if department exists
    const existingDepartment = await getDepartmentById({ id: input.id });
    if (!existingDepartment) {
      throw new Error(`Department with ID ${input.id} not found`);
    }

    // Check if there are any employees in this department
    const employeeCount = await db.select({ count: count() })
      .from(employeesTable)
      .where(eq(employeesTable.department_id, input.id))
      .execute();

    if (employeeCount[0].count > 0) {
      throw new Error(`Cannot delete department. It has ${employeeCount[0].count} employees assigned to it`);
    }

    // Delete the department
    await db.delete(departmentsTable)
      .where(eq(departmentsTable.id, input.id))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('Failed to delete department:', error);
    throw error;
  }
};