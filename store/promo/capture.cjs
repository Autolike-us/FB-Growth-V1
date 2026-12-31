// Chrome Web Store pictures from the store build with made-up sample data: 5 screenshots 1280x800, small tile 440x280, marquee 1400x560.  npm run package:store && node store/make-assets.cjs
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const ROOT='/home/user/FB-Growth-V1',OUT='/tmp/claude-0/s/487748076275/scratchpad/aurora-facebook-promo/assets',v=require(path.join(ROOT,'manifest.json')).version;fs.mkdirSync(OUT,{recursive:true});
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pic-')),ext=path.join(tmp,'ext');execFileSync('unzip',['-q',path.join(ROOT,'dist',`aurora-facebook-studio-${v}-store.zip`),'-d',ext]);
fs.appendFileSync(path.join(ext,'license.js'),"\n{const t=()=>({allowed:true,status:'trial',trialEndsAt:new Date(Date.now()+1.9*864e5).toISOString(),message:''});AuroraLicense.check=AuroraLicense.peek=async()=>t();}");
const c=await chromium.launchPersistentContext(path.join(tmp,'p'),{channel:'chromium',headless:true,viewport:{width:1280,height:1500},deviceScaleFactor:2,args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
const sw=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker'),base=`chrome-extension://${sw.url().split('/')[2]}/`,d=await c.newPage();await c.route(/^https:/,r=>r.abort());d.on('pageerror',e=>console.log('PAGEERR',e.message));
const now=Date.now(),D=864e5,F='https://www.facebook.com/',set=o=>d.evaluate(o=>chrome.storage.local.set(o),o);await d.goto(base+'dashboard.html');
const names=[['Sunrise Bakery · “Fresh cinnamon rolls every Friday”','p1'],['Green Leaf Flowers · “Our new spring bouquets are here”','p2'],['Oak Street Books · “Story hour for kids this Saturday”','p3']];
await set({ui:{capOn:true,firstRun:true,firstRunDone:true,debugSeen:now},riskOk:1,license:{status:'trial',trialEndsAt:new Date(now+1.9*D).toISOString(),checkedAt:now,key:'x'},daily:{day:new Date().toDateString(),count:4},
 job:{id:'demo',status:'completed',done:3,liked:3,skipped:2,total:3,config:{action:'like',mode:'users',target:'facebook.com/sunrise.bakery',limit:3,delay:20,dry:true,dailyCap:30,perUser:3,reaction:'Like'},queue:[],items:names.map(([text,u])=>({act:'like',text,user:'',url:F+u})),message:'Preview finished: 3 found, 2 skipped.'},
 inbox:Object.fromEntries([['Maya Lopez','How much is the lemon cake?','Lemon cake is back this week'],['Tom Baker','Do you deliver on Sundays?','Lemon cake is back this week'],['Priya Shah','These look amazing 😍','Cinnamon rolls every Friday']].map(([w,text,post],i)=>['k'+i,{user:w,who:w,text,post,video:post,url:F+i,t:now-i*36e5}])),
 report:{me:'Sunrise Bakery',time:now,rows:[['Behind the counter: how we fold croissants',412,58,31],['Lemon cake is back this week',266,41,12],['Cinnamon rolls every Friday',198,22,9],['We are hiring a weekend baker',121,36,27],['New opening hours',64,8,2]].map(([text,likes,comments,shares],i)=>({text,likes,comments,shares,url:F+'x/'+i,time:now-(i*6+3)*D}))},
 gpGroups:{time:now,list:['Neighborhood Food Lovers','Small Business Corner','Weekend Market Friends','Home Bakers Club'].map((name,i)=>({id:'10'+i,name,url:F+'groups/10'+i}))},
 draft:{action:'like',mode:'users',target:'facebook.com/sunrise.bakery',limit:12,delay:20,dailyCap:30,dry:true}});
await d.reload();await d.waitForTimeout(1200);
await d.evaluate(()=>{for(const b of document.querySelectorAll('button'))if(/^(Dismiss|Hide|Got it|×)/.test(b.textContent.trim())&&b.offsetParent)b.click();});

const meta={},card=async(name,sel,btns={},maxH)=>{await d.waitForTimeout(350);const b=await d.locator(sel).boundingBox(),h=Math.min(b.height,maxH||1e9);await d.screenshot({path:path.join(OUT,name+'.png'),clip:{x:b.x,y:b.y,width:b.width,height:h},fullPage:false});const m=meta[name]={w:b.width,h,b:{}};for(const [k,q] of Object.entries(btns)){const e=await d.locator(q).first().boundingBox();if(e)m.b[k]=[e.x-b.x,e.y-b.y,e.width,e.height];}};
await d.setViewportSize({width:1280,height:2600});await card('task','#task',{start:'#start',action:'#action',mode:'#mode',target:'#target'});await d.setViewportSize({width:930,height:2600});
await d.evaluate(()=>{const h=document.querySelector('#approveCard');});

const rows={r0:'.apRow:nth-child(1) input',r1:'.apRow:nth-child(2) input',r2:'.apRow:nth-child(3) input',row0:'.apRow:nth-child(1)',row1:'.apRow:nth-child(2)',row2:'.apRow:nth-child(3)',go:'#approveCard button'};
await card('approve3','#approveCard',rows);
await d.locator('.apRow input[type=checkbox]').nth(2).click();await card('approve2','#approveCard',rows);
console.log(await d.locator('#approveCard button').allTextContents());
await d.locator('#approveCard button').first().click();await card('approveArm','#approveCard',rows);console.log(await d.locator('#approveCard button').allTextContents());
const side=async()=>{const b=await d.locator('aside').boundingBox();await d.setViewportSize({width:1280,height:800});};

const tick={};for(let i=0;i<4;i++)tick['g'+i]=`#groups tbody tr:nth-child(${i+1})`;
await d.click('#groupsTab');await d.waitForTimeout(300);await d.evaluate(()=>{const e=[...document.querySelectorAll('#groups textarea')].find(e=>e.offsetParent);e.value='Fresh cinnamon rolls every Friday at Sunrise Bakery. Come by before 11, they go fast!';});
console.log(await d.evaluate(()=>[...document.querySelectorAll('#groups tr,#groups .gpRow')].map(e=>e.className+'|'+e.parentElement.id+'|'+e.innerText.slice(0,20)).join('\n')));
await card('groups0','#groups',{all:'#groups button:has-text("Select all")',...tick});await d.click('#groups button:has-text("Select all")');await card('groups1','#groups',tick);
await d.click('#repliesTab');await d.waitForTimeout(200);await card('replies','#replies',{ok:'#replies button:has-text("Approve")',lead:'#replies textarea'},900);
await d.click('#mypostsTab');await d.waitForTimeout(200);await card('posts','#myposts');
fs.writeFileSync(path.join(OUT,'meta.js'),'globalThis.META='+JSON.stringify(meta,null,1));console.log(JSON.stringify(meta));fs.copyFileSync(path.join(ROOT,'icons/icon128.png'),path.join(OUT,'icon.png'));await c.close();})().catch(e=>{console.error(e);process.exit(1)});
