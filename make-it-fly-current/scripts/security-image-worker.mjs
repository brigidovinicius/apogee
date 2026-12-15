import { createImageServer } from "./security-image-server.mjs";
import { convertRaster } from "../lib/security/raster.ts";
import sharp from "sharp";

sharp.cache(false);
sharp.concurrency(1);
createImageServer(convertRaster).listen(8081,"0.0.0.0");
