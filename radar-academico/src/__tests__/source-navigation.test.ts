import { describe, expect, it } from "vitest";
import { sourceNavigation } from "@/lib/source-navigation";

const source = { name: "Observatório de ciências", institution_name: "Universidade", state_code: "SC", verification_status: "verified" };
describe("Navegação pelas fontes do Radar", () => {
  it("preserva filtros permitidos na ida e volta, sem distinguir acentos ou caixa", () => {
    const { search, matches } = sourceNavigation({ q: "  CienCIAS SC ", situacao: "verified" });
    expect(matches(source)).toBe(true);
    expect(matches({ ...source, verification_status: "pending" })).toBe(false);
    expect(search).toBe("?q=CienCIAS+SC&situacao=verified");
  });
  it("rejeita situações desconhecidas e ignora valores repetidos", () => {
    expect(sourceNavigation({ q: ["teste"] as unknown as string, situacao: "oculta" }).search).toBe("");
    expect(sourceNavigation({ q: "x".repeat(200) }).query).toHaveLength(100);
    expect(sourceNavigation({ q: "outra" }).matches(source)).toBe(false);
    expect(sourceNavigation({}).matches(source)).toBe(true);
  });
});
