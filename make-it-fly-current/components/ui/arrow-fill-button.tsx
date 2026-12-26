import type { ComponentProps } from "react";
import { ArrowRight } from "lucide-react";
import { ActionLink } from "./actions";

export type ArrowFillButtonProps = Omit<ComponentProps<typeof ActionLink>, "variant" | "href" | "children"> & {
  btnText: string;
  href?: string;
};

/** @deprecated Use ActionLink directly for new navigation. */
export default function ArrowFillButton({ btnText, href = "#", prefetch = false, ...props }: ArrowFillButtonProps) {
  return <ActionLink {...props} variant="primary" href={href} prefetch={prefetch}>
    {btnText}<ArrowRight aria-hidden="true" />
  </ActionLink>;
}
