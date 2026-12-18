import type { Metadata } from "next";
import { Summarizer } from "@/components/summarizer";

export const instant = false;

export const metadata: Metadata = { title: "Note summarizer · StudyMate" };

export default function SummarizePage() {
  return <Summarizer />;
}
