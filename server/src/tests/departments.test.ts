import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { departmentsTable, employeesTable } from '../db/schema';
import { type CreateDepartmentInput, type UpdateDepartmentInput } from '../schema';
import { 
  getDepartments, 
  getDepartmentById, 
  createDepartment, 
  updateDepartment, 
  deleteDepartment 
} from '../handlers/departments';
import { eq } from 'drizzle-orm';

// Test inputs
const testDepartmentInput: CreateDepartmentInput = {
  name: 'Engineering',
  description: 'Software development and technical operations'
};

const testDepartmentInputWithNullDescription: CreateDepartmentInput = {
  name: 'Marketing',
  description: null
};

describe('departments handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createDepartment', () => {
    it('should create a department with description', async () => {
      const result = await createDepartment(testDepartmentInput);

      expect(result.name).toEqual('Engineering');
      expect(result.description).toEqual('Software development and technical operations');
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
    });

    it('should create a department with null description', async () => {
      const result = await createDepartment(testDepartmentInputWithNullDescription);

      expect(result.name).toEqual('Marketing');
      expect(result.description).toBeNull();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
    });

    it('should save department to database', async () => {
      const result = await createDepartment(testDepartmentInput);

      const departments = await db.select()
        .from(departmentsTable)
        .where(eq(departmentsTable.id, result.id))
        .execute();

      expect(departments).toHaveLength(1);
      expect(departments[0].name).toEqual('Engineering');
      expect(departments[0].description).toEqual('Software development and technical operations');
      expect(departments[0].created_at).toBeInstanceOf(Date);
    });
  });

  describe('getDepartments', () => {
    it('should return empty array when no departments exist', async () => {
      const result = await getDepartments();
      expect(result).toEqual([]);
    });

    it('should return all departments', async () => {
      // Create test departments
      await createDepartment(testDepartmentInput);
      await createDepartment(testDepartmentInputWithNullDescription);

      const result = await getDepartments();

      expect(result).toHaveLength(2);
      expect(result[0].name).toEqual('Engineering');
      expect(result[0].description).toEqual('Software development and technical operations');
      expect(result[1].name).toEqual('Marketing');
      expect(result[1].description).toBeNull();
    });

    it('should return departments with correct field types', async () => {
      await createDepartment(testDepartmentInput);

      const result = await getDepartments();

      expect(result).toHaveLength(1);
      expect(typeof result[0].id).toBe('number');
      expect(typeof result[0].name).toBe('string');
      expect(result[0].created_at).toBeInstanceOf(Date);
    });
  });

  describe('getDepartmentById', () => {
    it('should return department when it exists', async () => {
      const created = await createDepartment(testDepartmentInput);
      const result = await getDepartmentById({ id: created.id });

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(created.id);
      expect(result!.name).toEqual('Engineering');
      expect(result!.description).toEqual('Software development and technical operations');
      expect(result!.created_at).toBeInstanceOf(Date);
    });

    it('should return null when department does not exist', async () => {
      const result = await getDepartmentById({ id: 999 });
      expect(result).toBeNull();
    });

    it('should return department with null description', async () => {
      const created = await createDepartment(testDepartmentInputWithNullDescription);
      const result = await getDepartmentById({ id: created.id });

      expect(result).not.toBeNull();
      expect(result!.description).toBeNull();
    });
  });

  describe('updateDepartment', () => {
    it('should update department name only', async () => {
      const created = await createDepartment(testDepartmentInput);
      
      const updateInput: UpdateDepartmentInput = {
        id: created.id,
        name: 'Updated Engineering'
      };

      const result = await updateDepartment(updateInput);

      expect(result.id).toEqual(created.id);
      expect(result.name).toEqual('Updated Engineering');
      expect(result.description).toEqual('Software development and technical operations'); // Should remain unchanged
      expect(result.created_at).toBeInstanceOf(Date);
    });

    it('should update department description only', async () => {
      const created = await createDepartment(testDepartmentInput);
      
      const updateInput: UpdateDepartmentInput = {
        id: created.id,
        description: 'Updated description'
      };

      const result = await updateDepartment(updateInput);

      expect(result.id).toEqual(created.id);
      expect(result.name).toEqual('Engineering'); // Should remain unchanged
      expect(result.description).toEqual('Updated description');
    });

    it('should update both name and description', async () => {
      const created = await createDepartment(testDepartmentInput);
      
      const updateInput: UpdateDepartmentInput = {
        id: created.id,
        name: 'Updated Engineering',
        description: 'Updated description'
      };

      const result = await updateDepartment(updateInput);

      expect(result.name).toEqual('Updated Engineering');
      expect(result.description).toEqual('Updated description');
    });

    it('should update description to null', async () => {
      const created = await createDepartment(testDepartmentInput);
      
      const updateInput: UpdateDepartmentInput = {
        id: created.id,
        description: null
      };

      const result = await updateDepartment(updateInput);

      expect(result.description).toBeNull();
    });

    it('should throw error when department does not exist', async () => {
      const updateInput: UpdateDepartmentInput = {
        id: 999,
        name: 'Non-existent Department'
      };

      expect(updateDepartment(updateInput)).rejects.toThrow(/Department with ID 999 not found/i);
    });

    it('should save updated data to database', async () => {
      const created = await createDepartment(testDepartmentInput);
      
      const updateInput: UpdateDepartmentInput = {
        id: created.id,
        name: 'Updated Engineering',
        description: 'Updated description'
      };

      await updateDepartment(updateInput);

      const departments = await db.select()
        .from(departmentsTable)
        .where(eq(departmentsTable.id, created.id))
        .execute();

      expect(departments).toHaveLength(1);
      expect(departments[0].name).toEqual('Updated Engineering');
      expect(departments[0].description).toEqual('Updated description');
    });
  });

  describe('deleteDepartment', () => {
    it('should delete department when it exists and has no employees', async () => {
      const created = await createDepartment(testDepartmentInput);

      const result = await deleteDepartment({ id: created.id });

      expect(result.success).toBe(true);

      // Verify department was deleted from database
      const departments = await db.select()
        .from(departmentsTable)
        .where(eq(departmentsTable.id, created.id))
        .execute();

      expect(departments).toHaveLength(0);
    });

    it('should throw error when department does not exist', async () => {
      expect(deleteDepartment({ id: 999 })).rejects.toThrow(/Department with ID 999 not found/i);
    });

    it('should throw error when department has employees', async () => {
      // First create a department
      const department = await createDepartment(testDepartmentInput);

      // Create an employee in that department
      await db.insert(employeesTable)
        .values({
          employee_id: 'EMP001',
          first_name: 'John',
          last_name: 'Doe',
          email: 'john.doe@example.com',
          phone: null,
          address: null,
          department_id: department.id,
          role: 'Software Engineer',
          hire_date: '2024-01-01',
          is_active: true
        })
        .execute();

      expect(deleteDepartment({ id: department.id })).rejects.toThrow(/Cannot delete department.*1 employees/i);

      // Verify department was not deleted
      const departments = await db.select()
        .from(departmentsTable)
        .where(eq(departmentsTable.id, department.id))
        .execute();

      expect(departments).toHaveLength(1);
    });

    it('should handle multiple employees in department', async () => {
      // Create a department
      const department = await createDepartment(testDepartmentInput);

      // Create multiple employees in that department
      await db.insert(employeesTable)
        .values([
          {
            employee_id: 'EMP001',
            first_name: 'John',
            last_name: 'Doe',
            email: 'john.doe@example.com',
            phone: null,
            address: null,
            department_id: department.id,
            role: 'Software Engineer',
            hire_date: '2024-01-01',
            is_active: true
          },
          {
            employee_id: 'EMP002',
            first_name: 'Jane',
            last_name: 'Smith',
            email: 'jane.smith@example.com',
            phone: null,
            address: null,
            department_id: department.id,
            role: 'Senior Engineer',
            hire_date: '2024-01-02',
            is_active: true
          }
        ])
        .execute();

      expect(deleteDepartment({ id: department.id })).rejects.toThrow(/Cannot delete department.*2 employees/i);
    });
  });
});