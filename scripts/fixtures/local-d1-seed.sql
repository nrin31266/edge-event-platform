-- Development-only local D1 fixture data.
-- Never move this file into drizzle/ or apply it to a remote database.

INSERT INTO users (id, name, email, email_verified, image, role, created_at, updated_at)
VALUES
  ('usr_admin_01', 'Local Admin', 'admin@example.com', 1, NULL, 'admin', 1794680000000, 1794680000000),
  ('usr_staff_01', 'Local Staff', 'staff@example.com', 1, NULL, 'staff', 1794680000000, 1794680000000)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  email = excluded.email,
  role = excluded.role,
  updated_at = excluded.updated_at;

INSERT INTO accounts (id, user_id, account_id, provider_id, password, created_at, updated_at)
VALUES
  ('acc_admin_01', 'usr_admin_01', 'usr_admin_01', 'credential', '8b6096e6f42250bb3c5f6d6725428b75:e7e7812a3f65afb3c9fc57ee3bb37d19abfc08de35b829681d0842687d8dcc25334dc93c0fabf14e1d3f74678a485d350693f43be86cf7e207398c231ef62e59', 1794680000000, 1794680000000),
  ('acc_staff_01', 'usr_staff_01', 'usr_staff_01', 'credential', '02ae7734863ecf171a6c37b49c2c67e1:bf4d0c348430204120ef4efd581fe9b165d80d4bf1d0a74a573fa275231b0bd0f6d71e2650c1628185c9835c4ff7cc88969a94e5b8bfc2ccedb487c22fb22e9a', 1794680000000, 1794680000000)
ON CONFLICT(id) DO UPDATE SET
  password = excluded.password,
  updated_at = excluded.updated_at;

INSERT INTO sessions (id, user_id, token, expires_at, created_at, updated_at)
VALUES
  ('ssn_admin_01', 'usr_admin_01', 'token_admin_test', 2000000000000, 1794680000000, 1794680000000),
  ('ssn_staff_01', 'usr_staff_01', 'token_staff_test', 2000000000000, 1794680000000, 1794680000000)
ON CONFLICT(id) DO UPDATE SET
  token = excluded.token,
  expires_at = excluded.expires_at,
  updated_at = excluded.updated_at;

INSERT INTO events (id, title, slug, description, location, start_time, end_time, max_capacity, current_registrations, status, created_by, created_at, updated_at)
VALUES
  ('evt_cloud_2026', 'Cloud Computing Summit 2026', 'cloud-summit-2026', 'Local development event for registration tests.', 'Hall A', 1794686400000, 1794700800000, 200, 0, 'published', 'usr_admin_01', 1794680000000, 1794680000000)
ON CONFLICT(id) DO UPDATE SET
  title = excluded.title,
  slug = excluded.slug,
  status = excluded.status,
  updated_at = excluded.updated_at;
