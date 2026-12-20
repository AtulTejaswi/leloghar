import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "link" | "accent";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-[var(--duration-fast)] active:translate-y-px motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-55";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "border border-brand bg-brand text-white hover:border-brand-dark hover:bg-brand-dark",
  secondary: "border border-line bg-surface text-ink hover:border-brand hover:text-brand",
  ghost: "border border-transparent text-ink hover:bg-brand-soft",
  danger: "border border-danger bg-surface text-danger hover:bg-danger hover:text-white",
  link: "border border-transparent px-0 text-brand underline-offset-4 hover:underline",
  accent: "border border-accent bg-accent text-ink-deep hover:border-accent-strong hover:bg-accent-strong",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-small",
  md: "h-11 px-4 text-[15px]",
  lg: "h-12 px-5 text-body",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  children,
  icon,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`${base} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

export type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  prefetch?: boolean;
};

/** Link that looks like a button, so pages never wrap <Link><Button>.</summary> */
export function ButtonLink({
  variant = "primary",
  size = "md",
  href,
  className = "",
  children,
  prefetch,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={`${base} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}
      {...props}
    >
      {children}
    </Link>
  );
}

/** Icon-only button. aria-label is required so every icon has a spoken name. */
export function IconButton({
  "aria-label": ariaLabel,
  variant = "secondary",
  className = "",
  children,
  ...props
}: Omit<ButtonProps, "children"> & { "aria-label": string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      className={`${base} ${buttonVariants[variant]} size-11 p-0 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
