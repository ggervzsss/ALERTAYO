import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative grid w-full grid-cols-[0_1fr] items-start gap-y-0.5 rounded-lg border px-4 py-3 text-sm has-[>svg]:grid-cols-[calc(var(--spacing)*5)_1fr] has-[>svg]:gap-x-3 [&>svg]:size-5 [&>svg]:translate-y-0.5",
  {
    variants: {
      tone: {
        info: "border-blue-300 bg-blue-50 text-blue-950 [&>svg]:text-blue-700",
        caution: "border-yellow-400 bg-yellow-50 text-yellow-950 [&>svg]:text-yellow-700",
        warning: "border-orange-300 bg-orange-50 text-orange-950 [&>svg]:text-orange-700",
        danger: "border-red-300 bg-red-50 text-red-950 [&>svg]:text-red-700",
        neutral: "border-border bg-card text-foreground [&>svg]:text-muted-foreground",
      },
    },
    defaultVariants: { tone: "info" },
  },
);

function Alert({ className, tone, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" role="status" className={cn(alertVariants({ tone }), className)} {...props} />;
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-title" className={cn("col-start-2 font-semibold", className)} {...props} />;
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-description" className={cn("col-start-2 grid gap-1 text-sm [&_p]:leading-relaxed", className)} {...props} />;
}

export { Alert, AlertTitle, AlertDescription };
