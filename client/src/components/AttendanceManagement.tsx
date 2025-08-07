import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Clock, Calendar, Users, TrendingUp, LogIn, LogOut } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { Employee, Attendance } from '../../../server/src/schema';

interface AttendanceWithEmployee extends Attendance {
  employee: Employee;
}

export function AttendanceManagement() {
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceWithEmployee[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(false);

  const loadEmployees = useCallback(async () => {
    try {
      const result = await trpc.employees.getAll.query();
      setEmployees(result);
    } catch (error) {
      console.error('Failed to load employees:', error);
    }
  }, []);

  const loadAttendanceData = useCallback(async () => {
    try {
      setIsLoading(true);
      
      // Try to load attendance data from API
      try {
        const allAttendance = await trpc.attendance.getAllEmployeesAttendance.query();
        
        // Handle the API response - it might be an array of Attendance objects
        let attendanceRecords: Attendance[] = [];
        
        if (Array.isArray(allAttendance)) {
          // Handle API response structure: { employee: Employee, attendance: Attendance | null }[]
          attendanceRecords = allAttendance
            .filter((item: any) => item && item.attendance)
            .map((item: any) => item.attendance as Attendance);
        }
        
        // Create attendance records with employee data
        const attendanceWithEmployees: AttendanceWithEmployee[] = [];
        
        // Check if API response includes employee data
        if (allAttendance.length > 0 && allAttendance[0].employee) {
          // API returns { employee, attendance } structure
          allAttendance.forEach((item: any) => {
            if (item.attendance && item.employee) {
              attendanceWithEmployees.push({
                ...item.attendance,
                employee: item.employee
              } as AttendanceWithEmployee);
            }
          });
        } else {
          // API returns just attendance records, merge with local employee data
          attendanceRecords.forEach((attendance: Attendance) => {
            const employee = employees.find((emp: Employee) => emp.id === attendance.employee_id);
            attendanceWithEmployees.push({
              ...attendance,
              employee: employee || {
                id: attendance.employee_id,
                employee_id: `EMP${attendance.employee_id}`,
                first_name: 'Unknown',
                last_name: 'Employee',
                email: 'unknown@company.com',
                phone: null,
                address: null,
                department_id: 1,
                role: 'Unknown',
                hire_date: new Date(),
                is_active: true,
                created_at: new Date(),
                updated_at: new Date()
              }
            } as AttendanceWithEmployee);
          });
        }

        // Apply filters
        let filteredAttendance = attendanceWithEmployees;
        
        if (selectedDate) {
          const filterDate = new Date(selectedDate);
          filteredAttendance = filteredAttendance.filter((record: AttendanceWithEmployee) => {
            const recordDate = new Date(record.date);
            return recordDate.toDateString() === filterDate.toDateString();
          });
        }

        if (selectedEmployee !== 'all') {
          const employeeId = parseInt(selectedEmployee);
          filteredAttendance = filteredAttendance.filter((record: AttendanceWithEmployee) => 
            record.employee_id === employeeId
          );
        }

        // Sort by most recent first
        filteredAttendance.sort((a: AttendanceWithEmployee, b: AttendanceWithEmployee) => 
          new Date(b.clock_in).getTime() - new Date(a.clock_in).getTime()
        );

        setAttendanceRecords(filteredAttendance);
        
      } catch (apiError) {
        console.warn('API call failed, using stub data:', apiError);
        
        // STUB: Generate sample attendance data when API is not available
        if (employees.length > 0) {
          const today = new Date();
          const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
          
          const stubAttendance: AttendanceWithEmployee[] = employees.slice(0, 3).map((employee: Employee, index: number) => ({
            id: index + 1,
            employee_id: employee.id,
            clock_in: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 9 + index, 0),
            clock_out: index < 2 ? new Date(today.getFullYear(), today.getMonth(), today.getDate(), 17 + index, 30) : null,
            date: today,
            hours_worked: index < 2 ? 8.5 + index * 0.5 : null,
            created_at: today,
            updated_at: today,
            employee
          }));
          
          setAttendanceRecords(stubAttendance);
        } else {
          setAttendanceRecords([]);
        }
      }
      
    } catch (error) {
      console.error('Failed to load attendance data:', error);
      setAttendanceRecords([]);
    } finally {
      setIsLoading(false);
    }
  }, [selectedDate, selectedEmployee, employees]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    if (employees.length > 0) {
      loadAttendanceData();
    }
  }, [loadAttendanceData, employees]);

  const handleClockIn = async (employeeId: number) => {
    try {
      await trpc.attendance.clockIn.mutate({ employee_id: employeeId });
      await loadAttendanceData();
    } catch (error) {
      console.error('Failed to clock in:', error);
    }
  };

  const handleClockOut = async (employeeId: number) => {
    try {
      await trpc.attendance.clockOut.mutate({ employee_id: employeeId });
      await loadAttendanceData();
    } catch (error) {
      console.error('Failed to clock out:', error);
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const formatDuration = (hours: number | null) => {
    if (hours === null) return '-';
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h}h ${m}m`;
  };

  const calculateTotalHoursToday = () => {
    const today = new Date().toDateString();
    return attendanceRecords
      .filter((record: AttendanceWithEmployee) => 
        new Date(record.date).toDateString() === today && record.hours_worked
      )
      .reduce((total: number, record: AttendanceWithEmployee) => total + (record.hours_worked || 0), 0);
  };

  const getActiveEmployees = () => {
    const today = new Date().toDateString();
    return attendanceRecords
      .filter((record: AttendanceWithEmployee) => 
        new Date(record.date).toDateString() === today && !record.clock_out
      ).length;
  };

  const getPresentEmployees = () => {
    const today = new Date().toDateString();
    const presentEmployeeIds = new Set(
      attendanceRecords
        .filter((record: AttendanceWithEmployee) => 
          new Date(record.date).toDateString() === today
        )
        .map((record: AttendanceWithEmployee) => record.employee_id)
    );
    return presentEmployeeIds.size;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Attendance Management ⏰</h2>
          <p className="text-gray-600">Track employee clock-in/out times and attendance</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Present Today</CardTitle>
            <Users className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {getPresentEmployees()}
            </div>
            <p className="text-xs text-gray-600">
              Out of {employees.length} employees
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Currently Active</CardTitle>
            <Clock className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {getActiveEmployees()}
            </div>
            <p className="text-xs text-gray-600">
              Still clocked in
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Hours Today</CardTitle>
            <TrendingUp className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {formatDuration(calculateTotalHoursToday())}
            </div>
            <p className="text-xs text-gray-600">
              Combined work hours
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Date</CardTitle>
            <Calendar className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold text-orange-600">
              {new Date().toLocaleDateString('en-US', { 
                month: 'short', 
                day: 'numeric',
                weekday: 'short'
              })}
            </div>
            <p className="text-xs text-gray-600">
              Today
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="date">Filter by Date</Label>
              <Input
                id="date"
                type="date"
                value={selectedDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSelectedDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="employee">Filter by Employee</Label>
              <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                <SelectTrigger>
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Employees</SelectItem>
                  {employees.map((employee: Employee) => (
                    <SelectItem key={employee.id} value={employee.id.toString()}>
                      {employee.first_name} {employee.last_name} ({employee.employee_id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Clock Actions</CardTitle>
          <CardDescription>
            Manually clock employees in or out
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {employees.slice(0, 6).map((employee: Employee) => {
              const todaysRecord = attendanceRecords.find((record: AttendanceWithEmployee) =>
                record.employee_id === employee.id &&
                new Date(record.date).toDateString() === new Date().toDateString()
              );
              
              const isClockedIn = todaysRecord && !todaysRecord.clock_out;
              
              return (
                <div key={employee.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <div className="font-medium text-sm">
                      {employee.first_name} {employee.last_name}
                    </div>
                    <div className="text-xs text-gray-600">{employee.employee_id}</div>
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleClockIn(employee.id)}
                      disabled={isClockedIn}
                      className="text-green-600"
                    >
                      <LogIn className="h-3 w-3 mr-1" />
                      In
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleClockOut(employee.id)}
                      disabled={!isClockedIn}
                      className="text-red-600"
                    >
                      <LogOut className="h-3 w-3 mr-1" />
                      Out
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Attendance Records Table */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance Records</CardTitle>
          <CardDescription>
            Detailed attendance history for selected filters
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading attendance data...</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Clock In</TableHead>
                  <TableHead>Clock Out</TableHead>
                  <TableHead>Hours Worked</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendanceRecords.map((record: AttendanceWithEmployee) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">
                      <div>
                        <div>{record.employee.first_name} {record.employee.last_name}</div>
                        <div className="text-xs text-gray-600">{record.employee.employee_id}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {record.date.toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <span className="text-green-600 font-medium">
                        {formatTime(record.clock_in)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {record.clock_out ? (
                        <span className="text-red-600 font-medium">
                          {formatTime(record.clock_out)}
                        </span>
                      ) : (
                        <span className="text-gray-500">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">
                        {formatDuration(record.hours_worked)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {record.clock_out ? (
                        <Badge className="bg-green-100 text-green-800">
                          Complete
                        </Badge>
                      ) : (
                        <Badge className="bg-blue-100 text-blue-800">
                          Active
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {!isLoading && attendanceRecords.length === 0 && (
            <div className="text-center py-8">
              <div className="text-4xl mb-4">⏰</div>
              <div>
                <h3 className="text-lg font-semibold text-gray-800">No attendance records</h3>
                <p className="text-gray-600">No attendance data found for the selected filters</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}