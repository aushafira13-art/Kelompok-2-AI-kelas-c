import type { Metadata } from "next";
import { Flashcards } from "@/components/flashcards";

export const instant = false;

export const metadata: Metadata = { title: "Flashcards · StudyMate" };

export default function FlashcardsPage() {
  return <Flashcards />;
}
