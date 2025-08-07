import { db } from '../db';
import { employeesTable, departmentsTable, usersTable } from '../db/schema';
import { type CreateEmployeeInput, type UpdateEmployeeInput, type Employee, type GetEmployeeByIdInput, type DeleteEmployeeInput } from '../schema';
import { eq, and } from 'drizzle-orm';

// Get all employees handler
export const getEmployees = async (): Promise<Employee[]> => {
  try {
    const results = await db.select()
      .from(employeesTable)
      .execute();

    // Convert date strings to Date objects
    return results.map(employee => ({
      ...employee,
      hire_date: new Date(employee.hire_date)
    }));
  } catch (error) {
    console.error('Failed to fetch employees:', error);
    throw error;
  }
};

// Get employee by ID handler
export const getEmployeeById = async (input: GetEmployeeByIdInput): Promise<Employee | null> => {
  try {
    const results = await db.select()
      .from(employeesTable)
      .where(eq(employeesTable.id, input.id))
      .execute();

    if (!results[0]) return null;

    // Convert date string to Date object
    return {
      ...results[0],
      hire_date: new Date(results[0].hire_date)
    };
  } catch (error) {
    console.error('Failed to fetch employee by ID:', error);
    throw error;
  }
};

// Get employee by user ID (for employee self-service)
export const getEmployeeByUserId = async (userId: number): Promise<Employee | null> => {
  try {
    const results = await db.select({
      id: employeesTable.id,
      employee_id: employeesTable.employee_id,
      first_name: employeesTable.first_name,
      last_name: employeesTable.last_name,
      email: employeesTable.email,
      phone: employeesTable.phone,
      address: employeesTable.address,
      department_id: employeesTable.department_id,
      role: employeesTable.role,
      hire_date: employeesTable.hire_date,
      is_active: employeesTable.is_active,
      created_at: employeesTable.created_at,
      updated_at: employeesTable.updated_at
    })
      .from(employeesTable)
      .innerJoin(usersTable, eq(employeesTable.id, usersTable.employee_id))
      .where(eq(usersTable.id, userId))
      .execute();

    if (!results[0]) return null;

    // Convert date string to Date object
    return {
      ...results[0],
      hire_date: new Date(results[0].hire_date)
    };
  } catch (error) {
    console.error('Failed to fetch employee by user ID:', error);
    throw error;
  }
};

// Create new employee handler
export const createEmployee = async (input: CreateEmployeeInput): Promise<Employee> => {
  try {
    // First verify that the department exists
    const department = await db.select()
      .from(departmentsTable)
      .where(eq(departmentsTable.id, input.department_id))
      .execute();

    if (department.length === 0) {
      throw new Error(`Department with ID ${input.department_id} does not exist`);
    }

    // Insert the employee record
    const result = await db.insert(employeesTable)
      .values({
        employee_id: input.employee_id,
        first_name: input.first_name,
        last_name: input.last_name,
        email: input.email,
        phone: input.phone,
        address: input.address,
        department_id: input.department_id,
        role: input.role,
        hire_date: input.hire_date.toISOString().split('T')[0] // Convert Date to string
      })
      .returning()
      .execute();

    // Convert date string back to Date object
    return {
      ...result[0],
      hire_date: new Date(result[0].hire_date)
    };
  } catch (error) {
    console.error('Employee creation failed:', error);
    throw error;
  }
};

// Update employee handler
export const updateEmployee = async (input: UpdateEmployeeInput): Promise<Employee> => {
  try {
    // First verify that the employee exists
    const existingEmployee = await db.select()
      .from(employeesTable)
      .where(eq(employeesTable.id, input.id))
      .execute();

    if (existingEmployee.length === 0) {
      throw new Error(`Employee with ID ${input.id} does not exist`);
    }

    // If department_id is being updated, verify the department exists
    if (input.department_id !== undefined) {
      const department = await db.select()
        .from(departmentsTable)
        .where(eq(departmentsTable.id, input.department_id))
        .execute();

      if (department.length === 0) {
        throw new Error(`Department with ID ${input.department_id} does not exist`);
      }
    }

    // Build the update object with only provided fields
    const updateData: any = {};
    
    if (input.employee_id !== undefined) updateData.employee_id = input.employee_id;
    if (input.first_name !== undefined) updateData.first_name = input.first_name;
    if (input.last_name !== undefined) updateData.last_name = input.last_name;
    if (input.email !== undefined) updateData.email = input.email;
    if (input.phone !== undefined) updateData.phone = input.phone;
    if (input.address !== undefined) updateData.address = input.address;
    if (input.department_id !== undefined) updateData.department_id = input.department_id;
    if (input.role !== undefined) updateData.role = input.role;
    if (input.hire_date !== undefined) updateData.hire_date = input.hire_date.toISOString().split('T')[0]; // Convert Date to string
    if (input.is_active !== undefined) updateData.is_active = input.is_active;

    const result = await db.update(employeesTable)
      .set(updateData)
      .where(eq(employeesTable.id, input.id))
      .returning()
      .execute();

    // Convert date string back to Date object
    return {
      ...result[0],
      hire_date: new Date(result[0].hire_date)
    };
  } catch (error) {
    console.error('Employee update failed:', error);
    throw error;
  }
};

// Delete employee handler (soft delete by setting is_active to false)
export const deleteEmployee = async (input: DeleteEmployeeInput): Promise<{ success: boolean }> => {
  try {
    // First verify that the employee exists
    const existingEmployee = await db.select()
      .from(employeesTable)
      .where(eq(employeesTable.id, input.id))
      .execute();

    if (existingEmployee.length === 0) {
      throw new Error(`Employee with ID ${input.id} does not exist`);
    }

    // Soft delete by setting is_active to false
    await db.update(employeesTable)
      .set({ 
        is_active: false
      })
      .where(eq(employeesTable.id, input.id))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('Employee deletion failed:', error);
    throw error;
  }
};