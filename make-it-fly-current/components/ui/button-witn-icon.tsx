import type { MouseEventHandler, ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { ActionButton, ActionLink } from "./actions";

type ButtonWithIconProps = {
  children: ReactNode;
  className?: string;
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  prefetch?: boolean;
  type?: "button" | "submit" | "reset";
};

/** @deprecated Use ActionLink or ActionButton directly for new actions. */
export default function ButtonWithIcon({ children, className, href, onClick, prefetch, type }: ButtonWithIconProps) {
  const content = <>{children}<ArrowUpRight aria-hidden="true" /></>;
  return href
    ? <ActionLink variant="primary" className={className} href={href} prefetch={prefetch} onClick={onClick}>{content}</ActionLink>
    : <ActionButton variant="primary" className={className} type={type} onClick={onClick}>{content}</ActionButton>;
}
