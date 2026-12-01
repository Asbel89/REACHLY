import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function DetailList({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <dl className={cn("grid gap-x-8 gap-y-5 sm:grid-cols-2", className)}>{children}</dl>
  );
}

export function DetailItem({
  label,
  value,
  wide,
  notProvided,
}: {
  label: string;
  value: ReactNode;
  wide?: boolean;
  notProvided: string;
}) {
  const empty = value === null || value === undefined || value === "";
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-navy-900">
        {empty ? <span className="text-slate-400">{notProvided}</span> : value}
      </dd>
    </div>
  );
}
