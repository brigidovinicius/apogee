import { createServer } from "node:http";
export function createImageServer(convertRaster) {
  let busy=false;
  const server=createServer({maxHeaderSize:2048,requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
    const deny=status=>{res.writeHead(status,{"Cache-Control":"no-store","Connection":"close"});res.end();};
    if (req.method==="GET" && req.url==="/health") return deny(204);
    if (req.method!=="POST" || !["/avatar","/gallery","/article"].includes(req.url)) return deny(404);
    if (busy) return deny(503);
    const n=Number(req.headers["content-length"]);
    if (!Number.isSafeInteger(n) || n<100 || n>5*1024*1024) return deny(413);
    busy=true;
    const limit=setTimeout(()=>req.destroy(),10000);
    try {
      const parts=[];
      let size=0;
      for await (const chunk of req) {
        size+=chunk.length;
        if(size>n) return deny(413);
        parts.push(chunk);
      }
      if (size!==n) return deny(400);
      clearTimeout(limit);
      const result=await convertRaster(Buffer.concat(parts),req.headers["content-type"],req.url.slice(1));
      if (!result) return deny(413);
      res.writeHead(200,{"Content-Type":"image/webp","Content-Length":result.data.length,
        "X-Width":result.info.width,"X-Height":result.info.height,"Cache-Control":"no-store"});
      res.end(result.data);
    } catch { if (!res.headersSent) deny(400); }
    finally {clearTimeout(limit);busy=false;}
  });
  server.maxConnections=8;
  server.keepAliveTimeout=1000;
  return server;
}
