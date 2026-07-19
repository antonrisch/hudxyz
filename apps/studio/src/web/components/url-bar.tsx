import { RefreshCw } from "lucide-react";
import type { FormEvent } from "react";

import { Button } from "@/web/components/ui/button";
import { Input } from "@/web/components/ui/input";

export type LoadStatus = "idle" | "loading" | "ready" | "invalid" | "error";

type UrlBarProps = {
  value: string;
  status: LoadStatus;
  statusMessage?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onReload: () => void;
};

export function UrlBar({
  value,
  status,
  statusMessage,
  disabled,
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
        disabled={disabled}
        aria-invalid={status === "invalid"}
        aria-describedby="url-status"
        className="min-w-0 flex-1 font-mono text-sm"
      />
      <Button type="submit" size="sm" disabled={disabled}>
        Go
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Reload"
        disabled={disabled}
        onClick={onReload}
      >
        <RefreshCw />
      </Button>
      <p id="url-status" className="sr-only" aria-live="polite" data-status={status}>
        {statusMessage ?? status}
      </p>
    </form>
  );
}
