-- Development-only local D1 fixture data. Password: LocalDemo!2026 (both accounts).
-- Never move this file into drizzle/ or apply it to a remote database.

INSERT INTO users (id, name, email, email_verified, image, role, created_at, updated_at)
VALUES
  ('usr_admin_01', 'Local Admin', 'admin@example.com', 1, NULL, 'admin', unixepoch(), unixepoch()),
  ('usr_staff_01', 'Local Staff', 'staff@example.com', 1, NULL, 'staff', unixepoch(), unixepoch())
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name, email = excluded.email, email_verified = 1,
  role = excluded.role, updated_at = excluded.updated_at,
  created_at = CASE WHEN users.created_at >= 100000000000
    THEN CAST(users.created_at / 1000 AS INTEGER) ELSE users.created_at END;

INSERT INTO accounts (id, user_id, account_id, provider_id, password, created_at, updated_at)
VALUES
  ('acc_admin_01', 'usr_admin_01', 'usr_admin_01', 'credential', 'df5d5e6c55c57a82c40986e4b565e080:1b53829799edafec8b589e81b0a2e805739f23daf11fd5002ac5a3b9e09834c384e3480601a1c93014b46e91d07ba47cede600680729943044c93550716ca498', unixepoch(), unixepoch()),
  ('acc_staff_01', 'usr_staff_01', 'usr_staff_01', 'credential', '4f37ef8ba9330ea2ae54791eb73f06f8:7d757fbe993c99407135d70da53d2ee08022bd72503f179c39e50e0345920d82fcdcf925ded97aa430cae11df685cf4809be6afdc15e56650016b8749c7fb9fd', unixepoch(), unixepoch())
ON CONFLICT(id) DO UPDATE SET
  password = excluded.password, updated_at = excluded.updated_at,
  created_at = CASE WHEN accounts.created_at >= 100000000000
    THEN CAST(accounts.created_at / 1000 AS INTEGER) ELSE accounts.created_at END;

-- Credential reset invalidates only the two fixture accounts' sessions.
DELETE FROM sessions WHERE user_id IN ('usr_admin_01', 'usr_staff_01');

-- Events and their counters are preserved on reseed; auth timestamps above use seconds,
-- while the event schema stores milliseconds.
INSERT INTO events (id, title, slug, description, location, start_time, end_time, max_capacity, current_registrations, status, created_by, created_at, updated_at)
VALUES
  ('evt_cloud_2026', 'Cloud Computing Summit 2026', 'cloud-summit-2026', 'Local development event for registration tests.', 'Hall A', (unixepoch() + 86400) * 1000, (unixepoch() + 93600) * 1000, 200, 0, 'published', 'usr_admin_01', unixepoch() * 1000, unixepoch() * 1000),
  ('evt_capacity_demo', 'One-place demo', 'one-place-demo', 'Register once to fill this event.', 'Hall B', (unixepoch() + 86400) * 1000, (unixepoch() + 93600) * 1000, 1, 0, 'published', 'usr_admin_01', unixepoch() * 1000, unixepoch() * 1000),
  ('evt_draft_demo', 'Draft demo', 'draft-demo', 'Visible only to admins.', 'Hall C', (unixepoch() + 86400) * 1000, (unixepoch() + 93600) * 1000, 10, 0, 'draft', 'usr_admin_01', unixepoch() * 1000, unixepoch() * 1000),
  ('evt_cancelled_demo', 'Cancelled demo', 'cancelled-demo', 'Terminal event for conflict checks.', 'Hall D', (unixepoch() - 86400) * 1000, (unixepoch() - 79200) * 1000, 10, 0, 'cancelled', 'usr_admin_01', unixepoch() * 1000, unixepoch() * 1000),
  ('evt_completed_demo', 'Completed demo', 'completed-demo', 'Terminal event for conflict checks.', 'Hall E', (unixepoch() - 86400) * 1000, (unixepoch() - 79200) * 1000, 10, 0, 'completed', 'usr_admin_01', unixepoch() * 1000, unixepoch() * 1000)
ON CONFLICT(id) DO NOTHING;

-- Fixture-only event grants; production Staff must be assigned by Admin.
INSERT INTO event_staff (event_id,staff_id,assigned_by,assigned_at)
VALUES
  ('evt_cloud_2026','usr_staff_01','usr_admin_01',unixepoch()*1000),
  ('evt_capacity_demo','usr_staff_01','usr_admin_01',unixepoch()*1000)
ON CONFLICT(event_id,staff_id) DO NOTHING;
