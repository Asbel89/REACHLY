import Link from "next/link";

import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/icon-logo.jpg"
      alt=""
      aria-hidden
      className={cn("size-8 shrink-0 rounded-md object-contain", className)}
    />
  );
}

export function Logo({
  className,
  tone = "dark",
  href = "/",
  showText = true,
}: {
  className?: string;
  tone?: "dark" | "light";
  href?: string | null;
  showText?: boolean;
}) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      {showText && (
        <span
          className={cn(
            "text-[17px] font-semibold tracking-tight",
            tone === "light" ? "text-white" : "text-navy-900",
          )}
        >
          Reachly
        </span>
      )}
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600">
      {content}
    </Link>
  );
}
