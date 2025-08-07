import { serial, text, pgTable, timestamp, numeric, integer, boolean, pgEnum, date, uniqueIndex } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// User roles enum
export const userRoleEnum = pgEnum('user_role', ['admin', 'employee']);

// Users table for authentication and authorization
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull(),
  employee_id: integer('employee_id'), // Nullable foreign key to employees
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Departments table
export const departmentsTable = pgTable('departments', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'), // Nullable by default
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Employees table
export const employeesTable = pgTable('employees', {
  id: serial('id').primaryKey(),
  employee_id: text('employee_id').notNull().unique(), // Unique employee identifier
  first_name: text('first_name').notNull(),
  last_name: text('last_name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone'), // Nullable
  address: text('address'), // Nullable
  department_id: integer('department_id').notNull(),
  role: text('role').notNull(),
  hire_date: date('hire_date').notNull(),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Salaries table
export const salariesTable = pgTable('salaries', {
  id: serial('id').primaryKey(),
  employee_id: integer('employee_id').notNull(),
  base_salary: numeric('base_salary', { precision: 12, scale: 2 }).notNull(), // Use numeric for monetary values
  effective_date: date('effective_date').notNull(),
  is_current: boolean('is_current').notNull().default(true),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Attendance table
export const attendanceTable = pgTable('attendance', {
  id: serial('id').primaryKey(),
  employee_id: integer('employee_id').notNull(),
  clock_in: timestamp('clock_in').notNull(),
  clock_out: timestamp('clock_out'), // Nullable until employee clocks out
  date: date('date').notNull(), // Date for easy querying and indexing
  hours_worked: numeric('hours_worked', { precision: 4, scale: 2 }), // Nullable, calculated when clock_out is recorded
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
}, (table) => ({
  // Index for efficient querying by employee and date
  employeeDateIdx: uniqueIndex('employee_date_idx').on(table.employee_id, table.date)
}));

// Define relations
export const usersRelations = relations(usersTable, ({ one }) => ({
  employee: one(employeesTable, {
    fields: [usersTable.employee_id],
    references: [employeesTable.id]
  })
}));

export const departmentsRelations = relations(departmentsTable, ({ many }) => ({
  employees: many(employeesTable)
}));

export const employeesRelations = relations(employeesTable, ({ one, many }) => ({
  department: one(departmentsTable, {
    fields: [employeesTable.department_id],
    references: [departmentsTable.id]
  }),
  salaries: many(salariesTable),
  attendance: many(attendanceTable),
  user: one(usersTable, {
    fields: [employeesTable.id],
    references: [usersTable.employee_id]
  })
}));

export const salariesRelations = relations(salariesTable, ({ one }) => ({
  employee: one(employeesTable, {
    fields: [salariesTable.employee_id],
    references: [employeesTable.id]
  })
}));

export const attendanceRelations = relations(attendanceTable, ({ one }) => ({
  employee: one(employeesTable, {
    fields: [attendanceTable.employee_id],
    references: [employeesTable.id]
  })
}));

// TypeScript types for table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;

export type Department = typeof departmentsTable.$inferSelect;
export type NewDepartment = typeof departmentsTable.$inferInsert;

export type Employee = typeof employeesTable.$inferSelect;
export type NewEmployee = typeof employeesTable.$inferInsert;

export type Salary = typeof salariesTable.$inferSelect;
export type NewSalary = typeof salariesTable.$inferInsert;

export type Attendance = typeof attendanceTable.$inferSelect;
export type NewAttendance = typeof attendanceTable.$inferInsert;

// Export all tables for proper query building
export const tables = {
  users: usersTable,
  departments: departmentsTable,
  employees: employeesTable,
  salaries: salariesTable,
  attendance: attendanceTable
};