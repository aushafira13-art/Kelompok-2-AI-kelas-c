import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import type { AppEnv } from "./env";
import { missingConfig } from "./lib/db";
import { fail } from "./lib/http";
import { requireAuth } from "./middleware/auth";
import { aiRoutes } from "./routes/ai";
import { billingRoutes, midtransWebhook } from "./routes/billing";
import { meetingRoutes } from "./routes/meetings";
import { notificationRoutes } from "./routes/notifications";
import { profileRoutes } from "./routes/profile";
import { projectRoutes } from "./routes/projects";
import { taskRoutes } from "./routes/tasks";
import { invitationRoutes, workspaceRoutes } from "./routes/workspaces";

const app = new Hono<AppEnv>();

app.use("*", logger());

app.use("/api/*", async (c, next) => {
  const origin = c.env.APP_ORIGIN || "http://127.0.0.1:5173";
  return cors({
    origin,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Authorization", "Content-Type"],
    maxAge: 86400,
  })(c, next);
});

app.get("/health", (c) => {
  const missing = missingConfig(c.env);
  return c.json({
    ok: missing.length === 0,
    service: "teamsync-api",
    environment: c.env.ENVIRONMENT ?? "development",
    missing,
  });
});

// Every API route needs Supabase configured; say exactly what is missing, never the values.
app.use("/api/*", async (c, next) => {
  const missing = missingConfig(c.env);
  if (missing.length > 0) {
    return fail(c, 503, "not_configured", "Server credentials are not configured.", { missing });
  }
  await next();
});

app.use("/api/*", requireAuth);

app.route("/api/me", profileRoutes);
app.route("/api/workspaces", workspaceRoutes);
app.route("/api/invitations", invitationRoutes);
app.route("/api/projects", projectRoutes);
app.route("/api/tasks", taskRoutes);
app.route("/api/meetings", meetingRoutes);
app.route("/api/notifications", notificationRoutes);
app.route("/api/ai", aiRoutes);
app.route("/api/billing", billingRoutes);
app.route("/webhooks/midtrans", midtransWebhook);

app.notFound((c) => fail(c, 404, "not_found", "Route not found."));

app.onError((error, c) => {
  console.error("unhandled_error", error);
  return fail(c, 500, "internal_error", "Something went wrong on our side.");
});

export default app;
