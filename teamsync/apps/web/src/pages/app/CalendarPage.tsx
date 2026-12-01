import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Clock, Loader2, MapPin, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-context";
import { useWorkspaceContext } from "@/features/workspaces/context";
import {
  useAvailability,
  useCreateMeeting,
  useDeleteMeeting,
  useMeetings,
  useSaveAvailability,
  useTasks,
  type MeetingInput,
} from "@/features/workspaces/product-queries";
import type { Meeting } from "@/lib/api";
import { cn } from "@/lib/utils";

const dayMs = 24 * 60 * 60 * 1000;

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function startOfGrid(date: Date) {
  const first = startOfMonth(date);
  const offset = (first.getDay() + 6) % 7; // Monday-first grid
  return new Date(first.getTime() - offset * dayMs);
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function CalendarPage() {
  const { t, i18n } = useTranslation();
  const { workspace, members } = useWorkspaceContext();
  const { session } = useAuth();
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [creating, setCreating] = useState(false);
  const [openMeeting, setOpenMeeting] = useState<Meeting | null>(null);

  const range = useMemo(() => {
    const from = startOfGrid(cursor);
    const to = new Date(from.getTime() + 42 * dayMs);
    return { from: from.toISOString(), to: to.toISOString() };
  }, [cursor]);

  const { data: meetingsData, isLoading: meetingsLoading } = useMeetings(workspace.id, range);
  const { data: tasksData } = useTasks(workspace.id);
  const deleteMeeting = useDeleteMeeting(workspace.id);

  const deadlines = (tasksData?.tasks ?? []).filter((task) => task.due_date);
  const meetings = meetingsData?.meetings ?? [];
  const days = Array.from({ length: 42 }, (_, index) => new Date(startOfGrid(cursor).getTime() + index * dayMs));

  const monthLabel = new Intl.DateTimeFormat(i18n.language, { month: "long", year: "numeric" }).format(cursor);
  const weekdayLabels = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

  function eventsFor(day: Date) {
    return {
      meetings: meetings.filter((meeting) => sameDay(new Date(meeting.starts_at), day)),
      tasks: deadlines.filter((task) => sameDay(new Date(`${task.due_date}T00:00:00`), day)),
    };
  }

  async function removeMeeting(meeting: Meeting) {
    try {
      await deleteMeeting.mutateAsync(meeting.id);
      toast.success(t("app.calendar.delete"));
      setOpenMeeting(null);
    } catch {
      toast.error(t("app.errors.actionFailed"));
    }
  }

  const selectedEvents = selectedDay ? eventsFor(selectedDay) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">{t("app.calendar.title")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("app.calendar.subtitle")}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label={t("app.calendar.prev")} onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>
          <span className="min-w-40 text-center text-sm font-semibold text-ink">{monthLabel}</span>
          <Button variant="ghost" size="icon" aria-label={t("app.calendar.next")} onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(startOfMonth(new Date()))}>
            {t("app.calendar.today")}
          </Button>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            {t("app.calendar.newMeeting")}
          </Button>
        </div>
      </div>

      <div className="rounded-3xl border border-line bg-surface p-3 shadow-soft sm:p-4">
        <div className="grid grid-cols-7 gap-1 pb-2 text-center text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
          {weekdayLabels.map((day) => (
            <span key={day}>{t(`app.calendar.weekdays.${day}`)}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const events = eventsFor(day);
            const inMonth = day.getMonth() === cursor.getMonth();
            const isToday = sameDay(day, new Date());
            const total = events.meetings.length + events.tasks.length;
            return (
              <button
                key={day.toISOString()}
                type="button"
                onClick={() => setSelectedDay(day)}
                aria-label={`${day.toLocaleDateString(i18n.language, { dateStyle: "long" })} · ${t("app.calendar.dayDetails", { count: total })}`}
                className={cn(
                  "flex min-h-20 flex-col gap-1 rounded-2xl border border-transparent p-1.5 text-left transition-colors hover:border-primary-200 hover:bg-primary-50/60",
                  !inMonth && "opacity-40",
                  isToday && "border-primary-300 bg-primary-50/50",
                )}
              >
                <span className={cn("text-xs font-semibold", isToday ? "text-primary-700" : "text-ink-soft")}>
                  {day.getDate()}
                </span>
                <span className="flex flex-col gap-0.5">
                  {events.meetings.slice(0, 2).map((meeting) => (
                    <span key={meeting.id} className="truncate rounded-md bg-lavender-soft px-1 py-0.5 text-[10px] font-medium text-primary-700">
                      {meeting.title}
                    </span>
                  ))}
                  {events.tasks.slice(0, 2).map((task) => (
                    <span key={task.id} className="truncate rounded-md bg-peach-soft px-1 py-0.5 text-[10px] font-medium text-amber-700">
                      {task.title}
                    </span>
                  ))}
                  {total > 4 ? <span className="text-[10px] text-ink-muted">+{total - 4}</span> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-lavender" aria-hidden="true" />
          {t("app.calendar.meetings")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-peach" aria-hidden="true" />
          {t("app.calendar.deadlines")}
        </span>
      </div>

      {meetingsLoading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {t("app.actions.loading")}
        </p>
      ) : null}

      <Dialog
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        title={selectedDay ? selectedDay.toLocaleDateString(i18n.language, { dateStyle: "full" }) : ""}
      >
        {selectedEvents && selectedEvents.meetings.length + selectedEvents.tasks.length > 0 ? (
          <ul className="space-y-2">
            {selectedEvents.meetings.map((meeting) => (
              <li key={meeting.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDay(null);
                    setOpenMeeting(meeting);
                  }}
                  className="w-full rounded-2xl border border-line bg-surface p-3 text-left hover:border-primary-300"
                >
                  <p className="text-sm font-semibold text-ink">{meeting.title}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3" aria-hidden="true" />
                      {new Date(meeting.starts_at).toLocaleTimeString(i18n.language, { timeStyle: "short" })} –{" "}
                      {new Date(meeting.ends_at).toLocaleTimeString(i18n.language, { timeStyle: "short" })}
                    </span>
                    {meeting.location ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" aria-hidden="true" />
                        {meeting.location}
                      </span>
                    ) : null}
                  </p>
                </button>
              </li>
            ))}
            {selectedEvents.tasks.map((task) => (
              <li key={task.id} className="rounded-2xl bg-peach-soft px-3 py-2">
                <p className="text-sm font-medium text-ink">{task.title}</p>
                <p className="text-xs text-amber-700">{t("app.calendar.deadlines")}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">{t("app.calendar.emptyDay")}</p>
        )}
      </Dialog>

      <MeetingDialog
        key={creating ? "new" : "closed"}
        open={creating}
        workspaceId={workspace.id}
        onClose={() => setCreating(false)}
      />

      <Dialog
        open={Boolean(openMeeting)}
        onClose={() => setOpenMeeting(null)}
        title={openMeeting?.title ?? ""}
        description={openMeeting?.description}
        footer={
          openMeeting ? (
            <div className="flex justify-end">
              <Button variant="ghost" onClick={() => removeMeeting(openMeeting)} disabled={deleteMeeting.isPending}>
                <Trash2 className="size-4 text-rose-500" aria-hidden="true" />
                {t("app.calendar.delete")}
              </Button>
            </div>
          ) : null
        }
      >
        {openMeeting ? (
          <div className="space-y-4">
            <dl className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-ink-soft">
                <Clock className="size-4 text-ink-muted" aria-hidden="true" />
                {new Date(openMeeting.starts_at).toLocaleString(i18n.language, { dateStyle: "medium", timeStyle: "short" })} –{" "}
                {new Date(openMeeting.ends_at).toLocaleTimeString(i18n.language, { timeStyle: "short" })}
              </div>
              {openMeeting.location ? (
                <div className="flex items-center gap-2 text-ink-soft">
                  <MapPin className="size-4 text-ink-muted" aria-hidden="true" />
                  {openMeeting.location}
                </div>
              ) : null}
              <div className="flex items-center gap-2 text-ink-soft">
                <Users className="size-4 text-ink-muted" aria-hidden="true" />
                {t(`app.calendar.statuses.${openMeeting.status}`)} · {members.length}
              </div>
            </dl>
            <AvailabilitySection meetingId={openMeeting.id} userId={session?.user.id ?? ""} />
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

function AvailabilitySection({ meetingId, userId }: { meetingId: string; userId: string }) {
  const { t } = useTranslation();
  const { data, isLoading } = useAvailability(meetingId);
  const save = useSaveAvailability(meetingId);
  const slots = data?.availability ?? [];
  const mine = slots.find((slot) => slot.user_id === userId);

  async function mark(available: boolean) {
    const meetingSlot = slots[0]?.slot;
    if (!meetingSlot) return;
    try {
      await save.mutateAsync([{ slot: meetingSlot, available }]);
      toast.success(t("app.calendar.availability.saved"));
    } catch {
      toast.error(t("app.errors.actionFailed"));
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-canvas/70 p-4">
      <h3 className="font-display text-sm font-semibold text-ink">{t("app.calendar.availability.title")}</h3>
      <p className="mt-1 text-xs text-ink-muted">{t("app.calendar.availability.body")}</p>

      {isLoading ? (
        <p className="mt-2 text-xs text-ink-muted">{t("app.actions.loading")}</p>
      ) : slots.length === 0 ? (
        <p className="mt-2 text-xs text-ink-muted">{t("app.calendar.availability.empty")}</p>
      ) : (
        <ul className="mt-3 space-y-1.5 text-xs">
          {slots.map((slot) => (
            <li key={slot.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface px-2.5 py-1.5">
              <span className="truncate text-ink-soft">{slot.member?.full_name ?? slot.user_id.slice(0, 8)}</span>
              <span className={slot.available ? "text-emerald-700" : "text-rose-600"}>
                {slot.available ? t("app.calendar.availability.available") : t("app.calendar.availability.unavailable")}
              </span>
            </li>
          ))}
        </ul>
      )}

      {slots.length > 0 ? (
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant={mine?.available ? "primary" : "outline"} onClick={() => mark(true)} disabled={save.isPending}>
            {t("app.calendar.availability.available")}
          </Button>
          <Button size="sm" variant={mine && !mine.available ? "primary" : "outline"} onClick={() => mark(false)} disabled={save.isPending}>
            {t("app.calendar.availability.unavailable")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function MeetingDialog({
  open,
  workspaceId,
  onClose,
}: {
  open: boolean;
  workspaceId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const create = useCreateMeeting(workspaceId);
  const [form, setForm] = useState<MeetingInput>({
    title: "",
    description: "",
    location: "",
    starts_at: "",
    ends_at: "",
  });

  const valid =
    form.title.trim().length >= 2 && Boolean(form.starts_at) && Boolean(form.ends_at) && form.ends_at > form.starts_at;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    try {
      await create.mutateAsync({
        ...form,
        starts_at: new Date(form.starts_at).toISOString(),
        ends_at: new Date(form.ends_at).toISOString(),
      });
      toast.success(t("app.calendar.create"));
      onClose();
    } catch {
      toast.error(t("app.errors.saveFailed"));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("app.calendar.newMeeting")}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t("app.common.cancel")}
          </Button>
          <Button type="submit" form="meeting-form" disabled={!valid || create.isPending}>
            {create.isPending ? t("app.common.saving") : t("app.calendar.create")}
          </Button>
        </div>
      }
    >
      <form id="meeting-form" className="space-y-4" onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="meeting-title">{t("app.calendar.meetingTitle")}</Label>
          <Input
            id="meeting-title"
            required
            minLength={2}
            maxLength={120}
            placeholder={t("app.calendar.meetingTitlePlaceholder")}
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="meeting-start">{t("app.calendar.start")}</Label>
            <Input
              id="meeting-start"
              type="datetime-local"
              required
              value={form.starts_at}
              onChange={(event) => setForm({ ...form, starts_at: event.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="meeting-end">{t("app.calendar.end")}</Label>
            <Input
              id="meeting-end"
              type="datetime-local"
              required
              min={form.starts_at || undefined}
              value={form.ends_at}
              onChange={(event) => setForm({ ...form, ends_at: event.target.value })}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="meeting-location">{t("app.calendar.location")}</Label>
          <Input
            id="meeting-location"
            placeholder={t("app.calendar.locationPlaceholder")}
            value={form.location}
            onChange={(event) => setForm({ ...form, location: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="meeting-description">{t("app.calendar.description")}</Label>
          <Textarea
            id="meeting-description"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </div>
        <Select
          aria-label={t("app.calendar.statuses.proposed")}
          value={form.status ?? "proposed"}
          onChange={(event) => setForm({ ...form, status: event.target.value as Meeting["status"] })}
        >
          <option value="proposed">{t("app.calendar.statuses.proposed")}</option>
          <option value="confirmed">{t("app.calendar.statuses.confirmed")}</option>
        </Select>
      </form>
    </Dialog>
  );
}
