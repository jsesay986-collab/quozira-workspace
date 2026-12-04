import { ListTodo } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function TasksPage() {
  await requireUser();
  return (
    <FeaturePage
      title="Tasks"
      description="Assignments and follow-up work for your workspace."
      icon={ListTodo}
      status="No task records are available yet."
    />
  );
}
