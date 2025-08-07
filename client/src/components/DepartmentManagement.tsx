import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Plus, Edit, Trash2, Building } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { Department, CreateDepartmentInput, UpdateDepartmentInput } from '../../../server/src/schema';

export function DepartmentManagement() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<'create' | 'edit'>('create');

  const [formData, setFormData] = useState<CreateDepartmentInput>({
    name: '',
    description: null
  });

  const loadDepartments = useCallback(async () => {
    try {
      const result = await trpc.departments.getAll.query();
      setDepartments(result);
    } catch (error) {
      console.error('Failed to load departments:', error);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const resetForm = () => {
    setFormData({
      name: '',
      description: null
    });
  };

  const handleCreateDepartment = () => {
    setDialogMode('create');
    resetForm();
    setIsDialogOpen(true);
  };

  const handleEditDepartment = (department: Department) => {
    setDialogMode('edit');
    setSelectedDepartment(department);
    setFormData({
      name: department.name,
      description: department.description
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (dialogMode === 'create') {
        const newDepartment = await trpc.departments.create.mutate(formData);
        setDepartments((prev: Department[]) => [...prev, newDepartment]);
      } else if (selectedDepartment) {
        const updateData: UpdateDepartmentInput = {
          id: selectedDepartment.id,
          ...formData
        };
        const updatedDepartment = await trpc.departments.update.mutate(updateData);
        setDepartments((prev: Department[]) =>
          prev.map((dept: Department) => dept.id === updatedDepartment.id ? updatedDepartment : dept)
        );
      }
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      console.error('Failed to save department:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteDepartment = async (department: Department) => {
    try {
      await trpc.departments.delete.mutate({ id: department.id });
      setDepartments((prev: Department[]) => prev.filter((dept: Department) => dept.id !== department.id));
    } catch (error) {
      console.error('Failed to delete department:', error);
    }
  };

  const handleFormChange = (field: keyof CreateDepartmentInput, value: string) => {
    setFormData((prev: CreateDepartmentInput) => ({
      ...prev,
      [field]: value || null
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Department Management 🏢</h2>
          <p className="text-gray-600">Manage company departments and organizational structure</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleCreateDepartment} className="bg-indigo-600 hover:bg-indigo-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Department
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {dialogMode === 'create' ? 'Add New Department' : 'Edit Department'}
              </DialogTitle>
              <DialogDescription>
                {dialogMode === 'create' 
                  ? 'Create a new department for your organization'
                  : 'Update the department information'
                }
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Department Name</Label>
                <Input
                  id="name"
                  placeholder="Human Resources"
                  value={formData.name}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    handleFormChange('name', e.target.value)
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Department description (optional)"
                  value={formData.description || ''}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    handleFormChange('description', e.target.value)
                  }
                  rows={3}
                />
              </div>

              <div className="flex space-x-2 pt-4">
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? 'Saving...' : dialogMode === 'create' ? 'Create Department' : 'Update Department'}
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
        {departments.map((department: Department) => (
          <Card key={department.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-indigo-100 rounded-lg">
                    <Building className="h-5 w-5 text-indigo-600" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{department.name}</CardTitle>
                    <CardDescription className="text-xs">
                      Created {department.created_at.toLocaleDateString()}
                    </CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {department.description && (
                <div className="text-sm text-gray-600">
                  {department.description}
                </div>
              )}

              <div className="flex space-x-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEditDepartment(department)}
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
                      <AlertDialogTitle>Delete Department</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to delete the {department.name} department? 
                        This action cannot be undone and may affect employee records.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction 
                        onClick={() => handleDeleteDepartment(department)}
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

      {departments.length === 0 && (
        <Card className="text-center py-12">
          <CardContent>
            <div className="space-y-4">
              <div className="text-6xl">🏢</div>
              <div>
                <h3 className="text-lg font-semibold text-gray-800">No departments yet</h3>
                <p className="text-gray-600">Create your first department to get started</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}