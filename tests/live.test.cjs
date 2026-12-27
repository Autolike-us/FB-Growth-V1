// Real clicks on a fake Facebook, in English and in Spanish: preview → tick the list → "Do these". Also what happens when Facebook shows a warning.
// Runs the extension from source with the license check switched off in a temporary copy.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.join(__dirname,'..');let passed=0;const check=(n,x)=>{assert(x,n);passed++;console.log('PASS '+n);};
const PARTS=['like-en','like-es','comment-en','comment-es','follow-es','warning-en','warning-es','feed-en','feed-es'],part=process.argv[2],[what,lang]=(part||'').split('-');
const es=lang==='es',WARN='<div role="dialog"><h2>'+(es?'Se bloqueó temporalmente esta función':'You’re temporarily blocked')+'</h2><p>'+(es?'Limitamos la frecuencia con la que puedes publicar.':'We limit how often you can post.')+'</p><div role="button" tabindex="0">OK</div></div>';
const T=es?{like:'Reaccionar con Me gusta a la publicación de Ana Ruiz',unlike:'Eliminar Me gusta de la publicación de Ana Ruiz',comment:'Comentar en la publicación de Ana Ruiz',share:'Compartir la publicación de Ana Ruiz',box:'Escribe un comentario…',by:'Comentario de Bob hace 15 horas',byLike:'Reaccionar con Me gusta al comentario de Bob',mine:'Comentario de Me hace un momento',send:'Comentar',follow:'Seguir',following:'Siguiendo'}
 :{like:"React with Like to Ana Ruiz's post",unlike:"Remove Like from Ana Ruiz's post",comment:"Comment on Ana Ruiz's post",share:"Share Ana Ruiz's post",box:'Write a comment…',by:'Comment by Bob 15 hours ago',byLike:"React with Like to Bob's comment",mine:'Comment by Me just now',send:'Comment',follow:'Follow',following:'Following'};
const b=(l,x='')=>`<div role="button" tabindex="0" aria-label="${l}" ${x}>x</div>`,B='https://www.facebook.com/';
const doc=(x,s='')=>`<!doctype html><html lang="${lang}"><body><div role="main" style="min-height:900px">${x}</div><script>const hit=t=>fetch('/hit/'+t);${s}</script></body></html>`;
const card=id=>`<div role="article" class="p" data-id="${id}"><h3><a href="/ana.ruiz">Ana Ruiz</a></h3><a href="/ana.ruiz/posts/${id}">2h</a><div data-ad-preview="message" dir="auto">Text of ${id}, a long one</div><div><div>${b(id==='222'?T.unlike:T.like,'data-k="like"')}${b(T.comment)}${b(T.share)}</div></div><div class="rows"><div role="article" aria-label="${T.by}">try again later, captcha ${b(T.byLike,'data-k="bob"')}</div></div><form onsubmit="return false"><div contenteditable="true" role="textbox" aria-label="${T.box}" style="min-height:20px"></div>${b(T.send,'data-k="send"')}</form></div>`;
const script=`document.addEventListener('click',e=>{const k=e.target.dataset?.k,p=e.target.closest('.p');if(!k)return;const id=p.dataset.id;if(k==='send'){const a=p.querySelector('[contenteditable]');hit('comment/'+id+'/'+encodeURIComponent(a.textContent));p.querySelector('.rows').insertAdjacentHTML('beforeend','<div role="article" aria-label="${T.mine}">'+a.textContent+'</div>');a.textContent='';return;}hit(k+'/'+id);if(k==='like'){${what==='warning'?`document.body.insertAdjacentHTML('beforeend',${JSON.stringify(WARN)});`:`e.target.setAttribute('aria-label',e.target.getAttribute('aria-label')===${JSON.stringify(T.like)}?${JSON.stringify(T.unlike)}:${JSON.stringify(T.like)});`}}});`;
const post=(w,id)=>doc(card(id),script);
const page=()=>doc('<h1>Ana Ruiz</h1>'+['111','222','333'].map(card).join(''),script);
const profile=who=>what==='follow'?doc(`<h1>${who}</h1>${b(who==='friend.one'?T.following:T.follow,'id="fo"')}`,`document.getElementById('fo').onclick=e=>{hit('follow/${who}');e.target.setAttribute('aria-label',${JSON.stringify(T.following)});};`):page();
const url=id=>B+'ana.ruiz/posts/'+id;
if(!part)Promise.all(PARTS.map(n=>new Promise(done=>{let out='';const t0=Date.now(),c=spawn(process.execPath,[__filename,n],{env:process.env});c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>out+=d);c.on('close',code=>{console.log('== '+n+' '+Math.round((Date.now()-t0)/1000)+'s\n'+out);done(code);});}))).then(c=>process.exit(c.some(x=>x!==0)?1:0));
else (async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aurora-live-')),ext=path.join(tmp,'ext');fs.mkdirSync(ext);
 for(const f of fs.readdirSync(ROOT))if(/\.(js|html|css|json)$/.test(f)||f==='icons')fs.cpSync(path.join(ROOT,f),path.join(ext,f),{recursive:true});
 const lic=path.join(ext,'license-config.js');fs.writeFileSync(lic,fs.readFileSync(lic,'utf8').replace(/"enforce":\s*true/,'"enforce": false'));
 const ctx=await chromium.launchPersistentContext(path.join(tmp,'p'),{channel:'chromium',headless:true,viewport:{width:1280,height:1000},args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
 try{
  const hits=[];await ctx.route('https://www.facebook.com/**',r=>{const p=decodeURIComponent(new URL(r.request().url()).pathname);if(p.startsWith('/hit/')){hits.push(p.slice(5));return r.fulfill({body:'ok'});}const m=p.match(/^\/([\w.]+)\/posts\/(\d+)/);return r.fulfill({contentType:'text/html; charset=utf-8',body:m?post(m[1],m[2]):p==='/'?doc(''):profile(p.split('/')[1])});});
  const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker'),d=await ctx.newPage();await d.goto(`chrome-extension://${sw.url().split('/')[2]}/dashboard.html`);
  const job=()=>d.evaluate(async()=>(await chrome.storage.local.get('job')).job);
  const until=async(s,live)=>{for(let i=0;i<150;i++){const j=await job();if(live&&j?.config.dry){await d.waitForTimeout(300);continue;}if(j&&j.status===s)return j;if(j&&['paused','stopped'].includes(j.status)&&j.status!==s)throw Error(j.status+': '+j.message+await d.evaluate(()=>AuroraReport.build(60)));await d.waitForTimeout(300);}throw Error('no '+s);};
  const form={action:{like:'like',warning:'like',feed:'like',comment:'comment',follow:'follow'}[what],mode:['follow','feed'].includes(what)?'users':'posts',target:what==='follow'?'ann.a\nfriend.one\nbob.b':what==='feed'?'ana.ruiz':[url('111'),url('222'),url('333')].join('\n')};
  await d.selectOption('#action',form.action);if(what!=='follow')await d.selectOption('#mode',form.mode);await d.fill('#target',form.target);if(what==='comment')await d.fill('#comment','Que bonito');
  await d.evaluate(()=>{document.getElementById('secPace').open=true;});await d.fill('#delay','5');await d.click('#start');
  let j=await until('completed');check('the preview sent nothing',hits.length===0);const lines=await d.locator('#approveList .apRow').count();
  check('the list shows what would be done: '+j.items.length,j.items.length===(what==='comment'?3:2)&&lines===j.items.length);
  if(what!=='follow')check('each line names the post',/Ana Ruiz’s post “Text of 111, a long one”/.test(await d.innerText('#approveList')));
  if(what!=='warning')await d.locator('#approveList input[type=checkbox]').last().uncheck();if(what==='comment'){await d.locator('#approveList input[type=checkbox]').nth(1).uncheck();await d.locator('#approveList input[type=text]').first().fill('Me encanta');}
  await d.click('#approveGo');check('the risk notice comes first',await d.isVisible('#riskBox')&&!await d.evaluate(async()=>(await chrome.storage.local.get('job')).job.config.dry===false));
  await d.click('#riskOk');check('and the button asks for a second click',/Click again/.test(await d.innerText('#approveGo')));await d.click('#approveGo');
  if(what==='warning'){
   j=await until('stopped',true);check('a warning ends the task after the first click',hits.join()==='like/111'&&/this account is limited/.test(j.message));await d.bringToFront();await d.waitForTimeout(300);
   check('the studio says why and until when',/Facebook restricted this account/.test(await d.innerText('#holdBar'))&&/off until/.test(await d.innerText('#holdText')));
   const r=await d.evaluate(()=>chrome.runtime.sendMessage({action:'start',config:{action:'like',mode:'posts',target:'https://www.facebook.com/ana.ruiz/posts/333',perUser:1,limit:1,delay:5,reaction:'👍 Like',dailyCap:0,dry:false}}));check('new live tasks are refused',!r.ok&&/keeps live tasks off/.test(r.error));
  }else{
   j=await until('completed',true);const want={like:'like/111',feed:'like/111',comment:'comment/111/Me encanta',follow:'follow/ann.a'}[what];check('exactly the ticked line was done, once: '+hits.join(),hits.join()===want);
   const s=await d.evaluate(()=>chrome.storage.local.get(['daily','slowStart']));check('it is confirmed and counted, and slow start began',j.done===1&&j.counts[form.action]===1&&s.daily.count===1&&s.slowStart.start>0);
  }
  console.log(passed+' live checks passed');
 }finally{await ctx.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
