import { Badge } from "@/components/ui/badge";
import { STATUS_DOTS, STATUS_STYLES, type ApplicationStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: ApplicationStatus;
  label: string;
  className?: string;
}) {
  return (
    <Badge
      className={cn("ring-1", STATUS_STYLES[status], className)}
      dot={STATUS_DOTS[status]}
    >
      {label}
    </Badge>
  );
}
