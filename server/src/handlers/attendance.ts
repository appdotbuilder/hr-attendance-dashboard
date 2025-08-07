import { db } from '../db';
import { attendanceTable, employeesTable } from '../db/schema';
import { type ClockInInput, type ClockOutInput, type GetAttendanceInput, type Attendance } from '../schema';
import { eq, and, gte, lte, desc, isNull } from 'drizzle-orm';

// Clock in handler
export const clockIn = async (input: ClockInInput): Promise<Attendance> => {
  try {
    // Verify employee exists
    const employee = await db.select()
      .from(employeesTable)
      .where(eq(employeesTable.id, input.employee_id))
      .execute();
    
    if (employee.length === 0) {
      throw new Error(`Employee with ID ${input.employee_id} not found`);
    }

    const today = new Date();
    const dateStr = today.toISOString().split('T')[0]; // YYYY-MM-DD format

    // Check if employee already clocked in today
    const existingAttendance = await db.select()
      .from(attendanceTable)
      .where(and(
        eq(attendanceTable.employee_id, input.employee_id),
        eq(attendanceTable.date, dateStr)
      ))
      .execute();

    if (existingAttendance.length > 0) {
      throw new Error('Employee has already clocked in today');
    }

    // Create new attendance record
    const result = await db.insert(attendanceTable)
      .values({
        employee_id: input.employee_id,
        clock_in: today,
        clock_out: null,
        date: dateStr,
        hours_worked: null
      })
      .returning()
      .execute();

    const attendance = result[0];
    return {
      ...attendance,
      date: new Date(attendance.date + 'T00:00:00.000Z'), // Convert string to Date
      hours_worked: attendance.hours_worked ? parseFloat(attendance.hours_worked) : null
    };
  } catch (error) {
    console.error('Clock in failed:', error);
    throw error;
  }
};

// Clock out handler
export const clockOut = async (input: ClockOutInput): Promise<Attendance> => {
  try {
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0]; // YYYY-MM-DD format

    // Find today's attendance record for the employee
    const existingAttendance = await db.select()
      .from(attendanceTable)
      .where(and(
        eq(attendanceTable.employee_id, input.employee_id),
        eq(attendanceTable.date, dateStr),
        isNull(attendanceTable.clock_out) // Must not already be clocked out
      ))
      .execute();

    if (existingAttendance.length === 0) {
      throw new Error('No open clock-in record found for today');
    }

    const attendance = existingAttendance[0];
    const clockInTime = new Date(attendance.clock_in);
    const clockOutTime = today;

    // Calculate hours worked (in hours with 2 decimal precision)
    const hoursWorked = (clockOutTime.getTime() - clockInTime.getTime()) / (1000 * 60 * 60);

    // Update the attendance record
    const result = await db.update(attendanceTable)
      .set({
        clock_out: clockOutTime,
        hours_worked: hoursWorked.toFixed(2),
        updated_at: today
      })
      .where(eq(attendanceTable.id, attendance.id))
      .returning()
      .execute();

    const updatedAttendance = result[0];
    return {
      ...updatedAttendance,
      date: new Date(updatedAttendance.date + 'T00:00:00.000Z'), // Convert string to Date
      hours_worked: updatedAttendance.hours_worked ? parseFloat(updatedAttendance.hours_worked) : null
    };
  } catch (error) {
    console.error('Clock out failed:', error);
    throw error;
  }
};

// Get attendance records for an employee handler
export const getEmployeeAttendance = async (input: GetAttendanceInput): Promise<Attendance[]> => {
  try {
    const conditions = [eq(attendanceTable.employee_id, input.employee_id)];
    
    if (input.start_date) {
      const startDateStr = input.start_date.toISOString().split('T')[0];
      conditions.push(gte(attendanceTable.date, startDateStr));
    }
    
    if (input.end_date) {
      const endDateStr = input.end_date.toISOString().split('T')[0];
      conditions.push(lte(attendanceTable.date, endDateStr));
    }

    // Build query with all conditions and ordering in one go
    const results = await db.select()
      .from(attendanceTable)
      .where(and(...conditions))
      .orderBy(desc(attendanceTable.date))
      .execute();

    return results.map(attendance => ({
      ...attendance,
      date: new Date(attendance.date + 'T00:00:00.000Z'), // Convert string to Date
      hours_worked: attendance.hours_worked ? parseFloat(attendance.hours_worked) : null
    }));
  } catch (error) {
    console.error('Get employee attendance failed:', error);
    throw error;
  }
};

// Get current day attendance status for an employee
export const getTodayAttendanceStatus = async (employeeId: number): Promise<Attendance | null> => {
  try {
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0]; // YYYY-MM-DD format

    const results = await db.select()
      .from(attendanceTable)
      .where(and(
        eq(attendanceTable.employee_id, employeeId),
        eq(attendanceTable.date, dateStr)
      ))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const attendance = results[0];
    return {
      ...attendance,
      date: new Date(attendance.date + 'T00:00:00.000Z'), // Convert string to Date
      hours_worked: attendance.hours_worked ? parseFloat(attendance.hours_worked) : null
    };
  } catch (error) {
    console.error('Get today attendance status failed:', error);
    throw error;
  }
};

// Get all employees attendance for admin overview
export const getAllEmployeesAttendance = async (date?: Date): Promise<Array<{employee: any, attendance: Attendance | null}>> => {
  try {
    const targetDate = date || new Date();
    const dateStr = targetDate.toISOString().split('T')[0]; // YYYY-MM-DD format

    // Get all active employees with their attendance for the specified date
    const results = await db.select({
      employee: employeesTable,
      attendance: attendanceTable
    })
      .from(employeesTable)
      .leftJoin(
        attendanceTable,
        and(
          eq(employeesTable.id, attendanceTable.employee_id),
          eq(attendanceTable.date, dateStr)
        )
      )
      .where(eq(employeesTable.is_active, true))
      .execute();

    return results.map(result => ({
      employee: result.employee,
      attendance: result.attendance ? {
        ...result.attendance,
        date: new Date(result.attendance.date + 'T00:00:00.000Z'), // Convert string to Date
        hours_worked: result.attendance.hours_worked ? parseFloat(result.attendance.hours_worked) : null
      } : null
    }));
  } catch (error) {
    console.error('Get all employees attendance failed:', error);
    throw error;
  }
};

// Get attendance summary for an employee (hours worked per day/week/month)
export const getEmployeeAttendanceSummary = async (input: GetAttendanceInput): Promise<{
  totalHours: number;
  totalDays: number;
  averageHoursPerDay: number;
}> => {
  try {
    const conditions = [eq(attendanceTable.employee_id, input.employee_id)];
    
    if (input.start_date) {
      const startDateStr = input.start_date.toISOString().split('T')[0];
      conditions.push(gte(attendanceTable.date, startDateStr));
    }
    
    if (input.end_date) {
      const endDateStr = input.end_date.toISOString().split('T')[0];
      conditions.push(lte(attendanceTable.date, endDateStr));
    }

    // Build query with all conditions in one go
    const results = await db.select()
      .from(attendanceTable)
      .where(and(...conditions))
      .execute();

    // Calculate summary statistics
    let totalHours = 0;
    let totalDays = 0;

    for (const attendance of results) {
      if (attendance.hours_worked) {
        totalHours += parseFloat(attendance.hours_worked);
        totalDays++;
      }
    }

    const averageHoursPerDay = totalDays > 0 ? totalHours / totalDays : 0;

    return {
      totalHours: Math.round(totalHours * 100) / 100, // Round to 2 decimal places
      totalDays,
      averageHoursPerDay: Math.round(averageHoursPerDay * 100) / 100 // Round to 2 decimal places
    };
  } catch (error) {
    console.error('Get employee attendance summary failed:', error);
    throw error;
  }
};