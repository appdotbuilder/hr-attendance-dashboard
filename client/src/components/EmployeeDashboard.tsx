import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Clock, DollarSign, User, Calendar, LogIn, LogOut, History } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { User as UserType, Employee, Attendance, Salary } from '../../../server/src/schema';

interface EmployeeDashboardProps {
  currentUser: UserType;
  currentEmployee: Employee | null;
}

interface TodayStatus {
  isClockedIn: boolean;
  clockInTime?: Date;
  currentRecord?: Attendance;
}

export function EmployeeDashboard({ currentUser, currentEmployee }: EmployeeDashboardProps) {
  const [attendanceRecords, setAttendanceRecords] = useState<Attendance[]>([]);
  const [todayStatus, setTodayStatus] = useState<TodayStatus | null>(null);
  const [salaryHistory, setSalaryHistory] = useState<Salary[]>([]);
  const [currentSalary, setCurrentSalary] = useState<Salary | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadAttendanceData = useCallback(async () => {
    if (!currentEmployee) return;
    
    try {
      const attendance = await trpc.attendance.getEmployeeAttendance.query({ 
        employee_id: currentEmployee.id,
        start_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
        end_date: new Date()
      });
      
      setAttendanceRecords(attendance);
      
      // Check today's status from attendance records
      const today = new Date().toDateString();
      const todayRecord = attendance.find((record: Attendance) => 
        new Date(record.date).toDateString() === today
      );
      
      if (todayRecord) {
        setTodayStatus({
          isClockedIn: !todayRecord.clock_out,
          clockInTime: todayRecord.clock_in,
          currentRecord: todayRecord
        });
      } else {
        setTodayStatus({
          isClockedIn: false
        });
      }
    } catch (error) {
      console.error('Failed to load attendance data:', error);
    }
  }, [currentEmployee]);

  const loadSalaryData = useCallback(async () => {
    if (!currentEmployee) return;
    
    try {
      const [salaries, current] = await Promise.all([
        trpc.salaries.getEmployeeSalaries.query({ id: currentEmployee.id }),
        trpc.salaries.getCurrentEmployeeSalary.query({ id: currentEmployee.id })
      ]);
      
      setSalaryHistory(salaries);
      setCurrentSalary(current);
    } catch (error) {
      console.error('Failed to load salary data:', error);
    }
  }, [currentEmployee]);

  useEffect(() => {
    loadAttendanceData();
    loadSalaryData();
  }, [loadAttendanceData, loadSalaryData]);

  const handleClockIn = async () => {
    if (!currentEmployee) return;
    
    setIsLoading(true);
    try {
      await trpc.attendance.clockIn.mutate({ employee_id: currentEmployee.id });
      await loadAttendanceData();
    } catch (error) {
      console.error('Failed to clock in:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClockOut = async () => {
    if (!currentEmployee) return;
    
    setIsLoading(true);
    try {
      await trpc.attendance.clockOut.mutate({ employee_id: currentEmployee.id });
      await loadAttendanceData();
    } catch (error) {
      console.error('Failed to clock out:', error);
    } finally {
      setIsLoading(false);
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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const calculateWeeklyHours = () => {
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return attendanceRecords
      .filter((record: Attendance) => new Date(record.date) >= oneWeekAgo && record.hours_worked)
      .reduce((total: number, record: Attendance) => total + (record.hours_worked || 0), 0);
  };

  const calculateMonthlyHours = () => {
    const oneMonthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return attendanceRecords
      .filter((record: Attendance) => new Date(record.date) >= oneMonthAgo && record.hours_worked)
      .reduce((total: number, record: Attendance) => total + (record.hours_worked || 0), 0);
  };

  if (!currentEmployee) {
    return (
      <div className="text-center py-12">
        <div className="text-4xl mb-4">⚠️</div>
        <h3 className="text-lg font-semibold text-gray-800">Employee Profile Not Found</h3>
        <p className="text-gray-600">Unable to load your employee information</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Clock In/Out Section */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-xl">⏰ Time Clock</CardTitle>
          <CardDescription>
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="text-2xl font-bold">
                {new Date().toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: true
                })}
              </div>
              <div className="text-sm text-gray-600">
                Status: {todayStatus?.isClockedIn ? (
                  <Badge className="bg-green-100 text-green-800">
                    Clocked In {todayStatus.clockInTime && `at ${formatTime(todayStatus.clockInTime)}`}
                  </Badge>
                ) : (
                  <Badge variant="secondary">Clocked Out</Badge>
                )}
              </div>
            </div>
            <div className="space-x-2">
              <Button
                onClick={handleClockIn}
                disabled={isLoading || todayStatus?.isClockedIn}
                className="bg-green-600 hover:bg-green-700"
              >
                <LogIn className="h-4 w-4 mr-2" />
                Clock In
              </Button>
              <Button
                onClick={handleClockOut}
                disabled={isLoading || !todayStatus?.isClockedIn}
                variant="outline"
                className="text-red-600 hover:text-red-700"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Clock Out
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Dashboard Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="salary">Salary</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">This Week</CardTitle>
                <Clock className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">
                  {formatDuration(calculateWeeklyHours())}
                </div>
                <p className="text-xs text-gray-600">Hours worked</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">This Month</CardTitle>
                <Calendar className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {formatDuration(calculateMonthlyHours())}
                </div>
                <p className="text-xs text-gray-600">Hours worked</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Current Salary</CardTitle>
                <DollarSign className="h-4 w-4 text-purple-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">
                  {currentSalary ? formatCurrency(currentSalary.base_salary) : 'Not Set'}
                </div>
                <p className="text-xs text-gray-600">Base annual salary</p>
              </CardContent>
            </Card>
          </div>

          {/* Recent Attendance */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Attendance</CardTitle>
              <CardDescription>Your last 5 attendance records</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Clock In</TableHead>
                    <TableHead>Clock Out</TableHead>
                    <TableHead>Hours</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendanceRecords.slice(0, 5).map((record: Attendance) => (
                    <TableRow key={record.id}>
                      <TableCell>{record.date.toLocaleDateString()}</TableCell>
                      <TableCell className="text-green-600 font-medium">
                        {formatTime(record.clock_in)}
                      </TableCell>
                      <TableCell>
                        {record.clock_out ? (
                          <span className="text-red-600 font-medium">
                            {formatTime(record.clock_out)}
                          </span>
                        ) : (
                          <Badge className="bg-blue-100 text-blue-800">Active</Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {formatDuration(record.hours_worked)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {attendanceRecords.length === 0 && (
                <div className="text-center py-4 text-gray-600">
                  No attendance records yet
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <User className="h-5 w-5" />
                <span>Personal Information</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label className="text-sm font-medium text-gray-600">Employee ID</Label>
                  <div className="font-semibold">{currentEmployee.employee_id}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Full Name</Label>
                  <div className="font-semibold">{currentEmployee.first_name} {currentEmployee.last_name}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Email</Label>
                  <div className="font-semibold">{currentEmployee.email}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Phone</Label>
                  <div className="font-semibold">{currentEmployee.phone || 'Not provided'}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Role</Label>
                  <div className="font-semibold">{currentEmployee.role}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Hire Date</Label>
                  <div className="font-semibold">{currentEmployee.hire_date.toLocaleDateString()}</div>
                </div>
              </div>
              {currentEmployee.address && (
                <div>
                  <Label className="text-sm font-medium text-gray-600">Address</Label>
                  <div className="font-semibold">{currentEmployee.address}</div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <History className="h-5 w-5" />
                <span>Attendance History</span>
              </CardTitle>
              <CardDescription>Your complete attendance records</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Clock In</TableHead>
                    <TableHead>Clock Out</TableHead>
                    <TableHead>Hours Worked</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendanceRecords.map((record: Attendance) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-medium">
                        {record.date.toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-green-600 font-medium">
                        {formatTime(record.clock_in)}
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
                      <TableCell className="font-medium">
                        {formatDuration(record.hours_worked)}
                      </TableCell>
                      <TableCell>
                        {record.clock_out ? (
                          <Badge className="bg-green-100 text-green-800">Complete</Badge>
                        ) : (
                          <Badge className="bg-blue-100 text-blue-800">Active</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {attendanceRecords.length === 0 && (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <h3 className="text-lg font-semibold text-gray-800">No attendance records</h3>
                  <p className="text-gray-600">Start by clocking in to create your first record</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="salary" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <DollarSign className="h-5 w-5" />
                <span>Salary Information</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {currentSalary ? (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <Label className="text-sm font-medium text-gray-600">Current Base Salary</Label>
                      <div className="text-2xl font-bold text-green-600">
                        {formatCurrency(currentSalary.base_salary)}
                      </div>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-gray-600">Effective Date</Label>
                      <div className="font-semibold">
                        {currentSalary.effective_date.toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <DollarSign className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <h3 className="text-lg font-semibold text-gray-800">No salary information</h3>
                  <p className="text-gray-600">Contact HR to set up your salary information</p>
                </div>
              )}

              {salaryHistory.length > 0 && (
                <div className="mt-6">
                  <h4 className="text-lg font-semibold mb-4">Salary History</h4>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Effective Date</TableHead>
                        <TableHead>Base Salary</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {salaryHistory.map((salary: Salary) => (
                        <TableRow key={salary.id}>
                          <TableCell>{salary.effective_date.toLocaleDateString()}</TableCell>
                          <TableCell className="font-semibold">
                            {formatCurrency(salary.base_salary)}
                          </TableCell>
                          <TableCell>
                            {salary.is_current ? (
                              <Badge className="bg-green-100 text-green-800">Current</Badge>
                            ) : (
                              <Badge variant="secondary">Previous</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Label({ className, children, ...props }: { className?: string; children: React.ReactNode }) {
  return (
    <label className={`text-sm font-medium ${className}`} {...props}>
      {children}
    </label>
  );
}