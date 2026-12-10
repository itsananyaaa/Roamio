import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96E] min-h-[44px]",
  {
    variants: {
      variant: {
        default:
          "bg-[#C9A96E] text-[#0A0A0C] hover:bg-[#d7ba84] font-semibold tracking-wide",
        secondary:
          "bg-[#141418] text-[#F4EFE6] border border-[rgba(244,239,230,0.16)] hover:border-[#C9A96E]/60 hover:bg-[#1b1b21]",
        outline:
          "border border-[rgba(244,239,230,0.2)] bg-transparent text-[#F4EFE6] hover:border-[#C9A96E] hover:text-[#C9A96E]",
        ghost:
          "bg-transparent text-[#F4EFE6] hover:bg-[rgba(244,239,230,0.06)] hover:text-[#C9A96E]",
        link: "bg-transparent text-[#F4EFE6] underline underline-offset-4 decoration-[#C9A96E]/70 hover:text-[#C9A96E] min-h-0",
        destructive:
          "bg-[#7f2929] text-[#F4EFE6] hover:bg-[#993232] border border-red-400/20",
      },
      size: {
        default: "h-11 px-5 py-2.5",
        sm: "h-11 px-3.5 text-xs",
        lg: "h-12 px-7 text-base",
        icon: "h-11 w-11 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
