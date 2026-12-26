// Studio extras: "Check Facebook" (does Aurora still recognise Facebook's pages?) and the notice shown after Facebook limits the account.
(()=>{
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const nav=el('button');nav.id='healthTab';nav.textContent='✚   Check Facebook';$('debugTab').before(nav);
const box=el('section','card');box.id='health';box.hidden=true;
const h2=el('h2',null,'Check Facebook'),p=el('p','hint','Facebook changes its pages now and then. This opens your feed, your groups list and one group, and tells you whether Aurora still recognises them. It clicks nothing and sends nothing.');
const go=el('button',null,'✚ Run the check'),list=el('div'),end=el('p','hint'),copy=el('button',null,'Copy report for support');go.type=copy.type='button';go.id='healthGo';list.id='healthList';end.id='healthEnd';copy.id='healthCopy';copy.hidden=true;
box.append(h2,p,go,list,end,copy);$('history').before(box);
{const base=window.tab;window.tab=function(n){base(n);box.hidden=n!=='health';nav.classList.toggle('selected',n==='health');};}
nav.onclick=()=>{tab('health');paint();};
copy.onclick=()=>copyReport(copy,'Copy report for support',300);
go.onclick=async()=>{go.disabled=true;end.textContent='Opening Facebook… this window comes back by itself.';try{const r=await chrome.runtime.sendMessage({action:'health'});if(!r?.ok)throw Error(r?.error||'No answer from Aurora.');}catch(e){end.textContent=e.message;go.disabled=false;}};
const hold=el('div','gp-warn');hold.id='holdBar';hold.hidden=true;const ht=el('p'),hb=el('button',null,'I checked Facebook, allow live tasks');hb.type='button';hb.id='holdClear';hold.append(el('b',null,'Facebook limited this account'),ht,hb);$('banner').before(hold);
hb.onclick=()=>twice(hb,'Click again to allow live tasks',()=>send('clearHold'));
async function paint(){
 const {health:h,fbHold}=await chrome.storage.local.get(['health','fbHold']);
 hold.hidden=!(fbHold?.until>Date.now());if(!hold.hidden)ht.textContent='Live tasks are off until '+new Date(fbHold.until).toLocaleString()+' to protect your account. Preview still works. Open Facebook and read its message before going on.';
 if(!h)return;const running=h.state==='running'&&Date.now()-h.time<120000;go.disabled=running;
 list.replaceChildren(...(h.rows||[]).map(r=>el('div','event k-'+(r.ok?'done':'problem'),(r.ok?'✓ Working · ':'⚠ Problem · ')+r.name+(r.detail?' · '+r.detail:''))));
 const bad=(h.rows||[]).filter(r=>!r.ok).length;copy.hidden=running||!bad;
 end.textContent=running?'Checking…':h.state!=='done'?'The check did not finish. Try again.':(bad?'Something was not recognised. Copy the report and send it to us.':'All good: Aurora recognises Facebook.')+' Checked '+new Date(h.time).toLocaleString()+'.';
}
chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&(c.health||c.fbHold))paint();});
paint();
})();
