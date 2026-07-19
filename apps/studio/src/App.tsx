import { Bug } from "lucide-react";
import { useEffect, useState } from "react";

import { Dpad } from "@/components/dpad";
import { Stage } from "@/components/stage";
import { UrlBar, type LoadStatus } from "@/components/url-bar";
import { Button } from "@/components/ui/button";
import { focusTarget, isHostAvailable, navigate, openDevtools, reload } from "@/lib/host";
import { validateTargetUrl } from "@/lib/url";

const DEFAULT_URL = "http://localhost:3000";

function statusCopy(status: LoadStatus, detail?: string): string {
  switch (status) {
    case "idle":
      return "Idle";
    case "loading":
      return "Loading…";
    case "ready":
      return "Ready";
    case "invalid":
      return detail ?? "Invalid URL";
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export default function App() {
  const [urlDraft, setUrlDraft] = useState(DEFAULT_URL);
  const [status, setStatus] = useState<LoadStatus>("idle");
  const [statusDetail, setStatusDetail] = useState<string | undefined>();
  const host = isHostAvailable();

  const go = () => {
    const result = validateTargetUrl(urlDraft);
    if (!result.ok) {
      setStatus("invalid");
      setStatusDetail(result.error);
      return;
    }
    setUrlDraft(result.url);
    setStatus("loading");
    setStatusDetail(undefined);
    navigate(result.url);
    setStatus("ready");
  };

  const onReload = () => {
    setStatus("loading");
    reload();
    setStatus("ready");
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Safari/WebKit Inspector on the target WebView (Cmd+Option+I).
      if (e.metaKey && e.altKey && e.code === "KeyI") {
        e.preventDefault();
        openDevtools();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">
        <div className="flex shrink-0 items-baseline gap-2">
          <span className="text-sm font-semibold tracking-tight">hudxyz</span>
          <span className="text-xs text-muted-foreground">Studio</span>
        </div>
        <UrlBar
          value={urlDraft}
          status={status}
          statusMessage={statusCopy(status, statusDetail)}
          onChange={(v) => {
            setUrlDraft(v);
            if (status === "invalid") setStatus("idle");
          }}
          onSubmit={go}
          onReload={onReload}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Open Web Inspector"
          title="Inspect (⌘⌥I)"
          onClick={() => openDevtools()}
        >
          <Bug data-icon="inline-start" />
          Inspect
        </Button>
      </header>

      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 p-6">
        <Stage label={host ? null : "Start the Rust host to load a target"} />
        <div className="flex items-center gap-4">
          <Dpad />
          <div className="max-w-48 space-y-1 text-xs text-muted-foreground">
            <p>
              {statusCopy(status, statusDetail)}
              {!host ? " · browser-only preview" : null}
            </p>
            <button
              type="button"
              className="text-left underline-offset-2 hover:underline"
              onClick={() => focusTarget()}
            >
              Focus target
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
