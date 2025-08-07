import { z } from 'zod';

// User/Auth schema
export const userRoleSchema = z.enum(['admin', 'employee']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  password_hash: z.string(),
  role: userRoleSchema,
  employee_id: z.number().nullable(), // Links to employee record if role is 'employee'
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Department schema
export const departmentSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  created_at: z.coerce.date()
});

export type Department = z.infer<typeof departmentSchema>;

// Employee schema
export const employeeSchema = z.object({
  id: z.number(),
  employee_id: z.string(), // Unique employee identifier (e.g., EMP001)
  first_name: z.string(),
  last_name: z.string(),
  email: z.string().email(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  department_id: z.number(),
  role: z.string(),
  hire_date: z.coerce.date(),
  is_active: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Employee = z.infer<typeof employeeSchema>;

// Salary schema
export const salarySchema = z.object({
  id: z.number(),
  employee_id: z.number(),
  base_salary: z.number(),
  effective_date: z.coerce.date(),
  is_current: z.boolean(),
  created_at: z.coerce.date()
});

export type Salary = z.infer<typeof salarySchema>;

// Attendance schema
export const attendanceSchema = z.object({
  id: z.number(),
  employee_id: z.number(),
  clock_in: z.coerce.date(),
  clock_out: z.coerce.date().nullable(),
  date: z.coerce.date(), // Date of attendance for easy querying
  hours_worked: z.number().nullable(), // Calculated when clock_out is recorded
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Attendance = z.infer<typeof attendanceSchema>;

// Input schemas for creating records

// Department input
export const createDepartmentInputSchema = z.object({
  name: z.string().min(1),
  description: z.string().nullable()
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentInputSchema>;

export const updateDepartmentInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional()
});

export type UpdateDepartmentInput = z.infer<typeof updateDepartmentInputSchema>;

// Employee input
export const createEmployeeInputSchema = z.object({
  employee_id: z.string().min(1),
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  department_id: z.number(),
  role: z.string().min(1),
  hire_date: z.coerce.date()
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeInputSchema>;

export const updateEmployeeInputSchema = z.object({
  id: z.number(),
  employee_id: z.string().min(1).optional(),
  first_name: z.string().min(1).optional(),
  last_name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  phone: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  department_id: z.number().optional(),
  role: z.string().min(1).optional(),
  hire_date: z.coerce.date().optional(),
  is_active: z.boolean().optional()
});

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeInputSchema>;

// Salary input
export const createSalaryInputSchema = z.object({
  employee_id: z.number(),
  base_salary: z.number().positive(),
  effective_date: z.coerce.date()
});

export type CreateSalaryInput = z.infer<typeof createSalaryInputSchema>;

export const updateSalaryInputSchema = z.object({
  id: z.number(),
  base_salary: z.number().positive().optional(),
  effective_date: z.coerce.date().optional()
});

export type UpdateSalaryInput = z.infer<typeof updateSalaryInputSchema>;

// Attendance input
export const clockInInputSchema = z.object({
  employee_id: z.number()
});

export type ClockInInput = z.infer<typeof clockInInputSchema>;

export const clockOutInputSchema = z.object({
  employee_id: z.number()
});

export type ClockOutInput = z.infer<typeof clockOutInputSchema>;

export const getAttendanceInputSchema = z.object({
  employee_id: z.number(),
  start_date: z.coerce.date().optional(),
  end_date: z.coerce.date().optional()
});

export type GetAttendanceInput = z.infer<typeof getAttendanceInputSchema>;

// User authentication input
export const loginInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export type LoginInput = z.infer<typeof loginInputSchema>;

export const createUserInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: userRoleSchema,
  employee_id: z.number().nullable()
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

// Query input schemas
export const getEmployeeByIdInputSchema = z.object({
  id: z.number()
});

export type GetEmployeeByIdInput = z.infer<typeof getEmployeeByIdInputSchema>;

export const deleteEmployeeInputSchema = z.object({
  id: z.number()
});

export type DeleteEmployeeInput = z.infer<typeof deleteEmployeeInputSchema>;

export const getDepartmentByIdInputSchema = z.object({
  id: z.number()
});

export type GetDepartmentByIdInput = z.infer<typeof getDepartmentByIdInputSchema>;

export const deleteDepartmentInputSchema = z.object({
  id: z.number()
});

export type DeleteDepartmentInput = z.infer<typeof deleteDepartmentInputSchema>;