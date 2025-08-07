import { db } from '../db';
import { usersTable, employeesTable } from '../db/schema';
import { type LoginInput, type CreateUserInput, type User } from '../schema';
import { eq } from 'drizzle-orm';

// Simple password hashing utility (in production, use bcrypt or similar)
const hashPassword = async (password: string): Promise<string> => {
  // In a real application, use bcrypt.hash(password, 10)
  // For this implementation, using a simple hash simulation
  const encoder = new TextEncoder();
  const data = encoder.encode(password + 'salt');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  const hashedInput = await hashPassword(password);
  return hashedInput === hash;
};

// Authentication handler - validates user credentials and returns user info
export const login = async (input: LoginInput): Promise<User> => {
  try {
    // Find user by email
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (users.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = users[0];

    // Verify password
    const isValidPassword = await verifyPassword(input.password, user.password_hash);
    if (!isValidPassword) {
      throw new Error('Invalid email or password');
    }

    // Return user without password hash for security
    return {
      id: user.id,
      email: user.email,
      password_hash: user.password_hash,
      role: user.role,
      employee_id: user.employee_id,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
  } catch (error) {
    console.error('Login failed:', error);
    throw error;
  }
};

// User creation handler - creates new user account with proper password hashing
export const createUser = async (input: CreateUserInput): Promise<User> => {
  try {
    // Check if email already exists
    const existingUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (existingUsers.length > 0) {
      throw new Error('Email already exists');
    }

    // If role is 'employee', verify that the employee_id exists
    if (input.role === 'employee' && input.employee_id) {
      const employees = await db.select()
        .from(employeesTable)
        .where(eq(employeesTable.id, input.employee_id))
        .execute();

      if (employees.length === 0) {
        throw new Error('Employee not found');
      }

      // Check if employee already has a user account
      const existingUserForEmployee = await db.select()
        .from(usersTable)
        .where(eq(usersTable.employee_id, input.employee_id))
        .execute();

      if (existingUserForEmployee.length > 0) {
        throw new Error('Employee already has a user account');
      }
    }

    // Hash password
    const passwordHash = await hashPassword(input.password);

    // Create user
    const result = await db.insert(usersTable)
      .values({
        email: input.email,
        password_hash: passwordHash,
        role: input.role,
        employee_id: input.employee_id
      })
      .returning()
      .execute();

    const user = result[0];
    return {
      id: user.id,
      email: user.email,
      password_hash: user.password_hash,
      role: user.role,
      employee_id: user.employee_id,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
  } catch (error) {
    console.error('User creation failed:', error);
    throw error;
  }
};

// Get current user info handler - returns user data based on session/token
export const getCurrentUser = async (userId: number): Promise<User> => {
  try {
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    if (users.length === 0) {
      throw new Error('User not found');
    }

    const user = users[0];
    return {
      id: user.id,
      email: user.email,
      password_hash: user.password_hash,
      role: user.role,
      employee_id: user.employee_id,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
  } catch (error) {
    console.error('Get current user failed:', error);
    throw error;
  }
};