"use client";

import { useState } from "react";
import { redirect } from "next/navigation";
import { toast } from "sonner";
import { employees } from "@/lib/mock-data/employees";

export default function NewEmployeePage() {
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    department: "",
    designation: "",
    managerId: "",
    joiningDate: "",
    employmentType: "full-time",
    workMode: "office",
    location: "",
    bio: "",
  });

  const [isSaving, setIsSaving] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    setIsSaving(true);

    const formData = {
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      phone: form.phone || "",
      department: form.department,
      designation: form.designation,
      managerId: form.managerId || undefined,
      joiningDate: form.joiningDate || undefined,
      employmentType: form.employmentType,
      workMode: form.workMode,
      location: form.location || "",
      bio: form.bio || "",
    };

    try {
      const response = await fetch("/api/employees", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create employee");
      }

      const result = await response.json();
      setIsSaving(false);
      toast.success("Employee added successfully", {
        description: `Employee ID: ${result.employee.employeeId}`,
      });
      redirect("/admin/employees");
    } catch (error) {
      setIsSaving(false);
      toast.error("Could not create employee", {
        description: (error as Error).message || "Please try again.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6">
      <div className="bg-white rounded-xl shadow-sm overflow-hidden max-w-2xl mx-auto">
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-semibold mb-6">Add Employee</h1>

          <form onSubmit={handleSubmit} className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium mb-2">
                First name
                <span className="text-red-500">*</span>
              </label>
              <input
                name="firstName"
                value={form.firstName}
                onChange={handleChange}
                placeholder="e.g. John"
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Last name
                <span className="text-red-500">*</span>
              </label>
              <input
                name="lastName"
                value={form.lastName}
                onChange={handleChange}
                placeholder="e.g. Doe"
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Email
                <span className="text-red-500">*</span>
              </label>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="john@company.com"
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Phone
              </label>
              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Department
                <span className="text-red-500">*</span>
              </label>
              <select
                name="department"
                value={form.department}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
              >
                <option value="">Select department</option>
                <option value="Engineering">Engineering</option>
                <option value="Design">Design</option>
                <option value="Product">Product</option>
                <option value="Marketing">Marketing</option>
                <option value="People">People</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Designation
              </label>
              <input
                name="designation"
                placeholder="e.g. Software Engineer"
                value={form.designation}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Reporting manager
              </label>
              <select
                name="managerId"
                value={form.managerId}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
              >
                <option value="">Unassigned</option>
                {employees
                  .filter((emp) => emp.role === "manager" || emp.role === "admin")
                  .map((emp: { id: string; firstName: string; lastName: string; designation: string; role: string }) => (
                    <option
                      key={emp.id}
                      value={emp.id}
                    >
                      {emp.firstName} {emp.lastName} · {emp.designation}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Joining date
              </label>
              <input
                name="joiningDate"
                type="date"
                value={form.joiningDate}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Employment type
              </label>
              <select
                name="employmentType"
                value={form.employmentType}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
              >
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="contract">Contract</option>
                <option value="intern">Intern</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Work mode
              </label>
              <select
                name="workMode"
                value={form.workMode}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
              >
                <option value="office">Office</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Location
                <span className="text-red-500">*</span>
              </label>
              <input
                name="location"
                placeholder="Bengaluru / Mumbai / Remote"
                value={form.location}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2 shadow-sm focus:ring-2 focus:ring-primary-600 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Bio
              </label>
              <textarea
                name="bio"
                rows={3}
                value={form.bio}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2 shadow-sm resize-none"
                placeholder="Enter a short biography..."
              />
            </div>
          </form>

          <div className="mt-8 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => redirect("/admin/employees")}
              className="rounded-md border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-600 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={isSaving}
            >
              Create Employee
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}