import {
  ArrowBigDown,
  ArrowBigLeft,
  ArrowBigRight,
  ArrowBigUp,
  Pointer,
  type LucideIcon,
} from "lucide-react";
import { useId, useState, type PointerEvent } from "react";

import { Button } from "@/components/ui/button";
import type { DeviceIntent } from "@/lib/device";
import { deviceKey, focusTarget } from "@/lib/host";
import { cn } from "@/lib/utils";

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

function Cell({
  intent,
  Icon,
  label,
  placement,
  pressed,
  onPressedChange,
}: {
  intent: DeviceIntent;
  Icon: LucideIcon;
  label: string;
  placement: string;
  pressed: boolean;
  onPressedChange: (intent: DeviceIntent, pressed: boolean) => void;
}) {
  const pressDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    focusTarget();
    onPressedChange(intent, true);
    deviceKey(intent, "down");
  };

  const pressUp = (intentValue: DeviceIntent) => {
    onPressedChange(intentValue, false);
    deviceKey(intentValue, "up");
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={pressed}
      onPointerDown={pressDown}
      onPointerUp={() => pressUp(intent)}
      onPointerCancel={() => pressUp(intent)}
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

export function Dpad() {
  const clipPathId = useId();
  const [pressed, setPressed] = useState<ReadonlySet<DeviceIntent>>(new Set());

  const onPressedChange = (intent: DeviceIntent, isDown: boolean) => {
    setPressed((prev) => {
      const next = new Set(prev);
      if (isDown) next.add(intent);
      else next.delete(intent);
      return next;
    });
  };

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
            onPressedChange={onPressedChange}
          />
        ))}
      </div>
    </div>
  );
}
