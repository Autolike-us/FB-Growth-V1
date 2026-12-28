/* Aurora Facebook Studio — TESTER BUILD ONLY (added by `npm run package:tester`, never in the store or customer zip).
   A panel on facebook.com itself, so a browser agent that cannot open the dashboard or the toolbar popup can still run previews and read the results.
   It is preview only: background.js refuses every live task while this file is in the manifest. */
(async()=>{
if(window.top!==window||document.getElementById('aurora-tester'))return;
const get=k=>chrome.storage.local.get(k),set=o=>chrome.storage.local.set(o);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const host=document.createElement('div');host.id='aurora-tester';host.style.cssText='all:initial;position:fixed;left:12px;top:70px;z-index:2147483646';
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
.p{font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#17152a;background:#fff;border:2px solid #1877f2;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.25);width:350px;max-height:calc(100vh - 100px);overflow:auto;padding:10px;box-sizing:border-box}
h1{font-size:14px;margin:0 0 4px}h2{font-size:13px;margin:12px 0 4px;border-top:1px solid #ddd;padding-top:8px}label{display:block;font-weight:600;margin:6px 0 2px}label.c{font-weight:400}
select,input,textarea{width:100%;box-sizing:border-box;font:inherit;padding:4px;color:inherit;background:#fff;border:1px solid #999}input[type=checkbox]{width:auto}
button{font:inherit;cursor:pointer;border:1px solid #999;background:#f4f4f4;color:inherit;border-radius:8px;padding:5px 9px;margin:6px 4px 0 0}button.go{background:#1877f2;color:#fff;border-color:#1877f2}button:disabled{opacity:.45}
.s{margin-top:8px;padding:6px;background:#eef4ff;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere}.list{max-height:150px;overflow:auto;border:1px solid #ccc;padding:4px;margin-top:6px}[hidden]{display:none!important}.min{float:right;margin:0;padding:0 7px}
</style><div class="p"><button class="min" id="min" title="Make the panel small">–</button><h1>Aurora Facebook — TEST PANEL</h1><div id="body">
<div>Version <b id="ver"></b>. Preview only: this build cannot post, react, follow, comment, join or share.</div>
<div class="s" id="status">Ready.</div>
<button id="pause">Pause</button><button id="resume">Resume</button><button id="skip">Skip this target</button><button id="stop">Stop</button>
<h2>A · Task preview</h2>
<label for="action">Action</label><select id="action"><option value="like">React to posts</option><option value="follow">Follow</option><option value="unfollow">Unfollow</option><option value="comment">Comment on posts</option><option value="friend">Send friend requests</option><option value="join">Join groups</option><option value="share">Share posts</option></select>
<label for="mode">Find targets from</label><select id="mode"><option value="users">Pages / profiles</option><option value="groups">Groups</option><option value="home">Your home feed</option><option value="hashtag">A hashtag</option><option value="posts">Direct post links</option><option value="reels">Direct reel / video links</option></select>
<label for="target">Target (one per line)</label><textarea id="target" rows="2"></textarea>
<label for="comment">Comment text (only for Comment)</label><textarea id="comment" rows="2"></textarea>
<label class="c"><input type="checkbox" id="commentMany"> Different comment on each post (one per line)</label>
<label for="perUser">Posts per target (not used for the home feed)</label><input id="perUser" type="number" min="1" max="10" value="3">
<label for="limit">Task action limit</label><input id="limit" type="number" min="1" max="20" value="3">
<label for="maxAge">Skip posts older than … days (0 = off)</label><input id="maxAge" type="number" min="0" value="0">
<label for="never">Never touch (link, username or full name, one per line)</label><textarea id="never" rows="2"></textarea>
<button class="go" id="startTask">▶ Start task preview</button>
<h2>B · Groups</h2>
<button id="loadGroups">Load my groups</button> <span id="gn"></span>
<div class="list" id="groups" hidden></div>
<label for="text">Post text / caption</label><textarea id="text" rows="2"></textarea>
<button id="rules">Check rules</button><button class="go" id="post">▶ Preview post to groups</button><button id="multi">▶ Preview several groups in one post</button>
<h2>C · Share to groups</h2>
<button id="loadReels">Load my reels</button><button id="loadPosts">Load my posts</button><button id="readItems">Read names and audience (ticked items)</button> <span id="in"></span>
<div class="list" id="items" hidden></div>
<label for="links">Or paste reel / post links (one per line)</label><textarea id="links" rows="2"></textarea>
<button class="go" id="share">▶ Preview share to groups</button>
<h2>D · My posts, comments and groups</h2>
<label for="page">My Page (empty = my own profile)</label><input id="page">
<button id="replies">Reply helper: read my comments</button><button id="best">Read my best posts</button>
<div>For the ticked groups in B:</div><button id="status2">Status of my posts</button>
<label for="words">Customer finder: words (commas)</label><input id="words" value="looking for, recommend, need a, busco, necesito, alguien, algún, recomiendan, dónde consigo"><button id="finder">Look in the ticked groups</button><button id="ownStop">Stop reading</button>
<h2>E · Results</h2>
<div class="s" id="results">No run yet.</div>
<button id="health">Check Facebook</button><button id="labels">List button names (for languages)</button><button id="showBtn">Show the Aurora button again</button><button id="refresh">Update debug report</button>
<label for="report">Debug report (copy this into your report)</label><textarea id="report" rows="6" readonly></textarea>
</div></div>`;
document.documentElement.append(host);
const $=id=>root.getElementById(id);
// Facebook changes page during a run, so the form is remembered and put back on the next page.
const FIELDS=['action','mode','target','comment','commentMany','perUser','limit','text','links','maxAge','never','page','words'];
const T={...{form:{},groups:[],items:[],min:false},...((await get('testerState')).testerState||{})};
for(const k of FIELDS)if(k in T.form){if($(k).type==='checkbox')$(k).checked=T.form[k];else $(k).value=T.form[k];}
const keep=()=>{for(const k of FIELDS)T.form[k]=$(k).type==='checkbox'?$(k).checked:$(k).value;return set({testerState:T});};
root.addEventListener('input',keep);root.addEventListener('change',keep);
for(const t of ['keydown','keyup','keypress'])host.addEventListener(t,e=>e.stopPropagation()); // Facebook's keyboard shortcuts must not react to typing here
$('ver').textContent=chrome.runtime.getManifest().version;
let note='';
async function send(m){note='';try{const r=await chrome.runtime.sendMessage(m);if(!r?.ok)note='REFUSED: '+(r?.error||'no answer');}catch(e){note='ERROR: '+e.message+' (refresh the page)';}paint();}
const start=config=>keep().then(()=>set({neverList:{friends:$('never').value}})).then(()=>send({action:'tester:start',config:{...config,dry:true}}));
$('min').onclick=()=>{T.min=!T.min;keep();size();};const size=()=>{$('body').hidden=T.min;$('min').textContent=T.min?'+':'–';};size();
$('startTask').onclick=()=>start({action:$('action').value,reaction:'👍 Like',mode:$('mode').value,target:$('target').value,comment:$('comment').value,commentMany:$('commentMany').checked,perUser:+$('perUser').value,limit:+$('limit').value,delay:5,dailyCap:0,exclude:'',maxAge:+$('maxAge').value||0});
const own=(kind,x={})=>keep().then(()=>send({action:'tester:own',kind,...x}));$('replies').onclick=()=>own('replies',{count:3,page:$('page').value});$('best').onclick=()=>own('report',{count:30,page:$('page').value});$('status2').onclick=()=>own('status',{groups:chosen()});$('finder').onclick=()=>own('finder',{groups:chosen(),words:$('words').value,count:10});$('ownStop').onclick=()=>send({action:'tester:ownStop'});
let groups=[],items=[];
const chosen=()=>groups.filter(g=>T.groups.includes(g.id));
const groupTask=extra=>{if(!chosen().length){note='REFUSED: tick at least one group first.';return paint();}return start({mode:'groups',postMode:'assist',groupList:chosen(),delay:5,dailyCap:0,...extra});};
$('rules').onclick=()=>groupTask({action:'post',postText:'Rules check',ignoreRules:false});
$('post').onclick=()=>groupTask({action:'post',postText:$('text').value,ignoreRules:false});
$('multi').onclick=()=>groupTask({action:'post',postHow:'multi',batchSize:9,postText:$('text').value});
$('share').onclick=()=>groupTask({action:'shareg',postText:$('text').value,ignoreRules:false,items:[...items.filter(i=>T.items.includes(i.url)),...$('links').value.split(/\s+/).filter(Boolean).map(url=>({url}))]});
$('loadGroups').onclick=()=>send({action:'tester:listGroups'});
$('health').onclick=()=>send({action:'tester:health'});
$('readItems').onclick=()=>{if(!T.items.length){note='REFUSED: tick at least one reel or post first.';return paint();}return send({action:'tester:readItems',urls:T.items});};
$('labels').onclick=()=>{const D=globalThis.AuroraDOM,out=new Set();for(const e of document.querySelectorAll('[role="button"],button,[role="menuitem"],[role="textbox"],[aria-placeholder]')){if(!D.visible(e))continue;const t=String(e.getAttribute('aria-label')||e.getAttribute('aria-placeholder')||e.innerText||'').replace(/\s+/g,' ').trim();if(t&&t.length<120)out.add(t);}$('report').value='PAGE '+location.pathname+'\nLANGUAGE '+document.documentElement.lang+'\n'+[...out].slice(0,120).join('\n');};
$('loadReels').onclick=()=>send({action:'tester:listItems',kind:'reel'});
$('loadPosts').onclick=()=>send({action:'tester:listItems',kind:'post'});
for(const [id,a] of [['pause','pause'],['resume','resume'],['stop','stop'],['skip','skipTarget']])$(id).onclick=()=>send({action:'tester:'+a});
$('showBtn').onclick=()=>set({panelHidden:false});
const report=async()=>{$('report').value=await globalThis.AuroraReport.build(120);};$('refresh').onclick=report;
$('groups').onchange=e=>{const id=e.target.dataset.id;T.groups=T.groups.filter(x=>x!==id);if(e.target.checked)T.groups.push(id);keep();};
$('items').onchange=e=>{const u=e.target.dataset.id;T.items=T.items.filter(x=>x!==u);if(e.target.checked)T.items.push(u);keep();};
let drawn='';
async function paint(){
 const x=await get(['job','history','gpLoad','gpItemsLoad','gpFlags','health','gpItemInfo','gpInfoLoad','own','inbox','report','groupStatus','leads']),job=x.job,st=job?.status,c=job?.config||{};
 $('status').textContent=(note?note+'\n':'')+(job?`STATUS: ${st.toUpperCase()}\nTASK: ${c.action} · ${c.mode} · preview\nDONE: ${job.done||0}/${c.limit}   SKIPPED: ${job.skipped||0}   LEFT: ${st==='completed'?0:job.queue?.length||0}\nMESSAGE: ${job.message}`:'Ready. No task has run yet.');
 $('pause').disabled=st!=='running';$('resume').disabled=$('skip').disabled=st!=='paused';$('stop').disabled=!['running','paused'].includes(st);
 const say=l=>!l?'':l.state==='running'?`Loading… ${l.n||0} found`:l.state==='done'?`Loaded ${l.n}`:'FAILED: '+l.error;
 $('gn').textContent=say(x.gpLoad);$('in').textContent=x.gpItemsLoad?(x.gpItemsLoad.kind==='reel'?'Reels: ':'Posts: ')+say(x.gpItemsLoad)+(x.gpItemsLoad.reels?`. ${x.gpItemsLoad.reels} reels are not in this list: press “Load my reels”.`:''):'';
 groups=x.gpLoad?.groups||[];items=x.gpItemsLoad?.items||[];
 const flag=g=>{const f=x.gpFlags?.[g.id];return !f?' [not checked]':(f.approval?' [admin approval]':'')+(f.promoBan?' [bans promotion: '+(f.rule||'')+']':'')+(f.waiting?' [your post is waiting]':'')+(f.rulesRead&&!f.approval&&!f.promoBan?' [rules read]':'');};
 const row=(id,on,label)=>`<label class="c"><input type="checkbox" data-id="${esc(id)}" ${on?'checked':''}> ${esc(label)}</label>`;
 const about=v=>{const i=x.gpItemInfo?.[AuroraSelectors.pageKey(v.url)];return i?`${i.title||v.title} [${i.date||'no date'}] [audience: ${i.audience||'unknown'}]`:v.title;};
 const g=groups.map(v=>row(v.id,T.groups.includes(v.id),v.name+flag(v))).join(''),i=items.map(v=>row(v.url,T.items.includes(v.url),v.kind.toUpperCase()+' '+about(v))).join('');
 if(g+i!==drawn){drawn=g+i;$('groups').innerHTML=g;$('items').innerHTML=i;$('groups').hidden=!g;$('items').hidden=!i;}
 const o=x.own,title={replies:'REPLY HELPER',report:'MY POSTS',status:'GROUP RESULTS',finder:'CUSTOMER FINDER'}[o?.kind],date=v=>v?AuroraFacts.day(v):'no date';
 if(o&&Date.now()-o.time<36e5&&o.time>(job?.startedAt||0)&&o.time>(x.health?.time||0)){$('status').textContent=`${title}: ${o.state==='running'?'RUNNING':o.text==='Stopped.'?'STOPPED':o.bad?'FAILED':'DONE'}\n${o.text}\n\n`+$('status').textContent;if(o.bad)$('results').textContent='FAILED: '+o.text;else if(o.state==='done')$('results').textContent=(o.kind==='replies'?Object.values(x.inbox||{}).filter(c=>!c.done).slice(-40).map((c,n)=>`${n+1}. ${c.who} on “${c.post}”: “${c.text}”\n   → ${AuroraReplies.suggest(c.text).text}`):o.kind==='report'?[...(x.report?.rows||[])].sort((a,b)=>(b.likes||0)+b.comments+b.shares-(a.likes||0)-a.comments-a.shares).map((r,n)=>`${n+1}. ${r.text||'Post without text'} · ${date(r.time)} · reactions ${r.likes??'?'} · comments ${r.comments} · shares ${r.shares}`):o.kind==='status'?Object.values(x.groupStatus||{}).flatMap(g=>[`${g.name} (${g.read} of 4 lists read)`,...g.rows.map(r=>`   ${r.state.toUpperCase()} · ${r.text||'(no text)'} · ${date(r.time)}${r.state==='published'?` · reactions ${r.likes??'?'} · comments ${r.comments}`:''}`)]):Object.values(x.leads||{}).slice(-40).map((r,n)=>`${n+1}. ${r.who||'?'} in ${r.group} · ${date(r.time)}: “${r.text}”`)).join('\n')||'Nothing found.';}
 else if(x.health&&(!job||x.health.time>(job.startedAt||0))){$('status').textContent='FACEBOOK CHECK: '+x.health.state.toUpperCase()+(x.health.state==='running'?'':x.health.rows.some(r=>!r.ok)?' · PROBLEM':' · all OK')+'\n\n'+$('status').textContent;$('results').textContent='FACEBOOK CHECK: '+x.health.state+'\n'+x.health.rows.map(r=>(r.ok?'WORKING ':'PROBLEM ')+r.name+(r.detail?' · '+r.detail:'')).join('\n');}
 else if(job){const since=(x.history||[]).filter(h=>h.time>=(job.startedAt||0)).slice(-25);$('results').textContent=since.map((h,n)=>`${n+1}. ${h.message}`).join('\n')||'Working…';if(st==='completed'&&job.items?.length)$('results').textContent+='\nLIST TO APPROVE: '+job.items.length+(job.items.length===1?' line':' lines')+(job.items.some(i=>!i.url)?' ('+job.items.filter(i=>!i.url).length+' without a direct link)':'');}
}
chrome.storage.onChanged.addListener((ch,a)=>{if(a!=='local')return;if(ch.own||ch.health||ch.gpItemInfo||ch.job||ch.gpLoad||ch.gpItemsLoad||ch.gpFlags||ch.history)paint();if(ch.job&&['paused','completed','stopped'].includes(ch.job.newValue?.status))report();});
paint();report();
})();
