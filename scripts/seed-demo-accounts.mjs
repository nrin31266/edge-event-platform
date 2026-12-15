import { execFileSync } from "node:child_process";
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { hashPassword, verifyPassword } from "better-auth/crypto";

const DEMO_PASSWORD = "12345678";
const openEventsSince = Date.parse("2026-12-15T00:00:00+07:00");

const logins = ["admin", "staff1", "staff2", "staff3"];
const accounts = logins.map((login) => ({
  login,
  role: login === "admin" ? "admin" : "staff",
  name:
    login === "admin"
      ? "Quản trị viên sự kiện"
      : `Nhân viên Check-in ${login.at(-1)}`,
  userId: `demo-user-${login}`,
  credentialId: `demo-cred-${login}`,
  email: `${login}@edge-event-demo.test`,
}));
const [admin] = accounts;
const privateDirectory = join(homedir(), ".local/share/edge-event-platform");
const credentialsFile = join(privateDirectory, "ACCCOUNT.md");
const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const inList = (values) => values.map(quote).join(", ");

function writeCredentialsDoc(allUsers) {
  mkdirSync(privateDirectory, { recursive: true, mode: 0o700 });
  const rows = allUsers.map(({ login, email, role }) => {
    const displayLogin = login ?? email;
    return `| ${displayLogin} | ${email} | ${role} | ${DEMO_PASSWORD} | ${DEMO_PASSWORD} |`;
  });
  const doc = [
    "# Tài khoản trình diễn Edge Event",
    "",
    "Mở `/login`. Tài khoản demo hỗ trợ tên ngắn (`admin`, `staff1`, `staff2`, `staff3`) hoặc email đầy đủ.",
    `Tất cả tài khoản trên local và production đều dùng mật khẩu \`${DEMO_PASSWORD}\`.`,
    "",
    "| Tên đăng nhập | Email | Vai trò | Mật khẩu local | Mật khẩu production |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
  writeFileSync(credentialsFile, doc, { mode: 0o600 });
  chmodSync(credentialsFile, 0o600);
  const file = lstatSync(credentialsFile);
  if (!file.isFile() || (file.mode & 0o077) !== 0) {
    throw new Error(`Tệp tài khoản phải là tệp riêng tư: ${credentialsFile}`);
  }
}

async function seed(environment) {
  const target =
    environment === "local"
      ? ["edge-event-db", "--local"]
      : ["DB", "--config", "wrangler.json", "--env", "production", "--remote"];
  function execute(args) {
    return execFileSync(
      "pnpm",
      ["exec", "wrangler", "d1", "execute", ...target, "--json", ...args],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
  }
  function select(sql) {
    const [result] = JSON.parse(execute(["--command", sql]));
    if (!result?.success) {
      throw new Error(`Không thực thi được SQL trên D1 ${environment}.`);
    }
    return result.results;
  }

  const activeEvents = select(`SELECT id FROM events
    WHERE deleted_at IS NULL
      AND status = 'published'
      AND end_time >= ${openEventsSince}`);
  if (activeEvents.length === 0) {
    throw new Error(`Hãy seed danh mục sự kiện trên ${environment} trước.`);
  }

  const conflictingUsers = select(`SELECT id, email, role FROM users
    WHERE id IN (${inList(accounts.map((account) => account.userId))})
       OR email IN (${inList(accounts.map((account) => account.email))})`);
  for (const row of conflictingUsers) {
    if (
      !accounts.some(
        (a) =>
          a.userId === row.id && a.email === row.email && a.role === row.role,
      )
    ) {
      throw new Error(
        `Tên hoặc ID tài khoản demo bị trùng trên ${environment}.`,
      );
    }
  }

  const statements = [];
  for (const account of accounts) {
    const { userId, name, email, role } = account;
    statements.push(`INSERT INTO users (id, name, email, role, email_verified, created_at, updated_at)
      VALUES (${quote(userId)}, ${quote(name)}, ${quote(email)}, ${quote(role)}, 1, unixepoch(), unixepoch())
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        role = excluded.role,
        email_verified = 1,
        updated_at = unixepoch();`);
  }

  const existingUsers = select(
    `SELECT id, email, role FROM users ORDER BY role, id;`,
  );
  const existingCredentials = select(
    `SELECT id, user_id, account_id, provider_id FROM accounts WHERE provider_id = 'credential';`,
  );

  for (const cred of existingCredentials) {
    const hash = await hashPassword(DEMO_PASSWORD);
    statements.push(`UPDATE accounts
      SET password = ${quote(hash)}, updated_at = unixepoch()
      WHERE id = ${quote(cred.id)};`);
  }

  const usersWithCredential = new Set(
    existingCredentials.map((cred) => cred.user_id),
  );
  for (const account of accounts) {
    if (usersWithCredential.has(account.userId)) continue;
    const hash = await hashPassword(DEMO_PASSWORD);
    statements.push(`INSERT INTO accounts (id, user_id, account_id, provider_id, password, created_at, updated_at)
      SELECT ${quote(account.credentialId)}, id, id, 'credential', ${quote(hash)}, unixepoch(), unixepoch()
      FROM users WHERE id = ${quote(account.userId)}
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE user_id = users.id AND provider_id = 'credential')
      ON CONFLICT(id) DO UPDATE SET password = excluded.password, updated_at = unixepoch();`);
    usersWithCredential.add(account.userId);
  }

  for (const user of existingUsers) {
    if (usersWithCredential.has(user.id)) continue;
    const hash = await hashPassword(DEMO_PASSWORD);
    const credId = `cred-reset-${user.id}`;
    statements.push(`INSERT INTO accounts (id, user_id, account_id, provider_id, password, created_at, updated_at)
      SELECT ${quote(credId)}, id, id, 'credential', ${quote(hash)}, unixepoch(), unixepoch()
      FROM users WHERE id = ${quote(user.id)}
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE user_id = users.id AND provider_id = 'credential')
      ON CONFLICT(id) DO UPDATE SET password = excluded.password, updated_at = unixepoch();`);
  }

  statements.push("DELETE FROM sessions;");

  statements.push(`INSERT INTO event_staff (event_id, staff_id, assigned_by, assigned_at)
    SELECT events.id, staff.id, admin.id, unixepoch() * 1000
    FROM events
    JOIN users AS staff ON staff.role = 'staff'
    JOIN users AS admin ON admin.id = ${quote(admin.userId)} AND admin.role = 'admin'
    WHERE events.deleted_at IS NULL
      AND events.status = 'published'
      AND events.end_time >= ${openEventsSince}
    ON CONFLICT (event_id, staff_id) DO NOTHING;`);

  const temp = mkdtempSync(join(tmpdir(), "edge-demo-accounts-"));
  try {
    const sqlFile = join(temp, "seed.sql");
    writeFileSync(sqlFile, statements.join("\n"), { mode: 0o600 });
    // Remote file imports also print progress. Verify the saved records below.
    execute([`--file=${sqlFile}`, "--yes"]);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }

  const allUsersAfter = select(
    `SELECT id, email, role FROM users ORDER BY role, email;`,
  );
  const allCredsAfter = select(
    `SELECT id, user_id, provider_id, password FROM accounts WHERE provider_id = 'credential';`,
  );
  if (allCredsAfter.length < allUsersAfter.length) {
    throw new Error(
      `Thiếu bản ghi mật khẩu trên ${environment}: ${allCredsAfter.length}/${allUsersAfter.length}.`,
    );
  }
  for (const cred of allCredsAfter) {
    if (
      !cred.password ||
      !(await verifyPassword({
        hash: cred.password,
        password: DEMO_PASSWORD,
      }))
    ) {
      throw new Error(
        `Không xác minh được mật khẩu mới cho tài khoản ${cred.user_id} trên ${environment}.`,
      );
    }
  }

  const staffUsers = allUsersAfter.filter((u) => u.role === "staff");
  const assignments = select(`SELECT event_id, staff_id FROM event_staff
    WHERE staff_id IN (${inList(staffUsers.map((u) => u.id))})
      AND event_id IN (${inList(activeEvents.map((e) => e.id))});`);
  if (assignments.length !== staffUsers.length * activeEvents.length) {
    throw new Error(
      `Phân công staff chưa đủ trên ${environment}: ${assignments.length}/${staffUsers.length * activeEvents.length}.`,
    );
  }

  const docRows = allUsersAfter.map((u) => {
    const matched = accounts.find((a) => a.userId === u.id);
    return {
      login: matched?.login ?? null,
      email: u.email,
      role: u.role,
    };
  });
  writeCredentialsDoc(docRows);

  console.log(
    `D1 ${environment}: ${allUsersAfter.length} tài khoản đã đặt mật khẩu mới, ${assignments.length} phân công (${activeEvents.length} sự kiện mở từ 15/12).`,
  );
  console.log(`Tệp tài khoản: ${credentialsFile}`);
}

const [environment, ...rest] = process.argv.slice(2);
if (
  (environment !== "local" && environment !== "production") ||
  rest.length > 0
) {
  console.error("Cách dùng: pnpm db:seed:demo-accounts local|production");
  process.exitCode = 1;
} else {
  try {
    await seed(environment);
  } catch (error) {
    // Wrangler may print the imported SQL in an error. Keep that output private.
    console.error(
      error.stderr
        ? `Wrangler lỗi trên ${environment}. Kiểm tra quyền truy cập D1 và migration.`
        : error.message,
    );
    process.exitCode = 1;
  }
}
