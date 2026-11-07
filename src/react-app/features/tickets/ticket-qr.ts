import encodeQR from "qr";
import { checkinSchema } from "../../../shared/schemas/checkin";

// The QR payload is exactly the opaque token accepted by check-in's rawToken.
// No attendee details, event IDs, ticket codes or claim URLs enter the encoder.
export function createTicketQrPixels(token: string) {
  if (!checkinSchema.shape.rawToken.safeParse(token).success)
    throw new Error("Không thể tạo mã QR vé.");
  const matrix = encodeQR(token, "raw", { ecc: "medium", border: 4 });
  const scale = Math.ceil(768 / matrix.length);
  const width = matrix.length * scale;
  const data = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      if (!matrix[Math.floor(y / scale)][Math.floor(x / scale)]) continue;
      const offset = (y * width + x) * 4;
      data[offset] = 0;
      data[offset + 1] = 0;
      data[offset + 2] = 0;
    }
  }
  return { width, height: width, data };
}
