// Post to groups: reads a group's rules, opens its post box, puts the text in once, and either waits for the person to press Post (assisted)
// or presses it (automatic). Also lists the groups the person belongs to. Loaded after content.js, which hands it the helpers it needs.
(()=>{if(globalThis.AuroraGroupPost)return;const S=AuroraSelectors,D=AuroraDOM;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const norm=t=>String(t||'').replace(/\s+/g,' ').trim();
const hash=t=>{let h=5381;for(const ch of String(t))h=((h<<5)+h+ch.charCodeAt(0))|0;return (h>>>0).toString(36);};

/* ---------- group rules ---------- */
const BAN=/\b(no|not allowed|prohibit\w*|forbid\w*|ban\w*|don.?t|do not|never|without permission)\b[^.\n]{0,60}\b(self[- ]?promo\w*|promot\w*|advertis\w*|spam\w*|solicit\w*|selling|business (posts|links|ads))\b|\b(self[- ]?promo\w*|promotion\w*|advertis\w*|spam\w*|solicitation)\b[^.\n]{0,60}\b(not allowed|prohibited|forbidden|banned|will be removed|is not permitted|are not permitted|not permitted)\b/i;
// The same rules written in Spanish (Facebook's buttons are in English, but admins write their rules in their own language).
const ES_PROMO='(?:auto ?promoci|promoci[oó]n|promocionar|promocionales|publicidad|publicitari|anunci(?:ar|o|os)(?![a-zñ])|spam|vender|ventas?(?![a-zñ])|comercial)';
const BAN_ES=new RegExp('(?:(?:^|[^a-zñ])no (?:se (?:permit|acept|admit|puede)|est[aá]n? permitid|hacer|publicar|poner|subir|promocionar|vender|anunciar|spam|publicidad|promoci|ventas)|prohibid|proh[ií]be|evit(?:a|e|ar|en)(?![a-zñ])|sin permiso)[^.\\n]{0,60}'+ES_PROMO+'|(?:^|[^a-zñ])no (?:al? |hacer |m[aá]s )?'+ES_PROMO+'|'+ES_PROMO+'[^.\\n]{0,60}(?:prohibid|no (?:se permit|est[aá]n? permitid)|ser[aá]n? (?:eliminad|borrad|expulsad|banead))','i');
const banIn=t=>[t.match(BAN),t.match(BAN_ES)].filter(Boolean).sort((a,b)=>a.index-b.index)[0]||null;
const APPROVAL_ES=/aprobad[oa]s? por (?:un |una |el |la |los |las )?(?:admin|moderador)|(?:pendientes?|requieren?|necesitan?) (?:de )?(?:la )?aprobaci[oó]n/i;
// "All posts must be approved by an admin" (rules) or the "Pending admin approval" banner (you already have a post waiting) mean this group holds posts for admins.
const APPROVAL=/(posts?|content|submissions?)[^.\n]{0,50}\b(must|need(?:s)?|have to|will|are|is)\b[^.\n]{0,30}\b(approved|reviewed|approval|moderated)\b|\badmin approval\b|\bapproved by (an? )?(admin|moderator)s?\b|pending admin approval/i;
function readRules(){
 const text=document.body.innerText||'';const at=text.search(/group rules/i),approval=APPROVAL.test(text)||APPROVAL_ES.test(text);
 if(at<0)return{found:false,blocked:false,reason:'',approval};
 const block=text.slice(at,at+4000),bans=block.split('\n').filter(l=>banIn(l)),
  // Several rules can match: quote the one about promotion itself before one about selling a particular thing.
  own=bans.find(l=>/promo|advertis|publici|anunci/i.test(l))||bans.find(l=>/selling|solicit|business|vend|venta|comercial/i.test(l)),m=banIn(own||block);
 return{found:true,blocked:!!m,reason:m?norm((own||block).slice(Math.max(0,m.index-20),m.index+m[0].length+40)).slice(0,160):'',approval};
}
/* What Aurora has learned about each group, shown as chips and filters in the studio (promoBan, approval). */
// What the page itself says, without the text of the posts on it: a member who writes "pending" must not look like a message from Facebook.
function outside(){let t=document.body.innerText||'';for(const e of document.querySelectorAll('[data-ad-preview="message"],[data-ad-comet-preview="message"],[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label*="Reply by" i],[aria-label^="Respuesta de" i]')){const x=e.innerText;if(x&&x.length>3)t=t.replace(x,' ');}return t;}
// "12 new posts today", "340 in the last month" on a group's About page.
function activity(){const t=norm(document.body.innerText),F=AuroraFacts,today=/no new posts today|no hay publicaciones nuevas hoy/i.test(t)?0:F.before(t,'new posts? today|publicaci(?:ón|ones) nuevas? hoy'),month=F.before(t,'in the last month|en el último mes|el último mes');return{today,month};}
async function saveFlags(gid,patch){try{const {gpFlags={}}=await chrome.storage.local.get('gpFlags');gpFlags[gid]={...gpFlags[gid],...patch,time:Date.now()};await chrome.storage.local.set({gpFlags});}catch{}}

/* ---------- the post box ---------- */
const LAUNCH=/^(write something|create a public post|create post|what.?s on your mind|share something|start a discussion|write a post)/i;
function launcher(){
 const main=document.querySelector('[role="main"]')||document.body;
 const cands=[...main.querySelectorAll('[role="button"],div[tabindex="0"],span')].filter(e=>!e.closest('[role="dialog"]')&&D.visible(e)&&LAUNCH.test(D.text(e))&&D.text(e).length<80);
 const el=cands[0];return el?(el.closest('[role="button"]')||el):null;
}
const composer=()=>D.dialogs().find(d=>[...d.querySelectorAll('[contenteditable="true"][role="textbox"],textarea')].some(e=>D.visible(e)))||null;
const boxOf=d=>d&&[...d.querySelectorAll('[contenteditable="true"][role="textbox"],textarea')].find(e=>D.visible(e))||null;
const postButton=(d,re=/^post$/i)=>d&&[...d.querySelectorAll('[role="button"],button')].find(b=>D.visible(b)&&re.test(norm(D.text(b)))&&b.getAttribute('aria-disabled')!=='true'&&!b.disabled)||null;
const boxText=b=>norm(b?('value' in b?b.value:b.textContent):'');
function clickLike(el){const r=el.getBoundingClientRect(),o={bubbles:true,cancelable:true,composed:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0};for(const t of ['pointerover','pointerdown','mousedown','pointerup','mouseup','click']){try{el.dispatchEvent(t.startsWith('pointer')?new PointerEvent(t,{...o,pointerType:'mouse',isPrimary:true}):new MouseEvent(t,o));}catch{}}}

/* Put the text in ONCE. Facebook's editor draws an edit a moment after the event; trying a second way too early types the text twice inside the editor
   and leaves it there after Posting. So: one insert, look for it, and only if nothing appeared try one paste. Never write into the editor's DOM. */
async function typeOnce(el,text){
 el.focus();
 if('value' in el){const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,text);el.dispatchEvent(new Event('input',{bubbles:true}));return norm(el.value).includes(norm(text).slice(0,40));}
 const probe=norm(text).slice(0,40),landed=()=>norm(el.textContent).includes(probe);
 const waitFor=async(fn,ms)=>{for(let t=0;t<ms;t+=50){if(fn())return true;await sleep(50);}return fn();};
 const sel=getSelection(),range=document.createRange();range.selectNodeContents(el);sel.removeAllRanges();sel.addRange(range);
 try{document.execCommand('insertText',false,text);}catch{}
 let ok=await waitFor(landed,700);
 if(!ok){try{const dt=new DataTransfer();dt.setData('text/plain',text);el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));}catch{}ok=await waitFor(landed,700);}
 return ok;
}

/* ---------- link preview (a YouTube link should show its picture card, not a bare link) ---------- */
const URL_RE=/https?:\/\/\S+/i;
const hasPreview=d=>!!d&&[...d.querySelectorAll('[aria-label]')].some(e=>/remove (the )?(link )?(preview|attachment)|dismiss (the )?(link )?preview/i.test(e.getAttribute('aria-label')||'')&&D.visible(e));
async function ensurePreview(box,text,H){
 if(!URL_RE.test(text))return'none';
 const {id,T,active}=H;
 const seen=async ms=>{for(let t=0;t<ms;t+=250){await active(id);if(hasPreview(composer()))return true;await sleep(250);}return false;};
 if(await seen(5000)){T('link preview ready');return'ok';}
 T('link preview missing; nudging');
 const caret=()=>{box.focus();const sel=getSelection(),r=document.createRange();r.selectNodeContents(box);r.collapse(false);sel.removeAllRanges();sel.addRange(r);};
 caret();try{document.execCommand('insertText',false,' ');}catch{}
 if(await seen(5000)){T('link preview ready after a space');return'ok';}
 // take the space and the last character of the link away and type them back, as a person fixing it would
 try{caret();document.execCommand('delete');await sleep(300);const ch=box.textContent.trim().slice(-1);if(ch){caret();document.execCommand('delete');await sleep(300);caret();document.execCommand('insertText',false,ch+' ');}}catch{}
 if(await seen(6000)){T('link preview ready after retyping');return'ok';}
 T('link preview did not appear');return'missing';
}
const PV_TIP=' If the link has no picture card, click at the end of the link and press the space bar.';

/* ---------- Facebook's own "post in several groups at once" (Add groups, up to 9) ---------- */
const addDialog=()=>D.dialogs().find(d=>/add groups/i.test(d.innerText||'')&&/select groups|post in up to|search groups/i.test(d.innerText||''))||null;
const btn=(d,re)=>d&&[...d.querySelectorAll('[role="button"],button')].find(b=>D.visible(b)&&re.test(norm(D.text(b))))||null;
const isChecked=e=>!!e&&(e.getAttribute?.('aria-checked')==='true'||e.checked===true);
function findRow(d,name){
 const want=norm(name).toLowerCase();
 const boxes=[...d.querySelectorAll('[role="checkbox"],input[type="checkbox"]')];
 let best=null;
 for(const cb of boxes){
  let row=cb;for(let i=0;i<6&&row&&row!==d;i++){const t=norm(row.innerText||'');if(t.length>1)break;row=row.parentElement;}
  for(let i=0;i<4&&row&&row.parentElement&&row.parentElement!==d&&norm(row.parentElement.innerText||'').split('\n').length<=3&&row.parentElement.querySelectorAll('[role="checkbox"],input[type="checkbox"]').length<=1;i++)row=row.parentElement;
  const first=norm(String(row?.innerText||'').split('\n')[0]).toLowerCase();
  if(first===want)return{cb,row};
  if(!best&&first&&(first.includes(want)||want.includes(first)))best={cb,row};
 }
 return best;
}
const searchBox=d=>d&&[...d.querySelectorAll('input[type="search"],input[placeholder*="Search" i],input[aria-label*="Search" i],[role="searchbox"]')].find(e=>D.visible(e))||null;
function setSearch(el,v){if(!el)return;if('value' in el){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));}}
async function chooseGroups(names,H){
 const {id,T,active}=H;let d=addDialog();if(!d)throw Error('The “Add groups” list did not open. Nothing was posted.');
 const missing=[];let ticked=0;
 for(const name of names){
  await active(id);d=addDialog()||d;
  let hit=findRow(d,name);
  const sb=searchBox(d);
  if(!hit&&sb){setSearch(sb,name.slice(0,40));await sleep(1100);hit=findRow(addDialog()||d,name);}
  if(!hit){missing.push(name);T('group not found in list: '+name.slice(0,30));continue;}
  if(!isChecked(hit.cb)){D.reveal(hit.cb);clickLike(hit.cb);await sleep(600);if(!isChecked(hit.cb)&&hit.row&&hit.row!==hit.cb){clickLike(hit.row);await sleep(600);}}
  if(isChecked(hit.cb))ticked++;else{missing.push(name);T('could not tick: '+name.slice(0,30));}
  if(sb&&sb.value){setSearch(sb,'');await sleep(500);}
 }
 return{ticked,missing};
}
async function addGroups(s,H){
 const {id,T,active,until}=H;
 const names=(s.names||[]).filter(Boolean);
 const d=composer();const open=btn(d,/^\+?\s*add groups\b/i);
 if(!open)throw Error('This post box has no “Add groups” button, so Facebook’s multi-group posting is not available here. Nothing was posted.');
 await active(id);clickLike(open);T('Add groups clicked');
 if(!await until(addDialog,id,6000))throw Error('The “Add groups” list did not open. Nothing was posted.');
 await sleep(900);
 const r=await chooseGroups(names,H);
 const done=btn(addDialog(),/^done$/i);if(!done)throw Error('The Done button of the group list was not found. Nothing was posted.');
 await active(id);clickLike(done);
 if(!await until(()=>!addDialog()&&composer(),id,6000))throw Error('The group list did not close. Nothing was posted.');
 T('groups ticked '+r.ticked+' of '+names.length);
 return r;
}

/* ---------- the step ---------- */
const state={key:null,startedAt:0,note:'',count:1,names:[]};
const MAX_WAIT=15*60*1000;
async function rules(s,c,H){
 await H.until(()=>document.body.innerText.length>200,H.id,12000);
 const r=readRules();await saveFlags(s.gid,{promoBan:r.blocked,...activity(),approval:r.approval,rulesRead:r.found,rule:r.reason,checked:Date.now()});
 if(r.blocked)return{blocked:true,message:`Skipped ${s.label}: its rules forbid promotion (“${r.reason}”). Nothing was posted.`};
 return{blocked:false,message:(r.found?`Rules of ${s.label} read: no ban on promotion found.`:`No rules found on the About page of ${s.label}; continuing.`)+(r.approval?' Posts here are held for admin approval.':'')};
}
const POSTED_PENDING=/pending|awaiting|waiting for (admin|approval)|submitted for approval|admins? (will|must) (review|approve)|post is being reviewed/i;
async function outcome(s,H,snippet){
 // the box has closed: did the post appear (or go to the admins)?
 for(let t=0;t<15000;t+=500){
  await H.active(H.id);
  const page=norm(document.body.innerText);
  if(D.dialogs().some(d=>/discard|unsaved|leave/i.test(d.innerText||'')))return{unsure:true};
  const said=norm(outside());if(page.includes(snippet))return{posted:true,pending:POSTED_PENDING.test(said)};
  if(POSTED_PENDING.test(said))return{posted:true,pending:true};
  await sleep(500);
 }
 return{posted:false};
}
// The list of what Aurora put in groups, for “Group results”.
async function remember(rows){const {groupPosts=[]}=await chrome.storage.local.get('groupPosts');groupPosts.push(...rows.map(r=>({t:Date.now(),...r,text:norm(r.text).slice(0,200)})));await chrome.storage.local.set({groupPosts:groupPosts.slice(-1000)});}
async function record(s,key,H,o){
 const all=s.all||[{id:s.gid,name:s.label}],done=all.filter(g=>!state.missing?.includes(g.name));o.rec={groups:done.map(g=>({name:g.name,url:'https://www.facebook.com/groups/'+g.id+'/'})),comment:s.text,pending:!!o.pending};await remember(done.map(g=>({gid:g.id,group:g.name,text:s.text})));
 const {receipts={}}=await chrome.storage.local.get('receipts');
 const now=Date.now();receipts[key]={status:'confirmed',phase:'posted',time:now};
 for(const gid of (s.gids||[s.gid]))receipts['post:'+gid+':'+hash(s.text)]={status:'confirmed',phase:'posted',time:now};
 await chrome.storage.local.set({receipts});
 for(const gid of (s.gids||[s.gid]))await saveFlags(gid,gid===s.gid?{approval:!!o.pending,waiting:!!o.pending}:{});
}
const doneMsg=(s,o)=>{
 const n=state.count||1,where=s.kind==='mpost'?(n>1?`${s.label.split(' +')[0]} and ${n-1} other group${n===2?'':'s'}`:s.label.split(' +')[0]):s.label;
 const miss=state.missing?.length?` (could not find: ${state.missing.slice(0,3).join(', ')}${state.missing.length>3?'…':''})`:'';
 return o.pending?`Submitted to ${where} (the admins must approve it first).${miss}`:`Posted in ${where}.${miss}`;
};
async function post(s,c,H){
 const{id,T,active,until}=H;
 if(!await until(()=>document.querySelector('[role="main"]')||D.scope(),id,15000))throw Error('Facebook did not render this group.');
 await sleep(800);
 const multi=s.kind==='mpost';
 const text=s.text,snippet=norm(text).slice(0,40),key=(multi?'mpost:'+(s.gids||[]).join(',')+':':'post:'+s.gid+':')+hash(text);
 const resuming=state.key===key;
 if(!resuming){
  if(D.headerMatch(/^Join( group)?$/i))return{message:`Skipped ${s.label}: you are not a member of this group.`};
  if(D.headerMatch(/^(Cancel request|Request sent)\b/i))return{message:`Skipped ${s.label}: your request to join is still pending.`};
  const {receipts={}}=await chrome.storage.local.get('receipts');
  if(receipts[key])return{message:`Skipped ${s.label}: Aurora already posted or tried this exact text here. Nothing sent again.`};
  // The banner Facebook shows on a group's page while a post of yours waits for its admins.
  {const t=outside(),waits=/pending admin approval|your posts? (?:is|are) pending|\b\d+ pending posts?\b/i.test(t);await saveFlags(s.gid,{waiting:waits,...(APPROVAL.test(t)?{approval:true}:{})});}
 }
 if(c.dry){
  const l=await until(launcher,id,8000);
  if(!l)throw Error('Cannot find the “Write something…” box in this group. Check that you can post here.');
  return{preview:true,count:multi?(s.gids||[]).length:1,message:multi?`Preview: would open the post box in ${s.label.split(' +')[0]}, add ${(s.names||[]).length} more group${(s.names||[]).length===1?'':'s'} with Facebook’s “Add groups”, and ${c.postMode==='auto'?'post your text':'fill in your text for you to post'}. Nothing was posted.`:`Preview: would open the post box in ${s.label} and ${c.postMode==='auto'?'post your text':'fill in your text for you to post'}. Nothing was posted.`};
 }
 let d=composer();
 if(resuming){
  // assisted: waiting for the person to press Post (or to close the box to skip this group)
  if(d){
   const b=boxOf(d);
   if(Date.now()-state.startedAt>MAX_WAIT){state.key=null;throw Error(`You did not post in ${s.label} within 15 minutes. Press Resume to continue with the next group, or Stop.`);}
   if(b&&boxText(b).includes(snippet))return{wait:`Your text is in the ${s.label} box. Read it, then press Post yourself. (Close the box to skip.)${state.note}`};
   return{wait:`Waiting for you in ${s.label}…`};
  }
  if(addDialog())return{wait:`Finish choosing groups in the “Add groups” list, then press Done…`};
  const o=await outcome(s,H,snippet);
  if(o.unsure)return{wait:`Finish or discard the box in ${s.label}…`};
  state.key=null;
  if(o.posted){await record(s,key,H,o);return{performed:true,rec:o.rec,count:state.count,message:doneMsg(s,o)};}
  return{message:`Skipped ${s.label}: the box was closed and no post appeared.`};
 }
 if(!d){
  const l=await until(launcher,id,8000);
  if(!l)throw Error('Cannot find the “Write something…” box in this group. Check that you can post here, then resume.');
  await active(id);D.reveal(l);await sleep(500);clickLike(l);T('post box clicked');
  d=await until(composer,id,8000);
  if(!d)throw Error('The post box did not open. Nothing was posted.');
 }
 state.count=1;state.missing=[];
 if(multi){const r=await addGroups(s,H);state.count=1+r.ticked;state.missing=r.missing;if(!r.ticked)throw Error('None of the chosen groups could be found in Facebook’s “Add groups” list ('+(s.names||[]).slice(0,3).join(', ')+'…). Nothing was posted.');d=composer();if(!d)throw Error('The post box closed. Nothing was posted.');}
 const box=await until(()=>boxOf(composer()),id,5000);
 if(!box)throw Error('The post box has no text area. Nothing was posted.');
 await active(id);
 if(!await typeOnce(box,text))throw Error('Could not put your text into the post box. Nothing was posted.');
 T('text placed');
 const pv=await ensurePreview(box,text,H);
 state.key=key;state.startedAt=Date.now();state.note=pv==='missing'?PV_TIP:'';
 const groupsNote=multi?` ${state.count} group${state.count===1?'':'s'} chosen${state.missing.length?` (could not find: ${state.missing.slice(0,3).join(', ')})`:''}.`:'';
 if(c.postMode!=='auto')return{wait:`Your text is in the ${s.label} box.${groupsNote} Read it, then press Post yourself. (Close the box to skip.)${state.note}`};
 // automatic: a short, human pause, then press Post exactly once
 await sleep(1200+Math.random()*1600);await active(id);
 const b2=await until(()=>postButton(composer()),id,6000);
 if(!b2){state.key=null;throw Error('The Post button is missing or disabled. Nothing was posted. Check the group and resume.');}
 const {receipts={}}=await chrome.storage.local.get('receipts');receipts[key]={status:'attempted',phase:'dispatch',time:Date.now()};await chrome.storage.local.set({receipts});
 await active(id);clickLike(b2);T('Post pressed');
 for(let t=0;t<20000&&composer();t+=500)await sleep(500);
 state.key=null;
 if(composer())throw Error(`Post was pressed in ${s.label} but the box did not close, so the result is unknown. Check the group. Aurora will not post it again.`);
 const o=await outcome(s,H,snippet);
 if(!o.posted)throw Error(`Post was sent in ${s.label} but could not be confirmed. Check the group. Aurora will not post it again.`);
 await record(s,key,H,o);
 return{performed:true,rec:o.rec,count:state.count,message:doneMsg(s,o)+(pv==='missing'?' (the link may have posted without a picture card)':'')};
}

/* ---------- share an existing reel or post to a group (Facebook's own Share → Share to a group) ---------- */
// Facebook labels the button with its counter ("Share, 22K shares"), so the count is allowed; "Shared with Public" and "Share now" are not it.
const SHARE_BTN=/^share(, ?[\d.,]+ ?[kmb]? shares?)?\.?$|^share this( reel| post| video)?\.?$|^send this to friends or post it on your profile\.?$/i;
const labelOf=e=>norm(D.text(e));
// A reel page can hold several cards (the one you see and its neighbours): take the Share button nearest to the middle of the screen.
function shareButton(){
 const ok=e=>D.visible(e)&&!e.closest('[role="dialog"]')&&!/comment/i.test(e.getAttribute('aria-label')||'');
 const all=[...document.querySelectorAll('[role="button"],[aria-label]')].filter(ok);
 const dist=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return 1e9;const cx=r.left+r.width/2,cy=r.top+r.height/2,inView=r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;return Math.hypot(cx-innerWidth/2,cy-innerHeight/2)+(inView?0:1e6);};
 const best=list=>list.length?list.slice().sort((x,y)=>dist(x)-dist(y))[0]:null;
 const exact=all.filter(e=>SHARE_BTN.test(labelOf(e)));
 const pick=best(exact)||best(all.filter(e=>/^share\b/i.test(labelOf(e))&&!/^share (now|to)\b/i.test(labelOf(e))&&labelOf(e).length<40));
 return pick?(pick.closest('[role="button"]')||pick):null;
}
const buttonsSeen=()=>[...new Set([...document.querySelectorAll('[role="button"][aria-label],a[aria-label][role="link"]')].filter(e=>D.visible(e)).map(e=>labelOf(e).slice(0,30)).filter(Boolean))].slice(0,30).join(' | ');
const GROUP_OPT=/^(share to a group|share in a group|share to groups?)$/i,GROUP_PLAIN=/^(group|groups)$/i;
const clickable='[role="button"],[role="menuitem"],[role="listitem"],[role="link"],[role="option"],div[tabindex="0"],span';
// the innermost matching element is the one that receives the click
function innermost(list){return list.find(m=>!list.some(o=>o!==m&&m.contains(o)))||list[0]||null;}
function groupOption(){
 const first=e=>norm(String(e.innerText||D.text(e)).split('\n')[0]);
 let hit=innermost([...document.querySelectorAll(clickable)].filter(e=>D.visible(e)&&GROUP_OPT.test(first(e))));
 if(!hit){const layer='[role="dialog"],[role="menu"],[role="listbox"]';hit=innermost([...document.querySelectorAll(clickable)].filter(e=>D.visible(e)&&e.closest(layer)&&GROUP_PLAIN.test(first(e))));}
 return hit?(hit.closest('[role="button"],[role="menuitem"],[role="option"],[role="link"]')||hit):null;
}
const optionsSeen=()=>[...new Set([...document.querySelectorAll('[role="dialog"] [role="button"],[role="menu"] *,[role="dialog"] [role="menuitem"]')].filter(e=>D.visible(e)).map(e=>norm(String(e.innerText||'').split('\n')[0]).slice(0,30)).filter(Boolean))].slice(0,20).join(' | ');
const groupPicker=()=>D.dialogs().find(d=>searchBox(d)&&!composerVisible(d))||null;
const composerVisible=d=>[...d.querySelectorAll('[contenteditable="true"][role="textbox"],textarea')].some(e=>D.visible(e));
function findPick(d,name){
 const want=norm(name).toLowerCase();const exact=[],part=[];
 for(const e of d.querySelectorAll('[role="button"],[role="option"],[role="listitem"],[role="radio"],[role="link"],li,a')){
  if(!D.visible(e))continue;const first=norm(String(e.innerText||'').split('\n')[0]).toLowerCase();if(!first)continue;
  if(first===want)exact.push(e);else if(first.includes(want)||want.includes(first))part.push(e);
 }
 return innermost(exact)||innermost(part);
}
const SHARED=/shared|posted|your post|your reel|pending|submitted|sent to|view (post|group)|see (post|group)/i;
const SHARE_FAILED=/couldn.t (share|post)|could not (share|post)|something went wrong|try again|isn.t available|can.t (share|post)|not allowed|error/i;
const sstate={key:null,startedAt:0};
// The Share window has closed. Look for Facebook's message: success, failure, or nothing at all (then it closed the normal way, which it only does after a share).
async function shareOutcome(H,{windowClosed=false}={}){
 for(let t=0;t<(windowClosed?7000:15000);t+=500){
  await H.active(H.id);
  if(D.dialogs().some(d=>/discard|unsaved|leave/i.test(d.innerText||'')))return{unsure:true};
  const toast=norm([...document.querySelectorAll('[role="alert"],[role="status"]')].map(e=>e.innerText||'').join(' '));
  if(SHARE_FAILED.test(toast)&&!SHARED.test(toast))return{failed:true,text:toast.slice(0,120)};
  if(SHARED.test(toast))return{shared:true,pending:POSTED_PENDING.test(toast)};
  await sleep(500);
 }
 return windowClosed?{shared:true,unconfirmed:true}:{shared:false};
}
async function recordShare(s,key,o){
 o.rec={groups:[{name:s.gname||s.gid,url:'https://www.facebook.com/groups/'+s.gid+'/'}],comment:s.text||'',pending:!!o.pending,on:s.about||s.label};await remember([{gid:s.gid,group:s.gname||s.gid,text:s.text||'',item:s.itemKey,about:s.about||''}]);
 const {receipts={}}=await chrome.storage.local.get('receipts');receipts[key]={status:'confirmed',phase:'shared',time:Date.now()};await chrome.storage.local.set({receipts});
 if(o.pending)await saveFlags(s.gid,{approval:true,waiting:true});
}
// What a reel or post says about itself on its own page: its caption, its date and who can see it ("Shared with Public").
const mid=e=>{const r=e.getBoundingClientRect();return Math.hypot(r.left+r.width/2-innerWidth/2,r.top+r.height/2-innerHeight/2);};
const DATE=/^(just now|yesterday.*|\d{1,2} ?(m|h|d|w|y|mins?|hrs?|hours?|days?|weeks?|years?)|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(, \d{4})?( at .*)?)$/i;
function itemInfo(){
 const free=e=>D.visible(e)&&!e.closest('[role="banner"],[role="navigation"],[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[aria-label*="Notification" i]');
 const aud=[...document.querySelectorAll('[aria-label^="Shared with" i],[title^="Shared with" i],[alt^="Shared with" i]')].filter(free).sort((a,b)=>mid(a)-mid(b))[0];
 const audience=norm(aud&&(aud.getAttribute('aria-label')||aud.getAttribute('title')||aud.getAttribute('alt'))).replace(/^shared with /i,'').slice(0,40);
 const texts=[...document.querySelectorAll('[data-ad-preview="message"],[data-ad-comet-preview="message"]')].concat([...document.querySelectorAll('div[dir="auto"],span[dir="auto"]')]).filter(e=>free(e)&&!e.closest('h1,h2,h3,h4,[role="button"],a,[role="dialog"]'));
 const shown=e=>{const r=e.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;};
 let title=texts.filter(shown).map(e=>norm(e.innerText)).find(t=>t.length>5&&!/^(facebook|reels?|public|follow|like|comment|share|original audio|shared with)\b/i.test(t)&&!/^[\d.,]+ ?[kmb]?( (views|likes|comments|shares))?$/i.test(t))||'';
 if(!title){const t=norm(document.title.replace(/^\(\d+\+?\)\s*/,'').replace(/\s*[|•-]\s*Facebook\s*$/i,''));if(t&&!/^(facebook|reels?|video|watch)$/i.test(t))title=t;}
 const date=norm([...document.querySelectorAll('a,span,abbr')].filter(e=>free(e)&&shown(e)).map(e=>norm(e.innerText)).find(t=>t.length<40&&DATE.test(t)));
 return{title:title.slice(0,70),audience,date};
}
const notPublic=i=>!!i?.audience&&!/^(public|everyone|anyone)\b/i.test(i.audience);
async function saveInfo(key,info){try{const {gpItemInfo={}}=await chrome.storage.local.get('gpItemInfo');gpItemInfo[key]={...info,date:info.date||gpItemInfo[key]?.date||'',time:Date.now()};const all=Object.entries(gpItemInfo).sort((a,b)=>b[1].time-a[1].time).slice(0,300);await chrome.storage.local.set({gpItemInfo:Object.fromEntries(all)});}catch{}}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.action!=='itemInfo'||s.id!==chrome.runtime.id||s.tab)return;
 (async()=>{let i=itemInfo();for(let t=0;t<8000&&!(i.audience&&i.title);t+=500){await sleep(500);i=itemInfo();}await saveInfo(m.key,i);return i;})().then(r=>reply(r),e=>reply({error:e.message}));return true;
});
async function sharePair(s,c,H){
 const{id,T,active,until}=H;
 if(!await until(()=>document.querySelector('[role="main"]')||D.scope(),id,15000))throw Error('Facebook did not render this item.');
 await sleep(1000);
 const text=norm(s.text||''),key='g:share:'+s.itemKey+':'+s.gid+':'+hash(text),where=s.gname||'the group';
 const resuming=sstate.key===key;
 if(!resuming){
  const {receipts={}}=await chrome.storage.local.get('receipts');
  if(receipts[key])return{message:`Skipped: this was already shared to ${where}. Nothing sent again.`};
  await until(shareButton,id,4000);const info=itemInfo();await saveInfo(s.itemKey,info);s.about=info.title?`“${info.title}”`:'';
  if(notPublic(info))return{message:`Skipped: ${s.about||'this item'} is shared with “${info.audience}”, not with everyone, so people in ${where} may not be able to see it. Change its audience to Public on Facebook and try again. Nothing was shared.`};
 }
 if(c.dry){
  const b=await until(shareButton,id,12000);
  if(!b)throw Error('Cannot find the Share button on this item. Check that it can be shared. Buttons seen: '+buttonsSeen());
  return{preview:true,message:`Preview: would share ${s.about||'this'} to ${where}${text?' with your caption':''}. Nothing was shared.`};
 }
 if(resuming){
  if(composer()||groupPicker()||D.dialogs().length){
   if(Date.now()-sstate.startedAt>MAX_WAIT){sstate.key=null;throw Error(`You did not post the share to ${where} within 15 minutes. Press Resume to continue, or Stop.`);}
   return{wait:`The share to ${where} is ready. Read it, then press Post yourself. (Close the box to skip.)`};
  }
  const o=await shareOutcome(H);
  if(o.unsure)return{wait:`Finish or discard the box for ${where}…`};
  sstate.key=null;
  if(o.shared){await recordShare(s,key,o);return{performed:true,rec:o.rec,message:o.pending?`Shared to ${where} (the admins must approve it first).`:`Shared to ${where}.`};}
  return{message:`Skipped ${where}: the box was closed and no share was confirmed.`};
 }
 // 1. Share  2. Share to a group  3. pick the group  4. caption
 // Facebook's Share window (or even its group list) may already be open, for example from an earlier try: carry on from wherever it is
 let pk=groupPicker();
 if(!pk){
  let opt=groupOption();
  if(!opt){
   const b=await until(shareButton,id,12000);
   if(!b)throw Error('Cannot find the Share button on this item. Check that it can be shared. Buttons seen: '+buttonsSeen());
   await active(id);D.reveal(b);await sleep(500);clickLike(b);T('Share clicked');
   opt=await until(groupOption,id,7000);
  }else T('Share window already open');
  if(!opt)throw Error('Facebook’s share menu has no “Share to a group” option for this item. Nothing was shared. Options seen: '+optionsSeen());
  await active(id);clickLike(opt);T('Share to a group clicked');
  pk=await until(groupPicker,id,6000);
  if(!pk){const again=groupOption();if(again){T('Share to a group clicked again');await active(id);clickLike(again);pk=await until(groupPicker,id,8000);}}
  if(!pk)throw Error('The group list of the Share window did not open. Nothing was shared. Dialogs: '+D.dialogs().length+'. Options seen: '+optionsSeen());
 }else T('group list already open');
 const sb=searchBox(pk);setSearch(sb,String(s.gname||'').slice(0,40));await sleep(1300);
 const hit=findPick(groupPicker()||pk,s.gname||'');
 if(!hit)throw Error(`Could not find the group “${String(s.gname||'').slice(0,40)}” in Facebook’s share list. Nothing was shared.`);
 await active(id);clickLike(hit);T('group chosen');
 const d=await until(composer,id,8000);
 if(!d)throw Error('The share box did not open after choosing the group. Nothing was shared.');
 if(text){const box=await until(()=>boxOf(composer()),id,5000);if(!box)throw Error('The share box has no caption area. Nothing was shared.');await active(id);if(!await typeOnce(box,text))throw Error('Could not put your caption into the share box. Nothing was shared.');T('caption placed');}
 sstate.key=key;sstate.startedAt=Date.now();
 if(c.postMode!=='auto')return{wait:`The share to ${where} is ready${text?' with your caption':''}. Read it, then press Post yourself. (Close the box to skip.)`};
 await sleep(1200+Math.random()*1600);await active(id);
 const pb=await until(()=>postButton(composer(),/^(post|share|share now)$/i),id,6000);
 if(!pb){sstate.key=null;throw Error('The Post button of the Share window is missing or disabled. Nothing was shared.');}
 const {receipts={}}=await chrome.storage.local.get('receipts');receipts[key]={status:'attempted',phase:'dispatch',time:Date.now()};await chrome.storage.local.set({receipts});
 await active(id);clickLike(pb);T('Post pressed');
 for(let t=0;t<20000&&composer();t+=500)await sleep(500);
 sstate.key=null;
 if(composer())throw Error(`Post was pressed for ${where} but the box did not close, so the result is unknown. Check Facebook. Aurora will not share it again.`);
 const o=await shareOutcome(H,{windowClosed:true});
 if(o.failed)throw Error(`Facebook showed a problem after the share to ${where}: “${o.text}”. Check Facebook. Aurora will not share it again.`);
 await recordShare(s,key,o);
 return{performed:true,rec:o.rec,message:(o.pending?`Shared to ${where} (the admins must approve it first).`:`Shared to ${where}.`)+(o.unconfirmed?' (Facebook showed no message, but the Share window closed normally.)':'')};
}

/* ---------- the reels and posts on the person's profile (to choose what to share) ---------- */
// Facebook leaves the address out of a post's date link until the pointer or the keyboard reaches it. Point at those links (no click) so the address appears.
async function wakeLinks(asked,shapes){
 const rows=D.feedRows();let woken=0;
 for(const {box} of rows){
  const links=[...box.querySelectorAll('a')].filter(a=>D.visible(a)&&!a.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i]'));if(links.some(a=>S.postURL(a.href)))continue;
  for(const a of links.slice(0,12)){
   const h=a.getAttribute('href')||'';shapes.add(h.replace(/^https?:\/\/[^/]+/,'').replace(/=[^&#]*/g,'=…').replace(/[\w.\-]{4,}/g,w=>/^(groups|posts|photo|photos|reel|videos|permalink|story_fbid|fbid|profile|hashtag|watch|user|php|__cft__|__tn__)$/.test(w)?w:'x').slice(0,50)||'(none)');
   if(asked.has(a)||(h&&!/^(#|\?|https:\/\/www\.facebook\.com\/?[#?])/.test(h)))continue;
   asked.add(a);woken++;const o={bubbles:true,cancelable:true,view:window};
   for(const e of [new PointerEvent('pointerover',{...o,pointerType:'mouse'}),new MouseEvent('mouseover',o),new MouseEvent('mousemove',o),new FocusEvent('focusin',{bubbles:true})])a.dispatchEvent(e);
  }
 }
 if(woken)await sleep(500);
 return{cards:rows.length,woken};
}
// A reel's own page shows no date, but the same reel on your profile does. Scrolls the profile and reads the date next to each wanted reel or post.
async function itemDates(keys){
 const want=new Set(keys),dates={},asked=new WeakSet(),shapes=new Set();let stale=0,cards=0,height=0;
 for(let t=0;t<12000&&!D.feedRows().length;t+=500)await sleep(500);
 for(let i=0;i<20&&want.size&&stale<4;i++){
  const w=await wakeLinks(asked,shapes);cards=Math.max(cards,w.cards);
  for(const {box} of D.feedRows()){
   const links=[...box.querySelectorAll('a[href]')].filter(a=>!a.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i]')),hit=links.map(a=>S.postURL(a.href)).filter(Boolean).map(u=>S.pageKey(u)).find(k=>want.has(k));if(!hit)continue;
   const said=e=>[e.innerText,e.getAttribute('aria-label'),...(e.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean).map(id=>document.getElementById(id)?.textContent)].map(norm);
   const date=[...box.querySelectorAll('a,span,abbr')].filter(e=>D.visible(e)&&!e.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i],[data-ad-preview="message"],[data-ad-comet-preview="message"]')).flatMap(said).find(t=>t&&t.length<40&&DATE.test(t));
   if(date){dates[hit]=date;want.delete(hit);}
  }
  const h=document.scrollingElement.scrollHeight;stale=h===height&&scrollY+innerHeight>=h-50?stale+1:0;height=h;
  if(want.size){window.scrollBy(0,Math.max(700,innerHeight));await sleep(900);}
 }
 const {gpItemInfo={}}=await chrome.storage.local.get('gpItemInfo');for(const [k,date] of Object.entries(dates))gpItemInfo[k]={...(gpItemInfo[k]||{}),date,time:Date.now()};await chrome.storage.local.set({gpItemInfo});
 return{found:Object.keys(dates).length,missing:want.size,cards};
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{if(m.action!=='itemDates'||s.id!==chrome.runtime.id||s.tab)return;itemDates(m.keys||[]).then(r=>reply(r),e=>reply({error:e.message}));return true;});
async function listItems(kind,onProgress){
 const map=new Map(),asked=new WeakSet(),album=new Map();let stale=0,cards=0,woken=0;const shapes=new Set();
 const GENERIC_T=/^(reel tile preview|reel|video|photo|image|unread)$/i;
 // A friend's post on your timeline is not yours to share: compare the post's author with the owner of this profile. Unknown stays in the list.
 const others=new Set(),asReel=new Set(),rowsNow=()=>kind==='post'?D.feedRows():[];
 const byOther=box=>{
  const a=box&&[...box.querySelectorAll('h2 a[href],h3 a[href],h4 a[href],strong a[href]')].find(e=>D.visible(e)&&S.profileURL(e.href)&&norm(e.innerText));if(!a)return false;
  if(S.profileURL(a.href)===S.profileURL(location.href))return false;
  const me=D.pageName().toLowerCase(),who=norm(a.innerText).toLowerCase();
  if(me)return !me.startsWith(who);
  // No name to compare: two different account numbers are two people.
  const num=u=>u.match(/profile\.php\?id=(\d+)/)?.[1],x=num(S.profileURL(a.href)),y=num(S.profileURL(location.href)||'');return !!(x&&y&&x!==y);
 };
 const read=()=>{
  const rows=rowsNow(),root=document.querySelector('[role="main"]')||document.body;
  for(const a of root.querySelectorAll('a[href]')){
   // never the notification list or menus ("Unread Your reel is ready to view…"), only tiles on the page itself
   if(a.closest('[role="navigation"],[role="banner"],[role="dialog"],[role="menu"],[role="complementary"],[aria-label*="Notification" i]'))continue;
   const pu=S.postURL(a.href);if(!pu)continue;const isReel=/\/reel\/\d+/.test(pu),key=S.pageKey(pu);if(kind==='post'&&isReel)asReel.add(key);if(kind==='reel'?!isReel:isReel)continue;
   if(map.has(key)||others.has(key))continue;const card=rows.find(r=>r.box.contains(a))?.box;
   // A post with several photos has a link for each photo. They are one post: keep one line, and prefer the address of the post itself.
   if(kind==='post'){const q=new URL(pu).searchParams,photo=q.has('fbid')&&!q.has('story_fbid'),set=photo?(q.get('set')||'').match(/^pcb\.(\d+)/)?.[1]:null,ids=[set&&'set:'+set,!photo&&key,card].filter(Boolean),had=ids.map(i=>album.get(i)).find(Boolean),old=had&&map.get(had);
    if(old){for(const i of ids)album.set(i,had);if(!photo&&old.photo){old.url=pu;old.photo=false;}continue;}
    for(const i of ids)album.set(i,key);}if(kind==='post'&&byOther(card)){others.add(key);continue;}
   const art=a.closest('[role="article"]')||card||a.parentElement,img=a.querySelector('img')||art?.querySelector('img');
   if(/(^|\s)(unread|ready to view)/i.test(norm(a.innerText||'')))continue;
   if(kind==='reel'&&!img&&!a.querySelector('video'))continue;
   const said=kind==='post'&&art?norm([...art.querySelectorAll('[data-ad-preview="message"],[data-ad-comet-preview="message"],div[dir="auto"]')].filter(e=>D.visible(e)&&!e.closest('h2,h3,h4,[role="button"],[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label^="Respuesta de" i]')).map(e=>e.innerText).find(t=>norm(t).length>3&&!/^facebook$/i.test(norm(t)))):'';
   let title=(said||norm((String(art?.innerText||'').split('\n').find(l=>l.trim().length>3&&!/^(like|comment|share|facebook$|\d)/i.test(l.trim())&&!(kind==='post'&&[...(art?.querySelectorAll('h2,h3,h4')||[])].some(h=>norm(h.innerText)===norm(l))))||a.getAttribute('aria-label')||img?.alt||'')));title=AuroraFacts.cut(title.replace(/\s*…?\s*(?:See more|Ver más)$/i,'…'),70);
   if(kind==='post'&&art){const own=D.said(art);if(AuroraFacts.junk(art,own)){others.add(key);continue;}const t=!own&&AuroraFacts.linkTitle(art);if(t)title=AuroraFacts.cut(t,70);}
   if(GENERIC_T.test(title)||/ready to view/i.test(title))title='';
   map.set(key,{url:pu,photo:/\/photo/.test(pu),kind,title:title||(isReel?'Reel '+(map.size+1):'Post '+(map.size+1)),thumb:String(img?.src||'').slice(0,500)});}};
 const wake=async()=>{const w=await wakeLinks(asked,shapes);cards=Math.max(cards,w.cards);woken+=w.woken;};
 const scroller=()=>[document.scrollingElement,...document.querySelectorAll('[role="main"],div')].find(e=>e&&e.scrollHeight>e.clientHeight+200&&/auto|scroll|visible/.test(getComputedStyle(e).overflowY)&&e.clientHeight>300)||document.scrollingElement;
 // Goes on to the end of the profile: many reels can come before the first post. Stops when the page no longer moves or grows, after about a minute, or when enough was found.
 let still=0,spot='',end=false;const until=Date.now()+75000;
 while(Date.now()<until&&map.size<60&&!(map.size&&stale>=10)){const before=map.size;if(kind==='post')await wake();read();stale=map.size===before?stale+1:0;try{onProgress&&onProgress(map.size);}catch{}
  const s=scroller();s.scrollBy(0,Math.max(700,innerHeight));window.scrollBy(0,Math.max(700,innerHeight));await sleep(900);
  const now=[s.scrollTop,scrollY,s.scrollHeight,document.scrollingElement.scrollHeight].map(Math.round).join();still=now===spot?still+1:0;spot=now;if(still>=5){end=true;break;}}
 read();
 const links=[...document.querySelectorAll('a[href]')].filter(a=>S.postURL(a.href));
 return{items:[...map.values()].map(({photo,...i})=>i).slice(0,60),diag:{end,postLinks:links.length,path:location.pathname,...(kind==='post'?{cards,woken,byOthers:others.size,reels:asReel.size,linkShapes:[...shapes].slice(0,12)}:{})}};
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.action!=='listItems'||s.id!==chrome.runtime.id||s.tab)return;
 listItems(m.kind==='reel'?'reel':'post',n=>{try{chrome.runtime.sendMessage({action:'gpProgress',n,key:'gpItemsLoad'});}catch{}}).then(r=>reply(r),e=>reply({error:e.message}));return true;
});

/* ---------- the groups the person belongs to ---------- */
const GENERIC=/^(groups?|see all|create (new )?group|discover|your groups|your feed|joined|manage|notifications?|more|see more|join|\d+)$/i;
// Groups you only asked to join (or were invited to) are listed on the same page under their own heading, with a "Cancel request" button. They are not yours yet.
const NOT_MINE=/pending|request|invit|suggested/i,MINE=/joined|you manage|your groups/i;
const waiting=(a,id)=>{for(let p=a.parentElement,i=0;p&&i<8;p=p.parentElement,i++){if([...p.querySelectorAll('a[href*="/groups/"]')].some(l=>{const u=S.groupURL(l.href);return u&&new URL(u).pathname.split('/')[2]!==id;}))return false;if([...p.querySelectorAll('[role="button"],button')].some(b=>/^(cancel request|request sent|requested|pending)$/i.test(D.text(b))))return true;}return false;};
function readGroups(map,out){
 let skip=false;
 for(const a of document.querySelectorAll('h1,h2,h3,[role="heading"],a[href*="/groups/"]')){
  if(!a.matches('a')){if(!a.closest('a')&&!a.querySelector('a[href*="/groups/"]')){const t=norm(a.innerText||'');if(MINE.test(t))skip=false;else if(NOT_MINE.test(t))skip=true;}continue;}
  const u=S.groupURL(a.href);if(!u)continue;const id=new URL(u).pathname.split('/')[2];if(skip||waiting(a,id)){out.add(id);continue;}if(map.has(id))continue;
  const lines=String(a.innerText||a.getAttribute('aria-label')||'').split('\n').map(norm).filter(Boolean);const name=lines.find(l=>!GENERIC.test(l)&&l.length>1&&l.length<=120);
  if(name)map.set(id,{id,name});
 }
}
async function listGroups(onProgress){
 const map=new Map(),out=new Set();let stale=0;
 const scroller=()=>[document.scrollingElement,...document.querySelectorAll('[role="main"],div')].find(e=>e&&e.scrollHeight>e.clientHeight+200&&/auto|scroll|visible/.test(getComputedStyle(e).overflowY)&&e.clientHeight>300)||document.scrollingElement;
 for(let i=0;i<40&&stale<4;i++){const before=map.size;readGroups(map,out);stale=map.size===before?stale+1:0;try{onProgress&&onProgress(map.size);}catch{}const sc=scroller();sc.scrollBy(0,Math.max(700,innerHeight));window.scrollBy(0,Math.max(700,innerHeight));await sleep(900);}
 readGroups(map,out);for(const id of out)map.delete(id);
 const links=[...document.querySelectorAll('a[href*="/groups/"]')];
 return{groups:[...map.values()].slice(0,300),diag:{groupLinks:links.length,notJoined:out.size,sample:links.slice(0,6).map(a=>(a.getAttribute('href')||'').replace(/^https?:\/\/[^/]+/,'').slice(0,60)),path:location.pathname}};
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.action!=='listGroups'||s.id!==chrome.runtime.id||s.tab)return;
 if(!/\/groups\/(joins|feed)?\/?$/.test(location.pathname)&&!/\/groups\/joins/.test(location.pathname)){reply({error:'Open facebook.com/groups/joins first.'});return;}
 listGroups(n=>{try{chrome.runtime.sendMessage({action:'gpProgress',n});}catch{}}).then(r=>reply(r),e=>reply({error:e.message}));return true;
});

globalThis.AuroraGroupPost={wakeLinks,outside,run(s,c,H){return s.kind==='grules'?rules(s,c,H):s.kind==='sharepair'?sharePair(s,c,H):post(s,c,H);},readRules,typeOnce,launcher,composer,state,hasPreview};
})();
