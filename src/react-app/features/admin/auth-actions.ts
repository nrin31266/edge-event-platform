import { signInSchema, type SignInInput } from "../../../shared/schemas/auth";
import { authClient, type AdminAuthClient } from "./auth-client";

export type LoginResult =
  | { status: "invalid"; fields: Partial<Record<keyof SignInInput, string>> }
  | { status: "error"; message: string }
  | { status: "success" | "ignored" };

function loginError(error: { status?: number; code?: string }) {
  if (error.code === "INVALID_EMAIL_OR_PASSWORD" || error.status === 401)
    return "Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra và thử lại.";
  if (error.status === 429)
    return "Bạn đã thử đăng nhập nhiều lần. Vui lòng đợi một lúc rồi thử lại.";
  if (error.status === 403)
    return "Đăng nhập bị từ chối. Hãy kiểm tra quyền tài khoản và địa chỉ website đang sử dụng.";
  return "Chưa thể đăng nhập. Vui lòng kiểm tra kết nối hoặc thử lại sau.";
}

export function createLoginSubmitter(client: AdminAuthClient = authClient) {
  let locked = false;
  return async (values: SignInInput): Promise<LoginResult> => {
    if (locked) return { status: "ignored" };
    const username = values.email.trim().toLowerCase();
    const email = /^(admin|staff[1-3])$/.test(username)
      ? `${username}@edge-event-demo.test`
      : username;
    const parsed = signInSchema.safeParse({ ...values, email });
    if (!parsed.success) {
      const fields: Partial<Record<keyof SignInInput, string>> = {};
      for (const issue of parsed.error.issues) {
        const name = issue.path[0];
        if ((name === "email" || name === "password") && !fields[name])
          fields[name] =
            name === "email"
              ? "Nhập email hợp lệ hoặc tên đăng nhập demo."
              : issue.message;
      }
      return { status: "invalid", fields };
    }
    locked = true;
    let succeeded = false;
    try {
      // Let Better Auth manage Set-Cookie; discard the returned session token.
      const result = await client.signIn.email(parsed.data);
      if (result.error)
        return { status: "error", message: loginError(result.error) };
      if (!result.data) return { status: "error", message: loginError({}) };
      succeeded = true;
      return { status: "success" };
    } catch {
      return { status: "error", message: loginError({}) };
    } finally {
      locked = succeeded;
    }
  };
}

export async function signOutAdmin(
  client: AdminAuthClient = authClient,
): Promise<string | null> {
  try {
    const result = await client.signOut();
    if (!result.error && result.data?.success) return null;
  } catch {
    // Do not expose/log native errors or claim logout succeeded while offline.
  }
  return "Chưa thể đăng xuất. Kiểm tra kết nối rồi thử lại; phiên có thể vẫn còn hoạt động.";
}
