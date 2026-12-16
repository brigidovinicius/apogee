import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, stat, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const sha = data => createHash("sha256").update(data).digest("hex");
const box = (type,size) => {
  const data = Buffer.alloc(size,23);
  data.writeUInt32BE(size);
  data.write(type,4);
  return data;
};

async function setup(t) {
  const root = await mkdtemp(path.join(tmpdir(),"apogee-library-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const actor = { member: null, access: "missing" };
  const mocks = {
    "node:path": { ...path, join: (base,...rest) => path.join(base === process.cwd() ? root : base,...rest) },
    "node:fs/promises": { ...await import("node:fs/promises"), statfs:async()=>({bavail:10e6,bsize:4096}) },
    "@/content/products": { AI_TEAM_SLUG:"course" },
    "@/lib/billing/course-store":{COURSE_SLUG:"course",courseAccess:async()=>actor.access},
    "@/lib/billing/community-store": {communityAccess:async()=>({active:actor.annual})},
    "@/lib/members/dal":{
      getMemberFromHeaders:async()=>actor.member,
    },
  };
  const load = opportunityLoader(mocks);
  const store = load("lib/courses/library.ts");
  const {partSize} = load("lib/courses/catalog.ts");
  const route = load("app/api/members/courses/[slug]/[asset]/route.ts");
  const read = (asset,range,method="GET",slug="course",track=false) => route[method](
    new Request("https://example.test"+(track ? "?trilha=1" : ""),{method,headers:range?{range}:{}}), {params:Promise.resolve({slug,asset})});
  const start = async (ext,data) => (await store.manage("a",{op:"start",ext,size:data.length,name:"Aula 01."+ext})).id;
  const write = async (ext,data) => {
    const id = await start(ext,data);
    for(let pos=0;pos<data.length;pos+=partSize) {
      const part=data.subarray(pos,pos+partSize);
      await store.savePart("a",id,pos/partSize,sha(part),part);
    }
    return id;
  };
  const movie = Buffer.concat([box("ftyp",24),box("mdat",partSize-28),box("moov",48)]);
  const save = input => store.manage("a",{op:"save",title:"Aula",module:1,position:1,ready:true,materials:[],revision:0,...input});
  return { actor, mocks, root, load, store, read, start, write, movie, save, partSize };
}

test("arquivo imutável, rascunho, prévia sem checkout, leitura após reinício e revogação",async t=>{
  const {actor,mocks,root,read,store,write,movie,save,partSize}=await setup(t);
  const video=await write("mp4",movie);
  const captions=await write("vtt",Buffer.from("WEBVTT\n\n00:00.000 --> 00:02.000\nTeste\n"));
  const pdf=await write("pdf",Buffer.from("%PDF-1.7\nfixture"));
  const csv=await write("csv",Buffer.from("c1,c2\n1,2"));
  const input={video,captions,materials:[pdf,csv]};
  await save({...input,ready:false});
  const manifest=await opportunityLoader(mocks)("lib/courses/library.ts").library();
  assert.equal(manifest.revision,1);
  assert.equal((await stat(path.join(root,"course-library/course",video,"0"))).mode & 0o777,0o600);
  assert.equal((await read(video)).status,401);
  actor.member={id:"a",role:"admin"};actor.access="inactive";
  assert.equal((await read(video)).status,200);
  actor.member={id:"student",role:"member"};actor.access="granted";
  assert.equal((await read(video)).status,404);
  const id=manifest.lessons[0].id;
  const outcome=await Promise.allSettled([1,2].map(()=>save({...input,id,revision:1})));
  assert.equal(outcome.filter(o=>o.status==="fulfilled").length,1);
  const start=partSize-7;
  const response=await read(video,"bytes="+start+"-"+(start+16));
  assert.equal(response.status,206);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),movie.subarray(start,start+17));
  assert.equal((await read(video,"bytes=-4")).headers.get("content-length"),"4");
  assert.equal((await read(video,"bytes=20-1")).status,416);
  assert.equal((await read(video,"bytes=0-","HEAD")).status,206);
  assert.equal((await read(captions)).headers.get("content-type"),"text/vtt; charset=utf-8");
  assert.match((await read(pdf)).headers.get("content-disposition"),/^attachment/);
  assert.equal((await read(csv)).status,200);
  assert.equal((await read(video,null,"GET","another")).status,404);
  for(actor.access of ["missing","verify","inactive"]) for(const asset of [pdf,video,captions,csv]){
    const res=await read(asset,"bytes=1-");
    assert.equal(res.status,403);
    assert.match(res.headers.get("cache-control"),/private, no-store/);
    assert.equal(await res.text(),"");
  }
  actor.access="granted";
  await store.manage("a",{op:"hide",revision:2,id});
  assert.equal((await read(video)).status,404);
});

test("rejeita partes trocadas, tipo falso, arquivos incompletos, colisões e referências fora do catálogo",async t=>{
  const {store,write,start,movie,save,partSize}=await setup(t);
  const video=await start("mp4",movie);
  const part=movie.subarray(0,partSize);
  await assert.rejects(store.savePart("b",video,0,sha(part),part));
  await assert.rejects(store.savePart("a",video,0,"bad",part));
  await assert.rejects(store.savePart("a","../",0,sha(part),part));
  await assert.rejects(store.savePart("a",video,1,sha(part),part));
  for(let n=0;n<2;n++) await store.savePart("a",video,0,sha(part),part);
  const other=Buffer.alloc(partSize);
  await assert.rejects(store.savePart("a",video,0,sha(other),other));
  await assert.rejects(save({video}));
  await assert.rejects(save({video:await write("mp4",Buffer.from("not video"))}));
  await assert.rejects(store.manage("a",{op:"start",name:"../x.mp4",size:5,ext:"mp4"}));
  await assert.rejects(store.manage("a",{op:"start",name:"x.mp4",size:2**31+1,ext:"mp4"}));
  const good=await write("mp4",movie);
  await assert.rejects(save({video:good,captions:await write("vtt",Buffer.from("bad"))}));
  await assert.rejects(save({video:good,materials:[await write("pdf",Buffer.from("bad"))]}));
  await save({video:good});
  await assert.rejects(save({video:good,revision:1}),/número/);
  await assert.rejects(save({video:good,position:2,revision:1}));
  assert.equal((await store.library()).revision,1);
});

test("upload só por administrador da origem esperada e com limite por parte",async t=>{
  const {load,actor,partSize}=await setup(t);
  const {POST}=load("app/api/admin/cursos/arquivos/route.ts");
  const origin="https://www.apogee.community";
  const send=(from=origin,over=false)=>POST(new Request(origin+"/api/admin/cursos/arquivos?part=0",{
    method:"POST",headers:{origin:from,host:"www.apogee.community","content-type":over?"application/octet-stream":"application/json",
      ...(over?{"content-length":String(partSize+1)}:{})},body:JSON.stringify({op:"start",name:"x.mp4",ext:"mp4",size:64})}));
  assert.equal((await send("https://example.test")).status,403);
  assert.equal((await send()).status,401);
  actor.member={role:"member"};
  assert.equal((await send()).status,403);
  actor.member={role:"admin",id:"a"};
  assert.equal((await send(origin,true)).status,413);
  assert.equal((await send()).status,200);
});

test("volume dedicado fica fora da imagem, do Git e dos outros serviços",async()=>{
  const read=f=>readFile(new URL("../"+f,import.meta.url),"utf8");
  for (const file of [".gitignore",".dockerignore"]) assert.match(await read(file),/^\/course-library\/$/m);
  const compose=await read("infra/site/docker-compose.yml");
  assert.equal(compose.split("course_library:/app/course-library").length,2);
  assert.match(compose.split("  benefit-monitor:")[0],/course_library:\/app\/course-library/);
  assert.match(await read("Dockerfile"),/chmod 700 \/app\/course-library/);
});

test("a trilha só entrega mídias prontas selecionadas, mesmo sem compra avulsa", async t => {
  const {actor,read,store,write,movie,save} = await setup(t);
  const video = await write("mp4", movie);
  const captions = await write("vtt", Buffer.from("WEBVTT\n\n"));
  const guide = await write("txt", Buffer.from("Guia de teste"));
  const track = (key, method = "GET") => read(key, null, method, "course", true);
  const input = {video, captions, materials:[guide]};
  await save(input);
  const {id} = (await store.library()).lessons[0];
  assert.equal((await track(video)).status, 401);
  actor.member = {id:"annual",role:"member"};
  actor.annual = true;
  assert.equal((await track(video)).status, 404);
  assert.equal((await track("aula.mp4")).status, 404);
  await assert.rejects(save({...input,id,track:true,module:4,revision:1}), /1 a 3/);
  await save({...input,id,track:true,revision:1});
  for (const key of [video, captions, guide]) {
    assert.equal((await track(key, "HEAD")).status, 200);
    assert.equal((await read(key)).status, 403);
  }
  assert.equal((await read(video,"bytes=0-9","GET","course",true)).status,206);
  actor.annual = false;
  actor.access = "granted";
  assert.equal((await track(video)).status,403);
  assert.equal((await read(video)).status,200);
  actor.member.role = "admin";
  assert.equal((await track(video)).status,200);
  await store.manage("a",{op:"hide",revision:2,id});
  assert.equal((await track(video)).status,404);
  assert.equal((await read(video)).status,200);
});
