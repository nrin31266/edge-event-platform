import { Hono } from "hono";
import { eventRoutes } from "./routes/events";
import { registrationRoutes } from "./routes/registrations";
import { ticketRoutes } from "./routes/tickets";
import { checkinRoutes } from "./routes/checkin";
import { adminRoutes } from "./routes/admin";
import { createAuth } from "./auth";
import { swaggerUI } from "@hono/swagger-ui";
import { openApiSpec } from "./openapi";
import { bootstrapRoutes } from "./routes/bootstrap";
import type { AppEnv } from "./types";

const app = new Hono<AppEnv>();

// Baseline health check (giữ nguyên cho giao diện template)
app.get("/api/", (c) => c.json({ name: "Cloudflare" }));

// Endpoint kiểm tra kết nối D1
app.get("/api/health/db", async (c) => {
  try {
    const result = await c.env.DB.prepare("SELECT 1 AS is_alive").first();
    return c.json({ status: "healthy", d1: result });
  } catch {
    console.error(JSON.stringify({ event: "d1_health_check_failed" }));
    return c.json(
      { status: "unhealthy", error: "Database health check failed" },
      500,
    );
  }
});
app.get("/api/openapi.json", (c) => c.json(openApiSpec));
const swaggerHandler = swaggerUI({ url: "/api/openapi.json" });
app.get("/api/docs", swaggerHandler);
app.get("/api/docs/*", swaggerHandler);
app.get("/docs", swaggerHandler);

// Better Auth Handler cho toàn bộ /api/auth/* (sign-in, sign-out, session, v.v.)
app.post("/api/auth/sign-up/email", (c) =>
  c.json({ success: false, error: "Public sign-up is disabled" }, 403),
);

app.all("/api/auth/*", async (c) => {
  const auth = createAuth(c.env);
  return auth.handler(c.req.raw);
});

// Mount các router nghiệp vụ
app.route("/api/admin", adminRoutes);
app.route("/api/events", eventRoutes);
app.route("/api/events", registrationRoutes);
app.route("/api/tickets", ticketRoutes);
app.route("/api/check-in", checkinRoutes);
app.route("/api/internal", bootstrapRoutes);

export default app;
