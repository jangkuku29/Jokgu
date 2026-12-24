/* 웹 게임을 앱에 넣을 모양(www)으로 만든다. 인터넷에서 받던 Three.js와 글꼴을 앱 안에 넣어 인터넷 없이도 켜지게 한다.
   node build-www.mjs <게임 폴더> [--test]   --test: 시험용. 켜지면 저절로 대전을 시작한다 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
const game = process.argv[2], test = process.argv.includes('--test'), out = 'www';
if (!game) throw new Error('게임 폴더를 알려 주세요');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'fonts'), { recursive: true });
cpSync(join(game, 'art'), join(out, 'art'), { recursive: true });
cpSync(join(game, 'icons'), join(out, 'icons'), { recursive: true });
cpSync(join(game, 'snd'), join(out, 'snd'), { recursive: true });
cpSync('node_modules/three/build/three.min.js', join(out, 'three.min.js'));
let css = '';
for (const [pkg, w] of [['black-han-sans', 400], ['noto-sans-kr', 500], ['noto-sans-kr', 700]]) {
  const dir = `node_modules/@fontsource/${pkg}`;
  css += readFileSync(`${dir}/${w}.css`, 'utf8').replace(/src:[^;]+;/g, src => {
    const f = src.match(/url\(([^)]+\.woff2)\)/)[1];
    cpSync(join(dir, f), join(out, 'fonts', basename(f)));
    return `src: url(${basename(f)}) format('woff2');`;
  });
  cpSync(`${dir}/LICENSE`, join(out, 'fonts', `${pkg}-LICENSE.txt`));
}
writeFileSync(join(out, 'fonts', 'fonts.css'), css);
let html = readFileSync(join(game, 'index.html'), 'utf8');
/* 바꿀 곳이 정확히 하나가 아니면 멈춘다: 게임이 바뀌어 어긋난 것을 놓치지 않으려고 */
const swap = (re, to) => {
  const n = (html.match(new RegExp(re.source, 'g')) || []).length;
  if (n !== 1) throw new Error(`${re} 가 ${n}번 나왔어요`);
  html = html.replace(re, () => to);
};
swap(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="fonts/fonts.css">');
swap(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js/, 'three.min.js');
swap(/maximum-scale=1,user-scalable=no"/, 'maximum-scale=1,user-scalable=no,viewport-fit=cover"');
swap(/<link rel="manifest" href="manifest\.webmanifest">/, '');
if (test) html = html.replace('</body>', () => `<script>
{const T=(ms,f)=>setTimeout(()=>{try{f()}catch(e){document.title='ERR '+e;const d=document.createElement('div');d.style.cssText='position:fixed;z-index:999;left:0;top:40%;background:#fff;color:#c00;font:16px sans-serif;padding:8px';d.textContent='시험 오류: '+e;document.body.append(d)}},ms),q=s=>document.querySelector(s);
T(9000,()=>{const g=q('#gate');if(g)g.click()});T(13000,()=>__t.open2('look'));T(22000,()=>{__t.home();__t.stMatch('c1');__t.setDemo(true)})}
</script></body>`);
writeFileSync(join(out, 'index.html'), html);
