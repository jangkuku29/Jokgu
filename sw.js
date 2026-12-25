/* 족구: 인터넷이 없어도 켜지게 한다.
   게임 화면은 늘 새것을 먼저 받고, 못 받을 때만 저장해 둔 것을 쓴다. 그림과 라이브러리는 저장해 둔 것을 먼저 쓴다 */
const C='jokgu-1',V=10,ART=["bg_gym", "bg_hall", "bg_lot", "bg_lote", "bg_lunch", "bg_office", "bg_river", "bg_shop", "bg_street", "bg_yard", "boss_c", "boss_cb", "boss_s", "choi_c", "choi_cb", "choi_co", "choi_k", "choi_s", "choi_w", "chul_a", "chul_c", "chul_s", "chul_w", "faces", "haj_a", "haj_c", "haj_s", "haj_w", "heo_c", "heo_cb", "hun_c", "hun_cb", "hun_s", "hwang_c", "hwang_co", "hwang_s", "hwang_sm", "it_band", "it_din", "it_drink", "it_jja", "it_knee", "it_les", "it_lite", "it_meal", "it_pro", "it_shoe", "it_tm", "it_wrist", "jang_c", "jeon_c", "jeon_cb", "kang_c", "kim_a", "kim_c", "kim_cb", "kim_co", "kim_s", "kim_sm", "kim_w", "mawon_c", "me_a", "me_c", "me_cb", "me_co", "me_k", "me_s", "me_sm", "meu_a", "meu_c", "meu_cb", "meu_co", "meu_k", "meu_s", "meu_sm", "mew_c", "mew_cb", "mew_co", "mew_s", "mew_sm", "mew_w", "nam_c", "nam_cb", "nam_co", "nam_k", "nam_s", "nam_sm", "nam_w", "park_a", "park_c", "park_cb", "park_co", "park_k", "park_s", "park_sm", "ryu_c", "ryu_cb", "ryu_w", "seok_a", "seok_c", "seok_k", "seok_s", "shop_hello", "ssog_c", "ssog_cb", "ssog_s", "ssog_w", "ssubi_c", "ssubi_cb", "ssubi_co", "ssubi_w", "tak_c", "yong_c", "yong_cb", "yong_co", "yong_s", "yong_sm"];
const THREE='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',HOME=new URL('./',self.registration.scope).href,au=k=>new URL('art/'+k+'.webp?v='+V,HOME).href;
const put=async(k,r)=>{if(r&&(r.ok||r.type==='opaque'))try{await(await caches.open(C)).put(k,r)}catch(e){}};
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(C);await c.put(HOME,await fetch(HOME,{cache:'no-cache'}));await c.put(THREE,await fetch(THREE,{mode:'cors'}));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('jokgu-')&&k!==C)await caches.delete(k);
  const c=await caches.open(C);for(const q of await c.keys()){const u=new URL(q.url);if(u.pathname.includes('/art/')&&u.searchParams.get('v')!==String(V))await c.delete(q)}await self.clients.claim()})()));
/* 홈 화면 앱: 그림을 몇 장씩 미리 받는다 */
let busy=0;
self.addEventListener('message',e=>{if(e.data!=='art'||busy)return;busy=1;e.waitUntil((async()=>{const c=await caches.open(C),L=[...ART.map(au),HOME+'art/hero.json?v=11',...['voice','crowd','menu2','menu1','shop1','shop3'].map(k=>HOME+'snd/'+k+'.mp3?v='+(k==='voice'?3:2))];while(L.length)await Promise.all(L.splice(0,4).map(async u=>{if(!await c.match(u))try{await put(u,await fetch(u))}catch(e){}}));busy=0})())});
const page=async q=>{const c=await caches.open(C),old=()=>c.match(HOME);const net=fetch(HOME,{cache:'no-cache'}).then(async r=>{if(r.ok)await put(HOME,r.clone());return r});
  const r=await Promise.race([net.catch(()=>null),new Promise(f=>setTimeout(()=>f(null),6000))]);if(r&&r.ok)return r;return await old()||net};
const keep=async(q,k)=>{const c=await caches.open(C),h=await c.match(k);if(h)return h;try{const r=await fetch(q);await put(k,r.clone());return r}catch(e){const o=await c.match(k,{ignoreSearch:true});if(o)return o;throw e}};
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  if(q.mode==='navigate'){if(u.href.split(/[?#]/)[0]===HOME||u.href.split(/[?#]/)[0]===HOME+'index.html')e.respondWith(page(q));return}
  if(u.href===THREE||u.hostname==='fonts.gstatic.com'||u.hostname==='fonts.googleapis.com')e.respondWith(keep(q,q.url));
  else if(u.href.startsWith(HOME+'art/')){u.searchParams.delete('r');e.respondWith(keep(q,/\?r\d+$/.test(q.url)?q.url.replace(/\?r\d+$/,'?v='+V):q.url))}
  else if(u.href.startsWith(HOME+'snd/'))e.respondWith(keep(q,q.url));
  else if(u.href.startsWith(HOME+'icons/'))e.respondWith(keep(q,q.url))});
