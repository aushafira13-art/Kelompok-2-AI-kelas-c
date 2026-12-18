import type { Metadata } from "next";
import { QuizRunner } from "@/components/quiz";

export const instant = false;

export const metadata: Metadata = { title: "Quiz · StudyMate" };

export default function QuizPage() {
  return <QuizRunner />;
}
