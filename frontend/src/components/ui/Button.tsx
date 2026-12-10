"use client";

import type { ReactElement } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps {
  variant: Variant;
  size?: Size;
  text: string;
  startIcon?: ReactElement;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  fullWidth?: boolean;
  /** Show only the icon on small screens (the text stays available to screen readers). */
  hideTextOnMobile?: boolean;
  className?: string;
}

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap " +
  "transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

const variantStyles: Record<Variant, string> = {
  primary: "bg-brand text-brand-on hover:bg-brand-hover hover:shadow-g1",
  secondary: "border border-line bg-transparent text-brand hover:bg-brand-tonal",
  danger: "border border-line bg-transparent text-danger hover:bg-danger-tonal",
};

const sizeStyles: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-10 px-5 text-sm",
  lg: "h-12 px-7 text-base",
};

/** Class string for things that must look like a button but be a <Link>/<a>. */
export const buttonStyles = (
  variant: Variant,
  size: Size = "md",
  fullWidth = false,
  className?: string,
) => cn(base, variantStyles[variant], sizeStyles[size], fullWidth && "w-full", className);

export const Button = ({
  variant,
  size = "md",
  text,
  startIcon,
  onClick,
  disabled,
  type = "button",
  fullWidth,
  hideTextOnMobile,
  className,
}: ButtonProps) => (
  <button
    type={type}
    onClick={onClick}
    disabled={disabled}
    aria-label={hideTextOnMobile ? text : undefined}
    className={cn(
      buttonStyles(variant, size, fullWidth, className),
      hideTextOnMobile && "max-sm:size-9 max-sm:px-0",
    )}
  >
    {startIcon ? (
      <span className="inline-flex shrink-0 items-center [&>svg]:size-[18px]">{startIcon}</span>
    ) : null}
    <span className={cn(hideTextOnMobile && startIcon && "max-sm:hidden")}>{text}</span>
  </button>
);
