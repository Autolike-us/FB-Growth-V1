// Installs the real tester zip in Chromium against a fake facebook.com and drives the on-page test panel the way a browser agent does.
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.join(__dirname,'..'),v=require('../manifest.json').version;let passed=0;const check=(n,x)=>{assert(x,n);passed++;console.log('PASS '+n);};
const page=(b)=>`<!doctype html><html lang="en"><body><div role="main" style="min-height:900px">${b}</div></body></html>`;
// Facebook's current labels carry the owner's name; a post's date link has no address until the pointer reaches it.
const newPost=n=>`<div style="height:300px"><h3><a href="https://www.facebook.com/profile.php?id=77777">Jo Doe</a></h3><a href="#" role="link" onmouseover="this.href='https://www.facebook.com/me.test/posts/${2000+n}'">2h</a><p>My own post number ${n} about the garden</p><div><div role="button" aria-label="React with Like to Jo Doe's post" tabindex="0">Like</div><div role="button" aria-label="React to Jo Doe's post" tabindex="0">v</div><div role="button" aria-label="Comment on Jo Doe's post, 10 comments" tabindex="0">10</div><div role="button" aria-label="Send Jo Doe's post" tabindex="0">Send</div></div></div>`;
const friendPost=`<div style="height:300px"><h3><a href="https://www.facebook.com/a.friend">A Friend</a></h3><a href="https://www.facebook.com/permalink.php?story_fbid=99&id=5">3h</a><p>Happy birthday to you</p><div><div role="button" aria-label="React with Like to A Friend's post" tabindex="0">Like</div><div role="button" aria-label="Comment on A Friend's post" tabindex="0">1</div></div></div>`;
const post=n=>`<div role="article" aria-posinset="${n}" style="height:200px"><h3>Page</h3><a href="https://www.facebook.com/testpage/posts/${1000+n}">1h</a><p>Text ${n}</p><div role="button" aria-label="Like" tabindex="0">Like</div><div role="button" aria-label="Leave a comment" tabindex="0">Comment</div><div role="button" aria-label="Send this to friends or post it on your profile." tabindex="0">Share</div></div>`;
const site=u=>{const p=new URL(u).pathname;
 if(p.startsWith('/groups/joins'))return page('<a href="/groups/111/">Garden Club</a><br><a href="/groups/222/">No Promo Zone</a><h2>Pending group requests</h2><a href="/groups/333/">Not My Group</a>').replace('<a href','<h2>All groups you\'ve joined (2)</h2><a href');
 if(p.includes('/about'))return page('<h1>Group</h1><p>Group rules from the admins</p><p>'+(p.includes('222')?'No self-promotion or spam allowed.':'Be kind.')+'</p>');
 if(/^\/groups\/\d+/.test(p))return page('<h1>Group</h1><div role="button" tabindex="0">Write something...</div>');
 if(p.startsWith('/reel/'))return page('<div role="button" aria-label="Share" tabindex="0">Share</div>');
 if(p.startsWith('/testpage/posts'))return page(post(1));
 if(p.startsWith('/me'))return page('<h1>Jo Doe</h1>'+friendPost+[1,2,3].map(newPost).join(''));
 if(p==='/')return page([1,2,3].map(newPost).join(''));
 return page('<h1>Test Page</h1><div role="button" aria-label="Follow" tabindex="0">Follow</div>'+[1,2,3].map(post).join(''));};
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aurora-'));execFileSync('node',[path.join(ROOT,'scripts/package.cjs'),'--tester']);
 const zip=path.join(ROOT,'dist',`aurora-facebook-studio-${v}-tester.zip`),ext=path.join(tmp,'ext');execFileSync('unzip',['-q',zip,'-d',ext]);
 const ctx=await chromium.launchPersistentContext(path.join(tmp,'p'),{channel:'chromium',headless:true,viewport:{width:1280,height:900},args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
 try{
  await ctx.route('https://www.facebook.com/**',r=>r.fulfill({contentType:'text/html',body:site(r.request().url())}));
  const pg=ctx.pages()[0]||await ctx.newPage();await pg.goto('https://www.facebook.com/');
  const el=id=>pg.locator('#aurora-tester #'+id),status=()=>el('status').innerText();
  const until=async(re,ms=60000)=>{const end=Date.now()+ms;let t='';while(Date.now()<end){t=await status().catch(()=>'');if(re.test(t))return t;await pg.waitForTimeout(300);}throw Error('timeout waiting for '+re+'; saw: '+t+'\n'+await el('report').inputValue().catch(()=>''));};
  await el('startTask').waitFor();check('the panel appears on facebook.com with the version',(await el('ver').innerText())===v);
  await el('startTask').click();await until(/REFUSED/);check('an empty target is refused with a reason',true);
  await el('action').selectOption('follow');await el('target').fill('testpage');await el('startTask').click();
  let t=await until(/STATUS: COMPLETED/);check('follow preview completes: '+t.split('\n').pop(),/1 previewed/.test(t));
  check('the form is remembered after the page changed',(await el('target').inputValue())==='testpage');
  await el('action').selectOption('like');await el('mode').selectOption('home');await el('startTask').click();t=await until(/STATUS: COMPLETED\nTASK: like · home/);check('home feed preview works with the labels that carry a name',/3 previewed/.test(t));
  await el('loadPosts').click();await pg.waitForFunction(()=>/Posts: (Loaded|FAILED)/.test(document.getElementById('aurora-tester')?.shadowRoot.getElementById('in')?.textContent||''),null,{timeout:60000});check('my posts are named by their text and a friend\'s post is left out: '+(await el('items').innerText()).replace(/\n/g,' / '),/My own post number 1/.test(await el('items').innerText())&&!/birthday/i.test(await el('items').innerText()));check('my posts are found although their links are filled in late: '+await el('in').innerText(),/Loaded 3/.test(await el('in').innerText()));
  await el('loadGroups').click();await pg.waitForFunction(()=>/Loaded 2/.test(document.getElementById('aurora-tester')?.shadowRoot.getElementById('gn')?.textContent||''),null,{timeout:60000});check('groups are listed, without the one I only asked to join',(await el('groups').innerText()).includes('Garden Club')&&!(await el('groups').innerText()).includes('Not My Group'));
  for(const c of await pg.locator('#aurora-tester #groups input').all())await c.check();
  await el('text').fill('Hello neighbours');await el('post').click();t=await until(/STATUS: COMPLETED\nTASK: post/,90000);const res=await el('results').innerText();
  check('post preview checks one group and skips the one that bans promotion',/1 previewed/.test(t)&&/Garden Club/.test(res)&&!/post box in No Promo/.test(res));
  check('the panel shows what was learned about the groups',/No Promo Zone.*bans promotion/.test(await el('groups').innerText()));
  await pg.locator('#aurora-tester #groups input').nth(1).uncheck();await el('links').fill('https://www.facebook.com/reel/12345');await el('share').click();t=await until(/STATUS: COMPLETED\nTASK: shareg/);
  check('share preview completes',/1 previewed/.test(t)&&/would share this to Garden Club/.test(await el('results').innerText()));
  for(const c of await pg.locator('#aurora-tester #groups input').all())await c.check();
  await el('multi').click();t=await until(/STATUS: COMPLETED\nTASK: post/,90000);check('several groups in one post also leaves out the group that bans promotion',/1 previewed, 1 skipped/.test(t));
  await pg.waitForTimeout(500);check('the debug report is filled',/Aurora debug report/.test(await el('report').inputValue()));
  // Live must be impossible in this build, from the dashboard too.
  const sw=ctx.serviceWorkers()[0],id=sw.url().split('/')[2],d=await ctx.newPage();await d.goto(`chrome-extension://${id}/dashboard.html`);
  const r=await d.evaluate(()=>chrome.runtime.sendMessage({action:'start',config:{action:'follow',mode:'users',target:'testpage',perUser:1,limit:1,delay:5,dailyCap:0,dry:false}}));
  check('a live task from the dashboard is refused in the test build',r.ok===false&&/preview only/.test(r.error));
  check('no receipts were written: nothing was attempted',await d.evaluate(async()=>!Object.keys((await chrome.storage.local.get('receipts')).receipts||{}).length));
  console.log('\n'+passed+' tester-build checks passed');
 }finally{await ctx.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
