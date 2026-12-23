import { memo, useCallback, useState } from "react";
import type { ChatImagePreview } from "@fettl/shared";
import { Download, ImageIcon, RefreshCw, X, ZoomIn } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/shared/components/ui/dialog";

interface ChatImageBubbleProps {
  src: string;
  preview?: ChatImagePreview | null;
  senderName: string;
}

type ImageLoadState = "deferred" | "loading" | "loaded" | "error";

function initialImageState(): ImageLoadState {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  return connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType ?? "")
    ? "deferred"
    : "loading";
}

export const ChatImageBubble = memo(function ChatImageBubble({
  src,
  preview,
  senderName,
}: ChatImageBubbleProps) {
  const [loadState, setLoadState] = useState<ImageLoadState>(initialImageState);
  const ratio = preview ? preview.width / preview.height : 4 / 3;
  const loaded = loadState === "loaded";
  const loading = loadState === "loading";

  const handleDownload = useCallback(async () => {
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("Image download failed.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `fettl-${Date.now()}.${blob.type.split("/")[1] || "jpg"}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      window.open(src, "_blank", "noopener,noreferrer");
    }
  }, [src]);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`${loaded ? "Open" : loading ? "Loading" : loadState === "error" ? "Retry" : "Load"} image from ${senderName}`}
          aria-busy={loading}
          disabled={loading}
          onClick={(event) => {
            if (loaded) return;
            // Let Radix open the viewer only once the original is ready.
            event.preventDefault();
            setLoadState("loading");
          }}
          style={{ width: Math.min(240, Math.max(128, 288 * ratio)), aspectRatio: ratio }}
          className="group/image relative block max-h-72 min-h-24 max-w-full overflow-hidden rounded-xl border border-border bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {!loaded && (
            <span
              aria-hidden="true"
              data-slot="image-placeholder"
              className={`absolute inset-0 grid place-items-center bg-foreground/5 text-muted-foreground ${loading ? "motion-safe:animate-pulse" : ""}`}
            >
              {preview ? (
                <img src={preview.src} alt="" className="size-full scale-110 object-cover blur-md" />
              ) : loading && <ImageIcon size={24} />}
            </span>
          )}
          {(loading || loaded) && (
            <img
              src={src}
              alt=""
              className={`absolute inset-0 size-full object-contain motion-safe:transition-opacity ${loaded ? "opacity-100" : "opacity-0"}`}
              loading="lazy"
              decoding="async"
              onLoad={() => setLoadState("loaded")}
              onError={() => setLoadState("error")}
            />
          )}
          {!loading && !loaded && (
            <span className="absolute inset-0 grid place-items-center">
              <span className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-black/75 px-3 text-sm font-medium text-white">
                {loadState === "error" ? <><RefreshCw size={16} /> Retry</> : <><Download size={16} /> Load image</>}
              </span>
            </span>
          )}
          {loaded && (
            <span className="absolute right-2 bottom-2 rounded-lg bg-black/65 p-2 text-white opacity-0 transition-opacity group-hover/image:opacity-100 group-focus-visible/image:opacity-100" aria-hidden="true">
              <ZoomIn size={16} />
            </span>
          )}
        </button>
      </DialogTrigger>

      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] w-[min(92vw,60rem)] max-w-none gap-0 overflow-hidden border-0 bg-neutral-950 p-0 text-white motion-reduce:animate-none"
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/15 px-4 py-2">
          <DialogTitle className="truncate text-sm font-medium">Image from {senderName}</DialogTitle>
          <DialogDescription className="sr-only">Full-size chat attachment.</DialogDescription>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              onClick={() => void handleDownload()}
              aria-label="Download image"
              className="text-white hover:bg-white/15"
            >
              <Download aria-hidden="true" />
            </Button>
            <DialogClose asChild>
              <Button variant="ghost" size="icon-lg" aria-label="Close image" className="text-white hover:bg-white/15">
                <X aria-hidden="true" />
              </Button>
            </DialogClose>
          </div>
        </div>
        <img
          src={src}
          alt={`Attachment from ${senderName}`}
          className="mx-auto max-h-[calc(90dvh-3.875rem)] max-w-full object-contain"
        />
      </DialogContent>
    </Dialog>
  );
});
