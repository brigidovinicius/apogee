import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getSql } from "@/lib/members/db";
import { EMPTY_RADAR_PREFERENCES, type RadarEmail } from "@/lib/opportunities/radar-preferences";
import { APP_TOPICS, SOURCES, type NotificationSettings, type Source, type Topic } from "./types";

type Stored = {
  unsubscribe_token: string;
  app_sources: Topic[];
  email_sources: Source[];
  email_option: RadarEmail;
  email_enabled_at: string | Date | null;
};

function settings(userId: string, row?: Stored): NotificationSettings {
  const app = row?.app_sources ?? [...APP_TOPICS];
  const email: Topic[] = !row || row.email_option === "off" ? [] : [...row.email_sources];
  if (row?.email_option === "urgent") email.push("deadline");
  // Stale forms cannot silently resubscribe someone who opted out in another tab.
  const revision = createHash("sha256").update(JSON.stringify([userId, row?.unsubscribe_token, app, email,
    row?.email_enabled_at ? new Date(row.email_enabled_at).getTime() : null])).digest("hex");
  return { app, email, revision };
}

export async function notificationSettings(userId: string) {
  const [row] = await getSql()<Stored[]>`
    select unsubscribe_token,app_sources,email_sources,email_option,email_enabled_at from radar_preference where user_id=${userId}`;
  return settings(userId, row);
}

export function parseNotificationSettings(form: FormData) {
  const app = APP_TOPICS.filter(id => form.getAll("app").includes(id));
  const email = APP_TOPICS.filter(id => form.getAll("email").includes(id));
  if (!form.has("revision") || [...form.getAll("email"), ...form.getAll("app")].some(value =>
    !APP_TOPICS.some(topic => value === topic))) return { error: "Recarregue a página e confira suas escolhas." } as const;
  if (email.includes("deadline") && !email.includes("radar")) {
    return { error: "Ative o resumo de oportunidades do Radar para receber avisos de prazo por e-mail." } as const;
  }
  return { app, email, revision: String(form.get("revision")) };
}

export async function storeNotificationSettings(userId: string, next: NotificationSettings, mailAvailable: boolean) {
  return getSql().begin(async tx => {
    const inserted = await tx`insert into radar_preference (user_id, settings)
      values (${userId},${JSON.stringify(EMPTY_RADAR_PREFERENCES)}::jsonb) on conflict (user_id) do nothing returning user_id`;
    const [row] = await tx<Stored[]>`
      select unsubscribe_token,app_sources,email_sources,email_option,email_enabled_at from radar_preference
      where user_id=${userId} for update`;
    const previous = settings(userId, inserted.length ? undefined : row);
    if (next.revision !== previous.revision) {
      return { error: "Suas preferências mudaram em outra tela. Recarregue a página para conferir." };
    }
    const expand = next.email.some(value => !previous.email.includes(value));
    if (expand && !mailAvailable) return { error: "O envio de novos avisos está temporariamente pausado." };

    const sources = SOURCES.filter(source => next.email.includes(source));
    const option: RadarEmail = !sources.length ? "off" : next.email.includes("deadline") ? "urgent" : "weekly";
    const changedMail = expand || previous.email.some(value => !next.email.includes(value));
    await tx`update radar_preference set app_sources=${tx.array(next.app)}::text[], inbox_checked_at=null
      where user_id=${userId}`;
    if (changedMail) {
      await tx`update radar_preference set email_option=${option}, email_sources=${tx.array(sources)}::text[],
        email_enabled_at=case when ${option}='off' then null when ${expand} then now() else email_enabled_at end,
        unsubscribe_token=case when email_option='off' then ${randomBytes(32).toString("hex")} else unsubscribe_token end,
        mail_checked_at=null where user_id=${userId}`;
      await tx`update radar_preference_delivery set subject='', body=''
        where user_id=${userId} and sent_at is null and body <> ''`;
    }
    return { saved: true };
  });
}
