const $=s=>document.querySelector(s),h=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),obj=x=>x&&typeof x=='object'&&!Array.isArray(x);
let N={estado:null,listado:null,registro:null,sug:{sugeridas:{},sin_resolver:{},categoria_A_pagina_10:{filas:[]}},linea:false},PR=[],P=null,V={v:'inicio',paso:1},BUS={q:'',sec:'',n:20,ab:null},EL='',ART={q:''};
/* ---------- guardado en el dispositivo ---------- */
const bd=new Promise(ok=>{try{const r=indexedDB.open('taxativo-gt',1);r.onupgradeneeded=()=>r.result.createObjectStore('proyectos',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(null)}catch(e){ok(null)}});
const op=async(modo,f)=>{const d=await bd;if(!d)return null;return new Promise((ok,no)=>{const t=d.transaction('proyectos',modo),r=f(t.objectStore('proyectos'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})};
let tg;const guardar=()=>{if(!P)return;P.mod=Date.now();clearTimeout(tg);tg=setTimeout(yaGuardar,250)};
async function yaGuardar(){clearTimeout(tg);if(!P)return;const c=JSON.parse(JSON.stringify(P));try{if(!await bd)throw 0;await op('readwrite',s=>s.put(c))}catch(e){avisar('No se pudo guardar en este dispositivo. Comparte el archivo para no perderlo.')}}
addEventListener('pagehide',yaGuardar);document.addEventListener('visibilitychange',()=>document.hidden&&yaGuardar());
const S=x=>typeof x=='string'?x:typeof x=='number'?String(x):'';
const nuevoP=t=>({id:t[0]+Date.now().toString(36)+Math.random().toString(36).slice(2,6),tipo:t,nombre:'',exp:'',desc:'',estado:'nuevo',loc:'',sigap:'',mag:'',fila:'',snap:null,fases:['Construcción','Operación','Cierre'].map(n=>({n,a:'',e:'',s:''})),crit:{loc:0,tec:0,car:0},cat:'',concl:'',alc:{},tarifa:'',dec:'',ver:{},req:{},notas:[],op:'',mod:Date.now()});
function sano(x){if(!obj(x)||!['taxar','auditar'].includes(x.tipo))return null;const v=nuevoP(x.tipo);for(const k of['nombre','exp','desc','mag','fila','concl','tarifa','op'])v[k]=S(x[k]);if(/^[\w-]{4,40}$/.test(x.id))v.id=x.id;v.estado=x.estado=='existente'?'existente':'nuevo';v.loc=['fragil','plan','sin'].includes(x.loc)?x.loc:'';v.sigap=['si','no'].includes(x.sigap)?x.sigap:'';for(const k of['cat','dec'])v[k]=NOM[x[k]]?x[k]:'';
 if(Array.isArray(x.fases)&&x.fases.length)v.fases=x.fases.filter(obj).map(f=>({n:S(f.n),a:S(f.a),e:S(f.e),s:S(f.s)}));if(obj(x.crit))for(const k in v.crit)v.crit[k]=[-1,0,1].includes(x.crit[k])?x.crit[k]:0;if(obj(x.snap)&&obj(x.snap.rango))v.snap={num:S(x.snap.num),desc:S(x.snap.desc),rango:x.snap.rango};
 for(const r of REQ){const a=x.alc?.[r[0]],b=x.req?.[r[0]];if(obj(a))v.alc[r[0]]={e:['si','no','?'].includes(a.e)?a.e:undefined,h:S(a.h),x:S(a.x)};if(obj(b))v.req[r[0]]={e:ESTR[b.e]?b.e:undefined,f:S(b.f),n:S(b.n)}}
 if(obj(x.ver))for(const k of['mag','frac','cons'])v.ver[k]=x.ver[k]===true;if(Array.isArray(x.notas))v.notas=x.notas.filter(obj).slice(0,60).map(n=>({t:S(n.t),foto:/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(n.foto)?n.foto:'',cuando:Number(n.cuando)||Date.now()}));v.mod=Number(x.mod)||Date.now();return v}
/* ---------- normas ---------- */
const traer=async u=>{const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw Error(r.status);return r};
const urlDato=(k,ext)=>`normas/${ext=='md'?'markdown':'datos'}/${k}.${ext}?v=${encodeURIComponent(N.estado?.docs?.[k]?.aplicado||'0')}`;
async function normas(){const r=await traer('normas/estado.json');N.linea=!r.headers.get('x-copia');const e=await r.json(),antes=N.estado;N.estado=e;
 const cambio=k=>antes?.docs?.[k]?.aplicado!==e.docs[k]?.aplicado;for(const k of['listado','registro'])if(!N[k]||cambio(k)){const d=await(await fetch(urlDato(k,'json'))).json();indexar(d.filas);d.por=Object.fromEntries(d.filas.map(f=>[f.id,f]));N[k]=d}
 try{N.sug=await(await traer('normas/lecturas-264-2019.json')).json()}catch(_){}
 fetch(urlDato('recsa','md')).catch(()=>{})}
const fila=id=>N.listado?.por[id]||N.registro?.por[id]||null;
const avisos=id=>(N.listado?.avisos||[]).filter(a=>a.id==id).map(a=>a.texto||a.tipo);
const sug=id=>N.listado?.num=='402-2021'?N.sug.sugeridas?.[id]:null;
const pend=id=>N.listado?.num=='402-2021'?N.sug.sin_resolver?.[id]:null;
const corta=id=>fila(id)?.corte;
const mejor=f=>({...f,rango:leerSugerida(sug(f.id).r)});
function res(p=P){const f=fila(p.fila);if(!f)return{f:null,hit:[],cat:''};const av=avisos(f.id),r=calcular(f,p.mag,av.length>0);r.f=f;r.av=av;const s=sug(f.id);if(s){r.s=s;r.sc=calcular(mejor(f),p.mag)}
 if(r.v!=null&&!r.hit.length&&f.id.slice(0,2)!='CR'){const g=parRegistro(N.registro.filas,f);if(g&&calcular(g,p.mag).cat){r.reg=g;r.cat='CR'}}return r}
const catP=(p=P)=>p.cat||res(p).cat||'';
const cambiada=p=>{const f=fila(p.fila);if(!p.fila||!p.snap)return'';if(!f)return'La fila que usaste ya no existe en el listado vigente.';const j=x=>JSON.stringify(Object.entries(x||{}).map(([k,r])=>[k,rango(r)]).sort());return norm(f.desc)!=norm(p.snap.desc)||j(f.rango)!=j(p.snap.rango)?'La fila de este proyecto cambió en el listado. Revisa la categoría.':''};
const fecha=t=>{const d=new Date(t);return isNaN(d)?'sin fecha':d.toLocaleDateString('es-GT',{day:'numeric',month:'long',year:'numeric'})};
const dia=s=>fecha(/^\d{4}-\d\d-\d\d$/.test(s)?s+'T12:00':s);
const min=t=>t.charAt(0)+t.slice(1).toLowerCase(),zona=f=>f.id.startsWith('CR')?'Registro, '+f.sector.replace('Sector ','').toLowerCase():(f.id.startsWith('14')?'Áreas protegidas, ':'')+(f.id.startsWith('14')?min((f.sub||f.sector).replace(/^\w+\. /,'')).toLowerCase():min((f.sub||f.sector).replace(/^\w+\. /,'')));
const orden=l=>P?.sigap=='si'?l:[...l.filter(f=>!f.id.startsWith('14')),...l.filter(f=>f.id.startsWith('14'))];
/* ---------- piezas ---------- */
const ESTR={'':'Pendiente',ok:'Cumple',ob:'Observación',fa:'Falta',na:'No aplica'},EST={si:'Aplica','?':'Confirmar',no:'No aplica'};
const inp=(l,p,v,x='')=>`<label>${l}<input data-p="${p}" value="${h(v)}" ${x}></label>`,ta=(l,p,v,x='')=>`<label>${l}<textarea data-p="${p}" ${x}>${h(v)}</textarea></label>`,sel=(l,p,v,o,x='')=>`<label>${l}<select data-p="${p}" ${x}>${Object.entries(o).map(([k,n])=>`<option value="${k}" ${k==(v??'')?'selected':''}>${n}</option>`).join('')}</select></label>`,chk=(l,p,v)=>`<label class="k"><input type="checkbox" data-p="${p}" ${v?'checked':''}>${l}</label>`;
const cab=(t,s)=>`<header class="cab"><h1>${h(t)}</h1><div class="m">${h(s)}</div></header>`;
const nav=a=>`<nav id="nav"><div>${[['inicio','Inicio'],['listado','Listado'],['normas','Normas']].map(([k,n])=>`<button data-v="${k}" ${a==k?'aria-current="page"':''}>${n}</button>`).join('')}</div></nav>`;
const pie=(sig,txt)=>`<nav id="nav"><div><button class="b" data-paso="${V.paso-1}">Atrás</button><button class="p" data-paso="${sig}">${txt}</button></div></nav>`;
const refF=f=>f.id.startsWith('CR')?`Listado de registro ${N.registro.num}, ${f.sector.toLowerCase()}, fila ${f.no}, pág. ${f.pag}`:`Listado ${N.listado.num}, ${[f.sector,f.sub].filter(Boolean).map(x=>x.toLowerCase().replace(/^[a-z]?\w{0,2}\. /,'')).join(', ')}, fila ${f.no}, pág. ${f.pag}`;
const rangos=(R,on)=>Object.keys(R).map(c=>`<div class="r ${on?.includes(c)?'on':''}"><b>${NOM[c]}</b><span>${h(rango(R[c]))}</span></div>`).join('');
function notasFila(f){const o=[],av=avisos(f.id),s=sug(f.id),p=pend(f.id);if(f.nota&&/[a-z]{4}/i.test(f.nota))o.push(`<div class="n i">${h(f.nota)}</div>`);if(av.length)o.push(`<div class="n w"><b>El documento oficial es contradictorio aquí.</b> ${h(av.join('. '))}.${p?' '+h(p):''}</div>`);
 if(s)o.push(`<div class="n i"><b>Lectura sugerida según el 264-2019</b> (acuerdo anterior, pág. ${s.pag}): ${h(s.r)}. No sustituye al texto vigente.</div>`);if(corta(f.id))o.push(`<div class="n w">En el PDF vigente esta tabla está cortada y no se ve la categoría A.${N.sug.categoria_A_pagina_10?.filas?.includes(f.id)?' En el 264-2019 esa columna está vacía.':''}</div>`);return o.join('')}
function elegir(){const c=EL||[P.nombre,P.desc].join(' '),l=orden(buscarFilas(N.listado.filas,c,EL?12:6)),g=buscarFilas(N.registro.filas,c,EL?5:2),b=f=>`<button class="li" data-fila="${f.id}"><span>${h(f.desc)}<br><span class="m">${h(zona(f))}, en ${h(f.unidad.toLowerCase())}</span></span><span class="et">Usar</span></button>`;
 return l.length||g.length?l.map(b).join('')+g.map(b).join(''):`<p class="m">${c.trim()?'No encontré filas parecidas. Prueba con otras palabras.':'Escribe la actividad para buscar su fila.'}</p>`}
function bloqueFila(){const f=fila(P.fila);return f?`<div class="t"><h2>Fila del listado</h2><div>${h(f.desc)}<div class="m">${h(refF(f))}</div></div><button data-a="quitarfila">Cambiar fila</button></div>`:`<div class="t"><h2>¿Qué fila le corresponde?</h2><label>Buscar en el listado<input data-el value="${h(EL)}" placeholder="Hotel, granja, lotificación" enterkeyhint="search"></label><div id="el">${elegir()}</div></div>`}
/* ---------- resultado ---------- */
function resultado(){const r=res(),c=catP();if(!r.f)return'<div class="n i">Elige una fila del listado para calcular la categoría.</div>';let o='';
 if(r.v==null)o+=`<div class="n i">Escribe la magnitud en ${h(r.f.unidad.toLowerCase())}.</div>`;
 else{o+=`<div class="m">${P.cat?'Categoría que adoptaste':r.cat=='CR'&&r.reg?'Categoría probable, por el listado de registro':'Categoría probable'}</div><div class="big">${c?NOM[c]:r.hit.length>1?r.hit.map(x=>NOM[x]).join(' o '):'Sin definir'}</div>`;
  if(c)o+=`<div class="m">De ${IMP[c]}</div>`;
  if(P.cat&&r.cat&&P.cat!=r.cat)o+=`<div class="n w">El cálculo da ${NOM[r.cat]}. Explica tu decisión en la conclusión.</div>`;
  if(!r.cat&&r.hit.length>1)o+=`<div class="n w">La magnitud cabe en ${r.hit.length} categorías. Decide y sustenta.</div>`;
  else if(!r.cat&&!r.hit.length)o+='<div class="n w">La magnitud no cae en ningún rango legible de esta fila. Puede requerir una solicitud de categorización al MARN (RECSA, art. 18).</div>';
  if(r.sc?.cat&&r.sc.cat!=c)o+=`<div class="n i">Con la lectura sugerida del 264-2019 sería <b>${NOM[r.sc.cat]}</b>.</div>`;
  if(r.cerca&&r.cerca.pct<=10)o+=`<div class="n w">${r.cerca.d?`A ${fmt(r.cerca.d)} del límite de ${fmt(r.cerca.x)}.`:`Justo en el límite de ${fmt(r.cerca.x)}.`} Si el proyecto puede crecer, conviene cotizar las dos categorías.</div>`}
 return o+`<div>${rangos(r.f.rango,r.hit)}${r.reg?rangos(r.reg.rango,['CR']):''}</div>`+notasFila(r.f)}
const cotizar=()=>{const c=catP();return c?`<div class="t"><h2>Para cotizar</h2><div><div class="m">Instrumento</div>${INSTR[P.estado][c]}</div><div><div class="m">Quién puede elaborarlo</div>${QUIEN(c)}</div></div>`:''};
const CRI=[['loc','¿Está en un área ambientalmente frágil?',[['No',0],['Sí',1]]],['tec','¿Cómo influyen la tecnología y las normas?',[['Menos impacto',-1],['Igual',0],['Más impacto',1]]],['car','¿Algo cambia el impacto, aparte del tamaño?',[['Menos impacto',-1],['Igual',0],['Más impacto',1]]]];
function discusion(){const c=catP(),u=Object.values(P.crit),up=u.includes(1),dn=u.includes(-1),i=['CR',...CATS].indexOf(c),s=['CR',...CATS];if(!c)return['i','Define primero la categoría','Vuelve al paso anterior y completa la fila y la magnitud.'];
 if(up&&dn)return['w','Hay razones en ambos sentidos','Explica en tu conclusión cuáles pesan más.'];if(up)return['w',c=='A'?'Se queda en A, la más alta':'Podría subir a '+NOM[s[i+1]],'Conviene advertirlo en la cotización.'];if(dn)return['o',i<1?'Ya es la más baja':'Podría bajar a '+NOM[s[i-1]],'Habría que sustentarlo ante el MARN.'];return['i','Se queda en '+NOM[c],'No marcaste razones para cambiarla.']}
const dHtml=()=>{const d=discusion();return`<div class="n ${d[0]}"><b>${d[1]}</b><br>${d[2]}</div>`};
const estA=r=>P.alc[r[0]]?.e||regla(r,P,catP());
function total(){let a=0,b=0;for(const r of REQ)if(estA(r)!='no'){a+=num(P.alc[r[0]]?.h)||0;b+=num(P.alc[r[0]]?.x)||0}const t=num(P.tarifa)||0;return`<div class="r"><b>Tus horas</b><span>${fmt(a)} h × Q${fmt(t)}</span></div><div class="r"><b>Costos externos</b><span>Q${fmt(b)}</span></div><div class="r on"><b>Subtotal</b><span>Q${fmt(a*t+b)}</span></div>`}
/* ---------- auditoría ---------- */
const reqA=()=>REQ.filter(r=>P.req[r[0]]?.e||regla(r,P,P.dec||catP())!='no');
function hallazgos(){const o=[],r=res(),add=(t,ref,g)=>o.push({t,ref,g});if(P.dec&&r.f&&r.v!=null){if(r.cat&&r.cat!=P.dec)add(`La categoría declarada es ${NOM[P.dec]} y el listado indica ${NOM[r.cat]}`,refF(r.reg||r.f),2);else if(!r.cat)add(r.hit.length>1?`La categoría admite varias lecturas: ${r.hit.map(c=>NOM[c]).join(' o ')}`:'La magnitud no cae en un rango claro del listado',refF(r.f),1)}
 if(P.ver.mag!==true)add('Confirmar que la magnitud coincide con los planos','Art. 21 BIS',0);if(P.ver.frac!==true)add('Descartar fraccionamiento del proyecto','Art. 18',0);if(P.ver.cons!==true&&P.dec&&P.dec!='C'&&P.dec!='CR')add(`Confirmar la licencia de quien elaboró el instrumento: ${QUIEN(P.dec).toLowerCase()}`,'Art. 21 TER, A II a IV',0);
 for(const x of REQ){const e=P.req[x[0]];if(e?.e=='fa')add('Falta: '+x[1]+(e.n?'. '+e.n:''),x[2]+(e.f?', folio '+e.f:''),2);if(e?.e=='ob')add(x[1]+(e.n?': '+e.n:''),x[2]+(e.f?', folio '+e.f:''),1)}return o.sort((a,b)=>b.g-a.g)}
/* ---------- documentos ---------- */
const L=a=>a.length?a.map(x=>'• '+x).join('\n'):'• Ninguno';
const BASE=()=>`Base: RECSA, Acuerdo Gubernativo ${N.estado.docs.recsa?.num||'137-2016'} y sus reformas; Listado Taxativo, Acuerdo Ministerial ${N.listado.num}; listado de registro ${N.registro.num}. Normas revisadas el ${fecha(N.estado.revisado)}.`;
function memoria(){const r=res(),c=catP(),d=discusion(),m=P.fases.flatMap(f=>[f.a,f.e,f.s].flatMap((x,i)=>lin(x).map(l=>`${f.n}, ${['actividad','entrada','salida'][i]}: ${l} → ${factores(l).join('; ')||'por definir por el consultor'}`)));
 return`MEMORIA DE CATEGORIZACIÓN
Borrador de apoyo del consultor

Proyecto: ${P.nombre||'Sin nombre'}
${P.desc?P.desc+'\n':''}Situación: ${P.estado=='nuevo'?'proyecto nuevo':'ya existe u opera'}
Localización: ${{fragil:'área ambientalmente frágil',plan:'con planificación territorial',sin:'sin planificación territorial','':'por confirmar'}[P.loc]}
Dentro del SIGAP: ${{si:'sí',no:'no','':'por confirmar'}[P.sigap]}

1. CATEGORÍA
Actividad: ${r.f?r.f.desc:'pendiente'}
Fuente: ${r.f?refF(r.f):'pendiente'}${r.reg?'\nRegistro: '+refF(r.reg):''}
Magnitud: ${P.mag||'pendiente'} ${r.f&&P.mag?r.f.unidad.toLowerCase():''}
Resultado del listado: ${r.cat?NOM[r.cat]:r.hit.length>1?r.hit.map(x=>NOM[x]).join(' o ')+', por contradicción del documento':'sin resultado único'}${r.av?.length?'\nAdvertencia: '+r.av.join('. ')+'.':''}${r.s?'\nReferencia no vigente (264-2019): '+r.s.r+'.':''}
Categoría adoptada: ${c?NOM[c]:'pendiente'}
${c?`Instrumento: ${INSTR[P.estado][c]}\nPuede elaborarlo: ${QUIEN(c)}\n`:''}
2. DISCUSIÓN (RECSA, artículo 18)
${CRI.map(([k,t,o])=>`• ${t} ${o.find(x=>x[1]==P.crit[k])[0]}.`).join('\n')}
Lectura: ${d[1]}. ${d[2]}
Conclusión del consultor: ${P.concl||'pendiente'}

3. ALCANCE
Aplica:
${L(REQ.filter(x=>estA(x)=='si').map(x=>`${x[1]} (${x[2]})`))}
Por confirmar:
${L(REQ.filter(x=>estA(x)=='?').map(x=>`${x[1]} (${x[2]})`))}

4. ASPECTOS E IMPACTOS INICIALES
${L(m)}

${BASE()}
La categoría definitiva la resuelve el MARN.`}
function informe(){const r=res(),H=hallazgos(),q=e=>REQ.filter(x=>P.req[x[0]]?.e==e);return`INFORME TÉCNICO DE REVISIÓN
Expediente: ${P.exp||'sin número'}
Proyecto: ${P.nombre||'Sin nombre'}
Fecha: ${fecha(Date.now())}

1. CATEGORÍA
Declarada: ${P.dec?NOM[P.dec]:'pendiente'}
Según el listado: ${r.cat?NOM[r.cat]:r.hit.length>1?r.hit.map(x=>NOM[x]).join(' o '):'sin resultado único'}
Actividad: ${r.f?r.f.desc:'pendiente'}
Magnitud: ${P.mag||'pendiente'} ${r.f&&P.mag?r.f.unidad.toLowerCase():''}
Fuente: ${r.f?refF(r.f):'pendiente'}${r.s?'\nReferencia no vigente (264-2019): '+r.s.r+'.':''}

2. HALLAZGOS
${L(H.map(x=>`${x.t} (${x.ref})`))}

3. REQUISITOS QUE CUMPLEN
${L(q('ok').map(x=>`${x[1]}${P.req[x[0]].f?', folio '+P.req[x[0]].f:''}`))}

4. SIN REVISAR
${L(reqA().filter(x=>!P.req[x[0]]?.e).map(x=>x[1]))}

5. NOTAS DE CAMPO
${L(P.notas.map(n=>`${fecha(n.cuando)}: ${n.t||'fotografía'}${n.foto?' (con foto)':''}`))}

6. OPINIÓN TÉCNICA
${P.op||'Pendiente'}

${BASE()}`}
const observ=()=>`OBSERVACIONES PARA EL PROPONENTE
Expediente: ${P.exp||'sin número'}
Proyecto: ${P.nombre||'Sin nombre'}

De la revisión del expediente se solicita atender lo siguiente:

${hallazgos().filter(x=>x.g).map((x,i)=>`${i+1}. ${x.t}.\n   Referencia: ${x.ref}.`).join('\n')||'Sin observaciones registradas.'}

${BASE()}`;
/* ---------- pantallas ---------- */
const W={
inicio(){const e=N.estado,p=Object.values(e.docs).some(d=>d.pendiente),ult=e.historial.find(x=>!x.primera&&Date.now()-new Date(x.cuando)<30*864e5),viejo=Date.now()-new Date(e.revisado)>4*864e5;
 const n=!N.linea?['w','Sin internet: usas la última versión descargada']:viejo?['w','El MARN no se ha podido revisar en varios días']:p?['w','Hay un documento nuevo por verificar']:ult?['i','Cambió: '+ult.doc]:['o','Sin cambios en las normas'];
 return cab('Asistente taxativo',`Normas revisadas el ${fecha(e.revisado)}`)+`<button class="n ${n[0]} f" style="border:0;justify-content:space-between;text-align:left" data-v="normas"><span>${h(n[1])}</span><span style="flex:0 0 auto">Ver</span></button><button class="gran az" data-nuevo="taxar"><b>Taxar</b><span>Encuentra la categoría probable, arma el alcance y prepara la cotización.</span></button><button class="gran cl" data-nuevo="auditar"><b>Auditar</b><span>Revisa un expediente: categoría declarada, requisitos y hallazgos.</span></button><div class="t"><h2>Recientes</h2><div>${PR.sort((a,b)=>b.mod-a.mod).map(p=>{const c=p.tipo=='taxar'?catP(p):p.dec,z=cambiada(p);return`<button class="li" data-abrir="${p.id}"><span>${h(p.nombre||'Sin nombre')}<br><span class="m">${p.tipo=='taxar'?'Taxación':'Auditoría'}, ${fecha(p.mod)}</span></span><span class="et ${z?'w':'i'}">${z?'Cambió la norma':c?NOM[c]:'En curso'}</span></button>`}).join('')||'<p class="m">Aquí verás tus proyectos. Se guardan solo en este dispositivo.</p>'}</div><button data-a="importar">Abrir archivo de un colega</button></div>`+nav('inicio')},
taxar(){const k=V.paso,z=cambiada(P),aviso=z?`<div class="n w">${z}</div>`:'',c=cab(P.nombre||'Proyecto nuevo',k>4?'Taxar: memoria':`Taxar, paso ${k} de 4: ${['proyecto','categoría','revisar la categoría','alcance y cotización'][k-1]}`)+aviso;
 if(k==1)return c+`<div class="t">${inp('Nombre del proyecto','nombre',P.nombre)}${ta('Descripción','desc',P.desc,'placeholder="Qué es, qué hace y de qué tamaño"')}<div class="g">${sel('Situación','estado',P.estado,{nuevo:'Proyecto nuevo',existente:'Ya existe u opera'})}${sel('Localización','loc',P.loc,{'':'Por confirmar',fragil:'Área ambientalmente frágil',plan:'Con planificación territorial',sin:'Sin planificación territorial'})}${sel('¿Dentro del SIGAP?','sigap',P.sigap,{'':'Por confirmar',si:'Sí',no:'No'})}</div></div><div class="t"><h2>Fases</h2><p class="m">Un elemento por línea. Con esto se arman los requisitos y los impactos.</p>${P.fases.map((f,i)=>`<details ${V.fase==i?'open':''} data-fase="${i}"><summary>${h(f.n||'Fase')}</summary>${inp('Nombre de la fase',`fases.${i}.n`,f.n)}${ta('Actividades',`fases.${i}.a`,f.a)}${ta('Entradas',`fases.${i}.e`,f.e)}${ta('Salidas',`fases.${i}.s`,f.s)}${P.fases.length>1?`<button class="x" data-qf="${i}">Quitar fase</button>`:''}</details>`).join('')}<button data-a="fase">Agregar fase</button></div>${acciones()}`+`<nav id="nav"><div><button class="b" data-v="inicio">Inicio</button><button class="p" data-paso="2">Ver categoría</button></div></nav>`;
 if(k==2){const f=fila(P.fila);return c+bloqueFila()+(f?`<div class="t">${inp('Magnitud, en '+h(f.unidad.toLowerCase()),'mag',P.mag,'inputmode="decimal"')}<div id="res" class="t" style="padding:0" aria-live="polite">${resultado()}</div></div><div id="cot">${cotizar()}</div><div class="t">${sel('¿Adoptas otra categoría?','cat',P.cat,Object.assign({'':'No, usar la calculada'},NOM),'data-re')}</div>`:'')+pie(3,'Revisar la categoría')}
 if(k==3){const c0=catP();return c+`<div class="t"><div><h2>${c0?'Por tamaño es '+NOM[c0]:'Falta la categoría'}</h2><p class="m">El MARN puede cambiarla por estas tres razones (RECSA, art. 18).</p></div>${CRI.map(([q,t,o])=>`<div><div style="margin-bottom:6px;font-weight:500">${t}</div><div class="seg">${o.map(x=>`<button data-c="${q}" data-n="${x[1]}" aria-pressed="${P.crit[q]==x[1]}">${x[0]}</button>`).join('')}</div></div>`).join('')}</div>${dHtml()}<div class="t">${ta('Tu conclusión, para la memoria','concl',P.concl)}</div>`+pie(4,'Ver alcance')}
 if(k==4)return c+`<div class="t"><h2>Entregables</h2><p class="m">Sugeridos por la categoría y por lo que escribiste. Confírmalos con los términos de referencia vigentes.</p>${REQ.map(r=>`<div class="req"><div>${r[1]}<div class="m">${r[2]}</div></div><div class="g">${sel('Estado',`alc.${r[0]}.e`,estA(r),EST)}${inp('Horas',`alc.${r[0]}.h`,P.alc[r[0]]?.h,'inputmode="decimal"')}${inp('Externo',`alc.${r[0]}.x`,P.alc[r[0]]?.x,'inputmode="decimal" placeholder="Q"')}</div></div>`).join('')}</div><div class="t"><h2>Base de cotización</h2>${inp('Tu tarifa por hora, en quetzales','tarifa',P.tarifa,'inputmode="decimal"')}<div id="tot">${total()}</div><p class="m">No incluye impuestos ni pagos al MARN.</p></div>`+pie(5,'Generar memoria');
 return c+docu(memoria())+`<nav id="nav"><div><button class="b" data-paso="4">Atrás</button><button class="p" data-v="inicio">Terminar</button></div></nav>`},
auditar(){const k=V.paso,z=cambiada(P),c=cab(P.nombre||'Expediente nuevo',k>3?'Auditar: '+(k==4?'informe técnico':'observaciones'):`Auditar, paso ${k} de 3: ${['categoría','requisitos','hallazgos'][k-1]}`)+(z?`<div class="n w">${z}</div>`:'');
 if(k==1){const f=fila(P.fila),r=res();return c+`<div class="t">${inp('Nombre del proyecto','nombre',P.nombre)}<div class="g">${inp('Número de expediente','exp',P.exp)}${sel('Categoría declarada','dec',P.dec,Object.assign({'':'Elegir'},NOM),'data-re')}${sel('Situación','estado',P.estado,{nuevo:'Proyecto nuevo',existente:'Ya existe u opera'})}${sel('¿Dentro del SIGAP?','sigap',P.sigap,{'':'Por confirmar',si:'Sí',no:'No'})}</div>${ta('Descripción y salidas relevantes','desc',P.desc)}</div>`+bloqueFila()+(f?`<div class="t">${inp('Magnitud del expediente, en '+h(f.unidad.toLowerCase()),'mag',P.mag,'inputmode="decimal"')}<div id="res" class="t" style="padding:0" aria-live="polite">${resultado()}</div></div><div id="cot"></div>`:'')+`<div class="t"><h2>Verifica en el expediente</h2>${chk('La magnitud coincide con los planos','ver.mag',P.ver.mag)}${chk('No hay señales de fraccionamiento','ver.frac',P.ver.frac)}${chk('Quien lo elaboró tiene la licencia que exige la categoría','ver.cons',P.ver.cons)}</div>${acciones()}`+`<nav id="nav"><div><button class="b" data-v="inicio">Inicio</button><button class="p" data-paso="2">Revisar requisitos</button></div></nav>`}
 if(k==2)return c+`<div class="t"><h2 id="pr">${prog()}</h2><p class="m">Lo que marques como falta u observación pasa a los hallazgos.</p>${reqA().map(r=>{const e=P.req[r[0]]||{};return`<div class="req"><div>${r[1]}<div class="m">${r[2]}${regla(r,P,P.dec||catP())=='?'?', según el proyecto':''}</div></div><div class="g h2">${sel('Estado',`req.${r[0]}.e`,e.e,ESTR)}${inp('Folio',`req.${r[0]}.f`,e.f)}${inp('Nota',`req.${r[0]}.n`,e.n)}</div></div>`}).join('')}</div>`+pie(3,'Ver hallazgos');
 if(k==3)return c+`<div class="t"><h2>Hallazgos</h2>${hallazgos().map(x=>`<div class="req"><div><span class="et ${x.g?'w':''}">${['Por verificar','Observación','Importante'][x.g]}</span><div style="margin-top:6px">${h(x.t)}</div><div class="m">${h(x.ref)}</div></div></div>`).join('')||'<p class="m">Sin hallazgos.</p>'}</div><div class="t"><h2>Notas de campo</h2>${P.notas.map((n,i)=>`<div class="req">${n.foto?`<img class="foto" src="${n.foto}" alt="Foto de campo ${i+1}">`:''}${ta(fecha(n.cuando),`notas.${i}.t`,n.t)}<button class="x" data-qn="${i}">Quitar nota</button></div>`).join('')}<div class="f"><button data-a="nota">Agregar nota</button><button data-a="foto">Agregar foto</button></div></div><div class="t">${ta('Opinión técnica del revisor','op',P.op)}</div><button data-paso="5">Observaciones para el proponente</button>`+pie(4,'Informe técnico');
 return c+docu(k==4?informe():observ())+(k==4?P.notas.filter(n=>n.foto).map((n,i)=>`<div class="t"><img class="foto" src="${n.foto}" alt="Foto de campo ${i+1}"><div class="m">${h(n.t)}</div></div>`).join(''):'')+`<nav id="nav"><div><button class="b" data-paso="3">Atrás</button><button class="p" data-v="inicio">Terminar</button></div></nav>`},
listado(){const ss=[...new Set(N.listado.filas.map(f=>f.sector))];return cab('Listado taxativo',`${N.listado.num}: ${N.listado.filas.length} filas. Registro: ${N.registro.filas.length}`)+`<div class="t"><label>Busca una actividad<input id="q" value="${h(BUS.q)}" placeholder="Hotel, granja, lotificación" enterkeyhint="search"></label><label>Sector<select id="sec"><option value="">Todos</option>${ss.map(s=>`<option value="${h(s)}" ${BUS.sec==s?'selected':''}>${h(min(s.replace(/^\d+\. /,'')))}</option>`).join('')}<option value="CR" ${BUS.sec=='CR'?'selected':''}>Solo actividades de registro</option><option value="!" ${BUS.sec=='!'?'selected':''}>Solo filas con contradicciones</option></select></label></div><div id="lis" style="display:grid;gap:10px">${lista()}</div>`+nav('listado')},
normas(){const e=N.estado;return cab('Normas y actualizaciones',N.linea?'En línea. Fuente: sitio oficial del MARN':'Sin internet. Última copia descargada')+`<div class="t"><h2>Documentos en uso</h2><p class="m">Última revisión automática: ${fecha(e.revisado)}</p>${Object.entries(e.docs).map(([k,d])=>`<div class="req"><div class="f" style="align-items:center"><div><b>${h(d.nombre)}</b><div class="m">${h(d.num||'')}, publicado en el sitio el ${dia(d.fecha)}${d.filas?', '+d.filas+' filas':''}</div></div><span class="et ${d.pendiente?'w':'o'}" style="flex:0 0 auto">${d.pendiente?'Por verificar':'Vigente'}</span></div>${d.pendiente?`<div class="n w">Hay un PDF nuevo que no se pudo confirmar: ${h(d.pendiente.motivos.join('; '))}. Se usa la versión anterior. ${enl(d.pendiente.url,'Ver el nuevo')}</div>`:''}${d.alerta?`<div class="n w">${h(d.alerta)}.</div>`:''}<div class="f">${enl(d.url,'PDF oficial','bt')}${k=='recsa'?'<button data-v="recsa">Leer artículos</button>':'<button data-v="listado">Ver filas</button>'}</div></div>`).join('')}</div><div class="t"><h2>Qué cambió</h2>${e.historial.slice(0,15).map(x=>`<div class="req"><div><b>${h(x.doc)}</b> ${h(x.num)}<div class="m">${fecha(x.cuando)}</div></div>${x.primera?'<div>Primera versión cargada en la app.</div>':x.cambios.length?x.cambios.slice(0,30).map(c=>`<div>${h(c.desc)}<div class="m">${h(c.tipo)}${c.cat?', '+h(c.cat):''}${c.antes?': antes '+h(c.antes):''}${c.ahora?', ahora '+h(c.ahora):''}</div></div>`).join('')+(x.cambios.length>30?`<div class="m">Y ${x.cambios.length-30} cambios más.</div>`:''):'<div>Se publicó otra versión del documento, sin cambios en las filas.</div>'}</div>`).join('')}</div>${e.novedades?.length?`<div class="t"><h2>Otras publicaciones recientes</h2><p class="m">Podrían reformar una norma. Revísalas.</p>${e.novedades.slice(0,10).map(n=>`<div class="req">${enl(n.url,h(decodeURIComponent(n.url.split('/').pop()).replace(/\.pdf$/,'').replace(/[-_]+/g,' ')))}<div class="m">${dia(n.fecha)}</div></div>`).join('')}</div>`:''}<div class="t"><h2>Alcance de esta app</h2><p>Propone y sustenta; el criterio es del consultor y la categoría la resuelve el MARN. ${N.listado.filas.filter(f=>avisos(f.id).length).length} filas del listado oficial tienen contradicciones y están señaladas.</p></div>`+nav('normas')},
recsa(){return cab('RECSA',`Acuerdo Gubernativo ${N.estado.docs.recsa?.num||''} y sus reformas`)+`<div class="t"><label>Busca por número o palabra<input id="qa" value="${h(ART.q)}" placeholder="18, fraccionamiento, licencia" enterkeyhint="search"></label></div><div id="arts" style="display:grid;gap:10px"><p class="m">Abriendo el reglamento…</p></div>`+nav('normas')}};
const enl=(u,t,c='')=>/^https:\/\/([\w-]+\.)*marn\.gob\.gt\//.test(u)?`<a class="${c}" href="${h(u)}" target="_blank" rel="noopener">${t}</a>`:'';
const prog=()=>{const l=reqA(),r=l.filter(x=>P.req[x[0]]?.e).length;return`${r} de ${l.length} requisitos revisados`};
const acciones=()=>`<div class="f"><button data-a="compartir">Compartir con mi equipo</button><button data-a="borrar">Eliminar</button></div>`;
const docu=t=>`<div class="f np"><button data-a="copiar">Copiar</button><button data-a="imprimir">Imprimir o PDF</button><button data-a="compartir">Compartir proyecto</button></div><div class="t"><div class="doc" id="doc">${h(t)}</div></div>`;
function lista(){let F=BUS.sec=='CR'?N.registro.filas:N.listado.filas;const todas=!BUS.sec;if(BUS.sec=='!'){const s=new Set(N.listado.avisos.map(a=>a.id));F=F.filter(f=>s.has(f.id))}else if(BUS.sec&&BUS.sec!='CR')F=F.filter(f=>f.sector==BUS.sec);
 let R=BUS.q.trim()?buscarFilas(Object.assign([...F],{_df:(BUS.sec=='CR'?N.registro:N.listado).filas._df}),BUS.q,200):F;if(BUS.q.trim()&&todas)R=[...R,...buscarFilas(N.registro.filas,BUS.q,10)];
 return(R.slice(0,BUS.n).map(f=>{const o=BUS.ab==f.id,w=avisos(f.id).length;return`<div class="t" style="gap:10px;padding:4px 20px ${o?16:4}px"><button class="li" data-ab="${f.id}" aria-expanded="${o}"><span>${h(f.desc)}<br><span class="m">${h(zona(f))}, en ${h(f.unidad.toLowerCase())}</span></span>${f.id.startsWith('CR')?'<span class="et i">Registro</span>':w?'<span class="et w">Revisar</span>':''}</button>${o?`<div>${rangos(f.rango)||'<p class="m">El documento no trae límites para esta fila.</p>'}</div>${notasFila(f)}<p class="m">${h(f.act)} CIIU ${h(f.ciiu)}. ${h(refF(f))}</p><button class="p" data-tf="${f.id}">Taxar con esta fila</button>`:''}</div>`}).join('')||'<div class="t"><p>No encontré esa actividad. Si no está en el listado, el MARN determina la categoría a solicitud del interesado (RECSA, art. 18).</p></div>')+(R.length>BUS.n?`<button data-a="mas">Mostrar más (${R.length-BUS.n})</button>`:'')}
async function articulos(){if(!ART.l){try{const t=await(await fetch(urlDato('recsa','md'))).text();ART.l=t.split(/\n### /).slice(1).map(x=>{const i=x.indexOf('\n');return{t:x.slice(0,i).trim(),x:x.slice(i).replace(/\n## .*$/gm,'').replace(/([^\n.:;”"])\n(?=[^\n])/g,'$1 ').trim()}})}catch(e){if($('#arts'))$('#arts').innerHTML='<div class="n w">No se pudo abrir el reglamento. Conéctate a internet una vez para descargarlo.</div>';return}}
 if(!$('#arts'))return;const q=norm(ART.q).trim(),m=q.match(/^(?:art\w*\.? )?(\d+)( \w+)?$/),l=ART.l.filter(a=>m?new RegExp('^articulo '+m[1]+(m[2]||'')+'\\b').test(norm(a.t)):q.split(/\s+/).every(w=>norm(a.t+' '+a.x).includes(w)));
 $('#arts').innerHTML=(q?`<p class="m">${l.length} ${l.length==1?'artículo':'artículos'}</p>`:'')+l.slice(0,25).map(a=>`<details class="t" ${m?'open':''}><summary>${h(a.t.replace(/\.-?$/,''))}: ${h(a.x.replace(/^\{[\s\S]*?as[ií]:\s*\}\s*/,'').replace(/^[“"]/,'').split(/\.\s/)[0].slice(0,80))}</summary><div class="art">${h(a.x)}</div></details>`).join('')+(l.length>25?'<p class="m">Escribe más palabras para acotar.</p>':'')}
/* ---------- navegación y acciones ---------- */
function pinta(arriba){$('#app').innerHTML=W[V.v]();if(arriba)scrollTo(0,0);if(V.v=='recsa')articulos()}
function limpiar(){if(P&&!P.nombre&&!P.desc&&!P.fila&&!P.exp){const id=P.id;clearTimeout(tg);PR=PR.filter(p=>p.id!=id);P=null;op('readwrite',s=>s.delete(id)).catch(()=>{})}}
function ir(v,paso=1,empuja=true){if(v=='inicio')limpiar();V={v,paso};EL='';if(empuja)history.pushState({v,paso,id:P?.id},'');pinta(true)}
addEventListener('popstate',async e=>{const s=e.state||{v:'inicio',paso:1};await yaGuardar();if(['taxar','auditar'].includes(s.v)){P=PR.find(p=>p.id==s.id)||null;if(!P)s.v='inicio'}V={v:s.v,paso:s.paso||1};EL='';pinta(true)});
let ta0;function avisar(t,b,f){const a=$('#aviso');a.innerHTML=`<span>${h(t)}</span>${b?`<button>${h(b)}</button>`:''}`;a.className='v';if(b)a.querySelector('button').onclick=()=>{a.className='';f()};clearTimeout(ta0);if(!b)ta0=setTimeout(()=>a.className='',5000)}
const poner=(p,v)=>{const k=p.split('.');let o=P;while(k.length>1){const x=k.shift();o=o[x]??(o[x]={})}o[k[0]]=v};
const crear=(t,f)=>{P=nuevoP(t);if(f)usar(f);PR.push(P);guardar()};
const usar=id=>{const f=fila(id);P.fila=id;P.snap={num:id.startsWith('CR')?N.registro.num:N.listado.num,desc:f.desc,rango:f.rango};if(!P.nombre&&!P.desc)P.desc=f.desc;guardar()};
function pedirArchivo(tipo,cap){return new Promise(ok=>{const i=document.createElement('input');i.type='file';i.accept=tipo;if(cap)i.setAttribute('capture',cap);i.onchange=()=>ok(i.files[0]);i.click()})}
async function reducir(f){const b=await createImageBitmap(f),k=Math.min(1,1280/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.75)}
const ACC={
fase(){P.fases.push({n:'Nueva fase',a:'',e:'',s:''});V.fase=P.fases.length-1;guardar();pinta()},quitarfila(){P.fila='';P.snap=null;P.cat='';guardar();pinta()},mas(){BUS.n+=30;$('#lis').innerHTML=lista()},imprimir(){print()},
async copiar(){try{await navigator.clipboard.writeText($('#doc').textContent);avisar('Texto copiado.')}catch(e){avisar('No se pudo copiar. Selecciona el texto a mano.')}},
async compartir(){const n=(norm(P.nombre).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'proyecto')+'.taxativo.json',f=new File([JSON.stringify({app:'taxativo-gt',v:1,proyecto:P})],n,{type:'application/json'});if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f],title:P.nombre||'Proyecto'});return}catch(e){if(e.name=='AbortError')return}}const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);avisar('Archivo listo para enviar a tu equipo.')},
async importar(){const f=await pedirArchivo('.json,application/json');try{const j=JSON.parse(await f.text()),p=sano(j.proyecto);if(j.app!='taxativo-gt'||!p)throw 0;const y=PR.find(x=>x.id==p.id);if(y){p.id=nuevoP(p.tipo).id;p.nombre=(p.nombre||'Sin nombre')+' (copia recibida)'}P=p;PR.push(P);guardar();ir(P.tipo)}catch(e){avisar('Ese archivo no es un proyecto de esta app.')}},
borrar(){avisar('¿Eliminar este proyecto? No se puede deshacer.','Eliminar',async()=>{const id=P.id;clearTimeout(tg);P=null;PR=PR.filter(p=>p.id!=id);try{await op('readwrite',s=>s.delete(id))}catch(e){}ir('inicio')})},
nota(){P.notas.push({t:'',foto:'',cuando:Date.now()});guardar();pinta()},
async foto(){const f=await pedirArchivo('image/*');if(!f)return;try{P.notas.push({t:'',foto:await reducir(f),cuando:Date.now()});guardar();pinta()}catch(e){avisar('No se pudo leer esa foto.')}}};
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.v){await yaGuardar();ir(d.v)}else if(d.nuevo){crear(d.nuevo);ir(d.nuevo)}else if(d.abrir){P=PR.find(p=>p.id==d.abrir);ir(P.tipo)}else if(d.paso){await yaGuardar();ir(V.v,+d.paso)}else if(d.fila){usar(d.fila);EL='';pinta()}else if(d.tf){crear('taxar',d.tf);ir('taxar',2)}else if(d.ab){BUS.ab=BUS.ab==d.ab?null:d.ab;$('#lis').innerHTML=lista()}else if(d.c){P.crit[d.c]=+d.n;if(d.c=='loc')P.loc=+d.n?'fragil':P.loc=='fragil'?'':P.loc;guardar();pinta();$(`[data-c="${d.c}"][data-n="${d.n}"]`)?.focus()}else if(d.qf){P.fases.splice(+d.qf,1);guardar();pinta()}else if(d.qn){P.notas.splice(+d.qn,1);guardar();pinta()}else if(d.a)ACC[d.a]?.()});
document.addEventListener('input',e=>{const t=e.target,d=t.dataset;if(t.id=='q'){BUS.q=t.value;BUS.n=20;BUS.ab=null;return $('#lis').innerHTML=lista()}if(t.id=='sec'){BUS.sec=t.value;BUS.n=20;BUS.ab=null;return $('#lis').innerHTML=lista()}if(t.id=='qa'){ART.q=t.value;return articulos()}if('el'in d){EL=t.value;return $('#el').innerHTML=elegir()}if(!d.p)return;
 poner(d.p,t.type=='checkbox'?t.checked:t.value);if(d.p=='loc')P.crit.loc=P.loc=='fragil'?1:0;guardar();if('re'in d)return pinta();if(d.p=='nombre')$('.cab h1').textContent=P.nombre||'Proyecto nuevo';if($('#res'))$('#res').innerHTML=resultado();if($('#cot')&&P.tipo=='taxar')$('#cot').innerHTML=cotizar();if($('#tot'))$('#tot').innerHTML=total();if($('#pr'))$('#pr').textContent=prog();if($('#el')&&!EL)$('#el').innerHTML=elegir()});
document.addEventListener('toggle',e=>{if(e.target.dataset?.fase!=null&&e.target.open)V.fase=+e.target.dataset.fase},true);
/* ---------- arranque ---------- */
async function abrir(){try{PR=((await op('readonly',s=>s.getAll()))||[]).map(sano).filter(Boolean)}catch(e){PR=[]}
 try{await normas()}catch(e){if(!N.listado){$('#app').innerHTML='<div class="t"><h1>No se pudieron abrir las normas</h1><p>La primera vez necesitas internet para descargarlas.</p><button class="p" onclick="location.reload()">Intentar de nuevo</button></div>';return}}
 history.replaceState({v:'inicio',paso:1},'');pinta()}
abrir();
let ultima=Date.now();document.addEventListener('visibilitychange',async()=>{if(document.hidden||Date.now()-ultima<18e5||!N.listado)return;ultima=Date.now();const a=JSON.stringify(N.estado?.docs&&Object.values(N.estado.docs).map(d=>d.aplicado));try{await normas();if(a!=JSON.stringify(Object.values(N.estado.docs).map(d=>d.aplicado)))avisar('Se actualizaron las normas.','Ver',()=>ir('normas'))}catch(e){N.linea=false}});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').then(r=>{const ver=w=>w&&avisar('Hay una versión nueva de la app.','Actualizar',()=>{navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});w.postMessage('actualizar')});if(r.waiting&&navigator.serviceWorker.controller)ver(r.waiting);r.addEventListener('updatefound',()=>{const w=r.installing;w.addEventListener('statechange',()=>w.state=='installed'&&navigator.serviceWorker.controller&&ver(w))})}).catch(()=>{});
