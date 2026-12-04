import { Building2 } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function DepartmentsPage() {
  const { supabase } = await requireRole(["administrator", "manager"]);
  const { data: departments, error } = await supabase
    .from("departments")
    .select("id, name, description")
    .order("name");

  if (error) {
    return (
      <FeaturePage
        title="Departments & Teams"
        description="Organisation structure and reporting groups."
        icon={Building2}
        status={`Department records could not be loaded: ${error.message}`}
      />
    );
  }

  if (!departments?.length) {
    return (
      <FeaturePage
        title="Departments & Teams"
        description="Organisation structure and reporting groups."
        icon={Building2}
        status="No departments have been created yet."
      />
    );
  }

  return (
    <div>
      <p className="text-sm font-semibold text-[#087f71]">Management</p>
      <h1 className="mt-1 text-2xl font-bold text-[#102a43]">Departments & Teams</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {departments.map((department) => (
          <section key={department.id} className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
            <h2 className="font-bold text-[#102a43]">{department.name}</h2>
            <p className="mt-2 text-sm text-[#627d98]">{department.description || "No description provided."}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
