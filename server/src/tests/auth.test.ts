import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, departmentsTable, employeesTable } from '../db/schema';
import { type LoginInput, type CreateUserInput } from '../schema';
import { login, createUser, getCurrentUser } from '../handlers/auth';
import { eq } from 'drizzle-orm';

// Test data
const testDepartment = {
  name: 'Engineering',
  description: 'Software development team'
};

const testEmployee = {
  employee_id: 'EMP001',
  first_name: 'John',
  last_name: 'Doe',
  email: 'john.doe@company.com',
  phone: '123-456-7890',
  address: '123 Main St',
  role: 'Software Engineer',
  hire_date: '2023-01-15'
};

const testUserInput: CreateUserInput = {
  email: 'admin@company.com',
  password: 'securepassword123',
  role: 'admin',
  employee_id: null
};

const testEmployeeUserInput: CreateUserInput = {
  email: 'employee@company.com',
  password: 'employeepass123',
  role: 'employee',
  employee_id: 1 // Will be set after creating employee
};

const testLoginInput: LoginInput = {
  email: 'admin@company.com',
  password: 'securepassword123'
};

describe('auth handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createUser', () => {
    it('should create an admin user', async () => {
      const result = await createUser(testUserInput);

      expect(result.email).toEqual('admin@company.com');
      expect(result.role).toEqual('admin');
      expect(result.employee_id).toBeNull();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.password_hash).toBeDefined();
      expect(result.password_hash).not.toEqual('securepassword123'); // Should be hashed
    });

    it('should save user to database', async () => {
      const result = await createUser(testUserInput);

      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, result.id))
        .execute();

      expect(users).toHaveLength(1);
      expect(users[0].email).toEqual('admin@company.com');
      expect(users[0].role).toEqual('admin');
      expect(users[0].created_at).toBeInstanceOf(Date);
    });

    it('should create an employee user linked to employee record', async () => {
      // Create department first
      const department = await db.insert(departmentsTable)
        .values(testDepartment)
        .returning()
        .execute();

      // Create employee
      const employee = await db.insert(employeesTable)
        .values({
          ...testEmployee,
          department_id: department[0].id
        })
        .returning()
        .execute();

      // Create user for employee
      const userInput = {
        ...testEmployeeUserInput,
        employee_id: employee[0].id
      };

      const result = await createUser(userInput);

      expect(result.role).toEqual('employee');
      expect(result.employee_id).toEqual(employee[0].id);
      expect(result.email).toEqual('employee@company.com');
    });

    it('should throw error for duplicate email', async () => {
      await createUser(testUserInput);

      await expect(createUser(testUserInput)).rejects.toThrow(/email already exists/i);
    });

    it('should throw error for non-existent employee', async () => {
      const userInput = {
        ...testEmployeeUserInput,
        employee_id: 999 // Non-existent employee
      };

      await expect(createUser(userInput)).rejects.toThrow(/employee not found/i);
    });

    it('should throw error when employee already has user account', async () => {
      // Create department and employee
      const department = await db.insert(departmentsTable)
        .values(testDepartment)
        .returning()
        .execute();

      const employee = await db.insert(employeesTable)
        .values({
          ...testEmployee,
          department_id: department[0].id
        })
        .returning()
        .execute();

      // Create first user for employee
      const userInput1 = {
        ...testEmployeeUserInput,
        employee_id: employee[0].id
      };
      await createUser(userInput1);

      // Try to create second user for same employee
      const userInput2 = {
        email: 'another@company.com',
        password: 'password123',
        role: 'employee' as const,
        employee_id: employee[0].id
      };

      await expect(createUser(userInput2)).rejects.toThrow(/employee already has a user account/i);
    });
  });

  describe('login', () => {
    it('should authenticate valid user credentials', async () => {
      // Create user first
      const createdUser = await createUser(testUserInput);
      
      const result = await login(testLoginInput);

      expect(result.id).toEqual(createdUser.id);
      expect(result.email).toEqual('admin@company.com');
      expect(result.role).toEqual('admin');
      expect(result.employee_id).toBeNull();
    });

    it('should throw error for invalid email', async () => {
      await createUser(testUserInput);

      const invalidLogin = {
        email: 'nonexistent@company.com',
        password: 'securepassword123'
      };

      await expect(login(invalidLogin)).rejects.toThrow(/invalid email or password/i);
    });

    it('should throw error for invalid password', async () => {
      await createUser(testUserInput);

      const invalidLogin = {
        email: 'admin@company.com',
        password: 'wrongpassword'
      };

      await expect(login(invalidLogin)).rejects.toThrow(/invalid email or password/i);
    });

    it('should authenticate employee user', async () => {
      // Create department and employee
      const department = await db.insert(departmentsTable)
        .values(testDepartment)
        .returning()
        .execute();

      const employee = await db.insert(employeesTable)
        .values({
          ...testEmployee,
          department_id: department[0].id
        })
        .returning()
        .execute();

      // Create employee user
      const userInput = {
        ...testEmployeeUserInput,
        employee_id: employee[0].id
      };
      const createdUser = await createUser(userInput);

      // Login as employee
      const loginInput = {
        email: 'employee@company.com',
        password: 'employeepass123'
      };

      const result = await login(loginInput);

      expect(result.id).toEqual(createdUser.id);
      expect(result.role).toEqual('employee');
      expect(result.employee_id).toEqual(employee[0].id);
    });
  });

  describe('getCurrentUser', () => {
    it('should return user by ID', async () => {
      const createdUser = await createUser(testUserInput);

      const result = await getCurrentUser(createdUser.id);

      expect(result.id).toEqual(createdUser.id);
      expect(result.email).toEqual('admin@company.com');
      expect(result.role).toEqual('admin');
      expect(result.employee_id).toBeNull();
      expect(result.created_at).toBeInstanceOf(Date);
    });

    it('should throw error for non-existent user', async () => {
      await expect(getCurrentUser(999)).rejects.toThrow(/user not found/i);
    });

    it('should return employee user with linked employee data', async () => {
      // Create department and employee
      const department = await db.insert(departmentsTable)
        .values(testDepartment)
        .returning()
        .execute();

      const employee = await db.insert(employeesTable)
        .values({
          ...testEmployee,
          department_id: department[0].id
        })
        .returning()
        .execute();

      // Create employee user
      const userInput = {
        ...testEmployeeUserInput,
        employee_id: employee[0].id
      };
      const createdUser = await createUser(userInput);

      const result = await getCurrentUser(createdUser.id);

      expect(result.role).toEqual('employee');
      expect(result.employee_id).toEqual(employee[0].id);
      expect(result.email).toEqual('employee@company.com');
    });
  });

  describe('password hashing', () => {
    it('should hash passwords before storing', async () => {
      const result = await createUser(testUserInput);

      // Password should be hashed, not stored in plain text
      expect(result.password_hash).not.toEqual('securepassword123');
      expect(result.password_hash.length).toBeGreaterThan(10);
    });

    it('should validate correct password against hash', async () => {
      await createUser(testUserInput);

      // Should be able to login with correct password
      const result = await login(testLoginInput);
      expect(result.email).toEqual('admin@company.com');
    });

    it('should reject incorrect password against hash', async () => {
      await createUser(testUserInput);

      const wrongLogin = {
        email: 'admin@company.com',
        password: 'wrongpassword'
      };

      await expect(login(wrongLogin)).rejects.toThrow(/invalid email or password/i);
    });
  });
});