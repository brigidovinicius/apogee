-- Only the two public pages reviewed for the HUMAN.md explainer.
INSERT INTO blog_worker.research_reference (id, definition)
SELECT id, definition
FROM jsonb_to_recordset($references$
[
  {
    "id": "ARTICLE_PRIMARY_HUMAN_MD_MAY",
    "definition": {
      "reference_id": "PRIMARY_HUMAN_MD_MAY",
      "publisher": "briana-mazzio-may",
      "enabled": true,
      "content_approved": true,
      "url": "https://www.human-md.ai/",
      "article_hosts": ["human-md.ai", "www.human-md.ai"],
      "allowed_urls": ["https://www.human-md.ai/"],
      "rights_reference": "Excerto de página pública para apuração e atribuição; sem reprodução integral ou licença de imagens; respeitar robots.txt"
    }
  },
  {
    "id": "ARTICLE_EXPERT_MICROSOFT_HUMAN_AI_DESIGN",
    "definition": {
      "reference_id": "EXPERT_MICROSOFT_HUMAN_AI_DESIGN",
      "publisher": "microsoft",
      "enabled": true,
      "content_approved": true,
      "url": "https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design/",
      "article_hosts": ["microsoft.com", "www.microsoft.com"],
      "allowed_urls": ["https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design/"],
      "rights_reference": "Excerto de página pública para apuração e atribuição; sem reprodução integral ou licença de imagens; respeitar robots.txt"
    }
  }
]
$references$::jsonb) AS reference(id text, definition jsonb);
