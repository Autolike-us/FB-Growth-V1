// Facebook Studio pages: Reply helper with the lead list, Customer finder, Group results, My posts, Never touch, and the list of real actions with its CSV.
(()=>{
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const button=(id,text,cls)=>{const b=el('button',cls,text);b.type='button';if(id)b.id=id;return b;};
const get=k=>chrome.storage.local.get(k),set=o=>chrome.storage.local.set(o);
const link=(url,text)=>{const a=el('a',null,text);a.href=url;a.target='_blank';a.rel='noreferrer';return a;};
const css=el('style');css.textContent='.mtable{width:100%;border-collapse:collapse;font-size:13px}.mtable th,.mtable td{text-align:left;padding:8px 8px 8px 0;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}.mtable td.n,.mtable th.n{text-align:right;white-space:nowrap}.mscroll{overflow-x:auto;max-height:520px;overflow-y:auto;margin:10px 0}.cmt{padding:12px 0;border-bottom:1px solid var(--line)}.cmt p{margin:4px 0;overflow-wrap:anywhere}.mbar{display:flex;gap:10px;align-items:end;flex-wrap:wrap;margin:10px 0}.mbar input[type=number]{width:110px}.mbar button{flex:none!important;width:auto}.mtable a,.cmt a{color:inherit}#actions{margin-bottom:22px}.mbar select{width:auto}.mbar input[type=text]{min-width:240px}.tag{display:inline-block;border-radius:99px;padding:1px 9px;font-size:12px;font-weight:600;border:1px solid var(--line)}.pick{max-height:190px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin:8px 0}.pick label{display:flex;gap:8px;align-items:center;font-weight:500;margin:4px 0}.pick input{width:auto;margin:0}';document.head.append(css);
// Spreadsheet programs run cells that start with = + - @, so such text gets a quote in front.
const cell=v=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};
function csv(name,head,rows){const url=URL.createObjectURL(new Blob(['\ufeff'+[head,...rows].map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const table=(head,rows,num=[])=>{const t=el('table','mtable'),h=el('tr');head.forEach((x,i)=>h.append(el('th',num.includes(i)?'n':'',x)));t.append(h);for(const r of rows){const tr=el('tr');r.forEach((x,i)=>{const td=el('td',num.includes(i)?'n':'');td.append(x instanceof Node?x:String(x??'—'));tr.append(td);});t.append(tr);}const w=el('div','mscroll');w.append(t);return w;};
const pages={};
function page(id,label,title){const nav=button(id+'Tab',label),box=el('section','card');box.id=id;box.hidden=true;box.append(el('h2',null,title));$('historyTab').before(nav);$('history').before(box);pages[id]={nav,box};nav.onclick=()=>window.tab(id);return box;}
{const base=window.tab;window.tab=function(n){base(n);for(const [k,p] of Object.entries(pages)){p.box.hidden=n!==k;p.nav.classList.toggle('selected',n===k);}};}
const n=v=>v==null?'—':v.toLocaleString('en-US'),day=t=>t?new Date(t).toLocaleDateString():'—';
const run=(kind,x={})=>send('own',{kind,...x});

// ---- progress of a reading round, shown on both pages ----
const lines=[];
function progress(kind,go){const p=el('p','hint'),stop=button('','Stop');stop.hidden=true;stop.onclick=()=>send('ownStop');lines.push(async()=>{const {own}=await get('own'),on=own?.state==='running'&&Date.now()-own.time<120000;go.disabled=on;stop.hidden=!(on&&own.kind===kind);if(own?.kind===kind)p.textContent=(on?'⏳ ':own.bad?'⚠ ':'✓ ')+(own.state==='running'&&!on?'This did not finish. Try again.':own.text);});return [p,stop];}

const field=(id,label,type,value)=>{const w=el('div'),l=el('label',null,label),i=el('input');i.type=type;i.id=id;i.value=value;l.htmlFor=id;w.append(l,i);return [w,i];};
const openTab=url=>chrome.tabs.create({url});
// "Approve": copies the answer as it stands now and opens the place where it belongs. The person pastes and sends it.
const approve=(t,url)=>{const L='✓ Approve: copy and open',b=button('',L);b.onclick=async()=>{try{await navigator.clipboard.writeText(t.value);b.textContent='Copied ✓ paste it there';}catch{t.select();b.textContent='Press Ctrl+C';setTimeout(()=>{b.textContent=L;},4000);return;}await openTab(url);};return b;};
// The groups loaded in "Post to groups", to choose from.
function picker(id,max){const box=el('div','pick'),note=el('p','hint');box.id=id;let groups=[];const boxes=()=>[...box.querySelectorAll('input')],say=()=>{const k=boxes().filter(b=>b.checked).length;note.textContent=groups.length?k+' of '+groups.length+' groups ticked'+(k>max?'. Only the first '+max+' are read in one round.':'.'):'Load your groups first: menu “Post to groups” → “Load my groups”.';};
 const draw=async first=>{const x=await get(['gpGroups','gpLoad','actionLog']),was=new Set(first?[]:boxes().filter(b=>b.checked).map(b=>b.value));groups=x.gpGroups?.list||x.gpLoad?.groups||[];if(first){for(const g of groups)if((x.actionLog||[]).some(a=>a.group===g.name)&&was.size<max)was.add(g.id);}box.replaceChildren(...groups.map(g=>{const l=el('label'),b=el('input');b.type='checkbox';b.value=g.id;b.checked=was.has(g.id);l.append(b,g.name);return l;}));box.hidden=!groups.length;say();};
 box.onchange=say;chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&(c.gpGroups||c.gpLoad))draw();});draw(true);return{box,note,chosen:()=>groups.filter(g=>boxes().some(b=>b.checked&&b.value===g.id)).slice(0,max)};}

// ---- Reply helper and lead list ----
{
 const box=page('replies','💬 \u00a0 Reply helper','Reply helper'),go=button('repliesGo','Find new comments','primary'),bar=el('div','mbar'),list=el('div'),[w,count]=field('repliesCount','How many of my newest posts','number',5),[w2,pg]=field('repliesPage','My Page (empty = my own profile)','text','');list.id='replyList';count.min=1;count.max=15;pg.placeholder='facebook.com/MyPage';bar.append(w2,w,go);const [p,stop]=progress('replies',go);p.id='repliesNote';
 const mine=el('details','sec'),sum=el('summary');sum.append(el('b',null,'My own answers'),el('small',null,' used first'));mine.append(sum);const edited=new Map();
 const KEYS={price:'When somebody asks for the price',shipping:'When somebody asks about shipping',where:'When somebody asks where to buy',info:'When somebody asks for info',question:'For other questions',love:'For compliments',lead:'For a request found by the Customer finder'},inputs={};
 for(const [k,t] of Object.entries(KEYS)){const l=el('label',null,t),i=el('input');i.id='ans_'+k;i.maxLength=300;l.htmlFor=i.id;inputs[k]=i;mine.append(l,i);i.onchange=async()=>{await set({myAnswers:Object.fromEntries(Object.entries(inputs).map(([x,e])=>[x,e.value.trim()]))});};}
 const bar2=el('div','mbar'),[w3,words]=field('leadWords','Lead words','text',''),only=el('input'),ol=el('label'),save=button('leadsCsv','Download lead list (CSV)');only.type='checkbox';only.id='leadsOnly';only.style.width='auto';ol.append(only,' Show only leads');bar2.append(w3,ol,save);
 box.append(el('p','hint','Reads the comments on your own newest posts and suggests an answer to each one. Change it if you like, then approve it: Aurora copies it and opens that comment, and you paste and send it. Aurora never sends a reply by itself. Facebook shows some comments first and may hide others.'),bar,p,stop,mine,el('p','hint','A lead is somebody who wrote one of your lead words, for example “price” or “info”.'),bar2,list);
 go.onclick=async()=>{await set({replyPage:pg.value.trim()});run('replies',{count:Number(count.value)||5,page:pg.value.trim()});};
 const DEF='price, info, information, cost, how much, interested, available, precio, información, cuánto, costo, interesado, interesada, disponible';let rows=[];
 const paint=async()=>{
  const x=await get(['inbox','myAnswers','leadWords','replyPage']),inbox=x.inbox||{},my=x.myAnswers||{};for(const [k,i] of Object.entries(inputs))if(document.activeElement!==i)i.value=my[k]||'';if(document.activeElement!==words)words.value=x.leadWords??DEF;if(document.activeElement!==pg&&!pg.value)pg.value=x.replyPage||'';
  const W=AuroraFacts.words(words.value),all=Object.entries(inbox).map(([id,v])=>({id,...v,lead:AuroraFacts.says(v.text,W)}));rows=all.filter(v=>v.lead).sort((a,b)=>b.t-a.t);save.disabled=!rows.length;
  const open=all.filter(v=>!v.done&&(!only.checked||v.lead)).sort((a,b)=>b.lead-a.lead||b.t-a.t).slice(0,100),n0=all.filter(v=>!v.done).length;pages.replies.nav.textContent='💬 \u00a0 Reply helper'+(n0?' ('+n0+')':'');
  list.replaceChildren(...(open.length?open.map(v=>{
   const s=AuroraReplies.suggest(v.text,my),r=el('div','cmt'),t=el('textarea'),done=button('','Done'),row=el('div','actions'),h=el('p');t.rows=2;t.maxLength=1000;t.value=edited.get(v.id)??s.text;t.oninput=()=>edited.set(v.id,t.value);t.setAttribute('aria-label','Suggested answer to '+v.who);
   h.append(el('b',null,v.who),' on “'+(v.post||'your post')+'” ');if(v.lead)h.append(el('span','tag','★ lead'));done.onclick=async()=>{const {inbox={}}=await get('inbox');if(inbox[v.id]){inbox[v.id].done=Date.now();await set({inbox});}};
   row.append(approve(t,v.link||v.url),link(v.link||v.url,'Open comment'),done);r.append(h,el('p',null,'“'+v.text+'”'),t,row);return r;}):[el('p','hint',only.checked?'No open leads.':'No open comments.')]));
 };
 words.onchange=async()=>{await set({leadWords:words.value.trim()||DEF});paint();};only.onchange=paint;
 save.onclick=()=>csv('aurora-facebook-leads.csv',['found on','name','comment','post','link','answered'],rows.map(v=>[new Date(v.t).toISOString().slice(0,10),v.who,v.text,v.post,v.link||v.url,v.done?'yes':'no']));
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&(c.inbox||c.myAnswers))paint();});paint();
}

// ---- Customer finder ----
{
 const box=page('finder','🔎 \u00a0 Customer finder','Customer finder'),go=button('finderGo','Look in these groups','primary'),bar=el('div','mbar'),list=el('div'),pk=picker('finderGroups',10),save=button('finderCsv','Download CSV'),[w,words]=field('finderWords','Words of somebody who is looking','text','looking for, recommend, who sells, where can I find, anyone know, need a, busco, recomienda, quién vende, dónde consigo, alguien sabe, necesito'),[w2,also]=field('finderAlso','And one of my products (optional)','text','');also.placeholder='cake, cupcakes, pastel';list.id='finderList';words.style.minWidth=also.style.minWidth='320px';bar.append(w,w2);const bar2=el('div','mbar');bar2.append(go,save);const [p,stop]=progress('finder',go);p.id='finderNote';const edited=new Map();
 box.append(el('p','hint','Reads the 20 newest posts of up to 10 of your groups and shows the people who ask for something you offer. You answer them yourself: Aurora sends nothing. Read the rules of a group before you offer something there.'),bar,pk.box,pk.note,bar2,p,stop,list);
 go.onclick=async()=>{await set({finder:{words:words.value,also:also.value}});run('finder',{groups:pk.chosen(),words:words.value,also:also.value,count:20});};get('finder').then(({finder:f})=>{if(f){words.value=f.words||words.value;also.value=f.also||'';}});let rows=[];
 const paint=async()=>{
  const {leads={},myAnswers={},neverList={}}=await get(['leads','myAnswers','neverList']),never={never:AuroraEngine.neverSet(Object.values(neverList).join('\n'))};rows=Object.entries(leads).map(([id,v])=>({id,...v})).filter(v=>!v.done&&!AuroraEngine.isNever(never,'',v.who)).sort((a,b)=>(b.time||b.t)-(a.time||a.t)).slice(0,100);save.disabled=!rows.length;pages.finder.nav.textContent='🔎 \u00a0 Customer finder'+(rows.length?' ('+rows.length+')':'');
  list.replaceChildren(...(rows.length?rows.map(v=>{
   const r=el('div','cmt'),t=el('textarea'),done=button('','Done'),row=el('div','actions'),h=el('p'),es=AuroraReplies.lang(v.text)==='es';t.rows=2;t.maxLength=1000;t.value=edited.get(v.id)??(myAnswers.lead||(es?'¡Hola! Yo te puedo ayudar con eso. Si quieres, mándame un mensaje y te doy los detalles.':'Hi! I can help with that. Send me a message if you like and I’ll give you the details.'));t.oninput=()=>edited.set(v.id,t.value);t.setAttribute('aria-label','Suggested answer to '+(v.who||'this person'));
   h.append(el('b',null,v.who||'Somebody'),' in '+v.group+' · '+(v.time?day(v.time):'date not shown')+(v.direct?'':' · no direct link, opens the group'));done.onclick=async()=>{const {leads={}}=await get('leads');if(leads[v.id]){leads[v.id].done=Date.now();await set({leads});}};
   row.append(approve(t,v.url),link(v.url,'Open post'),done);r.append(h,el('p',null,'“'+v.text+'”'),t,row);return r;}):[el('p','hint','No open requests.')]));
 };
 save.onclick=()=>csv('aurora-facebook-requests.csv',['date','name','group','post','link'],rows.map(v=>[v.time?new Date(v.time).toISOString().slice(0,10):'',v.who,v.group,v.text,v.url]));
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&(c.leads||c.myAnswers||c.neverList))paint();});paint();
}

// ---- Group results: post status, and which groups are not worth it ----
{
 const box=page('results','▦ \u00a0 Group results','Group results'),go=button('resultsGo','Read my posts in these groups','primary'),save=button('resultsCsv','Download CSV'),pk=picker('resultsGroups',15),bar=el('div','mbar'),out=el('div'),clean=el('div');out.id='resultsOut';clean.id='cleanOut';bar.append(go,save);const [p,stop]=progress('status',go);p.id='resultsNote';
 box.append(el('p','hint','Shows which of your posts in a group are published, still waiting for the admins, declined or removed, with their reactions and comments. Up to 15 groups in one round; each takes about half a minute. Nothing is changed.'),pk.box,pk.note,bar,p,stop,out,el('h2',null,'Groups to think about'),el('p','hint','Groups that forbid promotion, are quiet, or do not publish your posts. You decide: Aurora does not leave a group for you. Press “Check rules of the chosen groups” in “Post to groups” to learn more about a group.'),clean);
 go.onclick=()=>run('status',{groups:pk.chosen()});const NAME={published:'✓ published',pending:'⌛ waiting',declined:'✕ declined',removed:'✕ removed',missing:'? not found'};let rows=[];
 const paint=async()=>{
  const x=await get(['groupStatus','gpGroups','gpFlags','groupNotes']),st=Object.values(x.groupStatus||{}).sort((a,b)=>b.time-a.time);rows=st.flatMap(g=>g.rows);save.disabled=!rows.length;
  out.replaceChildren(...(st.length?[table(['Group','Published','Waiting','Declined','Removed','Not found','Reactions + comments','Read'],st.map(g=>{const k=s=>g.rows.filter(r=>r.state===s),num=s=>g.blind?.includes(s)||(s==='missing'&&g.blind?.length)?'—':k(s).length,sum=k('published').reduce((a,r)=>a+(r.likes||0)+(r.comments||0),0);return [link('https://www.facebook.com/groups/'+g.gid+'/',g.name),num('published'),num('pending'),num('declined'),num('removed'),num('missing'),g.blind?.includes('published')?'—':sum,day(g.time)+(!g.read?' (could not be read)':g.read<4?' (partly)':'')];}),[1,2,3,4,5,6]),table(['Post','Group','Status','Date','Reactions','Comments'],rows.slice(0,200).map(r=>[r.url?link(r.url,r.text||'Open post'):r.text||'(no text)',r.group,el('span','tag',NAME[r.state]),day(r.time),n(r.likes),n(r.comments)]),[4,5])]:[el('p','hint','Nothing read yet.')]));
  const names=new Map((x.gpGroups?.list||[]).map(g=>[g.id,g.name]));for(const g of st)names.set(g.gid,g.name);const bad=[];
  for(const [id,name] of names){const f=x.gpFlags?.[id]||{},s=x.groupStatus?.[id],k=y=>s?s.rows.filter(r=>r.state===y).length:0,why=[];
   if(f.promoBan)why.push('forbids promotion'+(f.rule?': “'+f.rule+'”':''));if(x.groupNotes?.[id]?.sell==='no')why.push('your note says: no selling');if(f.month!=null&&f.month<10)why.push('quiet: '+f.month+' posts in the last month');if(s&&!k('published')&&k('declined')+k('removed'))why.push('published none of your posts, and turned down '+(k('declined')+k('removed')));const old=s?.rows.filter(r=>r.state==='pending'&&r.time&&Date.now()-r.time>14*864e5).length;if(old)why.push(old+' of your posts waiting for more than 2 weeks');
   if(why.length)bad.push([link('https://www.facebook.com/groups/'+id+'/',name),why.join(' · ')]);}
  clean.replaceChildren(bad.length?table(['Group','Why'],bad):el('p','hint','No such group so far.'));
 };
 save.onclick=()=>csv('aurora-facebook-group-posts.csv',['group','status','date','post','link','reactions','comments'],rows.map(r=>[r.group,r.state==='missing'?'not found':r.state==='pending'?'waiting':r.state,r.time?new Date(r.time).toISOString().slice(0,10):'',r.text,r.url,r.likes??'',r.comments??'']));
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&(c.groupStatus||c.gpFlags||c.groupNotes||c.gpGroups))paint();});paint();
}

// ---- My posts ----
{
 const box=page('myposts','📈 \u00a0 My posts','My best posts'),go=button('reportGo','Read my posts','primary'),save=button('reportCsv','Download CSV'),sort=el('select'),bar=el('div','mbar'),w=el('div'),[w2,count]=field('reportCount','My newest posts','number',12),[w3,pg]=field('reportPage','My Page (empty = my own profile)','text',''),out=el('div');out.id='reportOut';sort.id='reportSort';count.min=1;count.max=40;pg.placeholder='facebook.com/MyPage';
 for(const [v,t] of [['all','Most reactions, comments and shares'],['likes','Most reactions'],['comments','Most comments'],['shares','Most shares'],['time','Newest']]){const o=el('option',null,t);o.value=v;sort.append(o);}const lab=el('label',null,'Order');lab.htmlFor=sort.id;w.append(lab,sort);bar.append(w3,w2,w,go,save);const [p,stop]=progress('report',go);p.id='reportNote';
 box.append(el('p','hint','Scrolls down your own profile or Page and reads the numbers under your newest posts (up to 40). Nothing is changed.'),bar,p,stop,out);go.onclick=()=>run('report',{count:Number(count.value)||12,page:pg.value.trim()});
 const all=r=>(r.likes||0)+(r.comments||0)+(r.shares||0);let rows=[];
 const paint=async()=>{const {report}=await get('report');save.disabled=!report?.rows?.length;if(!report){out.replaceChildren();return;}const v=r=>sort.value==='all'?all(r):r[sort.value];rows=[...report.rows].sort((a,b)=>(v(b)??-1)-(v(a)??-1));const seen=report.rows.map(all).sort((a,b)=>a-b),mid=seen.length?seen[Math.floor(seen.length/2)]:null;
  out.replaceChildren(el('p','hint',report.me+' · read '+new Date(report.time).toLocaleString()+(mid!=null?' · a normal post of yours gets about '+n(mid)+' reactions, comments and shares':'')),table(['#','Post','Date','Reactions','Comments','Shares'],rows.map((r,i)=>[i+1,link(r.url,r.text||'Open post'),day(r.time),n(r.likes),n(r.comments),n(r.shares)]),[3,4,5]));};
 sort.onchange=paint;save.onclick=()=>csv('aurora-facebook-posts.csv',['date','post','link','reactions','comments','shares'],rows.map(r=>[r.time?new Date(r.time).toISOString().slice(0,10):'',r.text,r.url,r.likes??'',r.comments??'',r.shares??'']));
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.report)paint();});paint();
}

// ---- Never touch ----
{
 const box=page('never','🛡 \u00a0 Never touch','Never touch'),save=button('neverSave','Save list','primary'),out=el('p','hint'),L={friends:'Friends',customers:'Customers',competitors:'Competitors'},areas={};out.id='neverNote';out.setAttribute('role','status');
 box.append(el('p','hint','Aurora always skips these people and Pages, in every task: no reactions, follows, requests, comments or shares. One per line: a profile link, a username or the full name. Best is both the link and the name, because inside groups Facebook shows only the name.'));
 for(const [k,t] of Object.entries(L)){const l=el('label',null,t),a=el('textarea');a.id='never_'+k;a.rows=4;a.placeholder='facebook.com/ana.lopez\nAna López';l.htmlFor=a.id;areas[k]=a;box.append(l,a);}
 box.append(save,out);
 save.onclick=async()=>{const txt=Object.values(areas).map(a=>a.value).join('\n'),s=AuroraEngine.neverSet(txt);if(s.bad.length){out.textContent='⚠ Not saved. These links do not lead to a profile or Page: '+s.bad.slice(0,3).join(', ');return;}await set({neverList:Object.fromEntries(Object.entries(areas).map(([k,a])=>[k,a.value.trim()]))});const c=txt.split(/[,\n]+/).filter(x=>x.trim()).length;out.textContent='✓ Saved. '+c+' line'+(c===1?'':'s')+' on the list.';};
 get('neverList').then(({neverList={}})=>{for(const [k,a] of Object.entries(areas))a.value=neverList[k]||'';});
}

// ---- Real actions: what, when, on whom or where ----
{
 const box=el('div'),head=el('div','card-head'),save=button('actionsCsv','Download actions CSV'),wipe=button('actionsClear','Clear'),span=el('span'),out=el('div');box.id='actions';out.id='actionsOut';span.append(save,' ',wipe);head.append(el('h2',null,'What Aurora really did'),span);
 box.append(head,el('p','hint','Every real reaction, follow, request, comment, share and group post since version 1.7.0. Previews are not in this list. It stays in this browser.'),out);$('history').prepend(box);
 const WORD={like:'React',follow:'Follow',unfollow:'Unfollow',comment:'Comment',friend:'Friend request',join:'Join group',share:'Share',post:'Post in group',shareg:'Share to group'};let log=[];
 const paint=async()=>{log=(await get('actionLog')).actionLog||[];save.disabled=wipe.disabled=!log.length;out.replaceChildren(log.length?table(['When','What','On','Group','Text','Result'],log.slice(-200).reverse().map(x=>[new Date(x.t).toLocaleString(),WORD[x.act]||x.act,x.url&&!x.group?link(x.url,x.on||'Open'):x.on||'',x.group?link(x.url,x.group):'',x.comment||'',x.result])):el('p','hint','No real actions yet.'));};
 save.onclick=()=>csv('aurora-facebook-actions.csv',['time','action','on','group','link','text','result'],log.map(x=>[new Date(x.t).toISOString(),WORD[x.act]||x.act,x.on,x.group,x.url,x.comment,x.result]));
 wipe.onclick=()=>twice(wipe,'Click again to clear',()=>set({actionLog:[]}));
 chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.actionLog)paint();});paint();
}
chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.own)for(const f of lines)f();});for(const f of lines)f();
})();
