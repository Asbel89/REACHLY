import Link from "next/link";

import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className={cn("size-8", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="32" height="32" rx="9" className="fill-navy-900" />
      <path
        d="M10 22 22 10M22 10h-8.5M22 10v8.5"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10.5" cy="21.5" r="1.6" className="fill-brand-400" />
    </svg>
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
