import { cn, humanizeStatus, statusTone } from "@/lib/utils";

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.05em] ring-1",
        statusTone[status] || "bg-slate-100 text-slate-600 ring-slate-200",
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label || humanizeStatus(status)}
    </span>
  );
}
