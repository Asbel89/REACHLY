import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const variants = {
  info: {
    classes: "border-blue-200 bg-blue-50 text-blue-900",
    icon: Info,
    iconClasses: "text-blue-600",
  },
  success: {
    classes: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: CheckCircle2,
    iconClasses: "text-emerald-600",
  },
  warning: {
    classes: "border-amber-200 bg-amber-50 text-amber-900",
    icon: AlertTriangle,
    iconClasses: "text-amber-600",
  },
  error: {
    classes: "border-rose-200 bg-rose-50 text-rose-900",
    icon: XCircle,
    iconClasses: "text-rose-600",
  },
} as const;

export function Alert({
  variant = "info",
  title,
  children,
  className,
  action,
}: {
  variant?: keyof typeof variants;
  title?: string;
  children?: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const config = variants[variant];
  const Icon = config.icon;

  return (
    <div
      className={cn("flex gap-3 rounded-lg border p-3.5 text-sm", config.classes, className)}
      role={variant === "error" ? "alert" : "status"}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", config.iconClasses)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn("text-sm", title && "mt-0.5 opacity-90")}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
