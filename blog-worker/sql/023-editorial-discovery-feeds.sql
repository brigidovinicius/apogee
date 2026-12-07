-- Public channels for editorial discovery. Their contents are not evidence.
INSERT INTO blog_worker.source_catalog(id,definition)
SELECT id,definition FROM jsonb_to_recordset($sources$[
  {
    "id": "SIG_DESCHAMPS",
    "definition": {
      "id": "SIG_DESCHAMPS",
      "name": "Filipe Deschamps / Newsletter Oficial",
      "editoria": "tecnologia",
      "type": "tabnews_author",
      "url": "https://www.tabnews.com.br/api/v1/contents/NewsletterOficial?strategy=new&per_page=20",
      "article_hosts": [
        "www.tabnews.com.br"
      ],
      "interval_minutes": 60,
      "enabled": true,
      "collection_approval_reference": "Inclusão de fontes de pauta autorizada pelo proprietário em 07/12/2026. Somente metadados, links públicos e descoberta.",
      "feed_content_approved": false,
      "rights_reference": null,
      "keywords": [],
      "discovery_only": true,
      "weight": 10
    }
  },
  {
    "id": "SIG_MANO_DEYVIN",
    "definition": {
      "id": "SIG_MANO_DEYVIN",
      "name": "Mano Deyvin / Blog",
      "editoria": "tecnologia",
      "type": "rss",
      "url": "https://manodeyvin.com.br/feed",
      "article_hosts": [
        "manodeyvin.com.br"
      ],
      "interval_minutes": 60,
      "enabled": true,
      "collection_approval_reference": "Inclusão de fontes de pauta autorizada pelo proprietário em 07/12/2026. Somente metadados, links públicos e descoberta.",
      "feed_content_approved": false,
      "rights_reference": null,
      "keywords": [],
      "discovery_only": true,
      "weight": 10
    }
  }
]$sources$::jsonb) AS t(id text,definition jsonb)
ON CONFLICT(id) DO UPDATE SET definition=EXCLUDED.definition,revision=blog_worker.source_catalog.revision+1,updated_at=now()
WHERE blog_worker.source_catalog.definition IS DISTINCT FROM EXCLUDED.definition;

INSERT INTO blog_worker.research_reference(id,definition)
SELECT id,definition FROM jsonb_to_recordset($references$[
  {
    "id": "ARTICLE_SIG_DESCHAMPS",
    "definition": {
      "reference_id": "SIG_DESCHAMPS",
      "publisher": "filipe-deschamps",
      "enabled": true,
      "content_approved": false,
      "url": "https://www.tabnews.com.br/NewsletterOficial",
      "article_hosts": [
        "www.tabnews.com.br"
      ],
      "rights_reference": null
    }
  },
  {
    "id": "ARTICLE_SIG_MANO_DEYVIN",
    "definition": {
      "reference_id": "SIG_MANO_DEYVIN",
      "publisher": "mano-deyvin",
      "enabled": true,
      "content_approved": false,
      "url": "https://manodeyvin.com.br/",
      "article_hosts": [
        "manodeyvin.com.br"
      ],
      "rights_reference": null
    }
  }
]$references$::jsonb) AS t(id text,definition jsonb)
ON CONFLICT(id) DO UPDATE SET definition=EXCLUDED.definition
WHERE blog_worker.research_reference.definition IS DISTINCT FROM EXCLUDED.definition;
