import type { ReactNode } from "react";

import { VIEWPORT } from "@/shared/device";
import { cn } from "@/web/lib/utils";

type StageProps = {
  label?: string | null;
  children?: ReactNode;
  className?: string;
};

/** Fixed 600×600 black waveguide stage. */
export function Stage({ label, children, className }: StageProps) {
  return (
    <div
      data-stage
      className={cn(
        "relative shrink-0 overflow-hidden rounded-xl bg-black text-white/50",
        className,
      )}
      style={{ width: VIEWPORT, height: VIEWPORT }}
      aria-label="Device stage"
    >
      {children}
      {label ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/70 px-6 text-center text-sm tracking-wide">
          {label}
        </div>
      ) : null}
    </div>
  );
}
