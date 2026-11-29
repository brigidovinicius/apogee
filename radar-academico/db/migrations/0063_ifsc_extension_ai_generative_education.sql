-- IFSC São José — Curso de extensão Inteligência Artificial Generativa Aplicada à Educação (Turma 6)
-- Notícia oficial auditada em 29/11/2026 com evidência completa de prazo, modalidade e abrangência.
insert into official_sources (
  id,name,institution_name,institution_acronym,source_type,base_url,
  allowed_domains,allowed_path_prefixes,listing_urls,extraction_mode,
  audience_scope,geographic_scope,categories,priority,active,verification_status,
  verification_method,verification_evidence_url,verified_at,verified_by,robots_checked_at,terms_checked_at,
  crawl_interval_hours,notes
) values (
  'ifsc-sj-extension-ai-education-2027','IFSC São José — IA Generativa na Educação 2027','Instituto Federal de Santa Catarina','IFSC',
  'federal_institute','https://www.ifsc.edu.br/web/noticias',
  array['www.ifsc.edu.br','ifsc.edu.br'],
  array['/web/noticias/w/ifsc-sao-jose-oferece-curso-gratuito-e-nacional-sobre-inteligencia-artificial-generativa-na-educacao'],
  array['https://www.ifsc.edu.br/web/noticias/w/ifsc-sao-jose-oferece-curso-gratuito-e-nacional-sobre-inteligencia-artificial-generativa-na-educacao'],
  'manual_assisted',
  array['mixed'],array[]::text[],array['formacao'],85,true,'verified',
  'operator_authorized_agent',
  'https://www.ifsc.edu.br/web/noticias/w/ifsc-sao-jose-oferece-curso-gratuito-e-nacional-sobre-inteligencia-artificial-generativa-na-educacao',
  '2026-11-29T03:47:00Z','codex:operator-authorized-agent',
  '2026-11-29T03:47:00Z','2026-11-29T03:47:00Z',24,
  'Notícia oficial auditada em 29/11/2026 (publicação 26/11/2026, atualização 27/11/2026). Curso de extensão EaD gratuito, turma 6, com abrangência nacional confirmada. Inscrições abertas até 20/02/2027. Modalidade: a distância via Moodle, formato híbrido com atividades assíncronas e webconferências síncronas. Carga horária: 24 horas com certificação. Público: educadores, estudantes, gestores e comunidade em geral, sem pré-requisito técnico em computação. Coordenação: Coordenadoria da Área de Refrigeração e Climatização do Câmpus São José, apoio Proex. Inscrição via SIGAA IFSC (sigaa.ifsc.edu.br/sigaa/link/public/extensao/inscricoesOnline). Material didático como Recurso Educacional Aberto. Uma ficha por turma; turmas anteriores são edições distintas. Não acessar formulário de inscrição nem sistemas internos. Robots permitido para notícias públicas. Link oficial da notícia na fonte; link de inscrição separado (SIGAA) não é coletado. Evidência: notícia oficial IFSC publicada 26/11/2026.'
) on conflict(id) do nothing;
