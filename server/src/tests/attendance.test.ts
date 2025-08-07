import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { departmentsTable, employeesTable, attendanceTable } from '../db/schema';
import { 
  clockIn, 
  clockOut, 
  getEmployeeAttendance, 
  getTodayAttendanceStatus,
  getAllEmployeesAttendance,
  getEmployeeAttendanceSummary
} from '../handlers/attendance';
import { eq, and } from 'drizzle-orm';
import type { ClockInInput, ClockOutInput, GetAttendanceInput } from '../schema';

describe('Attendance Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let departmentId: number;
  let employeeId: number;

  beforeEach(async () => {
    // Create test department
    const department = await db.insert(departmentsTable)
      .values({
        name: 'Test Department',
        description: 'A department for testing'
      })
      .returning()
      .execute();
    departmentId = department[0].id;

    // Create test employee
    const employee = await db.insert(employeesTable)
      .values({
        employee_id: 'EMP001',
        first_name: 'John',
        last_name: 'Doe',
        email: 'john.doe@test.com',
        phone: '555-1234',
        address: '123 Test St',
        department_id: departmentId,
        role: 'Developer',
        hire_date: '2024-01-01',
        is_active: true
      })
      .returning()
      .execute();
    employeeId = employee[0].id;
  });

  describe('clockIn', () => {
    const clockInInput: ClockInInput = {
      employee_id: 0 // Will be set in tests
    };

    it('should clock in an employee successfully', async () => {
      clockInInput.employee_id = employeeId;
      
      const result = await clockIn(clockInInput);

      expect(result.employee_id).toBe(employeeId);
      expect(result.clock_in).toBeInstanceOf(Date);
      expect(result.clock_out).toBeNull();
      expect(result.hours_worked).toBeNull();
      expect(result.id).toBeDefined();
      expect(result.date).toBeInstanceOf(Date);
    });

    it('should save attendance record to database', async () => {
      clockInInput.employee_id = employeeId;
      
      const result = await clockIn(clockInInput);

      const attendance = await db.select()
        .from(attendanceTable)
        .where(eq(attendanceTable.id, result.id))
        .execute();

      expect(attendance).toHaveLength(1);
      expect(attendance[0].employee_id).toBe(employeeId);
      expect(attendance[0].clock_in).toBeInstanceOf(Date);
      expect(attendance[0].clock_out).toBeNull();
    });

    it('should throw error for non-existent employee', async () => {
      clockInInput.employee_id = 99999;

      await expect(clockIn(clockInInput)).rejects.toThrow(/Employee with ID 99999 not found/i);
    });

    it('should throw error when employee already clocked in today', async () => {
      clockInInput.employee_id = employeeId;
      
      // First clock in
      await clockIn(clockInInput);

      // Second clock in should fail
      await expect(clockIn(clockInInput)).rejects.toThrow(/already clocked in today/i);
    });
  });

  describe('clockOut', () => {
    const clockOutInput: ClockOutInput = {
      employee_id: 0 // Will be set in tests
    };

    it('should clock out an employee successfully', async () => {
      clockOutInput.employee_id = employeeId;
      
      // Create attendance record with known clock-in time (1 hour ago)
      const clockInTime = new Date();
      clockInTime.setHours(clockInTime.getHours() - 1);
      const dateStr = clockInTime.toISOString().split('T')[0];
      
      await db.insert(attendanceTable)
        .values({
          employee_id: employeeId,
          clock_in: clockInTime,
          clock_out: null,
          date: dateStr,
          hours_worked: null
        })
        .execute();

      // Then clock out
      const result = await clockOut(clockOutInput);

      expect(result.employee_id).toBe(employeeId);
      expect(result.clock_in).toBeInstanceOf(Date);
      expect(result.clock_out).toBeInstanceOf(Date);
      expect(result.hours_worked).toBeTypeOf('number');
      expect(result.hours_worked).toBeGreaterThan(0);
      expect(result.clock_out!.getTime()).toBeGreaterThan(result.clock_in.getTime());
    });

    it('should calculate hours worked correctly', async () => {
      clockOutInput.employee_id = employeeId;
      
      // Create attendance record with specific clock-in time (2 hours ago)
      const clockInTime = new Date();
      clockInTime.setHours(clockInTime.getHours() - 2);
      const dateStr = clockInTime.toISOString().split('T')[0];
      
      await db.insert(attendanceTable)
        .values({
          employee_id: employeeId,
          clock_in: clockInTime,
          clock_out: null,
          date: dateStr,
          hours_worked: null
        })
        .execute();

      const result = await clockOut(clockOutInput);

      expect(typeof result.hours_worked).toBe('number');
      expect(result.hours_worked).toBeGreaterThan(1.9); // Should be close to 2 hours
      expect(result.hours_worked).toBeLessThan(2.1); // Should be close to 2 hours
    });

    it('should throw error when no open clock-in record exists', async () => {
      clockOutInput.employee_id = employeeId;

      await expect(clockOut(clockOutInput)).rejects.toThrow(/No open clock-in record found/i);
    });

    it('should throw error when already clocked out', async () => {
      clockOutInput.employee_id = employeeId;
      
      // Clock in and out
      await clockIn({ employee_id: employeeId });
      await clockOut(clockOutInput);

      // Second clock out should fail
      await expect(clockOut(clockOutInput)).rejects.toThrow(/No open clock-in record found/i);
    });
  });

  describe('getEmployeeAttendance', () => {
    beforeEach(async () => {
      // Create some test attendance records
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      
      const twoDaysAgo = new Date();
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

      // Insert test attendance records directly
      await db.insert(attendanceTable)
        .values([
          {
            employee_id: employeeId,
            clock_in: twoDaysAgo,
            clock_out: new Date(twoDaysAgo.getTime() + 8 * 60 * 60 * 1000), // 8 hours later
            date: twoDaysAgo.toISOString().split('T')[0],
            hours_worked: '8.00'
          },
          {
            employee_id: employeeId,
            clock_in: yesterday,
            clock_out: new Date(yesterday.getTime() + 7 * 60 * 60 * 1000), // 7 hours later
            date: yesterday.toISOString().split('T')[0],
            hours_worked: '7.50'
          }
        ])
        .execute();
    });

    it('should get all attendance records for an employee', async () => {
      const input: GetAttendanceInput = {
        employee_id: employeeId
      };

      const results = await getEmployeeAttendance(input);

      expect(results).toHaveLength(2);
      expect(results[0].employee_id).toBe(employeeId);
      expect(results[1].employee_id).toBe(employeeId);
      // Results should be ordered by date descending (most recent first)
      expect(results[0].date.getTime()).toBeGreaterThan(results[1].date.getTime());
    });

    it('should filter by date range', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const input: GetAttendanceInput = {
        employee_id: employeeId,
        start_date: yesterday,
        end_date: yesterday
      };

      const results = await getEmployeeAttendance(input);

      expect(results).toHaveLength(1);
      expect(results[0].hours_worked).toBe(7.5);
    });

    it('should convert numeric fields correctly', async () => {
      const input: GetAttendanceInput = {
        employee_id: employeeId
      };

      const results = await getEmployeeAttendance(input);

      results.forEach(attendance => {
        expect(typeof attendance.hours_worked).toBe('number');
        expect(attendance.clock_in).toBeInstanceOf(Date);
        expect(attendance.clock_out).toBeInstanceOf(Date);
      });
    });
  });

  describe('getTodayAttendanceStatus', () => {
    it('should return null when no attendance record exists for today', async () => {
      const result = await getTodayAttendanceStatus(employeeId);
      expect(result).toBeNull();
    });

    it('should return attendance record when employee is clocked in today', async () => {
      // Clock in the employee
      await clockIn({ employee_id: employeeId });

      const result = await getTodayAttendanceStatus(employeeId);

      expect(result).not.toBeNull();
      expect(result!.employee_id).toBe(employeeId);
      expect(result!.clock_in).toBeInstanceOf(Date);
      expect(result!.clock_out).toBeNull();
    });

    it('should return complete attendance record when clocked out', async () => {
      // Clock in and out
      await clockIn({ employee_id: employeeId });
      await clockOut({ employee_id: employeeId });

      const result = await getTodayAttendanceStatus(employeeId);

      expect(result).not.toBeNull();
      expect(result!.clock_out).toBeInstanceOf(Date);
      expect(typeof result!.hours_worked).toBe('number');
    });
  });

  describe('getAllEmployeesAttendance', () => {
    let secondEmployeeId: number;

    beforeEach(async () => {
      // Create second employee
      const employee = await db.insert(employeesTable)
        .values({
          employee_id: 'EMP002',
          first_name: 'Jane',
          last_name: 'Smith',
          email: 'jane.smith@test.com',
          department_id: departmentId,
          role: 'Designer',
          hire_date: '2024-01-01',
          is_active: true
        })
        .returning()
        .execute();
      secondEmployeeId = employee[0].id;
    });

    it('should return all employees with their attendance status', async () => {
      // Clock in one employee
      await clockIn({ employee_id: employeeId });

      const results = await getAllEmployeesAttendance();

      expect(results).toHaveLength(2);
      
      // Find our employees in results
      const emp1Result = results.find(r => r.employee.id === employeeId);
      const emp2Result = results.find(r => r.employee.id === secondEmployeeId);

      expect(emp1Result).toBeDefined();
      expect(emp1Result!.attendance).not.toBeNull();
      expect(emp1Result!.attendance!.clock_in).toBeInstanceOf(Date);

      expect(emp2Result).toBeDefined();
      expect(emp2Result!.attendance).toBeNull();
    });

    it('should filter by specific date', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      // Create attendance record for yesterday
      await db.insert(attendanceTable)
        .values({
          employee_id: employeeId,
          clock_in: yesterday,
          clock_out: new Date(yesterday.getTime() + 8 * 60 * 60 * 1000),
          date: yesterday.toISOString().split('T')[0],
          hours_worked: '8.00'
        })
        .execute();

      const results = await getAllEmployeesAttendance(yesterday);

      expect(results).toHaveLength(2);
      const emp1Result = results.find(r => r.employee.id === employeeId);
      expect(emp1Result!.attendance).not.toBeNull();
      expect(emp1Result!.attendance!.hours_worked).toBe(8);
    });
  });

  describe('getEmployeeAttendanceSummary', () => {
    beforeEach(async () => {
      // Create test attendance data
      const dates = [];
      for (let i = 0; i < 5; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        dates.push(date);
      }

      await db.insert(attendanceTable)
        .values(dates.map((date, index) => ({
          employee_id: employeeId,
          clock_in: date,
          clock_out: new Date(date.getTime() + (8 - index) * 60 * 60 * 1000),
          date: date.toISOString().split('T')[0],
          hours_worked: (8 - index).toFixed(2)
        })))
        .execute();
    });

    it('should calculate attendance summary correctly', async () => {
      const input: GetAttendanceInput = {
        employee_id: employeeId
      };

      const result = await getEmployeeAttendanceSummary(input);

      expect(result.totalDays).toBe(5);
      expect(result.totalHours).toBe(30); // 8+7+6+5+4 = 30
      expect(result.averageHoursPerDay).toBe(6); // 30/5 = 6
    });

    it('should filter summary by date range', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

      const input: GetAttendanceInput = {
        employee_id: employeeId,
        start_date: threeDaysAgo,
        end_date: yesterday
      };

      const result = await getEmployeeAttendanceSummary(input);

      expect(result.totalDays).toBe(3); // Should include 3 days in range
      expect(result.totalHours).toBe(18); // 7+6+5 = 18
      expect(result.averageHoursPerDay).toBe(6); // 18/3 = 6
    });

    it('should return zeros for employee with no attendance', async () => {
      // Create another employee with no attendance
      const employee = await db.insert(employeesTable)
        .values({
          employee_id: 'EMP003',
          first_name: 'Bob',
          last_name: 'Johnson',
          email: 'bob@test.com',
          department_id: departmentId,
          role: 'Manager',
          hire_date: '2024-01-01',
          is_active: true
        })
        .returning()
        .execute();

      const input: GetAttendanceInput = {
        employee_id: employee[0].id
      };

      const result = await getEmployeeAttendanceSummary(input);

      expect(result.totalDays).toBe(0);
      expect(result.totalHours).toBe(0);
      expect(result.averageHoursPerDay).toBe(0);
    });
  });
});