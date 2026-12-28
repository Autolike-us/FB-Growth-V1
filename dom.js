// Controls are selected by accessible labels, scoped to a single post/header.
(()=>{const S=AuroraSelectors;
const D=globalThis.AuroraDOM={
 visible(e){return !!e?.isConnected&&!e.closest('[hidden],[inert],[aria-hidden="true"]')&&!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none';},
 viewport(e){if(!this.visible(e))return false;const r=e.getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)return false;for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p),b=p.getBoundingClientRect();if(/auto|scroll|hidden|clip/.test(s.overflowY)&&(r.bottom<=b.top||r.top>=b.bottom))return false;}return true;},
 point(e){
  if(!this.visible(e))return null;const r=e.getBoundingClientRect();
  // Try the visible portion too: a tall labelled wrapper can have its centre outside the dialog.
  const left=Math.max(0,r.left),right=Math.min(innerWidth,r.right),top=Math.max(0,r.top),bottom=Math.min(innerHeight,r.bottom);
  if(right<=left||bottom<=top)return null;
  for(const [fx,fy] of [[.5,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){const x=left+(right-left)*fx,y=top+(bottom-top)*fy,hit=document.elementFromPoint(x,y);if(hit&&e.contains(hit))return{x,y,hit};}
  return null;
 },
 reveal(e){e?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});},
 controlLayout(e){
  if(!e)return null;const r=e.getBoundingClientRect(),hit=document.elementFromPoint(Math.max(0,Math.min(innerWidth-1,r.left+r.width/2)),Math.max(0,Math.min(innerHeight-1,r.top+r.height/2)));
  // Structural evidence only; do not copy page text, profile names or arbitrary attributes.
  return {tag:e.tagName,role:e.getAttribute('role'),inDialog:!!e.closest('[role="dialog"]'),rect:[r.x,r.y,r.width,r.height].map(Math.round),inViewport:this.viewport(e),reachable:!!this.point(e),centreHit:hit?.tagName||null,centreHitRole:hit?.getAttribute('role')||null,auroraOverlay:!!hit?.closest('#aurora-panel-host')};
 },
 scrollFeed(root){
  const feed=root.querySelector('[role="feed"]')||root,anchor=feed.querySelector('[role="article"],[data-pagelet*="FeedUnit"],a[href*="/reel/"]')||feed;
  for(let p=anchor;p;p=p.parentElement){if(/auto|scroll/.test(getComputedStyle(p).overflowY)&&p.scrollHeight>p.clientHeight+1){p.scrollBy({top:Math.max(300,p.clientHeight*.8),behavior:'instant'});return;}}
  window.scrollBy({top:Math.max(500,innerHeight*.8),behavior:'instant'});
 },
 text(e){const label=e?.getAttribute('aria-label'),es=t=>globalThis.AuroraWords?AuroraWords.en(t):t;return label?this.canonical(label):es(String(e?.innerText||e?.textContent||'').trim().replace(/\s+/g,' '));},
 // Facebook now puts the post owner's name in the labels of the post's own buttons ("React with Like to NASA's post", "Comment on NASA's post, 10 comments",
 // "Share NASA's post", "Send Ana's post"). Turn those back into the plain names used everywhere else. The same buttons under a comment or reply keep their full label.
 canonical(value){
  const raw=String(value||'').trim().replace(/\s+/g,' '),t=globalThis.AuroraWords?AuroraWords.en(raw):raw,R='(Like|Love|Care|Haha|Wow|Sad|Angry)';let m;
  if((m=t.match(new RegExp('^(React with|Remove|Change|You reacted with) '+R+'(?: reaction)? (?:to|from|on|for) (.+)$')))){if(/['’]s? (?:comment|reply)\b/i.test(m[3]))return t;return m[1]==='React with'?m[2]:m[1]+' '+m[2];}
  if(/^Comment on (?!this (?:post|reel)$)./.test(t)&&!/['’]s? (?:comment|reply)$/i.test(t))return 'Leave a comment';
  if(/^Share .+/.test(t)&&!/^Share (?:now|to|this|reel|with|in|on|via|your|a|an|as|link|something)\b/i.test(t))return 'Share';
  if(/^Send .+['’]s? (?:post|reel|video|photo|album|link)\b/i.test(t))return 'Send this to friends';
  return t;
 },
 controls(root){return [...(root?.querySelectorAll('button,[role="button"]')||[])].filter(e=>this.visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true');},
 button(root,...labels){const matches=this.controls(root).filter(e=>labels.includes(this.text(e)));return matches.length===1?matches[0]:null;},
 scope(){const mains=[...document.querySelectorAll('[role="main"],main')].filter(e=>this.visible(e));const score=e=>e.querySelectorAll('[role="article"],[role="feed"],[data-pagelet*="FeedUnit"],h1').length;return mains.sort((a,b)=>score(b)-score(a))[0]||null;},
 // A post viewer that opened over the feed (often without role=dialog): the container holding a comment editor and a Close button.
 viewerRoot(){for(const f of document.querySelectorAll('[contenteditable="true"][role="textbox"],textarea')){if(!this.visible(f)||!/comment|comentar/i.test(f.getAttribute('aria-label')||'')||/repl|respond|respuesta/i.test(f.getAttribute('aria-label')||''))continue;for(let p=f.parentElement,i=0;p&&p!==document.body&&i<25;p=p.parentElement,i++){if(this.controls(p).some(e=>/^Close$/i.test(this.text(e))))return p;}}return null;},
 closeViewer(){const r=this.viewerRoot();const b=r&&this.controls(r).find(e=>/^Close$/i.test(this.text(e)));return b||null;},
 dialogs(){return [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter(e=>this.visible(e));},
 ownControls(root){return this.controls(root).filter(e=>{if(e.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[data-testid*="comment" i]'))return false;const a=e.closest('[role="article"]');return !a||a===root||!root.contains(a);});},
 actionRows(root,media=false){
  const rows=[];
  for(const reaction of this.controls(root).filter(e=>this.reactionControl(e)&&(!media||this.viewport(e)))){
   if(reaction.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[data-testid*="comment" i]'))continue;
   for(let node=reaction.parentElement;node&&root.contains(node);node=node.parentElement){
    const controls=this.ownControls(node),labels=controls.map(e=>this.text(e));
    if(controls.filter(e=>this.reactionControl(e)).length!==1)break;
    const comment=labels.some(t=>/^(Comment|Comments|Comment on this post|Leave a comment|Comment on this reel)$/.test(t))||this.field(node);
    if(comment&&labels.some(t=>/^(Share|Share this post|Share reel)$|^Send this to friends/.test(t))){rows.push(node);break;}
    if(node===root)break;
   }
  }
  return [...new Set(rows)];
 },
 postRoot(url){
  if(!S.postURL(url))return null;
  const key=S.pageKey(url),current=S.pageKey(location.href)===key;
  const photo=/^\/photo(?:\.php|\/)?$/.test(location.pathname),media=/\/(?:reel|watch|videos)(?:\/|$)/.test(location.pathname);
  const linksMatch=e=>[...e.querySelectorAll('a[href]')].some(a=>!a.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[data-testid*="comment" i]')&&S.postURL(a.href)&&S.pageKey(a.href)===key);
  // Dialog posts frequently have their own article wrapper. Inspect their action rows
  // before the background feed; ownControls(dialog) intentionally excludes nested articles.
  const candidates=current?this.dialogs().filter(d=>this.actionRows(d,media).length):[];
  const foreground=candidates.filter(d=>!candidates.some(other=>other!==d&&d.contains(other)));
  if(foreground.length>1)return null;
  const main=foreground[0]||((photo||media)&&current?document.body:this.scope());if(!main)return null;
  const all=[...main.querySelectorAll('[role="article"]')].filter(e=>this.visible(e)&&!e.matches('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[data-testid*="comment" i]'));
  const hasActions=a=>this.reactionButton(a)&&this.ownControls(a).some(e=>/^(Share|Share this post|Share reel)$|^Send this to friends/.test(this.text(e)))&&(this.field(a)||this.ownControls(a).some(e=>/^(Comment|Comments|Comment on this post|Leave a comment|Comment on this reel)$/.test(this.text(e))));
  const matched=all.filter(a=>linksMatch(a)&&hasActions(a));if(matched.length===1)return matched[0];if(matched.length>1)return null;
  if(!current)return null;
  const rows=this.actionRows(main,media);
  if(rows.length!==1)return null;
  let root=rows[0];
  if(media)return root;
  for(let parent=root.parentElement;parent&&main.contains(parent);parent=parent.parentElement){
   root=parent;
   if(root.matches('[role="article"]')&&this.reactionButton(root))return root;
   if(linksMatch(root)||this.author(root)||root.querySelector('[data-ad-preview="message"],[data-ad-comet-preview="message"]')||root===main)return root;
  }
  return root;
 },
 // Feed mode: locate posts by their action bar (Like + Comment/Share), not by role="article", which Facebook does not reliably set.
 feedRows(){
  const blocked='[role="dialog"],[role="alertdialog"],[data-pagelet*="Cover" i],[data-pagelet*="ProfileHeader" i],[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[aria-label*="Reply by" i],[data-testid*="comment" i]';
  const commentish=t=>/^(Comment|Comments|Leave a comment|Comment on this post|Write a comment)/i.test(t),shareish=t=>/^(Share|Share this post|Send this to friends)/i.test(t);
  // A reacted post exposes both "Remove Like" and "Change Like reaction"; only the first is the primary control.
  const primary=e=>this.reactionControl(e)&&!/^Change /i.test(this.text(e));
  const cands=[];
  for(const like of this.controls(document.body).filter(e=>primary(e)&&!e.closest(blocked))){
   for(let n=like.parentElement,depth=0;n&&n!==document.body&&depth<8;n=n.parentElement,depth++){
    const own=this.ownControls(n);
    if(own.filter(primary).length!==1)break;
    const labels=own.map(e=>this.text(e));
    if(labels.some(commentish)||labels.some(shareish)||this.field(n)){if(!cands.some(o=>o.row===n))cands.push({row:n,like});break;}
   }
  }
  // The post box is the largest ancestor that holds this action bar and no other post's: it carries the author, text and permalink.
  const out=cands.map(o=>{let box=o.row;for(let p=o.row.parentElement,i=0;p&&p!==document.body&&i<14;p=p.parentElement,i++){if(cands.some(x=>x!==o&&p.contains(x.row)))break;if(p.matches('[role="feed"],[role="main"],main'))break;box=p;if(p.matches('[role="article"]'))break;}return{...o,box};});
  // Second way in, for a post whose Like button the usual look missed (see content.js).
  for(const box of this.helped||[]){if(!box.isConnected||out.some(o=>box.contains(o.row)||o.row.contains(box)))continue;const h=this.rescue(box);if(h)out.push({...h,box});}
  return out.filter(o=>this.visible(o.row)).sort((a,b)=>a.row.getBoundingClientRect().top-b.row.getBoundingClientRect().top);
 },
 // The letters of an element in the order in which they are seen, without hidden ones.
 drawn(e){const r=e.getBoundingClientRect(),out=[];const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);for(let n;(n=w.nextNode());){const p=n.parentElement,cs=getComputedStyle(p);if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0')continue;for(let i=0;i<n.data.length;i++){const g=document.createRange();g.setStart(n,i);g.setEnd(n,i+1);const q=g.getBoundingClientRect();if(q.width&&q.top<r.bottom-1&&q.bottom>r.top+1&&q.left>=r.left-1&&q.right<=r.right+1)out.push([q.left,n.data[i]]);}}return out.sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('');},
 // Looks for the Like button of this one post by any labelled control, and only accepts it next to a Comment or Share button.
 rescue(box){
  const like=this.looseLike(box);if(!like||like.closest('[role="dialog"]')||/^Change /i.test(this.text(like)))return null;
  for(let p=like.parentElement;p&&box.contains(p);p=p.parentElement){const t=[...p.querySelectorAll('[role="button"],button,[aria-label]')].filter(e=>!like.contains(e)&&this.visible(e)&&!e.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i]')).map(e=>this.text(e));if(t.some(x=>/^(?:Comments?|Leave a comment|Share|Send this to friends)$/i.test(x)))return{row:p,like};}
  return null;
 },
 // An advert in the home feed: "Ad" or "Sponsored" in the post's header. Facebook sometimes draws that word with separate, shuffled or hidden letters, so read it the way the eye does.
 isAd(box){
  if(!box)return false;const AD=/^(ad|sponsored|publicidad|patrocinado|anuncio|sponsorisé|publicité)$/i,top=box.getBoundingClientRect().top;
  const clean=t=>String(t||'').replace(/[\u200b-\u200f\u2060\ufeff\u034f]/g,'').replace(/[·•\s]+/g,' ').trim();
  if([...box.querySelectorAll('a[href*="/ads/about"]')].some(e=>this.visible(e)))return true;
  for(const e of box.querySelectorAll('a,span,use')){
   if(e.closest('[data-ad-preview="message"],[data-ad-comet-preview="message"],[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],h2,h3,h4'))continue;
   const r=e.getBoundingClientRect();if(r.top-top>130||(e.localName!=='use'&&!this.visible(e)))continue;
   if(e.localName==='use'){const id=(e.getAttribute('href')||e.getAttribute('xlink:href')||'').replace(/^#/,'');if(id&&AD.test(clean(document.getElementById(id)?.textContent)))return true;continue;}
   const named=[e.getAttribute('aria-label'),...(e.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean).map(id=>document.getElementById(id)?.textContent)];
   if([e.innerText,...named].some(t=>AD.test(clean(t))))return true;
   if(e.childElementCount&&e.textContent.length<200&&AD.test(clean(this.drawn(e))))return true;
  }
  return false;
 },
 // Every post box in the home feed, also one without a readable Like button. Facebook gives each post a “Hide post by …” cross; numbered boxes are the second sign.
 units(rows){
  const HIDE='[aria-label^="Hide post" i],[aria-label^="Hide ad" i],[aria-label^="Ocultar publicación" i],[aria-label^="Ocultar anuncio" i]',BOX='[aria-posinset],[data-pagelet^="FeedUnit"]',out=[];
  const outside=e=>!e.closest('[role="dialog"],[role="alertdialog"],[role="menu"]');
  const marks=[...document.querySelectorAll(HIDE)].filter(e=>this.visible(e)&&outside(e));
  for(const m of marks){
   let u=m.closest(BOX);
   if(!u){u=m;for(let p=m.parentElement;p&&!p.matches('body,main,[role="main"],[role="feed"]');p=p.parentElement){if(marks.some(x=>x!==m&&p.contains(x)&&!m.parentElement.contains(x))||rows.filter(r=>p.contains(r.row)).length>1)break;u=p;}}
   if(!out.includes(u))out.push(u);
  }
  // A numbered box without the cross counts only when it looks like a post: it says who wrote it and has a like, comment or share button.
  for(const u of document.querySelectorAll(BOX))if(this.visible(u)&&outside(u)&&!out.some(x=>x.contains(u)||u.contains(x))&&this.postInfo(u)&&this.controls(u).some(e=>/like|comment|share|gusta|comentar|compartir/i.test(this.text(e))))out.push(u);
  return out.filter(u=>u.getBoundingClientRect().height>80);
 },
 unitName(u){
  const m=[...u.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label').match(/^(?:Hide post by|Ocultar (?:la )?publicación de) (.+)$/i)).find(Boolean),info=this.postInfo(u);
  if(info&&!/^a post/.test(info))return info;return m?m[1].slice(0,60)+'’s post':info||'a post';
 },
 // The small links in a post's header (its date, or the word "Ad"). Facebook fills in where they really lead only when the mouse passes over them. Links to people and groups are left alone.
 // The name of the open profile or Page. Facebook sometimes leaves the big heading empty; the tab's title has the name too.
 pageName(){
  const tidy=t=>String(t||'').replace(/\s+/g,' ').trim(),bad=/^(facebook|notifications|notificaciones|chats|menu|menú)?$/i;
  const h=[...document.querySelectorAll('[role="main"] h1,h1')].filter(e=>this.visible(e)).map(e=>tidy(e.innerText)).find(t=>!bad.test(t));
  const t=h||tidy(document.title).replace(/^\(\d+\+?\)\s*/,'').replace(/(?:^|\s*[|·–-]\s*)Facebook$/i,'');
  return bad.test(t)?'':t.replace(/ (?:Verified account|Cuenta verificada)$/i,'').trim();
 },
 headerLinks(box){
  const top=box.getBoundingClientRect().top;
  return [...box.querySelectorAll('a')].filter(e=>{const href=e.getAttribute('href')||'';return (this.visible(e)||getComputedStyle(e).display==='contents'&&[...e.children].some(x=>this.visible(x)))&&e.getBoundingClientRect().top-top<=200&&!e.closest('h2,h3,h4,[data-ad-preview="message"],[data-ad-comet-preview="message"],[aria-label*="Comment by" i],[aria-label^="Comentario de" i]')&&!e.querySelector('img,image,video')&&!/^(?:Hide|Ocultar) /i.test(e.getAttribute('aria-label')||'')&&!/\/(?:user|stories|hashtag)\//.test(href)&&!(S.groupURL(e.href)&&!e.querySelector('svg,[aria-labelledby]')&&!e.hasAttribute('aria-labelledby')&&AuroraFacts.when(e.innerText)==null)&&!(S.profileURL(e.href)&&!S.postURL(e.href)&&!/__cft__|#/.test(href));}).slice(0,6);
 },
 // Moves the mouse over those links, without clicking, so that the true address appears.
 async unveil(box){
  const todo=this.headerLinks(box).filter(e=>!S.postURL(e.href)&&!/\/ads\/about/.test(e.href));
  // Sent to the link itself, so it also works when something lies over it.
  for(const e of todo){const r=e.getBoundingClientRect(),at={bubbles:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,relatedTarget:document.body};for(const n of ['pointerover','pointerenter'])e.dispatchEvent(new PointerEvent(n,{...at,pointerType:'mouse',pointerId:1,isPrimary:true}));for(const n of ['mouseover','mouseenter','mousemove'])e.dispatchEvent(new MouseEvent(n,at));e.dispatchEvent(new FocusEvent('focusin',{bubbles:true}));}
  if(todo.length)await new Promise(r=>setTimeout(r,500));
  for(const e of todo){if(e.isConnected)this.unhover(e);e.dispatchEvent(new FocusEvent('focusout',{bubbles:true}));}
 },
 // For the debug log: what the header links look like, without names or full addresses.
 headerShape(box){return this.headerLinks(box).map(e=>(S.postURL(e.href)?'post link':/\/ads\/about/.test(e.href)?'ad link':'other link')+' “'+String(e.innerText||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,20)+'”'+(e.hasAttribute('aria-labelledby')?' labelledby':'')+(e.querySelector('svg use')?' drawn':'')).join(', ')||'no header links; '+this.headerRaw(box);},
 // For the debug report when a post shows no link or no date: how its first links are built, without names or addresses.
 headerRaw(box){
  const top=box.getBoundingClientRect().top,shape=h=>String(h||'').replace(/^https?:\/\/[^/]+/,'').replace(/=[^&#]*/g,'=…').replace(/[\w.\-%]{3,}/g,w=>/^(groups|posts|photo|photos|reel|videos|permalink|story_fbid|fbid|php|profile|user|watch|ads|about|multi_permalinks|__cft__|__tn__)$/.test(w)?w:'x').slice(0,40);
  return 'links: '+([...box.querySelectorAll('a,[role="link"]')].slice(0,7).map(e=>e.tagName.toLowerCase()+' '+(shape(e.getAttribute('href'))||'no address')+(this.visible(e)?'':' hidden')+(e.closest('h2,h3,h4')?' in heading':'')+' +'+Math.round(e.getBoundingClientRect().top-top)+(e.querySelector('svg use')?' drawn':'')+(e.hasAttribute('aria-labelledby')||e.querySelector('[aria-labelledby]')?' labelledby':'')).join(' ; ')||'none');
 },
 rowKey(o){
  if(this.keys?.has(o.row))return this.keys.get(o.row);
  const link=[...o.box.querySelectorAll('a[href]')].filter(l=>!l.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[data-testid*="comment" i]')).map(l=>S.postURL(l.href)).find(Boolean);
  let key=link?S.pageKey(link):null;
  if(!key){
   // No permalink rendered yet: identify by the post's own text (author + caption), never just the shared button labels.
   const rowText=String(o.row.innerText||'').replace(/\s+/g,' ').trim(),t=String(o.box.innerText||'').replace(/\bFacebook\b/g,' ').replace(/\s+/g,' ').trim().replace(rowText,'').trim().slice(0,600);
   if(t.length>=25){let h=0;for(const ch of t)h=(h*31+ch.codePointAt(0))|0;key='txt:'+h;}else key='pos:'+Math.round((scrollY+o.row.getBoundingClientRect().top)/40);
   // Two different posts on the page never share a name, even when their words are the same.
   const plain=key;for(let n=2,h;(h=(this.held??=new Map).get(key))&&h!==o.row&&h.isConnected;n++)key=plain+'#'+n;this.held.set(key,o.row);
  }
  (this.keys??=new WeakMap).set(o.row,key);return key;
 },
 // Bring more of the feed into view: scrollIntoView moves whichever container actually scrolls, then nudge a little past the last post.
 advance(rows){
  // One step down from here. Facebook nests several scrolling boxes, and some of them only look as if they scroll: take the first that really moves. False means this is the end.
  const views=[];for(let p=rows[rows.length-1]?.box.parentElement;p;p=p.parentElement)if(/auto|scroll/.test(getComputedStyle(p).overflowY)&&p.scrollHeight>p.clientHeight+1)views.push(p);
  for(const v of [...views,document.scrollingElement||document.documentElement]){const at=v.scrollTop;v.scrollBy({top:Math.max(300,Math.min(v.clientHeight,innerHeight)*.7),behavior:'instant'});if(v.scrollTop>at+1)return true;}
  return false;
 },
 // The home feed's posts in their order on the page, found from the list that holds the known posts, so one that is not drawn yet is in it too.
 items(rows){
  if(rows.length>1){let p=rows[0].box;const all=rows.filter(r=>!r.box.contains(rows[0].box)||r===rows[0]);while(p&&!all.every(r=>p.contains(r.box)))p=p.parentElement;if(p&&p!==document.body&&all.length>1)this.list=p;}
  if(!this.list?.isConnected)return this.units(rows);
  const out=[],walk=n=>{for(const e of n.children){if(!this.visible(e)||e.getBoundingClientRect().height<80)continue;if(rows.filter(r=>e.contains(r.row)).length>1)walk(e);else out.push(e);}};walk(this.list);return out;
 },
 // Is this box a post at all? The box for writing a post, the stories and the suggestions are not.
 isPost(u){return !!u.querySelector('[aria-label^="Hide post" i],[aria-label^="Hide ad" i],[aria-label^="Ocultar publicación" i],[aria-label^="Ocultar anuncio" i]')||/’s (?:post|reel|video|photo)/.test(this.postInfo(u));},

 probe(){const seen=new Set(),out=[];for(const e of document.querySelectorAll('[aria-label],button,[role="button"]')){if(!this.visible(e))continue;const t=this.text(e).slice(0,40);if(/like|comment|share|react|send/i.test(t)&&!seen.has(t)){seen.add(t);out.push(t);}}return 'articles='+document.querySelectorAll('[role="article"]').length+'; controls: '+(out.slice(0,16).join(' | ')||'none');},
 feedArticles(){return [...document.querySelectorAll('[role="article"]')].filter(e=>this.visible(e)&&!e.parentElement?.closest('[role="article"]')&&!e.closest('[role="dialog"],[role="alertdialog"],[data-pagelet*="Cover" i],[data-pagelet*="ProfileHeader" i]')&&!e.matches('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[aria-label*="Reply by" i]')).sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);},
 articleKey(a){
  if(this.keys?.has(a))return this.keys.get(a);
  const link=[...a.querySelectorAll('a[href]')].filter(l=>!l.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[data-testid*="comment" i]')).map(l=>S.postURL(l.href)).find(Boolean);
  let key=link?S.pageKey(link):null;
  if(!key){const t=String(a.innerText||'').replace(/\s+/g,' ').trim().slice(0,160);if(!t)return null;let h=0;for(const ch of t)h=(h*31+ch.codePointAt(0))|0;key='txt:'+h;}
  (this.keys??=new WeakMap).set(a,key);return key;
 },
 feedPosts(){
  const blocked='[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[data-testid*="comment" i],[data-pagelet*="Cover" i],[data-pagelet*="ProfileHeader" i],[data-pagelet*="PageHeader" i],[role="dialog"],[role="alertdialog"]';
  // Facebook can render its feed beside main or in a second main container.
  // Keep discovery tied to articles/FeedUnits/explicit feeds, never every link on the page.
  const cards=[...document.querySelectorAll('[role="article"],[data-pagelet*="FeedUnit"]')].filter(e=>this.visible(e)&&!e.closest(blocked));
  const links=cards.flatMap(card=>[...card.querySelectorAll('a[href]')]);
  for(const feed of document.querySelectorAll('[role="feed"]'))if(this.visible(feed)&&!feed.closest(blocked))links.push(...feed.querySelectorAll('a[href*="/reel/"]'));
  return [...new Set(links.filter(a=>this.visible(a)&&!a.closest(blocked)).map(a=>S.postURL(a.href)).filter(Boolean))];
 },
 // The whole main column: ProfileTiles is the Intro/Photos side panel (no Follow button), and newer headers carry no h1 or pagelet marker.
 header(){return this.scope();},
 headerControls(){return this.controls(this.header()).filter(e=>!e.closest('[role="article"]'));},
 // A page can show the same Follow/Message button twice (header and sticky bar); the first one in the document is the real header.
 // Match a header control by pattern: Facebook puts the person's name in some labels ("Add Friend Jane Doe").
 headerMatch(re){return this.headerControls().find(e=>re.test(this.text(e)))||null;},
 headerButton(...labels){const buttons=this.headerControls().filter(e=>labels.includes(this.text(e)));return buttons[0]||null;},
 author(root){return [...root.querySelectorAll('h2 a[href],h3 a[href],strong a[href],a[data-profile-link]')].filter(e=>this.visible(e)).map(e=>S.profileURL(e.href)).find(Boolean)||null;},
 actor(){return [...document.querySelectorAll('[role="banner"] a[href],nav a[href],[role="navigation"] a[href]')].filter(e=>this.visible(e)&&(/^(Your profile|Profile|Account|Tu perfil|Perfil|Cuenta)$/i.test(e.getAttribute('aria-label')||'')||e.querySelector('img[alt="Your profile"],img[alt="Your profile picture"],img[alt="Tu perfil"],img[alt="Tu foto del perfil"]'))).map(e=>S.profileURL(e.href)).find(Boolean)||null;},
 reactionControl(e){return !/^(?:Like|Love|Care|Haha|Wow|Sad|Angry):|\d+\s*(?:people|person|reaction)|see who reacted/i.test(this.text(e))&&(/^(Like|Love|Care|Haha|Wow|Sad|Angry|(?:Remove |Change |You reacted with )(?:Like|Love|Care|Haha|Wow|Sad|Angry)(?: reaction)?)$/.test(this.text(e))||!!this.selectedReaction(e));},
 reactionButton(root){const arr=this.ownControls(root).filter(e=>this.reactionControl(e));return arr.length===1?arr[0]:this.lenient?this.looseLike(root):null;},
 // Feed mode only: Facebook's feed markup varies, so accept any labelled Like control in the post's own action row.
 looseLike(a){
  const names=/^(Like|Love|Care|Haha|Wow|Sad|Angry|(?:Remove |Change |You reacted with )(?:Like|Love|Care|Haha|Wow|Sad|Angry)(?: reaction)?)$/;
  const own=[...a.querySelectorAll('[role="button"],button,[aria-label],[tabindex="0"]')].filter(e=>this.visible(e)&&e.getAttribute('aria-disabled')!=='true'&&!e.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[aria-label*="Reply by" i],[data-testid*="comment" i]')&&(()=>{const ar=e.closest('[role="article"]');return !ar||ar===a||!a.contains(ar);})());
  const hits=own.filter(e=>names.test(this.text(e))||this.selectedReaction(e)),outer=hits.filter(e=>!hits.some(o=>o!==e&&e.contains(o)));
  const row=outer.filter(e=>{for(let p=e.parentElement;p&&p!==a;p=p.parentElement){const t=[...p.querySelectorAll('[role="button"],button,[aria-label]')].map(x=>this.text(x));if(t.some(x=>/^Comment/.test(x))&&t.some(x=>/^(Share|Send)/.test(x)))return true;}return false;});
  return (row.length?row:outer)[0]||null;
 },
 // "NASA’s post “Today we launched…”": who wrote this post and how it starts, so a person can check the target before going live.
 writer(box){
  if(!box)return{who:'',what:'post',url:null};const own=e=>this.visible(e)&&!e.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[aria-label*="Reply by" i],[data-testid*="comment" i]'),tidy=t=>String(t||'').replace(/\s+/g,' ').trim();
  let who='',what='post';
  for(const e of box.querySelectorAll('[role="button"][aria-label],button[aria-label]')){if(!own(e))continue;const m=tidy(e.getAttribute('aria-label')).match(/^(?:React with \w+ to|Remove \w+(?: reaction)? from|Change \w+ reaction on|Comment on) (.+?)['’]s? (post|reel|video|photo)\b/i);if(m){who=m[1];what=m[2].toLowerCase();break;}const es=globalThis.AuroraWords?.on()&&AuroraWords.owner(e.getAttribute('aria-label'));if(es){who=es.who;what=es.what;break;}}
  // Inside groups the author's link is /groups/…/user/<number>.
  const link=a=>{const m=(AuroraSelectors.url(a.href)?.pathname||'').match(/^\/groups\/[^/]+\/user\/(\d+)/);return m?'https://www.facebook.com/profile.php?id='+m[1]:S.profileURL(a.href);};
  const a=[...box.querySelectorAll('h2 a[href],h3 a[href],h4 a[href],strong a[href],a[data-profile-link]')].find(e=>own(e)&&link(e)&&tidy(e.innerText));
  return{who:who||tidy(a?.innerText),what,url:a?link(a):null};
 },
 // The first words of the post itself.
 said(box,who=''){const own=e=>this.visible(e)&&!e.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[aria-label*="Reply by" i],[data-testid*="comment" i]'),tidy=t=>String(t||'').replace(/\s+/g,' ').trim();return [...box.querySelectorAll('[data-ad-preview="message"],[data-ad-comet-preview="message"],div[dir="auto"]')].filter(e=>own(e)&&!e.closest('h2,h3,h4,[role="button"],a')).map(e=>tidy(e.innerText).replace(/\s*…?\s*(?:See more|Ver más|See original|Ver original)(?:\s*·.*)?$/,'…').replace(/\s*·\s*(?:See original|Ver original|Rate this|Calificar).*$/,'')).find(t=>t.length>3&&t!==who&&!/^facebook$/i.test(t))||'';},
 postInfo(box){
  if(!box)return'';const {who,what}=this.writer(box),said=this.said(box,who);
  if(!who&&!said)return'';
  return(who?AuroraFacts.cut(who,60)+'’s '+what:'a '+what)+(said?' “'+AuroraFacts.cut(said,70).replace(/…$/,'')+(said.length>70||said.endsWith('…')?'…':'')+'”':' (no text)');
 },
 describeControls(a){return [...a.querySelectorAll('[role="button"],button,[aria-label]')].filter(e=>this.visible(e)).map(e=>this.text(e).slice(0,24)).filter(Boolean).slice(0,14).join(' | ');},

 reactionName(e){
  const names=['Like','Love','Care','Haha','Wow','Sad','Angry'];
  const values=[e.getAttribute('alt'),e.getAttribute('aria-label'),e.getAttribute('title'),e.getAttribute('data-reaction'),e.getAttribute('data-reaction-type'),e.textContent,...[...e.querySelectorAll('[aria-label],[title],img[alt]')].flatMap(n=>[n.getAttribute('aria-label'),n.getAttribute('title'),n.getAttribute('alt')])];
  for(const value of values){const text=this.canonical(value);const name=names.find(n=>new RegExp('^(?:React with |Remove )?'+n+'(?: reaction)?$','i').test(text));if(name)return name;}
  return null;
 },
 hover(element){
  element.scrollIntoView({block:'nearest',inline:'nearest'});
  const point=this.point(element);if(!point)return;
  const {x:clientX,y:clientY,hit:target}=point;
  const common={bubbles:true,view:window,clientX,clientY,relatedTarget:document.body};
  target.dispatchEvent(new PointerEvent('pointerover',{...common,pointerType:'mouse',pointerId:1,isPrimary:true}));
  target.dispatchEvent(new PointerEvent('pointerenter',{...common,pointerType:'mouse',pointerId:1,isPrimary:true}));
  target.dispatchEvent(new MouseEvent('mouseover',common));target.dispatchEvent(new MouseEvent('mouseenter',common));
 },
 unhover(element){const r=element.getBoundingClientRect(),common={bubbles:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,relatedTarget:document.body};for(const t of [element,document.elementFromPoint(common.clientX,common.clientY)].filter(Boolean)){t.dispatchEvent(new PointerEvent('pointerout',{...common,pointerType:'mouse',pointerId:1,isPrimary:true}));t.dispatchEvent(new PointerEvent('pointerleave',{...common,pointerType:'mouse',pointerId:1,isPrimary:true}));t.dispatchEvent(new MouseEvent('mouseout',common));t.dispatchEvent(new MouseEvent('mouseleave',common));}},
 press(element){
  const r=element.getBoundingClientRect(),clientX=r.left+r.width/2,clientY=r.top+r.height/2;
  const hit=document.elementFromPoint(clientX,clientY);const target=hit&&element.contains(hit)?hit:element;
  // Exactly one click; pointer down/up are deliberately not sent (they can trigger another press).
  target.dispatchEvent(new PointerEvent('click',{bubbles:true,cancelable:true,composed:true,view:window,clientX,clientY,button:0,buttons:0,detail:1,pointerType:'mouse',pointerId:1,isPrimary:true}));
 },
 selectedReaction(button){
  if(!button||/^(?:Like|Love|Care|Haha|Wow|Sad|Angry):|\d+\s*(?:people|person|reaction)|see who reacted/i.test(this.text(button)))return null;
  const names=['Like','Love','Care','Haha','Wow','Sad','Angry'];
  const label=this.text(button);
  for(const name of names)if(new RegExp('^(?:Remove |Change |You reacted with )?'+name+'(?: reaction)?$','i').test(label)&&(name!=='Like'||button.getAttribute('aria-pressed')==='true'||/^Remove |^Change |^You reacted with /i.test(label)))return name;
  // Selected reaction graphics may be labelled while the outer control retains “Like”.
  const icons=[...button.querySelectorAll('img[alt],svg[aria-label],i[aria-label],[data-reaction]')].map(e=>this.reactionName(e)).filter(Boolean);
  const unique=[...new Set(icons)];if(unique.length===1&&(unique[0]!=='Like'||button.getAttribute('aria-pressed')==='true'))return unique[0];
  return null;
 },
 reactionPalette(target){
  const canonical=['Like','Love','Care','Haha','Wow','Sad','Angry'];
  const selector='button,[role="button"],[role="radio"],[role="menuitem"],[data-interactable*="|click|"]';
  const tr=target.getBoundingClientRect();
  const all=[...document.querySelectorAll(selector)].filter(e=>e!==target&&this.visible(e)&&!e.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i]')&&this.reactionName(e)&&Math.abs(e.getBoundingClientRect().top-tr.top)<220);
  const palettes=[];
  for(const item of all)for(let parent=item.parentElement,n=0;parent&&parent!==document.body&&n<8;parent=parent.parentElement,n++){
   if(parent.matches('[role="article"],[role="main"],main'))break;
   const items=all.filter(e=>parent.contains(e)).filter(e=>!all.some(a=>a!==e&&parent.contains(a)&&a.contains(e)));
   if(items.length!==7||!canonical.every(name=>items.filter(e=>this.reactionName(e)===name).length===1))continue;
   const sorted=canonical.map(name=>items.find(e=>this.reactionName(e)===name));if(!palettes.some(p=>p.items.every((e,j)=>e===sorted[j])))palettes.push({root:parent,items:sorted,names:canonical});break;
  }
  return palettes.length===1?palettes[0]:null;
 },
 pointByReaction(e,name){
  if(!this.visible(e))return null;const r=e.getBoundingClientRect(),sel='button,[role="button"],[role="radio"],[role="menuitem"],[data-interactable*="|click|"]';
  for(const [fx,fy] of [[.5,.5],[.5,.3],[.5,.7],[.3,.5],[.7,.5]]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;const hit=document.elementFromPoint(x,y),ctl=hit?.closest(sel);if(hit&&ctl&&this.reactionName(ctl)===name&&!hit.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i]'))return{x,y,hit};}
  return null;
 },
 reactionChoice(name,target){
  const selector='button,[role="button"],[role="radio"],[role="menuitem"],[data-interactable*="|click|"]';
  const near=e=>{const r=e.getBoundingClientRect(),t=target.getBoundingClientRect();return r.width>0&&r.height>0&&Math.abs(r.top-t.top)<220&&r.right>t.left-100&&r.left<t.right+650;};
  const matches=[...document.querySelectorAll(selector)].filter(e=>e!==target&&this.visible(e)&&near(e)&&!e.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i]')&&this.reactionName(e)===name);
  const outer=matches.filter(e=>!matches.some(a=>a!==e&&a.contains(e)));if(outer.length===1)return {element:outer[0],method:'label'};
  const palette=this.reactionPalette(target);if(!palette)return null;
  const i=['Like','Love','Care','Haha','Wow','Sad','Angry'].indexOf(name);if(i<0)return null;
  return {element:palette.items[i],method:'native palette label'};
 },
 reacted(button){if(!button)return null;if(this.selectedReaction(button))return true;if(button.getAttribute('aria-pressed')==='true'||/^Remove |^(Love|Care|Haha|Wow|Sad|Angry)$/.test(this.text(button)))return true;if(button.getAttribute('aria-pressed')==='false'||this.text(button)==='Like')return false;return null;},
 commentRows(root){return [...(root?.querySelectorAll('[role="article"]')||[])].filter(e=>e!==root&&this.visible(e));},
 field(root){if(!root)return null;const arr=[...root.querySelectorAll('textarea,[contenteditable="true"][role="textbox"],div[contenteditable="true"][aria-label]')].filter(e=>this.visible(e)&&/comment|comentar/i.test(e.getAttribute('aria-label')||e.getAttribute('placeholder')||'')&&!/repl|respond|respuesta/i.test(e.getAttribute('aria-label')||e.getAttribute('placeholder')||''));return arr.length===1||(this.lenient&&arr.length>1)?arr[0]:null;},
 // Types one character at a time with human-like, uneven pauses (longer at spaces and punctuation, an occasional hesitation).
 async typeHuman(f,text,tick){
  const wait=ms=>new Promise(r=>setTimeout(r,ms));f.focus();
  for(const ch of text){
   await tick?.();if(document.activeElement!==f&&!f.contains(document.activeElement))f.focus();
   if('value'in f){const proto=f.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(f,f.value+ch);f.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:ch}));}
   else if(!document.execCommand('insertText',false,ch)){f.textContent+=ch;f.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:ch}));}
   await wait(45+Math.random()*95+(/[\s.,!?]/.test(ch)?60+Math.random()*140:0)+(Math.random()<.04?300+Math.random()*400:0));
  }
 },
 // The send arrow sits next to the editor; look outward from it a few levels for a Comment/Post/Send control.
 submitFor(field){for(let p=field.parentElement,i=0;p&&p!==document.body&&i<7;p=p.parentElement,i++){const b=this.controls(p).find(e=>(/^(Comment|Post|Post comment|Send|Reply|Submit)$/i.test(this.text(e))||globalThis.AuroraWords?.on()&&/^(Comentar|Enviar)$/i.test((e.getAttribute('aria-label')||e.innerText||'').trim()))&&!e.contains(field));if(b)return b;}return null;},
 fieldText(f){return 'value'in f?f.value:f.innerText;},
 type(f,text){f.focus();if('value'in f){const proto=f.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(f,text);f.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));}else{document.execCommand('selectAll',false);if(!document.execCommand('insertText',false,text)){f.textContent=text;f.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));}}},
 // What Facebook itself says about this account. The wording decides what happens next (see guard.js): a captcha, a security check and a restriction end the task, the rest pauses it.
 warning(english){
  if(/\/checkpoint(?:[/?]|$)/.test(location.pathname))return 'Facebook requested a security check. Aurora stopped the task. Complete it yourself in the Facebook tab.';
  if(/\/(?:login|recover)(?:[/?]|$)/.test(location.pathname)||document.querySelector('input[type="password"]'))return 'Sign in or complete verification on Facebook, then resume.';
  const lang=document.documentElement.lang;
  if(lang&&!(english?/^en(?:-|$)/i:/^(?:en|es)(?:-|$)/i).test(lang))return 'Use Facebook in English so action labels can be verified. (On Facebook: your picture → Settings & privacy → Language → English, then press Resume. Your own posts and comments can be in any language.)';
  for(const e of [...document.querySelectorAll('[role="alert"],[role="alertdialog"],[role="dialog"],h1,h2')].filter(e=>this.visible(e))){
   // An open post is a window too, and somebody's comment may contain the same words.
   if(e.matches('[role="dialog"]')&&e.querySelector('[role="article"],[contenteditable="true"],[data-ad-preview="message"],[data-ad-comet-preview="message"]'))continue;
   if(e.closest('[role="article"],[data-ad-preview="message"],[data-ad-comet-preview="message"]'))continue;
   const text=e.innerText||e.textContent||'';if(text.length>1500)continue;
   if(/temporarily blocked|we limit how often|you can.t use this feature|account (?:is |has been )?restricted|bloqueado temporalmente|bloqueamos temporalmente|limitamos la frecuencia|no puedes usar esta función|cuenta (?:está |ha sido )?restringida/i.test(text))return 'Facebook requested a restriction: it says this account is limited. Aurora stopped the task. Read the message in the Facebook tab and wait at least a day.';
   if(/captcha|verify you.re human|not a robot|verifica que eres humano|no soy un robot/i.test(text))return 'Facebook is showing a captcha. Aurora stopped the task. Solve it yourself in the Facebook tab.';
   if(/confirm your identity|security check|enter the code|confirma tu identidad|(?:comprobación|control|verificación) de seguridad|(?:introduce|ingresa|escribe) el código/i.test(text))return 'Facebook requested a security check. Aurora stopped the task. Complete it yourself in the Facebook tab.';
   if(/try again later|vuelve a intentarlo más tarde|inténtalo de nuevo más tarde/i.test(text))return 'Facebook says to try again later. Look at the Facebook tab, wait a while, then resume.';
  }
  return null;
 }
};})();
