import { cn } from "@/lib/utils";

/**
 * A page's width inside the app shell. The shell owns the side gutters and the
 * outer frame (80rem in the operations console, 64rem in the resident and
 * response-team app); a page only says how much of that frame it uses:
 *
 * - `wide` fills the frame: dashboards, maps, incident pages, and lists that
 *   lay out in columns on a large screen.
 * - `readable` keeps to a 48rem column: forms, reading pages, single lists.
 *   Centered in the resident app; held to the frame's left edge in the
 *   operations console, so page titles never shift between pages.
 */
export function PageLayout({
  width = "readable",
  className,
  children,
}: {
  width?: "wide" | "readable";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("w-full min-w-0", width === "readable" && "mx-auto max-w-3xl in-data-[shell=ops]:mx-0", className)}>
      {children}
    </div>
  );
}
