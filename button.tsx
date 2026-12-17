import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[#b8f244] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-45 active:translate-y-px [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[#181b19] text-white shadow-sm hover:bg-[#30352f] hover:shadow-md",
        accent: "bg-[#b8f244] text-[#182011] shadow-[0_5px_18px_rgba(122,165,36,.18)] hover:bg-[#c8fa63]",
        outline: "border border-black/10 bg-white text-[#242824] hover:border-black/20 hover:bg-[#f6f7f3]",
        ghost: "text-[#555c54] hover:bg-black/[.055] hover:text-[#181b19]",
        soft: "bg-[#eef0e9] text-[#30352f] hover:bg-[#e3e7dc]",
        danger: "bg-[#fff0ed] text-[#b43b27] hover:bg-[#ffe2dc]",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-[14px] px-5 text-[15px]",
        icon: "size-10 p-0",
        iconSm: "size-8 rounded-lg p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
