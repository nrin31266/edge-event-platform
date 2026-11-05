const errorResponses = Object.fromEntries(
  [400, 401, 403, 404, 409, 500].map((status) => [
    String(status),
    {
      description: "Error response",
      content: {
        "application/json": {
          example: { success: false, error: "Human-readable error message" },
        },
      },
    },
  ]),
);

const jsonRequest = (example: Record<string, unknown>) => ({
  required: true,
  content: { "application/json": { example } },
});

const eventIdParameter = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string" },
} as const;

const dataResponse = (
  description: string,
  schema: "RegistrationData" | "TicketClaimData",
) => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        required: ["success", "data"],
        properties: {
          success: { type: "boolean", enum: [true] },
          message: { type: "string" },
          data: { $ref: `#/components/schemas/${schema}` },
        },
      },
    },
  },
});

const protectedOperation = (summary: string, requestBody?: object) => ({
  summary,
  security: [{ bearerAuth: [] }, { sessionCookie: [] }],
  ...(requestBody ? { requestBody } : {}),
  responses: { "200": { description: "Success" }, ...errorResponses },
});

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Edge Event Platform API",
    version: "1.0.0",
    description:
      "Event registration, opaque QR ticket claim, staff check-in, and attendance analytics.",
  },
  paths: {
    "/api/": {
      get: {
        summary: "Worker health",
        responses: { "200": { description: "OK" } },
      },
    },
    "/api/health/db": {
      get: {
        summary: "D1 health",
        responses: { "200": { description: "OK" }, ...errorResponses },
      },
    },
    "/api/events": {
      get: {
        summary: "List published events",
        parameters: [
          {
            name: "page",
            in: "query",
            schema: { type: "integer", minimum: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 50 },
          },
        ],
        responses: {
          "200": { description: "Published events" },
          ...errorResponses,
        },
      },
    },
    "/api/events/{slug}": {
      get: {
        summary: "Get published event",
        parameters: [
          {
            name: "slug",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Event" }, ...errorResponses },
      },
    },
    "/api/events/{id}/register": {
      post: {
        summary: "Register attendee",
        parameters: [eventIdParameter],
        requestBody: jsonRequest({
          attendeeName: "Nguyen Van A",
          attendeeEmail: "attendee@example.test",
          attendeePhone: "+84901234567",
        }),
        responses: {
          "201": dataResponse("Ticket created", "RegistrationData"),
          ...errorResponses,
        },
      },
    },
    "/api/events/{id}/cancel-registration": {
      post: {
        summary: "Cancel registration",
        parameters: [eventIdParameter],
        requestBody: jsonRequest({
          attendeeEmail: "attendee@example.test",
          ticketCode: "EVT-ABC123",
        }),
        responses: { "200": { description: "Cancelled" }, ...errorResponses },
      },
    },
    "/api/tickets/{ticketCode}": {
      get: {
        summary: "Claim ticket with opaque token",
        parameters: [
          {
            name: "ticketCode",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
          {
            name: "token",
            in: "query",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": dataResponse("Ticket", "TicketClaimData"),
          ...errorResponses,
        },
      },
    },
    "/api/check-in": {
      post: protectedOperation(
        "Check in a ticket",
        jsonRequest({ eventId: "evt_123", rawToken: "tkn_opaque" }),
      ),
    },
    "/api/admin/events": {
      get: protectedOperation("List all events"),
      post: protectedOperation(
        "Create event",
        jsonRequest({
          title: "Event",
          slug: "event",
          location: "Hanoi",
          startTime: 1800000000000,
          endTime: 1800003600000,
          maxCapacity: 100,
        }),
      ),
    },
    "/api/admin/events/{id}": {
      get: {
        ...protectedOperation("Get event"),
        parameters: [eventIdParameter],
      },
      patch: {
        ...protectedOperation(
          "Update event",
          jsonRequest({ status: "published" }),
        ),
        parameters: [eventIdParameter],
      },
    },
    "/api/admin/events/{id}/registrations": {
      get: {
        ...protectedOperation("List registrations"),
        parameters: [eventIdParameter],
      },
    },
    "/api/admin/events/{id}/analytics": {
      get: {
        ...protectedOperation("Get attendance analytics"),
        parameters: [eventIdParameter],
      },
    },
    "/api/admin/staff": {
      get: protectedOperation("List staff"),
      post: protectedOperation(
        "Create staff",
        jsonRequest({
          name: "Staff",
          email: "staff@example.test",
          password: "StrongPassword!123",
        }),
      ),
    },
    "/api/auth/sign-in/email": {
      post: {
        summary: "Better Auth email sign-in",
        requestBody: jsonRequest({
          email: "staff@example.test",
          password: "StrongPassword!123",
        }),
        responses: {
          "200": { description: "Session created" },
          ...errorResponses,
        },
      },
    },
    "/api/auth/sign-out": { post: protectedOperation("Sign out") },
    "/api/auth/get-session": { get: protectedOperation("Get session") },
    "/api/internal/bootstrap-admin": {
      post: {
        summary: "Create first staging admin",
        description:
          "One-time bootstrap. Requires X-Bootstrap-Token and is unavailable once an admin exists.",
        requestBody: jsonRequest({
          name: "Initial Admin",
          email: "admin@example.test",
          password: "StrongPassword!123",
        }),
        responses: {
          "201": { description: "Admin created" },
          ...errorResponses,
        },
      },
    },
  },
  components: {
    schemas: {
      RegistrationData: {
        type: "object",
        required: [
          "registrationId",
          "ticketCode",
          "rawToken",
          "claimUrl",
          "attendeeName",
          "attendeeEmail",
          "eventTitle",
          "startTime",
        ],
        properties: {
          registrationId: { type: "string" },
          ticketCode: { type: "string" },
          rawToken: { type: "string" },
          claimUrl: { type: "string", format: "uri" },
          attendeeName: { type: "string" },
          attendeeEmail: { type: "string", format: "email" },
          eventTitle: { type: "string" },
          startTime: { type: "integer", format: "int64" },
        },
      },
      TicketClaimData: {
        type: "object",
        required: [
          "id",
          "ticketCode",
          "attendeeName",
          "attendeeEmail",
          "status",
          "checkedInAt",
          "createdAt",
          "event",
          "qrToken",
        ],
        properties: {
          id: { type: "string" },
          ticketCode: { type: "string" },
          attendeeName: { type: "string" },
          attendeeEmail: { type: "string", format: "email" },
          status: {
            type: "string",
            enum: ["confirmed", "checked_in", "cancelled"],
          },
          checkedInAt: { type: "integer", format: "int64", nullable: true },
          createdAt: { type: "integer", format: "int64" },
          qrToken: { type: "string" },
          event: {
            type: "object",
            required: [
              "id",
              "title",
              "slug",
              "location",
              "startTime",
              "endTime",
              "status",
            ],
            properties: {
              id: { type: "string" },
              title: { type: "string" },
              slug: { type: "string" },
              location: { type: "string" },
              startTime: { type: "integer", format: "int64" },
              endTime: { type: "integer", format: "int64" },
              status: {
                type: "string",
                enum: ["draft", "published", "completed", "cancelled"],
              },
            },
          },
        },
      },
    },
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "Better Auth token",
      },
      sessionCookie: {
        type: "apiKey",
        in: "cookie",
        name: "better-auth.session_token",
      },
    },
  },
} as const;
