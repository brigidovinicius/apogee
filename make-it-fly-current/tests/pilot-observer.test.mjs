import {test} from "node:test";
import assert from "node:assert/strict";
import {opportunityLoader} from "./helpers/load-opportunity-module.mjs";

function browser(t) {
  const load = opportunityLoader();
  const {pilotPages} = load("lib/pilot-contract.ts");
  const handlers = new Map(), values = new Map(), sent = [], timers = new Map();
  const location = new URL("https://example.test/comunidade");
  let tick, now = 0, width = 800, trustedFocus = true, invalid = false, control;
  class Element {
    isConnected = true;
    hasAttribute(){return false;}
    closest(selector) { if(selector==="[data-cj-post]")return this; return selector.startsWith("a[href]") && this instanceof Anchor ? this : null; }
    getBoundingClientRect() {return {top:10,left:10,width:120,height:40,right:130,bottom:50};}
    contains(node) { return node === this; }
    matches(selector) {return selector === "form[data-pilot-auth]" && this instanceof Form;}
  }
  class Form extends Element {
    querySelector(selector) {
      if (selector === ":invalid") return invalid;
      return selector.startsWith("button") ? control : null;
    }
  }
  class Anchor extends Element {getAttribute(name){return name==="data-cj-post" ? "featured" : null;}}
  class Mouse { isTrusted=true; type="click"; button=0; }
  const form = new Form();
  control = new Element();
  const document = {
    documentElement:{scrollHeight:1600},body:{},visibilityState:"visible",hidden:false,
    addEventListener(name,handler){handlers.set(name,handler);},
    removeEventListener(name){handlers.delete(name);},
    hasFocus:()=>trustedFocus,
    querySelector:selector=>selector==="form[data-pilot-auth]"?form:null,
    querySelectorAll:selector=>["P010","P027"].some(id=>selector===pilotPages[id].actions["annual.pay"][1])?[control]:[],
    elementFromPoint:()=>control,
  };
  const window = Object.assign(new EventTarget(),{
    location,clearInterval(){tick=null;},setInterval(fn){tick=fn;return 1;},
    setTimeout(fn){timers.set(fn,fn);return fn;},clearTimeout(fn){timers.delete(fn);},
    matchMedia:q=>({matches:q==="(max-width: 800px)" && width<=800}),
  });
  const navigator = {};
  const env={window,document,location,navigator,Element,HTMLAnchorElement:Anchor,HTMLFormElement:Form,
    MouseEvent:Mouse,MutationObserver:class { observe(){} disconnect(){} },performance:{now:()=>now},
    scrollY:0,innerWidth:800,innerHeight:800,getComputedStyle:()=>({visibility:"visible",opacity:"1"}),
    localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},
    fetch:async (url,options)=>{sent.push({url,...options});}};
  for(const [key,value] of Object.entries(env)){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key];});
  }
  const client=load("components/analytics/behavior-client.ts");
  const {observePilot,observeContent,watchArticleEntry,observeModel,watchModelEntry}=load("components/analytics/pilot-observer.ts");
  client.configureBehavior(true,true);
  return {client,load,form,control,Element,Anchor,Mouse,observePilot,observeContent,watchArticleEntry,observeModel,watchModelEntry,document,handlers,location,navigator,window,sent,
    focus:v=>{trustedFocus=v;},width:v=>{width=v;},invalid:v=>{invalid=v;},
    next:()=>{now+=250;tick?.();},flush:()=>{for(const fn of [...timers.values()])fn();},
    rows:()=>sent.flatMap(r=>JSON.parse(r.body).events),
    click:()=>handlers.get("click")(Object.assign(new Mouse(),{target:control})),
    submit:(extra={})=>handlers.get("submit")({type:"submit",target:form,isTrusted:true,...extra}),
    link:(path,extra={})=>{
      control=Object.assign(new Anchor(),{origin:location.origin,pathname:path,protocol:"https:"});
      handlers.get("click")(Object.assign(new Mouse(),{target:control,...extra}));
    },
  };
}

test("no telemetry before permission, on refusal, sensitive query, DNT, GPC, or withdrawal with a pending batch",t=>{
  const b=browser(t);
  assert.equal(b.observePilot("P010"),undefined);
  b.client.setBehaviorChoice("deny");
  assert.equal(b.observePilot("P010"),undefined);
  b.client.setBehaviorChoice("allow");
  b.navigator.doNotTrack="1";assert.equal(b.observePilot("P010"),undefined);
  b.navigator.doNotTrack="0";b.navigator.globalPrivacyControl=true;assert.equal(b.observePilot("P010"),undefined);
  b.navigator.globalPrivacyControl=false;
  b.location.search="?token=private";assert.equal(b.observePilot("P010"),undefined);
  b.location.search="";
  const stop=b.observePilot("P010");
  b.next(); b.client.setBehaviorChoice("deny"); b.flush(); b.submit(); stop();
  assert.equal(b.sent.length,0);
  assert.equal(b.handlers.size,0);
});

test("both annual forms count one trusted valid submit, pin the device, and start a new reading on restoration",t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  b.focus(false);
  const stop=b.observePilot("P010");
  b.width(801); b.next(); b.flush();
  assert.equal(b.rows().some(r=>r.event==="reading"),false);
  b.focus(true); b.click(); b.submit({isTrusted:false}); b.submit({defaultPrevented:true});
  b.invalid(true); b.submit(); b.invalid(false); b.flush();
  assert.equal(b.rows().some(r=>r.event==="attempt"),false);
  b.submit();
  assert.equal(b.rows().filter(r=>r.event==="attempt").length,1);
  assert.ok(b.rows().every(r=>r.device==="mobile"));
  b.window.dispatchEvent(new Event("pagehide"));
  b.window.dispatchEvent(Object.assign(new Event("pageshow"),{persisted:true}));
  b.next(); stop();
  assert.equal(b.rows().filter(r=>r.event==="reading").length,2);
  assert.equal(b.rows().filter(r=>r.event==="exposure").length,2);
  b.location.pathname="/membros/assinatura";
  const close=b.observePilot("P027");
  b.click(); b.submit(); close();
  assert.deepEqual(b.rows().filter(r=>r.event==="attempt").map(r=>[r.page,r.device]),[["P010","mobile"],["P027","desktop"]]);
  for(const req of b.sent){
    assert.equal(req.url,"/api/behavior");
    assert.equal(req.credentials,"omit");assert.equal(req.referrerPolicy,"no-referrer");
    assert.equal(req.headers["X-Apogee-Measurement"],"allow-v2");
    assert.doesNotMatch(req.body,/example|private|password|email/i);
  }
});

test("an internal arrival requires a matching change in the current document",t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  const end=b.observePilot("P010");
  b.link("/membros"); b.location.pathname="/membros"; end();
  const stop=b.observePilot("P026");
  b.link("/membros/ferramentas",{ctrlKey:true}); b.location.pathname="/membros/ferramentas"; stop();
  b.observePilot("P048")();
  assert.deepEqual(b.rows().filter(r=>r.event==="arrival").map(r=>r.target),["unknown","P010","unknown"]);
  assert.deepEqual(b.rows().filter(r=>r.event==="navigation").map(r=>r.target),["P026","P048"]);
});

test("signup has a submission class only on an eligible, consented screen",t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  assert.equal(b.client.authMeasurement("P036"),undefined);
  b.location.pathname="/membros/cadastro";
  const stop=b.observePilot("P036");
  b.width(801); b.submit();
  assert.equal(b.client.authMeasurement("P036"),"v2-mobile");
  assert.equal(b.client.authMeasurement("P043"),undefined);
  b.location.search="?invite=masked";
  assert.equal(b.client.authMeasurement("P036"),undefined);
  b.location.search="";
  b.flush();
  assert.deepEqual(b.rows().filter(r=>r.event==="signal").map(r=>r.target),["available","start","submit"]);
  b.client.setBehaviorChoice("deny");
  assert.equal(b.client.authMeasurement("P036"),undefined);
  stop();
  assert.ok(b.rows().every(r=>!["section","reading","navigation","arrival"].includes(r.event)));
});
test("recovery has no interaction listeners, even while a form is present",t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  b.location.pathname="/membros/esqueci-senha";
  const stop=b.observePilot("P045");
  for(const name of ["input","click","submit","playing","auxclick"])assert.equal(b.handlers.has(name),false);
  b.next();b.flush();stop();
  assert.deepEqual(b.rows(),[{page:"P045",device:"mobile",event:"view",target:"page"}]);
});
test("content collection needs matching server markers and never sends the title, path, filters or item pairs",t=>{
  const b=browser(t);
  const source="/blog/original", second="/blog/new-title";
  b.location.pathname=source;
  b.location.search="?busca=secret-search";
  let marker;
  b.document.querySelectorAll=s=>s==="[data-cj-page]" && marker?[{getAttribute:k=>marker[k],querySelector:()=>null,querySelectorAll:()=>[],contains:()=>true}]:[];
  const mount=(code,path)=>{
    marker={"data-cj-page":"P004","data-cj-item":code,"data-cj-path":path};
    return b.observeContent("P004",b.location.pathname);
  };
  b.client.setBehaviorChoice("deny");assert.equal(mount("K0001",source),undefined);
  b.client.setBehaviorChoice("allow");
  mount("K0001",second)();mount("anything",source)();b.flush();assert.equal(b.sent.length,0);
  const end=mount("K0001",source);
  b.location.search="?tema=personal";
  b.next();b.link(second);
  b.location.pathname=second;end();
  const close=mount("K0002",second);
  b.next();close();
  const rows=b.rows();
  assert.deepEqual(rows.filter(r=>r.event==="view").map(r=>r.item),["K0001","K0002"]);
  assert.deepEqual(rows.filter(r=>r.event==="arrival").map(r=>r.target),["unknown","other"]);
  assert.deepEqual(rows.filter(r=>r.event==="navigation").map(r=>r.target),["other"]);
  for(const request of b.sent){
    assert.equal(request.headers["X-Apogee-Measurement"],"allow-v3");
    assert.equal(request.credentials,"omit");assert.equal(request.referrerPolicy,"no-referrer");
    assert.doesNotMatch(request.body,/original|new-title|busca|secret-search|personal|tema|blog/);
    assert.equal(new Set(JSON.parse(request.body).events.map(r=>r.item)).size,1);
  }
  const before=b.sent.length;
  const revoke=mount("K0002",second);b.client.setBehaviorChoice("deny");revoke();b.flush();
  assert.equal(b.sent.length,before);
});
test("a trusted same-tab card click labels only the next post opening",t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  for(const [extra,expected] of [[{},"featured"],[{ctrlKey:true},"unknown"],[{isTrusted:false},"unknown"]]){
    b.location.pathname="/blog";
    const stop=b.watchArticleEntry();
    b.link("/blog/novo",extra);
    stop();
    assert.equal(b.sent.length,0);
    b.location.pathname="/blog/novo";
    b.observePilot("P004","K0003")();
    assert.equal(b.rows().find(e=>e.event==="arrival").target,expected);
    b.sent.length=0;
  }
});
test("page journeys scope controls to the screen, track allowed transitions and discard withdrawn data",t=>{
  const b=browser(t);
  const {pageModels,isPageEvent,modelId}=opportunityLoader()("lib/page-contract.ts");
  const selector=pageModels.P018.actions["products.interest"][1];
  const root={contains:()=>true,querySelector:()=>null,
    querySelectorAll:s=>s===selector?[b.document.elementFromPoint()]:[]};
  b.document.querySelector=s=>s==="main#experiencia"?root:null;
  b.location.pathname="/loja";
  const start=()=>b.observeModel("P018","/loja");
  assert.equal(start(),undefined);
  b.client.setBehaviorChoice("allow");
  b.location.search="?token=private";
  assert.equal(start(),undefined);
  b.location.search="";
  const cancel=start();
  b.client.setBehaviorChoice("deny"); b.flush();cancel();
  assert.equal(b.sent.length,0);
  b.client.setBehaviorChoice("allow");
  b.location.pathname="/";
  const off=b.watchModelEntry("/");
  b.link("/loja"); b.location.pathname="/loja"; off();
  const stop=start();
  b.click();b.click();b.next();
  b.link("/beneficios"); b.location.pathname="/beneficios";stop();
  const targets=key=>b.rows().filter(r=>r.event===key).map(r=>r.target);
  assert.deepEqual(targets("arrival"),["home"]);
  assert.deepEqual(targets("goal"),["page"]);
  assert.deepEqual(targets("click"),["products.interest","other.link"]);
  assert.deepEqual(targets("repeat"),["products.interest"]);
  assert.deepEqual(targets("any_click"),["page"]);
  assert.deepEqual(targets("navigation"),[modelId("/beneficios")]);
  assert.ok(b.rows().every(isPageEvent));
  for(const r of b.sent){
    assert.equal(r.headers["X-Apogee-Measurement"],"allow-v4");
    assert.equal(r.credentials,"omit");assert.equal(r.referrerPolicy,"no-referrer");
    assert.doesNotMatch(r.body,/example|private|loja|beneficios|token/i);
  }
});

test("opening-only screens have no action handlers and dynamic pages require a successful render",t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  b.location.pathname="/membros/beneficios/opaque-123";
  b.observeModel("P030",b.location.pathname)();
  assert.equal(b.sent.length,0);
  b.document.querySelector=s=>s==="main#experiencia"?{}:null;
  b.location.pathname="/oportunidades";
  b.observeModel("P019",b.location.pathname)();
  assert.equal(b.sent.length,0);
  b.document.querySelector=s=>s==="#conteudo-membro"?{}:null;
  b.location.pathname="/membros/notificacoes";
  assert.equal(b.watchModelEntry(b.location.pathname),undefined);
  const stop=b.observeModel("P050",b.location.pathname);
  assert.equal(b.handlers.has("click"),false);
  b.next();b.next();stop();
  assert.deepEqual(b.rows(),[{page:"P050",device:"mobile",event:"view",target:"page"}]);
});
test("calendar access is a monitored action, independent of opening an opportunity and the end position", t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  const spec=b.load("lib/page-contract.ts").pageModels.P006;
  const gate=Object.assign(new b.Anchor(),{pathname:"/membros/radar/acesso",origin:b.location.origin,protocol:"https:"});
  b.location.pathname="/calendarios/olimpiadas-cientificas";
  b.document.elementFromPoint=()=>gate;
  const selectors=[spec.actions["list.access"][1],spec.actions["list.continueSave"][1],spec.sections.list[1]];
  const root={contains:el=>el===gate,querySelectorAll:s=>selectors.includes(s)?[gate]:[]};
  b.document.querySelector=()=>root;
  const stop=b.observeModel("P006",b.location.pathname);
  b.next();b.next();
  const click=(props={})=>b.handlers.get("click")(Object.assign(new b.Mouse(),{target:gate,...props}));
  click({isTrusted:false});click({target:new b.Element()});click();click();
  stop();
  const targets=e=>b.rows().filter(r=>r.event===e).map(r=>r.target);
  assert.deepEqual(targets("click"),["list.access"]);
  assert.deepEqual(targets("repeat"),["list.access"]);
  assert.deepEqual(targets("navigation"),["P063"]);
  assert.deepEqual(targets("last"),["list"]);
  assert.deepEqual(targets("any_click"),["page"]);
  for(const e of ["goal","result","quiet"])assert.deepEqual(targets(e),[]);
  assert.doesNotMatch(JSON.stringify(b.rows()),/olimpiadas|\?|href/);
});

test("a calendar submit is counted once and only its original reading may receive the outcome", t=>{
  const b=browser(t);
  const {takeCalendarReceipt}=b.load("components/analytics/calendar-receipt.ts");
  const spec=b.load("lib/page-contract.ts").pageModels.P052;
  const remove=new b.Element();
  const submitterSelector="form button[type=submit]";
  for(const el of [b.control,remove])el.closest=s=>s.startsWith(submitterSelector)?el:null;
  b.document.querySelector=()=>({
    contains:()=>true,querySelectorAll:s=>s===spec.actions["agenda.save"][1]?[b.control]:s===spec.actions["agenda.remove"][1]?[remove]:[],
  });
  b.location.pathname="/membros/meu-calendario";
  b.client.setBehaviorChoice("allow");
  const stop=b.observeModel("P052",b.location.pathname);
  b.click();b.submit({submitter:b.control});
  const first=takeCalendarReceipt(b.form);
  assert.equal(takeCalendarReceipt(b.form),undefined);
  first("ok");first("ok");
  b.submit({submitter:remove});takeCalendarReceipt(b.form)("error");
  b.submit({submitter:b.control});takeCalendarReceipt(b.form)("redirect");
  b.submit({submitter:remove});
  const pending=takeCalendarReceipt(b.form);
  b.flush();
  b.client.setBehaviorChoice("deny");b.client.setBehaviorChoice("allow");
  pending("ok");stop();
  const targets=e=>b.rows().filter(r=>r.event===e).map(r=>r.target);
  assert.deepEqual(targets("result"),["save.ok","remove.error","save.redirect"]);
  assert.deepEqual(targets("click"),["agenda.save","agenda.remove"]);
  assert.deepEqual(targets("repeat"),["agenda.save","agenda.remove"]);
  assert.deepEqual(targets("any_click"),["page"]);
  assert.deepEqual(targets("goal"),[]);
});

test("anonymous control kinds ignore text, disabled controls, untrusted events and consent widgets",t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  b.location.pathname="/calendarios";
  b.document.querySelector=()=>({contains:()=>true,querySelectorAll:()=>[]});
  const stop=b.observeModel("P005",b.location.pathname);
  const button=new b.Element();
  button.textContent="private text";
  button.closest=s=>s.includes("[data-ap-consent]")?button:s.startsWith("button,")?button:null;
  const click=props=>b.handlers.get("click")(Object.assign(new b.Mouse(),{target:button,...props}));
  click();
  button.closest=s=>s.startsWith("button,")?button:null;
  click({isTrusted:false});click();click();
  stop();
  assert.deepEqual(b.rows().filter(r=>r.target==="other.button").map(r=>r.event),["click","repeat"]);
  assert.doesNotMatch(JSON.stringify(b.rows()),/private text/);
});
test("a filter navigation can replace the calendar root without counting another opening", t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  b.location.pathname="/calendarios/hackathons";
  const spec=b.load("lib/page-contract.ts").pageModels.P006;
  const next=new b.Element();
  let root={isConnected:true,contains:el=>el===b.control,querySelectorAll:s=>s===spec.actions["toolbar.month"][1]?[b.control]:[]};
  b.document.querySelector=()=>root;
  const stop=b.observeModel("P006",b.location.pathname);
  b.click();
  root.isConnected=false;
  root={isConnected:true,contains:el=>el===next,querySelectorAll:s=>s===spec.actions["toolbar.next"][1]?[next]:[]};
  b.location.search="?mes=2027-03";
  b.handlers.get("click")(Object.assign(new b.Mouse(),{target:next}));
  b.click();stop();
  assert.deepEqual(b.rows().filter(r=>r.event==="click").map(r=>r.target),["toolbar.month","toolbar.next"]);
  assert.equal(b.rows().filter(r=>r.event==="view").length,1);
  assert.doesNotMatch(JSON.stringify(b.rows()),/hackathons|2027/);
});
test("traffic classification waits for a late gesture, without splitting an opening on navigation",t=>{
  const b=browser(t);
  b.navigator.webdriver=false;
  b.navigator.userActivation={isActive:false};
  b.client.setBehaviorChoice("allow");
  const release=b.client.beginTraffic();
  const stop=b.observePilot("P010");
  for(let i=0;i<28;i++)b.next();
  b.flush();
  assert.equal(b.sent.length,0);
  b.navigator.userActivation.isActive=true;
  b.click();
  b.flush();
  release();
  stop();
  assert.ok(b.sent.length>0);
  assert.ok(b.sent.every(r=>r.headers["X-Apogee-Context"]==="active"));
  assert.equal(b.rows().filter(r=>r.event==="view").length,1);
  assert.doesNotMatch(JSON.stringify(b.rows()),/webdriver|active|agent|fingerprint|userActivation/);
});

test("an idle reading is inconclusive, short visits flush, and consent withdrawal discards the wait",t=>{
  const b=browser(t);
  b.navigator.webdriver=false;
  b.navigator.userActivation={isActive:false};
  assert.equal(b.client.beginTraffic(),undefined);
  b.client.setBehaviorChoice("allow");
  const start=()=>{const release=b.client.beginTraffic();const stop=b.observePilot("P010");return ()=>{release();stop();};};
  const first=start();
  for(let i=0;i<63;i++)b.next();
  b.flush();
  assert.ok(b.sent.length>0);
  b.navigator.userActivation.isActive=true;
  b.click();first();
  assert.ok(b.sent.every(r=>r.headers["X-Apogee-Context"]==="unknown"));
  b.navigator.userActivation.isActive=false;
  const second=start();
  second();
  assert.equal(b.rows().filter(r=>r.event==="view").length,2);
  const old=b.sent.length;
  const third=start();b.flush();b.client.setBehaviorChoice("deny");third();b.flush();
  assert.equal(b.sent.length,old);
});

test("webdriver wins over focus and activation, and a new opening gets a new signal",t=>{
  const b=browser(t);
  b.client.setBehaviorChoice("allow");
  b.navigator.webdriver=true;b.navigator.userActivation={isActive:true};
  const release=b.client.beginTraffic();
  b.client.trackBehavior("page_view","view","calendar_detail","mobile");
  release();
  assert.equal(b.sent[0].headers["X-Apogee-Context"],"webdriver");
  b.navigator.webdriver=false;b.focus(false);
  const second=b.client.beginTraffic(false);
  assert.equal(b.client.trafficContext(),"unknown");
  second();
  assert.equal(b.client.trafficContext(),undefined);
});

test("Grok counts a tap on a decorative app icon once, respecting untrusted, hidden and excluded controls",t=>{
  const b=browser(t);
  const spec=b.load("lib/pilot-contract.ts").pilotPages.P024;
  b.location.pathname=spec.path;
  b.location.search="?utm_source=fb&utm_medium=paid_social&utm_campaign=120255963219660790&utm_term=120255963219670790&utm_content=120255963219640790";
  b.client.setBehaviorChoice("allow");
  const button=b.control;
  const icon=Object.assign(new b.Element(),{parentElement:button});
  let excluded=false, hidden=false;
  b.document.querySelectorAll=s=>[spec.actions["demo.uber"][1],spec.actions["demo.preview"][1]].includes(s)?[button]:[];
  icon.closest=s=>{
    if(s==="button,a[href],summary")return button;
    if(s.includes("[aria-hidden=true]") || (excluded && s.includes("[data-no-measurement]")))return icon;
    return null;
  };
  button.closest=s=>hidden && s.includes("[aria-hidden=true]")?button:null;
  const stop=b.observePilot("P024");
  const tap=(isTrusted=true)=>b.handlers.get("click")(Object.assign(new b.Mouse(),{target:icon,isTrusted}));
  tap(false);
  excluded=true;tap();excluded=false;
  hidden=true;tap();hidden=false;
  b.flush();
  assert.equal(b.rows().some(r=>r.event==="click"),false);
  tap();stop();
  assert.deepEqual(b.rows().filter(r=>["click","repeat"].includes(r.event)).map(r=>[r.event,r.target]),[["click","demo.uber"]]);
  assert.deepEqual(b.rows().filter(r=>r.event==="signal").map(r=>r.target),["R01.view.page","R01.click.demo.uber"]);
});

test("Grok tracks only fixed R2 categories once per authorized view, without URLs or raw marketing IDs",t=>{
  const b=browser(t);
  const {pilotPages,isPilotEvent}=b.load("lib/pilot-contract.ts");
  const spec=pilotPages.P024;
  b.location.pathname=spec.path;
  b.location.search="?utm_source=ig&utm_medium=paid_social&utm_campaign=120255963219660790&utm_term=120255963219670790&utm_content=120255963219650790&fbclid=TestClickId1234";
  b.document.querySelectorAll=selector=>selector===spec.actions["offer.buy"][1]?[b.control]:[];
  b.document.querySelector=selector=>selector===spec.sections.demo[1]?b.control:null;
  assert.equal(b.observePilot("P024"),undefined);
  b.client.setBehaviorChoice("allow");
  const stop=b.observePilot("P024");
  b.next(); b.next(); b.next();
  b.click(); b.click(); b.flush(); stop();
  assert.ok(b.rows().every(isPilotEvent));
  assert.deepEqual(b.rows().filter(r=>r.event==="signal").map(r=>r.target).sort(),["E14.click.offer.buy","E14.section.demo","E14.view.page"]);
  assert.equal(b.rows().filter(r=>r.event==="click" && r.target==="offer.buy").length,1);
  assert.doesNotMatch(JSON.stringify(b.sent),/TestClickId|120255963|utm_|fbclid/);
  assert.equal(isPilotEvent({page:"P024",event:"signal",target:"private.view.page",device:"mobile"}),false);
});
