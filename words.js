// Facebook in Spanish: Aurora thinks in the English button names, and this file says how the same button is called in Spanish.
// Only used when Facebook itself is in Spanish. A name that is not listed here is simply not recognised, and then nothing is clicked.
globalThis.AuroraWords={
 on(){return /^es(?:-|$)/i.test(document.documentElement.lang||'');},
 // Reactions: Latin America and Spain use slightly different words.
 REACT:{Like:['Me gusta'],Love:['Me encanta'],Care:['Me importa'],Haha:['Me divierte'],Wow:['Me asombra','Me sorprende'],Sad:['Me entristece'],Angry:['Me enoja','Me enfada']},
 ES:{
  'Leave a comment':['Comentar','Dejar un comentario','Deja un comentario','Escribe un comentario'],'Share':['Compartir'],'Follow':['Seguir'],'Following':['Siguiendo'],'Unfollow':['Dejar de seguir'],
  'Friends':['Amigos'],'Add friend':['Agregar a amigos','Añadir a amigos','Agregar amigo','Añadir amigo'],'Friend request sent':['Solicitud enviada','Solicitud de amistad enviada'],'Cancel request':['Cancelar solicitud','Cancelar la solicitud'],
  'Join group':['Unirte al grupo','Unirse al grupo','Únete al grupo'],'Joined':['Miembro','Te uniste','Te has unido','Eres miembro'],'Message':['Mensaje','Enviar mensaje'],'Edit profile':['Editar perfil'],'Manage':['Administrar','Gestionar'],
  'More':['Más'],'Options':['Opciones'],'Update':['Actualizar'],'Confirm':['Confirmar'],'Close':['Cerrar'],'Cancel':['Cancelar'],'Not now':['Ahora no'],'Back':['Atrás','Volver'],'Post':['Publicar'],'Post comment':['Publicar comentario']
 },
 en(value){
  const t=String(value||'').replace(/\s+/g,' ').trim();if(!t||!this.on())return t;
  const known=this.back.get(t.toLowerCase());if(known)return known;
  // The post owner's name is part of many labels. The same buttons under a comment or a reply keep their full label, so they are never taken for the post's own.
  if(/\b(?:comentario|respuesta) de\b/i.test(t))return t;
  let m;const react=x=>this.names.get(String(x||'').toLowerCase());
  if((m=t.match(new RegExp('^(?:Reaccionar|Reacciona) con «?“?"?('+this.any+')\\b','i'))))return react(m[1]);
  if((m=t.match(new RegExp('^(?:Eliminar|Quitar)(?: la)?(?: reacción)?(?: de)? «?“?"?('+this.any+')\\b','i'))))return'Remove '+react(m[1]);
  if((m=t.match(new RegExp('^Cambiar(?: la)?(?: reacción)?(?: de)? «?“?"?('+this.any+')\\b','i'))))return'Change '+react(m[1])+' reaction';
  if(/^(?:Comentar (?:en )?(?:la|el|una?) |Comentar en )/i.test(t))return'Leave a comment';
  if(/^Compartir (?:(?:la|el|una?) )?(?:publicación|reel|v[ií]deo|foto|álbum|enlace) de /i.test(t))return'Share';
  if(/^(?:Env[ií]a(?:r)? (?:(?:la|el) )?(?:publicación|reel|v[ií]deo|foto) de |Env[ií]a esto a )/i.test(t))return'Send this to friends';
  if(/^(?:Agregar|Añadir) a .+ (?:a (?:tus )?amigos|como amig[oa])$/i.test(t))return'Add friend';
  return t;
 },
 // “Comentar en la publicación de NASA” → who wrote it and what it is.
 owner(value){const m=String(value||'').replace(/\s+/g,' ').match(/^(?:Reacciona|Eliminar|Quitar|Cambiar|Comentar).*?\b(publicación|reel|v[ií]deo|foto) de (.+?)(?:, [\d.,]+ .*)?$/i);return m&&!/\b(?:comentario|respuesta) de\b/i.test(m[0])?{what:{p:'post',r:'reel',v:'video',f:'photo'}[m[1][0].toLowerCase()],who:m[2]}:null;}
};
{const W=AuroraWords;W.names=new Map(Object.entries(W.REACT).flatMap(([k,v])=>v.map(x=>[x.toLowerCase(),k])));W.any=[...W.names.keys()].join('|');W.back=new Map([...W.names,...Object.entries(W.ES).flatMap(([k,v])=>v.map(x=>[x.toLowerCase(),k]))]);}
