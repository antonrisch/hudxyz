import { RefreshCw } from "lucide-react";
import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type LoadStatus = "idle" | "loading" | "requested" | "invalid";

type UrlBarProps = {
  value: string;
  status: LoadStatus;
  statusMessage?: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onReload: () => void;
};

export function UrlBar({
  value,
  status,
  statusMessage,
  onChange,
  onSubmit,
  onReload,
}: UrlBarProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-w-0 flex-1 items-center gap-2"
      aria-label="Target URL"
    >
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        placeholder="http://localhost:5173"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        aria-invalid={status === "invalid"}
        aria-describedby="url-status"
        className="min-w-0 flex-1 font-mono text-sm"
      />
      <Button type="submit" size="sm">
        Go
      </Button>
      <Button type="button" variant="outline" size="icon" aria-label="Reload" onClick={onReload}>
        <RefreshCw />
      </Button>
      <p id="url-status" className="sr-only" aria-live="polite" data-status={status}>
        {statusMessage ?? status}
      </p>
    </form>
  );
}
