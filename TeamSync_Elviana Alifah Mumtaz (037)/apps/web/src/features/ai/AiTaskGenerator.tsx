import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCreateTask } from "@/features/workspaces/product-queries";
import { ApiError, apiFetch, type TaskPriority } from "@/lib/api";

type Suggestion = {
  title: string;
  description: string;
  priority: TaskPriority;
  due_date: string | null;
  estimated_hours: number | null;
};

const priorities: TaskPriority[] = ["low", "medium", "high", "urgent"];

export function AiTaskGenerator({
  workspaceId,
  projectId,
  open,
  onClose,
}: {
  workspaceId: string;
  projectId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const create = useCreateTask(workspaceId, projectId);
  const [prompt, setPrompt] = useState("");
  const [count, setCount] = useState(5);
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    if (prompt.trim().length < 10) return;
    setLoading(true);
    setError(null);
    setSuggestions(null);
    try {
      const result = await apiFetch<{ tasks: Suggestion[] }>("/api/ai/tasks", {
        method: "POST",
        body: JSON.stringify({ workspace_id: workspaceId, project_id: projectId, prompt: prompt.trim(), count }),
      });
      setSuggestions(result.tasks);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t("app.ai.genericError"));
    } finally {
      setLoading(false);
    }
  }

  async function saveAll() {
    if (!suggestions) return;
    setSaving(true);
    let created = 0;
    for (const suggestion of suggestions) {
      try {
        await create.mutateAsync({
          title: suggestion.title,
          description: suggestion.description,
          priority: suggestion.priority,
          status: "todo",
          due_date: suggestion.due_date,
          estimated_hours: suggestion.estimated_hours,
        });
        created += 1;
      } catch {
        break;
      }
    }
    setSaving(false);
    if (created > 0) {
      toast.success(t("app.ai.created", { count: created }));
      setSuggestions(null);
      setPrompt("");
      onClose();
    } else {
      setError(t("app.errors.saveFailed"));
    }
  }

  function patchSuggestion(index: number, patch: Partial<Suggestion>) {
    setSuggestions((current) =>
      current ? current.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)) : current,
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={t("app.ai.tasks.title")}
      description={t("app.ai.tasks.body")}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t("app.common.cancel")}
          </Button>
          <Button onClick={saveAll} disabled={!suggestions || suggestions.length === 0 || saving}>
            {saving ? t("app.common.saving") : t("app.ai.tasks.save", { count: suggestions?.length ?? 0 })}
          </Button>
        </div>
      }
    >
      <form className="space-y-3" onSubmit={generate}>
        <Textarea
          rows={3}
          required
          minLength={10}
          maxLength={2000}
          placeholder={t("app.ai.tasks.placeholder")}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          aria-label={t("app.ai.tasks.placeholder")}
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-medium text-ink-muted" htmlFor="ai-count">
            {t("app.ai.tasks.count")}
          </label>
          <Select
            id="ai-count"
            className="h-9 w-auto"
            value={String(count)}
            onChange={(event) => setCount(Number(event.target.value))}
          >
            {[3, 5, 8, 10].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
          <Button type="submit" size="sm" className="ml-auto" disabled={loading || prompt.trim().length < 10}>
            {loading ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="size-4" aria-hidden="true" />
            )}
            {loading ? t("app.ai.tasks.generating") : t("app.ai.tasks.generate")}
          </Button>
        </div>
      </form>

      {error ? (
        <p role="alert" className="mt-3 rounded-2xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      {suggestions ? (
        <ul className="mt-4 space-y-2">
          {suggestions.map((suggestion, index) => (
            <li key={`${suggestion.title}-${index}`} className="rounded-2xl border border-line bg-surface p-3">
              <div className="flex items-start gap-2">
                <Input
                  value={suggestion.title}
                  onChange={(event) => patchSuggestion(index, { title: event.target.value })}
                  aria-label={t("app.board.task.title")}
                  className="h-9 flex-1"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("app.common.delete")}
                  onClick={() =>
                    setSuggestions((current) => (current ? current.filter((_, i) => i !== index) : current))
                  }
                >
                  <Trash2 className="size-4 text-rose-500" aria-hidden="true" />
                </Button>
              </div>
              {suggestion.description ? (
                <p className="mt-1.5 text-xs text-ink-muted">{suggestion.description}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Select
                  className="h-8 w-auto text-xs"
                  value={suggestion.priority}
                  onChange={(event) => patchSuggestion(index, { priority: event.target.value as TaskPriority })}
                  aria-label={t("app.board.task.priority")}
                >
                  {priorities.map((value) => (
                    <option key={value} value={value}>
                      {t(`app.board.priorities.${value}`)}
                    </option>
                  ))}
                </Select>
                <Input
                  type="date"
                  className="h-8 w-auto text-xs"
                  value={suggestion.due_date ?? ""}
                  onChange={(event) => patchSuggestion(index, { due_date: event.target.value || null })}
                  aria-label={t("app.board.task.dueDate")}
                />
                {suggestion.estimated_hours !== null ? (
                  <span className="text-xs text-ink-muted">{suggestion.estimated_hours}h</span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </Dialog>
  );
}
