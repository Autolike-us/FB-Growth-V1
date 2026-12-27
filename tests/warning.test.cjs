// Which messages from Facebook end the task, in English and Spanish, and that a comment with the same words does not.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');let passed=0;const check=(n,v)=>{assert(v,n);passed++;console.log('PASS '+n);};
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
 const p=await br.newPage(),run=async(html,lang='en',english=false)=>{await p.setContent(`<html lang="${lang}"><body>${html}</body></html>`);for(const f of ['words.js','selectors.js','engine.js','guard.js','dom.js'])await p.addScriptTag({content:read(f)});return p.evaluate(e=>{const w=AuroraDOM.warning(e);return{w,kind:w&&AuroraGuard.alarm(w)};},english);};
 const box=t=>`<div role="dialog"><h2>${t}</h2></div>`;
 for(const [lang,kind,t] of [['en','warning','You’re temporarily blocked'],['en','warning','We limit how often you can post'],['es','warning','Limitamos la frecuencia con la que puedes publicar'],['es','warning','Tu cuenta está restringida'],['en','captcha','Complete the captcha'],['es','captcha','Verifica que eres humano'],['en','verify','Confirm your identity'],['es','verify','Confirma tu identidad']])check(lang+' “'+t+'” ends the task as '+kind,(await run(box(t),lang)).kind===kind);
 let r=await run(box('Something went wrong. Please try again later.'));check('a passing error only pauses',r.w&&!r.kind);
 r=await run('<div role="dialog"><h2>Ana’s post</h2><div role="article">captcha! We limit how often you can post</div></div><div role="article"><h2>Security check for your home</h2></div>');check('the same words in a post or a comment are ignored',r.w===null);
 check('Spanish is accepted for normal tasks, not for sharing and group posts',(await run('x','es')).w===null&&/Use Facebook in English/.test((await run('x','es',true)).w));
 check('other languages are refused',/Use Facebook in English/.test((await run('x','fr')).w));
 console.log(passed+' warning checks passed');
}finally{await br.close();}})().catch(e=>{console.error(e);process.exit(1);});
