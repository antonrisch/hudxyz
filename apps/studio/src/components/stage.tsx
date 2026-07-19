import { useEffect, useRef } from "react";

import { VIEWPORT } from "@/lib/device";
import { setTargetBounds } from "@/lib/host";

type StageProps = {
  /** Visible under the hole when the target WebView is not covering yet. */
  label?: string | null;
};

/**
 * Fixed 600×600 hole. The isolated target WKWebView is a sibling native view
 * positioned over this rect — chrome only reports logical bounds to the host.
 */
export function Stage({ label }: StageProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const report = () => {
      const rect = el.getBoundingClientRect();
      setTargetBounds({
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
      });
    };

    report();

    const ro = new ResizeObserver(report);
    ro.observe(el);
    window.addEventListener("resize", report);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", report);
    };
  }, []);

  return (
    <div
      ref={ref}
      data-stage
      className="relative shrink-0 overflow-hidden rounded-xl bg-black text-white/50"
      style={{ width: VIEWPORT, height: VIEWPORT }}
      aria-label="Device stage"
    >
      {label ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-sm tracking-wide">
          {label}
        </div>
      ) : null}
    </div>
  );
}
