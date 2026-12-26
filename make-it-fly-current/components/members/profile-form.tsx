"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useActionState, useState } from "react";
import { updateProfile, type FormState } from "@/app/membros/actions";
import { useFormErrorFocus } from "@/components/ui/use-form-error-focus";
import { isHeicPhoto, preparePhoto } from "@/components/gallery/prepare-photo";
import { memberAvatarUrl } from "@/lib/members/avatar-url";
import { AvatarInitials } from "./avatar-initials";
import { Field, FormMessage } from "./form-field";
import { NameInput } from "./name-input";
import styles from "./members.module.css";

function AvatarEditor({ name, userId, initialImage }: { name: string; userId: string; initialImage: string | null }) {
  const router = useRouter();
  const [image, setImage] = useState(initialImage);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("image") as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      setMessage("Escolha uma foto para enviar.");
      input?.click();
      return;
    }
    const supportedType = ["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      (!file.type && /\.(?:jpe?g|png|webp)$/i.test(file.name)) || isHeicPhoto(file);
    if (!supportedType || file.size > 25 * 1024 * 1024) {
      setMessage("Escolha uma foto JPEG, PNG, WebP ou HEIC de até 25 MB.");
      return;
    }
    setBusy(true);
    setMessage(undefined);
    try {
      const prepared = await preparePhoto(file);
      const form = new FormData();
      form.set("image", prepared, prepared.type === "image/webp" ? "perfil.webp" : "perfil.jpg");
      const response = await fetch("/api/membros/avatar", { method: "POST", body: form });
      const result = await response.json().catch(() => null);
      const avatar = typeof result?.url === "string" ? memberAvatarUrl(result.url, userId) : null;
      if (!response.ok || !avatar) throw new Error(result?.error || "Não foi possível salvar a foto. Tente novamente.");
      setImage(avatar);
      if (input) input.value = "";
      setMessage("Foto atualizada.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar a foto.");
    } finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true);
    setMessage(undefined);
    try {
      const response = await fetch("/api/membros/avatar", { method: "DELETE" });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Não foi possível remover a foto.");
      setImage(null);
      setMessage("Foto removida.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível remover a foto.");
    } finally { setBusy(false); }
  }

  return (
    <div className={styles.avatarEditor}>
      <AvatarInitials name={name} userId={userId} image={image} size="large" />
      <div>
        <p className={styles.avatarEditorTitle}>Foto de perfil</p>
        <p className={styles.hint}>JPEG, PNG, WebP ou HEIC, até 25 MB. A foto aparece para outros membros.</p>
        <form onSubmit={upload} className={styles.avatarUploadForm}>
          <label htmlFor="profile-image">Escolher foto</label>
          <input id="profile-image" name="image" type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
            onChange={event => setMessage(event.currentTarget.files?.length
              ? "Foto selecionada. Confirme em Enviar foto."
              : undefined)} disabled={busy} />
          <button data-ap-button="secondary" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Aguarde…" : "Enviar foto"}</button>
        </form>
        {memberAvatarUrl(image, userId) ? (
          <button data-ap-button="secondary" type="button" onClick={remove} disabled={busy} aria-busy={busy}>Remover foto</button>
        ) : null}
        {message ? <p role="status" className={styles.hint}>{message}</p> : null}
      </div>
    </div>
  );
}

export function ProfileForm({ name, userId, bio, image }: { name: string; userId: string; bio: string; image: string | null }) {
  const [state, action, pending] = useActionState(updateProfile, {} as FormState);
  const formRef = useFormErrorFocus(state);
  const [biography, setBiography] = useState(bio);
  return (
    <>
    <AvatarEditor name={name} userId={userId} initialImage={image} />
    <form ref={formRef} className={styles.form} action={action} noValidate>
      <FormMessage message={state.message} />
      <Field name="name" label="Nome" error={state.errors?.name}>
        {(props) => (
          <NameInput {...props} defaultValue={state.values?.name ?? name} />
        )}
      </Field>
      <Field name="bio" label="Bio (opcional)" error={state.errors?.bio} hint="Conte o que você está construindo, em até 500 caracteres. A bio aparece no seu perfil para outros membros.">
        {(props) => <>
          <textarea {...props} name="bio" rows={5} maxLength={500} value={biography}
            onChange={event => setBiography(event.currentTarget.value)} />
          <span className={styles.bioCount}>{biography.length} de 500 caracteres</span>
        </>}
      </Field>
      <div className={styles.actions}>
        <button className={styles.primary} data-ap-button="primary" type="submit" disabled={pending} aria-busy={pending}>
          {pending ? "Salvando…" : "Salvar perfil"} <span aria-hidden>→</span>
        </button>
      </div>
    </form>
    </>
  );
}
