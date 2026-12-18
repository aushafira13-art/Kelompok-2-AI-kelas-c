import type { Metadata } from "next";
import { DashboardOverview } from "@/components/dashboard-overview";

export const instant = false;

export const metadata: Metadata = { title: "Dashboard · StudyMate" };

export default function DashboardPage() {
  return <DashboardOverview />;
}
