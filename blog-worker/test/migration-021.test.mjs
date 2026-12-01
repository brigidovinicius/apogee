import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import postgres from 'postgres';

// Integration test for migration 021: simulates the deploy→sync→migrate flow
// and verifies that curated sources end up enabled=true and are idempotent.
test('migration 021 enables curated sources after syncPipeline inserts them disabled',async()=>{
  const sql=postgres(process.env.PG_URI??'postgres://localhost/blog_worker_test',{max:1});
  try {
    await sql.begin(async tx=>{
      // Set up minimal schema (control, source_catalog, research_reference).
      await tx`create schema if not exists blog_worker`;
      await tx`drop table if exists blog_worker.source_catalog cascade`;
      await tx`drop table if exists blog_worker.research_reference cascade`;
      await tx`drop table if exists blog_worker.control cascade`;
      await tx`create table blog_worker.control(singleton boolean primary key default true check(singleton),snapshot jsonb,heartbeat_at timestamptz)`;
      await tx`insert into blog_worker.control(singleton) values(true)`;
      await tx`create table blog_worker.source_catalog(id text primary key,definition jsonb not null,revision int not null default 1,updated_at timestamptz not null default now())`;
      await tx`create table blog_worker.research_reference(id text primary key,definition jsonb not null)`;
      
      // Simulate syncPipeline: inserts curated sources with enabled=false (convention).
      const curatedIds=['PRIMARY_ANTHROPIC','PRIMARY_MICROSOFT_RESEARCH','PRIMARY_NVIDIA','PRIMARY_GITHUB_BLOG',
        'PRIMARY_APPLE_NEWSROOM','PRIMARY_AWS_NEWS','REF03','REF06','IND_TECHCRUNCH','IND_BBC_TECH',
        'PRIMARY_NATURE_RESEARCH','REF23','REF31','PRIMARY_JORNAL_USP','PRIMARY_SEBRAE','PRIMARY_BCB',
        'IND_AGENCIA_BRASIL','IND_NEOFEED','IND_INFOMONEY','IND_BRAZIL_JOURNAL'];
      for(const id of curatedIds){
        await tx`insert into blog_worker.source_catalog(id,definition) values(${id},${{id,name:'Test',editoria:'tecnologia',type:'rss',url:'https://example.com/feed',article_hosts:['example.com'],interval_minutes:120,enabled:false,collection_approval_reference:null,feed_content_approved:false,rights_reference:null,keywords:[]}}::jsonb)`;
      }
      
      // Apply migration 021.
      const migration021=await readFile(new URL('../sql/021-curated-sources.sql',import.meta.url),'utf8');
      await tx.unsafe(migration021);
      
      // Verify: all curated sources are enabled=true (excluding SIG_* which are not in the list).
      const sources=await tx`select id,definition->>'enabled' as enabled from blog_worker.source_catalog where id=any(${curatedIds})`;
      for(const s of sources){
        assert.equal(s.enabled,'true',`${s.id} should be enabled=true after migration`);
      }
      
      // Idempotence: re-run migration 021.
      await tx.unsafe(migration021);
      const sourcesAgain=await tx`select id,definition->>'enabled' as enabled,revision from blog_worker.source_catalog where id=any(${curatedIds})`;
      for(const s of sourcesAgain){
        assert.equal(s.enabled,'true',`${s.id} should still be enabled=true after re-run`);
      }
      
      // Verify ARTICLE_REF03 has path_prefix=/tecmundo/.
      const ref03=await tx`select definition from blog_worker.research_reference where id='ARTICLE_REF03'`;
      if(ref03.length>0){
        assert.equal(ref03[0].definition.path_prefix,'/tecmundo/','ARTICLE_REF03 should restrict to /tecmundo/');
      }
      
      throw new Error('rollback');
    });
  }catch(e){
    if(e.message!=='rollback')throw e;
  }finally{
    await sql.end();
  }
});
