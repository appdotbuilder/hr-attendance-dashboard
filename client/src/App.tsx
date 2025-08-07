import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Clock, Users, Building, DollarSign } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { User, Employee } from '../../server/src/schema';

// Import components
import { LoginForm } from '@/components/LoginForm';
import { EmployeeManagement } from '@/components/EmployeeManagement';
import { DepartmentManagement } from '@/components/DepartmentManagement';
import { SalaryManagement } from '@/components/SalaryManagement';
import { AttendanceManagement } from '@/components/AttendanceManagement';
import { EmployeeDashboard } from '@/components/EmployeeDashboard';

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load current user on app start
  const loadCurrentUser = useCallback(async () => {
    try {
      const user = await trpc.auth.getCurrentUser.query();
      setCurrentUser(user);
      
      // If user is an employee, also load their employee record
      if (user.role === 'employee' && user.employee_id) {
        const employee = await trpc.employees.getById.query({ id: user.employee_id });
        setCurrentEmployee(employee);
      }
    } catch (error) {
      console.error('Failed to load current user:', error);
      setCurrentUser(null);
      setCurrentEmployee(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrentUser();
  }, [loadCurrentUser]);

  const handleLogin = async (user: User) => {
    setCurrentUser(user);
    if (user.role === 'employee' && user.employee_id) {
      try {
        const employee = await trpc.employees.getById.query({ id: user.employee_id });
        setCurrentEmployee(employee);
      } catch (error) {
        console.error('Failed to load employee data:', error);
      }
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCurrentEmployee(null);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-gray-800">
              🏢 HR & Attendance System
            </CardTitle>
            <CardDescription>
              Please sign in to access your dashboard
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm onLogin={handleLogin} />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Employee view
  if (currentUser.role === 'employee') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <header className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Users className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <h1 className="text-xl font-semibold text-gray-800">
                    Welcome back, {currentEmployee?.first_name || 'Employee'}! 👋
                  </h1>
                  <p className="text-sm text-gray-600">
                    {currentEmployee?.role} • {currentEmployee?.employee_id}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Badge variant="secondary" className="bg-green-100 text-green-800">
                  Employee
                </Badge>
                <Button variant="outline" onClick={handleLogout}>
                  Logout
                </Button>
              </div>
            </div>
          </div>
        </header>
        
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <EmployeeDashboard 
            currentUser={currentUser} 
            currentEmployee={currentEmployee} 
          />
        </main>
      </div>
    );
  }

  // Admin view
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-indigo-100 rounded-lg">
                <Building className="h-6 w-6 text-indigo-600" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-800">
                  HR Administration Dashboard 🚀
                </h1>
                <p className="text-sm text-gray-600">
                  Manage employees, departments, and attendance
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Badge className="bg-indigo-100 text-indigo-800">
                Administrator
              </Badge>
              <Button variant="outline" onClick={handleLogout}>
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs defaultValue="employees" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 bg-white shadow-sm">
            <TabsTrigger value="employees" className="flex items-center space-x-2">
              <Users className="h-4 w-4" />
              <span>Employees</span>
            </TabsTrigger>
            <TabsTrigger value="departments" className="flex items-center space-x-2">
              <Building className="h-4 w-4" />
              <span>Departments</span>
            </TabsTrigger>
            <TabsTrigger value="salaries" className="flex items-center space-x-2">
              <DollarSign className="h-4 w-4" />
              <span>Salaries</span>
            </TabsTrigger>
            <TabsTrigger value="attendance" className="flex items-center space-x-2">
              <Clock className="h-4 w-4" />
              <span>Attendance</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="employees" className="space-y-4">
            <EmployeeManagement />
          </TabsContent>

          <TabsContent value="departments" className="space-y-4">
            <DepartmentManagement />
          </TabsContent>

          <TabsContent value="salaries" className="space-y-4">
            <SalaryManagement />
          </TabsContent>

          <TabsContent value="attendance" className="space-y-4">
            <AttendanceManagement />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

export default App;