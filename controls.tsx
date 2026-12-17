"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("mb-2 block text-xs font-bold uppercase tracking-[.09em] text-[#6b7168]", className)} {...props} />;
}

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-xl border border-black/10 bg-white px-3 text-sm text-[#20241f] outline-none transition placeholder:text-[#a1a69d] focus:border-[#839e4b] focus:ring-3 focus:ring-[#b8f244]/25 disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-10 w-full appearance-none rounded-xl border border-black/10 bg-white bg-[linear-gradient(45deg,transparent_50%,#737a70_50%),linear-gradient(135deg,#737a70_50%,transparent_50%)] bg-[position:calc(100%-16px)_17px,calc(100%-11px)_17px] bg-[size:5px_5px,5px_5px] bg-no-repeat px-3 pr-8 text-sm font-medium text-[#252a24] outline-none transition focus:border-[#839e4b] focus:ring-3 focus:ring-[#b8f244]/25",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Switch({ checked, onCheckedChange, label, disabled }: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8aa63f] disabled:opacity-40",
        checked ? "border-[#1e251a] bg-[#1e251a]" : "border-black/10 bg-[#d9ddd4]",
      )}
    >
      <span
        className={cn(
          "absolute top-[3px] size-4 rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-[22px]" : "translate-x-[3px]",
        )}
      />
    </button>
  );
}

export function Slider({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type="range"
      className={cn(
        "h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#dfe3d9] accent-[#20251d] disabled:cursor-not-allowed disabled:opacity-40 [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#20251d] [&::-webkit-slider-thumb]:shadow-sm",
        className,
      )}
      {...props}
    />
  );
}

export function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-black/10", className)}
    >
      <div
        className="h-full rounded-full bg-[#92bd32] transition-[width] duration-300 ease-out"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full border border-black/[.07] bg-white/70 px-2.5 py-1 text-[11px] font-semibold text-[#5c6359]", className)}
      {...props}
    />
  );
}
