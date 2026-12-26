// Group rules in Spanish: which wordings count as a ban on promotion, and which harmless ones must not.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
let body='';const doc={get body(){return{innerText:body};}},ctx={document:doc,AuroraSelectors:{},AuroraDOM:{},chrome:{runtime:{onMessage:{addListener(){}}}}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../groupposts.js'),'utf8'),ctx);
const read=r=>{body='About\nGroup rules from the admins\n'+r;return ctx.AuroraGroupPost.readRules();};let n=0;const check=(m,v)=>{assert(v,m);n++;console.log('PASS '+m);};
for(const r of ['No se permiten publicaciones de spam','Prohibido hacer publicidad','Prohibida la venta de cualquier producto','No publicidad','No se permite promocionar tiendas','No al spam','La publicidad no está permitida','Las promociones serán eliminadas','No vender en el grupo','No promotions or spam'])check('bans: '+r,read(r).blocked);
for(const r of ['Sé amable y respetuoso','No insultar a nadie','Se permiten ventas los viernes','No dudes en publicar tus ventas aquí','Aquí puedes vender y comprar','No compartas información personal','Anuncios importantes en la sección destacada'])check('does not ban: '+r,!read(r).blocked);
check('quotes the promotion rule, not the spam rule',/promocionar tiendas/.test(read('No se permiten publicaciones de spam\nNo se permite promocionar tiendas').reason));
check('quotes the rule about promotion before one about selling a single thing',/promocionar tiendas/.test(read('No se permite venta de licencias\nSé amable\nProhibido promocionar tiendas').reason));check('a selling rule alone is still quoted',/venta de licencias/.test(read('No se permite venta de licencias').reason));
check('admin approval in Spanish',read('Todo será aprobado por un administrador').approval&&!read('Sé amable').approval);
console.log('\n'+n+' Spanish rule checks passed');
