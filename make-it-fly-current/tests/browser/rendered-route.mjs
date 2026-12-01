import assert from "node:assert/strict";

// Use a fresh tab at the target route with the desired viewport and theme applied.
export async function verifyRenderedRoute(tab, { heading, content = "#experiencia" }) {
  const { playwright } = tab;
  await playwright.getByRole("heading", { name: heading, exact: true })
    .waitFor({ state: "visible", timeoutMs: 10000 });
  await playwright.locator("body").press("Tab");
  const skipLink = playwright.getByRole("link", { name: "Pular para o conteúdo", exact: true });
  const focus = await skipLink.evaluate((link) => {
    const style = getComputedStyle(link);
    const bounds = link.getBoundingClientRect();
    const hit = document.elementFromPoint(
      Math.max(0, bounds.left) + (Math.min(innerWidth, bounds.right) - Math.max(0, bounds.left)) / 2,
      Math.max(0, bounds.top) + (Math.min(innerHeight, bounds.bottom) - Math.max(0, bounds.top)) / 2,
    );
    return {
      active: document.activeElement === link,
      keyboard: link.matches(":focus-visible"),
      visible: bounds.bottom > 0 && bounds.right > 0 && bounds.left < innerWidth &&
        bounds.top < innerHeight && link.contains(hit) && style.visibility === "visible" && style.opacity !== "0",
      outline: style.outline,
      boxShadow: style.boxShadow,
    };
  });
  assert.ok(focus.active && focus.keyboard && focus.visible, "O atalho precisa receber foco visível ao pressionar Tab");
  await skipLink.press("Enter");
  const result = await playwright.getByRole("heading", { name: heading, exact: true }).evaluate((element, selector) => {
    const rgb = (value) => {
      const match = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(value);
      return match ? match.slice(1, 4).map(Number).concat(Number(match[4] ?? 1)) : null;
    };
    const luminance = (color) => color.slice(0, 3).map((value) => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const textStyle = getComputedStyle(element);
    const text = rgb(textStyle.color);
    let background = null;
    let reason = null;
    for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor);
      const color = rgb(style.backgroundColor);
      if (style.backgroundImage !== "none" || style.opacity !== "1" ||
          style.mixBlendMode !== "normal" || style.backdropFilter !== "none" ||
          !color || (color[3] !== 1 && color[3] !== 0)) {
        reason = "Superfície composta";
        break;
      }
      if (color[3] === 1) {
        background = color;
        break;
      }
    }
    const large = Number.parseFloat(textStyle.fontSize) >= 24 ||
      (Number.parseFloat(textStyle.fontSize) >= 18.67 && Number(textStyle.fontWeight) >= 700);
    const light = background && text?.[3] === 1 && [luminance(text), luminance(background)].sort((a, b) => b - a);
    return {
      path: location.pathname,
      hash: location.hash,
      contentFocus: document.activeElement === document.querySelector(selector),
      widths: [document.documentElement.clientWidth, document.documentElement.scrollWidth],
      heading: element.textContent.trim(),
      color: textStyle.color,
      background,
      contrast: light ? (light[0] + 0.05) / (light[1] + 0.05) : null,
      contrastReason: light ? null : reason || "Fundo ou cor sem RGB opaco",
      threshold: large ? 3 : 4.5,
    };
  }, content);
  assert.equal(result.hash, content);
  assert.ok(result.contentFocus, "Ativar o atalho precisa mover o foco para o conteúdo");
  assert.equal(result.widths[0], result.widths[1], "Não deve haver rolagem horizontal");
  if (result.contrast !== null) assert.ok(result.contrast >= result.threshold, "Contraste abaixo do mínimo no título");
  return { ...result, focus };
}
