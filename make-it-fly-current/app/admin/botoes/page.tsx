import { ArrowRight, Bookmark, ShoppingBag } from "lucide-react";
import { AdminPageHeader, adminStyles } from "@/components/admin/admin-ui";
import { requireAdmin } from "@/lib/admin/access";
import { actionModels, readActionModel } from "@/lib/action-model";
import { applyActionModel } from "./actions";
import styles from "./models.module.css";

export default async function ButtonModelsPage({ searchParams }: {
  searchParams: Promise<{ estado?: string }>;
}) {
  await requireAdmin("/admin/botoes");
  const current = await readActionModel();
  const { estado } = await searchParams;
  const error = estado === "invalido" ? "Selecione um dos três modelos."
    : estado === "erro" ? "Não foi possível salvar. Tente novamente."
    : estado === "atualizado" ? "O modelo mudou enquanto você escolhia. Confira a seleção e tente de novo."
    : null;

  return <div className={adminStyles.content}>
    <AdminPageHeader title="Botões do site"
      description="Compare os modelos para a home, a comunidade, a loja e os painéis da Apogee e do Radar. As cores continuam indicando o tipo de ação." />
    <form className={styles.form} action={applyActionModel} key={current}>
      <input type="hidden" name="previous" value={current} />
      <fieldset>
        <legend>Escolha um modelo</legend>
        <div className={styles.options}>
          {actionModels.map(({ id, name, description }) => (
            <div className={styles.option} data-ap-action-model={id} key={id}>
              <label className={styles.heading}>
                <input type="radio" name="model" value={id} aria-describedby={"model-" + id} defaultChecked={id === current} required />
                <strong>{id} · {name}</strong>
                {current === id && <small>Em uso</small>}
              </label>
              <span id={"model-" + id}>{description}</span>
              <div className={styles.examples} data-ap-size="standard" inert>
                <button type="button" data-ap-button="primary">Ver coleção <ArrowRight /></button>
                <button type="button" data-ap-button="secondary"><Bookmark /> Salvar na agenda</button>
                <button type="button" data-ap-button="checkout"><ShoppingBag /> Comprar</button>
              </div>
            </div>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {estado === "salvo" && <p role="status">Modelo {current} em uso no site.</p>}
      <p>A mudança vale para todos ao recarregar a página. Para voltar, selecione o modelo anterior e aplique de novo.</p>
      <button type="submit" data-ap-button="primary">Aplicar em todo o site</button>
    </form>
  </div>;
}
