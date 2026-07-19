import { useEffect, useRef } from "react";

import { VIEWPORT } from "@/lib/device";
import { focusTarget, setTargetBounds } from "@/lib/host";
import { cn } from "@/lib/utils";

type StageProps = {
  /** Visible under the hole when the target WebView is not covering yet. */
  label?: string | null;
  /**
   * When true, the native target WebView sits on top of this rect. Chrome must
   * not claim the cursor here — otherwise macOS flickers pointer ↔ default as
   * the two WKWebViews fight over NSCursor.
   */
  covered?: boolean;
};

/**
 * Fixed 600×600 hole. The isolated target WKWebView is a sibling native view
 * positioned over this rect — chrome only reports logical bounds to the host.
 */
export function Stage({ label, covered = false }: StageProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let lastKey = "";
    let raf = 0;

    const report = () => {
      const rect = el.getBoundingClientRect();
      // Skip zero-size frames (layout not ready yet).
      if (rect.width <= 0 || rect.height <= 0) return;
      // Whole logical pixels — subpixel setFrame thrash resets the cursor.
      const x = Math.round(rect.left);
      const y = Math.round(rect.top);
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      const key = `${x},${y},${width},${height}`;
      if (key === lastKey) return;
      lastKey = key;
      setTargetBounds({ x, y, width, height });
    };

    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        report();
        // Second frame catches late font/layout shifts.
        raf = requestAnimationFrame(report);
      });
    };

    schedule();

    const ro = new ResizeObserver(schedule);
    ro.observe(el);

    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div
      ref={ref}
      data-stage
      className={cn(
        "relative shrink-0 overflow-hidden rounded-xl bg-black text-white/50",
        // When the target WKWebView covers this hole, chrome must not claim the
        // cursor — otherwise macOS flickers pointer ↔ default between the two views.
        covered && "cursor-none pointer-events-none",
      )}
      style={{ width: VIEWPORT, height: VIEWPORT }}
      aria-label="Device stage"
      // If the hole is ever uncovered, clicking it focuses the target WebView.
      onPointerDown={covered ? undefined : () => focusTarget()}
    >
      {label ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-sm tracking-wide">
          {label}
        </div>
      ) : null}
    </div>
  );
}
