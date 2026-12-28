(()=>{if(globalThis.__auroraFBActions)return;const F=AuroraFacts;globalThis.__auroraFBActions=true;const S=AuroraSelectors,D=AuroraDOM;let locked=false,trace=[];const wait=ms=>new Promise(r=>setTimeout(r,ms));const T=(...v)=>trace.push(v.join(' ').slice(0,200));
let englishOnly=false;
async function active(id){const warning=D.warning(englishOnly);if(warning)throw Error(warning);const {job}=await chrome.storage.local.get('job');if(job?.id!==id||job.status!=='running')throw Error('Task stopped or paused.');}
async function until(fn,id,ms=10000){for(let t=0;t<ms;t+=250){await active(id);const value=fn();if(value)return value;await wait(250);}return null;}
async function receipt(key,status){const {receipts={}}=await chrome.storage.local.get('receipts');receipts[key]={status,phase:'dispatch',time:Date.now()};await chrome.storage.local.set({receipts});}
async function perform(key,id,click,confirm,message){const {receipts={}}=await chrome.storage.local.get('receipts');if(receipts[key])return{message:'Skipped: Aurora already attempted this action. Check Facebook; no duplicate sent.'};await active(id);await receipt(key,'attempted');await active(id);try{await click();}catch(e){if(e.noClick===true){const {receipts={}}=await chrome.storage.local.get('receipts');delete receipts[key];await chrome.storage.local.set({receipts});T('No click dispatched; cleared preparation receipt');}throw e;}T('Action dispatched');if(!await until(confirm,id,9000))throw Error('Action was sent but its outcome is unknown. Check Facebook manually. Aurora will not automatically repeat it.');await receipt(key,'confirmed');return{performed:true,message};}
async function collectPosts(s,c,id){const read=()=>D.feedPosts();const root=await until(()=>D.scope(),id,12000);if(!root)throw Error('Facebook did not render this page.');await until(()=>read().length,id,12000);const posts=new Map();let stale=0;for(let i=0;i<20&&posts.size<c.perUser&&stale<3;i++){await active(id);const before=posts.size;for(const u of read())posts.set(S.pageKey(u),u);stale=posts.size===before?stale+1:0;if(posts.size>=c.perUser)break;D.scrollFeed(root);await wait(600);}if(!posts.size){if(/content isn.t available|this page isn.t available|no posts yet|no posts to show|private group|join this group to see|no está disponible|no hay publicaciones|grupo privado/i.test(root.innerText))return{posts:[],note:'Skipped: unavailable, empty or private feed.'};throw Error('No posts appeared. Load an accessible page/group/hashtag and resume.');}return{posts:[...posts.values()].slice(0,c.perUser),note:'Collected rendered post links with bounded scrolling.'};}
async function account(s,c,id){const header=()=>D.header(),button=(...labels)=>D.headerButton(...labels);if(!await until(header,id))throw Error('Facebook did not render this page.');const known=['Follow','Following','Message','Add friend','Add Friend','Join group','Join Group','Joined','Friends','Requested','Contact us','Edit profile','Edit Page','Manage','Cancel request','Cancel Request'];if(!header().querySelector('h1,[role="heading"][aria-level="1"]')&&!D.headerControls().some(e=>known.includes(D.text(e))))throw Error('Cannot verify the rendered page/profile/group header. Nothing submitted. Controls seen: '+D.describeControls(header()));{if(AuroraEngine.isNever(c,s.url,s.label)||AuroraEngine.isNever(c,location.href,D.pageName()))return{message:'Skipped: '+s.label+' is on your never touch list.'};}if(AuroraEngine.excluded(s.url,s.label,c))return{message:'Skipped: excluded target.'};if(button('Edit profile','Edit Page','Manage'))return{message:'Skipped: your own profile/page.'};const who=D.actor()||'browser',key=who+':'+c.action+':'+S.pageKey(s.url)+(['follow','unfollow'].includes(c.action)?':'+id:'');
if(c.action==='follow'){if(button('Following','Requested','Friends'))return{message:'Skipped: already following or requested.'};let target=button('Follow');if(!target){const menu=button('More','Options');if(c.dry)return{message:'Skipped: Follow is not visible. Open the profile menu and try again.'};if(menu){await active(id);menu.click();await until(()=>D.dialogs().length||document.querySelector('[role="menu"]'),id,3000);const root=[...document.querySelectorAll('[role="menu"]'),...D.dialogs()].filter(e=>D.visible(e));target=root.map(r=>D.button(r,'Follow')).find(Boolean);}}if(!target)throw Error('Follow control unavailable. Open the target profile/page menu and resume.');if(c.dry)return{preview:true,message:'Preview: follow '+s.label+'. No change made.',items:[{act:'follow',url:s.url,text:s.label}]};return perform(key,id,()=>target.click(),()=>button('Following','Requested')||D.dialogs().some(d=>/following|siguiendo/i.test(d.innerText)),'Followed/requested '+s.label+'.');}
if(c.action==='unfollow'){
 const following=button('Following');if(!following)return{message:'Skipped: Following control is not visible; no unfollow sent.'};
 if(c.dry)return{preview:true,message:'Preview: unfollow '+s.label+'. No change made.',items:[{act:'unfollow',url:s.url,text:s.label}]};
 const noClick=m=>Object.assign(Error(m),{noClick:true});
 const closePanel=async p=>{const x=p&&(D.button(p,'Cancel')||D.button(p,'Close'));if(x){x.click();await wait(500);}};
 return perform(key,id,async()=>{
  D.reveal(following);await wait(400);following.click();
  // Current Facebook opens "Follow settings": radio choices (Default / Favorites / Unfollow) and an Update button. Older layouts use a menu with an Unfollow item.
  const panel=await until(()=>D.dialogs().find(d=>d.querySelector('input[type="radio"][value="UNFOLLOW"]'))||[...D.dialogs(),...document.querySelectorAll('[role="menu"]')].filter(e=>D.visible(e)).find(r=>D.button(r,'Unfollow')),id,6000);
  if(!panel)throw noClick('Unfollow menu was not found. Nothing was changed. Check Facebook manually.');
  const radio=panel.querySelector('input[type="radio"][value="UNFOLLOW"]');
  if(radio){
   await wait(500+Math.random()*600);await active(id);(radio.closest('label')||radio).click();await wait(500);
   if(!radio.checked&&radio.getAttribute('aria-checked')!=='true'){await closePanel(panel);throw noClick('Could not select Unfollow in Follow settings. Nothing was saved.');}
   const update=await until(()=>D.button(panel,'Update'),id,3000);
   if(!update){await closePanel(panel);throw noClick('Update button not found in Follow settings. Nothing was saved.');}
   await wait(400+Math.random()*500);await active(id);update.click();return;
  }
  const choice=D.button(panel,'Unfollow');await active(id);choice.click();
  const confirm=await until(()=>D.dialogs().map(d=>D.button(d,'Unfollow','Confirm')).find(Boolean)||button('Follow'),id,3000);
  if(confirm&&D.text(confirm)!=='Follow'){await active(id);confirm.click();}
 },()=>button('Follow'),'Unfollowed '+s.label+'.');
}
if(c.action==='friend'){const sent=/^(Friends|Cancel request|Friend request sent|Request sent)\b/i,add=/^Add friend\b/i;if(D.headerMatch(sent))return{message:'Skipped: already friends or requested.'};const target=D.headerMatch(add);if(!target)return{message:'Skipped: friend requests are unavailable for this profile.'};if(c.dry)return{preview:true,message:'Preview: send a friend request to '+s.label+'. No change made.',items:[{act:'friend',url:s.url,text:s.label}]};return perform(key,id,()=>{D.reveal(target);target.click();},()=>D.headerMatch(sent),'Sent a friend request to '+s.label+'.');}
if(c.action==='join'){
 if(D.headerMatch(/^(Joined|Leave group|Member)\b/i))return{message:'Skipped: already a member.'};
 if(D.headerMatch(/^(Cancel request|Request sent)\b/i))return{message:'Skipped: a membership request is pending.'};
 const target=D.headerMatch(/^Join( group)?$/i);if(!target)throw Error('Join group control unavailable.');
 if(c.dry)return{preview:true,message:'Preview: join/request membership in '+s.label+'. No change made.',items:[{act:'join',url:s.url,text:s.label}]};
 const done=()=>D.headerMatch(/^(Joined|Member|Cancel request|Request sent)\b/i);
 const form=d=>/membership questions|answer.*questions|group rules|agree to|rules of|before you join|preguntas|reglas del grupo|normas del grupo|antes de unirte/i.test(d.innerText||'');
 // Some groups open a questions/rules dialog. Aurora never answers or agrees for you: close it and move on to the next group.
 const closeForm=async d=>{for(let n=0;n<3&&D.dialogs().length;n++){const x=D.dialogs().map(p=>D.button(p,'Close','Cancel','Not now','Back')).find(Boolean);if(x){await active(id);x.click();}else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true}));await wait(600);}};
 try{
  return await perform(key,id,async()=>{
   D.reveal(target);await wait(400);target.click();
   const outcome=await until(()=>done()||D.dialogs().find(form),id,6000);
   if(outcome&&outcome.nodeType===1&&outcome.getAttribute('role')==='dialog'){await closeForm(outcome);throw Object.assign(Error('SKIP: needs membership questions or rules, which Aurora never answers. Closed it.'),{noClick:true});}
  },done,'Joined/requested membership in '+s.label+'.');
 }catch(e){
  if(/^SKIP:/.test(e.message))return{message:'Skipped: '+e.message.slice(6)};
  throw e;
 }
}
throw Error('Unsupported account action.');}
// Say which post it is, in previews and in the history: "Preview: Like on NASA’s post “Today we…”".
// The line for the approval list after a preview: which post, and for a comment also the exact words.
const listed=(r,act,url,info)=>r?.preview?{...r,items:[{act,url,text:info||'',...(r.comment?{comment:r.comment}:{})}]}:r;
// An approved post must still be the one the person saw in the list. Only the start of the text is compared, because Facebook words the rest differently per page.
const words=t=>String(String(t||'').match(/“(.+?)(?:…)?”$/)?.[1]||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'').slice(0,24);
const other=(a,b)=>{const x=words(a),y=words(b);return x.length>5&&y.length>5&&!x.startsWith(y)&&!y.startsWith(x);};
const named=(r,info)=>!r||!info||!r.message?r:{...r,message:/target post/.test(r.message)?r.message.replace(/(?:the )?target post/,()=>info):r.message+' ['+info+']'};
async function likePost(root,key,s,c,id){
 let target=await until(()=>D.reactionButton(root()),id,4000);if(!target)throw Error('Cannot identify a unique post reaction control. Use Check page.');
 if(D.reacted(target))return{message:'Skipped: post already has your reaction.'};if(D.reacted(target)!==false)throw Error('Cannot read the post reaction state. No click sent.');
 if(c.dry)return{preview:true,message:'Preview: '+c.reaction+' on the target post. No change made.'};
 const {receipts={}}=await chrome.storage.local.get('receipts');const prior=receipts[key];
 // Old releases wrote an attempted receipt before merely opening the chooser.
 let blockedPrior=prior;
 if(prior?.status==='attempted'&&!prior.phase){
  const {debugLog=[]}=await chrome.storage.local.get('debugLog');
  const exact='Step failed: The reaction chooser did not expose '+c.reaction+'. No fallback Like was sent.';
  const index=debugLog.findLastIndex(e=>e.m===exact&&e.t>=prior.time&&e.t-prior.time<30000&&!String(e.d||'').includes('Action dispatched'));
  const before=index>=0?debugLog.slice(0,index).findLast(e=>/^Step engage https:/.test(e.m)):null;
  const address=before?.m?.match(/^Step engage (https:\/\/\S+)/)?.[1];
  if(address&&S.pageKey(address)===S.pageKey(s.url)){delete receipts[key];await chrome.storage.local.set({receipts});blockedPrior=null;T('Removed legacy chooser-only receipt; log proves no reaction click');}
 }
 if(blockedPrior)return{message:'Skipped: Aurora already attempted this reaction. Check Facebook; no duplicate sent.'};
 await active(id);D.reveal(target);
 const reachable=await until(()=>{const next=D.reactionButton(root());if(next&&next!==target){target=next;D.reveal(target);}return D.point(target);},id,3000);
 T('reaction layout',JSON.stringify(D.controlLayout(target)));
 if(!reachable)throw Error('The post reaction control is covered or outside the visible post. No click sent. Scroll the post or close the overlay, then resume.');
 let pick=target,method='Like control';
 if(c.reaction!=='Like'){
  let choice=null;
  // The palette sometimes does not open on the first hover; re-hover up to twice before giving up (nothing is clicked yet).
  for(let attempt=0;attempt<3&&!choice;attempt++){await active(id);if(attempt){D.unhover(target);await wait(700);D.reveal(target);await wait(300);}D.hover(target);choice=await until(()=>D.reactionChoice(c.reaction,target),id,attempt?3500:5000);}
  if(!choice){
   const palette=D.reactionPalette(target);if(palette){
    // Hovering native icons can expose a tooltip even when there is no accessible label.
    for(const item of palette.items){await active(id);D.hover(item);await wait(250);const text=[...document.querySelectorAll('[role="tooltip"]')].filter(e=>D.visible(e)).map(e=>e.textContent.trim());if(text.includes(c.reaction)){choice={element:item,method:'native tooltip'};break;}}
   }
  }
  if(!choice){T('palette candidates',D.reactionPalette(target)?.items.length||0);throw Error('The reaction chooser did not expose '+c.reaction+'. No reaction click was sent. You can resume after opening the palette.');}
  pick=choice.element;method=choice.method;
 }
 const confirmationScope=root();
 T('reaction choice',c.reaction,method);
 return perform(key,id,async()=>{let point=null;if(c.reaction!=='Like')await wait(350);
  // The palette animates open and Facebook draws tooltips over it: wait for the icon to settle instead of failing on the first look.
  for(let t=0;t<14&&!point;t++){await active(id);if(c.reaction!=='Like'){const ch=D.reactionChoice(c.reaction,target);if(ch)pick=ch.element;}point=D.point(pick)||(c.reaction!=='Like'?D.pointByReaction(pick,c.reaction):null);if(!point){if(t===6&&c.reaction!=='Like')D.hover(target);await wait(250);}}
  // Last look before the click: on a post that already has your reaction this same button would take it away.
  if(D.reacted(target)!==false||/^(?:Remove|Change|You reacted)\b/i.test(target.getAttribute('aria-label')||''))throw Object.assign(Error('This post already has your reaction. No click sent.'),{noClick:true});
  if(!point)throw Object.assign(Error('The reaction choice is covered or outside the visible post. No click sent.'),{noClick:true});if(c.reaction==='Like'){pick.click();return;}const result=await chrome.runtime.sendMessage({action:'nativeReactionClick',jobId:id,url:s.url,reaction:c.reaction,x:point.x,y:point.y});if(!result?.ok)throw Object.assign(Error(result?.error||'Native reaction input returned no result.'),{noClick:result?.noClick===true});},()=>{const scope=root()||(confirmationScope?.isConnected?confirmationScope:null);const b=(target.isConnected&&D.selectedReaction(target)?target:null)||D.reactionButton(scope);const selected=D.selectedReaction(b);if(selected)T('selected reaction',selected);return selected===c.reaction;},'Reacted '+c.reaction+' to post.');
}
async function commentPost(root0,key,c,id){
 const root=()=>D.viewerRoot()||root0()||null;
 let field=D.field(root());
 let planned='';const quote=async()=>{const t=planned=c.commentMany?await AuroraComments.pick(c,key):c.comment;return '“'+String(t).slice(0,60)+(String(t).length>60?'…':'')+'”';};
 const opener=()=>D.ownControls(root()).filter(e=>/^(Comment|Comments|Comment on this post|Leave a comment|Write a comment)/i.test(D.text(e)))[0]||null;
 if(!field){
  const target=opener();
  if(c.dry&&target)return{preview:true,message:'Preview: would comment '+await quote()+' on target post. Comment control available; editor not opened. Nothing typed or posted.',comment:planned};
  if(target){await active(id);D.reveal(target);await wait(400);target.click();field=await until(()=>D.field(root()),id,6000);}
 }
 if(!field){T('No comment editor. Opener:',opener()?D.text(opener()):'none','| dialogs',D.dialogs().length,'| editable boxes:',[...document.querySelectorAll('[contenteditable="true"],textarea')].filter(e=>D.visible(e)).map(e=>(e.getAttribute('aria-label')||e.getAttribute('placeholder')||e.tagName).slice(0,36)).join(' ; ')||'none');return{message:'Skipped: a unique comment editor is unavailable.'};}
 if(c.dry)return{preview:true,message:'Preview: would comment '+await quote()+' on target post. Nothing typed or posted.',comment:planned};
 if(D.fieldText(field).trim())throw Error('Comment box already contains a draft. Clear it manually before resuming.');
 const {receipts={}}=await chrome.storage.local.get('receipts');if(receipts[key])return{message:'Skipped: comment previously attempted. No duplicate sent.'};
 const text=c.commentMany?await AuroraComments.pick(c,key):c.comment,want=text.replace(/\s*[\r\n]+\s*/g,' ').trim(),norm=t=>String(t||'').replace(/\s+/g,' ');
 // Facebook hides decoy characters inside text. So besides the exact text, also compare only what a person can see, ignoring case, spacing, punctuation and emoji.
 const vis=el=>{if(!el)return'';const out=[],w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);for(let n;(n=w.nextNode());){if(n.nodeType===1){if(n.tagName==='BR'||getComputedStyle(n).display!=='inline')out.push(' ');continue;}let hide=false;for(let q=n.parentElement;q;q=q.parentElement){if(q.getAttribute&&q.getAttribute('aria-hidden')==='true'){hide=true;break;}const cs=getComputedStyle(q);if(cs.display==='none'||cs.visibility==='hidden'||parseFloat(cs.opacity)<.05||parseFloat(cs.fontSize)<1||(cs.position==='absolute'&&(/rect\(\s*0/.test(cs.clip)||/inset\(/.test(cs.clipPath||'')||(parseFloat(cs.width)<=2&&parseFloat(cs.height)<=2)))){hide=true;break;}if(q===el)break;}if(!hide){try{const r=document.createRange();r.selectNodeContents(n);const b=r.getBoundingClientRect();if(b.width<1||b.height<1)hide=true;}catch{}}if(!hide)out.push(n.nodeValue);}return out.join('');};
 const fold=t=>String(t||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,''),fw=fold(want);
 const seenIn=el=>fw.length>=4&&fold(vis(el)).includes(fw); // under 4 letters/digits (for example only emoji) is too short to compare safely: only the exact-text checks apply
 const countIn=el=>{if(fw.length<4||!el)return 0;const t=fold(vis(el));let n=0,i=-1;while((i=t.indexOf(fw,i+1))>=0)n++;return n;};
 const hasText=()=>D.commentRows(root()).some(r=>r.innerText?.includes(want)||seenIn(r))||(norm(root()?.innerText).includes(want)||seenIn(root()))&&!D.fieldText(D.field(root())||{value:''}).trim();
 if(D.commentRows(root()).some(r=>r.innerText?.includes(want)||seenIn(r)))return{message:'Skipped: matching comment already visible.'};
 await active(id);await wait(900+Math.random()*1300);
 T('Typing comment');await D.typeHuman(field,want,()=>active(id));
 if(D.fieldText(field).trim()!==want)throw Error('Comment did not type correctly. Nothing submitted.');
 await wait(600+Math.random()*900);
 // Also confirm when the editor emptied and the text now appears one more time on the page than before (the comment can render outside the post box).
 const occ=t=>(document.body.innerText.split(want).length-1)-(t?(D.fieldText(t).split(want).length-1):0),before=occ(field),occF=t=>countIn(root())-(t&&fw.length>=4&&fold(D.fieldText(t)).includes(fw)?1:0),beforeF=occF(field),emptied=()=>!field.isConnected||!D.fieldText(field).trim();
 const sent=await perform(key,id,async()=>{const submit=D.submitFor(field);T('Send via',submit?'button '+D.text(submit):'Enter key');await active(id);if(submit)submit.click();else{for(const type of ['keydown','keypress','keyup'])field.dispatchEvent(new KeyboardEvent(type,{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true}));}},()=>(hasText()&&(!D.field(root())||!D.fieldText(D.field(root())).trim()))||(emptied()&&(occ(null)>before||occF(null)>beforeF)),'Posted your comment.');return sent.performed?{...sent,comment:text}:sent;
}
async function sharePost(root,key,c,id){
 const shares=D.ownControls(root()).filter(e=>/^(Share|Share this post|Share reel|Share, send this to friends|Send this to friends)/i.test(D.text(e)));
 if(!shares.length)return{message:'Skipped: no Share control on this post.'};
 if(c.dry)return{preview:true,message:'Preview: share target post to your feed using Facebook’s current audience. No change made.'};
 const ITEM='button,[role="button"],[role="menuitem"],[role="menuitemradio"],[role="option"],[role="radio"],a[role="link"],[role="listitem"] [tabindex="0"]';
 const menus=()=>[...D.dialogs(),...document.querySelectorAll('[role="menu"],[role="listbox"]')].filter(e=>D.visible(e)&&/share/i.test(e.innerText||''));
 const items=m=>[...m.querySelectorAll(ITEM)].filter(e=>D.visible(e)&&e.getAttribute('aria-disabled')!=='true');
 const label=e=>D.text(e);
 // Preferred: an immediate "Share now" to your feed. Next: "Share to Feed", which opens a composer with its own Share now/Post button.
 const immediate=m=>items(m).find(e=>/^Share now\b/i.test(label(e)));
 const toFeed=m=>items(m).find(e=>/^Share to (your )?(Feed|profile)\b/i.test(label(e)));
 const composerSubmit=m=>items(m).find(e=>/^(Share now|Post|Share)$/i.test(label(e)));
 return perform(key,id,async()=>{
  D.reveal(shares[0]);await wait(500);shares[0].click();
  // The dialog opens first and fills in a moment later: wait for a usable option, not just for the dialog.
  const menu=await until(()=>menus().find(m=>immediate(m)||toFeed(m)||composerSubmit(m)),id,10000)||menus()[0];
  if(!menu)throw Object.assign(Error('Share menu did not open. Nothing was shared.'),{noClick:true});
  if(/Share to a group|Send in Messenger/.test(menu.querySelector('h1,h2,[role="heading"]')?.textContent||'')&&!immediate(menu)&&!toFeed(menu))throw Object.assign(Error('Unexpected share destination. Review it manually.'),{noClick:true});
  let pick=immediate(menu),second=false;
  if(!pick){pick=toFeed(menu);second=!!pick;}
  if(!pick)pick=composerSubmit(menu);
  if(!pick)throw Object.assign(Error('Feed share button not found. Share menu options seen: '+(items(menu).map(label).filter(Boolean).slice(0,12).join(' | ')||'none')+'. Nothing was shared.'),{noClick:true});
  T('Share option',label(pick));
  await wait(500+Math.random()*700);await active(id);pick.click();
  if(second){
   const composer=await until(()=>menus().map(composerSubmit).find(Boolean)||D.dialogs().map(composerSubmit).find(Boolean),id,6000);
   if(!composer)throw Error('Share composer did not show a Share now/Post button. Check Facebook manually.');
   await wait(600+Math.random()*700);await active(id);composer.click();
  }
 },()=>[...document.querySelectorAll('[role="alert"],[role="status"]')].some(e=>D.visible(e)&&/shared/i.test(e.innerText))||!menus().length,'Shared post to your feed.');
}
// Why this post is left alone, or null: its author, the never touch list, or its age.
function leftOut(box,c){
 const w=D.writer(box),url=D.author(box)||w.url;
 if(AuroraEngine.isNever(c,url,w.who)||AuroraEngine.isNever(c,w.url,''))return{never:true,by:url,message:'Skipped: '+(w.who||'the author')+' is on your never touch list.'};
 if(url&&AuroraEngine.excluded(url,w.who,c))return{message:'Skipped: excluded post author.'};
 if((c.never?.keys?.length||c.never?.names?.length)&&!url&&!w.who)return{message:'Skipped: could not see who wrote this post, and your never touch list is in use.'};
 if(c.maxAge){const t=F.date(box),what=D.postInfo(box)||'this post';if(t==null)return{nodate:true,message:'Skipped: the date of '+what+' could not be read, and you skip old posts.'};if(Math.floor((Date.now()-t)/864e5)>c.maxAge)return{old:true,message:'Skipped: '+what+' is older than '+c.maxAge+' day'+(c.maxAge===1?'':'s')+'.'};}
 return null;
}
async function engage(s,c,id){const root=()=>D.postRoot(s.url);if(!await until(root,id,12000))throw Error('Post content did not render as a unique target. No action sent.');if(c.maxAge)await D.unveil(root());const left=leftOut(root(),c);if(left)return left;const who=D.actor()||'browser',key=who+':'+c.action+':'+S.pageKey(s.url)+(c.action==='like'?':'+c.reaction:'');
const info=D.postInfo(root());if(s.expect&&other(s.expect,info))return{message:'Skipped: this link now shows another post ('+info+') than the one you approved.'};
const r=c.action==='like'?await likePost(root,key,s,c,id):c.action==='comment'?await commentPost(root,key,c,id):c.action==='share'?await sharePost(root,key,c,id):null;if(!r)throw Error('Unsupported post action.');
if(r.performed)r.rec={on:info,comment:r.comment||'',me:who==='browser'?'':who};return listed(named(r,info),c.action,s.url,info);}
// Feed mode: work down the page the way a person does. Take the first post not handled yet, react/comment in place, then scroll on.
const feedIgnored=new Set(),told=new Set(),unitDone=new WeakSet(),unitTried=new WeakMap(),lost=new Map();
async function closeDialogs(id,s){
 for(let n=0;n<3;n++){const d=D.dialogs().find(x=>D.button(x,'Close'));const v=d?null:D.closeViewer();if(!d&&!v)break;await active(id);(d?D.button(d,'Close'):v).click();await wait(600);}
 // A post dialog can change the address bar; step back so the feed (and its scroll position) is still there for the next post.
 if(s&&S.pageKey(location.href)!==S.pageKey(s.url)){history.back();await wait(1200);}
}
async function feed(s,c,id,seen){D.lenient=true;try{return await feedRun(s,c,id,seen);}finally{D.lenient=false;}}
async function feedRun(s,c,id,seen){
 await closeDialogs(id);
 if(!await until(()=>D.feedRows().length,id,12000))throw Error('No posts appeared (no Like/Comment/Share bars found). '+D.probe());
 // The page itself is on the never touch list: one line, and nothing to look at here.
 if(c.mode==='users'&&(AuroraEngine.isNever(c,location.href,D.pageName())||AuroraEngine.isNever(c,s.url,s.label)))return{key:'never:'+S.pageKey(location.href),url:s.url,end:true,message:'Skipped: '+(D.pageName()||s.label)+' is on your never touch list.'};
 let idle=0,sawRows=false;
 for(let i=0;i<120;i++){
  await active(id);
  const rows=D.feedRows();if(rows.length)sawRows=true;
  const o=rows.find(r=>{const k=D.rowKey(r);return !seen.has(k)&&!feedIgnored.has(k);});
  // Home feed: is there a post before this one that was not mentioned yet? Go to it first and give Facebook time to draw its buttons. If they never come, say so.
  if(c.mode==='home'){
   const u=D.items(rows).find(u=>!unitDone.has(u)&&!(o&&u.contains(o.row))&&(!o||u.compareDocumentPosition(o.row)&Node.DOCUMENT_POSITION_FOLLOWING));
   if(u){
    const mine=rows.filter(r=>u.contains(r.row)).map(r=>D.rowKey(r));if(mine.some(k=>seen.has(k)||told.has(k))){unitDone.add(u);continue;}
    const tries=unitTried.get(u)||0;
    // Two looks. For the second one the post is scrolled away and back, so that Facebook draws it again, and its buttons are searched in another way.
    if(tries<(D.isPost(u)?2:1)){
     unitTried.set(u,tries+1);if(tries){T('Second look for the Like button');window.scrollBy({top:innerHeight*1.5,behavior:'instant'});await wait(900);if(!u.isConnected)continue;(D.helped??=[]).push(u);if(D.helped.length>40)D.helped.shift();}
     u.scrollIntoView({block:'center',behavior:'instant'});for(let n=0;n<(D.isPost(u)?12:3);n++){await wait(500);await active(id);if(D.feedRows().some(r=>u.contains(r.row)))break;}continue;
    }
    unitDone.add(u);if(!D.isPost(u)){T('Not a post, left out:',D.describeControls(u)||'no controls');continue;}
    await D.unveil(u);const what=D.unitName(u),k='over:'+what;if(!u.isConnected||seen.has(k)||seen.has('ad:'+what)||told.has(k)){T('Post left out again',what);continue;}
    told.add(k);T('Post without a usable Like button',what,'| header:',D.headerShape(u),'| controls:',D.describeControls(u));
    return{key:k,url:s.url,message:'Skipped: '+what+(D.isAd(u)?' is an ad.':': its Like button was not found, also at a second look.')};
   }
  }
  if(!o){
   const moved=D.advance(rows);await wait(moved?1300:2200);
   idle=moved||D.feedRows().some(r=>{const k=D.rowKey(r);return !seen.has(k)&&!feedIgnored.has(k);})?0:idle+1;
   if(idle>=5){if(!sawRows)throw Error('No posts appeared. '+D.probe());return{end:true,message:'End of feed: no more new posts here.'};}
   continue;
  }
  idle=0;
  const key=D.rowKey(o),find=()=>D.feedRows().find(r=>D.rowKey(r)===key)||null;
  // Facebook can redraw a post, adverts above all, as soon as it scrolls into view. So look for the ad label before and after scrolling, and always say that it was left out.
  const ad=box=>{if(c.mode!=='home'||!D.isAd(box))return null;const what=D.postInfo(box)||'this post',k='ad:'+what;feedIgnored.add(key);told.add(key);return seen.has(k)||feedIgnored.has(k)?{again:true}:(feedIgnored.add(k),{key:k,url:s.url,message:'Skipped: '+what+' is an ad.'});};
  const before=ad(o.box);if(before){if(before.again)continue;return before;}
  o.row.scrollIntoView({block:'center',behavior:'instant'});await wait(600);
  const named0=D.postInfo(o.box)||'a post';for(let n=0;n<8&&!find();n++)await wait(300);
  {const now=find();if(now)await D.unveil(now.box);}
  const cur=find();
  // Redrawn while scrolling: look again, never cross it off in silence.
  if(!cur){const n=(lost.get(key)||0)+1;lost.set(key,n);T('A post was redrawn while scrolling; looking again',key);if(n<3)continue;feedIgnored.add(key);told.add(key);return{key,url:s.url,message:'Skipped: '+named0+': Facebook kept redrawing it.'};}
  const url=[...cur.box.querySelectorAll('a[href]')].map(a=>S.postURL(a.href)).find(Boolean)||s.url,alias=S.pageKey(url)===S.pageKey(s.url)?null:S.pageKey(url);
  // The same post drawn again under another name.
  if(alias&&alias!==key&&seen.has(alias)){feedIgnored.add(key);told.add(key);continue;}
  const after=ad(cur.box);if(after){if(after.again)continue;return after;}
  const left=leftOut(cur.box,c);if(left){if(left.nodate)T('Date not read:',D.headerShape(cur.box),'|',D.headerRaw(cur.box));return{...left,key,alias,url,end:!!left.never&&c.mode==='users'&&!!left.by&&S.pageKey(left.by)===S.pageKey(location.href)};}
  // In the home feed a post that still shows no address of its own may be an ad whose label Facebook hides. Better to leave it out.
  if(c.mode==='home'){T('Header',D.headerShape(cur.box));if(S.pageKey(url)===S.pageKey(s.url)){feedIgnored.add(key);told.add(key);const what=D.postInfo(cur.box)||'a post',k='nolink:'+what;if(seen.has(k)||feedIgnored.has(k))continue;feedIgnored.add(k);return{key:k,url:s.url,message:'Skipped: '+what+(cur.box.querySelector('a[href*="/groups/"][href*="/user/"]')?' is a group post without a direct link.':' has no direct link, so it may be an ad.')};}}
  const who=D.actor()||'browser',pk=S.pageKey(url)===S.pageKey(s.url)?key:S.pageKey(url);
  T('Feed post',key);const info=D.postInfo(cur.box);
  let r;
  try{
   if(c.action==='like')r=await likePost(()=>find()?.row,who+':like:'+pk+':'+c.reaction,s,c,id);
   else if(c.action==='share')r=await sharePost(()=>find()?.row,who+':share:'+pk,c,id);
   else r=await commentPost(()=>D.dialogs().find(d=>D.field(d))||find()?.box,who+':comment:'+pk,c,id);
  }catch(e){
   // Errors that guarantee no click was sent (or an unconfirmed one) skip this post instead of pausing the whole task.
   if(e.noClick===true||/No click sent|No reaction click was sent/.test(e.message))return{key,url,failed:true,message:'Skipped: '+e.message};
   if(/outcome is unknown/.test(e.message)){
    // The action was sent, so count it (never exceed your limit) and say plainly that it was not confirmed.
    if(c.action==='comment')return{key,url,performed:true,message:'Comment sent but could not confirm it appeared. Check this post on Facebook.'};
    if(c.action==='share')return{key,url,performed:true,message:'Share sent but could not confirm it. Check Facebook.'};
    const b=D.reactionButton(find()?.row);if(b&&D.reacted(b)===true)return{key,url,performed:true,message:'Reacted to post (could not confirm it is '+c.reaction+'; check Facebook).'};return{key,url,message:'Skipped: reaction click was sent but could not be confirmed. Check this post on Facebook.'};}
   throw e;
  }finally{if(c.action!=='like')await closeDialogs(id,s);}
  if(r.performed)r.rec={on:info,comment:r.comment||'',me:D.actor()||''};
  const out=listed(named(r,info),c.action,S.pageKey(url)===S.pageKey(s.url)?'':url,info);if(out.preview&&!out.items?.[0]?.url)out.message+=' (no direct link)';if(c.mode==='home')out.shape=D.headerShape(find()?.box||cur.box);return{...out,key,alias,url};
 }
 return{end:true,message:'Stopped after scrolling 120 times without finishing this feed.'};
}
// Sharing and posting to groups go through several windows whose Spanish names are not known for sure, so those still need Facebook in English.
async function step(s,c,id,seen=[]){englishOnly=c.action==='share'||['gpost','mpost','sharepair'].includes(s.kind);await active(id);if(S.pageKey(location.href)!==S.pageKey(s.url))throw Error('Facebook changed targets. Nothing submitted.');T('Step',s.kind,c.action);if(s.kind==='feed')return feed(s,c,id,new Set(seen));if(s.kind==='posts')return collectPosts(s,c,id);if(s.kind==='account')return account(s,c,id);if(s.kind==='engage')return engage(s,c,id);if(['gpost','mpost','grules','sharepair'].includes(s.kind)&&globalThis.AuroraGroupPost)return globalThis.AuroraGroupPost.run(s,c,{id,T,active,until});throw Error('Unknown task step.');}
globalThis.AuroraDiagnose=()=>{const root=D.postRoot(location.href),mark=x=>x?'✓':'✗';return['Aurora Facebook page check','English or Spanish interface: '+mark(/^(?:en|es)/.test(document.documentElement.lang)),'Page container: '+mark(D.scope()),'Profile/group header: '+mark(D.header()?.querySelector('h1,[role="heading"]')),'Unique post container: '+mark(root),'Article elements: '+document.querySelectorAll('[role="article"]').length,'Main containers: '+document.querySelectorAll('[role="main"],main').length,'Discoverable feed posts: '+D.feedPosts().length,'Recognized post links: '+[...document.querySelectorAll('a[href]')].filter(a=>S.postURL(a.href)).length,'Post reaction control: '+mark(root&&D.reactionButton(root)),'Reaction layout: '+JSON.stringify(D.controlLayout(root&&D.reactionButton(root))),'Selected reaction: '+(root&&D.selectedReaction(D.reactionButton(root))||'not identifiable'),'Comment editor: '+mark(root&&D.field(root)),'Visible dialogs: '+D.dialogs().length,'Warning: '+(D.warning()||'none')].join('\n');};
// "Check Facebook": looks at the open page and says which parts Aurora can read. It never clicks anything.
async function health(page){
 const rows=[],add=(name,ok,detail)=>rows.push({name,ok,detail:detail||''}),look=async(fn,ms)=>{for(let t=0;t<ms;t+=500){const v=fn();if(v)return v;await wait(500);}return null;};
 const w=D.warning();if(w){add('Facebook page',false,w);return rows;}
 if(page==='home'){
  const es=/^es/i.test(document.documentElement.lang);add('Language',true,es?'Spanish (new: preview first and read the results; sharing and group posts need English)':'');
  await look(()=>D.feedRows().length,15000);const r=D.feedRows();
  add('Find posts',r.length>0,r.length?r.length+' found':D.probe());if(!r.length)return rows;
  // A post at the top can be only half drawn: every button gets a second try, one screen further down.
  const twice=async fn=>{for(let n=0;n<2;n++){if(await look(fn,6000))return true;if(!n){D.advance(D.feedRows());await wait(1500);}}return false;};
  add('Like button',await twice(()=>D.feedRows().some(o=>D.reacted(o.like)!==null)));add('Comment button',await twice(()=>D.feedRows().some(o=>D.field(o.row)||D.ownControls(o.row).some(e=>/^(Comment|Leave a comment|Write a comment)/i.test(D.text(e))))));{const re=/^(Share|Send this to friends)/i,ok=await twice(()=>D.feedRows().some(o=>D.ownControls(o.row).some(e=>re.test(D.text(e)))));add('Share button',!!ok,ok?'':'Buttons seen: '+[...new Set(D.feedRows().flatMap(o=>D.ownControls(o.row).map(e=>D.text(e).slice(0,40))))].slice(0,8).join(' | '));}
 }else if(page==='joins'){const n=()=>[...document.querySelectorAll('a[href*="/groups/"]')].filter(a=>S.groupURL(a.href)).length;await look(()=>n()>0,10000);add('List of groups',n()>0,n()?'':'No groups were found. This is normal if you have not joined any.');}
 else if(page==='group'){const l=await look(()=>globalThis.AuroraGroupPost?.launcher(),12000);add('Post box of a group',!!l,l?'':'The “Write something…” box was not found in the first group of your list.');}
 return rows;
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{if(m.action!=='step'||s.id!==chrome.runtime.id||s.tab||!s.url?.startsWith('chrome-extension://'+chrome.runtime.id+'/'))return;if(locked){reply({wait:'Waiting for the current step.'});return;}locked=true;trace=[];step(m.step,m.config,m.jobId,m.seen).then(r=>reply({...r,trace}),e=>reply({error:e.message,trace,diag:AuroraDiagnose(),stack:String(e.stack||'').split('\n').slice(0,4).join('\n')})).finally(()=>locked=false);return true;});
chrome.runtime.onMessage.addListener((m,s,reply)=>{if(m.action!=='health'||s.id!==chrome.runtime.id||s.tab)return;health(m.page).then(rows=>reply({rows}),e=>reply({error:e.message}));return true;});
})();
