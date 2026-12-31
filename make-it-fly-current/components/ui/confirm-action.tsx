"use client";

import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { ActionButton } from "./actions";
import { GlassDialog } from "./glass-dialog";

type Props = Omit<ComponentProps<typeof ActionButton>, "onClick" | "variant"> & {
  message: string;
  onConfirm: () => void;
};

export function ConfirmAction({ message, onConfirm, children, ...props }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const description = useId();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (mounted) dialog.current?.showModal();
  }, [mounted]);
  return <>
    <ActionButton {...props} variant="destructive" aria-haspopup="dialog" onClick={() => {
      if (mounted) dialog.current?.showModal();
      else setMounted(true);
    }}>{children}</ActionButton>
    {mounted && <GlassDialog dialogRef={dialog} role="alertdialog" heading="Confirmar ação"
      aria-describedby={description} closeLabel="Cancelar e fechar"
      onClose={() => setMounted(false)}>
      <p id={description}>{message}</p>
      <div data-confirm-actions="">
        <ActionButton variant="secondary" autoFocus onClick={() => dialog.current?.close()}>Cancelar</ActionButton>
        <ActionButton variant="destructive" disabled={props.disabled || props.busy} onClick={() => {
          dialog.current?.close();
          onConfirm();
        }}>{children}</ActionButton>
      </div>
    </GlassDialog>}
  </>;
}
