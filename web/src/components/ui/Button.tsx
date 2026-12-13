import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import clsx from "clsx";
import { Spinner } from "./feedback";

type Variant = "primary" | "brand" | "secondary" | "ghost" | "danger" | "subtle" | "dark";
type Size = "xs" | "sm" | "md" | "lg" | "icon" | "icon-sm";

const variants: Record<Variant, string> = {
  // Ink pill: black in light mode, white in dark mode.
  primary: "classic:bg-ink-900 classic:text-ink-50 classic:shadow-[0_6px_16px_-6px_rgb(var(--ink-900)/0.45),inset_0_1px_0_rgb(255_255_255/0.12)] classic:hover:bg-ink-800 teams:bg-brand-600 teams:text-white teams:hover:bg-brand-700 teams:active:bg-brand-700 teams:dark:hover:bg-brand-500",
  brand: "bg-brand-600 text-white classic:shadow-[0_8px_20px_-8px_rgb(var(--brand-600)/0.7),inset_0_1px_0_rgb(255_255_255/0.2)] hover:bg-brand-700 dark:hover:bg-brand-500 teams:active:bg-brand-700",
  secondary: "border classic:border-ink-200 classic:bg-surface/90 classic:text-ink-800 classic:hover:border-ink-300 classic:hover:bg-surface teams:border-ink-300 teams:bg-surface teams:text-ink-900 teams:hover:border-ink-400 teams:hover:bg-ink-50 teams:active:bg-ink-100",
  ghost: "classic:text-ink-600 hover:bg-ink-100 hover:text-ink-900 teams:text-ink-700 teams:active:bg-ink-200",
  subtle: "bg-brand-50 text-brand-700 hover:bg-brand-100 teams:active:bg-brand-100",
  danger: "classic:bg-rose-600 text-white classic:shadow-[0_8px_20px_-8px_rgb(225_29_72/0.6)] classic:hover:bg-rose-700 teams:bg-rose-700 teams:hover:bg-rose-800 teams:active:bg-rose-800",
  dark: "bg-ink-900 text-ink-50 hover:bg-ink-800",
};
const sizes: Record<Size, string> = {
  xs: "classic:h-7 classic:px-3 text-xs gap-1 teams:h-6 teams:px-2",
  sm: "classic:h-8 classic:px-3.5 classic:text-[12.5px] gap-1.5 teams:h-7 teams:px-2.5 teams:text-[13px]",
  md: "classic:h-10 classic:px-4 classic:text-[13.5px] classic:gap-2 teams:h-8 teams:px-3 teams:text-[14px] teams:gap-1.5 teams:max-md:h-10 teams:max-md:px-4",
  lg: "classic:h-11 classic:px-6 classic:text-sm gap-2 teams:h-10 teams:px-5 teams:text-[14px] teams:max-md:h-11",
  icon: "classic:h-10 classic:w-10 justify-center teams:h-8 teams:w-8 teams:max-md:h-10 teams:max-md:w-10",
  "icon-sm": "classic:h-8 classic:w-8 justify-center teams:h-7 teams:w-7",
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
      data-ripple
      disabled={disabled || loading}
      className={clsx(
        "tap-target inline-flex shrink-0 select-none items-center whitespace-nowrap classic:rounded-full classic:font-medium classic:transition-all classic:duration-150 classic:active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 teams:rounded-md teams:font-semibold teams:transition-colors teams:duration-100",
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
