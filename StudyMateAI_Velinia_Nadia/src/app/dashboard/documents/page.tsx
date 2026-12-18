import { DocumentLibrary } from "@/components/document-picker";
import { PageHeader } from "@/components/ui";

export const instant = false;

export default function DocumentsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Document library"
        subtitle="Upload lecture notes and past papers once, then reuse them in the summarizer, flashcards, quiz and chat."
        badge="PDF · TXT · MD · 4 MB"
      />
      <DocumentLibrary />
    </div>
  );
}
