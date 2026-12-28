// Reads numbers and dates the way Facebook writes them, in English and Spanish. null always means "could not be read".
globalThis.AuroraFacts={
 NUM:'([\\d.,]+(?:[ \\u00a0]?(?:K|M|B|mil(?:lones)?|mill\\.?)(?![\\p{L}]))?)',
 count(t){
  const m=String(t??'').replace(/\u00a0/g,' ').trim().match(/^([\d.,]+)\s*(K|M|B|millones|mill\.?|mil)?(?![\p{L}\d])/iu);if(!m||!/\d/.test(m[1]))return null;
  if(!m[2])return Number(m[1].replace(/[.,]/g,''));
  const u=m[2].toLowerCase(),n=Number(m[1].replace(',','.'));return Number.isFinite(n)?Math.round(n*(u==='k'||u==='mil'?1e3:u==='b'?1e9:1e6)):null;
 },
 before(text,words){const m=String(text||'').match(new RegExp('(?<![\\d.,])'+this.NUM+'\\s+(?:de\\s+)?(?:'+words+')(?![\\p{L}])','iu'));return m?this.count(m[1]):null;},
 // Never cuts a letter in half: decorated letters and emoji take two places.
 cut:(t,n)=>String(t||'').slice(0,n).replace(/[\uD800-\uDBFF]$/,''),
 // The day on this computer's clock, as 2026-12-27.
 day(t){const d=new Date(t),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());},
 plain:t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim(),
 words:t=>[...new Set(String(t||'').split(/[,\n]+/).map(x=>x.trim()).filter(Boolean))].slice(0,40),
 // "price" also finds "prices"; accents and capitals do not matter.
 says(text,words){const t=' '+this.plain(text).replace(/[^\p{L}\p{N}]+/gu,' ')+' ';return words.some(w=>{const x=this.plain(w).replace(/[^\p{L}\p{N}]+/gu,' ').trim();return !!x&&['','s','es','n'].some(end=>t.includes(' '+x+end+' '));});},
 // Not worth a line: a shared post that is gone, and the "Born on …" event of a profile. Words of the person's own always count.
 junk(box,said){const gone=/^(?:This content isn.t available|This post isn.t available|Este contenido no está disponible|Esta publicación no está disponible)/i,s=String(said||'').trim(),t=String(box?.innerText||'').split('\n').map(x=>x.trim());return s&&!gone.test(s)&&!/^(?:Born on|Nació el)\b/i.test(s)&&!/^(?:[A-Za-z]+ \d{1,2}, |\d{1,2} de \p{L}+ de )\d{4}$/u.test(s)?false:t.some(x=>gone.test(x)||/^(?:Born on|Nació el)\b/i.test(x));},
 // The title of the page or video a post links to.
 linkTitle(box){for(const a of box?.querySelectorAll('a[href]')||[]){let h='';try{h=new URL(a.href).hostname;}catch{}if(!h||/(^|\.)facebook\.com$/.test(h)&&!/^lm?\.facebook\.com$/.test(h)||a.closest('[aria-label*="Comment by" i],[aria-label^="Comentario de" i]'))continue;const t=String(a.innerText||'').split('\n').map(x=>x.replace(/\s+/g,' ').trim()).find(x=>x.length>=12&&!/^(?:https?:\/\/\S+|[\w.-]+\.[a-z]{2,}(?:\/\S*)?)$/i.test(x));if(t)return t;}return'';},
 fold:t=>String(t||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,''),
 MONTHS:{jan:0,ene:0,feb:1,mar:2,apr:3,abr:3,may:4,jun:5,jul:6,aug:7,ago:7,sep:8,oct:9,nov:10,dec:11,dic:11},
 // "3h", "2 d", "Yesterday at 5:03 PM", "May 5", "5 de mayo de 2024" → a moment in time.
 when(text,now=Date.now()){
  const t=this.plain(text).replace(/[·•]/g,' ').replace(/\s+/g,' ').trim();if(!t||t.length>70)return null;let m;const day=864e5;
  if(/^(just now|now|ahora(?: mismo)?|justo ahora)$/.test(t))return now;
  if((m=t.match(/^(?:hace )?(\d{1,3}) ?(minutes?|minutos?|mins?|m|hours?|horas?|hrs?|h|days?|dias?|d|weeks?|semanas?|sem|w|years?|anos?|y)(?: ago)?$/)))return now-Number(m[1])*(m[2][0]==='m'?6e4:m[2][0]==='h'?36e5:m[2][0]==='d'?day:m[2][0]==='w'||m[2][0]==='s'?7*day:365*day);
  if(/^(yesterday|ayer)\b/.test(t))return now-day;
  if((m=t.match(/^(sun|mon|tue|wed|thu|fri|sat|dom|lun|mar|mie|jue|vie|sab)[a-z]*(?: at| a las?| a la)\b/))){const i={sun:0,dom:0,mon:1,lun:1,tue:2,mar:2,wed:3,mie:3,thu:4,jue:4,fri:5,vie:5,sat:6,sab:6}[m[1]],back=(new Date(now).getDay()-i+7)%7||7;return now-back*day;}
  const M='(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|ene|abr|ago|dic)[a-z]*\\.?',W='(?:[a-z]+,? )?',END='(?:,? (?:at|a las?|a la)\\b.*|,? \\d{1,2}:\\d\\d.*)?$';let mo,d,y;
  if((m=t.match(new RegExp('^'+W+M+' (\\d{1,2})(?:,? (\\d{4}))?'+END))))[mo,d,y]=[m[1],m[2],m[3]];
  else if((m=t.match(new RegExp('^'+W+'(\\d{1,2}) (?:de )?'+M+'(?:,? (?:de )?(\\d{4}))?'+END))))[mo,d,y]=[m[2],m[1],m[3]];
  else return null;
  let at=new Date(Number(y)||new Date(now).getFullYear(),this.MONTHS[mo],Number(d),12).getTime();if(!y&&at>now+day){const x=new Date(at);x.setFullYear(x.getFullYear()-1);at=x.getTime();}
  return at>now+day||at<10748e8?null:Math.min(at,now);
 },
 // The date in a post's header. Facebook writes it as a small link, sometimes drawn with shuffled letters.
 date(box){
  const D=AuroraDOM,byId=id=>document.getElementById(id)?.textContent;
  for(const e of box?D.headerLinks(box):[]){
   const said=[e.innerText,e.getAttribute('aria-label'),...[e,...e.querySelectorAll('[aria-labelledby],[aria-label]')].flatMap(x=>[x===e?'':x.getAttribute('aria-label'),...(x.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean).map(byId)]),...[...e.querySelectorAll('use')].map(u=>byId((u.getAttribute('href')||u.getAttribute('xlink:href')||'').replace(/^#/,''))),e.childElementCount&&e.textContent.length<200?D.drawn(e):''];
   for(const t of said){const w=this.when(t);if(w!=null)return w;}
  }
  return null;
 },
 // Reactions, comments and shares under a post. Facebook leaves a number out when it is zero.
 numbers(box){
  const D=AuroraDOM,own=[...box.querySelectorAll('[aria-label],[role="button"],span,div')].filter(e=>D.visible(e)&&!e.closest('[data-ad-preview="message"],[data-ad-comet-preview="message"],[aria-label*="Comment by" i],[aria-label^="Comentario de" i],[aria-label*="Reply by" i],[aria-label^="Respuesta de" i],h2,h3,h4')&&(e.getAttribute('aria-label')||e.textContent.length<60));
  const texts=own.flatMap(e=>[e.getAttribute('aria-label'),e.innerText]).filter(Boolean).map(t=>String(t).replace(/\s+/g,' ').trim()).filter(t=>t.length<140);
  const get=re=>{for(const t of texts){const m=t.match(re);if(m){const n=this.count(m[1]);if(n!=null)return n;}}return null;},N='([\\d.,]+ ?(?:K|M|mil|mill\\.?)?)';
  let likes=get(new RegExp('^(?:All reactions|Todas las reacciones): ?'+N,'i'));
  if(likes==null){const each=new Map();for(const t of texts){const m=t.match(new RegExp('^(Like|Love|Care|Haha|Wow|Sad|Angry|Me gusta|Me encanta|Me importa|Me divierte|Me asombra|Me sorprende|Me entristece|Me enoja|Me enfada): '+N+' (?:people|person|personas?)','i'));if(m)each.set(m[1].toLowerCase(),this.count(m[2]));}if(each.size)likes=[...each.values()].reduce((a,b)=>a+b,0);}
  // "Ana, Bob and 3 others"
  if(likes==null)for(const t of texts){const m=t.match(new RegExp('^(.{2,90}?) (?:and|y) '+N+' (?:others?|(?:personas? )?más)$','i'));if(m){likes=m[1].split(',').length+this.count(m[2]);break;}}
  // A bare number between the Like and the Comment button.
  const like=D.looseLike(box);
  if(likes==null&&like)for(let p=like,k=0;p&&p!==box&&k<5&&likes==null;p=p.parentElement,k++){if([...p.querySelectorAll('[aria-label],[role="button"]')].some(e=>!like.contains(e)&&/^(?:Comment|Leave a comment)/i.test(D.text(e))))break;const m=String(p.innerText||'').replace(/\s+/g,' ').trim().match(new RegExp('^(?:Like |Me gusta )?'+N+'$','i'));if(m)likes=this.count(m[1]);}
  // No sign of reactions next to a Like button that is there: Facebook leaves out a zero.
  if(likes==null&&like&&!texts.some(t=>/reactions?:|reacciones|see who reacted|quién reaccionó|^(?:like|love|care|haha|wow|sad|angry|me gusta|me encanta|me importa|me divierte|me asombra|me entristece|me enoja): /i.test(t)))likes=0;
  return {likes,comments:get(new RegExp('^'+N+' (?:comments?|comentarios?)$','i'))??get(new RegExp(', '+N+' (?:comments?|comentarios?)$','i'))??0,shares:get(new RegExp('^'+N+' (?:shares?|veces compartido|compartidos?)$','i'))??get(new RegExp(', '+N+' (?:shares?|veces compartido)$','i'))??0};
 }
};
