import { initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function Avatar({
  name,
  className,
  tone = "navy",
}: {
  name: string;
  className?: string;
  tone?: "navy" | "blue";
}) {
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        tone === "navy" ? "bg-navy-100 text-navy-800" : "bg-brand-100 text-brand-700",
        className,
      )}
      aria-hidden
    >
      {initials(name || "?")}
    </span>
  );
}
