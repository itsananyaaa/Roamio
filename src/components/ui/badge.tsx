import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-[#C9A96E]/40 bg-[#C9A96E]/15 text-[#C9A96E]",
        verified:
          "border-[#7A8B7B]/60 bg-[#7A8B7B]/20 text-[#d5e3d6]",
        estimated:
          "border-[#A8A095]/50 bg-transparent text-[#A8A095]",
        cached:
          "border-[rgba(244,239,230,0.16)] bg-[rgba(244,239,230,0.06)] text-[#A8A095]",
        outline:
          "border-[rgba(244,239,230,0.2)] text-[#F4EFE6]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
