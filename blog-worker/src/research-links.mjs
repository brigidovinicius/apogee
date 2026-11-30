import {referenceUrl} from './corroboration.mjs';
// Old journal citations often use HTTP. Upgrade only the official DOI resolver;
// other HTTP links, credentials and unregistered redirect destinations stay blocked.
export function canonicalResearchUrl(value,base){
  if(typeof value!=='string'||!value.trim()||value.trim().startsWith('#'))throw new TypeError('Missing research document URL');
  const u=new URL(value,base);
  if(u.protocol==='http:'&&!u.username&&!u.password&&!u.port&&['doi.org','dx.doi.org'].includes(u.hostname)&&/^\/10\.\d{4,9}\//i.test(u.pathname))u.protocol='https:';
  return referenceUrl(u.href);
}

// The public article reader accepts HTML, including extensionless paths.
export function isArticlePath(pathname){
  let path;
  try{path=decodeURIComponent(pathname).replace(/\/+$/,'');}catch{return false;}
  return !!path&&!/(?:^|\/)(?:undefined|null)$/i.test(path)&&!/\.(?:gif|jpe?g|png|svg|webp|avif|mp4|pdf|txt|xml|json|csv|xlsx?|docx?|pptx?|zip)$/i.test(path);
}
