// Commerce roundups and price alerts are not news events: they never carry a
// primary source, inflate the candidate queue and starve real reporting.
// Titles only. Reporting *about* Black Friday (sales volume, consumer studies)
// stays eligible; a seasonal term counts only next to a price/buying signal.
// Block deals on products/retail, not financial/commodity prices or M&A deals.
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const PRODUCT_DISCOUNT=[
  /\b\d{1,3}\s*(?:%|percent)\s*off\b/, /\$\s?\d[\d,.]*\s+off\b/, /\br\$\s?\d[\d.,]*\s+off\b/,
  /\b(?:deals?|discount|promo)\s+codes?\b/, /\bcoupons?\s+codes?\b/, /\bcupo(?:m|ns)\s+(?:de\s+)?desconto\b/,
  /\b(?:best|top|melhores|favorite|\d+)\b.*\b(?:deals|ofertas|promocoes)\b\s+(?:on|em|para|do|da|de)\b/,
  /\b(?:on\s+sale|is\s+on\s+sale|em\s+promocao)\b.*\b(?:cyber|black\s*friday|prime\s+day)/,
  /\b(?:cheaper|mais\s+barat)\b.*\b(?:black\s*friday|cyber\s*monday|prime\s+day)/,
  /\b(?:new\s+low|all-time\s+low|lowest)\s+price\b.*\b(?:black\s*friday|cyber|prime|holiday)/,
  /\b(?:worth\s+gifting|gift\s+guide)\b.*\b(?:holiday|season|christmas|natal)/,
  /\b(?:amazon|mercado\s+livre|magalu|magazine\s+luiza|americanas|casas\s+bahia|extra|submarino|aliexpress|shein|shopee)\b.*\b(?:desconto|promocao|oferta|sale|black\s*friday)\b/,
  /\b(?:amazon|mercado\s+livre|magalu|magazine\s+luiza|americanas|casas\s+bahia|extra|submarino|aliexpress|shein|shopee)\b.*\b(?:deals?)\b(?!.*\b(?:billion|million|bilh[oõ]es|milh[oõ]es|acquisition|startup|company|empresa|valuation)\b)/,
  /\b(?:menor|melhor)\s+preco\b.*\b(?:produto|item|smartphone|notebook|tv|console|gadget|dispositivo|tablet|kindle|alexa|iphone|ipad|macbook|fone|camera|relogio|watch)/,
  /\bofertas?\s+(?:do\s+dia|imperdive\w*|relampago|da\s+semana)\b/, /\b(?:em|na)\s+promocao\b.*\b(?:produto|item|smartphone|notebook|tv|console|gadget|dispositivo|na\s+amazon|no\s+mercado|tablet|fone)/,
  /\b(?:vale\s+a\s+pena\s+comprar|o\s+que\s+comprar|selecionamos\s+(?:os|as)\s+melhores)\b.*\b(?:produto|item|gadget|dispositivo|presente|gift|smartphone|notebook|tv|console)/,
  /\bindicacoes\s+do\s+chatgpt\b/, /^cupo(?:m|ns)\b(?!\s+fiscal)/, /\besquenta\s+black\b/,
  /\b(?:fica|sai|esta|chega)\s+(?:a\s+|por|para)\s+(?:apenas\s+|so\s+)?r\$\s?\d[\d.,]*\s+off\b/,
  /\b(?:fica|sai|esta)\s+(?:por|para)\s+(?:apenas\s+|so\s+)?r\$\s?\d[\d.,]*\b.*\b(?:na|no|em)\s+(?:amazon|mercado\s+livre|magalu|magazine\s+luiza|americanas|casas\s+bahia|extra|black\s*friday)/,
  /\b(?:onde\s+comprar)\b.*\b(?:black\s*friday|na\s+promocao)\b/,
];
const SEASON=/\bblack\s*(?:friday|week|november)\b|\bpre-black\b|\bblack\s+(?:da|do)\s+\w+|\bblack\s+magalu\b|\bcyber\s*(?:monday|week)\b|\bprime\s+day\b/;
const RETAIL_CTX=/\b(?:comprar|desconto|cupom|oferta|produto|item|gadget|dispositivo|loja|varejo|e-commerce|marketplace|amazon|mercado\s+livre|magalu|vale\s+a\s+pena)\b/;
export function dealTitle(title){const t=fold(title);return PRODUCT_DISCOUNT.some(p=>p.test(t))||(SEASON.test(t)&&RETAIL_CTX.test(t));}
