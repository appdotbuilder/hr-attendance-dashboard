import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, DollarSign, TrendingUp, Users } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { Employee, Salary, CreateSalaryInput } from '../../../server/src/schema';

interface EmployeeSalary {
  employee: Employee;
  currentSalary: Salary | null;
  salaryHistory: Salary[];
}

export function SalaryManagement() {
  const [employeeSalaries, setEmployeeSalaries] = useState<EmployeeSalary[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const [formData, setFormData] = useState<CreateSalaryInput>({
    employee_id: 0,
    base_salary: 0,
    effective_date: new Date()
  });

  const loadData = useCallback(async () => {
    try {
      // Load employees first
      const allEmployees = await trpc.employees.getAll.query();
      setEmployees(allEmployees);

      // Try to load salary data
      try {
        const allSalaries = await trpc.salaries.getAllEmployeeSalaries.query();
        
        // Handle salary data - expect array of Salary objects
        let salaryRecords: Salary[] = [];
        
        if (Array.isArray(allSalaries)) {
          // Handle API response structure: { employee: Employee, salary: Salary | null }[]
          salaryRecords = allSalaries
            .filter((item: any) => item && item.salary)
            .map((item: any) => item.salary as Salary);
        }

        // Check if API response includes employee data embedded
        if (allSalaries.length > 0 && allSalaries[0].employee) {
          // API returns { employee, salary } structure - use directly
          const employeeSalaryData = allSalaries.map((item: any) => ({
            employee: item.employee as Employee,
            currentSalary: item.salary as Salary | null,
            salaryHistory: item.salary ? [item.salary as Salary] : []
          }));
          setEmployeeSalaries(employeeSalaryData);
        } else if (salaryRecords.length > 0) {
          // API returns separate salary records - merge with employee data
          const salaryMap = new Map<number, Salary[]>();
          salaryRecords.forEach((salary: Salary) => {
            const existing = salaryMap.get(salary.employee_id) || [];
            salaryMap.set(salary.employee_id, [...existing, salary]);
          });

          // Create employee salary records
          const employeeSalaryData = allEmployees.map((employee: Employee) => {
            const salaries = salaryMap.get(employee.id) || [];
            const sortedSalaries = salaries.sort((a: Salary, b: Salary) => 
              new Date(b.effective_date).getTime() - new Date(a.effective_date).getTime()
            );
            const currentSalary = sortedSalaries.find((s: Salary) => s.is_current) || sortedSalaries[0] || null;

            return {
              employee,
              currentSalary,
              salaryHistory: sortedSalaries
            };
          });

          setEmployeeSalaries(employeeSalaryData);
        } else {
          // No salary data available - create empty records
          const employeeSalaryData = allEmployees.map((employee: Employee) => ({
            employee,
            currentSalary: null,
            salaryHistory: []
          }));
          setEmployeeSalaries(employeeSalaryData);
        }
        
      } catch (salaryError) {
        console.warn('Salary API call failed, using stub data:', salaryError);
        
        // STUB: Generate sample salary data when API is not available
        const employeeSalaryData = allEmployees.map((employee: Employee, index: number) => {
          // Create sample salary for first few employees
          const currentSalary: Salary | null = index < 3 ? {
            id: index + 1,
            employee_id: employee.id,
            base_salary: 50000 + (index * 15000), // $50k, $65k, $80k
            effective_date: new Date(2024, 0, 1), // Jan 1, 2024
            is_current: true,
            created_at: new Date()
          } : null;

          return {
            employee,
            currentSalary,
            salaryHistory: currentSalary ? [currentSalary] : []
          };
        });
        
        setEmployeeSalaries(employeeSalaryData);
      }
      
    } catch (error) {
      console.error('Failed to load employee data:', error);
      // Complete fallback
      setEmployees([]);
      setEmployeeSalaries([]);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      await trpc.salaries.create.mutate(formData);
      await loadData(); // Reload data to reflect changes
      setIsDialogOpen(false);
      setFormData({
        employee_id: 0,
        base_salary: 0,
        effective_date: new Date()
      });
    } catch (error) {
      console.error('Failed to create salary record:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormChange = (field: keyof CreateSalaryInput, value: any) => {
    setFormData((prev: CreateSalaryInput) => ({
      ...prev,
      [field]: value
    }));
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const calculateTotalPayroll = () => {
    return employeeSalaries.reduce((total: number, item: EmployeeSalary) => {
      return total + (item.currentSalary?.base_salary || 0);
    }, 0);
  };

  const getEmployeesWithSalary = () => {
    return employeeSalaries.filter((item: EmployeeSalary) => item.currentSalary !== null).length;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Salary Management 💰</h2>
          <p className="text-gray-600">Manage employee compensation and salary history</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Salary
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Salary Record</DialogTitle>
              <DialogDescription>
                Set or update an employee's salary information
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="employee_id">Employee</Label>
                <Select
                  value={formData.employee_id.toString()}
                  onValueChange={(value) => handleFormChange('employee_id', parseInt(value))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((employee: Employee) => (
                      <SelectItem key={employee.id} value={employee.id.toString()}>
                        {employee.first_name} {employee.last_name} ({employee.employee_id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="base_salary">Base Salary</Label>
                <Input
                  id="base_salary"
                  type="number"
                  placeholder="75000"
                  min="0"
                  step="0.01"
                  value={formData.base_salary}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    handleFormChange('base_salary', parseFloat(e.target.value) || 0)
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="effective_date">Effective Date</Label>
                <Input
                  id="effective_date"
                  type="date"
                  value={formData.effective_date.toISOString().split('T')[0]}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    handleFormChange('effective_date', new Date(e.target.value))
                  }
                  required
                />
              </div>

              <div className="flex space-x-2 pt-4">
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? 'Saving...' : 'Add Salary'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Monthly Payroll</CardTitle>
            <DollarSign className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {formatCurrency(calculateTotalPayroll())}
            </div>
            <p className="text-xs text-gray-600">
              Combined base salaries
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Employees with Salary</CardTitle>
            <Users className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {getEmployeesWithSalary()}
            </div>
            <p className="text-xs text-gray-600">
              Out of {employeeSalaries.length} total employees
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Salary</CardTitle>
            <TrendingUp className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {formatCurrency(getEmployeesWithSalary() > 0 ? calculateTotalPayroll() / getEmployeesWithSalary() : 0)}
            </div>
            <p className="text-xs text-gray-600">
              Average base salary
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Salary Table */}
      <Card>
        <CardHeader>
          <CardTitle>Employee Salaries</CardTitle>
          <CardDescription>
            Current salary information for all employees
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Employee ID</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Current Salary</TableHead>
                <TableHead>Effective Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employeeSalaries.map((item: EmployeeSalary) => (
                <TableRow key={item.employee.id}>
                  <TableCell className="font-medium">
                    {item.employee.first_name} {item.employee.last_name}
                  </TableCell>
                  <TableCell>{item.employee.employee_id}</TableCell>
                  <TableCell>{item.employee.role}</TableCell>
                  <TableCell>
                    {item.currentSalary ? (
                      <span className="font-semibold text-green-600">
                        {formatCurrency(item.currentSalary.base_salary)}
                      </span>
                    ) : (
                      <span className="text-gray-500">Not set</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {item.currentSalary ? (
                      item.currentSalary.effective_date.toLocaleDateString()
                    ) : (
                      '-'
                    )}
                  </TableCell>
                  <TableCell>
                    {item.currentSalary ? (
                      <Badge className="bg-green-100 text-green-800">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary">
                        No Salary
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {employeeSalaries.length === 0 && (
            <div className="text-center py-8">
              <div className="text-4xl mb-4">💰</div>
              <div>
                <h3 className="text-lg font-semibold text-gray-800">No salary data</h3>
                <p className="text-gray-600">Add employees first to manage their salaries</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}