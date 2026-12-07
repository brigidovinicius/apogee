import type { PoolClient } from "pg";

export async function automaticPublicationTime(client: PoolClient, instant: string) {
  const hour = process.env.RADAR_DAILY_PUBLICATION_HOUR;
  if (hour === undefined || hour === "") return instant;
  if (!/^(?:[01]?\d|2[0-3])$/.test(hour)) throw new Error("Horário diário de publicação inválido");

  const time = await client.query<{ scheduled_at: Date }>(`
    with civil as (select $1::timestamptz at time zone 'America/Sao_Paulo' as local_now),
    schedule as (select local_now, date_trunc('day', local_now) + make_interval(hours => $2::int) as daily_cutoff from civil)
    select (daily_cutoff + case when local_now >= daily_cutoff then interval '1 day' else interval '0 days' end)
      at time zone 'America/Sao_Paulo' as scheduled_at from schedule`, [instant, Number(hour)]);
  return time.rows[0].scheduled_at.toISOString();
}
