import assert from 'node:assert/strict';
import test from 'node:test';
import {opportunityLoader} from './helpers/load-opportunity-module.mjs';
const load=opportunityLoader();
const {communityReturnPath,annualResourceLabel}=load('lib/billing/community-navigation.ts');
test('annual journey preserves product context and strips unrelated, private or external destinations',()=>{
  for(const path of ['/membros','/membros/beneficios','/membros/ferramentas','/membros/ferramentas?categoria=video','/membros/oportunidades/event-1']) assert.equal(communityReturnPath(path),path);
  assert.equal(communityReturnPath('/membros/ferramentas?categoria=video&token=private&email=private'),'/membros/ferramentas?categoria=video');
  for(const path of ['/membros/trilha/primeiro-deploy?token=secret','/membros/trilha#atividade-2','https://evil.test/membros/trilha','//evil.test/membros/trilha','/membros\\@evil.test','/membros/trilha?token=secret','/admin','/membros/assinatura','/membros/trilha\n']) assert.equal(communityReturnPath(path),'/membros/oportunidades',path);
});
test('the annual plan returns to the implementation track for a saved guide URL',()=>{
  for (const [path,label] of [['/membros/trilha','Abrir trilhas'],
    ['/membros/trilha/implementacao','Abrir a Trilha de Implementação'],
    ['/membros/trilha/aprendizagem','Abrir a Trilha de Aprendizagem'],
    ['/membros/trilha/primeiro-deploy','Abrir a Trilha de Implementação']]) {
    assert.equal(communityReturnPath(path),path.endsWith('/primeiro-deploy') ? '/membros/trilha/implementacao' : path);
    assert.equal(annualResourceLabel(path),label);
    for (const unsafe of [path+'/extra',path+'?token=private',path+'#private','https://evil.test'+path]) {
      assert.equal(communityReturnPath(unsafe),'/membros/oportunidades');
    }
  }
});
test('functional and Stripe review use real public forms, production never exposes local studies',()=>{
  const saved={...process.env};
  try {
    Object.assign(process.env,{NODE_ENV:'development',APOGEE_LOCAL_PREVIEW:'1',APOGEE_FUNCTIONAL_REVIEW:'1',STRIPE_MODE:'test',DATABASE_URL:'postgres://synthetic@127.0.0.1:9999/own'});
    const guards=load('lib/offer-preview.ts');
    assert.equal(guards.localStaticOfferPreview(),false);assert.equal(guards.localOfferPreview(),true);
    process.env.APOGEE_FUNCTIONAL_REVIEW='0';process.env.APOGEE_STRIPE_SANDBOX_REVIEW='1';process.env.STRIPE_SECRET_KEY='sk_test_Synthetic';assert.equal(guards.localStaticOfferPreview(),false);
    process.env.NODE_ENV='production';assert.equal(guards.localStaticOfferPreview(),false);assert.equal(guards.localFunctionalReview(),false);
  } finally { for(const k of Object.keys(process.env)) if(!(k in saved))delete process.env[k];Object.assign(process.env,saved); }
});

test("general sign-up compares plans and purpose-specific registration preserves its destination", () => {
  const { registrationEntryPath, communityPlansPath } = load("lib/billing/community-navigation.ts");
  assert.equal(registrationEntryPath("/membros"), "/comunidade#planos");
  for (const next of ["/membros/beneficios?q=IA", "/membros/oportunidades/event-1"]) {
    assert.equal(registrationEntryPath(next), "/comunidade?next=" + encodeURIComponent(next) + "#planos");
  }
  for (const next of ["/membros/ativar-assinatura", "/membros/convite?token=example", "/sala/example"]) {
    assert.equal(registrationEntryPath(next), "/membros/cadastro?next=" + encodeURIComponent(next));
  }
  assert.doesNotMatch(communityPlansPath("https://example.org/?token=private"), /private|example/);
});
