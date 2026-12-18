import type { Metadata } from "next";
import { Planner } from "@/components/planner";

export const instant = false;

export const metadata: Metadata = { title: "Study planner · StudyMate" };

export default function PlannerPage() {
  return <Planner />;
}
