import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  light = false,
  className,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description?: string;
  align?: "left" | "center";
  light?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-3xl",
        align === "center" && "mx-auto text-center",
        className,
      )}
    >
      <span className={cn("eyebrow", align === "center" && "justify-center")}>
        {eyebrow}
      </span>
      <h2
        className={cn(
          "display-title mt-4 text-4xl sm:text-5xl lg:text-[3.65rem]",
          light ? "text-white" : "text-navy",
        )}
      >
        {title}
      </h2>
      {description && (
        <p
          className={cn(
            "mt-5 max-w-2xl text-[0.95rem] leading-7",
            align === "center" && "mx-auto",
            light ? "text-white/60" : "text-slate-600",
          )}
        >
          {description}
        </p>
      )}
    </div>
  );
}
