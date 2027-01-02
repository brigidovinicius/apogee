import assert from 'node:assert/strict';
import test from 'node:test';
import { opportunityLoader } from './helpers/load-opportunity-module.mjs';

test('collection copy feedback belongs to the link actually written, including after rotation', async t => {
  let state;
  const load = opportunityLoader({
    react: { useState(initial) {
      if (state === undefined) state = initial;
      return [state, value => { state = value; }];
    } },
    './collection-form': { CollectionMutationForm: () => null },
    '@/app/membros/colecoes/actions': { shareCollectionAction: () => {} },
  });
  const { CollectionShare } = load('components/opportunities/collection-share.tsx');
  const button = url => CollectionShare({ id: 'example', url }).props.children[2].props.children
    .find(node => node.type === 'button');
  const previous = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  t.after(() => {
    if (previous) Object.defineProperty(navigator, 'clipboard', previous);
    else delete navigator.clipboard;
  });
  const clipboard = { writeText: async value => { assert.equal(value, 'first'); } };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard });
  await button('first').props.onClick();
  assert.equal(button('first').props.children, 'Link copiado');
  assert.equal(button('second').props.children, 'Copiar link');
  clipboard.writeText = async () => { throw new Error('clipboard denied'); };
  await button('second').props.onClick();
  assert.equal(button('second').props.children, 'Copiar link');
  clipboard.writeText = async value => { assert.equal(value, 'second'); };
  await button('second').props.onClick();
  assert.equal(button('second').props.children, 'Link copiado');
});
