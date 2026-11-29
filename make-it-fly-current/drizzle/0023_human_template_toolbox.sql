-- Adiciona template HUMAN.md na caixa de ferramentas
-- Categoria: Recursos da comunidade
-- Item: Template HUMAN.md genérico

-- Criar categoria "Recursos" se não existir
INSERT INTO member_tool_category(id, slug, name, description, status, sort_order)
VALUES (
  'recursos-comunidade',
  'recursos',
  'Recursos',
  'Templates e materiais criados pela comunidade Apogee',
  'published',
  999
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  status = EXCLUDED.status;

-- Adicionar template HUMAN.md
INSERT INTO member_tool(
  id,
  category_id,
  name,
  description,
  url,
  conditions,
  status,
  sort_order,
  reviewed_at,
  reviewed_by
)
VALUES (
  'human-template',
  'recursos-comunidade',
  'Template HUMAN.md',
  'Template genérico de manifesto HUMAN.md em PT-BR que você pode baixar, copiar e adaptar para o seu time ou projeto.',
  'https://www.apogee.community/HUMAN-template.md',
  'Template de uso livre. Copie, adapte e publique.',
  'published',
  10,
  now(),
  NULL
)
ON CONFLICT (url) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  conditions = EXCLUDED.conditions,
  status = EXCLUDED.status;
