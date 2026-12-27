import Link from "next/link";
import { nextBatchHref } from "@/lib/navigation/result-window";

type Props = { list: string; batch: number; target?: string; shown: number; total: number; label: string };

export function MoreResults({ list, batch, target, shown, total, label }: Props) {
  if (!target || shown >= total) return null;
  return <div data-ap-actions="" style={{ marginBlock: "1.5rem" }}>
    <Link href={nextBatchHref(list, batch, target)} prefetch={false} data-ap-button="secondary">
      Mostrar mais {label} ({shown} de {total})
    </Link>
  </div>;
}
