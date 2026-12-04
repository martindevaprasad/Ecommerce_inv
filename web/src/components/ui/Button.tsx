import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import clsx from "clsx";
import { Spinner } from "./feedback";

type Variant = "primary" | "brand" | "secondary" | "ghost" | "danger" | "subtle" | "dark";
type Size = "xs" | "sm" | "md" | "lg" | "icon" | "icon-sm";

const variants: Record<Variant, string> = {
  // Ink pill: black in light mode, white in dark mode.
  primary: "bg-ink-900 text-ink-50 shadow-[0_6px_16px_-6px_rgb(var(--ink-900)/0.45),inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-ink-800",
  brand: "bg-brand-600 text-white shadow-[0_8px_20px_-8px_rgb(var(--brand-600)/0.7),inset_0_1px_0_rgb(255_255_255/0.2)] hover:bg-brand-700 dark:hover:bg-brand-500",
  secondary: "border border-ink-200 bg-surface/90 text-ink-800 hover:border-ink-300 hover:bg-surface",
  ghost: "text-ink-600 hover:bg-ink-100 hover:text-ink-900",
  subtle: "bg-brand-50 text-brand-700 hover:bg-brand-100",
  danger: "bg-rose-600 text-white shadow-[0_8px_20px_-8px_rgb(225_29_72/0.6)] hover:bg-rose-700",
  dark: "bg-ink-900 text-ink-50 hover:bg-ink-800",
};
const sizes: Record<Size, string> = {
  xs: "h-7 px-3 text-xs gap-1",
  sm: "h-8 px-3.5 text-[12.5px] gap-1.5",
  md: "h-10 px-4 text-[13.5px] gap-2",
  lg: "h-11 px-6 text-sm gap-2",
  icon: "h-10 w-10 justify-center",
  "icon-sm": "h-8 w-8 justify-center",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  /** Keyboard hint rendered at the end, e.g. "N" */
  shortcut?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon, shortcut, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={clsx(
        "tap-target inline-flex shrink-0 select-none items-center whitespace-nowrap rounded-full font-medium transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner className="h-4 w-4" /> : icon}
      {children}
      {shortcut && <kbd className="ml-1 rounded-md bg-white/15 px-1 text-[10px] font-medium opacity-80">{shortcut}</kbd>}
    </button>
  );
});
