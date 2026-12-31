// The Chrome Web Store package: right contents, and it works in a real browser without the debugger and tabs permissions.
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.join(__dirname,'..');let passed=0;const check=(n,x)=>{assert(x,n);passed++;console.log('PASS '+n);};
(async()=>{
 execFileSync('node',['scripts/package.cjs','--store'],{cwd:ROOT});const v=require(path.join(ROOT,'manifest.json')).version,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'store-')),ext=path.join(tmp,'ext');
 execFileSync('unzip',['-q',path.join(ROOT,'dist',`aurora-facebook-studio-${v}-store.zip`),'-d',ext]);
 const m=JSON.parse(fs.readFileSync(path.join(ext,'manifest.json'))),names=fs.readdirSync(ext);
 check('no debugger or tabs permission',!m.permissions.includes('debugger')&&!m.permissions.includes('tabs'));
 check('store name and summary fit',m.name==='Aurora Studio for Facebook'&&m.description.length<=132);
 check('no notes, tests or tester in the package',!names.some(n=>/\.md$|^tests$|^tester$|^store$|^scripts$/.test(n)));
 check('no code made from text and no script from outside',!names.filter(n=>/\.(js|html)$/.test(n)).some(n=>/\beval\(|new Function\(|<script[^>]+src="https?:/.test(fs.readFileSync(path.join(ext,n),'utf8'))));
 fs.appendFileSync(path.join(ext,'license.js'),"\n{const t=async()=>({allowed:true,status:'trial',message:''});AuroraLicense.check=AuroraLicense.peek=t;}");
 const c=await chromium.launchPersistentContext(path.join(tmp,'p'),{channel:'chromium',headless:true,args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
 try{
  await c.route(/^https:/,r=>/^https:\/\/www\.facebook\.com\//.test(r.request().url())?r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><body><div role="main"><h1>Shop</h1></div></body></html>'}):r.abort());
  const sw=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker'),base=`chrome-extension://${sw.url().split('/')[2]}/`,d=await c.newPage(),errs=[];d.on('pageerror',e=>errs.push(e.message));await d.goto(base+'dashboard.html');await d.waitForTimeout(600);
  check('only Like is offered',(await d.locator('#reaction option').allTextContents()).join()==='👍 Like');
  const other=await c.newPage();await other.goto('https://www.facebook.com/shop');
  const see=await d.evaluate(async()=>({fb:(await chrome.tabs.query({url:'https://www.facebook.com/*'})).length,own:(await chrome.tabs.query({url:chrome.runtime.getURL('dashboard.html')})).length}));
  check('it still finds the Facebook tab',see.fb===1);check('it still finds its own studio tab',see.own===1);
  const start=await d.evaluate(()=>chrome.runtime.sendMessage({action:'start',config:{action:'like',reaction:'👍 Like',mode:'users',target:'shop',perUser:1,limit:1,delay:5,dailyCap:0,exclude:'',dry:true}}));check('a preview starts',start.ok);
  let job;for(let i=0;i<60;i++){job=(await d.evaluate(()=>chrome.storage.local.get('job'))).job;if(/check|post|found|scan|read/i.test(job.message)&&!/^(Preview|Opening)/.test(job.message)||job.status!=='running')break;await d.waitForTimeout(1000);}
  console.log('   job:',job.status,'|',job.message);const log=JSON.stringify((await d.evaluate(()=>chrome.storage.local.get('debugLog'))).debugLog||[]);
  check('the page answered: the step ran in the tab',/Step feed/.test(log)&&!/Cannot access|cannot be scripted|Cannot read prop/i.test(log+job.message));
  await d.evaluate(()=>chrome.runtime.sendMessage({action:'stop'}));
  const love=()=>d.evaluate(()=>chrome.runtime.sendMessage({action:'start',config:{action:'like',reaction:'❤️ Love',mode:'users',target:'shop',perUser:1,limit:1,delay:5,dailyCap:0,exclude:'',dry:false}}));
  let gone=await love();for(let i=0;i<60&&/step is finishing/.test(gone.error||'');i++){await d.waitForTimeout(1000);gone=await love();}
  check('a live Love task is refused for the missing permission',!gone.ok&&/native mouse input/i.test(gone.error));
  // Without the tabs permission Chrome hides the address of a tab that left Facebook: the task must go back or stop, not break.
  await d.evaluate(()=>chrome.runtime.sendMessage({action:'start',config:{action:'like',reaction:'👍 Like',mode:'users',target:'shop',perUser:1,limit:1,delay:5,dailyCap:0,exclude:'',dry:true}}));
  await other.goto('about:blank');await d.waitForTimeout(6000);job=(await d.evaluate(()=>chrome.storage.local.get('job'))).job;console.log('   left Facebook:',job.status,'|',job.message);
  check('a tab that left Facebook is taken back there',/^https:\/\/www\.facebook\.com\/shop/.test(other.url())&&!/undefined|Cannot read/.test(job.message));
  check('no page errors',!errs.length);
 }finally{await c.close();fs.rmSync(tmp,{recursive:true,force:true});}
 console.log(`\n${passed} store-build checks passed`);
})().catch(e=>{console.error(e);process.exit(1);});
