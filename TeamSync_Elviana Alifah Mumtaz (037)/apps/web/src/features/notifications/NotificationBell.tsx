import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Bell, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMarkAllNotifications, useMarkNotification, useNotifications } from "@/features/workspaces/product-queries";

export function NotificationBell() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const { data } = useNotifications();
  const markOne = useMarkNotification();
  const markAll = useMarkAllNotifications();

  const notifications = data?.notifications ?? [];
  const unread = data?.unread ?? 0;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (container.current && !container.current.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function openNotification(id: string, link: string | null, readAt: string | null) {
    if (!readAt) markOne.mutate(id);
    setOpen(false);
    if (link) navigate(link);
  }

  return (
    <div className="relative" ref={container}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread > 0 ? `${t("app.notifications.title")} (${t("app.notifications.unread", { count: unread })})` : t("app.notifications.title")}
        className="relative inline-flex size-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-primary-50 hover:text-primary-700"
      >
        <Bell className="size-4.5" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute right-1 top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-primary-500 px-1 text-[10px] font-bold leading-4 text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label={t("app.notifications.title")}
          className="absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-line bg-surface shadow-lift"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line/70 px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-ink">{t("app.notifications.title")}</h2>
            {unread > 0 ? (
              <button
                type="button"
                onClick={() => markAll.mutate()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                {t("app.notifications.markAll")}
              </button>
            ) : null}
          </div>

          {notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-ink-muted">{t("app.notifications.empty")}</p>
          ) : (
            <ul className="max-h-80 divide-y divide-line/60 overflow-y-auto">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => openNotification(notification.id, notification.link, notification.read_at)}
                    className={cn(
                      "block w-full px-4 py-3 text-left transition-colors hover:bg-primary-50/60",
                      !notification.read_at && "bg-primary-50/40",
                    )}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{notification.title}</span>
                      {!notification.read_at ? (
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary-500" aria-hidden="true" />
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-soft">{notification.body}</span>
                    <span className="mt-1 block text-[11px] text-ink-muted">
                      {new Date(notification.created_at).toLocaleString(i18n.language, {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
