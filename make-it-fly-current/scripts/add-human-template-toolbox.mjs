// Script para adicionar template HUMAN.md na caixa de ferramentas
// Uso: node scripts/add-human-template-toolbox.mjs
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { databaseOptions } from "./members-grant-admin.mjs";

async function addHumanTemplate(sql) {
  return sql.begin(async tx => {
    // Criar categoria "Recursos" se não existir
    const categoryId = 'recursos-comunidade';
    const [existingCategory] = await tx`
      select id from member_tool_category where slug='recursos'
    `;
    
    if (!existingCategory) {
      await tx`
        insert into member_tool_category(id, slug, name, description, status, sort_order)
        values(
          ${categoryId},
          'recursos',
          'Recursos',
          'Templates e materiais criados pela comunidade Apogee',
          'published',
          999
        )
      `;
      console.log('✓ Categoria "Recursos" criada');
    } else {
      console.log('✓ Categoria "Recursos" já existe');
    }

    // Adicionar template HUMAN.md
    const toolUrl = 'https://www.apogee.community/HUMAN-template.md';
    const [existingTool] = await tx`
      select id from member_tool where url=${toolUrl}
    `;

    if (!existingTool) {
      const toolId = randomUUID();
      await tx`
        insert into member_tool(
          id,
          category_id,
          name,
          description,
          url,
          conditions,
          status,
          sort_order,
          reviewed_at
        )
        values(
          ${toolId},
          ${existingCategory?.id || categoryId},
          'Template HUMAN.md',
          'Template genérico de manifesto HUMAN.md em PT-BR que você pode baixar, copiar e adaptar para o seu time ou projeto.',
          ${toolUrl},
          'Template de uso livre. Copie, adapte e publique.',
          'published',
          10,
          now()
        )
      `;
      console.log('✓ Template HUMAN.md adicionado à caixa de ferramentas');
    } else {
      console.log('✓ Template HUMAN.md já existe na caixa de ferramentas');
    }

    return { success: true };
  });
}

async function main() {
  const { url, options } = databaseOptions();
  const sql = postgres(url, { ...options, connect_timeout: 10 });
  
  try {
    console.log('Adicionando template HUMAN.md na caixa de ferramentas...');
    const result = await addHumanTemplate(sql);
    console.log('✓ Concluído com sucesso');
    return result;
  } catch (error) {
    console.error('✗ Erro ao adicionar template:', error.message);
    throw error;
  } finally {
    await sql.end();
  }
}

main().catch(() => {
  process.exitCode = 1;
});
