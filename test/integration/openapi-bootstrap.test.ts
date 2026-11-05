import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it } from "vitest";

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
                    schema: {
                      properties: {
                        data: { $ref: "#/components/schemas/RegistrationData" },
                      },
                    },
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
                    schema: {
                      properties: {
                        data: { $ref: "#/components/schemas/TicketClaimData" },
                      },
                    },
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
      name: "Initial Staging Admin",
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
      data?: { id?: string };
    };
    const userId = created.data?.id;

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
