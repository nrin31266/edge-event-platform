import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it } from "vitest";
import app from "../../src/worker";

const createdUserIds: string[] = [];

afterEach(async () => {
  for (const userId of createdUserIds.splice(0)) {
    await env.DB.prepare("DELETE FROM accounts WHERE user_id = ?")
      .bind(userId)
      .run();
    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId).run();
  }
});

describe("OpenAPI documentation", () => {
  it("describes the secure session cookie name for an HTTPS auth environment", async () => {
    const response = await app.request(
      "https://example.test/api/openapi.json",
      {},
      {
        ...env,
        BETTER_AUTH_URL:
          "https://edge-event-platform-production.nrin31266.workers.dev",
      },
    );
    await expect(response.json()).resolves.toMatchObject({
      components: {
        securitySchemes: {
          sessionCookie: { name: "__Secure-better-auth.session_token" },
        },
      },
    });
  });

  it("describes request fields, all success bodies and distinct auth/app error contracts", async () => {
    const response = await exports.default.fetch(
      "https://example.test/api/openapi.json",
    );
    const spec = (await response.json()) as {
      paths: Record<
        string,
        Record<
          string,
          {
            requestBody?: { content: Record<string, { schema?: object }> };
            responses: Record<
              string,
              { content?: Record<string, { schema?: object }> }
            >;
          }
        >
      >;
      components: {
        schemas: Record<
          string,
          { required?: string[]; properties?: Record<string, object> }
        >;
      };
    };
    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const operation of Object.values(methods)) {
        if (operation.requestBody)
          expect(
            operation.requestBody.content["application/json"].schema,
            path,
          ).toBeDefined();
        for (const [status, result] of Object.entries(operation.responses)) {
          if (status === "204") expect(result.content).toBeUndefined();
          else
            expect(
              result.content?.["application/json"]?.schema,
              `${path} ${status}`,
            ).toBeDefined();
          if (Number(status) >= 400)
            expect(result.content?.["application/json"]?.schema).toEqual({
              $ref: path.startsWith("/api/auth/")
                ? "#/components/schemas/AuthError"
                : "#/components/schemas/ApiErrorResponse",
            });
        }
      }
    }
    expect(spec.components.schemas.CreateEventInput.required).toEqual(
      expect.arrayContaining([
        "title",
        "location",
        "startTime",
        "endTime",
        "maxCapacity",
      ]),
    );
    expect(
      spec.components.schemas.CreateEventInput.properties?.title,
    ).toMatchObject({
      type: "string",
      minLength: 3,
      maxLength: 100,
      description: expect.any(String),
    });
    expect(spec.components.schemas.UpdateEventInput.required ?? []).toEqual([]);
    expect(spec.components.schemas.CheckinInput.required).toEqual(
      expect.arrayContaining(["eventId", "rawToken"]),
    );
    expect(
      spec.paths["/api/auth/sign-in/email"].post.responses["401"].content?.[
        "application/json"
      ].schema,
    ).toEqual({ $ref: "#/components/schemas/AuthError" });
  });

  it("groups every operation under one declared functional tag", async () => {
    const response = await exports.default.fetch(
      "https://example.test/api/openapi.json",
    );
    const document = (await response.json()) as {
      tags?: { name: string }[];
      paths: Record<string, Record<string, { tags?: string[] }>>;
    };
    const groups = {
      Health: ["/api/", "/api/health/db"],
      Auth: [
        "/api/auth/sign-in/email",
        "/api/auth/sign-out",
        "/api/auth/get-session",
      ],
      Events: ["/api/events", "/api/events/{slug}"],
      Registrations: [
        "/api/events/{id}/register",
        "/api/events/{id}/cancel-registration",
      ],
      Tickets: ["/api/tickets/{ticketCode}"],
      "Check-in": ["/api/check-in"],
      "Admin Events": [
        "/api/admin/events",
        "/api/admin/events/{id}",
        "/api/admin/events/{id}/registrations",
        "/api/admin/events/{id}/analytics",
      ],
      "Admin Staff": ["/api/admin/staff"],
      Bootstrap: ["/api/internal/bootstrap-admin"],
    };
    expect(document.tags?.map((tag) => tag.name)).toEqual(Object.keys(groups));
    for (const [tag, paths] of Object.entries(groups)) {
      for (const path of paths) {
        for (const operation of Object.values(document.paths[path]))
          expect(operation.tags, path).toEqual([tag]);
      }
    }
    for (const methods of Object.values(document.paths)) {
      for (const operation of Object.values(methods)) {
        expect(operation.tags).toHaveLength(1);
        expect(Object.keys(groups)).toContain(operation.tags?.[0]);
      }
    }
  });

  it("declares bootstrap header authentication independently from session credentials", async () => {
    const response = await exports.default.fetch(
      "https://example.test/api/openapi.json",
    );
    await expect(response.json()).resolves.toMatchObject({
      paths: {
        "/api/internal/bootstrap-admin": {
          post: { security: [{ bootstrapToken: [] }] },
        },
      },
      components: {
        securitySchemes: {
          bootstrapToken: {
            type: "apiKey",
            in: "header",
            name: "X-Bootstrap-Token",
          },
        },
      },
    });
  });

  it("documents admin creation status codes and supported list queries", async () => {
    const response = await exports.default.fetch(
      "https://example.test/api/openapi.json",
    );
    await expect(response.json()).resolves.toMatchObject({
      paths: {
        "/api/admin/events": {
          post: { responses: { "201": { description: expect.any(String) } } },
          get: {
            parameters: expect.arrayContaining([
              expect.objectContaining({
                name: "status",
                in: "query",
                schema: {
                  type: "string",
                  default: "all",
                  enum: [
                    "all",
                    "draft",
                    "published",
                    "completed",
                    "cancelled",
                    "deleted",
                  ],
                },
              }),
              expect.objectContaining({
                name: "page",
                in: "query",
                schema: { type: "integer", minimum: 1, default: 1 },
              }),
              expect.objectContaining({
                name: "limit",
                in: "query",
                schema: {
                  type: "integer",
                  minimum: 1,
                  maximum: 50,
                  default: 10,
                },
              }),
            ]),
          },
        },
        "/api/admin/staff": {
          post: { responses: { "201": { description: expect.any(String) } } },
        },
        "/api/admin/events/{id}/registrations": {
          get: {
            parameters: expect.arrayContaining([
              expect.objectContaining({
                name: "page",
                in: "query",
                schema: { type: "integer", minimum: 1, default: 1 },
              }),
              expect.objectContaining({
                name: "limit",
                in: "query",
                schema: {
                  type: "integer",
                  minimum: 1,
                  maximum: 100,
                  default: 20,
                },
              }),
            ]),
          },
        },
      },
    });
  });

  it("documents distinct registration and ticket-claim response contracts", async () => {
    const response = await exports.default.fetch(
      "https://example.test/api/openapi.json",
    );
    await expect(response.json()).resolves.toMatchObject({
      paths: {
        "/api/events/{id}/register": {
          post: {
            responses: {
              "201": {
                content: {
                  "application/json": {
                    schema: { $ref: "#/components/schemas/RegistrationData" },
                  },
                },
              },
            },
          },
        },
        "/api/tickets/{ticketCode}": {
          get: {
            responses: {
              "200": {
                content: {
                  "application/json": {
                    schema: { $ref: "#/components/schemas/TicketClaimData" },
                  },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          RegistrationData: {
            required: expect.arrayContaining([
              "registrationId",
              "rawToken",
              "claimUrl",
            ]),
            properties: {
              rawToken: { type: "string" },
              claimUrl: { type: "string" },
            },
          },
          TicketClaimData: {
            required: expect.arrayContaining([
              "qrToken",
              "event",
              "status",
              "checkedInAt",
            ]),
            properties: {
              qrToken: { type: "string" },
              checkedInAt: { type: "integer", nullable: true },
              event: {
                required: expect.arrayContaining([
                  "location",
                  "startTime",
                  "endTime",
                ]),
              },
            },
          },
        },
      },
    });
  });

  it("declares every path placeholder so Swagger can substitute real IDs", async () => {
    const response = await exports.default.fetch(
      "https://example.test/api/openapi.json",
    );
    const document = (await response.json()) as {
      paths: Record<
        string,
        Record<
          string,
          {
            parameters?: { name: string; in: string; required?: boolean }[];
          }
        >
      >;
    };
    const missing: string[] = [];
    for (const [path, operations] of Object.entries(document.paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        for (const placeholder of path.matchAll(/\{([^}]+)\}/g)) {
          if (
            !operation.parameters?.some(
              (parameter) =>
                parameter.name === placeholder[1] &&
                parameter.in === "path" &&
                parameter.required === true,
            )
          ) {
            missing.push(`${method.toUpperCase()} ${path}: ${placeholder[1]}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("serves an OpenAPI document and Swagger UI", async () => {
    const [
      documentResponse,
      docsResponse,
      docsSlashResponse,
      rootDocsResponse,
    ] = await Promise.all([
      exports.default.fetch("https://example.test/api/openapi.json"),
      exports.default.fetch("https://example.test/api/docs"),
      exports.default.fetch("https://example.test/api/docs/"),
      exports.default.fetch("https://example.test/docs"),
    ]);

    expect(documentResponse.status).toBe(200);
    await expect(documentResponse.json()).resolves.toMatchObject({
      openapi: "3.0.3",
      paths: expect.objectContaining({
        "/api/events": expect.any(Object),
        "/api/check-in": expect.any(Object),
        "/api/admin/events": expect.any(Object),
        "/api/auth/sign-in/email": expect.any(Object),
      }),
      components: {
        securitySchemes: expect.objectContaining({
          bearerAuth: expect.any(Object),
          sessionCookie: expect.any(Object),
        }),
      },
    });
    expect(docsResponse.status).toBe(200);
    await expect(docsResponse.text()).resolves.toContain("SwaggerUI");
    expect(docsSlashResponse.status).toBe(200);
    await expect(docsSlashResponse.text()).resolves.toContain("SwaggerUI");
    expect(rootDocsResponse.status).toBe(200);
    await expect(rootDocsResponse.text()).resolves.toContain("SwaggerUI");
  });
});

describe("bootstrap admin", () => {
  it("removes the new user and credentials when admin promotion fails, allowing retry", async () => {
    const email = `bootstrap-fault-${crypto.randomUUID().slice(0, 8)}@example.test`;
    const request = () =>
      exports.default.fetch(
        "https://example.test/api/internal/bootstrap-admin",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Bootstrap-Token": "test-bootstrap-token",
          },
          body: JSON.stringify({
            name: "Fault Bootstrap",
            email,
            password: "StrongBootstrapPassword!123",
          }),
        },
      );
    const counts = () =>
      env.DB.prepare(`SELECT
      (SELECT count(*) FROM accounts) AS accounts,
      (SELECT count(*) FROM sessions) AS sessions`).first();
    const before = await counts();
    await env.DB.prepare(`CREATE TRIGGER fail_bootstrap_promotion
      BEFORE UPDATE OF role ON users WHEN NEW.role = 'admin'
      BEGIN SELECT RAISE(ABORT, 'injected promotion failure'); END`).run();
    try {
      const response = await request();
      expect(response.status).toBe(500);
      expect(
        await env.DB.prepare("SELECT id FROM users WHERE email = ?")
          .bind(email)
          .first(),
      ).toBeNull();
      expect(await counts()).toEqual(before);
    } finally {
      await env.DB.prepare("DROP TRIGGER fail_bootstrap_promotion").run();
      const leftover = await env.DB.prepare(
        "SELECT id FROM users WHERE email = ?",
      )
        .bind(email)
        .first<{ id: string }>();
      if (leftover) createdUserIds.push(leftover.id);
    }
    const retry = await request();
    const body = (await retry.json()) as { id?: string };
    if (body.id) createdUserIds.push(body.id);
    expect(retry.status).toBe(201);
  });

  it("allows only one admin when bootstrap requests race", async () => {
    const bootstrap = (email: string) =>
      exports.default.fetch(
        "https://example.test/api/internal/bootstrap-admin",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Bootstrap-Token": "test-bootstrap-token",
          },
          body: JSON.stringify({
            name: "Concurrent Bootstrap Admin",
            email,
            password: "StrongBootstrapPassword!123",
          }),
        },
      );

    const [first, second] = await Promise.all([
      bootstrap(`admin-a-${crypto.randomUUID().slice(0, 8)}@example.test`),
      bootstrap(`admin-b-${crypto.randomUUID().slice(0, 8)}@example.test`),
    ]);
    const admins = await env.DB.prepare(
      "SELECT id FROM users WHERE role = 'admin'",
    ).all<{ id: string }>();

    expect(
      [first.status, second.status].filter((status) => status === 201),
    ).toHaveLength(1);
    expect(
      [first.status, second.status].filter((status) => status === 409),
    ).toHaveLength(1);
    expect(admins.results).toHaveLength(1);
    for (const admin of admins.results) createdUserIds.push(admin.id);
  });

  it("requires its bootstrap token, creates one admin through Better Auth, then closes", async () => {
    const payload = {
      name: "Initial Production Admin",
      email: `admin-${crypto.randomUUID().slice(0, 8)}@example.test`,
      password: "StrongBootstrapPassword!123",
    };

    const request = (token?: string) =>
      exports.default.fetch(
        "https://example.test/api/internal/bootstrap-admin",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { "X-Bootstrap-Token": token } : {}),
          },
          body: JSON.stringify(payload),
        },
      );

    const [missingToken, wrongToken] = await Promise.all([
      request(),
      request("wrong-token"),
    ]);
    const createdResponse = await request("test-bootstrap-token");
    const created = (await createdResponse.json()) as {
      id?: string;
    };
    const userId = created.id;

    expect(missingToken.status).toBe(403);
    expect(wrongToken.status).toBe(403);
    expect(createdResponse.status).toBe(201);
    expect(userId).toBeDefined();
    if (!userId) {
      throw new Error("Expected bootstrap response to contain the user ID");
    }
    createdUserIds.push(userId);

    const user = await env.DB.prepare("SELECT role FROM users WHERE id = ?")
      .bind(userId)
      .first<{ role: string }>();
    const account = await env.DB.prepare(
      "SELECT password FROM accounts WHERE user_id = ?",
    )
      .bind(userId)
      .first<{ password: string | null }>();
    const repeatResponse = await request("test-bootstrap-token");

    expect(user).toEqual({ role: "admin" });
    expect(account?.password).not.toBe(payload.password);
    expect(repeatResponse.status).toBe(409);
  });
});
