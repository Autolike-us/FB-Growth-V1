// Facebook's button labels that include the post owner's name (seen on real pages, December 2026).
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');let passed=0;const check=(n,v)=>{assert(v,n);passed++;console.log('PASS '+n);};
const b=(l,x='')=>`<div role="button" tabindex="0" aria-label="${l}" ${x}>x</div>`;
const card=(who,like,n)=>`<div role="article"><h3>${who}</h3><p>Text of post ${n} by this owner</p><div class="bar">${like}${b('React to '+who+"'s post")}${b('Comment on '+who+"'s post, 10 comments")}${b('Share '+who+"'s post")}</div><span aria-label="Like: 6.6K people">6.6K</span>${b('See who reacted to this')}
 <div role="article" aria-label="Comment by Bob 15 hours ago">nice ${b("React with Like to Bob's comment")}${b("React to Bob's comment")}</div></div>`;
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
 const p=await br.newPage();const NASA='NASA - National Aeronautics and Space Administration';
 await p.setContent(`<html lang="en"><body><div role="main">${card(NASA,b('React with Like to '+NASA+"'s post"),1)}${card('Ana',b("Remove Like from Ana's post"),2)}${card('Leo',b("React with Like to Leo's post",'aria-pressed="true"'),3)}${b("React with Like to Loose Bob's comment")}</div></body></html>`);
 for(const f of ['selectors.js','engine.js','dom.js'])await p.addScriptTag({content:read(f)});
 const r=await p.evaluate(()=>{const D=AuroraDOM,rows=D.feedRows();return{n:rows.length,likes:rows.map(o=>o.like.getAttribute('aria-label')),reacted:rows.map(o=>D.reacted(D.reactionButton(o.row))),names:rows.map(o=>D.reactionButton(o.row)?.getAttribute('aria-label')),canon:Object.fromEntries(["Share now","Share to a group","Share to your story","Share, 22K shares","Send message","Send in Messenger","Send","Comment on this reel","Comment by Bob","Comment as Aly","React to NASA's post","React with Like to Bob's reply","Like: 27 people","Send Ana's post","Share NASA","React with Love to NASA's post"].map(t=>[t,D.canonical(t)]))};}).catch(e=>{throw e;});
 check('finds the three posts and never a comment',r.n===3&&r.likes.every(l=>!/comment/.test(l)));
 check('knows which posts already have my reaction',r.reacted.join()==='false,true,true');
 check('menu entries, counters and comment buttons keep their own names',["Share now","Share to a group","Share to your story","Share, 22K shares","Send message","Send in Messenger","Send","Comment on this reel","Comment by Bob","Comment as Aly","React to NASA's post","React with Like to Bob's reply","Like: 27 people"].every(t=>r.canon[t]===t));
 check('named post buttons become the plain names',r.canon["Send Ana's post"]==='Send this to friends'&&r.canon['Share NASA']==='Share'&&r.canon["React with Love to NASA's post"]==='Love');
 console.log('\n'+passed+' label checks passed');
}finally{await br.close();}})().catch(e=>{console.error(e);process.exit(1);});
