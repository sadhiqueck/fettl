import { z } from "zod";

// Included in both live events and 50-message history pages. Only accept tiny
// inline raster images, never URLs that would trigger another network request.
export const chatImagePreviewSchema = z.object({
  width: z.number().int().min(1).max(65535),
  height: z.number().int().min(1).max(65535),
  src: z.string().max(1500).regex(/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/),
});

export type ChatImagePreview = z.infer<typeof chatImagePreviewSchema>;
