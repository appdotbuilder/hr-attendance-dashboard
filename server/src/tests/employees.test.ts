import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { employeesTable, departmentsTable, usersTable } from '../db/schema';
import { type CreateEmployeeInput, type UpdateEmployeeInput, type GetEmployeeByIdInput, type DeleteEmployeeInput } from '../schema';
import { 
  getEmployees, 
  getEmployeeById, 
  getEmployeeByUserId,
  createEmployee, 
  updateEmployee, 
  deleteEmployee 
} from '../handlers/employees';
import { eq } from 'drizzle-orm';

// Test data
const testDepartmentData = {
  name: 'Engineering',
  description: 'Software engineering department'
};

const testEmployeeInput: CreateEmployeeInput = {
  employee_id: 'EMP001',
  first_name: 'John',
  last_name: 'Doe',
  email: 'john.doe@example.com',
  phone: '+1234567890',
  address: '123 Main St, City, State',
  department_id: 1, // Will be set after creating department
  role: 'Software Engineer',
  hire_date: new Date('2023-01-15')
};

const testUserData = {
  email: 'john.doe@example.com',
  password_hash: 'hashed_password',
  role: 'employee' as const,
  employee_id: 1 // Will be set after creating employee
};

describe('Employee Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let departmentId: number;
  let employeeId: number;
  let userId: number;

  beforeEach(async () => {
    // Create a department first
    const departmentResult = await db.insert(departmentsTable)
      .values(testDepartmentData)
      .returning()
      .execute();
    
    departmentId = departmentResult[0].id;
    testEmployeeInput.department_id = departmentId;
  });

  describe('createEmployee', () => {
    it('should create an employee successfully', async () => {
      const result = await createEmployee(testEmployeeInput);

      expect(result.employee_id).toEqual('EMP001');
      expect(result.first_name).toEqual('John');
      expect(result.last_name).toEqual('Doe');
      expect(result.email).toEqual('john.doe@example.com');
      expect(result.phone).toEqual('+1234567890');
      expect(result.address).toEqual('123 Main St, City, State');
      expect(result.department_id).toEqual(departmentId);
      expect(result.role).toEqual('Software Engineer');
      expect(result.hire_date).toEqual(new Date('2023-01-15'));
      expect(result.is_active).toBe(true);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save employee to database', async () => {
      const result = await createEmployee(testEmployeeInput);

      const employees = await db.select()
        .from(employeesTable)
        .where(eq(employeesTable.id, result.id))
        .execute();

      expect(employees).toHaveLength(1);
      expect(employees[0].employee_id).toEqual('EMP001');
      expect(employees[0].first_name).toEqual('John');
      expect(employees[0].department_id).toEqual(departmentId);
    });

    it('should throw error when department does not exist', async () => {
      const invalidInput = {
        ...testEmployeeInput,
        department_id: 999
      };

      await expect(createEmployee(invalidInput)).rejects.toThrow(/Department with ID 999 does not exist/i);
    });

    it('should create employee with nullable fields', async () => {
      const minimalInput: CreateEmployeeInput = {
        employee_id: 'EMP002',
        first_name: 'Jane',
        last_name: 'Smith',
        email: 'jane.smith@example.com',
        phone: null,
        address: null,
        department_id: departmentId,
        role: 'Manager',
        hire_date: new Date('2023-02-01')
      };

      const result = await createEmployee(minimalInput);

      expect(result.phone).toBeNull();
      expect(result.address).toBeNull();
      expect(result.first_name).toEqual('Jane');
    });
  });

  describe('getEmployees', () => {
    beforeEach(async () => {
      // Create test employees
      await createEmployee(testEmployeeInput);
      await createEmployee({
        ...testEmployeeInput,
        employee_id: 'EMP002',
        first_name: 'Jane',
        last_name: 'Smith',
        email: 'jane.smith@example.com'
      });
    });

    it('should return all employees', async () => {
      const result = await getEmployees();

      expect(result).toHaveLength(2);
      expect(result[0].employee_id).toEqual('EMP001');
      expect(result[1].employee_id).toEqual('EMP002');
    });

    it('should return empty array when no employees exist', async () => {
      // Clear all employees
      await db.delete(employeesTable).execute();

      const result = await getEmployees();

      expect(result).toHaveLength(0);
    });
  });

  describe('getEmployeeById', () => {
    beforeEach(async () => {
      const employee = await createEmployee(testEmployeeInput);
      employeeId = employee.id;
    });

    it('should return employee by ID', async () => {
      const input: GetEmployeeByIdInput = { id: employeeId };
      const result = await getEmployeeById(input);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(employeeId);
      expect(result!.employee_id).toEqual('EMP001');
      expect(result!.first_name).toEqual('John');
    });

    it('should return null for non-existent employee', async () => {
      const input: GetEmployeeByIdInput = { id: 999 };
      const result = await getEmployeeById(input);

      expect(result).toBeNull();
    });
  });

  describe('getEmployeeByUserId', () => {
    beforeEach(async () => {
      // Create employee first
      const employee = await createEmployee(testEmployeeInput);
      employeeId = employee.id;

      // Create user linked to employee
      const user = await db.insert(usersTable)
        .values({
          ...testUserData,
          employee_id: employeeId
        })
        .returning()
        .execute();
      
      userId = user[0].id;
    });

    it('should return employee by user ID', async () => {
      const result = await getEmployeeByUserId(userId);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(employeeId);
      expect(result!.employee_id).toEqual('EMP001');
      expect(result!.first_name).toEqual('John');
    });

    it('should return null for non-existent user', async () => {
      const result = await getEmployeeByUserId(999);

      expect(result).toBeNull();
    });

    it('should return null for user with no linked employee', async () => {
      // Create user without employee_id
      const userWithoutEmployee = await db.insert(usersTable)
        .values({
          email: 'admin@example.com',
          password_hash: 'hashed_password',
          role: 'admin',
          employee_id: null
        })
        .returning()
        .execute();

      const result = await getEmployeeByUserId(userWithoutEmployee[0].id);

      expect(result).toBeNull();
    });
  });

  describe('updateEmployee', () => {
    beforeEach(async () => {
      const employee = await createEmployee(testEmployeeInput);
      employeeId = employee.id;
    });

    it('should update employee successfully', async () => {
      const updateInput: UpdateEmployeeInput = {
        id: employeeId,
        first_name: 'Johnny',
        role: 'Senior Software Engineer'
      };

      const result = await updateEmployee(updateInput);

      expect(result.first_name).toEqual('Johnny');
      expect(result.role).toEqual('Senior Software Engineer');
      expect(result.last_name).toEqual('Doe'); // Unchanged
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save updated employee to database', async () => {
      const updateInput: UpdateEmployeeInput = {
        id: employeeId,
        first_name: 'Johnny'
      };

      await updateEmployee(updateInput);

      const employees = await db.select()
        .from(employeesTable)
        .where(eq(employeesTable.id, employeeId))
        .execute();

      expect(employees[0].first_name).toEqual('Johnny');
    });

    it('should throw error for non-existent employee', async () => {
      const updateInput: UpdateEmployeeInput = {
        id: 999,
        first_name: 'Johnny'
      };

      await expect(updateEmployee(updateInput)).rejects.toThrow(/Employee with ID 999 does not exist/i);
    });

    it('should throw error when updating to non-existent department', async () => {
      const updateInput: UpdateEmployeeInput = {
        id: employeeId,
        department_id: 999
      };

      await expect(updateEmployee(updateInput)).rejects.toThrow(/Department with ID 999 does not exist/i);
    });

    it('should update is_active status', async () => {
      const updateInput: UpdateEmployeeInput = {
        id: employeeId,
        is_active: false
      };

      const result = await updateEmployee(updateInput);

      expect(result.is_active).toBe(false);
    });
  });

  describe('deleteEmployee', () => {
    beforeEach(async () => {
      const employee = await createEmployee(testEmployeeInput);
      employeeId = employee.id;
    });

    it('should soft delete employee successfully', async () => {
      const deleteInput: DeleteEmployeeInput = { id: employeeId };
      const result = await deleteEmployee(deleteInput);

      expect(result.success).toBe(true);
    });

    it('should set is_active to false in database', async () => {
      const deleteInput: DeleteEmployeeInput = { id: employeeId };
      await deleteEmployee(deleteInput);

      const employees = await db.select()
        .from(employeesTable)
        .where(eq(employeesTable.id, employeeId))
        .execute();

      expect(employees[0].is_active).toBe(false);
      expect(employees[0].updated_at).toBeInstanceOf(Date);
    });

    it('should throw error for non-existent employee', async () => {
      const deleteInput: DeleteEmployeeInput = { id: 999 };

      await expect(deleteEmployee(deleteInput)).rejects.toThrow(/Employee with ID 999 does not exist/i);
    });

    it('should preserve employee data after soft delete', async () => {
      const deleteInput: DeleteEmployeeInput = { id: employeeId };
      await deleteEmployee(deleteInput);

      const employees = await db.select()
        .from(employeesTable)
        .where(eq(employeesTable.id, employeeId))
        .execute();

      expect(employees).toHaveLength(1);
      expect(employees[0].first_name).toEqual('John');
      expect(employees[0].employee_id).toEqual('EMP001');
    });
  });
});