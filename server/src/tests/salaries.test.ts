import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { departmentsTable, employeesTable, salariesTable } from '../db/schema';
import { type CreateSalaryInput, type UpdateSalaryInput, type GetEmployeeByIdInput } from '../schema';
import {
  getEmployeeSalaries,
  getCurrentEmployeeSalary,
  createSalary,
  updateSalary,
  getAllEmployeeSalaries
} from '../handlers/salaries';
import { eq } from 'drizzle-orm';

describe('Salary handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testDepartmentId: number;
  let testEmployeeId: number;

  beforeEach(async () => {
    // Create test department
    const departmentResult = await db.insert(departmentsTable)
      .values({
        name: 'Test Department',
        description: 'A test department'
      })
      .returning()
      .execute();
    testDepartmentId = departmentResult[0].id;

    // Create test employee
    const employeeResult = await db.insert(employeesTable)
      .values({
        employee_id: 'TEST001',
        first_name: 'John',
        last_name: 'Doe',
        email: 'john.doe@test.com',
        phone: '555-0123',
        address: '123 Test St',
        department_id: testDepartmentId,
        role: 'Developer',
        hire_date: '2024-01-01'
      })
      .returning()
      .execute();
    testEmployeeId = employeeResult[0].id;
  });

  describe('createSalary', () => {
    const testInput: CreateSalaryInput = {
      employee_id: 0, // Will be set in beforeEach
      base_salary: 75000.50,
      effective_date: new Date('2024-01-01')
    };

    beforeEach(() => {
      testInput.employee_id = testEmployeeId;
    });

    it('should create a salary record', async () => {
      const result = await createSalary(testInput);

      expect(result.employee_id).toEqual(testEmployeeId);
      expect(result.base_salary).toEqual(75000.50);
      expect(typeof result.base_salary).toBe('number');
      expect(result.effective_date).toEqual(new Date('2024-01-01'));
      expect(result.is_current).toBe(true);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
    });

    it('should save salary to database', async () => {
      const result = await createSalary(testInput);

      const salaries = await db.select()
        .from(salariesTable)
        .where(eq(salariesTable.id, result.id))
        .execute();

      expect(salaries).toHaveLength(1);
      expect(salaries[0].employee_id).toEqual(testEmployeeId);
      expect(parseFloat(salaries[0].base_salary)).toEqual(75000.50);
      expect(salaries[0].is_current).toBe(true);
    });

    it('should set previous salaries to not current', async () => {
      // Create first salary
      await createSalary(testInput);

      // Create second salary with different amount
      const secondSalary = {
        ...testInput,
        base_salary: 85000.00,
        effective_date: new Date('2024-06-01')
      };
      await createSalary(secondSalary);

      // Check that only the latest salary is current
      const allSalaries = await db.select()
        .from(salariesTable)
        .where(eq(salariesTable.employee_id, testEmployeeId))
        .execute();

      expect(allSalaries).toHaveLength(2);
      
      const currentSalaries = allSalaries.filter(s => s.is_current);
      expect(currentSalaries).toHaveLength(1);
      expect(parseFloat(currentSalaries[0].base_salary)).toEqual(85000.00);

      const nonCurrentSalaries = allSalaries.filter(s => !s.is_current);
      expect(nonCurrentSalaries).toHaveLength(1);
      expect(parseFloat(nonCurrentSalaries[0].base_salary)).toEqual(75000.50);
    });

    it('should throw error for non-existent employee', async () => {
      const invalidInput = {
        ...testInput,
        employee_id: 99999
      };

      await expect(createSalary(invalidInput)).rejects.toThrow(/employee not found/i);
    });
  });

  describe('getCurrentEmployeeSalary', () => {
    const testInput: GetEmployeeByIdInput = {
      id: 0 // Will be set in beforeEach
    };

    beforeEach(() => {
      testInput.id = testEmployeeId;
    });

    it('should return current salary for employee', async () => {
      // Create salary record
      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 75000.50,
        effective_date: new Date('2024-01-01')
      });

      const result = await getCurrentEmployeeSalary(testInput);

      expect(result).not.toBeNull();
      expect(result!.employee_id).toEqual(testEmployeeId);
      expect(result!.base_salary).toEqual(75000.50);
      expect(typeof result!.base_salary).toBe('number');
      expect(result!.is_current).toBe(true);
    });

    it('should return null when employee has no salary', async () => {
      const result = await getCurrentEmployeeSalary(testInput);
      expect(result).toBeNull();
    });

    it('should return only current salary when multiple exist', async () => {
      // Create multiple salary records
      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 70000.00,
        effective_date: new Date('2024-01-01')
      });

      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 80000.00,
        effective_date: new Date('2024-06-01')
      });

      const result = await getCurrentEmployeeSalary(testInput);

      expect(result).not.toBeNull();
      expect(result!.base_salary).toEqual(80000.00);
      expect(result!.is_current).toBe(true);
    });
  });

  describe('getEmployeeSalaries', () => {
    const testInput: GetEmployeeByIdInput = {
      id: 0 // Will be set in beforeEach
    };

    beforeEach(() => {
      testInput.id = testEmployeeId;
    });

    it('should return all salary records for employee', async () => {
      // Create multiple salary records
      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 70000.00,
        effective_date: new Date('2024-01-01')
      });

      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 75000.00,
        effective_date: new Date('2024-03-01')
      });

      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 80000.00,
        effective_date: new Date('2024-06-01')
      });

      const results = await getEmployeeSalaries(testInput);

      expect(results).toHaveLength(3);
      
      // Should be ordered by effective_date descending
      expect(results[0].base_salary).toEqual(80000.00);
      expect(results[1].base_salary).toEqual(75000.00);
      expect(results[2].base_salary).toEqual(70000.00);

      // Verify all are numbers
      results.forEach(salary => {
        expect(typeof salary.base_salary).toBe('number');
      });
    });

    it('should return empty array when employee has no salaries', async () => {
      const results = await getEmployeeSalaries(testInput);
      expect(results).toHaveLength(0);
    });

    it('should return salaries ordered by effective date descending', async () => {
      // Create salaries in random order
      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 75000.00,
        effective_date: new Date('2024-03-01')
      });

      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 70000.00,
        effective_date: new Date('2024-01-01')
      });

      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 80000.00,
        effective_date: new Date('2024-06-01')
      });

      const results = await getEmployeeSalaries(testInput);

      expect(results).toHaveLength(3);
      expect(results[0].effective_date).toEqual(new Date('2024-06-01'));
      expect(results[1].effective_date).toEqual(new Date('2024-03-01'));
      expect(results[2].effective_date).toEqual(new Date('2024-01-01'));
    });
  });

  describe('updateSalary', () => {
    let testSalaryId: number;

    beforeEach(async () => {
      // Create initial salary
      const salary = await createSalary({
        employee_id: testEmployeeId,
        base_salary: 75000.00,
        effective_date: new Date('2024-01-01')
      });
      testSalaryId = salary.id;
    });

    it('should update salary amount', async () => {
      const updateInput: UpdateSalaryInput = {
        id: testSalaryId,
        base_salary: 85000.50
      };

      const result = await updateSalary(updateInput);

      expect(result.id).toEqual(testSalaryId);
      expect(result.base_salary).toEqual(85000.50);
      expect(typeof result.base_salary).toBe('number');
      expect(result.effective_date).toEqual(new Date('2024-01-01')); // Should remain unchanged
    });

    it('should update effective date', async () => {
      const updateInput: UpdateSalaryInput = {
        id: testSalaryId,
        effective_date: new Date('2024-02-01')
      };

      const result = await updateSalary(updateInput);

      expect(result.id).toEqual(testSalaryId);
      expect(result.base_salary).toEqual(75000.00); // Should remain unchanged
      expect(result.effective_date).toEqual(new Date('2024-02-01'));
    });

    it('should update both salary and effective date', async () => {
      const updateInput: UpdateSalaryInput = {
        id: testSalaryId,
        base_salary: 90000.75,
        effective_date: new Date('2024-03-01')
      };

      const result = await updateSalary(updateInput);

      expect(result.id).toEqual(testSalaryId);
      expect(result.base_salary).toEqual(90000.75);
      expect(result.effective_date).toEqual(new Date('2024-03-01'));
    });

    it('should save changes to database', async () => {
      const updateInput: UpdateSalaryInput = {
        id: testSalaryId,
        base_salary: 85000.50
      };

      await updateSalary(updateInput);

      const salaries = await db.select()
        .from(salariesTable)
        .where(eq(salariesTable.id, testSalaryId))
        .execute();

      expect(salaries).toHaveLength(1);
      expect(parseFloat(salaries[0].base_salary)).toEqual(85000.50);
    });

    it('should throw error for non-existent salary', async () => {
      const invalidInput: UpdateSalaryInput = {
        id: 99999,
        base_salary: 80000.00
      };

      await expect(updateSalary(invalidInput)).rejects.toThrow(/salary record not found/i);
    });
  });

  describe('getAllEmployeeSalaries', () => {
    let testEmployee2Id: number;

    beforeEach(async () => {
      // Create second test employee
      const employee2Result = await db.insert(employeesTable)
        .values({
          employee_id: 'TEST002',
          first_name: 'Jane',
          last_name: 'Smith',
          email: 'jane.smith@test.com',
          department_id: testDepartmentId,
          role: 'Manager',
          hire_date: '2024-01-15'
        })
        .returning()
        .execute();
      testEmployee2Id = employee2Result[0].id;
    });

    it('should return all active employees with their current salaries', async () => {
      // Create salaries for both employees
      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 75000.00,
        effective_date: new Date('2024-01-01')
      });

      await createSalary({
        employee_id: testEmployee2Id,
        base_salary: 90000.00,
        effective_date: new Date('2024-01-15')
      });

      const results = await getAllEmployeeSalaries();

      expect(results).toHaveLength(2);
      
      const employee1Result = results.find(r => r.employee.id === testEmployeeId);
      const employee2Result = results.find(r => r.employee.id === testEmployee2Id);

      expect(employee1Result).toBeDefined();
      expect(employee1Result!.employee.first_name).toEqual('John');
      expect(employee1Result!.salary).not.toBeNull();
      expect(employee1Result!.salary!.base_salary).toEqual(75000.00);

      expect(employee2Result).toBeDefined();
      expect(employee2Result!.employee.first_name).toEqual('Jane');
      expect(employee2Result!.salary).not.toBeNull();
      expect(employee2Result!.salary!.base_salary).toEqual(90000.00);
    });

    it('should return employees with null salary when no salary exists', async () => {
      // Create salary only for first employee
      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 75000.00,
        effective_date: new Date('2024-01-01')
      });

      const results = await getAllEmployeeSalaries();

      expect(results).toHaveLength(2);
      
      const employee1Result = results.find(r => r.employee.id === testEmployeeId);
      const employee2Result = results.find(r => r.employee.id === testEmployee2Id);

      expect(employee1Result!.salary).not.toBeNull();
      expect(employee2Result!.salary).toBeNull();
    });

    it('should only return active employees', async () => {
      // Deactivate second employee
      await db.update(employeesTable)
        .set({ is_active: false })
        .where(eq(employeesTable.id, testEmployee2Id))
        .execute();

      const results = await getAllEmployeeSalaries();

      expect(results).toHaveLength(1);
      expect(results[0].employee.id).toEqual(testEmployeeId);
    });

    it('should return current salary only', async () => {
      // Create multiple salaries for employee
      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 70000.00,
        effective_date: new Date('2024-01-01')
      });

      await createSalary({
        employee_id: testEmployeeId,
        base_salary: 80000.00,
        effective_date: new Date('2024-06-01')
      });

      const results = await getAllEmployeeSalaries();

      expect(results).toHaveLength(2);
      const employee1Result = results.find(r => r.employee.id === testEmployeeId);
      
      expect(employee1Result!.salary).not.toBeNull();
      expect(employee1Result!.salary!.base_salary).toEqual(80000.00);
      expect(employee1Result!.salary!.is_current).toBe(true);
    });
  });
});