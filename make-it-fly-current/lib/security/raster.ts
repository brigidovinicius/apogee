import sharp from "sharp";

// Restrict decoder selection before handing bytes to libvips. Do not accept animated images.
export async function verifyRaster(input:Buffer, mime:string, pixels:number) {
  const type = input.subarray(0,3).equals(Buffer.from([255,216,255])) ? "jpeg"
    : input.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "png"
    : input.subarray(0,4).toString("latin1")==="RIFF" && input.subarray(8,12).toString("latin1")==="WEBP" ? "webp" : null;
  if (!type || mime!=="image/"+type) throw Error("Formato inválido");
  const meta=await sharp(input,{limitInputPixels:pixels,failOn:"warning"}).metadata();
  if (meta.format!==type || !meta.width || !meta.height || meta.width*meta.height>pixels ||
      (meta.pages??1)!==1 || meta.width>16000 || meta.height>16000)
    throw Error("Imagem fora dos limites");
  return meta;
}
export type Purpose = "avatar" | "gallery" | "article";
const profile={
  avatar:{dimensions:[512,384],quality:[80,65,50],max:256*1024},
  gallery:{dimensions:[2400,1800,1400,1100],quality:[82,68,54],max:3*1024*1024},
  article:{dimensions:[2000,1600,1200],quality:[82,68,54],max:2*1024*1024},
};

export async function convertRaster(input:Buffer,mime:string,purpose:Purpose) {
  if (!Object.hasOwn(profile,purpose) || input.length<100 || input.length>5*1024*1024 ||
      (purpose==="gallery" && (mime==="image/png" || input.length>3*1024*1024))) throw Error("Entrada inválida");
  const pixels=purpose==="avatar"?20_000_000:40_000_000;
  const spec=profile[purpose];
  const started=Date.now();
  await verifyRaster(input,mime,pixels);
  for (const dimension of spec.dimensions) for (const quality of spec.quality) {
    if (Date.now()-started>8000) throw Error("Tempo esgotado");
    const output=await sharp(input,{limitInputPixels:pixels,failOn:"warning"}).timeout({seconds:5})
      .rotate().resize({width:dimension,height:dimension,fit:purpose==="avatar"?"cover":"inside",
        position:purpose==="avatar"?"attention":"center",withoutEnlargement:true})
      .webp({quality,effort:4}).toBuffer({resolveWithObject:true});
    if (output.data.length<=spec.max) return output;
  }
  return undefined;
}
