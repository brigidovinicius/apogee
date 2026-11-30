import guidelines from "./seo-guidelines.json";

export const seoGuidelines = guidelines;

function parseSourceSection(body: string) {
  const text = body.replace(/\r\n?/g,"\n");
  const separator = /\n\s*\nFontes:[\t ]*\n/.exec(text);
  const lines = separator ? text.slice(separator.index + separator[0].length).trim().split("\n") : [];
  const sources = lines.slice(0,10).flatMap(line => {
    const match = /^\[(\d+)\]\s+(.+?)\s+—\s+(https:\/\/\S+)(?:\s+\((?:\d{4}-\d{2}-\d{2}|data de publicação não informada)\))?(?: · consulta em \d{2}\/\d{2}\/\d{4})?$/.exec(line.trim());
    if (!match) return [];
    try {
      const url = new URL(match[3]);
      return url.username || url.password ? [] : [{ number: match[1], title: match[2], url: url.href }];
    } catch { return []; }
  });
  return { text, separator, lines, sources };
}

export function sourceReferences(body: string) {
  return parseSourceSection(body).sources.map(({ title, url }) => ({ title, url }));
}

export function articleContent(body: string) {
  const { text, separator, lines, sources } = parseSourceSection(body);
  const references = sources.map(({ title, url }) => ({ title, url }));
  const structured = separator && sources.length > 0 && lines.length === sources.length;
  const prose = structured ? text.slice(0, separator.index) : text;
  const paragraphs = prose.trim().split(/\n\s*\n/).filter(Boolean);
  if (!structured) return { paragraphs, references };

  const sourceByNumber = new Map(sources.map(source => [source.number, source.url]));
  const trailingCitation = /\s+(?:\[(\d+)\]|\[(?:\\?\[)?(\d+)(?:\\?\])?\]\((https:\/\/[^\s)]+)\))\s*$/;
  return {
    paragraphs: paragraphs.map(paragraph => {
      let value = paragraph.replace(/(?:&#x20;|&#32;)/gi, " ").trimEnd();
      for (let marker = trailingCitation.exec(value); marker; marker = trailingCitation.exec(value)) {
        const url = sourceByNumber.get(marker[1] ?? marker[2]);
        if (!url || (marker[3] && marker[3] !== url)) break;
        value = value.slice(0, marker.index).trimEnd();
      }
      return value;
    }).filter(Boolean),
    references,
  };
}
export function editorialChecks(post: { title: string; body: string; seoTitle: string | null; seoDescription: string | null; hasCover: boolean; noIndex: boolean }) {
  return [
    { label:"Título informativo entre 8 e 140 caracteres", ok:post.title.trim().length>=8 && post.title.length<=140 },
    { label:"Título de busca preenchido, até 70 caracteres", ok:!!post.seoTitle && post.seoTitle.length<=70 },
    { label:"Descrição de busca preenchida, até 160 caracteres", ok:!!post.seoDescription && post.seoDescription.length<=160 },
    { label:"Fontes originais identificadas", ok:sourceReferences(post.body).length>0 },
    { label:"Capa disponível para revisão", ok:post.hasCover },
    { label:post.noIndex?"Indexação bloqueada até revisão editorial":"Indexação permitida após publicação", ok:true },
  ];
}
