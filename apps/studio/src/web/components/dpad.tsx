import {
  ArrowBigDown,
  ArrowBigLeft,
  ArrowBigRight,
  ArrowBigUp,
  Pointer,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type MouseEvent, type PointerEvent } from "react";

import { Button } from "@/web/components/ui/button";
import type { DeviceIntent } from "@/shared/device";
import { cn } from "@/web/lib/utils";

function dropFocus(e: MouseEvent) {
  e.preventDefault();
}

const DPAD_CLIP_UNITS = 96;
const DPAD_CROSS_PATH =
  "M40 0H56Q64 0 64 8V26Q64 32 70 32H88Q96 32 96 40V56Q96 64 88 64H70Q64 64 64 70V88Q64 96 56 96H40Q32 96 32 88V70Q32 64 26 64H8Q0 64 0 56V40Q0 32 8 32H26Q32 32 32 26V8Q32 0 40 0Z";

const CELLS = [
  {
    intent: "up" as const,
    Icon: ArrowBigUp,
    label: "Up",
    placement: "col-start-2 row-start-1",
  },
  {
    intent: "left" as const,
    Icon: ArrowBigLeft,
    label: "Left",
    placement: "col-start-1 row-start-2",
  },
  {
    intent: "select" as const,
    Icon: Pointer,
    label: "Select",
    placement: "col-start-2 row-start-2",
  },
  {
    intent: "right" as const,
    Icon: ArrowBigRight,
    label: "Right",
    placement: "col-start-3 row-start-2",
  },
  {
    intent: "down" as const,
    Icon: ArrowBigDown,
    label: "Down",
    placement: "col-start-2 row-start-3",
  },
] as const;

type DpadProps = {
  disabled?: boolean;
  onDown: (intent: DeviceIntent) => void;
  onUp: (intent: DeviceIntent) => void;
};

function Cell({
  intent,
  Icon,
  label,
  placement,
  pressed,
  disabled,
  onDown,
  onUp,
}: {
  intent: DeviceIntent;
  Icon: LucideIcon;
  label: string;
  placement: string;
  pressed: boolean;
  disabled?: boolean;
  onDown: (intent: DeviceIntent) => void;
  onUp: (intent: DeviceIntent) => void;
}) {
  const pressDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    onDown(intent);
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      tabIndex={-1}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      onMouseDown={dropFocus}
      onPointerDown={pressDown}
      onPointerUp={() => onUp(intent)}
      onPointerCancel={() => onUp(intent)}
      onLostPointerCapture={() => onUp(intent)}
      className={cn(
        "touch-manipulation rounded-lg border-0 bg-transparent text-primary-foreground shadow-none hover:bg-primary/80",
        intent === "select" &&
          "self-center justify-self-center size-7 bg-brand text-brand-foreground hover:bg-brand-hover",
        placement,
      )}
    >
      <Icon />
    </Button>
  );
}

export function Dpad({ disabled, onDown, onUp }: DpadProps) {
  const clipPathId = useId();
  const pressedRef = useRef<Set<DeviceIntent>>(new Set());
  const [pressed, setPressed] = useState<ReadonlySet<DeviceIntent>>(new Set());

  const sync = (next: Set<DeviceIntent>) => {
    pressedRef.current = next;
    setPressed(new Set(next));
  };

  const handleDown = (intent: DeviceIntent) => {
    if (disabled) return;
    if (pressedRef.current.has(intent)) return;
    const next = new Set(pressedRef.current);
    next.add(intent);
    sync(next);
    onDown(intent);
  };

  const handleUp = (intent: DeviceIntent) => {
    if (!pressedRef.current.has(intent)) return;
    const next = new Set(pressedRef.current);
    next.delete(intent);
    sync(next);
    onUp(intent);
  };

  const releaseAll = () => {
    for (const intent of [...pressedRef.current]) {
      handleUp(intent);
    }
  };

  useEffect(() => {
    const onBlur = () => releaseAll();
    const onVis = () => {
      if (document.visibilityState === "hidden") releaseAll();
    };
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      releaseAll();
    };
  }, []);

  return (
    <div className="relative size-24 shrink-0" aria-label="D-pad">
      <svg aria-hidden className="absolute size-0 overflow-hidden">
        <defs>
          <clipPath id={clipPathId} clipPathUnits="objectBoundingBox">
            <path d={DPAD_CROSS_PATH} transform={`scale(${1 / DPAD_CLIP_UNITS})`} />
          </clipPath>
        </defs>
      </svg>
      <svg
        aria-hidden
        viewBox="-1 -1 98 98"
        overflow="visible"
        className="pointer-events-none absolute -inset-px size-[calc(100%+2px)]"
      >
        <path
          d={DPAD_CROSS_PATH}
          className="fill-primary stroke-primary"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div
        className="absolute inset-0 grid grid-cols-3 grid-rows-3"
        style={{ clipPath: `url(#${clipPathId})` }}
      >
        {CELLS.map((cell) => (
          <Cell
            key={cell.intent}
            intent={cell.intent}
            Icon={cell.Icon}
            label={cell.label}
            placement={cell.placement}
            pressed={pressed.has(cell.intent)}
            disabled={disabled}
            onDown={handleDown}
            onUp={handleUp}
          />
        ))}
      </div>
    </div>
  );
}
