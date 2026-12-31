// Prefijo propio: en github.io todas las apps de la cuenta comparten cachés.
const APP='taxativo-gt',VERSION='1.0.0',CACHE=`${APP}-app-${VERSION}`,DATOS=`${APP}-normas`;
const ARCHIVOS=['./','index.html','estilos.css','reglas.js','app.js','manifest.webmanifest','icono.svg','icono-192.png','icono-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARCHIVOS.map(a=>new Request(a,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith(APP+'-')&&k!==CACHE&&k!==DATOS).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='actualizar')self.skipWaiting()});
async function completar(){const c=await caches.open(CACHE),hay=new Set((await c.keys()).map(r=>r.url));await Promise.all(ARCHIVOS.filter(a=>!hay.has(new URL(a,location.href).href)).map(a=>c.add(new Request(a,{cache:'reload'})).catch(()=>{})))}
// Estado de las normas: primero la red, con copia si falla o tarda
async function red(r){const c=await caches.open(DATOS),k=new URL(r.url).pathname;try{const x=await Promise.race([fetch(r),new Promise((_,no)=>setTimeout(()=>no(Error('tarda')),6000))]);if(!x.ok)throw Error(x.status);await c.put(k,x.clone());return x}catch(e){const g=await c.match(k);if(!g)throw e;const h=new Headers(g.headers);h.set('x-copia','1');return new Response(g.body,{status:200,headers:h})}}
// Tablas: la dirección lleva la versión, así que lo guardado siempre sirve
async function versionado(r){const c=await caches.open(DATOS),g=await c.match(r);if(g)return g;const x=await fetch(r);if(x.ok){const p=new URL(r.url).pathname;for(const k of await c.keys())if(new URL(k.url).pathname===p)await c.delete(k);await c.put(r,x.clone())}return x}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
 if(u.pathname.includes('/normas/'))return e.respondWith(u.searchParams.has('v')?versionado(r):red(r));
 if(r.mode==='navigate')e.waitUntil(completar());
 e.respondWith(caches.open(CACHE).then(async c=>(await c.match(r.mode==='navigate'?'index.html':r,{ignoreSearch:true}))||fetch(r)))});
