import {fail} from './policy.mjs';

export const TABNEWS_AUTHOR_URL='https://www.tabnews.com.br/api/v1/contents/NewsletterOficial?strategy=new&per_page=20';
const author='NewsletterOficial';
const home='https://www.tabnews.com.br';

export function tabNewsAuthorItems(body){
  let posts;
  try{posts=JSON.parse(body);}catch{fail('feed_invalid_json');}
  if(!Array.isArray(posts)||posts.length>20)fail('feed_invalid_json');
  return posts.filter(post=>post?.owner_username===author&&post.status==='published'&&post.parent_id===null
    &&typeof post.title==='string'&&typeof post.slug==='string'&&/^[a-z0-9-]{1,180}$/.test(post.slug))
    .map(post=>({
      title:post.title,link:home+'/'+author+'/'+post.slug,
      guid:post.id,isoDate:post.published_at,source_url:post.source_url,
    }));
}
