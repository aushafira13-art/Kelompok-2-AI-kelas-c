import type { Metadata } from "next";
import { ChatPanel } from "@/components/chat-panel";

export const instant = false;

export const metadata: Metadata = { title: "Chat tutor · StudyMate" };

export default function ChatPage() {
  return <ChatPanel />;
}
