import { AlertCircle } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Label({
  htmlFor,
  children,
  optional,
  className,
}: {
  htmlFor?: string;
  children: ReactNode;
  optional?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("flex items-center gap-1.5 text-sm font-medium text-navy-900", className)}
    >
      {children}
      {optional && (
        <span className="text-xs font-normal text-slate-400">({optional})</span>
      )}
    </label>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  optional,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  optional?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} optional={optional}>
        {label}
      </Label>
      {children}
      {hint && !error && <p className="text-xs leading-relaxed text-slate-500">{hint}</p>}
      {error && (
        <p className="flex items-start gap-1 text-xs font-medium text-rose-600" role="alert">
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}
