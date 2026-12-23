// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { chatImagePreviewSchema } from "@fettl/shared";
import { ChatImageBubble } from "./ChatImageBubble";

const preview = { width: 600, height: 800, src: "data:image/webp;base64,YQ==" };
const src = "/uploads/original.jpg";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "connection");
});

it("keeps the preview until the original loads and opens the original", () => {
  const { container } = render(<ChatImageBubble src={src} preview={preview} senderName="Anu" />);
  const button = screen.getByRole("button", { name: "Loading image from Anu" });
  expect(parseFloat(button.style.aspectRatio)).toBe(0.75);
  expect(container.querySelector(`img[src="${preview.src}"]`)).toBeTruthy();
  fireEvent.load(container.querySelector(`img[src="${src}"]`)!);
  expect(container.querySelector("[data-slot=image-placeholder]")).toBeNull();
  fireEvent.click(button);
  expect(screen.getByAltText("Attachment from Anu").getAttribute("src")).toBe(src);
});

it("reserves space for old messages and retries failed requests", () => {
  const { container } = render(<ChatImageBubble src={src} senderName="Anu" />);
  expect(container.querySelector("[data-slot=image-placeholder]")).toBeTruthy();
  fireEvent.error(container.querySelector("img")!);
  fireEvent.click(screen.getByRole("button", { name: "Retry image from Anu" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(container.querySelector("img")?.getAttribute("src")).toBe(src);
});

it.each([{ saveData: true }, { effectiveType: "2g" }])("waits for a tap with %o", (connection) => {
  Object.defineProperty(navigator, "connection", { configurable: true, value: connection });
  const { container } = render(<ChatImageBubble src={src} preview={preview} senderName="Anu" />);
  expect(container.querySelectorAll("img")).toHaveLength(1);
  expect(container.querySelector("img")?.getAttribute("src")).toBe(preview.src);
  fireEvent.click(screen.getByRole("button", { name: "Load image from Anu" }));
  expect(container.querySelector(`img[src="${src}"]`)).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("bounds the inline image payload and rejects external preview sources", () => {
  expect(chatImagePreviewSchema.safeParse(preview).success).toBe(true);
  for (const invalid of [{ width: 0 }, { src }, { src: preview.src + "A".repeat(1500) }]) {
    expect(chatImagePreviewSchema.safeParse({ ...preview, ...invalid }).success).toBe(false);
  }
});
