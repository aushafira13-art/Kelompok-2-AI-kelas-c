import { useOutletContext } from "react-router-dom";
import type { WorkspaceOutletContext } from "@/pages/app/WorkspaceLayout";

export function useWorkspaceContext() {
  return useOutletContext<WorkspaceOutletContext>();
}
