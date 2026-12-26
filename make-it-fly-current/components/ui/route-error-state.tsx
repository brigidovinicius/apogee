"use client";

import { actionLabels } from "@/lib/action-labels";
import { ActionLink, ActionButton } from "@/components/ui/actions";
import { StatePanel } from "./state-panel";

type RouteErrorStateProps = {
  retry: () => void;
  homeHref?: string;
};

export function RouteErrorState({ retry, homeHref = "/" }: RouteErrorStateProps) {
  return (
    <StatePanel
      eyebrow="Apogee"
      title="Não foi possível carregar esta página."
      role="alert"
      actions={
        <>
          <ActionButton variant="primary" type="button" onClick={retry}>
            {actionLabels.retry}
          </ActionButton>
          <ActionLink variant="secondary" href={homeHref}>
            {actionLabels.home}
          </ActionLink>
        </>
      }
    />
  );
}
