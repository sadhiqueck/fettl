import { isDemo } from "@/features/demo/mode";
import { Outlet } from "react-router-dom";
import { NavRail } from "./NavRail";

export function ChatAppLayout() {
  return (
    <div className="workspace">
      <a className="skip-link" href="#workspace-content">
        Skip to content
      </a>
      <NavRail />
      <main id="workspace-content" tabIndex={-1} className="workspace-content">
        {isDemo && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-accent px-4 py-1 text-xs text-accent-foreground sm:px-6 sm:text-sm">
            <span><strong>Demo</strong> · Refresh to reset</span>
            <a href="/login" className="inline-flex min-h-10 items-center font-semibold underline underline-offset-4">Exit demo</a>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
