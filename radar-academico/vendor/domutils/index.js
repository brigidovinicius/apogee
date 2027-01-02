// Cheerio 1.2 and css-select 5 still consume the node guards removed in domutils 4.
export * from "domutils-core";
export { hasChildren, isCDATA, isComment, isDocument, isTag, isText } from "domhandler";
