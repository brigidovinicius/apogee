import "server-only";
import { convertRaster, type Purpose } from "./raster";

export async function convertUpload(input:Buffer,mime:string,purpose:Purpose) {
  if (process.env.NODE_ENV!=="production" && process.env.APOGEE_SECURITY_MODE!=="enforce")
    return convertRaster(input,mime,purpose);
  const response=await fetch("http://image-worker:8081/"+purpose,{
    method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000),
    headers:{"Content-Type":mime},body:new Uint8Array(input),
  });
  if (response.status===413) return undefined;
  const limit=purpose==="avatar"?512:purpose==="gallery"?2400:2000;
  const max=purpose==="avatar"?256*1024:purpose==="gallery"?3*1024*1024:2*1024*1024;
  const width=Number(response.headers.get("x-width")),height=Number(response.headers.get("x-height"));
  const size=Number(response.headers.get("content-length"));
  if(response.status!==200 || response.headers.get("content-type")!=="image/webp" ||
     response.headers.has("content-encoding") || !Number.isSafeInteger(size) || size<=0 || size>max ||
     ![width,height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=limit)) {
    await response.body?.cancel();
    throw Error("Imagem indisponível");
  }
  const data=Buffer.from(await response.arrayBuffer());
  if(data.length!==size || data.subarray(0,4).toString("latin1")!=="RIFF" ||
     data.subarray(8,12).toString("latin1")!=="WEBP" || data.readUInt32LE(4)+8!==size)
    throw Error("Imagem inválida");
  return {data,info:{width,height}};
}
