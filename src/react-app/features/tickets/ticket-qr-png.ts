import { createTicketQrPixels } from "./ticket-qr";

export function createTicketQrPng(token: string): string {
  const image = createTicketQrPixels(token);
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Không thể tạo ảnh QR trên thiết bị này.");
  const pixels = context.createImageData(image.width, image.height);
  pixels.data.set(image.data);
  context.putImageData(pixels, 0, 0);
  const png = canvas.toDataURL("image/png");
  if (!png.startsWith("data:image/png;base64,"))
    throw new Error("Không thể tạo ảnh PNG.");
  return png;
}
