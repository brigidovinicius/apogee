import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { createImageServer } from "../scripts/security-image-server.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("private image protocol validates input and output and never falls back to an in-process decoder",async t=>{
  const load=opportunityLoader();
  const {convertRaster}=load("lib/security/raster.ts");
  const server=createImageServer(convertRaster);
  await new Promise((done,fail)=>server.once("error",fail).listen(0,"127.0.0.1",done));
  const original=globalThis.fetch;
  const env={...process.env};
  t.after(async()=>{
    process.env=env;globalThis.fetch=original;
    server.closeAllConnections();
    await new Promise(done=>server.close(done));
  });
  const base="http://127.0.0.1:"+server.address().port;
  process.env.APOGEE_SECURITY_MODE="enforce";
  globalThis.fetch=(url,o)=>{
    assert.equal(new URL(url).origin,"http://image-worker:8081");
    assert.deepEqual(Object.keys(o.headers),["Content-Type"]);
    return original(base+new URL(url).pathname,o);
  };
  const {convertUpload}=load("lib/security/image.ts");
  const data=await sharp({create:{width:630,height:600,channels:3,background:"#fafafa"}})
    .withExif({IFD0:{Copyright:"synthetic"}}).jpeg().toBuffer();
  for (const target of ["gallery","article","avatar"]) {
    const result=await convertUpload(data,"image/jpeg",target);
    const meta=await sharp(result.data).metadata();
    assert.equal(meta.format,"webp");assert.equal(meta.exif,undefined);
    assert.equal(result.info.width,meta.width);assert.equal(result.info.height,meta.height);
  }
  await assert.rejects(convertUpload(data,"image/png","avatar"));
  await assert.rejects(convertUpload(Buffer.alloc(200),"image/jpeg","avatar"));
  globalThis.fetch=async()=>new Response("bad",{headers:{"content-type":"image/webp","content-length":"3","x-width":"1","x-height":"1"}});
  await assert.rejects(convertUpload(data,"image/jpeg","avatar"));
  globalThis.fetch=async()=>{throw Error("worker offline");};
  await assert.rejects(convertUpload(data,"image/jpeg","avatar"),/worker offline/);
});
