import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "border-slate-300 bg-slate-100 text-slate-800",
        blue: "border-blue-300 bg-blue-50 text-blue-900",
        blueSolid: "border-blue-700 bg-blue-700 text-white",
        navy: "border-[#0b1f3a] bg-white text-[#0b1f3a]",
        yellow: "border-yellow-400 bg-yellow-100 text-yellow-950",
        orange: "border-orange-300 bg-orange-50 text-orange-900",
        red: "border-red-300 bg-red-50 text-red-900",
        redSolid: "border-red-700 bg-red-700 text-white",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { Badge, badgeVariants };
