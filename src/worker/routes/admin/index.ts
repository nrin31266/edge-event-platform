import { Hono } from "hono";
import { authMiddleware, requireRole } from "../../middlewares/auth";
import type { AppEnv } from "../../types";
import { assignmentRoutes } from "./assignments";
import { dashboardRoutes } from "./dashboard";
import { adminEventsRoutes } from "./events";
import { adminRegistrationsRoutes } from "./registrations";
import { adminAnalyticsRoutes } from "./analytics";
import { adminStaffRoutes } from "./staff";

export const adminRoutes = new Hono<AppEnv>();

// Register the guard before every Admin route, including future child routers.
adminRoutes.use("*", authMiddleware, requireRole(["admin"]));
adminRoutes.route("/", assignmentRoutes);
adminRoutes.route("/", dashboardRoutes);
adminRoutes.route("/", adminEventsRoutes);
adminRoutes.route("/", adminRegistrationsRoutes);
adminRoutes.route("/", adminAnalyticsRoutes);
adminRoutes.route("/", adminStaffRoutes);
