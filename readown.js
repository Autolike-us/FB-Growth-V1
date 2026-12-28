// Reads pages for the person: their own posts and comments, their posts in groups, and posts in their own groups. It scrolls and opens "more comments", and never likes, writes, sends or posts.
(()=>{if(globalThis.AuroraReadOwn)return;const S=AuroraSelectors,D=AuroraDOM,F=AuroraFacts,wait=ms=>new Promise(r=>setTimeout(r,ms)),tidy=t=>String(t||'').replace(/\s+/g,' ').trim();
const look=async(fn,ms)=>{for(let t=0;t<ms;t+=300){const v=fn();if(v)return v;await wait(300);}return null;};
const COMMENT='[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label*="Reply by" i],[aria-label^="Respuesta de" i]',ACTIONS='[aria-label^="Actions for this post" i],[aria-label^="Manage post" i],[aria-label^="Acciones para esta publicación" i],[aria-label^="Administrar publicación" i]';
const title=()=>D.pageName().replace(/\s*\([^()]*\)$/,'').trim();
// Only somebody who runs a Page or profile sees these buttons on it.
const runs=()=>D.controls(D.scope()||document.body).some(e=>!e.closest('[role="article"]')&&/^(Manage( Page)?|Edit( profile| Page)?|Switch( now| to .*| into .*)?|Professional dashboard|View tools|Advertise|Promote|Boost post|Add to story|Administrar.*|Editar.*|Cambiar (ahora|a .*)|Panel para profesionales|Ver herramientas|Anunciar.*|Promocionar.*|Agregar a historia|Añadir a historia)$/i.test(D.text(e)));
/* ---------- post cards on the open page: a profile, a group, or one of the "your content" lists of a group ---------- */
// Lists of waiting or declined posts have no Like button, so a card is also found by its menu button or its text.
function boxes(){
 const rows=D.feedRows(),out=rows.map(r=>r.box),main=D.scope()||document.body,free=e=>D.visible(e)&&!e.closest('[role="dialog"],[role="banner"],[role="navigation"],[role="complementary"],'+COMMENT);
 const marks=[...main.querySelectorAll(ACTIONS)].filter(free),texts=[...main.querySelectorAll('[data-ad-preview="message"],[data-ad-comet-preview="message"]')].filter(free),all=[...marks,...texts.filter(t=>!texts.some(o=>o!==t&&o.contains(t)))];
 const known=n=>out.some(b=>b.contains(n));
 for(const m of all){if(known(m))continue;let u=m;for(let p=m.parentElement;p&&p!==main&&!p.matches('body,main,[role="main"],[role="feed"]');p=p.parentElement){const same=(marks.includes(m)?marks:texts).some(x=>x!==m&&p.contains(x)&&!m.contains(x));if(same||out.some(b=>p.contains(b)))break;u=p;}if(u.getBoundingClientRect().height>30)out.push(u);}
 return out.filter(b=>!out.some(o=>o!==b&&o.contains(b))).sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);
}
const addr=b=>{const l=[...b.querySelectorAll('a[href]')].filter(a=>!a.closest(COMMENT)).map(a=>S.postURL(a.href)).filter(Boolean);return l.find(u=>!/\/photo/.test(u))||l[0]||'';};
const NONE=/no (?:posts?|content|pending|declined|removed|posted)\b[^.\n]{0,40}|nothing (?:to show|here)|haven.t (?:posted|shared)|no hay (?:publicaciones|contenido|nada)|sin publicaciones|aún no (?:hay|has)|todavía no (?:hay|has)/i;
let round=null;
// The post itself and its photo have different addresses, and Facebook may draw a card again: one post is one line.
const PHOTO=/\/photo/;
function twin(r,b,row){
 const near=(a,c)=>a==null&&c==null||a!=null&&c!=null&&Math.abs(a-c)<3e5,text=t=>F.fold(t).slice(0,40),group=/\/groups\//.test(location.pathname);
 const alike=o=>o.who===row.who&&text(o.text)===text(row.text),drawn=r.el.get(b);if(drawn&&alike(drawn))return drawn;
 return[...r.map.values()].find(o=>{
  if(!alike(o)||!o.url||!row.url)return false;const shared=o.items.some(i=>row.items.includes(i)),photo=PHOTO.test(o.url)||PHOTO.test(row.url);
  if(shared&&photo&&(near(o.time,row.time)||o.time==null||row.time==null))return true;
  return !group&&text(row.text).length>=8&&row.time!=null&&near(o.time,row.time);
 });
}
// Up to about 12 seconds a call; "more" goes on where the last call stopped.
async function cards(m){
 const until=Date.now()+12000;if(!m.more||!round||round.url!==m.url){round={url:m.url,map:new Map(),alias:new Map(),el:new WeakMap(),asked:new WeakSet(),shapes:new Set(),stale:0,height:0};await look(()=>boxes().length||(m.list&&NONE.test(AuroraGroupPost.outside())),m.list?8000:12000);if(m.list&&!boxes().length&&NONE.test(AuroraGroupPost.outside()))return{rows:[],end:true,empty:true};}
 const r=round;let end=false;
 while(Date.now()<until){
  await AuroraGroupPost.wakeLinks(r.asked,r.shapes);
  for(const b of boxes()){
   if(r.map.size>=m.max)break;const url=addr(b),w=D.writer(b),own=D.said(b,w.who),text=own||F.linkTitle(b),key=url?S.pageKey(url):'t:'+F.fold(w.who+text).slice(0,120);if(key==='t:'||!m.list&&F.junk(b,own))continue;
   const row={url,who:w.who,by:w.url||'',text:F.cut(text,400),time:F.date(b),items:[...new Set([...b.querySelectorAll('a[href]')].filter(a=>!a.closest(COMMENT)).map(a=>S.postURL(a.href)).filter(Boolean).map(u=>S.pageKey(u)))].slice(0,12),...F.numbers(b)};let had=r.map.get(key)||r.alias.get(key);
   if(!had&&row.time==null&&url){await D.unveil(b);row.time=F.date(b);}
   // The same card gets its address a moment later: keep one line.
   if(!had&&url){const t='t:'+F.fold(w.who+text).slice(0,120);if(t!=='t:'&&r.map.has(t))r.map.delete(t);}
   if(!had&&(had=twin(r,b,row))){r.alias.set(key,had);if(!had.url||PHOTO.test(had.url)&&!PHOTO.test(row.url))had.url=row.url;had.items=[...new Set([...had.items,...row.items])].slice(0,12);}
   if(!had)r.map.set(key,row);else for(const k of ['time','likes'])had[k]??=row[k];r.el.set(b,had||row);
  }
  if(r.map.size>=m.max){end=true;break;}
  const page=document.scrollingElement,h=page.scrollHeight;r.stale=h===r.height&&scrollY+innerHeight>=h-60?r.stale+1:0;r.height=h;if(r.stale>=(r.map.size?4:3)){end=true;break;}
  window.scrollBy(0,Math.max(600,innerHeight*.9));await wait(900);
 }
 return{me:D.actor()||'',rows:[...r.map.values()],end,empty:!r.map.size&&NONE.test(AuroraGroupPost.outside())};
}
/* ---------- comments under one post of the person ---------- */
function comment(row){
 const label=tidy(row.getAttribute('aria-label')),a=[...row.querySelectorAll('a[href]')].find(e=>D.visible(e)&&tidy(e.innerText)&&(S.profileURL(e.href)||/\/groups\/[^/]+\/user\//.test(e.href))&&!/comment_id=/.test(e.href)||D.visible(e)&&tidy(e.innerText)&&label.includes(tidy(e.innerText))&&S.profileURL(e.href));
 const who=tidy(a?.innerText),said=[...row.querySelectorAll('div[dir="auto"],span[dir="auto"]')].filter(e=>D.visible(e)&&!e.closest('a,button,[role="button"]')&&e.closest(COMMENT)===row).map(e=>[e,tidy(e.innerText)]).filter(([,t])=>t&&t!==who),text=said.filter(([e])=>!said.some(([o])=>o!==e&&o.contains(e))).map(x=>x[1]).join(' ');
 const link=[...row.querySelectorAll('a[href*="comment_id="]')].map(e=>e.href)[0]||'';
 return{who,by:a&&S.profileURL(a.href)||'',text:text.slice(0,500),link,reply:/^(?:Reply by|Respuesta de)/i.test(label)||/reply_comment_id=/.test(link)};
}
async function comments(m){
 const media=/\/(?:reel|videos|watch)(?:\/|$)/.test(location.pathname),root=()=>D.dialogs().find(d=>d.querySelector(COMMENT))||(media?document.body:D.postRoot(m.url))||D.scope()||document.body,rows=()=>[...root().querySelectorAll(COMMENT)].filter(e=>e.matches('[role="article"]')&&D.visible(e)),mine=x=>(m.me.url&&x.by&&S.pageKey(x.by)===S.pageKey(m.me.url))||(!!m.me.name&&x.who===m.me.name);
 await look(()=>rows().length,media?4000:9000);
 // A reel keeps its comments closed. The Comment button only opens the list; nothing is written.
 if(media&&!rows().length){const b=D.controls(document.body).find(e=>D.visible(e)&&/^(?:Comments?|Leave a comment|Comment on .*)$/i.test(D.text(e)));if(b){b.click();await look(()=>rows().length,8000);}}
 for(let i=0;i<4&&rows().length<m.max;i++){const b=D.controls(root()).find(e=>/^(?:View (?:more|\d+ more|previous) comments?|Ver (?:más|\d+ comentarios? más|comentarios anteriores)(?: comentarios)?)$/i.test(D.text(e)));if(!b)break;const n=rows().length;D.reveal(b);await wait(400);b.click();await look(()=>rows().length>n,4000);await wait(500);}
 const list=[];for(const e of rows()){const x=comment(e);if(!x.who||!x.text)continue;if(x.reply){if(mine(x)&&list.length)list[list.length-1].answered=true;continue;}list.push({...x,mine:mine(x)});}
 return{list:list.filter(x=>!x.mine).slice(0,m.max),seen:rows().length};
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.action!=='readOwn'||s.id!==chrome.runtime.id||s.tab)return;
 (async()=>{
  const w=D.warning();if(w)return{error:w};
  if(m.what==='me'||m.what==='page'){const mineURL=()=>S.profileURL(location.href),name=await look(title,m.what==='me'?8000:12000)||'';if(!name&&!(m.what==='me'&&mineURL()))return{error:m.what==='me'?'Your profile did not open. Check that you are signed in to Facebook.':'This Page did not open.'};if(m.what==='page'&&!await look(runs,6000))return{error:'“'+name+'” does not look like a Page you run (no Manage or Edit button was found). Aurora reads comments only on your own Pages and profile.'};return{name,url:mineURL()||''};}
  // The old page can still answer while the new one loads.
  if(m.path?!location.pathname.replace(/\/$/,'').endsWith(m.path):S.pageKey(location.href)!==S.pageKey(m.url)&&!(m.loose&&m.what==='comments'&&S.postURL(location.href)))return{elsewhere:location.pathname};
  if(m.what==='cards')return cards(m);if(m.what==='comments')return comments(m);return{error:'Unknown request.'};
 })().then(reply,e=>reply({error:e.message}));return true;
});
globalThis.AuroraReadOwn={boxes,cards,comments};
})();
