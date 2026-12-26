import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Server and client components use the same native DOM and the same CSS contract. */
export type ActionVariant = "primary" | "secondary" | "checkout" | "destructive";
type Layout = { size?: "standard" | "large"; children: ReactNode };
type ButtonProps = Omit<ComponentProps<"button">, "style" | "children" | "aria-busy"> & Layout & {
  variant: ActionVariant;
  busy?: boolean;
  pendingLabel?: string;
};

export function ActionButton({
  variant, size, type = "button", disabled, busy, pendingLabel, children, ...props
}: ButtonProps) {
  return <button {...props} type={type} data-ap-button={variant} data-ap-size={size}
    disabled={disabled || busy} aria-busy={busy}>
    {busy && pendingLabel ? pendingLabel : children}
  </button>;
}

type IconProps = Omit<ButtonProps, "variant" | "pendingLabel"> & {
  variant?: Exclude<ActionVariant, "checkout">;
  "aria-label": string;
};

export function IconButton({ variant = "secondary", ...props }: IconProps) {
  return <ActionButton {...props} variant={variant} data-ap-icon-only="" />;
}

type LinkProps = Omit<ComponentProps<typeof Link>, "style" | "children"> & Layout & {
  variant: Exclude<ActionVariant, "destructive">;
};

export function ActionLink({ variant, size, ...props }: LinkProps) {
  return <Link {...props} data-ap-button={variant} data-ap-size={size} />;
}

type ChipProps = Omit<ComponentProps<"button">, "style" | "type" | "aria-pressed"> & {
  size?: Layout["size"];
  selected: boolean;
};

export function FilterChip({ selected, size, ...props }: ChipProps) {
  return <button {...props} type="button" data-ap-chip="" data-ap-size={size} aria-pressed={selected} />;
}

export function ActionSummary({ size, ...props }: Omit<ComponentProps<"summary">, "style"> & Pick<Layout, "size">) {
  return <summary {...props} data-ap-disclosure="" data-ap-size={size} />;
}
