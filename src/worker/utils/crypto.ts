/**
 * Tính mã băm SHA-256 dạng chuỗi hex
 */
export async function sha256Hex(message: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Sinh token bí mật có tiền tố 'tkn_'
 */
export function generateRawToken(): string {
  return `tkn_${crypto.randomUUID()}`;
}

/**
 * Sinh mã vé hiển thị ngắn gọn duy nhất (dạng EVT-XXXXX)
 */
export function generateTicketCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Bỏ I, O, 0, 1 để tránh nhầm lẫn
  let code = "";
  const randomBytes = new Uint8Array(5);
  crypto.getRandomValues(randomBytes);
  for (let i = 0; i < 5; i++) {
    code += chars[randomBytes[i] % chars.length];
  }
  return `EVT-${code}`;
}
