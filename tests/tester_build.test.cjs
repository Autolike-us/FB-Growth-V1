// Installs the real tester zip in Chromium against a fake facebook.com and drives the on-page test panel the way a browser agent does.
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.join(__dirname,'..'),v=require('../manifest.json').version;let passed=0;const check=(n,x)=>{assert(x,n);passed++;console.log('PASS '+n);};
const page=(b)=>`<!doctype html><html lang="en"><body><div role="main" style="min-height:900px">${b}</div></body></html>`;
// Facebook's current labels carry the owner's name; a post's date link has no address until the pointer reaches it.
const newPost=n=>`<div style="height:300px"><h3><a href="https://www.facebook.com/profile.php?id=77777">Jo Doe</a></h3><a href="#" role="link" onmouseover="this.href='https://www.facebook.com/me.test/posts/${2000+n}'">2h</a><div dir="auto">My own post number ${n} about the garden</div><div><div role="button" aria-label="React with Like to Jo Doe's post" tabindex="0">Like</div><div role="button" aria-label="React to Jo Doe's post" tabindex="0">v</div><div role="button" aria-label="Comment on Jo Doe's post, 10 comments" tabindex="0">10</div><div role="button" aria-label="Send Jo Doe's post" tabindex="0">Send</div></div></div>`;
const friendPost=`<div style="height:300px"><h3><a href="https://www.facebook.com/a.friend">A Friend</a></h3><a href="https://www.facebook.com/permalink.php?story_fbid=99&id=5">3h</a><p>Happy birthday to you</p><div><div role="button" aria-label="React with Like to A Friend's post" tabindex="0">Like</div><div role="button" aria-label="Comment on A Friend's post" tabindex="0">1</div></div></div>`;
const post=n=>`<div role="article" aria-posinset="${n}" style="height:200px"><h3>Page</h3><a href="https://www.facebook.com/testpage/posts/${1000+n}">1h</a><p>Text ${n}</p><div role="button" aria-label="Like" tabindex="0">Like</div><div role="button" aria-label="Leave a comment" tabindex="0">Comment</div><div role="button" aria-label="Send this to friends or post it on your profile." tabindex="0">Share</div></div>`;
const advert='<div style="height:300px"><h3><a href="https://www.facebook.com/shop">Some Shop</a></h3><a href="#"><span>Ad</span></a><p>Buy our thing today</p>'+newPost(9).slice(newPost(9).indexOf('<div><div role')).replace(/Jo Doe/g,'Some Shop');
// Two adverts whose "Ad" label cannot be read: one gives itself away when the mouse passes over its link, the other never shows an address
const veiled=advert.replace(/Some Shop/g,'Veiled Shop').replace('<a href="#"><span>Ad</span></a>','<a href="#" onmouseover="this.href=\'https://www.facebook.com/ads/about/?x=1\'" onclick="window.pressed=1"><canvas width="20" height="12"></canvas></a>');
const mute=advert.replace(/Some Shop/g,'Mute Shop').replace('<a href="#"><span>Ad</span></a>','<a href="#" onclick="window.pressed=1"><canvas width="20" height="12"></canvas></a>');
// A post whose buttons are drawn only once it is in view, and an advert and a post without any usable Like button
const boxed=(n,hide,html)=>`<div aria-posinset="${n}"><a href="#" aria-label="${hide}">x</a>${html}</div>`;
const lateBar=newPost(6),cut=lateBar.indexOf('<div><div role');
const late=boxed(1,'Hide post by Late Larry',(lateBar.slice(0,cut)+'<div id="lb"></div></div>').replace(/Jo Doe/g,'Late Larry'))+'<script>new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){o.disconnect();setTimeout(()=>document.getElementById("lb").innerHTML='+JSON.stringify(lateBar.slice(cut,-6).replace(/Jo Doe/g,'Late Larry')).replace(/<\//g,'<\\/')+',3200);}}).observe(document.getElementById("lb"));</script>';
const bare=(who,label)=>`<div style="height:300px"><h3><a href="https://www.facebook.com/x.y">${who}</a></h3><a href="#"><span>${label}</span></a><div dir="auto">Words of ${who}</div><div role="button" tabindex="0">Learn more</div></div>`;
// A normal post that Facebook takes away and draws again, with the same link, while Aurora scrolls to it
const again=boxed(4,'Hide post by Redrawn Rita','<div id="rd">'+newPost(7).replace(/Jo Doe/g,'Redrawn Rita').replace('href="#" role="link"','href="https://www.facebook.com/rita/posts/2007" role="link"')+'</div>')+'<script>{const d=document.getElementById("rd"),h=d.innerHTML;let n=0;new IntersectionObserver(e=>{if(e[0].isIntersecting&&!n++){d.innerHTML="<div style=height:300px></div>";setTimeout(()=>d.innerHTML=h,3500);}}).observe(d);}</script>';
// A profile whose posts load only on scrolling, with Facebook's hidden words in front of every text and a body that only looks as if it scrolls. The last two have my like.
const longPage='<h1>Long Page</h1><div id="lp"></div><style>html{overflow-y:scroll}body{overflow-y:scroll;overflow-x:hidden}</style><script>{const mk='+JSON.stringify(newPost(0)).replace(/<\//g,'<\\/')+';let n=0;const add=()=>{if(n>=8)return;n++;const e=document.createElement("div");e.innerHTML=mk.replace("posts/2000","posts/"+(3000+n)).replace("My own post number 0 about the garden","<span>"+"Facebook ".repeat(40)+"</span>").replace(/React with Like to/,n>6?"Remove Like from":"React with Like to");document.getElementById("lp").append(e);};add();add();addEventListener("scroll",()=>{if(innerHeight+scrollY>document.documentElement.scrollHeight-350)setTimeout(add,400);},true);}</script>';
const noBar=boxed(2,'Hide ad',bare('Bare Shop','Ad'))+boxed(3,'Hide post by Plain Pat',bare('Plain Pat','6h'));
// Facebook redraws this advert with other text and a new element every time it scrolls into view
const restless='<div id="rs"></div><script>{let n=0;const d=document.getElementById("rs"),put=()=>{d.innerHTML='+JSON.stringify(advert.replace(/Some Shop/g,'Restless Shop')).replace(/<\//g,'<\\/')+'+"<i>"+(n++)+" people like this</i>";};put();let last=0;addEventListener("scroll",()=>{if(Date.now()-last>300){last=Date.now();put();}},true);}</script>';
// a reel on the profile timeline: here Facebook shows the date, on the reel page it does not
const reelPost=newPost(8).replace('/me.test/posts/2008','/reel/12345').replace('>2h<','>November 13<');
const site=u=>{const p=new URL(u).pathname;
 if(p.startsWith('/groups/joins'))return page('<a href="/groups/111/">Garden Club</a><br><a href="/groups/222/">No Promo Zone</a><h2>Pending group requests</h2><a href="/groups/333/">Not My Group</a>').replace('<a href','<h2>All groups you\'ve joined (2)</h2><a href');
 if(/my_posted_content/.test(p))return page('<h1>Your content</h1>'+newPost(1));
 if(/my_pending_content/.test(p))return page('<h1>Your content</h1><p>No posts to show</p>');
 if(/my_(declined|removed)_content/.test(p))return page('<h1>Your content</h1><p>No posts to show</p>');
 if(p.includes('/about'))return page('<h1>Group</h1><p>Group rules from the admins</p><p>'+(p.includes('222')?'No self-promotion or spam allowed.':'Be kind.')+'</p>');
 if(/^\/groups\/\d+/.test(p))return page('<h1>Group</h1><div role="button" tabindex="0">Write something...</div>');
 if(p==='/reel/67890')return page('<div dir="auto">Only my friends see this cake</div><span aria-label="Shared with Your friends">f</span><span>3d</span><div role="button" aria-label="Share" tabindex="0">Share</div>');
 if(p.startsWith('/reel/'))return page('<div dir="auto">Garden tour in spring</div><span aria-label="Shared with Public">p</span><div role="button" aria-label="Share" tabindex="0">Share</div>');
 if(p==='/long.page')return page(longPage);
 if(p.startsWith('/testpage/posts'))return page(post(1));
 if(p.startsWith('/me')||p==='/profile.php')return page('<script>history.replaceState(0,"","/profile.php?id=77777")</script><h1>Jo Doe</h1>'+friendPost+[1,2,3].map(newPost).join('')+reelPost);
 if(p==='/')return page(newPost(1)+advert+veiled+mute+noBar+'<div style="height:1500px"></div>'+late+again+restless+[3,4,5].map(newPost).join(''));
 return page('<h1>Test Page</h1><div role="button" aria-label="Follow" tabindex="0">Follow</div>'+[1,2,3].map(post).join(''));};
// Eight independent parts, each with its own browser, run side by side; the zip is built once before they start.
const PARTS=['feed','profile','myposts','groups','multi','share','health','dates','dashboard','own'],part=process.argv[2];
if(!part){
 const {spawn}=require('node:child_process');execFileSync('node',[path.join(ROOT,'scripts/package.cjs'),'--tester']);
 Promise.all(PARTS.map(n=>new Promise(done=>{let out='';const t0=Date.now();const c=spawn(process.execPath,[__filename,n],{env:process.env});c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>out+=d);c.on('close',code=>{console.log('== '+n+' '+Math.round((Date.now()-t0)/1000)+'s\n'+out);done(code);});}))).then(codes=>process.exit(codes.some(c=>c!==0)?1:0));
}else (async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aurora-'));
 const zip=path.join(ROOT,'dist',`aurora-facebook-studio-${v}-tester.zip`),ext=path.join(tmp,'ext');execFileSync('unzip',['-q',zip,'-d',ext]);
 const ctx=await chromium.launchPersistentContext(path.join(tmp,'p'),{channel:'chromium',headless:true,viewport:{width:1280,height:900},args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
 try{
  await ctx.route('https://www.facebook.com/**',r=>r.fulfill({contentType:'text/html',body:site(r.request().url())}));
  const pg=ctx.pages()[0]||await ctx.newPage();await pg.goto('https://www.facebook.com/');
  const el=id=>pg.locator('#aurora-tester #'+id),status=()=>el('status').innerText();
  const until=async(re,ms=60000)=>{const end=Date.now()+ms;let t='';while(Date.now()<end){t=await status().catch(()=>'');if(re.test(t))return t;await pg.waitForTimeout(300);}throw Error('timeout waiting for '+re+'; saw: '+t+'\n'+await el('report').inputValue().catch(()=>''));};
  const loadGroups=async()=>{await el('loadGroups').click();await pg.waitForFunction(()=>/Loaded 2/.test(document.getElementById('aurora-tester')?.shadowRoot.getElementById('gn')?.textContent||''),null,{timeout:60000});};
  let t;await el('startTask').waitFor();
  if(part==='feed'){check('the panel appears on facebook.com with the version',(await el('ver').innerText())===v);
  await el('startTask').click();await until(/REFUSED/);check('an empty target is refused with a reason',true);
  await el('action').selectOption('follow');await el('target').fill('testpage');await el('startTask').click();
  t=await until(/STATUS: COMPLETED/);check('follow preview completes: '+t.split('\n').pop(),/1 previewed/.test(t));
  check('the form is remembered after the page changed',(await el('target').inputValue())==='testpage');
  await el('action').selectOption('like');await el('mode').selectOption('home');await el('perUser').fill('1');await el('limit').fill('4');await el('startTask').click();t=await until(/STATUS: COMPLETED\nTASK: like · home/,150000);check('home feed preview does the full limit and skips the ad: '+t.split('\n').pop(),/4 previewed, 6 skipped/.test(t)&&/Some Shop.*is an ad/.test(await el('results').innerText())&&(await el('results').innerText()).match(/Restless Shop.*is an ad/g)?.length===1);{const h=await el('results').innerText();check('an ad with an unreadable label is found by its link, and one without any link is left out: ',/Veiled Shop.*is an ad/.test(h)&&/Mute Shop.*no direct link, so it may be an ad/.test(h)&&/LIST TO APPROVE: 4 lines$/.test(h)&&await pg.evaluate(()=>!window.pressed));await el('refresh').click();await pg.waitForTimeout(300);check('the debug report describes the header links',/header: post link “2h”/.test(await el('report').inputValue()));check('a post whose buttons come late is done, not passed over',/Like on Late Larry’s post/.test(h));check('posts without a Like button are named with the reason, once',(h.match(/Bare Shop.* is an ad/g)||[]).length===1&&(h.match(/Plain Pat.*Like button was not found/g)||[]).length===1);check('a post that Facebook redraws is done, not lost',/Like on Redrawn Rita’s post/.test(h));check('the preview says whose post it is',/Like on Jo Doe’s post/.test(h));}
  }
  if(part==='profile'){await el('action').selectOption('like');await el('mode').selectOption('users');await el('target').fill('long.page');await el('perUser').fill('10');await el('limit').fill('10');await el('startTask').click();t=await until(/STATUS: COMPLETED/,95000);const h=await el('results').innerText();
   check('a profile is read to its end, and posts I already like are skipped: '+t.split('\n').pop(),/6 previewed, 2 skipped/.test(t)&&(h.match(/already has your reaction/g)||[]).length===2);check('every line has its direct link',/LIST TO APPROVE: 6 lines$/.test(h));}
  if(part==='myposts'){await el('loadPosts').click();await pg.waitForFunction(()=>/Posts: (Loaded|FAILED)/.test(document.getElementById('aurora-tester')?.shadowRoot.getElementById('in')?.textContent||''),null,{timeout:60000});check('my posts are named by their text and a friend\'s post is left out: '+(await el('items').innerText()).replace(/\n/g,' / '),/My own post number 1/.test(await el('items').innerText())&&!/birthday/i.test(await el('items').innerText()));check('my posts are found although their links are filled in late: '+await el('in').innerText(),/Loaded 3/.test(await el('in').innerText()));
  }
  if(part==='own'){await el('health').click();t=await until(/FACEBOOK CHECK: DONE/);check('panel: the check shows its result in the box: '+t.split('\n')[0],/WORKING|PROBLEM/.test(await el('results').innerText()));
   await el('page').fill('testpage');await el('best').click();t=await until(/MY POSTS: (FAILED|DONE)/);check('panel: a failure is called a failure',/^MY POSTS: FAILED/.test(t));await el('page').fill('');await el('best').click();t=await until(/MY POSTS: DONE/);check('panel: best posts: '+t.split('\n')[1],/My own post number 1/.test(await el('results').innerText()));
   await loadGroups();await pg.locator('#aurora-tester #groups input').first().check();await el('status2').click();t=await until(/GROUP RESULTS: DONE/);const r=await el('results').innerText();check('panel: status of my group posts: '+t.split('\n')[1]+' '+r,/1 published, 0 waiting/.test(t)&&/PUBLISHED · My own post number 1/.test(r));
   await el('never').fill('Test Page');await el('action').selectOption('follow');await el('target').fill('testpage');await el('startTask').click();t=await until(/STATUS: COMPLETED/);check('panel: never touch works by the name on the page',/never touch list/.test(await el('results').innerText()));}
  if(part==='groups'){await loadGroups();check('groups are listed, without the one I only asked to join',(await el('groups').innerText()).includes('Garden Club')&&!(await el('groups').innerText()).includes('Not My Group'));
  for(const c of await pg.locator('#aurora-tester #groups input').all())await c.check();
  await el('text').fill('Hello neighbours');await el('post').click();t=await until(/STATUS: COMPLETED\nTASK: post/,90000);const res=await el('results').innerText();
  check('post preview checks one group and skips the one that bans promotion',/1 previewed/.test(t)&&/Garden Club/.test(res)&&!/post box in No Promo/.test(res));
  check('the panel shows what was learned about the groups',/No Promo Zone.*bans promotion/.test(await el('groups').innerText()));
  }
  if(part==='multi'){await loadGroups();for(const c of await pg.locator('#aurora-tester #groups input').all())await c.check();await el('text').fill('Hello neighbours');
  await el('multi').click();t=await until(/STATUS: COMPLETED\nTASK: post/,90000);check('several groups in one post also leaves out the group that bans promotion',/1 previewed, 1 skipped/.test(t));
  await pg.waitForTimeout(500);check('the debug report is filled',/Aurora debug report/.test(await el('report').inputValue()));
  }
  if(part==='share'){await loadGroups();await pg.locator('#aurora-tester #groups input').nth(0).check();await el('links').fill('https://www.facebook.com/reel/12345');await el('share').click();t=await until(/STATUS: COMPLETED\nTASK: shareg/);
  check('share preview completes',/1 previewed/.test(t)&&/would share “Garden tour in spring” to Garden Club/.test(await el('results').innerText()));
  await el('links').fill('https://www.facebook.com/reel/67890');await el('share').click();await until(/STATUS: RUNNING/);t=await until(/STATUS: COMPLETED\nTASK: shareg/);
  check('a reel only friends can see is skipped with the reason',/0 previewed, 1 skipped/.test(t)&&/Only my friends see this cake.*Your friends/.test(await el('results').innerText()));
  }
  if(part==='health'){await loadGroups();await el('health').click();await pg.waitForFunction(()=>/FACEBOOK CHECK: done/.test(document.getElementById('aurora-tester')?.shadowRoot.getElementById('results')?.textContent||''),null,{timeout:90000});
  {const h=await el('results').innerText();check('Check Facebook reports every part as working: '+h.replace(/\n/g,' / '),(h.match(/WORKING/g)||[]).length===7&&!/PROBLEM/.test(h));}
  }
  if(part==='dates'){const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
   await sw.evaluate(()=>chrome.storage.local.set({gpItemsLoad:{state:'done',kind:'reel',n:1,time:Date.now(),items:[{url:'https://www.facebook.com/reel/12345',kind:'reel',title:'Reel 1'}]}}));
   await pg.locator('#aurora-tester #items input').first().check();await el('readItems').click();
   await pg.waitForFunction(()=>/\[November 13\]/.test(document.getElementById('aurora-tester')?.shadowRoot.getElementById('items')?.textContent||''),null,{timeout:90000});
   check('a reel gets its date from the profile and keeps its caption and audience: '+(await el('items').innerText()).trim(),/Garden tour in spring \[November 13\] \[audience: Public\]/.test(await el('items').innerText()));
  }
  // Live must be impossible in this build, from the dashboard too.
  if(part==='dashboard'){const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');const id=sw.url().split('/')[2],d=await ctx.newPage();await d.goto(`chrome-extension://${id}/dashboard.html`);
  check('dashboard: the daily limits are on by default',await d.inputValue('#dailyCap')==='30'&&await d.inputValue('#gpCap')==='10');
  await d.evaluate(()=>chrome.storage.local.set({health:{state:'done',time:Date.now(),rows:[{name:'Like button',ok:true,detail:''}]},gpItemInfo:{[AuroraSelectors.pageKey('https://www.facebook.com/reel/67890')]:{title:'Only my friends see this cake',date:'3d',audience:'Your friends',time:Date.now()}}}));
  await d.click('#healthTab');await d.waitForTimeout(300);check('dashboard: Check Facebook shows the last result',/All good/.test(await d.innerText('#healthEnd'))&&/Working · Like button/.test(await d.innerText('#healthList')));
  await d.evaluate(()=>chrome.storage.local.set({fbHold:{until:Date.now()+1e7},receipts:{'post:111:x':{status:'confirmed',time:Date.now()-2*864e5}},gpGroups:{list:[{id:'111',name:'Garden Club'}],time:Date.now()+1e6},gpFlags:{111:{waiting:true,promoBan:true,rule:'No ads here',checked:1}},gpItems:{list:[{url:'https://www.facebook.com/reel/67890',kind:'reel',title:'Reel 1',src:'profile'}]}}));
  await d.reload();await d.click('#shareTab');await d.waitForTimeout(400);const card=await d.innerText('#gpItemGrid');check('dashboard: a reel shows its caption, date and audience',/Only my friends see this cake/.test(card)&&/3d/.test(card)&&/Your friends/.test(card));check('dashboard: the audience badge is not cut off',await d.evaluate(()=>{const b=document.querySelector('#gpItemGrid .gp-bad'),r=b.getBoundingClientRect(),c=b.closest('.gp-th').getBoundingClientRect();return r.height>8&&r.bottom<=c.bottom+1&&r.right<=c.right+1;}));
  await d.click('#groupsTab');await d.locator('#gpTable input[data-g="111"]').check();check('dashboard: warns that I posted there 2 days ago and that a post is waiting',/Garden Club 2 days ago/.test(await d.innerText('#gpRecent'))&&/waiting for the admins/.test(await d.innerText('#gpRecent'))&&/No ads here/.test(await d.innerText('#gpTable')));
  await d.fill('#gpText','Friday offer text');d.once('dialog',x=>x.accept('Friday'));await d.click('#gpSavePost');await d.fill('#gpText','');await d.click('#gpNone');await d.selectOption('#gpSaved','');await d.selectOption('#gpSaved','Friday');check('dashboard: a saved post brings back its text and groups',await d.inputValue('#gpText')==='Friday offer text'&&/1 group selected/.test(await d.innerText('#gpCount')));
  check('dashboard: the limited-account notice is shown',await d.isVisible('#holdBar'));
  await d.evaluate(()=>chrome.storage.local.remove(['receipts','fbHold']));
  const r=await d.evaluate(()=>chrome.runtime.sendMessage({action:'start',config:{action:'follow',mode:'users',target:'testpage',perUser:1,limit:1,delay:5,dailyCap:0,dry:false}}));
  check('a live task from the dashboard is refused in the test build',r.ok===false&&/preview only/.test(r.error));
  check('no receipts were written: nothing was attempted',await d.evaluate(async()=>!Object.keys((await chrome.storage.local.get('receipts')).receipts||{}).length));}
  console.log('\n'+passed+' tester-build checks passed');
 }finally{await ctx.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
