// Commerce roundups and price alerts are not news events: they never carry a
// primary source, inflate the candidate queue and starve real reporting.
// Titles only. Reporting *about* Black Friday (sales volume, consumer studies)
// stays eligible; a seasonal term counts only next to a price/buying signal.
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const STRONG=[
  /\b\d{1,3}\s*(?:%|percent)\s*off\b/, /\$\s?\d[\d,.]*\s+off\b/, /\br\$\s?\d[\d.,]*(?:\s*mil)?\s+off\b/, /\b(?:deals?|discount|promo)\s+codes?\b/, /\bcoupons?\s+codes?\b/,
  /\b(?:best|top|\d+)\b.*\bdeals\b/, /\bdeals?\s+(?:on|of|for)\b/, /\bis\s+on\s+sale\b|\bon\s+sale\s+(?:for|now|at)\b|\ball-time\s+low\b|\blowest\s+price\b/,
  /\bcupo(?:m|ns)\s+(?:de|exclusivo|com)\b/, /\bmenor\s+preco\b|\bmelhor\s+preco\b/, /^ofertas?\b(?!\s+publica)|\bofertas?\s+(?:do\s+dia|imperdive\w*|relampago|da\s+semana)\b/,
  /\b(?:em|na)\s+promocao\b|\bpromocao\s+(?:relampago|imperdivel)\b/, /\b(?:confira|veja)\s+(?:uma\s+)?selecao\b/, /^cupo(?:m|ns)\b/, /\bmega\s+descontos?\b|\b(?:largest|biggest|best)\s+discount\b|\bnew\s+low\s+price\b|\bhits?\s+(?:a\s+|its\s+)?(?:new\s+|all-time\s+)?low(?:est)?\s+price\b/, /\besquenta\s+black\b/, /\bmelhores\s+ofertas\b|\bon\s+offer\b|\bcheaper\s+than\s+ever\b|\bpreco\s+no\s+chao\b|\bindicacoes\s+do\s+chatgpt\b/,
  /\b(?:fica|sai|cai|esta)\s+(?:por|para)\s+(?:apenas\s+|so\s+|menos\s+de\s+)?r\$\s?\d[\d.,]*(?!\s*(?:mil|bilh|milh|tri))/, /\bpreco\s+(?:caiu|despenca)\b/,
  /\b(?:vale\s+a\s+pena\s+comprar|valem\s+a\s+pena\s+comprar|onde\s+comprar|o\s+que\s+comprar|gift\s+guide|worth\s+gifting|selecionamos\s+(?:os|as)\s+melhores)\b/,
];
const SEASON=/\bblack\s*(?:friday|week|november)\b|\bpre-black\b|\bblack\s+(?:da|do)\s+\w+|\bblack\s+magalu\b|\bcyber\s*(?:monday|week)\b|\bprime\s+day\b/;
const PRICE=/\b(?:por|ate|apenas|menos\s+de)\s+r\$|\$\s?\d[\d,.]*(?![\d,.])(?!\s*(?:mil\b|bilh|milh|tri|billion|million))|\bdescontos?\b|\bcomprar\b|\bbarat|\boff\b|\bdeals?\b|\bsale\b|\bmelhores\b|\bmais\s+(?:barat|em\s+conta)|\bcupo|\bpor\s+menos\b|\bqual\s+(?:\w+\s+)?(?:comprar|escolher|compensa)\b|\bvale\s+a\s+pena\b|\bofertas?\b|\bpromocao\b/;
export function dealTitle(title){const t=fold(title);return STRONG.some(p=>p.test(t))||(SEASON.test(t)&&PRICE.test(t));}
