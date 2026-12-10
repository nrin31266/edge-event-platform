import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { hashPassword, verifyPassword } from "better-auth/crypto";

const logins = ["admin", "staff1", "staff2", "staff3"];
const accounts = logins.map((login) => ({
  login,
  role: login === "admin" ? "admin" : "staff",
  name: login === "admin" ? "Admin Demo" : `Staff Demo ${login.at(-1)}`,
  userId: `demo-user-${login}`,
  credentialId: `demo-cred-${login}`,
  email: `${login}@edge-event-demo.test`,
}));
const [admin, ...staff] = accounts;
const practiceEventIds = ["demo-vku-open-day", "demo-vku-one-seat"];
const privateDirectory = join(homedir(), ".local/share/edge-event-platform");
const credentialsFile = join(privateDirectory, "ACCCOUNT.md");
const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const inList = (values) => values.map(quote).join(", ");

function readCredentials() {
  mkdirSync(privateDirectory, { recursive: true, mode: 0o700 });
  const rows = accounts.map(({ login, email }) => {
    const password = randomBytes(18).toString("base64url");
    return `| ${login} | ${email} | Password123! | ${password} |`;
  });
  const doc = [
    "# Tài khoản trình diễn Edge Event",
    "",
    "Mở `/login`. Dùng tên ngắn sau khi bản cập nhật được deploy. Email đầy đủ cũng dùng được.",
    "Chia sẻ mật khẩu production riêng với người được phép dùng tài khoản.",
    "",
    "| Tên đăng nhập | Email | Mật khẩu local | Mật khẩu production |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
  try {
    writeFileSync(credentialsFile, doc, { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  const file = lstatSync(credentialsFile);
  if (!file.isFile() || (file.mode & 0o077) !== 0) {
    throw new Error(`Tệp tài khoản phải là tệp riêng tư: ${credentialsFile}`);
  }
  const lines = readFileSync(credentialsFile, "utf8").split("\n");
  return accounts.map(({ login, email }) => {
    const matches = lines.filter((line) => line.startsWith(`| ${login} | `));
    const [, storedLogin, storedEmail, local, production] =
      matches[0]?.split("|").map((field) => field.trim()) ?? [];
    if (
      matches.length !== 1 ||
      storedLogin !== login ||
      storedEmail !== email ||
      !local ||
      !production ||
      local.length < 8 ||
      production.length < 20 ||
      local === production
    ) {
      throw new Error(`Kiểm tra lại dòng ${login} trong ${credentialsFile}`);
    }
    return { local, production };
  });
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

  const events = select(`SELECT id FROM events WHERE deleted_at IS NULL
    AND id IN (${inList(practiceEventIds)})`);
  if (events.length !== practiceEventIds.length) {
    throw new Error(`Hãy seed danh mục sự kiện trên ${environment} trước.`);
  }
  const credentials = readCredentials();
  const users = select(`SELECT id, email, role FROM users
    WHERE id IN (${inList(accounts.map((account) => account.userId))})
    OR email IN (${inList(accounts.map((account) => account.email))})`);
  const selectCredentials = () =>
    select(`SELECT id, user_id, account_id, provider_id, password FROM accounts
      WHERE id IN (${inList(accounts.map((account) => account.credentialId))})
      OR (provider_id = 'credential' AND user_id IN (${inList(accounts.map((account) => account.userId))}))`);
  const existing = selectCredentials();
  for (const row of users) {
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
  function credentialMatches(account, row) {
    return (
      row.id === account.credentialId &&
      row.user_id === account.userId &&
      row.account_id === account.userId &&
      row.provider_id === "credential"
    );
  }
  for (const row of existing) {
    const index = accounts.findIndex((account) =>
      credentialMatches(account, row),
    );
    if (
      index === -1 ||
      !row.password ||
      !(await verifyPassword({
        hash: row.password,
        password: credentials[index][environment],
      }))
    ) {
      throw new Error(
        `Thông tin đăng nhập demo trên ${environment} khác tệp tài khoản hiện tại.`,
      );
    }
  }

  const statements = [];
  for (const [index, account] of accounts.entries()) {
    const { userId, name, email, role, credentialId } = account;
    statements.push(`INSERT INTO users (id, name, email, role, email_verified, created_at, updated_at)
      VALUES (${quote(userId)}, ${quote(name)}, ${quote(email)}, ${quote(role)}, 1, unixepoch(), unixepoch())
      ON CONFLICT DO NOTHING;`);
    if (existing.some((row) => credentialMatches(account, row))) continue;
    const hash = await hashPassword(credentials[index][environment]);
    statements.push(`INSERT INTO accounts (id, user_id, account_id, provider_id, password, created_at, updated_at)
      SELECT ${quote(credentialId)}, id, id, 'credential', ${quote(hash)}, unixepoch(), unixepoch()
      FROM users WHERE id = ${quote(userId)} AND email = ${quote(email)} AND role = ${quote(role)}
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE user_id = users.id AND provider_id = 'credential')
      ON CONFLICT DO NOTHING;`);
  }
  for (const member of staff) {
    statements.push(`INSERT INTO event_staff (event_id, staff_id, assigned_by, assigned_at)
      SELECT events.id, staff.id, admin.id, unixepoch() * 1000
      FROM events
      JOIN users AS staff ON staff.id = ${quote(member.userId)} AND staff.email = ${quote(member.email)} AND staff.role = 'staff'
      JOIN users AS admin ON admin.id = ${quote(admin.userId)} AND admin.email = ${quote(admin.email)} AND admin.role = 'admin'
      WHERE events.deleted_at IS NULL AND events.id IN (${inList(practiceEventIds)})
      ON CONFLICT (event_id, staff_id) DO NOTHING;`);
  }
  const temp = mkdtempSync(join(tmpdir(), "edge-demo-accounts-"));
  try {
    const sqlFile = join(temp, "seed.sql");
    writeFileSync(sqlFile, statements.join("\n"), { mode: 0o600 });
    // Remote file imports also print progress. Verify the saved records below.
    execute([`--file=${sqlFile}`, "--yes"]);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }

  const saved = selectCredentials();
  const assignments = select(`SELECT event_id, staff_id FROM event_staff
    WHERE staff_id IN (${inList(staff.map((member) => member.userId))})
    AND event_id IN (${inList(practiceEventIds)})`);
  if (
    saved.length !== accounts.length ||
    assignments.length !== staff.length * practiceEventIds.length
  ) {
    throw new Error(`Seed thiếu tài khoản hoặc phân công trên ${environment}.`);
  }
  for (const [index, account] of accounts.entries()) {
    const row = saved.find((item) => credentialMatches(account, item));
    if (
      !row?.password ||
      !(await verifyPassword({
        hash: row.password,
        password: credentials[index][environment],
      }))
    ) {
      throw new Error(
        `Không xác minh được tài khoản ${account.login} trên ${environment}.`,
      );
    }
  }
  console.log(
    `D1 ${environment}: ${saved.length} tài khoản, ${assignments.length} phân công.`,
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
