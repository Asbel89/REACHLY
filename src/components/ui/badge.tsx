import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const badgeVariants = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  navy: "bg-navy-50 text-navy-800 ring-navy-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  outline: "bg-white text-slate-600 ring-slate-200",
} as const;

export type BadgeVariant = keyof typeof badgeVariants;

export function Badge({
  children,
  variant = "neutral",
  className,
  dot,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
  dot?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        badgeVariants[variant],
        className,
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", dot)} aria-hidden />}
      {children}
    </span>
  );
}
