import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Plus, Edit, Trash2, Mail, Phone, Calendar, User } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { Employee, Department, CreateEmployeeInput, UpdateEmployeeInput } from '../../../server/src/schema';

export function EmployeeManagement() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<'create' | 'edit'>('create');

  const [formData, setFormData] = useState<CreateEmployeeInput>({
    employee_id: '',
    first_name: '',
    last_name: '',
    email: '',
    phone: null,
    address: null,
    department_id: 0,
    role: '',
    hire_date: new Date()
  });

  const loadEmployees = useCallback(async () => {
    try {
      const result = await trpc.employees.getAll.query();
      setEmployees(result);
    } catch (error) {
      console.error('Failed to load employees:', error);
    }
  }, []);

  const loadDepartments = useCallback(async () => {
    try {
      const result = await trpc.departments.getAll.query();
      setDepartments(result);
    } catch (error) {
      console.error('Failed to load departments:', error);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
    loadDepartments();
  }, [loadEmployees, loadDepartments]);

  const resetForm = () => {
    setFormData({
      employee_id: '',
      first_name: '',
      last_name: '',
      email: '',
      phone: null,
      address: null,
      department_id: 0,
      role: '',
      hire_date: new Date()
    });
  };

  const handleCreateEmployee = () => {
    setDialogMode('create');
    resetForm();
    setIsDialogOpen(true);
  };

  const handleEditEmployee = (employee: Employee) => {
    setDialogMode('edit');
    setSelectedEmployee(employee);
    setFormData({
      employee_id: employee.employee_id,
      first_name: employee.first_name,
      last_name: employee.last_name,
      email: employee.email,
      phone: employee.phone,
      address: employee.address,
      department_id: employee.department_id,
      role: employee.role,
      hire_date: employee.hire_date
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (dialogMode === 'create') {
        const newEmployee = await trpc.employees.create.mutate(formData);
        setEmployees((prev: Employee[]) => [...prev, newEmployee]);
      } else if (selectedEmployee) {
        const updateData: UpdateEmployeeInput = {
          id: selectedEmployee.id,
          ...formData
        };
        const updatedEmployee = await trpc.employees.update.mutate(updateData);
        setEmployees((prev: Employee[]) =>
          prev.map((emp: Employee) => emp.id === updatedEmployee.id ? updatedEmployee : emp)
        );
      }
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      console.error('Failed to save employee:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteEmployee = async (employee: Employee) => {
    try {
      await trpc.employees.delete.mutate({ id: employee.id });
      setEmployees((prev: Employee[]) => prev.filter((emp: Employee) => emp.id !== employee.id));
    } catch (error) {
      console.error('Failed to delete employee:', error);
    }
  };

  const getDepartmentName = (departmentId: number) => {
    const department = departments.find((dept: Department) => dept.id === departmentId);
    return department?.name || 'Unknown Department';
  };

  const handleFormChange = (field: keyof CreateEmployeeInput, value: any) => {
    setFormData((prev: CreateEmployeeInput) => ({
      ...prev,
      [field]: value
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Employee Management 👥</h2>
          <p className="text-gray-600">Manage employee records and information</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleCreateEmployee} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Employee
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {dialogMode === 'create' ? 'Add New Employee' : 'Edit Employee'}
              </DialogTitle>
              <DialogDescription>
                {dialogMode === 'create' 
                  ? 'Enter the employee information below'
                  : 'Update the employee information below'
                }
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="employee_id">Employee ID</Label>
                  <Input
                    id="employee_id"
                    placeholder="EMP001"
                    value={formData.employee_id}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      handleFormChange('employee_id', e.target.value)
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <Input
                    id="role"
                    placeholder="Software Developer"
                    value={formData.role}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      handleFormChange('role', e.target.value)
                    }
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="first_name">First Name</Label>
                  <Input
                    id="first_name"
                    placeholder="John"
                    value={formData.first_name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      handleFormChange('first_name', e.target.value)
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="last_name">Last Name</Label>
                  <Input
                    id="last_name"
                    placeholder="Doe"
                    value={formData.last_name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      handleFormChange('last_name', e.target.value)
                    }
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="john.doe@company.com"
                  value={formData.email}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    handleFormChange('email', e.target.value)
                  }
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    placeholder="+1 (555) 123-4567"
                    value={formData.phone || ''}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      handleFormChange('phone', e.target.value || null)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="hire_date">Hire Date</Label>
                  <Input
                    id="hire_date"
                    type="date"
                    value={formData.hire_date.toISOString().split('T')[0]}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      handleFormChange('hire_date', new Date(e.target.value))
                    }
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="department_id">Department</Label>
                <Select
                  value={formData.department_id.toString()}
                  onValueChange={(value) => handleFormChange('department_id', parseInt(value))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept: Department) => (
                      <SelectItem key={dept.id} value={dept.id.toString()}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input
                  id="address"
                  placeholder="123 Main St, City, State"
                  value={formData.address || ''}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    handleFormChange('address', e.target.value || null)
                  }
                />
              </div>

              <div className="flex space-x-2 pt-4">
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? 'Saving...' : dialogMode === 'create' ? 'Create Employee' : 'Update Employee'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {employees.map((employee: Employee) => (
          <Card key={employee.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-lg">
                    {employee.first_name} {employee.last_name}
                  </CardTitle>
                  <CardDescription className="flex items-center space-x-2 mt-1">
                    <User className="h-3 w-3" />
                    <span>{employee.employee_id}</span>
                  </CardDescription>
                </div>
                <Badge variant={employee.is_active ? "default" : "secondary"}>
                  {employee.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2 text-sm">
                <div className="flex items-center space-x-2 text-gray-600">
                  <Mail className="h-3 w-3" />
                  <span>{employee.email}</span>
                </div>
                {employee.phone && (
                  <div className="flex items-center space-x-2 text-gray-600">
                    <Phone className="h-3 w-3" />
                    <span>{employee.phone}</span>
                  </div>
                )}
                <div className="flex items-center space-x-2 text-gray-600">
                  <Calendar className="h-3 w-3" />
                  <span>Hired: {employee.hire_date.toLocaleDateString()}</span>
                </div>
              </div>

              <div className="pt-2 border-t">
                <div className="text-sm">
                  <div className="font-medium">{employee.role}</div>
                  <div className="text-gray-600">{getDepartmentName(employee.department_id)}</div>
                </div>
              </div>

              <div className="flex space-x-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEditEmployee(employee)}
                  className="flex-1"
                >
                  <Edit className="h-3 w-3 mr-1" />
                  Edit
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700">
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete Employee</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to delete {employee.first_name} {employee.last_name}? 
                        This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction 
                        onClick={() => handleDeleteEmployee(employee)}
                        className="bg-red-600 hover:bg-red-700"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {employees.length === 0 && (
        <Card className="text-center py-12">
          <CardContent>
            <div className="space-y-4">
              <div className="text-6xl">👥</div>
              <div>
                <h3 className="text-lg font-semibold text-gray-800">No employees yet</h3>
                <p className="text-gray-600">Get started by adding your first employee</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}