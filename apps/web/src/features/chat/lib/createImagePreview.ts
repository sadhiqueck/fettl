import { chatImagePreviewSchema } from "@fettl/shared";

export async function createImagePreview(localUrl: string) {
  try {
    const image = new Image();
    image.src = localUrl;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const scale = Math.min(1, 24 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL("image/webp", 0.4);
    const src = webp.startsWith("data:image/webp;")
      ? webp
      : canvas.toDataURL("image/jpeg", 0.4);
    return chatImagePreviewSchema.safeParse({ width, height, src }).data;
  } catch {
    // Some upload formats (e.g. HEIC) cannot be decoded in every browser.
    return undefined;
  }
}
