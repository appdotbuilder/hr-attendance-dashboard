import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';

// Import schema types for input validation
import {
  loginInputSchema,
  createUserInputSchema,
  createDepartmentInputSchema,
  updateDepartmentInputSchema,
  getDepartmentByIdInputSchema,
  deleteDepartmentInputSchema,
  createEmployeeInputSchema,
  updateEmployeeInputSchema,
  getEmployeeByIdInputSchema,
  deleteEmployeeInputSchema,
  createSalaryInputSchema,
  updateSalaryInputSchema,
  clockInInputSchema,
  clockOutInputSchema,
  getAttendanceInputSchema
} from './schema';

// Import handlers
import { login, createUser, getCurrentUser } from './handlers/auth';
import {
  getDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment
} from './handlers/departments';
import {
  getEmployees,
  getEmployeeById,
  getEmployeeByUserId,
  createEmployee,
  updateEmployee,
  deleteEmployee
} from './handlers/employees';
import {
  getEmployeeSalaries,
  getCurrentEmployeeSalary,
  createSalary,
  updateSalary,
  getAllEmployeeSalaries
} from './handlers/salaries';
import {
  clockIn,
  clockOut,
  getEmployeeAttendance,
  getTodayAttendanceStatus,
  getAllEmployeesAttendance,
  getEmployeeAttendanceSummary
} from './handlers/attendance';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication routes
  auth: router({
    login: publicProcedure
      .input(loginInputSchema)
      .mutation(({ input }) => login(input)),
    
    createUser: publicProcedure
      .input(createUserInputSchema)
      .mutation(({ input }) => createUser(input)),
    
    getCurrentUser: publicProcedure
      .query(({ ctx }) => {
        // In real implementation, extract user ID from context/session
        const userId = 1; // Placeholder
        return getCurrentUser(userId);
      })
  }),

  // Department management routes
  departments: router({
    getAll: publicProcedure
      .query(() => getDepartments()),
    
    getById: publicProcedure
      .input(getDepartmentByIdInputSchema)
      .query(({ input }) => getDepartmentById(input)),
    
    create: publicProcedure
      .input(createDepartmentInputSchema)
      .mutation(({ input }) => createDepartment(input)),
    
    update: publicProcedure
      .input(updateDepartmentInputSchema)
      .mutation(({ input }) => updateDepartment(input)),
    
    delete: publicProcedure
      .input(deleteDepartmentInputSchema)
      .mutation(({ input }) => deleteDepartment(input))
  }),

  // Employee management routes
  employees: router({
    getAll: publicProcedure
      .query(() => getEmployees()),
    
    getById: publicProcedure
      .input(getEmployeeByIdInputSchema)
      .query(({ input }) => getEmployeeById(input)),
    
    getByUserId: publicProcedure
      .query(({ ctx }) => {
        // In real implementation, extract user ID from context/session
        const userId = 1; // Placeholder
        return getEmployeeByUserId(userId);
      }),
    
    create: publicProcedure
      .input(createEmployeeInputSchema)
      .mutation(({ input }) => createEmployee(input)),
    
    update: publicProcedure
      .input(updateEmployeeInputSchema)
      .mutation(({ input }) => updateEmployee(input)),
    
    delete: publicProcedure
      .input(deleteEmployeeInputSchema)
      .mutation(({ input }) => deleteEmployee(input))
  }),

  // Salary management routes
  salaries: router({
    getEmployeeSalaries: publicProcedure
      .input(getEmployeeByIdInputSchema)
      .query(({ input }) => getEmployeeSalaries(input)),
    
    getCurrentEmployeeSalary: publicProcedure
      .input(getEmployeeByIdInputSchema)
      .query(({ input }) => getCurrentEmployeeSalary(input)),
    
    getAllEmployeeSalaries: publicProcedure
      .query(() => getAllEmployeeSalaries()),
    
    create: publicProcedure
      .input(createSalaryInputSchema)
      .mutation(({ input }) => createSalary(input)),
    
    update: publicProcedure
      .input(updateSalaryInputSchema)
      .mutation(({ input }) => updateSalary(input))
  }),

  // Attendance management routes
  attendance: router({
    clockIn: publicProcedure
      .input(clockInInputSchema)
      .mutation(({ input }) => clockIn(input)),
    
    clockOut: publicProcedure
      .input(clockOutInputSchema)
      .mutation(({ input }) => clockOut(input)),
    
    getEmployeeAttendance: publicProcedure
      .input(getAttendanceInputSchema)
      .query(({ input }) => getEmployeeAttendance(input)),
    
    getTodayStatus: publicProcedure
      .query(({ ctx }) => {
        // In real implementation, extract employee ID from context/session
        const employeeId = 1; // Placeholder
        return getTodayAttendanceStatus(employeeId);
      }),
    
    getAllEmployeesAttendance: publicProcedure
      .query(({ ctx }) => {
        // In real implementation, optionally accept date parameter
        return getAllEmployeesAttendance();
      }),
    
    getEmployeeSummary: publicProcedure
      .input(getAttendanceInputSchema)
      .query(({ input }) => getEmployeeAttendanceSummary(input))
  })
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      // In real implementation, this would extract user info from JWT/session
      return {
        userId: null,
        userRole: null,
        employeeId: null
      };
    },
  });
  server.listen(port);
  console.log(`HR & Attendance Management TRPC server listening at port: ${port}`);
}

start();