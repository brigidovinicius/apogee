export function safeJsonLd(data:Record<string,unknown>) {
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/gu,ch=>"\\u"+ch.charCodeAt(0).toString(16).padStart(4,"0"));
}
