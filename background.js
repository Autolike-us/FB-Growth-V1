importScripts('selectors.js','engine.js','facts.js','guard.js','license-config.js','license.js');
const base='https://www.facebook.com/';
let busy=false;
// Tester build only (tester/tester.js is in the manifest): a panel on facebook.com drives previews, and live tasks are refused everywhere.
const TESTER=(()=>{try{return (chrome.runtime.getManifest().content_scripts||[]).some(c=>(c.js||[]).includes('tester/tester.js'));}catch{return false;}})();
const LIVE_OFF='This is the test build: preview only. Live tasks are switched off.';
// Errors raised before any click is sent; safe to retry while Facebook finishes rendering.
const RETRYABLE=/did not render this page|No posts appeared|Post content did not render/;
// Pauses that need a person (not a one-click Resume).
const NEEDS_HUMAN=/captcha|verify|verification|restricted|Sign in|Daily cap|interrupted|restarted|unknown/i;
const HISTORY_MAX=5000,RECEIPT_MAX_AGE=90*864e5,LOG_MAX=1500;
const BADGE={running:['ON','#1fae7c'],paused:['!','#1877f2'],completed:['✓','#7b5cf0']};
function badge(job){const b=BADGE[job?.status];chrome.action.setBadgeText({text:b?b[0]:''});if(b)chrome.action.setBadgeBackgroundColor({color:b[1]});}
const save=job=>{badge(job);return chrome.storage.local.set({job});};
chrome.storage.local.get('job').then(({job})=>badge(job));

// Debug log: a rolling record of what Aurora did and what the page looked like when something went wrong (see report.js).
let logChain=Promise.resolve();
function dlog(level,msg,data){
 const e={t:Date.now(),l:level,m:String(msg).slice(0,600)};if(data!==undefined&&data!=='')e.d=String(typeof data==='string'?data:JSON.stringify(data)).slice(0,2500);
 logChain=logChain.then(async()=>{const {debugLog=[]}=await chrome.storage.local.get('debugLog');debugLog.push(e);await chrome.storage.local.set({debugLog:debugLog.slice(-LOG_MAX)});}).catch(()=>{});
 return logChain;
}
const short=u=>{try{const x=new URL(u),q=new URLSearchParams();for(const k of ['story_fbid','fbid','id','v'])if(x.searchParams.has(k))q.set(k,x.searchParams.get(k));return x.origin+x.pathname+(q.size?'?'+q:'');}catch{return String(u||'').split('?')[0];}};
const ctx=r=>[r?.trace?.length?'page trace: '+r.trace.join(' | '):'',r?.stack?'page error stack:\n'+r.stack:'',r?.diag||''].filter(Boolean).join('\n');
globalThis.addEventListener?.('unhandledrejection',e=>dlog('error','Unhandled error in background',String(e.reason?.stack||e.reason).split('\n').slice(0,5).join('\n')));

// One status notification that is replaced, never stacked.
const NOTE='aurora-status';
async function notify(title,message,{resume=false}={}){
 const o={type:'basic',iconUrl:'icons/icon128.png',title,message:String(message||'').slice(0,250),priority:2,requireInteraction:true};
 try{await chrome.notifications.create(NOTE,resume?{...o,buttons:[{title:'Resume'},{title:'Open studio'}]}:o);}
 catch{try{await chrome.notifications.create(NOTE,o);}catch{}}
}
async function openStudio(){const url=chrome.runtime.getURL('dashboard.html');const [t]=await chrome.tabs.query({url});if(t){await chrome.tabs.update(t.id,{active:true});await chrome.windows.update(t.windowId,{focused:true});}else await chrome.tabs.create({url});}
chrome.notifications.onClicked.addListener(async id=>{chrome.notifications.clear(id);await openStudio();});
chrome.notifications.onButtonClicked.addListener(async(id,index)=>{chrome.notifications.clear(id);if(index===0){try{await dlog('info','Resume pressed on the Chrome notification');await resumeTask();}catch{await openStudio();}}else await openStudio();});

async function log(message,url){const {history=[]}=await chrome.storage.local.get('history');history.push({time:Date.now(),message,url});await chrome.storage.local.set({history:history.slice(-HISTORY_MAX)});}
let wakeTimer=null;
async function schedule(job){const delay=Math.max(1000,(job.nextAt||0)-Date.now());await chrome.alarms.create('step',{when:Date.now()+delay});clearTimeout(wakeTimer);if(delay<30000)wakeTimer=setTimeout(()=>tick(),delay);}

// Wait after each counted action (like/follow/comment, or a preview of one): never shorter than the user's setting, plus 0-40% random extra so the rhythm is not mechanical.
const pause=job=>Math.round(job.config.delay*1000*(1+Math.random()*0.4));
// Short, natural pause used after reading a profile or skipping a post (nothing was sent), so the first action starts quickly.
const quick=()=>Math.round((4+Math.random()*5)*1000);

// Optional daily cap on live actions (0 = off).
const today=()=>new Date().toDateString();
// Group posts and shares have their own daily limit, so a day of likes never uses it up (and the other way round).
const isGroup=job=>['post','shareg'].includes(job.config?.action);
async function dailyCount(job){const {daily}=await chrome.storage.local.get('daily');if(daily?.day!==today())return 0;const g=daily.groups||0;return isGroup(job)?g:daily.count-g;}
async function bumpDaily(job){const {daily}=await chrome.storage.local.get('daily'),d=daily?.day===today()?daily:{count:0};await chrome.storage.local.set({daily:{day:today(),count:d.count+1,groups:(d.groups||0)+(isGroup(job)?1:0)}});}

// Bring the task tab to the front so a captcha can be solved right away.
async function focusTab(job){try{await chrome.tabs.update(job.tabId,{active:true});const t=await chrome.tabs.get(job.tabId);await chrome.windows.update(t.windowId,{focused:true,drawAttention:true});}catch{}}
// Live mode is remembered in the studio form until the task is done; then the next form opens in Preview again.
async function draftToPreview(){try{const {draft}=await chrome.storage.local.get('draft');if(draft&&draft.dry===false)await chrome.storage.local.set({draft:{...draft,dry:true}});}catch{}}
// Per-target progress for the studio's Live session card.
function closeStep(job,step,r){(job.finished??=[]).push({label:step.label||short(step.url),state:step.kind==='feed'?((step.count||0)>0?'done':'skipped'):(r&&(r.performed||r.preview)?'done':'skipped'),n:step.count||0});if(job.finished.length>200)job.finished.shift();}
async function finish(job){
 job.status='completed';if(!job.config.dry)await draftToPreview();job.message=`Session complete: ${job.done||0} ${job.config.dry?'previewed':'actions confirmed'}, ${job.skipped||0} skipped.`;
 await save(job);await log(job.message);await dlog('info','Task finished: '+job.message);await chrome.alarms.clear('step');await notify('Aurora finished ✓',job.message);
}
// Send a step to the task tab; if the content script is missing (extension reloaded, tab opened earlier), attach it once and retry.
async function sendStep(job,step){
 const msg={action:'step',step,config:step.act?{...job.config,action:step.act,...(step.comment?{comment:step.comment,commentMany:false}:{})}:job.config,jobId:job.id,seen:job.seen||[]};
 try{return await chrome.tabs.sendMessage(job.tabId,msg);}
 catch(err){
  await dlog('warn','Page script not reachable, re-attaching it',String(err?.message||err));
  try{await chrome.scripting.executeScript({target:{tabId:job.tabId},files:PAGE_FILES});return await chrome.tabs.sendMessage(job.tabId,msg);}
  catch(err2){throw Error('Facebook content script is unavailable. Refresh the task tab and resume.'+(err2?.message?' ('+String(err2.message).slice(0,120)+')':''));}
 }
}
async function tick(){
 if(busy)return;busy=true;
 try{
  const {job}=await chrome.storage.local.get('job');if(job?.status!=='running')return;
  if(!job.queue.length||(job.done||0)>=job.config.limit){await finish(job);return;}
  if(TESTER&&job.config.dry===false)throw Error(LIVE_OFF);
 if(job.config.dry===false){const lic=await AuroraLicense.check();if(!lic.allowed)throw Error('License: '+lic.message);}
  if(job.inFlight)throw Error('The last action was interrupted and its outcome is unknown. Check Facebook manually, stop this task, and create a new task for remaining targets.');
  if(Date.now()<(job.nextAt||0)){await schedule(job);return;}
  job.config.never=await neverSet();const step=job.queue[0];let tab;try{tab=await chrome.tabs.get(job.tabId);}catch{throw Error('The task tab was closed. Resume to open a new tab.');}
  if(tab.status!=='complete'){job.nextAt=Date.now()+2000;await save(job);await schedule(job);return;}
  if(/\/checkpoint(?:[/?]|$)/.test(tab.url||''))throw Error('Facebook requested a security check. Aurora stopped the task. Complete it yourself in the Facebook tab.');
  if(/\/(?:login|recover)(?:[/?]|$)/.test(tab.url||''))throw Error('Sign in or complete verification on Facebook, then resume.');
  // A page opened by numeric ID (profile.php?id=…) is often redirected by Facebook to its username. Follow that redirect instead of stopping.
  if(job.navigation?.target===step.url&&job.navigation.attempts>=2&&['account','feed'].includes(step.kind)){const landed=AuroraSelectors.profileURL(tab.url);if(landed&&AuroraSelectors.profileURL(step.url)&&AuroraSelectors.pageKey(landed)!==AuroraSelectors.pageKey(step.url)){await dlog('info','Facebook redirected '+short(step.url)+' to '+short(landed)+'; continuing there');step.url=landed;job.navigation=null;}}
  if(AuroraSelectors.pageKey(tab.url)!==AuroraSelectors.pageKey(step.url)){
   // The rules page of a group is optional: if Facebook sends us elsewhere, carry on without it.
   if(step.kind==='grules'&&job.navigation?.target===step.url&&job.navigation.attempts>=2){job.queue.shift();job.navigation=null;job.message='Could not open the rules of '+(step.label||'a group')+'; continuing.';await save(job);await dlog('warn','Rules page not reachable for '+short(step.url)+'; skipped the rules check');job.nextAt=Date.now()+1000;await save(job);await schedule(job);return;}
   if(job.navigation?.target===step.url&&job.navigation.attempts>=2)throw Error('Facebook redirected away from this target. Check the task tab and resume; Aurora stopped retrying the URL.');
   job.navigation={target:step.url,attempts:job.navigation?.target===step.url?job.navigation.attempts+1:1};job.message='Opening '+step.url;job.nextAt=Date.now()+2000;await save(job);await dlog('info','Opening '+short(step.url)+(job.navigation.attempts>1?` (attempt ${job.navigation.attempts})`:''));await chrome.tabs.update(job.tabId,{url:step.url,active:true});await schedule(job);return;
  }

  const action=['account','engage','feed','gpost','mpost','sharepair'].includes(step.kind)&&!job.config.dry;
  if(action){
   // Group posts keep their own limit; everything else also follows slow start.
   const n=step.kind==='mpost'?(step.gids||[]).length:1,c=isGroup(job)?{cap:job.config.dailyCap}:await AuroraGuard.cap(job.config.dailyCap);
   if(c.cap&&await dailyCount(job)+n>c.cap)throw Error(isGroup(job)?`Daily cap reached (${c.cap} actions today). Resume tomorrow or raise the cap in the studio.`:AuroraGuard.full(c));
  }
  job.navigation=null;job.message='Reading Facebook: '+step.kind;await save(job);
  if(action){job.inFlight=true;await save(job);}
  await dlog('info',`Step ${step.kind} ${short(step.url)}${job.config.dry?' [preview]':''}`);
  const r=await sendStep(job,step);
  const latest=(await chrome.storage.local.get('job')).job;if(latest?.id!==job.id)return;const interrupted=latest.status!=='running';if(interrupted){job.status=latest.status;job.message=latest.message;}
  job.inFlight=false;await save(job);
  // Paused or stopped while this step was finishing: keep that state and its message; never schedule a retry.
  if(interrupted&&(!r||r.error||r.wait)){if(r?.error){await dlog('info','The step ended after you paused or stopped: '+r.error);if(!/^Task stopped or paused/.test(r.error)){job.message+=' '+r.error;await save(job);}}return;}
  if(r?.error&&RETRYABLE.test(r.error)&&(job.retries||0)<3){job.retries=(job.retries||0)+1;job.message=`Facebook was still loading (${r.error}) Retrying ${job.retries}/3…`;job.nextAt=Date.now()+8000;await save(job);await dlog('warn',`Retry ${job.retries}/3 after: ${r.error}`,ctx(r));await schedule(job);return;}
  if(r?.error&&action&&/outcome is unknown|result is unknown|could not be confirmed|will not (?:post|share) it again/.test(r.error))await record(job,step,null,'sent, not confirmed');
  if(r?.error){await dlog('error','Step failed: '+r.error,ctx(r));throw Error(r.error);}if(!r)throw Error('Facebook returned no result.');
  job.retries=0;
  if(r.wait){job.message=r.wait;job.nextAt=Date.now()+3000;await save(job);await schedule(job);return;}
  let more=[];
  if(step.kind==='feed'){
   // perUser counts posts actually reacted to/commented on; already-handled posts are skipped without using up the quota (bounded by a generous look-at cap).
   // A post that could not be handled is skipped; three in a row means something systematic, so pause with the reason instead of grinding on.
   if(r.failed){job.failStreak=(job.failStreak||0)+1;if(job.failStreak>=3)throw Error('Three posts in a row could not be handled. Last reason: '+String(r.message||'').replace(/^Skipped: /,''));}else if(r.key)job.failStreak=0;
   if(r.key)(job.seen??=[]).push(r.key);if(r.alias&&r.alias!==r.key)job.seen.push(r.alias);if(r.key)step.examined=(step.examined||0)+1;if(r.performed||r.preview)step.count=(step.count||0)+1;
   // Pages and groups show new posts first: several old ones in a row mean that the rest is older.
   if(r.key)step.old=r.old?(step.old||0)+1:0;if((step.old||0)>=6&&!['home','hashtag'].includes(job.config.mode))r.end=true;
   // Dates that cannot be read say nothing about the next post: do not scroll on for weeks.
   if(r.nodate){step.undated=(step.undated||0)+1;if(step.undated>=5){r.end=true;r.message+=' Stopped here: 5 dates could not be read.';}}else if(r.old||r.performed||r.preview)step.undated=0;
   if(r.end||(step.count||0)>=job.config.perUser||(step.examined||0)>=job.config.perUser*10+20){job.queue.shift();closeStep(job,step,r);}}
  else{job.queue.shift();if(!['posts','grules'].includes(step.kind))closeStep(job,step,r);more=AuroraEngine.expand(job,step,r);job.queue.unshift(...more);}
  let gap=quick();
  if(step.kind==='posts')job.message=`Discovered ${more.length} ${step.kind==='posts'?'posts':'profiles'}. ${r.note||''}`;
  else{if(r.performed||r.preview){const inc=Math.max(1,Math.min(9,r.count||1));gap=pause(job);job.done=(job.done||0)+inc;if(r.performed){await record(job,step,r,/could not (?:be )?confirm/.test(r.message||'')?'sent, not confirmed':'done');job.counts[job.config.action]=(job.counts[job.config.action]||0)+inc;for(let i=0;i<inc;i++)await bumpDaily(job);if(!isGroup(job))await AuroraGuard.mark();}else{job.previewed+=inc;AuroraGuard.collect(job,r);}}else if(step.kind!=='grules'&&(step.kind!=='feed'||r.key))job.skipped++;job.liked=job.counts.like;job.message=r.message;}
  await log(job.message,r.url||step.url);await dlog('info','→ '+job.message,/^Skipped|could not confirm/.test(job.message||'')?ctx(r):r.shape?'header: '+r.shape:undefined);
  if(interrupted){job.message=latest.message+' Last result: '+job.message;await save(job);return;}
  if(!job.queue.length||(job.done||0)>=job.config.limit){await finish(job);return;}
  job.nextAt=Date.now()+gap;await save(job);await schedule(job);
 }catch(e){
  const {job}=await chrome.storage.local.get('job'),kind=AuroraGuard.alarm(e.message);if(kind)await AuroraGuard.hold(kind);
  if(job?.status==='running'){
   // A captcha, a security check or a restriction ends the task for good; anything else pauses it.
   job.status=kind?'stopped':'paused';job.message=e.message;await save(job);await chrome.alarms.clear('step');await log(e.message);if(kind){if(!job.config.dry)await draftToPreview();await focusTab(job);}
   await dlog('error',(kind?'Stopped: ':'Paused: ')+e.message,String(e.stack||'').split('\n').slice(0,4).join('\n'));
   if(kind)await notify('Aurora stopped to protect your account',e.message+' Live tasks stay off for 24 hours.');
   else await notify('Aurora paused — needs you',e.message+(NEEDS_HUMAN.test(e.message)?' Open Aurora to review.':' Press Resume to continue.'),{resume:!NEEDS_HUMAN.test(e.message)});
  }}
 finally{busy=false;}
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='step')tick();});
// Reuses the site tab you already have open (most recently used first) so no extra tab appears; opens a new one only when there is none.
async function taskTab(url,own){
 if(own!=null)return chrome.tabs.update(own,{url,active:true});
 try{const tabs=(await chrome.tabs.query({url:base+'*'})).filter(t=>t.id!=null).sort((a,b)=>(b.active?1:0)-(a.active?1:0)||(b.lastAccessed||0)-(a.lastAccessed||0));
  if(tabs[0]){const t=await chrome.tabs.update(tabs[0].id,{url,active:true});await dlog('info','Using your open tab');return t||tabs[0];}}catch{}
 return chrome.tabs.create({url});
}
async function resumeTask(){
 const {job}=await chrome.storage.local.get('job');if(!job)throw Error('Create a task first.');
 if(job.config?.dry===false){await AuroraGuard.check();const lic=await AuroraLicense.check();if(!lic.allowed)throw Error(lic.message);}
 if(busy)throw Error('A step is still finishing. Wait for its result before resuming.');
 if(job.inFlight)throw Error('Interrupted action: check Facebook manually, then stop this task and create a new task for remaining targets.');
 if(job.version!==4)throw Error('Stop the old-version task and create a new task.');if(job.status!=='paused')throw Error('Only paused tasks can resume.');
 try{await chrome.tabs.get(job.tabId);}catch{job.tabId=(await chrome.tabs.create({url:job.queue[0]?.url||base})).id;}
 job.status='running';job.navigation=null;job.retries=0;job.nextAt=Date.now()+1000;job.message='Resumed.';
 await save(job);await schedule(job);await dlog('info','Resumed');return{ok:true,message:job.message};
}
// Native input is restricted to the currently running, explicitly configured Facebook reaction.
async function nativeReactionClick(m,s){
 m.nativeDispatchStarted=false;
 const {job}=await chrome.storage.local.get('job');
 if(s.id!==chrome.runtime.id||!s.tab||!s.url?.startsWith(base)||job?.tabId!==s.tab.id||job.id!==m.jobId||job.status!=='running'||job.config.dry||job.config.action!=='like'||job.config.reaction!==m.reaction||m.reaction==='Like')throw Error('Native input does not match the active Facebook reaction task.');
 const step=job.queue[0],tab=await chrome.tabs.get(job.tabId);
 if(!['engage','feed'].includes(step?.kind)||AuroraSelectors.pageKey(tab.url)!==AuroraSelectors.pageKey(step.url)||AuroraSelectors.pageKey(m.url)!==AuroraSelectors.pageKey(step.url))throw Error('Native input target changed. No click sent.');
 if(!Number.isFinite(m.x)||!Number.isFinite(m.y)||m.x<0||m.y<0||m.x>10000||m.y>10000)throw Error('Invalid native input position.');
 if(!await chrome.permissions.contains({permissions:['debugger']}))throw Error('Native mouse input permission is missing. Open the studio and start the task again.');
 const probe=async()=>{const [r]=await chrome.scripting.executeScript({target:{tabId:job.tabId},func:(x,y,reaction)=>{const e=document.elementFromPoint(x,y)?.closest('button,[role="button"],[role="radio"],[role="menuitem"],[data-interactable*="|click|"]');return !!e&&globalThis.AuroraDOM?.visible(e)&&globalThis.AuroraDOM.reactionName(e)===reaction&&!e.closest('[aria-label*="Comment by" i]');},args:[m.x,m.y,m.reaction]});return r?.result===true;};
 if(!await probe())throw Error('The native reaction control is no longer under the pointer. No click sent.');
 const target={tabId:job.tabId};let attached=false;
 try{
  try{await chrome.debugger.attach(target,'1.3');attached=true;}catch{throw Error('Close DevTools on the Facebook task tab, then resume. Native input could not attach; no click sent.');}
  const latest=(await chrome.storage.local.get('job')).job;if(latest?.id!==job.id||latest.status!=='running'||!await probe())throw Error('Task or reaction target changed before native input. No click sent.');
  await chrome.debugger.sendCommand(target,'Input.dispatchMouseEvent',{type:'mouseMoved',x:m.x,y:m.y,button:'none',buttons:0});
  m.nativeDispatchStarted=true;
  await chrome.debugger.sendCommand(target,'Input.dispatchMouseEvent',{type:'mousePressed',x:m.x,y:m.y,button:'left',buttons:1,clickCount:1});
  await chrome.debugger.sendCommand(target,'Input.dispatchMouseEvent',{type:'mouseReleased',x:m.x,y:m.y,button:'left',buttons:0,clickCount:1});
  await dlog('info','Native '+m.reaction+' reaction click dispatched');return {ok:true};
 }finally{if(attached)try{await chrome.debugger.detach(target);}catch{}}
}
// Paused on one stubborn page/group/post? Drop just that target (it is never retried) and carry on with the rest.
async function skipTarget(){
 if(busy)throw Error('A step is still finishing. Wait for its result before skipping.');
 const {job}=await chrome.storage.local.get('job');if(job?.status!=='paused')throw Error('Only a paused task can skip its current target.');
 const step=job.queue.shift();if(!step)throw Error('There is no target left to skip.');
 (job.finished??=[]).push({label:step.label||short(step.url),state:'skipped',n:step.count||0,note:'skipped by you'});
 job.skipped=(job.skipped||0)+1;job.inFlight=false;job.retries=0;job.navigation=null;job.failStreak=0;
 await dlog('info','You skipped '+short(step.url));
 if(!job.queue.length){await save(job);await finish(job);return{ok:true,message:job.message};}
 job.message='Skipped '+(step.label||'that target')+'. Continuing with the next one.';await save(job);await log(job.message);
 return resumeTask();
}
async function recordSuccessfulReaction(){
 if(busy)throw Error('Wait for the current step to finish.');
 const {job,receipts={}}=await chrome.storage.local.get(['job','receipts']);
 if(job?.status!=='paused'||job.config.action!=='like'||job.queue[0]?.kind!=='engage')throw Error('Only the current paused reaction can be recorded.');
 const [r]=await chrome.scripting.executeScript({target:{tabId:job.tabId},func:()=>globalThis.AuroraDOM?.actor()||'browser'});
 const step=job.queue[0],key=(r?.result||'browser')+':like:'+AuroraSelectors.pageKey(step.url)+':'+job.config.reaction;
 if(receipts[key]?.status!=='attempted')throw Error('No unconfirmed attempted reaction to record.');
 receipts[key]={...receipts[key],status:'confirmed',review:'manual',time:Date.now()};await chrome.storage.local.set({receipts});
 job.queue.shift();job.done=(job.done||0)+1;job.counts.like=(job.counts.like||0)+1;job.liked=job.counts.like;job.inFlight=false;await bumpDaily(job);await AuroraGuard.mark();
 job.message='You confirmed the reaction succeeded. It was counted without clicking again. Press Resume for the next target.';await save(job);await log(job.message,step.url);return{ok:true,message:job.message};
}
async function allowReactionRetry(){
 if(busy)throw Error("The current step is still finishing. Wait for its result before reviewing a retry.");
 const {job,receipts={}}=await chrome.storage.local.get(['job','receipts']);
 if(job?.status!=='paused'||job.config.action!=='like'||job.queue[0]?.kind!=='engage')throw Error('Only a paused reaction task can be reviewed for retry.');
 const [r]=await chrome.scripting.executeScript({target:{tabId:job.tabId},func:()=>globalThis.AuroraDOM?.actor()||'browser'});
 const key=(r?.result||'browser')+':like:'+AuroraSelectors.pageKey(job.queue[0].url)+':'+job.config.reaction;
 if(receipts[key]?.status!=='attempted')throw Error('No uncertain attempt for the current account and reaction. Confirmed actions are never reset.');
 delete receipts[key];await chrome.storage.local.set({receipts});job.inFlight=false;job.message='You confirmed that no reaction was applied. Press Resume to retry this target once.';await save(job);await dlog('warn','Manual review: allowed retry of the current reaction target');return{ok:true,message:job.message};
}
// Reads the names of the groups the person belongs to from facebook.com/groups/joins. It runs on its own (progress and the result are saved for the studio to show)
// and, when it is done, brings the studio tab back to the front.
async function loadGroups(dash){
 const put=o=>chrome.storage.local.set({gpLoad:o});
 try{
  await put({state:'running',n:0,time:Date.now()});
  const tab=await taskTab(base+'groups/joins/',TESTER?dash?.id:null);
  for(let i=0;i<50;i++){const t=await chrome.tabs.get(tab.id);if(t.status==='complete'&&/\/groups\//.test(t.url||''))break;await new Promise(r=>setTimeout(r,500));}
  await new Promise(r=>setTimeout(r,3500));
  const ask=()=>chrome.tabs.sendMessage(tab.id,{action:'listGroups'});let r;
  try{r=await ask();}catch{try{await chrome.scripting.executeScript({target:{tabId:tab.id},files:PAGE_FILES});r=await ask();}catch{throw Error('Could not read your groups. Refresh the Facebook tab and try again.');}}
  if(!r||r.error)throw Error(r?.error||'Could not read your groups.');
  await dlog('info','Loaded '+r.groups.length+' groups',r.diag);
  if(!r.groups.length)throw Error('No groups were found on the page (it showed '+(r.diag?.groupLinks||0)+' group links). Open facebook.com/groups/joins yourself to check that your groups are listed, then try again. A debug report will show what Aurora saw.');
  await put({state:'done',n:r.groups.length,groups:r.groups,time:Date.now()});
 }catch(e){await dlog('error','Loading groups failed: '+e.message);await put({state:'error',error:e.message,time:Date.now()});}
 finally{try{if(dash?.id){await chrome.tabs.update(dash.id,{active:true});await chrome.windows.update(dash.windowId,{focused:true});}}catch{}}
}
// Reads the reels or posts on the person's own profile (to choose what to share). Same idea as loadGroups: runs by itself and brings the studio back.
async function loadItems(kind,dash){
 const put=o=>chrome.storage.local.set({gpItemsLoad:{kind,...o}});
 const urls=kind==='reel'?[base+'me/reels_tab',base+'me/reels/',base+'me/']:[base+'me/'];
 try{
  await put({state:'running',n:0,time:Date.now()});
  let found=null,last=null;
  for(const url of urls){
   const tab=await taskTab(url,TESTER?dash?.id:null);
   for(let i=0;i<50;i++){const t=await chrome.tabs.get(tab.id);if(t.status==='complete'&&t.url?.startsWith(base))break;await new Promise(r=>setTimeout(r,500));}
   await new Promise(r=>setTimeout(r,3500));
   const ask=()=>chrome.tabs.sendMessage(tab.id,{action:'listItems',kind});let r;
   try{r=await ask();}catch{try{await chrome.scripting.executeScript({target:{tabId:tab.id},files:PAGE_FILES});r=await ask();}catch{throw Error('Could not read your profile. Refresh the Facebook tab and try again.');}}
   if(r?.error)throw Error(r.error);last=r;
   if(r?.items?.length){found=r;break;}
  }
  await dlog('info','Loaded '+(found?.items.length||0)+' '+kind+'s',last?.diag);
  if(!found&&kind==='post'&&last?.diag?.reels)throw Error((last.diag.end?'Your profile shows no posts of your own except reels ('+last.diag.reels+' seen).':'No other posts were found among your newest '+last.diag.reels+' reels. Older posts were not looked at.')+' Choose reels under “My reels”, or paste a link.');
  if(!found)throw Error('No '+(kind==='reel'?'reels':'posts')+' were found on your profile (the page showed '+(last?.diag?.postLinks||0)+' post links). Open your profile yourself to check, or paste the links instead.');
  await put({state:'done',n:found.items.length,reels:kind==='post'?last?.diag?.reels||0:0,items:found.items,time:Date.now()});
 }catch(e){await dlog('error','Loading '+kind+'s failed: '+e.message);await put({state:'error',error:e.message,time:Date.now()});}
 finally{try{if(dash?.id){await chrome.tabs.update(dash.id,{active:true});await chrome.windows.update(dash.windowId,{focused:true});}}catch{}}
}
// Opens a page in the Facebook tab, waits for it and asks the page script something (attaching the script once if it is missing).
const PAGE_FILES=['words.js','selectors.js','engine.js','dom.js','facts.js','comments.js','content.js','groupposts.js','readown.js'];
let askedTab=null;
async function askPage(url,msg,own){
 const tab=await taskTab(url,own);askedTab=tab.id;
 for(let i=0;i<50;i++){await new Promise(r=>setTimeout(r,500));const t=await chrome.tabs.get(tab.id);if(t.status==='complete'&&t.url?.startsWith(base))break;}
 await new Promise(r=>setTimeout(r,1500));const ask=()=>chrome.tabs.sendMessage(tab.id,msg);
 try{return await ask();}catch{await chrome.scripting.executeScript({target:{tabId:tab.id},files:PAGE_FILES});return ask();}
}
// The never touch list: friends, customers and competitors. Read fresh for every step, so a name added now counts at once.
async function neverSet(){const {neverList={}}=await chrome.storage.local.get('neverList'),{keys,names}=AuroraEngine.neverSet(Object.values(neverList).join('\n'));return{keys,names};}
// The person's own record of every real action: what, when, on whom or where.
async function record(job,step,r,result){
 const c=job.config,x=r?.rec||{},base1={t:Date.now(),me:x.me||'',act:step.act||c.action,comment:String(x.comment||'').slice(0,500),result:x.pending?'sent, waiting for the admins':result},where=x.groups?.length?x.groups:step.gid?(step.all||[{id:step.gid,name:step.gname||step.label}]).map(g=>({name:g.name,url:base+'groups/'+g.id+'/'})):null;
 const rows=where?where.map(g=>({...base1,on:x.on||'',group:g.name,url:g.url})):[{...base1,on:x.on||step.label||'',group:'',url:r?.url||step.url||''}];
 const {actionLog=[]}=await chrome.storage.local.get('actionLog');await chrome.storage.local.set({actionLog:[...actionLog,...rows].slice(-10000)});
}
// Reply helper, best posts, group results and customer finder: open pages one by one and read them. Nothing is liked, written, sent or posted.
let reading=false,stopReading=false;
const LISTS=[['pending','my_pending_content'],['published','my_posted_content'],['declined','my_declined_content'],['removed','my_removed_content']];
async function ownPages(m,dash){
 const {kind}=m;reading=true;stopReading=false;const own=TESTER&&dash?.url?.startsWith(base)?dash.id:null,put=o=>chrome.storage.local.set({own:{kind,time:Date.now(),...o}}),F=AuroraFacts,s1=(n,w)=>n+' '+w+(n===1?'':'s');
 const rest=async(a,b)=>{for(let t=a+Math.random()*(b-a);t>0&&!stopReading;t-=300)await new Promise(r=>setTimeout(r,300));if(stopReading)throw Error('Stopped.');};
 const count=(d,max)=>Math.max(1,Math.min(max,Math.round(Number(m.count))||d));
 try{
  const ask=async(url,what,x={})=>{
   if(stopReading)throw Error('Stopped.');const msg={action:'readOwn',what,url,...x};let r=x.more?await chrome.tabs.sendMessage(askedTab,msg):await askPage(url,msg,own);
   for(let i=0;r?.elsewhere&&i<5;i++){await rest(1500,1600);r=await chrome.tabs.sendMessage(askedTab,{...msg,loose:i===4}).catch(()=>({elsewhere:'loading'}));}
   if(stopReading)throw Error('Stopped.');if(!r||r.error)throw Error(r?.error||'No answer from the page.');return r;};
  const cards=async(url,x,say)=>{let r=await ask(url,'cards',x);for(let i=0;!r.elsewhere&&!r.end&&i<12;i++){await put({state:'running',text:say(r.rows.length)});r=await ask(url,'cards',{...x,more:true});}return r;};
  await put({state:'running',text:'Looking up your account…'});
  if(kind==='replies'||kind==='report'){
   const page=m.page?AuroraSelectors.profileURL(/^https?:/i.test(m.page)?m.page:'https://www.facebook.com/'+m.page.replace(/^@/,'').replace(/^(?:www\.)?facebook\.com\//i,'')):null;if(m.page&&!page)throw Error('That is not a link to a Facebook Page.');
   const me=page?await ask(page,'page'):await ask(base+'me/','me'),home=me.url||page;if(!page&&home)await chrome.storage.local.set({myself:me});if(!home)throw Error('Your profile did not open.');
   const mine=r=>r.by?AuroraSelectors.pageKey(r.by)===AuroraSelectors.pageKey(home)||r.who===me.name:!r.who||r.who===me.name,want=kind==='report'?count(30,40):count(5,15);
   const r=await cards(home,{max:want+8},n=>'Reading your posts: '+n+'…');if(r.elsewhere)throw Error('Facebook opened another page than your profile.');
   const posts=r.rows.filter(x=>x.url&&mine(x)).slice(0,want);if(!posts.length)throw Error('No posts of your own were found on '+(me.name||'your profile')+'.');
   if(kind==='report'){await chrome.storage.local.set({report:{time:Date.now(),me:me.name||'Your profile',rows:posts.map(({url,text,time,likes,comments,shares})=>({url,text:F.cut(text,120),time,likes,comments,shares}))}});const blind=posts.filter(x=>x.likes==null).length,text=s1(posts.length,'post')+' read.'+(blind?` ${blind} had reactions that could not be read.`:'');await put({state:'done',text});await dlog('info','Best posts: '+text);return;}
   const talk=posts.filter(x=>x.comments>0);let fresh=0,unread=0;
   for(const [i,v] of talk.entries()){
    await put({state:'running',text:`Comments of post ${i+1} of ${talk.length}…`});await rest(1500,3500);
    const c=await ask(v.url,'comments',{me:{name:me.name,url:home},max:40});if(c.elsewhere||!c.seen){unread++;continue;}
    const {inbox={}}=await chrome.storage.local.get('inbox');
    for(const x of c.list){const id=AuroraSelectors.pageKey(v.url)+'|'+x.who+'|'+x.text.slice(0,200);if(inbox[id]){if(x.answered)inbox[id].done||=Date.now();continue;}inbox[id]={who:x.who,by:x.by,text:x.text,url:v.url,link:x.link.startsWith(base)?x.link:v.url,post:F.cut(v.text,70),page:me.name,t:Date.now(),...(x.answered?{done:Date.now()}:{})};if(!x.answered)fresh++;}
    await chrome.storage.local.set({inbox:Object.fromEntries(Object.entries(inbox).sort((a,b)=>a[1].t-b[1].t).slice(-1500))});
   }
   const text=`${s1(fresh,'new comment')} on ${s1(posts.length,'post')} of ${me.name||'your profile'}.`+(unread?` The comments of ${unread} could not be read.`:'');await put({state:'done',text});await dlog('info','Reply helper: '+text);return;
  }
  const groups=(Array.isArray(m.groups)?m.groups:[]).filter(g=>/^[\w.\-]{2,100}$/.test(String(g?.id||''))).slice(0,kind==='finder'?10:15).map(g=>({id:String(g.id),name:String(g.name||g.id).slice(0,120)}));if(!groups.length)throw Error('Choose at least one group first.');
  if(kind==='status'){
   const all=[],dark=[];const {groupPosts=[]}=await chrome.storage.local.get('groupPosts');
   for(const [i,g] of groups.entries()){
    const rows=[];let read=0;
    for(const [state,path] of LISTS){
     // Neither of the first two lists opened: this group does not offer them. Do not try the others.
     if(!read&&dark.filter(x=>x.startsWith(g.name+': ')).length>=2){dark.push(g.name+': '+state);continue;}
     await put({state:'running',text:`${g.name} (${i+1} of ${groups.length}): ${state}…`});if(i||read)await rest(1200,2600);
     const url=base+'groups/'+g.id+'/'+path,r=await cards(url,{max:15,list:true,path:'/'+path},n=>`${g.name}: ${state}, ${n} found…`);
     if(r.elsewhere||(!r.rows.length&&!r.empty)){dark.push(g.name+': '+state);continue;}read++;
     for(const x of r.rows)rows.push({gid:g.id,group:g.name,state,text:F.cut(x.text,120),url:x.url,time:x.time,likes:state==='published'?x.likes:null,comments:state==='published'?x.comments:null,items:x.items});
    }
    // What Aurora posted here in the last 30 days and is in none of the lists.
    if(read===LISTS.length)for(const p of groupPosts.filter(p=>p.gid===g.id&&Date.now()-p.t<30*864e5)){const a=F.fold(p.text).slice(0,40);if(a.length<6&&!p.item)continue;if(!rows.some(x=>(a.length>=6&&F.fold(x.text).includes(a.slice(0,Math.max(6,Math.min(a.length,40)))))||(p.item&&x.items.includes(p.item)))&&!rows.some(x=>x.state==='missing'&&x.text===F.cut(p.text,120)))rows.push({gid:g.id,group:g.name,state:'missing',text:F.cut(p.text||p.about,120),url:'',time:p.t,likes:null,comments:null,items:[]});}
    if(read){const {gpFlags={}}=await chrome.storage.local.get('gpFlags');gpFlags[g.id]={...gpFlags[g.id],...(dark.includes(g.name+': pending')?{}:{waiting:rows.some(x=>x.state==='pending')})};await chrome.storage.local.set({gpFlags});}
    all.push({gid:g.id,name:g.name,time:Date.now(),read,blind:LISTS.map(l=>l[0]).filter(s=>dark.includes(g.name+': '+s)),rows:rows.map(({items,...x})=>x)});
    const {groupStatus={}}=await chrome.storage.local.get('groupStatus');groupStatus[g.id]=all.at(-1);await chrome.storage.local.set({groupStatus});
   }
   const n=k=>all.flatMap(g=>g.rows).filter(x=>x.state===k).length,text=`${s1(groups.length,'group')} read: ${n('published')} published, ${n('pending')} waiting, ${n('declined')} declined, ${n('removed')} removed${n('missing')?', '+n('missing')+' not found':''}.`+(dark.length?` Could not read: ${dark.slice(0,4).join('; ')}${dark.length>4?' and '+(dark.length-4)+' more':''}.`:'');
   await put({state:'done',text,bad:dark.length===groups.length*LISTS.length});await dlog(dark.length?'warn':'info','Group results: '+text);return;
  }
  if(kind==='finder'){
   const words=F.words(m.words),also=F.words(m.also);if(!words.length)throw Error('Enter at least one word to look for.');
   let {myself}=await chrome.storage.local.get('myself');
   // Only to leave out the person's own posts. Without it the search goes on all the same.
   if(!myself)try{myself=await ask(base+'me/','me');await chrome.storage.local.set({myself});}catch(e){if(e.message==='Stopped.'||AuroraGuard.alarm(e.message))throw e;await dlog('warn','Customer finder: your profile could not be read, so your own posts may be in the list.');}
   myself||={};const never={never:await neverSet()};let fresh=0,seen=0;const dark=[];
   for(const [i,g] of groups.entries()){
    await put({state:'running',text:`${g.name} (${i+1} of ${groups.length})…`});await rest(1500,3500);
    const r=await cards(base+'groups/'+g.id+'/?sorting_setting=CHRONOLOGICAL',{max:count(20,40)},n=>`${g.name} (${i+1} of ${groups.length}): ${n} posts read…`);if(r.elsewhere||!r.rows.length){dark.push(g.name);continue;}seen+=r.rows.length;
    const {leads={}}=await chrome.storage.local.get('leads');
    for(const x of r.rows){if(!x.text||(myself.name&&x.who===myself.name)||(x.by&&[myself.url,r.me].some(u=>u&&AuroraSelectors.pageKey(u)===AuroraSelectors.pageKey(x.by)))||AuroraEngine.isNever(never,x.by,x.who)||!F.says(x.text,words)||(also.length&&!F.says(x.text,also)))continue;const id=(x.url?AuroraSelectors.pageKey(x.url):g.id+'|'+x.who+'|'+F.fold(x.text).slice(0,60));if(leads[id])continue;leads[id]={who:x.who,text:x.text,url:x.url||base+'groups/'+g.id+'/',direct:!!x.url,group:g.name,time:x.time,t:Date.now()};fresh++;}
    await chrome.storage.local.set({leads:Object.fromEntries(Object.entries(leads).sort((a,b)=>a[1].t-b[1].t).slice(-500))});
   }
   const text=`${s1(fresh,'new request')} found in ${s1(seen,'post')} of ${s1(groups.length-dark.length,'group')}.`+(dark.length?' Could not read: '+dark.slice(0,4).join(', ')+'.':'');await put({state:'done',text,bad:dark.length===groups.length});await dlog(dark.length?'warn':'info','Customer finder: '+text);
  }
 }catch(e){const k=AuroraGuard.alarm(e.message);if(k)await AuroraGuard.hold(k);await dlog(e.message==='Stopped.'?'info':'error','Reading ended: '+e.message);await put({state:'done',text:e.message,bad:e.message!=='Stopped.'});}
 finally{reading=false;await backTo(dash);}
}
async function backTo(dash){try{if(dash?.id){await chrome.tabs.update(dash.id,{active:true});await chrome.windows.update(dash.windowId,{focused:true});}}catch{}}
// "Check Facebook": opens three pages, reads them and saves a list of what works. Clicks nothing.
async function healthCheck(dash){
 const put=o=>chrome.storage.local.set({health:{time:Date.now(),...o}}),rows=[],own=TESTER&&dash?.url?.startsWith(base)?dash.id:null;
 try{
  await put({state:'running',rows});
  const {gpGroups,gpLoad}=await chrome.storage.local.get(['gpGroups','gpLoad']),first=(gpGroups?.list||gpLoad?.groups||[])[0];
  for(const [page,url] of [['home',base],['joins',base+'groups/joins/'],...(first?[['group',base+'groups/'+first.id+'/']]:[])]){
   const r=await askPage(url,{action:'health',page},own);if(r?.error)throw Error(r.error);rows.push(...(r?.rows||[]));await put({state:'running',rows});if(rows.some(x=>x.name==='Facebook page'))break;
  }
  await dlog(rows.every(r=>r.ok)?'info':'warn','Facebook check: '+rows.map(r=>r.name+' '+(r.ok?'OK':'PROBLEM')).join(', '),rows.filter(r=>!r.ok).map(r=>r.name+': '+r.detail).join('\n'));
  await put({state:'done',rows});
 }catch(e){await dlog('error','Facebook check failed: '+e.message);await put({state:'done',rows:[...rows,{name:'Facebook page',ok:false,detail:e.message}]});}
 finally{await backTo(dash);}
}
// Opens each chosen reel or post and reads its caption, date and audience.
async function readItems(urls,dash){
 const put=o=>chrome.storage.local.set({gpInfoLoad:{time:Date.now(),total:urls.length,...o}}),own=TESTER&&dash?.url?.startsWith(base)?dash.id:null;let n=0;
 try{for(const url of urls){await put({state:'running',n});const r=await askPage(url,{action:'itemInfo',key:AuroraSelectors.pageKey(url)},own);if(r?.error)throw Error(r.error);n++;}
  // Reel pages carry no date: take the missing ones from the person's own profile, where Facebook does show them.
  const keys=urls.map(u=>AuroraSelectors.pageKey(u)),{gpItemInfo={}}=await chrome.storage.local.get('gpItemInfo'),none=keys.filter(k=>!gpItemInfo[k]?.date);let dates=null;
  if(none.length){await put({state:'running',n,dates:true});try{dates=await askPage(base+'me/',{action:'itemDates',keys:none},own);if(dates?.error)throw Error(dates.error);}catch(e){await dlog('warn','Could not read dates from your profile: '+e.message);}}
  await dlog('info','Read '+n+' items',dates?'dates from profile: '+JSON.stringify(dates):undefined);await put({state:'done',n});}
 catch(e){await dlog('error','Reading items failed: '+e.message);await put({state:'error',n,error:e.message});}
 finally{await backTo(dash);}
}
async function pageFree(){const {job}=await chrome.storage.local.get('job');if(['running','paused'].includes(job?.status))throw Error('Stop or finish the current task first: this uses the Facebook tab.');if(busy||reading)throw Error('Aurora is still using the Facebook tab. Try again shortly.');}
chrome.runtime.onMessage.addListener((m,s,respond)=>{
 if(m.action==='nativeReactionClick'){nativeReactionClick(m,s).then(respond,e=>respond({ok:false,error:e.message,noClick:m.nativeDispatchStarted===false}));return true;}
 const ownPage=[chrome.runtime.getURL('dashboard.html'),chrome.runtime.getURL('popup.html')].includes(s.url?.split(/[?#]/)[0]);
 const tester=TESTER&&s.id===chrome.runtime.id&&!!s.tab&&!!s.url?.startsWith(base)&&/^tester:(start|listGroups|listItems|readItems|health|own|ownStop|pause|resume|stop|skipTarget)$/.test(m.action);
 if(tester)m={...m,action:m.action.slice(7)};
 const panel=s.tab&&s.url?.startsWith(base)&&['openStudio','previewProfile','pause','resume','stop','skipTarget','gpProgress'].includes(m.action);
 if(s.id!==chrome.runtime.id||(!ownPage&&!panel&&!tester)){respond({ok:false,error:'Dashboard commands only.'});return;}
 (async()=>{
  if(m.action==='openStudio'){await chrome.tabs.create({url:chrome.runtime.getURL('dashboard.html')});return{ok:true};}
  if(m.action==='previewProfile')m={action:'start',config:{action:'like',reaction:'👍 Like',mode:'users',target:m.target,perUser:3,limit:3,delay:20,dailyCap:0,exclude:'',dry:true}};
  if(m.action==='gpProgress'){const key=m.key==='gpItemsLoad'?'gpItemsLoad':'gpLoad';const cur=(await chrome.storage.local.get(key))[key];if(cur?.state==='running')await chrome.storage.local.set({[key]:{...cur,n:Number(m.n)||0,time:Date.now()}});return{ok:true};}
  if(m.action==='own'){await pageFree();if(!['replies','report','status','finder'].includes(m.kind))throw Error('Unknown request.');ownPages({kind:m.kind,count:m.count,page:String(m.page||'').trim().slice(0,200),groups:m.groups,words:m.words,also:m.also},s.tab);return{ok:true,message:'Started. Aurora only reads.'};}
  if(m.action==='ownStop'){stopReading=true;return{ok:true,message:'Stopping…'};}
  if(m.action==='health'){await pageFree();healthCheck(s.tab);return{ok:true,started:true};}
  if(m.action==='readItems'){await pageFree();const urls=[...new Set((m.urls||[]).map(u=>AuroraSelectors.postURL(u)).filter(Boolean))].slice(0,20);if(!urls.length)throw Error('Load or paste some reels or posts first.');readItems(urls,s.tab);return{ok:true,started:true};}
  if(m.action==='clearHold'){await chrome.storage.local.remove(AuroraGuard.site.hold);await dlog('warn','You said you checked Facebook: live tasks are allowed again');return{ok:true,message:'Live tasks are allowed again. Go slowly.'};}
  if(m.action==='listItems'){
   const {job}=await chrome.storage.local.get('job');if(['running','paused'].includes(job?.status))throw Error('Stop or finish the current task first: loading your reels and posts uses the Facebook tab.');
   if(busy||reading)throw Error('Aurora is still using the Facebook tab. Try again shortly.');
   loadItems(m.kind==='reel'?'reel':'post',s.tab);return{ok:true,started:true};
  }
  if(m.action==='listGroups'){
   const {job}=await chrome.storage.local.get('job');if(['running','paused'].includes(job?.status))throw Error('Stop or finish the current task first: loading your groups uses the Facebook tab.');
   if(busy||reading)throw Error('Aurora is still using the Facebook tab. Try again shortly.');
   loadGroups(s.tab);return{ok:true,started:true};
  }
  if(m.action==='recordSuccessfulReaction')return recordSuccessfulReaction();
  if(m.action==='allowReactionRetry')return allowReactionRetry();
  if(m.action==='save'){await chrome.storage.local.set({config:m.config});return{ok:true};}
  if(m.action==='start'||m.action==='approve'){
   const live=m.action==='approve'||m.config?.dry===false;
   if(TESTER&&live)throw Error(LIVE_OFF);
   if(live){await AuroraGuard.check();const lic=await AuroraLicense.check();if(!lic.allowed)throw Error(lic.message);}
   if(busy)throw Error('A step is finishing. Try again shortly.');if(reading)throw Error('Aurora is reading pages for you. Wait until it is done, or stop it first.');const old=(await chrome.storage.local.get('job')).job;if(['running','paused'].includes(old?.status))throw Error('Stop the current task first.');
   let config,queue;
   if(m.action==='approve'){if(old?.id!==m.jobId)throw Error('This list is from an older preview. Run the preview again.');({config,queue}=AuroraGuard.approve(old,m.picks));config.never=await neverSet();queue=queue.filter(q=>q.kind!=='account'||!AuroraEngine.isNever(config,q.url,q.label));if(!queue.length)throw Error('Every ticked line is on your never touch list.');config.limit=queue.length;}
   else{config=AuroraEngine.config({...m.config,never:await neverSet()});queue=AuroraEngine.initial(config);}
   if(!config.dry&&config.action==='like'&&config.reaction!=='Like'&&!await chrome.permissions.contains({permissions:['debugger']}))throw Error('Allow native mouse input in the studio to run this reaction.');if(!queue.length)throw Error('All targets are excluded or on your never touch list.');
   if(m.action==='start')await chrome.storage.local.set({config:m.config});const tab=await taskTab(queue[0].url,TESTER&&s.tab?.url?.startsWith(base)?s.tab.id:null);
   const job={version:4,id:crypto.randomUUID(),config,queue,total:queue.length,finished:[],tabId:tab.id,status:'running',startedAt:Date.now(),counts:{like:0,follow:0,unfollow:0,comment:0,friend:0,join:0,share:0,post:0,shareg:0},done:0,liked:0,previewed:0,skipped:0,seen:[],seenUsers:[],nextAt:Date.now()+2000,message:`${config.dry?'Preview':'Live'} ${config.action} task started. Waiting for Facebook.`};
   await save(job);await log(job.message);await dlog('info',job.message,{action:config.action,reaction:config.reaction,mode:config.mode,target:String(config.target||'').slice(0,200),limit:config.limit,perUser:config.perUser,scanLimit:config.scanLimit,delay:config.delay,dailyCap:config.dailyCap,preview:config.dry,steps:queue.length});await schedule(job);return{ok:true,message:job.message};
  }

  if(panel&&['pause','resume','stop','skipTarget'].includes(m.action)){const {job}=await chrome.storage.local.get('job');if(job?.tabId!==s.tab.id)throw Error('Open the task tab to control this session.');}
  if(m.action==='skipTarget')return skipTarget();
  if(m.action==='resume'){await dlog('info','Resume pressed '+(s.tab&&s.url?.startsWith(base)?'on the Facebook page':'in the studio'));return resumeTask();}
  const {job}=await chrome.storage.local.get('job');if(!job)throw Error('Create a task first.');
  if(m.action!=='pause'&&m.action!=='stop')throw Error('Unknown action.');
  job.status=m.action==='pause'?'paused':'stopped';if(m.action==='stop'&&!job.config.dry)await draftToPreview();job.message=job.status+'. A click already sent may finish.';await chrome.alarms.clear('step');
  await save(job);await dlog('info','You pressed '+m.action);return{ok:true,message:job.message};
 })().then(respond,e=>respond({ok:false,error:e.message}));return true;
});
// Housekeeping: drop old like/follow/unfollow receipts. Comment receipts are kept forever (they prevent duplicate comments).
async function pruneReceipts(){
 const {receipts={}}=await chrome.storage.local.get('receipts');const cut=Date.now()-RECEIPT_MAX_AGE;let changed=false;
 for(const [k,v] of Object.entries(receipts))if(!/:comment:|:friend:|:join:|:share:/.test(k)&&(v.time||0)<cut){delete receipts[k];changed=true;}
 if(changed)await chrome.storage.local.set({receipts});
}
async function pauseOnRestart(details){await pruneReceipts();await dlog('info','Extension '+(details?.reason||'started')+(chrome.runtime.getManifest?' v'+chrome.runtime.getManifest().version:''));const {job}=await chrome.storage.local.get('job');if(job&&['running','paused'].includes(job.status)){job.status='paused';job.message=job.version===4?'Browser or extension restarted. Check the task before resuming.':'Updated extension: stop the previous task and create a new one.';await save(job);await chrome.alarms.clear('step');await notify('Aurora paused — needs you',job.message);}}
chrome.runtime.onStartup.addListener(pauseOnRestart);
chrome.runtime.onInstalled.addListener(pauseOnRestart);
