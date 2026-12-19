import type { Metadata } from "next";
import { StudyMate } from "@/components/studymate";

export const metadata: Metadata = { title: "Classic chat · StudyMate" };

export default function ClassicChatPage() {
  return <StudyMate />;
}
