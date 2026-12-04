import { ListTodo } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function TasksPage() {
  await requireRole(["administrator", "manager", "supervisor"]);
  return (
    <FeaturePage
      title="Tasks"
      description="Assignments and follow-up work for your workspace."
      icon={ListTodo}
      status="No task records are available yet."
    />
  );
}
