import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { areaForPath, usesApogeeDesign } from '../components/site/design-scope.mjs';

const source = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('homepage theme covers public, member and admin routes, excluding the whole event', () => {
  for (const path of ['/', '/oportunidades', '/oportunidades/avisos', '/blog', '/blog/uma-ideia', '/galeria', '/loja', '/gerenciar-galeria', '/login', '/membros', '/membros/entrar', '/membros/cadastro', '/membros/oportunidades', '/membros/perfil/editar', '/membros/forum/tecnologia/novo', '/admin', '/admin/radar', '/admin/posts/123', '/home-robonauta', '/makeitfly-extra']) {
    assert.equal(usesApogeeDesign(path), true, path);
  }
  for (const path of ['/comunidade', '/gravacao', '/evento-openai', '/evento-openai/ao-vivo', '/makeitfly', '/makeitfly/', '/makeitfly/participar', '/makeitfly/participar/etapa', null, undefined]) {
    assert.equal(usesApogeeDesign(path), false, String(path));
  }
});

test('route changes preserve server children and render no theme DOM on event routes', async () => {
  const { createRequire } = await import('node:module');
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const ts = (await import('typescript')).default;
  const require = createRequire(import.meta.url);
  let pathname = '/membros';
  const compiled = ts.transpileModule(await source('components/site/apogee-design-system.tsx'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(specifier => {
    if (specifier === 'next/navigation') return { usePathname: () => pathname };
    if (specifier === './design-scope.mjs') return { areaForPath, usesApogeeDesign };
    if (specifier.endsWith('.css')) return { scope: 'theme' };
    return require(specifier);
  }, mod, mod.exports);
  const child = createElement('main', { id: 'experiencia' }, createElement('form', { action: '/existing-handler' }, createElement('button', { type: 'submit' }, 'Salvar')));
  const original = renderToStaticMarkup(child);
  const render = (signedIn = false) => renderToStaticMarkup(createElement(mod.exports.ApogeeDesignSystem, { signedIn }, child));
  for (pathname of ['/comunidade', '/gravacao', '/evento-openai', '/makeitfly', '/makeitfly/participar']) assert.equal(render(), original);
  for (pathname of ['/', '/admin', '/membros', '/galeria', '/blog']) {
    const html = render();
    assert.ok(html.includes('data-apogee-design'));
    assert.match(html, /data-ap-layout="site"/);
    assert.ok(html.includes(original), 'existing form and server-rendered children remain intact');
  }
  for (pathname of ['/membros', '/membros/beneficios', '/membros/oportunidades/para-voce', '/membros/perfil/editar']) {
    assert.match(render(true), /data-ap-identity="members"/);
    assert.doesNotMatch(render(), /data-ap-identity/);
  }
  for (pathname of ['/admin', '/membros-extra', '/blog', '/makeitfly/participar']) {
    assert.doesNotMatch(render(true), /data-ap-identity/);
  }
  pathname = '/membros/oportunidades';
  assert.match(render(true), /data-ap-identity="radar"/);
  assert.match(render(), /data-ap-identity="radar"/);
});

test('area artwork follows the destination on public routes and nested member links', () => {
  for (const [href, area] of [
    ['/', 'home'], ['/oportunidades', 'radar'], ['/membros/oportunidades', 'radar'],
    ['/membros/ferramentas?categoria=skills', 'ferramentas'], ['/membros/trilha', 'trilha'],
    ['/membros/beneficios/oferta', 'beneficios'], ['/membros/protecao?next=%2Fmembros', 'protecao'],
    ['/membros', 'home'], ['/membros/entrar', 'perfil'], ['/makeitfly', undefined],
  ]) assert.equal(areaForPath(href), area, href);
});

test('brand signature and component titles are legible without a clipped background', async () => {
  const shared = await source('public/design-system/apogee.css');
  const overrides = await source('public/design-system/interface.css');
  const store = await source('components/ui/commerce-hero.module.css');
  const lunar = await source('components/ui/lunar-gravity-card.tsx');
  const signature = [...(shared + overrides).matchAll(/\[data-ap-signature\]\s*\{([^}]*)\}/g)].map(m => m[1]).join('\n');
  assert.match(signature, /color:\s*var\(--ap-brand-sky\)/);
  assert.match(signature, /font-family:\s*var\(--ap-display\)/);
  assert.match(store, /\.title > span:first-child\s*\{[^}]*var\(--ap-identity-cobalt/);
  assert.doesNotMatch(signature + store, /background-clip:\s*text|text-fill-color:\s*transparent|ap-material-light/);
  assert.match(lunar, /var\(--ap-brand-sky,/);
  assert.doesNotMatch(lunar, /text-transparent|bg-clip-text/);
});
