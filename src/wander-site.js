// Qalibre Wanderer public site: home (film opening + product sections), builders, FAQ.
// Served unless WANDERER_ON=0. Every link goes to a different page; the current page is never a link.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { check, checkPlace, others } from './gate.js'
import { keyLine } from './keyholder.js'
/** The app script's version: pages link /wanderer.js?v=WANDER_V, so browsers keep it until a deploy changes the file. */
export const WANDER_V = createHash('sha1').update(readFileSync(new URL('../assets/wanderer.js', import.meta.url))).digest('hex').slice(0, 10)

const font = (f) => readFileSync(new URL(`../assets/fonts/${f}`, import.meta.url)).toString('base64')
let fonts = null
const fontCss = () => (fonts ??= `@font-face{font-family:B;font-weight:800;font-display:swap;src:url(data:font/woff;base64,${font('bricolage-grotesque-latin-800-normal.woff')})}
@font-face{font-family:B;font-weight:500;font-display:swap;src:url(data:font/woff;base64,${font('bricolage-grotesque-latin-500-normal.woff')})}
@font-face{font-family:M;font-weight:500;font-display:swap;src:url(data:font/woff;base64,${font('ibm-plex-mono-latin-500-normal.woff')})}`)

// The Qalibre mark: a Q drawn as a magnifying glass, with Qali's eyes and hat.
const mark = (s = 32) => `<svg width="${s}" height="${s}" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="mk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3B84FF"/><stop offset="1" stop-color="#1450E6"/></linearGradient></defs><rect width="120" height="120" rx="28" fill="url(#mk)"/><circle cx="57" cy="70" r="20" fill="rgba(255,255,255,.1)"/><path d="M78 91 L94 107" stroke="#FBF8F1" stroke-width="14" stroke-linecap="round"/><circle cx="57" cy="70" r="26" fill="none" stroke="#FBF8F1" stroke-width="13"/><ellipse cx="49" cy="71" rx="6" ry="7.4" fill="#FBF8F1"/><ellipse cx="65" cy="71" rx="6" ry="7.4" fill="#FBF8F1"/><circle cx="50.6" cy="69.4" r="3" fill="#1450E6"/><circle cx="66.6" cy="69.4" r="3" fill="#1450E6"/><g transform="rotate(-10 57 40)"><ellipse cx="57" cy="42" rx="37" ry="7.5" fill="#FFE3A8"/><path d="M38 41 C38 24 47 17 57 17 C67 17 76 24 76 41Z" fill="#FFE3A8"/><path d="M38 33.5 Q57 38 76 33.5 L76 41 Q57 45.5 38 41Z" fill="#FF7A45"/></g></svg>`

const CSS = `
*{margin:0;box-sizing:border-box}
:root{--ink:#0B1B3F;--paper:#FBF8F1;--blue:#1D5BEA;--mute:#5B6478;--line:rgba(11,27,63,.1);--green:#12805C;--red:#C2412D}
html{scroll-padding-top:90px}
body{background:var(--paper);color:var(--ink);font-family:B,system-ui,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:inherit}
nav{position:fixed;z-index:30;top:0;left:0;right:0;transition:background .3s,box-shadow .3s}
nav .in{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:18px clamp(20px,4vw,48px);max-width:1440px;margin:0 auto}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px;letter-spacing:-.035em;text-decoration:none;transition:color .3s}
.links{display:flex;align-items:center;gap:6px}
.links a,.links span{font-weight:500;font-size:15px;text-decoration:none;padding:10px 14px;border-radius:999px;transition:background .2s,color .3s}
.links a:hover{background:rgba(11,27,63,.06)}
.links span{color:var(--blue)}
.cta{display:inline-block;white-space:nowrap;font:800 17px B,system-ui;letter-spacing:-.01em;padding:18px 28px;border-radius:16px;background:var(--ink);color:#FBF8F1;text-decoration:none;transition:transform .2s,background .3s,color .3s}
.cta:hover{transform:translateY(-2px)}
.links .cta{font-size:15px;padding:12px 20px;border-radius:999px;margin-left:8px}
.links .cta:hover{background:var(--ink)}
.soc{display:flex;align-items:center;gap:2px;margin:0 2px 0 8px;padding-left:10px;border-left:1px solid var(--line)}.links .soc a{width:40px;height:40px;padding:0;display:grid;place-items:center;border-radius:999px;opacity:.7;transition:opacity .2s,background .2s}.links .soc a:hover{opacity:1;background:rgba(11,27,63,.06)}.links .soc svg{width:18px;height:18px}body.inside .soc{border-left-color:rgba(251,248,241,.22)}body.inside .links .soc a:hover{background:rgba(251,248,241,.1)}
.menu{display:none;width:44px;height:44px;border:0;border-radius:999px;background:transparent;color:var(--ink);cursor:pointer;margin-left:4px;position:relative}
.menu i{position:absolute;left:12px;right:12px;height:2px;border-radius:2px;background:currentColor;transition:transform .25s,top .25s}
.menu i:first-child{top:17px}.menu i:last-child{top:25px}
body.open .menu i:first-child{top:21px;transform:rotate(45deg)}body.open .menu i:last-child{top:21px;transform:rotate(-45deg)}
body.inside nav .menu{color:#FBF8F1}
.sheet{position:fixed;z-index:29;inset:0;background:var(--paper);color:var(--ink);padding:96px 24px 32px;overflow:auto}
.sheet-in{display:flex;flex-direction:column;gap:4px;max-width:520px;margin:0 auto}
.sheet-in>a:not(.cta),.sheet-in>span{font-weight:800;font-size:34px;letter-spacing:-.04em;text-decoration:none;padding:12px 0;border-bottom:1px solid var(--line)}
.sheet-in>span{color:var(--blue)}
.sheet-in .cta{margin-top:24px;text-align:center}
.sheet-social{display:flex;gap:12px;margin-top:22px;justify-content:center}
.fsoc{display:none}.fsoc a{color:var(--ink);box-shadow:inset 0 0 0 1px var(--line);transition:background .2s,color .2s}
.sheet-social a{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}
body.open{overflow:hidden}
body.open nav{background:var(--paper)!important;box-shadow:0 1px 0 var(--line)!important}
body.open.inside nav .brand,body.open.inside nav .menu{color:var(--ink)}
body.open.inside nav .links .cta{background:var(--ink);color:#FBF8F1}
body.dusk .sheet{background:#16173C;color:#FBF8F1}
body.dusk .sheet-in>a:not(.cta),body.dusk .sheet-in>span{border-color:rgba(255,255,255,.12)}
body.dusk .sheet-in>span{color:#FFE3A8}
body.dusk .sheet-in .cta{background:#FBF8F1;color:#16173C}
body.dusk .sheet-social a{color:#FBF8F1;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2)}
body.dusk.open nav{background:#16173C!important;box-shadow:0 1px 0 rgba(255,255,255,.08)!important}
body.dusk.open nav .brand,body.dusk.open nav .menu{color:#FBF8F1}
body.dusk.open nav .links .cta{background:#FBF8F1;color:#16173C}
.cta.light{background:#FBF8F1;color:var(--ink)}
.cta.ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px rgba(11,27,63,.2)}
body.inside nav .brand,body.inside nav .links a:not(.cta){color:#FBF8F1}
body.inside nav .links a:not(.cta):hover{background:rgba(255,255,255,.12)}
body.inside nav .links .cta{background:#FBF8F1;color:var(--ink)}
body.frost nav{background:rgba(251,248,241,.84);backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);box-shadow:0 1px 0 var(--line)}
body.frost.inside nav{background:rgba(38,100,238,.74);box-shadow:0 1px 0 rgba(255,255,255,.14)}
body.past nav,body.solid nav{background:rgba(251,248,241,.9);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 1px 0 var(--line)}
.k{font-family:M;font-size:13px;letter-spacing:.2em;color:var(--blue);margin-bottom:18px;text-transform:uppercase}
.wrap{max-width:1240px;margin:0 auto;padding:0 clamp(20px,5vw,64px)}
section.band{padding:clamp(88px,11vw,150px) 0}
h2{font-weight:800;font-size:clamp(36px,4.6vw,64px);letter-spacing:-.048em;line-height:.98}
h2 em{font-style:normal;color:var(--blue)}
.lede{font-weight:500;font-size:clamp(17px,1.4vw,20px);line-height:1.55;color:var(--mute);max-width:560px;margin-top:20px}
.fine{font-family:M;font-size:12px;letter-spacing:.06em;color:var(--mute);margin-top:16px}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(40px,6vw,96px);align-items:center}
.ink{background:var(--ink);color:#FBF8F1}.ink .lede{color:rgba(251,248,241,.7)}.ink .k{color:#8FB4FF}
.blue{background:radial-gradient(90% 120% at 50% 0%,#3B84FF 0%,#1D5BEA 50%,#1446CF 100%);color:#FBF8F1}.blue .lede{color:rgba(251,248,241,.8)}.blue .k{color:#FFE3A8}
footer{border-top:1px solid var(--line);padding:56px 0 40px}
footer .cols{display:grid;grid-template-columns:1fr auto;gap:40px 80px}
footer .about{font-weight:500;color:var(--mute);font-size:15px;line-height:1.55;max-width:340px;margin-top:14px}
footer h4{font-family:M;font-size:12px;letter-spacing:.18em;color:var(--mute);font-weight:500;margin-bottom:3px}
footer ul{list-style:none;padding:0;display:grid;gap:0}
footer li a,footer li span{font-weight:500;font-size:15px;text-decoration:none;display:inline-block;padding:11px 0}
footer li span{color:var(--blue)}
footer li a:hover{color:var(--blue)}
.social{display:flex;gap:10px}
.social a{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;color:var(--ink);box-shadow:inset 0 0 0 1px var(--line);transition:background .2s,color .2s}
.social a:hover{background:var(--ink);color:#FBF8F1}
body.home footer{background:#16173C;color:#FBF8F1;border-color:rgba(255,255,255,.08)}
body.home footer .about,body.home footer h4,body.home footer .base{color:rgba(251,248,241,.55)}
body.home footer li a:hover,body.home footer li span{color:#FFE3A8}
body.home .social a,body.dusk .social a,body.home .fsoc a,body.dusk .fsoc a{color:#FBF8F1;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2)}
body.home .social a:hover,body.dusk .social a:hover,body.home .fsoc a:hover,body.dusk .fsoc a:hover{background:#FBF8F1;color:#16173C}
body.dusk footer li a:hover{color:#FFE3A8}
footer .base{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:48px;font-family:M;font-size:12px;letter-spacing:.06em;color:var(--mute)}
@media (max-width:860px){
 .links a:not(.cta),.links span{display:none}
 .soc{display:none}
 .fsoc{display:flex;gap:12px;margin-top:22px}.fsoc a{width:48px;height:48px;border-radius:14px;display:grid;place-items:center}
 .menu{display:block}
 .links .cta{padding:10px 16px;font-size:14px}
 .two{grid-template-columns:1fr}
 footer .cols{grid-template-columns:1fr}
}
@media (max-width:400px){
 nav .in{padding:14px 16px;gap:10px}
 .brand{font-size:19px;gap:8px}.brand svg{width:28px;height:28px}
 .links .cta{padding:9px 14px;font-size:13.5px;margin-left:0}
 .menu{margin-left:0}
}`

const NAV = [['/go', 'Send Qali'], ['/today', 'Today'], ['/builders', 'Builders'], ['/faq', 'FAQ']]
const head = (title, desc, extra = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(mark(64).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '))}">
<title>${title}</title><meta name="description" content="${desc}"><meta name="robots" content="noindex">
<!--og--><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:image" content="https://qalibre.app/brand/og.png?v=2"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@qalibrehq"><!--/og-->
<style>${fontCss()}${CSS}${extra}</style></head>`
// A page with its own share card instead of the main one.
const headImg = (img, ...a) => head(...a).replace('https://qalibre.app/brand/og.png?v=2', 'https://qalibre.app' + img)
const nav = (here) => `<nav><div class="in">${here === '/' ? `<div class="brand">${mark()}Qalibre</div>` : `<a class="brand" href="/">${mark()}Qalibre</a>`}
<div class="links">${NAV.map(([h, t]) => (h === here ? `<span aria-current="page">${t}</span>` : `<a href="${h}">${t}</a>`)).join('')}<div class="soc"><a title="Follow on X" href="https://x.com/qalibrehq" rel="noopener" aria-label="Qalibre on X"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg></a><a title="Open source on GitHub" href="https://github.com/qalibrehq/qalibre" rel="noopener" aria-label="Qalibre on GitHub"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg></a></div>${here === '/wanderer' ? '' : here === '/qali' ? '<span aria-current="page" class="mine">My Qali</span>' : '<a class="cta" href="/wanderer">Create my Qali</a>'}<button class="menu" id="menu" aria-label="Open menu" aria-expanded="false" aria-controls="sheet"><i></i><i></i></button></div></div></nav>
<div class="sheet" id="sheet" hidden><div class="sheet-in">${[['/', 'Home'], ...NAV].map(([h, t]) => (h === here ? `<span aria-current="page">${t}</span>` : `<a href="${h}">${t}</a>`)).join('')}
${here === '/wanderer' ? '' : '<a class="cta" href="/wanderer">Create my Qali</a>'}<div class="sheet-social"><a href="https://x.com/qalibrehq" rel="noopener" aria-label="Qalibre on X"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg></a><a href="https://github.com/qalibrehq/qalibre" rel="noopener" aria-label="Qalibre on GitHub"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg></a></div></div></div>
<script>(()=>{const b=document.getElementById('menu'),sh=document.getElementById('sheet');const set=(o)=>{document.body.classList.toggle('open',o);sh.hidden=!o;b.setAttribute('aria-expanded',o);b.setAttribute('aria-label',o?'Close menu':'Open menu')};b.addEventListener('click',()=>set(sh.hidden));sh.addEventListener('click',(e)=>{if(e.target.closest('a'))set(false)});addEventListener('keydown',(e)=>{if(e.key==='Escape')set(false)})})()</script>`
const footer = (here) => {
  const li = (h, t) => (h === here ? `<li><span aria-current="page">${t}</span></li>` : `<li><a href="${h}">${t}</a></li>`)
  return `<footer><div class="wrap"><div class="cols">
<div>${here === '/' ? `<div class="brand">${mark(28)}Qalibre</div>` : `<a class="brand" href="/">${mark(28)}Qalibre</a>`}<p class="about">Your own explorer on Robinhood Chain. Qali visits every new token, app and collection before you do and writes home with what the chain shows.</p><div class="fsoc"><a href="https://x.com/qalibrehq" rel="noopener" aria-label="Qalibre on X"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg></a><a href="https://github.com/qalibrehq/qalibre" rel="noopener" aria-label="Qalibre on GitHub"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg></a></div></div>
<div><h4>QALIBRE</h4><ul>${here === '/qali' ? li('/qali', 'My Qali') : li('/wanderer', 'Create my Qali')}${li('/explorers', 'Early finders')}${li('/builders', 'For builders')}${li('/faq', 'FAQ')}</ul></div>
</div><div class="base"><span>© 2026 Qalibre</span><span>Built on Robinhood Chain</span></div></div></footer>`
}

// A postage stamp for the Passport, drawn with a scalloped edge.
function stamp(name, color, icon, locked = false) {
  const pts = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * Math.PI * 2, r = i % 2 ? 46 : 49; return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}` }).join(' ')
  const icons = {
    lantern: '<rect x="42" y="36" width="16" height="24" rx="6" fill="#FFE3A8"/><rect x="45" y="31" width="10" height="5" rx="2" fill="#FFE3A8"/><path d="M50 60v6" stroke="#FFE3A8" stroke-width="3" stroke-linecap="round"/>',
    boat: '<path d="M32 56h36l-6 9H38z" fill="#FFE3A8"/><path d="M50 30v24M50 31l14 20H50" fill="#FFE3A8" stroke="#FFE3A8" stroke-width="2" stroke-linejoin="round"/>',
    dome: '<path d="M34 62V50a16 16 0 0 1 32 0v12z" fill="#FFE3A8"/><path d="M50 34v-4" stroke="#FFE3A8" stroke-width="3" stroke-linecap="round"/>',
    peak: '<path d="M28 64l14-24 8 12 6-8 16 20z" fill="#FFE3A8"/><circle cx="62" cy="36" r="5" fill="#FFE3A8"/>',
    wave: '<path d="M28 54c6-8 12-8 18 0s12 8 18 0 8-6 8-6" stroke="#FFE3A8" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="50" cy="38" r="7" fill="#FFE3A8"/>',
    tower: '<rect x="44" y="34" width="12" height="30" rx="2" fill="#FFE3A8"/><path d="M40 36l10-8 10 8z" fill="#FFE3A8"/>',
  }
  if (locked) return `<figure class="st lock"><svg viewBox="0 0 100 100"><polygon points="${pts}" fill="none" stroke="rgba(251,248,241,.45)" stroke-width="2" stroke-dasharray="4 4"/><text x="50" y="55" text-anchor="middle" font-family="M" font-size="10" fill="rgba(251,248,241,.6)" letter-spacing="2">NEXT</text></svg><figcaption>Unexplored</figcaption></figure>`
  return `<figure class="st"><svg viewBox="0 0 100 100"><polygon points="${pts}" fill="#FBF8F1"/><circle cx="50" cy="50" r="38" fill="${color}"/>${icons[icon]}</svg><figcaption>${name}</figcaption></figure>`
}

const HOME_CSS = `
#hero{height:260vh;position:relative}
.stage{position:sticky;top:0;height:100vh;overflow:hidden;background:radial-gradient(70% 80% at 68% 50%,#FFFFFF 0%,var(--paper) 60%,#F4EFE4 100%)}
.copy{position:absolute;z-index:2;left:max(clamp(20px,6vw,120px),calc(50% - 600px));top:50%;transform:translateY(-50%);width:min(600px,44vw)}
h1{font-weight:800;font-size:clamp(48px,5.9vw,86px);letter-spacing:-.055em;line-height:.92}
h1 em{font-style:normal;color:var(--blue)}
.copy .lede{margin:26px 0 34px;max-width:470px}
canvas{position:absolute;z-index:1;left:0;top:0;transform-origin:0 0}
.hint{position:absolute;z-index:2;bottom:26px;left:50%;transform:translateX(-50%);font-family:M;font-size:12px;letter-spacing:.24em;color:var(--mute)}
/* Qali's world: the Lantern Market, then what it brings home */
.fade{display:none}
.land{position:absolute;inset:0;z-index:3;opacity:0;pointer-events:none;color:#FBF8F1;transform-origin:50% 60%;will-change:opacity,transform}
.land img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 100%}
.land:after{content:"";position:absolute;left:0;right:0;bottom:0;height:26%;background:linear-gradient(rgba(22,23,60,0),#16173C 95%)}
.say{position:absolute;z-index:4;color:#FBF8F1;pointer-events:none;left:0;right:0;top:calc(12vh + 3vw);text-align:center;padding:0 22px;opacity:0}
.say h2{font-size:clamp(48px,6.4vw,96px);text-shadow:0 10px 40px rgba(10,10,40,.35)}
.say p{font-weight:500;font-size:clamp(17px,1.45vw,21px);line-height:1.5;color:rgba(251,248,241,.88);margin:14px auto 0;max-width:500px}
.things{position:relative;padding:clamp(24px,3vw,40px) 0 clamp(80px,9vw,120px);margin-top:-1px;background:#16173C;color:#FBF8F1}
.things .wrap{max-width:min(2000px,88vw);position:relative}
.things:before{content:"";position:absolute;left:50%;top:0;width:90%;height:60%;transform:translateX(-50%);background:radial-gradient(closest-side,rgba(255,160,80,.10),transparent);pointer-events:none}
.row{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(16px,2.4vw,40px);align-items:start}
.row figure{text-align:center}
.tilt{transition:transform .5s cubic-bezier(.2,.7,.2,1);transform-style:preserve-3d;will-change:transform}
.step{display:block;font-family:M;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#FFB877;margin-top:2px}
.rise{opacity:0;transform:translateY(46px);transition:opacity .9s ease,transform 1s cubic-bezier(.2,.7,.2,1)}
.rise.in{opacity:1;transform:none}
.rise:nth-child(2){transition-delay:.12s}.rise:nth-child(3){transition-delay:.24s}
.trust{list-style:none;padding:0;display:flex;justify-content:center;flex-wrap:wrap;gap:10px 28px;margin:30px auto 0;max-width:none}
.trust li{font-weight:500;font-size:15px;color:rgba(251,248,241,.78);display:flex;align-items:center}
.trust li+li:before{content:"";width:1px;height:14px;background:rgba(251,248,241,.22);margin-right:28px}
@media (max-width:760px){.trust{flex-direction:column;align-items:center;gap:8px}.trust li+li:before{display:none}}
@media (prefers-reduced-motion:reduce){.rise{opacity:1;transform:none;transition:none}}
.row img{display:block;width:100%;height:auto}
.row b{display:block;font-weight:800;font-size:clamp(22px,1.5vw,34px);letter-spacing:-.025em;margin-top:4px}
.row p{font-weight:500;font-size:clamp(16px,1.05vw,22px);line-height:1.55;color:rgba(251,248,241,.72);margin:8px auto 0;max-width:min(460px,90%)}
.more{background:none;border:0;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;margin-top:14px;font-weight:800;font-size:15px;color:#FFE3A8;text-decoration:none;padding:10px 4px}
.more:after{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-top:2px solid currentColor;transform:rotate(45deg);transition:transform .2s}
.more:hover:after{transform:translateX(3px) rotate(45deg)}
.pn{border:0;padding:0;margin:auto;max-width:min(1040px,94vw);width:100%;border-radius:28px;background:#1E2050;color:#FBF8F1;box-shadow:0 40px 120px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.08);overflow:hidden}
.pn::backdrop{background:rgba(8,9,30,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.pn[open]{animation:pnIn .45s cubic-bezier(.2,.7,.2,1)}
.pn[open]::backdrop{animation:pnFade .35s ease}
@keyframes pnIn{from{opacity:0;transform:translateY(28px) scale(.97)}}
@keyframes pnFade{from{opacity:0}}
html:has(.pn[open]){overflow:hidden}
.pn-in{display:grid;grid-template-columns:1fr 1.1fr;align-items:center;position:relative}
.pn-img{background:radial-gradient(70% 70% at 50% 50%,rgba(255,184,119,.16),transparent 70%);padding:28px;display:grid;place-items:center;align-self:stretch}
.pn-img img{width:100%;max-width:440px;height:auto}
.pn-txt{padding:48px 48px 44px 12px;text-align:left}
.pn-txt h3{font-weight:800;font-size:clamp(28px,2.6vw,40px);letter-spacing:-.035em;margin:6px 0 10px}
.pn-lede{font-size:17px;line-height:1.55;color:rgba(251,248,241,.78);margin:0 0 22px}
.pn ul{list-style:none;padding:0;margin:0;display:grid;gap:16px}
.pn li{display:flex;gap:12px;align-items:flex-start}
.pn li svg{flex:none;margin-top:2px}
.pn li b{display:block;font-weight:800;font-size:16px;margin-bottom:3px}
.pn li span{font-size:15px;line-height:1.5;color:rgba(251,248,241,.72)}
.pn-foot{margin:24px 0 0;padding-top:18px;border-top:1px solid rgba(255,255,255,.1);font-size:15px;line-height:1.5;color:#FFE3A8}
.pn-x{position:absolute;top:14px;right:14px;z-index:2;width:44px;height:44px;border-radius:999px;border:0;background:rgba(255,255,255,.08);color:#FBF8F1;font-size:26px;line-height:1;cursor:pointer;transition:background .2s}
.pn-x:hover{background:rgba(255,255,255,.18)}
@media (max-width:760px){.pn{margin:auto 0 0;max-width:100vw;max-height:92vh;border-radius:26px 26px 0 0}.pn[open]{animation-name:pnUp}
@keyframes pnUp{from{transform:translateY(100%)}}
.pn-in{grid-template-columns:1fr;max-height:92vh;overflow:auto}.pn-img{padding:30px 40px 0}.pn-img img{max-width:260px}.pn-txt{padding:14px 24px 34px}}
@media (prefers-reduced-motion:reduce){.pn[open],.pn[open]::backdrop{animation:none}}
.close{text-align:center;margin-top:clamp(56px,7vw,96px)}
.close h3{font-weight:800;font-size:clamp(32px,3.6vw,72px);letter-spacing:-.045em;line-height:1}
.close .cta{margin-top:26px}
.close .fine{color:rgba(251,248,241,.6)}
.close .bld{margin-top:28px;font-weight:500;font-size:16px;color:rgba(251,248,241,.7)}
.close .bld a{color:#FFE3A8;text-decoration:none;font-weight:800}
.close .bld a:hover{text-decoration:underline}.bld.b2{margin-top:10px}
.alt{display:inline-block;margin-top:18px;font:800 15px/1.4 B,system-ui;color:var(--blue);text-decoration:none}.alt span{display:inline-block;margin-left:8px;transition:transform .2s}.alt:hover span{transform:translateX(4px)}
body.inside nav .links .cta{background:#FBF8F1;color:var(--ink)}
body.frost.inside nav{background:rgba(22,23,60,.78);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);box-shadow:0 1px 0 rgba(255,255,255,.07)}
@media (max-width:860px){
 .copy{left:22px;right:22px;width:auto;top:auto;bottom:max(34px,4vh);transform:none;text-align:center}
 h1{font-size:clamp(36px,10.4vw,54px)}
 .copy .lede{font-size:16px;margin:12px auto 20px;max-width:360px}
 .copy .cta{display:block}
 .hint{display:none}
 .row{grid-template-columns:1fr;gap:44px}
 .row img{max-width:420px;margin:0 auto}
 .row img{width:100%;margin:0 auto}
}
@media (prefers-reduced-motion:reduce){#hero{height:100vh}}`

const tick = '<i><svg width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></i>'
const cross = '<i class="x"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg></i>'

const FAQ = [
  ['What is Qali?', 'Qali is your own explorer on Robinhood Chain. It finds what is new, checks it on the chain, and goes into the places that pass. You get a postcard of what it found and a stamp in its Passport. If a place fails a check, Qali turns back and tells you why.'],
  ['How does Qali decide where it is safe to go?', 'Qali reads the token\'s history on Robinhood Chain, from its first block to now. It looks at who holds it, whether the builder has sold, the wallets the builder sent tokens to, how much was bought in the very first second, and every token the same wallet launched before. Most tokens here are made on Pons, which already rules out printing more or freezing what you hold. For anything made elsewhere, Qali checks those powers too. If one check fails, Qali turns back and says which.'],
  ['Does "checks passed" mean I should buy?', 'No. It means nothing on the chain worried Qali at the time of the visit. Launches with fewer than ten holders are not judged at all, because there is too little to read. Qali never tells you what to buy.'],
  ['Can I send Qali somewhere myself?', 'Yes. Paste any token, app or collection address at <a href="/go">qalibre.app/go</a>, no account needed, and Qali comes back with a postcard in seconds. With your own Qali, the place also goes on your watchlist, and Qali goes back when something big happens there: it passes 100 or 1,000 wallets, it is still standing a month on, or a check it passed now fails.'],
  ['What is on a postcard?', 'A painting of the place and a short note from Qali. Underneath are the facts, read straight from Robinhood Chain: how many wallets hold it, how much the top ten own, whether the builder sold, and the builder\'s record.'],
  ['What is the Passport?', 'Every place your Qali goes into is stamped in its Passport, from its own account on Robinhood Chain, with the visitor number it got. Visitor #1 means your Qali was there first, and anyone can check it on the chain. Places Qali turned back from are listed too, but never stamped.'],
  ['What if Qali misses something?', 'Then show it. On the page of any place Qali passed, paste the transaction where the builder sold, the code was swapped or new tokens were printed. Qali reads it on the chain itself, and if it is true, it goes back with an honest postcard, the catch goes in your Passport, and every Qali turns back from the next place that wallet makes. Without proof on the chain, nothing happens.'],
  ['I built a token. How do I use this?', 'Paste your address on the Builders page. Your token gets a public report, a live badge for your site that redraws after every visit, and a free JSON API that wallets and bots can read.'],
  ['Do I need a wallet?', 'No. You sign in with a passkey, which means Face ID, your fingerprint or your phone lock. That passkey owns your Qali\'s own account on Robinhood Chain, and there is nothing to write down.'],
['Is this on mainnet?', 'Qali reads Robinhood Chain mainnet to find new places. Its Passport runs on testnet for now, as a practice round: stamps there are for testing, cost you nothing and start fresh on mainnet.'],
  ['What is a Founding Explorer?', 'The first 100 people whose Qali explores for three days in the practice round and gets three stamps become Founding Explorers. Each gets a number in the order they finish, and on mainnet day one collects a numbered Founding Explorer stamp in its Passport, with one fingerprint.'],
  ['Can Qali spend my money?', 'No. When you let Qali explore, your passkey approves two things only: stamping its Passport and taking home the souvenir from a place its builder claimed. Your Qali\'s account itself refuses anything else, such as sending or approving tokens, and the approval ends by itself after seven days.'],
  ['I launched a token. Can I claim its place?', 'Yes. Open your token\'s page on Qalibre and claim it with the wallet that launched it. Name a souvenir and every Qali that visits brings one home. You can also add one function on your own contract that Qali\'s visit runs, like a free mint. It is called by Qalibre\'s Trips contract, never by anyone\'s Qali, so it can never take anything from a visitor.'],
  ['What does it cost?', 'Nothing. Reading reports, sending Qali and the builder badge are all free.'],
]
const FAQ_ID = { 'How does Qali decide where it is safe to go?': 'safety', 'What is on a postcard?': 'postcards', 'What is the Passport?': 'passport' }
const qa = (list) => `<div class="qa">${list.map(([q, a]) => `<details${FAQ_ID[q] ? ` id="${FAQ_ID[q]}"` : ''}><summary>${q}</summary><p>${a}</p></details>`).join('')}</div><script>(()=>{const d=location.hash&&document.querySelector(location.hash);if(d&&d.tagName==='DETAILS'){d.open=true;d.scrollIntoView({block:'center'})}})()</script>`

export function homePage() {
  const N = 73
  return `${head('Qalibre · Your own explorer on Robinhood Chain', 'Qali visits every new token, app and collection on Robinhood Chain before you do and comes home with a postcard of what it found: checks passed, or turned back and why.', HOME_CSS)}
<body class="home">${nav('/')}
<section id="hero"><div class="stage">
 <canvas id="film" role="img" aria-label="Qali peeks at you through a magnifying glass"></canvas>
 <div class="copy" id="copy">
  <h1>Your own explorer on <em>Robinhood Chain.</em></h1>
  <p class="lede">Qali visits every new token, app and collection on the chain before you do and comes home with a postcard of what it found: checks passed, or turned back and why.</p>
  <a class="cta" href="/wanderer">Create my Qali</a>
  <div class="fine">Free to start · Sign in with Face ID or your fingerprint</div>
  <a class="alt" href="/go">Try it first: send Qali anywhere<span aria-hidden="true">→</span></a>
 </div>
 <div class="land" id="land"><img src="/wander/scene.webp" alt="Qali waving on the dock of the Lantern Market at dusk"></div>
 <div class="say" id="say"><h2>Welcome in.</h2><p>This is where Qali lives. Here is how every trip goes.</p></div>
 <div class="hint" id="hint">SCROLL</div>
</div></section>

<section class="things" id="prod"><div class="wrap"><div class="row">
  <figure class="rise"><div class="tilt"><img src="/wander/thing_tag.webp" alt="Qali's safety check for the Lantern Market" loading="lazy"></div><span class="step">01 · Before it goes</span><b>It checks the place</b><p>Qali reads who holds a place and who built it before it goes, and turns back if anything is wrong.</p><button class="more" type="button" data-p="p-safety">How the check works</button></figure>
  <figure class="rise"><div class="tilt"><img src="/wander/thing_postcard.webp" alt="A postcard from the Lantern Market" loading="lazy"></div><span class="step">02 · While it is there</span><b>It sends a postcard</b><p>A painted story of the trip, with the facts underneath read straight from Robinhood Chain.</p><button class="more" type="button" data-p="p-postcard">What is on a postcard</button></figure>
  <figure class="rise"><div class="tilt"><img src="/wander/thing_passport.webp" alt="Qali's Passport with five stamps" loading="lazy"></div><span class="step">03 · When it is home</span><b>It stamps your Passport</b><p>Every place Qali visits for you gets a stamp, passed or turned back, linked to the full report.</p><button class="more" type="button" data-p="p-passport">How the Passport works</button></figure>
 </div>
 <div class="close"><h3>Your Qali is waiting.</h3><a class="cta light" href="/wanderer">Create my Qali</a><div class="fine">Free to start · Sign in with Face ID or your fingerprint</div>
 <ul class="trust"><li>Your passkey stays on your phone</li><li>Qali never touches your money</li><li>Every fact is read from Robinhood Chain</li></ul>
 <p class="bld">About to touch something new? <a href="/go">Send Qali first</a>, no account needed.</p>
 <p class="bld b2">Building on Robinhood Chain? <a href="/builders">Get your token checked</a></p></div>
</div></section>
<dialog class="pn" id="p-safety" aria-labelledby="p-safety-t"><div class="pn-in"><button class="pn-x" type="button" aria-label="Close">&times;</button>
<div class="pn-img"><img src="/wander/thing_tag.webp" alt="Qali's safety check for the Lantern Market" loading="lazy"></div>
<div class="pn-txt"><span class="step">01 · Before it goes</span><h3 id="p-safety-t">It checks the place</h3><p class="pn-lede">Before every trip, Qali reads the place's whole history on Robinhood Chain and asks four questions.</p><ul><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>Is it held by a crowd?</b>If a handful of wallets own most of it, one of them can empty the place in a single move.</span></li><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>Has the builder sold?</b>If the wallet that launched it has already sold, Qali takes that as a sign to stay away.</span></li><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>Is the builder hiding wallets?</b>Wallets the builder sent tokens to count as the builder's, because the chain shows it. Heavy buying in the first second is flagged too, but never called the builder's without proof.</span></li><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>Does the builder have a clean record?</b>If the same wallet keeps launching tokens and selling them, Qali won't go.</span></li></ul><p class="pn-foot">Tokens made on Pons can't print more or freeze what you hold. For anything made elsewhere, Qali checks those powers too. If any answer is wrong, it turns back and tells you why.</p></div></div></dialog><dialog class="pn" id="p-postcard" aria-labelledby="p-postcard-t"><div class="pn-in"><button class="pn-x" type="button" aria-label="Close">&times;</button>
<div class="pn-img"><img src="/wander/thing_postcard.webp" alt="A postcard from the Lantern Market" loading="lazy"></div>
<div class="pn-txt"><span class="step">02 · While it is there</span><h3 id="p-postcard-t">It sends a postcard</h3><p class="pn-lede">Every trip ends with a postcard painted for that place, so no two are the same.</p><ul><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>A painting of the place</b>Made for that trip, in the style of Qali's world.</span></li><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>A note from Qali</b>A few lines about what it saw and what it thought.</span></li><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>The facts underneath</b>Where it went, when, and what it brought back, read straight from Robinhood Chain. Qali can tell a story, but it can never change the facts.</span></li></ul><p class="pn-foot">You can keep every postcard, or share one with a link.</p></div></div></dialog><dialog class="pn" id="p-passport" aria-labelledby="p-passport-t"><div class="pn-in"><button class="pn-x" type="button" aria-label="Close">&times;</button>
<div class="pn-img"><img src="/wander/thing_passport.webp" alt="Qali's Passport with five stamps" loading="lazy"></div>
<div class="pn-txt"><span class="step">03 · When it is home</span><h3 id="p-passport-t">It stamps your Passport</h3><p class="pn-lede">Your Passport is the record of everywhere your Qali has been.</p><ul><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>One stamp per place</b>Each visit adds a stamp, with the date it happened.</span></li><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>Passed or turned back</b>Each stamp shows what Qali found and links to the full report.</span></li><li><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2E9E6B"/><path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>Back again when it grows</b>Qali goes back to the places it stamped when something big happens there, and tells you.</span></li></ul></div></div></dialog>
${footer('/')}
<script>
(()=>{
 const N=${N},USE=65,land=document.getElementById('land'),say=document.getElementById('say'),hero=document.getElementById('hero'),prod=document.getElementById('prod'),cv=document.getElementById('film'),cx=cv.getContext('2d'),copy=document.getElementById('copy'),hint=document.getElementById('hint')
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 const small=innerWidth<760,frames=[],src=(i)=>'/wander/film'+(small?'-m':'')+'/f_'+String(i).padStart(3,'0')+'.webp'
 let want=0,S=small?600:1008,W=0,H=0
 const load=(i,n=0)=>{if(frames[i])return frames[i];const im=new Image();im.decoding='async';im.src=src(i)+(n?'?r='+n:'');im.onload=()=>{if(Math.abs(i-want)<4)draw()};im.onerror=()=>{frames[i]=null;if(n<6)setTimeout(()=>load(i,n+1),800*(n+1))};return frames[i]=im}
 load(0);addEventListener('load',()=>{if(!still)for(let i=1;i<USE;i++)load(i)})
 const cl=(x)=>Math.max(0,Math.min(1,x)),io=(x)=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2
 let copyTop=0
 function size(){W=innerWidth;H=innerHeight;const op=copy.offsetParent;copyTop=copy.getBoundingClientRect().top-(op?op.getBoundingClientRect().top:0);cv.width=S;cv.height=S;cv.style.width=S+'px';cv.style.height=S+'px';frame()}
 function draw(){const ok=(j)=>frames[j]&&frames[j].complete&&frames[j].naturalWidth;if(!frames[want])load(want);let i=want;while(i>0&&!ok(i))i--;if(!ok(i)){i=want;while(i<USE-1&&!ok(i))i++};const im=frames[i];if(im&&im.complete&&im.naturalWidth){cx.clearRect(0,0,S,S);cx.drawImage(im,0,0,S,S)}}
 function frame(){
  const span=hero.offsetHeight-H,t=still?0:cl(-hero.getBoundingClientRect().top/span),tf=cl(t/.69),mobile=W<860
  const ct=mobile?copyTop:0,s0=mobile?Math.max(W*.45,Math.min(W*1.15,ct-56)):Math.min(H*1.02,W*.62),x0=mobile?(W-s0)/2:W-s0*.98,y0=mobile?Math.max(64,ct-s0*.93):(H-s0)/2+H*.01
  const s1=Math.max(W,H)*(mobile?1.3:1.08),x1=(W-s1)/2,y1=(H-s1)/2,g=io(cl((tf-.3)/.4))
  cv.style.transform='translate('+(x0+(x1-x0)*g)+'px,'+(y0+(y1-y0)*g)+'px) scale('+((s0+(s1-s0)*g)/S)+')'
  want=Math.round(tf*(USE-1));draw()
  const lo=cl((tf-.93)/.07);land.style.opacity=lo;land.style.transform='scale('+(1+.35*(1-io(cl((t-.56)/.26))))+')';cv.style.visibility=lo>=1?'hidden':'visible'
  const so=cl((t-.66)/.12);say.style.opacity=so;say.style.transform='translateY('+(24*(1-so))+'px)'
  copy.style.opacity=1-cl(tf*3.4);copy.style.pointerEvents=tf>.2?'none':'auto';hint.style.opacity=1-cl(tf*8)
  const hb=hero.getBoundingClientRect().bottom,inProd=hb<=70&&prod.getBoundingClientRect().bottom>70
  document.body.classList.toggle('inside',(tf>.9&&hb>70)||inProd);document.body.classList.toggle('frost',scrollY>8)
 }
 let raf=0;addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;frame()})},{passive:true})
 addEventListener('resize',size);addEventListener('pageshow',size);size()
})()
const ro=new IntersectionObserver((es)=>es.forEach((e)=>{if(e.isIntersecting){e.target.classList.add('in');ro.unobserve(e.target)}}),{threshold:.2})
document.querySelectorAll('.rise').forEach((f)=>ro.observe(f))
if(matchMedia('(hover:hover) and (pointer:fine)').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.querySelectorAll('.rise').forEach((f)=>{const t=f.querySelector('.tilt')
 f.addEventListener('pointermove',(e)=>{const r=t.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;t.style.transform='perspective(900px) rotateX('+(-y*7)+'deg) rotateY('+(x*9)+'deg) translateY(-6px)'})
 f.addEventListener('pointerleave',()=>{t.style.transform=''})})
document.querySelectorAll('.more[data-p]').forEach((b)=>b.addEventListener('click',()=>{const d=document.getElementById(b.dataset.p);d.showModal();d._from=b}))
document.querySelectorAll('.pn').forEach((d)=>{d.querySelector('.pn-x').addEventListener('click',()=>d.close());d.addEventListener('click',(e)=>{if(e.target===d)d.close()});d.addEventListener('close',()=>d._from&&d._from.focus({preventScroll:true}))})
</script></body></html>`
}

const PAGE_CSS = `
.top{padding:clamp(140px,16vw,200px) 0 clamp(60px,8vw,100px)}
.top h1{font-weight:800;font-size:clamp(44px,6vw,84px);letter-spacing:-.055em;line-height:.94;max-width:900px}
.top h1 em{font-style:normal;color:var(--blue)}
.bclaim .cl-l{font-weight:500;font-size:17px;line-height:1.6;color:rgba(11,27,63,.65);max-width:640px;margin:18px 0 26px}.steps{list-style:none;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(32px,4vw,56px) clamp(32px,5vw,80px);margin-top:clamp(40px,5vw,64px)}
.steps span{font-family:M;font-size:13px;letter-spacing:.2em;color:var(--blue)}
.steps b{display:block;font-weight:800;font-size:24px;letter-spacing:-.03em;margin:10px 0 10px}
.steps p{font-weight:500;font-size:17px;line-height:1.6;color:var(--mute)}
.ink .steps p{color:rgba(251,248,241,.72)}.ink .steps span{color:#8FB4FF}
.need{list-style:none;padding:0;margin-top:36px;max-width:820px}
.need li{display:flex;gap:16px;padding:18px 0;border-top:1px solid var(--line);font-weight:500;font-size:17px;line-height:1.55}
.need li:last-child{border-bottom:1px solid var(--line)}
.need li b{flex:none;width:200px;font-weight:800}
.qa{max-width:860px;margin-top:20px}
.qa details{border-top:1px solid var(--line);padding:22px 0}
.qa details:last-of-type{border-bottom:1px solid var(--line)}
.qa summary{list-style:none;cursor:pointer;font-weight:800;font-size:20px;letter-spacing:-.02em;display:flex;justify-content:space-between;gap:20px}
.qa summary::-webkit-details-marker{display:none}
.qa summary:after{content:'+';font-weight:500;color:var(--blue)}
.qa details[open] summary:after{content:'−'}
.qa p{font-weight:500;font-size:17px;line-height:1.6;color:var(--mute);margin-top:12px;max-width:720px}
.qa p a{color:var(--blue);font-weight:700;text-decoration:none}.qa p a:hover{text-decoration:underline}
.end{display:flex;gap:12px;flex-wrap:wrap;margin-top:40px}
@media (max-width:860px){.steps{grid-template-columns:1fr}.need li{flex-direction:column;gap:6px}.need li b{width:auto}}
body.dusk{background:#16173C;color:#FBF8F1}
body.dusk nav{background:rgba(22,23,60,.7);backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);box-shadow:0 1px 0 rgba(255,255,255,.07)}
body.dusk .links span{color:#FFE3A8}
body.dusk .k{color:#FFB877}
body.dusk .lede{color:rgba(251,248,241,.76)}
body.dusk h1 em,body.dusk h2 em{color:#FFE3A8}
body.dusk .cta.ghost{color:#FBF8F1;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.3)}
body.dusk .cta.ghost:hover{background:rgba(255,255,255,.08)}
.scene-top{position:relative;min-height:min(86vh,880px);display:flex;align-items:center;overflow:hidden;isolation:isolate}
.scene-top>img{position:absolute;z-index:-2;top:0;right:0;width:74%;height:100%;object-fit:cover;object-position:50% 62%}
.scene-top:before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#16173C 26%,rgba(22,23,60,.82) 38%,rgba(22,23,60,0) 60%),linear-gradient(0deg,#16173C 0%,rgba(22,23,60,0) 26%),linear-gradient(180deg,rgba(22,23,60,.55) 0%,rgba(22,23,60,0) 22%)}
.scene-top .wrap{width:100%;padding-top:110px;padding-bottom:70px}
.scene-top h1{font-weight:800;font-size:clamp(44px,6vw,92px);letter-spacing:-.055em;line-height:.94;max-width:640px}
.scene-top .lede{max-width:500px}
.dk{padding:clamp(80px,10vw,140px) 0;position:relative}
.dk.glow{background:radial-gradient(60% 70% at 50% 40%,rgba(255,170,100,.09),transparent 70%)}
.dk h2{font-weight:800;font-size:clamp(34px,4.4vw,62px);letter-spacing:-.045em;line-height:1}
body.dusk .steps span{color:#FFB877}
body.dusk .steps p{color:rgba(251,248,241,.72)}
.steps li{border-top:1px solid rgba(255,255,255,.12);padding-top:22px}
.checks{display:grid;grid-template-columns:1.15fr .85fr;gap:clamp(30px,5vw,80px);align-items:center}
.checks img{width:100%;max-width:460px;justify-self:center;filter:drop-shadow(0 30px 60px rgba(0,0,0,.4))}
body.dusk .need li{border-color:rgba(255,255,255,.12)}
body.dusk .need li span{color:rgba(251,248,241,.74)}
body.dusk .qa details{border-color:rgba(255,255,255,.12)}
body.dusk .qa summary{color:#FBF8F1}
body.dusk .qa summary:after{color:#FFB877}
body.dusk .qa p{color:rgba(251,248,241,.74)}
body.dusk .qa details[open] summary{color:#FFE3A8}
body.dusk footer{border-color:rgba(255,255,255,.08)}
body.dusk footer .about,body.dusk footer h4,body.dusk footer .base{color:rgba(251,248,241,.55)}
body.dusk footer li span{color:#FFE3A8}
body.dusk .social a{color:#FBF8F1;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2)}
body.dusk .social a:hover{background:#FBF8F1;color:#16173C}
.faq-grid{display:grid;grid-template-columns:.8fr 1.2fr;gap:clamp(30px,6vw,100px);align-items:start}
.faq-side{position:sticky;top:120px}
.faq-side img{width:100%;max-width:380px;filter:drop-shadow(0 30px 60px rgba(0,0,0,.4))}
.faq-side p{font-weight:500;font-size:16px;line-height:1.55;color:rgba(251,248,241,.7);margin-top:18px;max-width:340px}
.faq-grid .qa{margin-top:0}
@media (max-width:860px){
 .scene-top{min-height:0;display:block}
 .scene-top>img{position:relative;width:100%;height:50vh;object-position:50% 62%;-webkit-mask-image:linear-gradient(180deg,#000 58%,transparent 100%);mask-image:linear-gradient(180deg,#000 58%,transparent 100%)}
 .scene-top:before{background:linear-gradient(180deg,rgba(22,23,60,.6) 0%,rgba(22,23,60,0) 12%)}
 .scene-top .wrap{padding-top:0;margin-top:-6vh;padding-bottom:40px}
 .checks,.faq-grid{grid-template-columns:1fr}.checks img{max-width:300px;order:-1}
 .faq-side{position:static}.faq-side img{max-width:240px;display:block;margin:0 auto}.faq-side p{text-align:center;margin:14px auto 0}}`

const BUILD_CSS = `
.bh{max-width:1240px;margin:0 auto;padding:120px clamp(20px,5vw,64px) clamp(60px,8vw,110px);display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:clamp(30px,5vw,80px);align-items:center}
.bh h1{font-weight:800;font-size:clamp(44px,5.6vw,84px);letter-spacing:-.055em;line-height:.94}
.bh h1 em{font-style:normal;color:var(--blue)}
.bh .bar{max-width:600px;margin-top:34px}
.bh .note{font-family:M;font-size:12px;letter-spacing:.06em;color:var(--mute);margin-top:16px}
.bh-art{position:relative}
.bh-art img.q{width:100%;max-width:520px;height:auto;display:block;margin:0 auto}
.bh-art .badgefloat{position:absolute;left:4%;bottom:10%;width:min(250px,48%);height:auto;filter:drop-shadow(0 18px 30px rgba(11,27,63,.25));transform:rotate(-4deg)}
.bsec{max-width:1240px;margin:0 auto;padding:clamp(60px,8vw,110px) clamp(20px,5vw,64px);border-top:1px solid var(--line)}
.bsec .steps li{border-top:1px solid var(--line);padding-top:22px}
.bgrid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:clamp(30px,5vw,80px);align-items:start}
.bgrid .rows{margin-top:30px}
.bgrid .rows small{color:var(--mute)}
.bgrid .row.no small{color:var(--red)}
.bsec .end{margin-top:36px;display:flex;gap:12px;flex-wrap:wrap}
.cta.ghost2{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--line)}
@media (max-width:860px){.bh{grid-template-columns:1fr;padding-top:100px}.bh-art{order:-1;max-width:380px;margin:0 auto}.bgrid{grid-template-columns:1fr}.need li{flex-direction:column;gap:4px}.need li b{width:auto}}`

export function buildersPage(recent = []) {
  return `${headImg('/card/builders.png', 'For builders · Qalibre', 'Get your Robinhood Chain token checked by Qali, put the live badge on your site, and read the report from your app.', PAGE_CSS + START_CSS + MY_CSS + DASH_CSS + BUILD_CSS)}<body class="me-app bpage">${nav('/builders')}
<header class="bh"><div><div class="k">For builders and projects</div><h1>Show people <em>you're clean.</em></h1>
<p class="lede">Every Qali holder reads Qali's report before they buy. Paste your token address and Qali checks it now, straight from the chain, by the same rules as every launch.</p>
<form class="bar" id="bf"><input id="ba" placeholder="Your token address, 0x…" autocomplete="off" spellcheck="false" aria-label="Token address" required pattern="0x[0-9a-fA-F]{40}"><button id="bb">Check my token</button></form><div class="err" id="be" role="status"></div>
<p class="note">Free · takes a few seconds · works for any token on Robinhood Chain</p></div>
<div class="bh-art"><img class="q" src="/wander/film/f_000.webp" alt="Qali holding a magnifying glass" width="1008" height="1008"><img class="badgefloat" src="/badge/sample.svg" alt="The Checked by Qali badge"></div></header>
<section class="bsec"><div class="k">What one check gives you</div><h2>A report, a badge, <em>an API.</em></h2>
<ol class="steps">
 <li><span>01</span><b>A public report</b><p>Your token gets its own page: who holds it, whether you sold, the wallets you funded, your launch record and what the code can do. If something fails, it says exactly what passes next time.</p></li>
 <li><span>02</span><b>A live badge</b><p>Put it on your site, your docs or your X header. It redraws after every visit, so nobody has to take your word for it.</p></li>
 <li><span>03</span><b>A free API</b><p>Wallets, bots and launchpads can read the same report as JSON at /api/place/your-address and show it next to the buy button. Or link to qalibre.app/go/your-address, and anyone who taps it sends Qali there and sees the postcard in seconds, no account needed.</p></li>
 <li><span>04</span><b>Back again as you grow</b><p>Qali goes back when you pass 100 or 1,000 wallets, and a month on. Every return is a new postcard to the explorers who found you early, and a badge a fresh launch can't fake.</p></li>
</ol></section>
<section class="bsec bclaim"><div class="k">Claim your place</div><h2>Give every visitor <em>a souvenir.</em></h2>
<p class="cl-l">Qali finds your token by itself. Claim its page with the wallet that launched it, name a souvenir, and every Qali that goes in brings one home in its own account. You can add one thing Qali does there too, like a free mint from your contract. Each visit is stamped on the chain with the visitor's number, so your first visitors can prove they were early.</p>
<a class="cta" href="#bf">Find my token's page</a></section>
<section class="bsec bgrid"><div><div class="k">What Qali checks</div><h2>The same rules <em>for everyone.</em></h2>
<ul class="need">
 <li><b>Who holds it</b><span>Qali turns back when the top 10 wallets hold 60% or more.</span></li>
 <li><b>Selling early</b><span>Qali turns back when the wallet that launched it has sold.</span></li>
 <li><b>Funded wallets</b><span>Tokens you sent out count as yours. Together you need to hold under 15%.</span></li>
 <li><b>Your record</b><span>Qali reads every token the same wallet launched. Ten or more from one wallet, or a habit of selling, turns it back.</span></li>
 <li><b>The code</b><span>Outside Pons, any live power to print, freeze or replace the code turns it back.</span></li>
 <li><b>The liquidity</b><span>Qali reads every position in your main pool. If one wallet can pull half of it or more, or you took half of yours back out, it turns back.</span></li>
 <li><b>Who paid for your wallet</b><span>Qali follows the first ETH your wallet received. If the wallet that sent it keeps launching tokens and selling them, it turns back.</span></li>
 <li><b>A real sale</b><span>Qali tries selling your token in a simulation on the chain. A blocked sale, or a tax of 10% or more, turns it back.</span></li>
</ul></div>
<div><div class="k">Checked just now</div><h2 style="font-size:clamp(28px,3vw,40px)">Live from <em>the chain.</em></h2>
${recent.length ? `<ul class="rows">${recent.slice(0, 6).map(row).join('')}</ul>` : '<p class="empty">The first reports arrive in a few minutes.</p>'}
<div class="end"><a class="cta" href="/today">See every report</a><a class="cta ghost2" href="https://x.com/qalibrehq" rel="noopener">Talk to us on X</a></div></div></section>
${footer('/builders')}
<script>(()=>{const f=document.getElementById('bf'),b=document.getElementById('bb'),e=document.getElementById('be')
f.addEventListener('submit',async(ev)=>{ev.preventDefault();const a=document.getElementById('ba').value.trim();b.disabled=true;b.textContent='Qali is on the way…';e.textContent=''
try{const r=await fetch('/api/place/visit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({address:a})});const j=await r.json();if(!r.ok)throw new Error(j.error);location.href='/place/'+j.token}catch(x){e.textContent=x.message||'Qali could not get there.';b.disabled=false;b.textContent='Check my token'}})})()</script></body></html>`
}

export function faqPage() {
  return `${head('FAQ · Qalibre', 'Answers about Qali, its checks, postcards, the Passport and the builder badge.', PAGE_CSS + MY_CSS + PUB_CSS + '.faq-side p{color:var(--mute)}.faq-side img{height:auto;filter:none}@media (max-width:860px){.faq-side{position:static;text-align:center}.faq-side img{max-width:200px;display:block;margin:0 auto}.faq-side p{margin:12px auto 0}}.fh{max-width:1240px;margin:0 auto;padding:130px clamp(20px,5vw,64px) 40px}.fh h1{font-weight:800;font-size:clamp(44px,6vw,92px);letter-spacing:-.055em;line-height:.94}.fh h1 em{font-style:normal;color:var(--blue)}')}<body class="me-app">${nav('/faq')}
<header class="fh"><div><div class="k">FAQ</div><h1>Questions, <em>answered.</em></h1>
<p class="lede">How Qali checks a launch, what a postcard tells you, and what builders get. If something is missing, ask us on X.</p></div></header>
<section class="dk" style="padding-top:clamp(30px,4vw,60px)"><div class="wrap faq-grid"><div class="faq-side"><img src="/wander/film/f_000.webp" alt="Qali holding a magnifying glass" width="1008" height="1008" loading="lazy"><p>Every answer here is how Qali works today.</p></div>
<div>${qa(FAQ)}
<div class="end"><a class="cta" href="/wanderer">Create my Qali</a><a class="cta ghost2" href="https://x.com/qalibrehq" rel="noopener">Ask on X</a></div></div></div></section>
${footer('/faq')}</body></html>`
}

const START_CSS = `
.start{min-height:100vh;min-height:100svh;display:flex;align-items:center;padding:110px 0 70px}
.start .wrap{width:100%;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.9fr);gap:clamp(30px,5vw,80px);align-items:center}
.start h1{font-weight:800;font-size:clamp(44px,5.6vw,84px);letter-spacing:-.055em;line-height:.94}
.start h1 em{font-style:normal;color:var(--blue)}
.start .lede{max-width:520px}
.how{list-style:none;padding:0;display:flex;gap:22px;flex-wrap:wrap;margin-top:26px;font-weight:500;font-size:15px;color:var(--ink)}
.how li{display:flex;align-items:center;gap:9px}
.how li i{font-style:normal;font-family:M;font-size:12px;width:26px;height:26px;border-radius:99px;display:grid;place-items:center;background:rgba(29,91,234,.1);color:var(--blue)}
form{display:flex;gap:10px;max-width:540px;margin-top:30px}
input{flex:1;min-width:0;font:500 18px B,system-ui;padding:18px 20px;border-radius:16px;border:1.5px solid rgba(11,27,63,.16);background:#fff;color:var(--ink);outline:none;transition:border-color .2s,box-shadow .2s}
input:focus{border-color:var(--blue);box-shadow:0 0 0 4px rgba(29,91,234,.12)}
form .cta{border:0;cursor:pointer;flex:none}
form .cta:disabled{opacity:.55;cursor:wait;transform:none}
.scarf{display:flex;align-items:center;gap:14px;margin-top:26px;border:0;padding:0}
.scarf legend{float:left;font-family:M;font-size:12px;letter-spacing:.18em;color:var(--mute);margin-right:4px;padding:0}
.scarf label{position:relative;width:34px;height:34px;border-radius:50%;cursor:pointer;background:var(--c);box-shadow:inset 0 -3px 0 rgba(0,0,0,.14),0 0 0 1px rgba(11,27,63,.08);transition:transform .2s}
.scarf label:hover{transform:translateY(-2px)}
.scarf input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}
.scarf label:has(input:checked){box-shadow:inset 0 -3px 0 rgba(0,0,0,.14),0 0 0 3px var(--paper),0 0 0 5px var(--ink)}
.scarf label:has(input:focus-visible){outline:2px solid var(--blue);outline-offset:6px}
.scarf .nm2{font-weight:500;font-size:15px;color:var(--ink);min-width:64px}
.alt{margin-top:18px;font-weight:500;font-size:15px;color:var(--mute)}
.alt button{font:800 15px B,system-ui;color:var(--ink);background:none;border:0;padding:10px 0;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.msg{margin-top:8px;font-weight:500;font-size:15px;min-height:22px}
.msg.err{color:var(--red)}
.hero-q{position:relative;display:flex;justify-content:center;perspective:1400px}
.pp{position:relative;width:min(520px,100%);aspect-ratio:1.42;border-radius:22px;padding:22px 24px 18px;color:#16173C;background:radial-gradient(120% 90% at 100% 0%,rgba(29,91,234,.07),transparent 60%),repeating-radial-gradient(circle at 20% 120%,rgba(22,23,60,.035) 0 1px,transparent 1px 7px),#FFFDF7;box-shadow:0 1px 0 rgba(255,255,255,.8) inset,0 0 0 1px rgba(22,23,60,.08),0 40px 80px -30px rgba(11,27,63,.45),0 12px 24px -12px rgba(11,27,63,.2);transform:rotate(-3deg);transition:transform .6s cubic-bezier(.2,.8,.2,1);overflow:hidden;display:grid;grid-template-columns:38% 1fr;grid-template-rows:auto 1fr auto;gap:0 20px}
.pp:hover{transform:rotate(-1deg) translateY(-4px)}
.pp-top{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;font-family:M;font-size:11px;letter-spacing:.22em;color:#1D5BEA;padding-bottom:14px;margin-bottom:16px;border-bottom:1px solid rgba(22,23,60,.1)}
.pp-top b{display:flex;align-items:center;gap:8px;font-weight:500}
.pp-ph{border-radius:14px;background:linear-gradient(180deg,#EAF0FF,#F6F3EA);display:flex;align-items:flex-end;justify-content:center;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(22,23,60,.08)}
.pp-ph img{width:92%;height:auto;margin-bottom:-6%;animation:bob 3.4s ease-in-out infinite}
.pp-f{display:flex;flex-direction:column;gap:12px;min-width:0}
.pp-f small{display:block;font-family:M;font-size:9.5px;letter-spacing:.2em;color:#7A8094;margin-bottom:3px}
.pp-f b{display:block;font-weight:800;font-size:15px;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-f .nm{font-size:clamp(24px,2.6vw,34px);letter-spacing:-.04em;line-height:1.05;color:#1D5BEA;min-height:1.1em}
.pp-f .nm.ph{color:rgba(22,23,60,.22)}
.pp-f .two2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pp-mrz{grid-column:1/-1;font-family:M;font-size:11.5px;letter-spacing:.14em;color:rgba(22,23,60,.5);margin-top:16px;padding-top:12px;border-top:1px dashed rgba(22,23,60,.15);white-space:nowrap;overflow:hidden}
.pp-st{position:absolute;right:5%;bottom:6%;width:118px;height:118px;border-radius:50%;border:3px solid #E5582B;color:#E5582B;display:grid;place-items:center;text-align:center;font-family:M;font-size:10px;letter-spacing:.16em;line-height:1.5;transform:rotate(-14deg) scale(1.8);opacity:0;mix-blend-mode:multiply;pointer-events:none}
.pp-st:before{content:"";position:absolute;inset:6px;border-radius:50%;border:1px solid currentColor}
.pp-st b{display:block;font:800 17px B,system-ui;letter-spacing:-.02em}
.pp.done .pp-st{animation:stampin .45s cubic-bezier(.3,1.6,.5,1) forwards}
@keyframes stampin{to{opacity:.92;transform:rotate(-14deg) scale(1)}}
@keyframes bob{50%{transform:translateY(-12px)}}
@media (prefers-reduced-motion:reduce){.pp-ph img{animation:none}.pp{transition:none}.pp.done .pp-st{animation:none;opacity:.92;transform:rotate(-14deg)}}
.card{display:none;max-width:540px}
.card .addr{font-family:M;font-size:13px;color:var(--mute);margin-top:18px;word-break:break-all;padding:14px 16px;border-radius:14px;background:#fff;box-shadow:inset 0 0 0 1px var(--line)}
.card .end{display:flex;gap:12px;flex-wrap:wrap;margin-top:28px}
@media (max-width:860px){
 .start{min-height:0;padding:104px 0 56px}
 .start .wrap{grid-template-columns:1fr;gap:6px;text-align:center}
 .hero-q{order:-1;margin-bottom:26px}.pp{aspect-ratio:auto;width:min(360px,100%);padding:16px 16px 14px;border-radius:18px;gap:0 14px;text-align:left}.pp-top{font-size:9.5px;padding-bottom:10px;margin-bottom:12px}.pp-f{gap:8px}.pp-f b{font-size:13px}.pp-f small{font-size:8.5px}.pp-mrz{font-size:9.5px;margin-top:10px;padding-top:9px}.pp-st{width:92px;height:92px;font-size:8.5px}.pp-st b{font-size:14px}
 .start .lede{margin-left:auto;margin-right:auto}
 .how{justify-content:center;gap:12px;font-size:14px;flex-wrap:nowrap}.how li{gap:6px;white-space:nowrap}.how li i{width:22px;height:22px;font-size:11px}
 .card .addr{font-size:11.5px;padding:12px}
 form{flex-direction:column;margin:22px auto 0}
 .scarf{justify-content:center;gap:10px;margin-top:22px}.scarf legend{display:none}.scarf .nm2{display:none}
 .card{margin:0 auto}.card .end{justify-content:center}
}
@media (max-width:370px){.how{flex-wrap:wrap}}`

const SCARVES = [['sunset', '#FF7A45', 'Sunset'], ['cherry', '#E0384F', 'Cherry'], ['meadow', '#1F9A5B', 'Meadow'], ['lagoon', '#1597A8', 'Lagoon'], ['plum', '#7E3FC8', 'Plum'], ['gold', '#F5B52E', 'Gold']]
const SCARF_PICKER = `<fieldset class="scarf"><legend>SCARF</legend>${SCARVES.map(([k, c, n], i) => `<label style="--c:${c}" title="${n}"><input type="radio" name="scarf" value="${k}" aria-label="${n} scarf"${i ? '' : ' checked'}></label>`).join('')}<span class="nm2" id="scn">Sunset</span></fieldset>`

export function startPage(chain) {
  return `${head('Create my Qali · Qalibre', 'Name your Qali and make a passkey. Your own explorer on Robinhood Chain.', START_CSS)}<body class="home solid">${nav('/wanderer')}
<main class="start"><div class="wrap"><div>
<div id="first"><div class="k">Create my Qali</div><h1>Make Qali<br><em>yours.</em></h1>
<p class="lede">Pick a scarf and a name, then make a passkey with Face ID or your fingerprint. The passkey is the only key to Qali's wallet, so nobody else can move what is in it, Qalibre included.</p>
<ol class="how"><li><i>1</i>Pick a scarf</li><li><i>2</i>Name it</li><li><i>3</i>Make a passkey</li></ol>
${SCARF_PICKER}
<form id="f"><input id="name" maxlength="24" placeholder="Name your Qali" aria-label="Name your Qali" autocomplete="off" required><button class="cta" id="go" type="submit">Create my Qali</button></form>
<div class="alt">Already have one? <button type="button" id="back">Unlock with your passkey</button></div>
<div class="msg" id="msg" role="status"></div>
<div class="fine">Free to start · ${chain.id === 46630 ? 'Robinhood Chain testnet' : 'Robinhood Chain'}</div></div>
<div class="card" id="card"><div class="k">Ready to explore</div><h1><em id="cname">Qali</em> is ready.</h1>
<p class="lede">Your passkey is the only key to this wallet on Robinhood Chain. Open your Qali and let it explore: every new place it goes into is stamped here, on the chain.</p>
<div class="addr" id="caddr"></div>
<div class="end"><a class="cta" href="/qali">Open my Qali</a><a class="cta ghost" href="/faq">Read the FAQ</a></div></div>
</div><div class="hero-q"><div class="pp" id="pp" aria-hidden="true"><div class="pp-top"><b>${mark(18)}PASSPORT</b><span>ROBINHOOD CHAIN</span></div>
<div class="pp-ph"><img id="ppi" src="/wander/film/wave.webp" width="562" height="627" alt=""></div>
<div class="pp-f"><div><small>EXPLORER</small><b class="nm ph" id="ppn">Your Qali</b></div><div class="two2"><div><small>SINCE</small><b id="ppd"></b></div><div><small>STAMPS</small><b>0</b></div></div><div><small>WALLET</small><b id="ppw">Made with your passkey</b></div></div>
<div class="pp-mrz" id="ppm">P&lt;QALI&lt;&lt;YOUR&lt;QALI&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</div>
<div class="pp-st"><span>READY TO<b>Travel</b>ROBINHOOD</span></div></div></div></div></main>
${footer('/wanderer')}
<script>window.QALI_CHAIN=${JSON.stringify(chain)}</script>
<script src="/wanderer.js?v=${WANDER_V}" defer></script>
<script>
const $=(i)=>document.getElementById(i),msg=(t,err)=>{$('msg').textContent=t;$('msg').className='msg'+(err?' err':'')}
const mrz=(n)=>('P<QALI<<'+(n||'YOUR QALI').toUpperCase().replace(/[^A-Z0-9]+/g,'<')+'<'.repeat(40)).slice(0,44)
const name=(n)=>{const t=n.trim();$('ppn').textContent=t||'Your Qali';$('ppn').classList.toggle('ph',!t);$('ppm').textContent=mrz(t)}
$('ppd').textContent=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}).toUpperCase()
$('name').addEventListener('input',(e)=>name(e.target.value))
const SC=${JSON.stringify(Object.fromEntries(SCARVES.map(([k,,n])=>[k,n])))},img=(k)=>'/wander/film/wave'+(k==='sunset'?'':'_'+k)+'.webp'
Object.keys(SC).forEach((k)=>{new Image().src=img(k)})
const scarf=()=>(document.querySelector('.scarf input:checked')||{}).value||'sunset'
const wear=(k)=>{$('ppi').src=img(k);const n=document.getElementById('scn');if(n)n.textContent=SC[k]}
document.querySelectorAll('.scarf input').forEach((r)=>r.addEventListener('change',()=>wear(r.value)))
const show=(w)=>{$('first').style.display='none';$('card').style.display='block';$('cname').textContent=w.name;$('caddr').textContent=w.address;name(w.name);if(w.scarf)wear(w.scarf);$('ppw').textContent=w.address.slice(0,6)+'…'+w.address.slice(-4);$('pp').classList.add('done')}
const busy=(b)=>{$('go').disabled=b;$('back').disabled=b}
const nice=(e)=>/NotAllowed|cancel|abort/i.test(String(e&&(e.name||e.message)))?'Passkey cancelled. Try again when you are ready.':(e&&e.message)||'Something went wrong.'
addEventListener('qali-ready',async()=>{const w=await Qali.me();if(w)show(w)})
$('f').onsubmit=async(e)=>{e.preventDefault();busy(true);msg('Waiting for your passkey…');try{show(await Qali.create($('name').value.trim(),scarf()))}catch(x){msg(nice(x),1)}finally{busy(false)}}
$('back').onclick=async()=>{busy(true);msg('Waiting for your passkey…');try{show(await Qali.unlock($('name').value.trim(),scarf()))}catch(x){msg(nice(x),1)}finally{busy(false)}}
</script></body></html>`
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const wear = (k) => '/wander/film/wave' + (k === 'sunset' ? '' : '_' + k) + '.webp'

const MY_CSS = `
body.me-app{background:var(--paper);color:var(--ink);overflow-x:hidden}
body.me-app nav{background:rgba(251,248,241,.86)!important;backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);box-shadow:0 1px 0 var(--line)!important}
.view{display:none;min-height:100vh;min-height:100svh;padding:96px clamp(16px,4vw,48px) calc(130px + env(safe-area-inset-bottom,0px));max-width:760px;margin:0 auto}
.view.on{display:block}
.view h2{font-weight:800;font-size:clamp(30px,4vw,48px);letter-spacing:-.045em;line-height:1}
.view h2 em{font-style:normal;color:var(--blue)}
.view .lead{font-weight:500;font-size:16px;line-height:1.55;color:rgba(11,27,63,.6);margin-top:12px;max-width:520px}
.pubw .tb{font-weight:800;font-size:clamp(24px,3vw,32px);letter-spacing:-.035em;margin-top:clamp(56px,8vw,90px)}.pubw .tbl{font-weight:500;font-size:15px;color:rgba(11,27,63,.6);margin-top:6px}.pubw .rows{margin-top:14px}
.feed{display:flex;flex-direction:column;gap:clamp(34px,5vw,56px);margin-top:34px}
.pc{position:relative}
.pc-card{position:relative;border-radius:18px;overflow:hidden;background:#fff;color:var(--ink);box-shadow:0 1px 0 rgba(11,27,63,.06),0 30px 60px -30px rgba(11,27,63,.35);transform:rotate(var(--r,-.6deg))}
.pc-art{position:relative;aspect-ratio:16/10;background:#2A2C6E center/cover no-repeat}
.pc-art .me{position:absolute;left:5%;bottom:-2%;width:22%;height:auto;filter:drop-shadow(0 10px 10px rgba(0,0,0,.35))}
.pc.back .pc-art{filter:saturate(.55) brightness(.82)}
.stamp{position:absolute;right:5%;top:7%;width:clamp(84px,18%,116px);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;text-align:center;font-family:M;font-size:9.5px;letter-spacing:.16em;line-height:1.5;transform:rotate(12deg);border:2.5px solid currentColor;background:rgba(251,248,241,.92);mix-blend-mode:normal}
.stamp:before{content:"";position:absolute;inset:5px;border-radius:50%;border:1px solid currentColor}
.stamp b{display:block;font:800 15px B,system-ui;letter-spacing:-.02em}
.stamp.ok{color:var(--green)}.stamp.no{color:var(--red)}.stamp.rt,.stamp.in{color:var(--blue)}.stamp.in b{font-size:22px}.stamp.first{background:var(--blue);color:#FBF8F1;border-color:var(--blue);box-shadow:0 0 0 3px rgba(251,248,241,.92),0 0 0 4.5px var(--blue)}
.pc-body{display:grid;grid-template-columns:1.15fr 1fr;gap:0}
.pc-note{padding:20px 22px 22px;border-right:1px dashed rgba(22,23,60,.16)}
.pc-note .to{font-family:M;font-size:10.5px;letter-spacing:.16em;color:#7A8094}
.pc-note h3{font-weight:800;font-size:22px;letter-spacing:-.03em;margin:6px 0 10px;overflow-wrap:anywhere}
.pc-note h3 span{color:#7A8094;font-weight:500;font-size:15px;margin-left:6px}
.pc-note p{font-weight:500;font-size:15.5px;line-height:1.55;color:#3A4057;font-style:italic}
.pc-facts{list-style:none;margin:0;padding:20px 22px 22px;display:flex;flex-direction:column;gap:9px}
.pc-facts li{font-weight:500;font-size:13.5px;line-height:1.4;color:#3A4057;padding-left:16px;position:relative}
.pc-facts li:before{content:"";position:absolute;left:0;top:.5em;width:7px;height:7px;border-radius:50%;background:#C9CDD8}
.pc-facts li.bad:before{background:#C2412D}.pc-facts li.why{color:#A3301F;font-weight:800}.pc-facts li.good:before{background:#12805C}.pc-facts li.note:before{background:#E59A2B}
.pc-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:14px;padding:0 4px;font-family:M;font-size:11.5px;letter-spacing:.06em;color:rgba(11,27,63,.5)}
.pc-foot a{color:var(--blue);text-decoration:none;font-family:B,system-ui;font-weight:800;font-size:14px;letter-spacing:0}
.pc-foot a+a{margin-left:18px}
.none{margin-top:40px;font-weight:500;font-size:16px;line-height:1.6;color:rgba(11,27,63,.6)}
.send{display:flex;gap:10px;margin-top:28px}
.send input{flex:1;min-width:0;font:500 16px M,monospace;padding:18px 20px;border-radius:16px;border:0;background:rgba(11,27,63,.064);color:var(--ink);outline:none;box-shadow:inset 0 0 0 1px rgba(11,27,63,.096)}
.send input:focus{box-shadow:inset 0 0 0 2px var(--blue)}
.send input::placeholder{color:rgba(11,27,63,.35)}
.send button{font:800 17px B,system-ui;padding:18px 26px;border-radius:16px;border:0;background:var(--blue);color:#fff;cursor:pointer;white-space:nowrap}
.send button:disabled{opacity:.5;cursor:wait}
.going{display:none;align-items:center;gap:14px;margin-top:26px;font-weight:500;color:rgba(11,27,63,.75)}
.going.on{display:flex}.going img{width:54px;animation:walk .6s ease-in-out infinite alternate}
@keyframes walk{to{transform:translateY(-6px) rotate(3deg)}}
.err{color:var(--red);margin-top:14px;font-weight:500;min-height:22px}
.stamps{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:18px;margin-top:30px}
.st2{display:flex;flex-direction:column;align-items:center;gap:8px;text-decoration:none;color:inherit}
.st2 i{width:96px;height:96px;border-radius:50%;display:grid;place-items:center;font:800 15px B,system-ui;letter-spacing:-.02em;border:2.5px solid currentColor;position:relative;transform:rotate(var(--r,-8deg));overflow:hidden;padding:6px;text-align:center;word-break:break-all}
.st2 i:before{content:"";position:absolute;inset:5px;border-radius:50%;border:1px solid currentColor}
.st2.ok i{color:var(--green)}.st2.no i{color:var(--red)}.st2.in i{color:var(--blue);flex-direction:column;display:flex;align-items:center;justify-content:center;line-height:1.1}.st2.in i{font-size:11px;letter-spacing:0;padding:10px;word-break:normal;overflow-wrap:normal}.strip .st2.in i{font-size:9.5px}.strip .st2.in em{font-size:19px}.st2.in em{font-style:normal;font-size:22px;letter-spacing:-.04em;margin-bottom:2px}.st2.first i{background:var(--blue);color:#FBF8F1;border-color:var(--blue)}.st2.first small{color:var(--blue);font-weight:600}
.st2 small{font-family:M;font-size:10.5px;letter-spacing:.1em;color:rgba(11,27,63,.5)}
.tally{display:flex;gap:28px;margin-top:22px}
.tally b{display:block;font-weight:800;font-size:34px;letter-spacing:-.04em}
.tally span{font-family:M;font-size:11px;letter-spacing:.16em;color:rgba(11,27,63,.5)}
.st{position:relative;height:calc(100svh - 96px - 130px);min-height:420px;margin-top:-10px}
.st:before{content:"";position:absolute;left:50%;bottom:16%;width:min(560px,86vw);height:64px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(29,91,234,.16),rgba(29,91,234,0))}
.st img{position:absolute;left:50%;bottom:19%;width:min(360px,58vw,40vh);height:auto;transform:translateX(-50%);animation:bobx 3.4s ease-in-out infinite;filter:drop-shadow(0 24px 24px rgba(11,27,63,.22))}
@keyframes bobx{50%{transform:translate(-50%,-12px)}}
.wd{position:absolute;left:0;right:0;bottom:0;text-align:center}
.wd p{font-weight:500;font-size:15px;color:rgba(11,27,63,.62);margin-top:12px}
.sw{display:flex;gap:12px;justify-content:center;border:0;padding:0;margin:0}
.sw label{position:relative;width:32px;height:32px;border-radius:50%;cursor:pointer;background:var(--c);box-shadow:inset 0 -2px 0 rgba(0,0,0,.2);transition:transform .2s}
.sw label:hover{transform:scale(1.12)}
.sw input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.sw label:has(input:checked){box-shadow:inset 0 -2px 0 rgba(0,0,0,.2),0 0 0 3px var(--paper),0 0 0 4.5px var(--ink)}
#scn.ok{color:var(--green)}
.tabbar{position:fixed;z-index:40;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:flex;gap:4px;padding:7px;border-radius:28px;background:rgba(255,255,255,.86);backdrop-filter:blur(22px) saturate(1.6);-webkit-backdrop-filter:blur(22px) saturate(1.6);box-shadow:inset 0 0 0 1px rgba(11,27,63,.08),0 20px 40px -18px rgba(11,27,63,.35)}
.tabbar button{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:86px;padding:9px 12px 8px;border:0;border-radius:22px;background:transparent;color:rgba(11,27,63,.5);cursor:pointer;font:500 12px B,system-ui;transition:background .25s,color .25s}
.tabbar svg{width:26px;height:26px}
.tabbar .f{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round}
.tabbar .s{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.tabbar .e{fill:currentColor}
.tabbar button:hover{color:var(--ink)}
.tabbar button[aria-selected=true]{background:rgba(29,91,234,.1);color:var(--blue)}
.tabbar button[aria-selected=true] .f{fill:rgba(29,91,234,.14)}
.links .mine{color:var(--blue);font-weight:800}
body.me-app .links span{color:var(--blue)}
@media (prefers-reduced-motion:reduce){.st img,.going img{animation:none}}
@media (max-width:860px){
 .view{padding:84px 14px calc(116px + env(safe-area-inset-bottom,0px))}
 .pc-body{grid-template-columns:1fr}.pc-note{border-right:0;border-bottom:1px dashed rgba(22,23,60,.16);padding:16px 18px}.pc-facts{padding:16px 18px 18px}
 .pc-note h3{font-size:20px}.pc-note p{font-size:15px}
 .stamp{width:78px;font-size:8px}.stamp b{font-size:12.5px}
 .send{flex-direction:column}
 .stamps{grid-template-columns:repeat(3,1fr);gap:14px}.st2 i{width:84px;height:84px;font-size:13px}
 .tabbar{left:10px;right:10px;transform:none;justify-content:space-between}.tabbar button{flex:1;min-width:0;padding:9px 4px 8px}
 .links .mine{display:none}
 .st{height:min(calc(100svh - 84px - 150px),560px);min-height:400px}
}`

const pct = (x) => (Math.round(x * 10) / 10).toString()
const ago = (t) => { const s = Math.max(0, Math.floor(Date.now() / 1000) - t); return s < 3600 ? Math.max(1, Math.round(s / 60)) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago' }
/** A reason short enough for one line in a list. */
const brief = (r = '') => r.replace(/\.$/, '').replace(/^A handful of wallets own most of it/, 'A few wallets own most of it').replace(/^The builder has already sold/, 'The builder already sold').replace(/^The builder and the wallets it sent tokens to hold too much/, "The builder's wallets hold too much").replace(/^The builder has launched (\d+) tokens from this wallet/, 'The builder has launched $1 tokens').replace(/^The builder keeps launching tokens and selling them/, 'The builder launches and sells, again and again').replace(/^Nobody is there/, 'Nobody holds it yet').replace(/^Qali tried selling and the token would not let it/, 'Selling is blocked').replace(/^(One wallet|The builder) can pull ([\d.]+)% of the money out of its market/, '$1 can pull $2% of the liquidity').replace(/^Qali tried selling and the token kept (\d+)% of it/, 'It keeps $1% of every sale')

/** The facts on the back of a postcard, in plain words. Each line is green (good), red (a failed check) or amber (a note). */
const KIND = { app: 'A new app', nft: 'A new collection', multi: 'A new collection' }
/** What to call a place: its name, its symbol, or the kind of place it is. */
export const placeName = (s) => s?.name || s?.symbol || KIND[s?.facts?.type] || 'A new place'

/** The fact lines for a place that is not a token. */
function placeLines(s) {
  const f = s.facts, out = [], bad = new Set(s.reasons)
  out.push([{ app: 'An app, not a token', nft: 'An NFT collection', multi: 'A collection of items' }[f.type] || 'A new contract', ''])
  if (typeof f.uses === 'number') out.push([big(f.uses) + ' transaction' + (f.uses === 1 ? '' : 's') + ' so far', f.uses >= 50 ? 'good' : f.uses < 10 && !(f.name && f.copies >= 10) ? 'bad' : ''])
  if (f.copies) out.push(['Its code now runs in ' + f.copies + ' other contract' + (f.copies === 1 ? '' : 's'), 'note'])
  if ('key' in f) { const l = f.key === undefined ? null : keyLine(f.key); if (l) out.push(l) }
  else if (f.swap === null) out.push(['Nobody can replace its code', 'good'])
  else if (f.swap === 'group') out.push(['A group wallet can change the code', 'note'])
  else if (f.swap === 'wallet') out.push(['One wallet can replace its code', 'bad'])
  if (typeof f.deployerNew === 'number') out.push([f.deployerNew <= 1 ? 'The first new contract from its maker this week' : f.deployerNew + ' new contracts from its maker this week', f.deployerNew >= 10 ? 'bad' : f.deployerNew <= 2 ? 'good' : ''])
  if (f.lookalike) out.push(['Its name uses lookalike letters', 'bad'])
  return [...[...bad].map((r) => [r.replace(/\.$/, ''), 'bad why']), ...out.filter(([t, c]) => !(c === 'bad' && [...bad].length))]
}

/** Below this many wallets a place is too new for its counts to mean anything, so the card leaves them out. */
const EARLY_HOLDERS = 30
const early = (f) => typeof f?.holders === 'number' && f.holders < EARLY_HOLDERS

export function factLines(s) {
  if (s.facts?.type) return placeLines(s)
  const f = s.facts, out = []
  const bad = new Set(s.reasons)
  if (typeof f.holders === 'number' && !early(f)) {
    // A busy token read from a snapshot (snapshot.js): the count is a floor, so the card says "at least".
    out.push([(f.sampled ? 'At least ' : '') + big(f.holders) + ' wallets hold it', 'good'])
    if (typeof f.top10 === 'number' && pct(f.top10) !== '0') out.push(['The top 10 hold ' + pct(f.top10) + '%', f.top10 >= 60 ? 'bad' : f.top10 < 35 ? 'good' : ''])
    // Left out of the top ten: contracts made for this token, like staking, which hold for many people.
    if (typeof f.inVaults === 'number' && f.inVaults >= 1) out.push([pct(f.inVaults) + '% sits in contracts made for this token, like staking', ''])
  }
  if (!f.creator) out.push(['Qali could not find who built it', 'bad'])
  else {
    if (typeof f.devSold === 'boolean') out.push([f.devSold ? 'The builder has sold' : 'The builder has not sold', f.devSold ? 'bad' : 'good'])
    if (typeof f.dev === 'number' && f.dev > 0) out.push(['The builder holds ' + pct(f.dev) + '%' + (f.locked ? (f.locked >= f.dev ? ', all locked by Moona for now' : ', ' + pct(f.locked) + '% of it locked by Moona') : ''), f.dev + (f.fromDevShare || 0) >= 15 ? 'bad' : 'note'])
    if (typeof f.fromDev === 'number' && f.fromDev > 0) out.push(['The builder sent tokens to ' + f.fromDev + ' wallet' + (f.fromDev === 1 ? '' : 's') + ', holding ' + pct(f.fromDevShare) + '%', f.dev + f.fromDevShare >= 15 ? 'bad' : 'note'])
    if (f.funder) {
      if (f.funderIsContract) out.push([f.funderVia ? "The builder's wallet was first paid through the " + f.funderVia + ' bridge' : "The builder's wallet was first paid by a contract, not a person", 'note'])
      else if (typeof f.funderLaunches === 'number') out.push([f.funderLaunches === 0 ? "The wallet that paid for the builder's wallet has launched no token Qali has seen" : "The wallet that paid for the builder's wallet has launched " + f.funderLaunches + ' token' + (f.funderLaunches === 1 ? '' : 's') + ' Qali has seen', f.funderLaunches === 0 ? 'good' : f.funderLaunches >= 5 && f.funderRugRate >= 0.8 ? 'bad' : 'note'])
    }
    if (typeof f.devLaunches === 'number' && f.devLaunches < 10) out.push([f.devLaunches <= 1 ? 'First launch from this wallet' : f.devLaunches + ' launches from this wallet', f.devLaunches >= 10 ? 'bad' : f.devLaunches <= 2 ? 'good' : ''])
  }
  if (f.sellBlocked === false) {
    const tax = Math.max(f.sellTax || 0, f.walletTax || 0)
    out.push([tax < 0.5 ? 'Qali tried selling: it works, with no tax' : 'Qali tried selling: it works, with a ' + pct(tax) + '% tax', tax >= 10 ? 'bad' : tax < 0.5 ? 'good' : 'note'])
  }
  if (typeof f.liqWallet === 'number') {
    if (f.liqWallet < 5) out.push([f.liqInContracts >= 95 ? 'No wallet can pull its liquidity: it sits in a contract' : 'No single wallet holds much of its liquidity', 'good'])
    else out.push([(f.liqWalletIsBuilder ? 'The builder' : 'One wallet') + ' can pull ' + pct(f.liqWallet) + '% of its liquidity', f.liqWallet >= 50 ? 'bad' : 'note'])
  }
  if (f.pons) out.push(['Made on Pons: nobody can print or freeze it', 'good'])
  if (f.moona) out.push(['Launched on Moona', ''])
  else if (Array.isArray(f.livePowers)) {
    const p = others(f.livePowers), up = f.livePowers.some((x) => x.key === 'upgrade')
    if (p.length) out.push(['Someone can still ' + p.map((x) => x.label.replace(/^Can /, '').toLowerCase()).join(', '), 'bad'])
    const l = up ? (f.key === undefined ? ['Someone can still replace the contract code', 'bad'] : keyLine(f.key)) : null
    if (l) out.push(l)
    if (!p.length && !up) out.push(['No owner powers left in the code', 'good'])
  }
  for (const fl of s.flags) out.push([fl.replace(/\.$/, ''), 'note'])
  // Why Qali turned back comes first, in red; the facts that back it up follow.
  return [...[...bad].map((r) => [r.replace(/\.$/, ''), 'bad why']), ...out]
}

/** What Qali writes on the card: only what the chain showed, in Qali's voice. */
const big = (n) => Number(n).toLocaleString('en-US')
/** What Qali says when it went back because something happened there. Null for first visits and older returns. */
function backSaid(s) {
  const f = s.facts || {}, m = f.milestone
  if (s.kind !== 'return' || !m) return null
  const unit = f.type ? 'transaction' : 'wallet', size = f.type ? f.uses : f.holders
  const was = typeof m.was === 'number' ? m.was : null
  if (m.key === 'again') return s.go ? `I went back for another look.${typeof size === 'number' ? ` ${big(size)} ${unit}${size === 1 ? '' : 's'} here now${was !== null && was !== size ? `, ${big(was)} on my first visit` : ''}.` : ''} Every check still passes.` : null
  if (m.key === 'turned') return `I came back and turned around at the gate this time. ${s.reasons[0] || ''}`.trim()
  if (m.key === 'caught') return `${m.by || 'An explorer'} caught something I missed: ${CAUGHT_SAID[m.kind] || 'it went bad'} after I passed it. I read the transaction on the chain and it is true, so I turn back here now, and every Qali turns back from this maker's next place too.`
  if (m.key === 'month') return `I came back a month on, and it is still here.${typeof size === 'number' ? ` ${big(size)} ${unit}${size === 1 ? '' : 's'} now.` : ''} Nothing on the chain has changed for the worse.`
  return `I came back because it grew.${was !== null ? ` On my first visit there ${was === 1 ? 'was' : 'were'} ${big(was)} ${unit}${was === 1 ? '' : 's'}.` : ''} Now there are ${big(size)}, and every check still passes.`
}
const CAUGHT_SAID = { sold: 'the builder sold', swapped: 'its code was swapped', printed: 'new tokens were printed' }
/** The stamp on a postcard from a return: what happened, in a word or two. */
const backStamp = (s) => { const m = s.facts?.milestone; if (!m) return null; if (m.key === 'again') return s.go ? ['rt', 'LOOKED AGAIN', 'Still fine'] : ['no', 'QALI', 'Turned back']; if (m.key === 'turned') return ['no', 'BACK AGAIN', 'Turned back']; if (m.key === 'caught') return ['no', 'CAUGHT', 'Turned back']; if (m.key === 'month') return ['rt', 'A MONTH ON', 'Still here']; return ['rt', 'IT GREW', { size100: '100+', size1000: '1,000+', size10000: '10K+' }[m.key]] }
/** One line for a return in a list. */
const backLine = (s) => { const m = s.facts?.milestone; if (!m) return null; if (m.key === 'again') return 'Looked again, still fine'; if (m.key === 'turned' || m.key === 'caught') return null; if (m.key === 'month') return 'A month on, still here'; const f = s.facts; return `Back again: ${big(f.type ? f.uses : f.holders)} ${f.type ? 'transactions' : 'wallets'} now` }

export function said(s) {
  const f = s.facts || {}, n = f.holders
  const b = backSaid(s)
  if (b) return b
  if (f.type) {
    if (!s.go) return `I stopped at the gate and came home. ${s.reasons[0] || ''}`.trim()
    const u = typeof f.uses === 'number' ? `${big(f.uses)} transaction${f.uses === 1 ? '' : 's'} here so far` : 'People are already using it'
    return s.kind === 'return' ? `I came back a week later. ${u}, and nothing on the chain has changed for the worse.` : `${u}. ${f.swap === null ? 'Nobody can swap its code, and nothing' : 'Nothing'} on the chain worried me.`
  }
  const who = typeof n === 'number' && !early(f) ? `${f.sampled ? 'At least ' : ''}${big(n)} wallets here so far` : ''
  if (!s.go) return `I stopped at the gate and came home. ${s.reasons[0] || ''}`.trim() + (s.reasons.length > 1 ? ` ${s.reasons.length - 1} more thing${s.reasons.length > 2 ? 's' : ''} worried me too.` : '')
  if (s.kind === 'return') return `I came back a week later. ${who ? who.charAt(0).toUpperCase() + who.slice(1) + ', and' : 'And'} nothing on the chain has changed for the worse.`
  // A brand-new place: the facts below say the rest, so Qali only says it got there early.
  if (!who && early(f) && n > 0) return 'I got here early, and nothing on the chain worried me.'
  return `${who ? who.charAt(0).toUpperCase() + who.slice(1) + '. ' : ''}${f.devSold === false ? "The builder hasn't sold, and " : ''}${f.devSold === false ? 'nothing' : 'Nothing'} on the chain worried me.`
}

/** One postcard. `scarf` puts the reader's own Qali in the picture. */
export function postcard(s, scarf = 'sunset', { share = true, trip = null, explorer = '' } = {}) {
  const title = esc(placeName(s))
  const sym = s.symbol ? `<span>$${esc(s.symbol)}</span>` : ''
  const img = s.painted ? `/art/${s.id}.jpg), url(/wander/${s.scene}.webp` : `/wander/${s.scene}.webp`
  const st = trip ? (trip.visitor === 1 ? ['in first', 'FIRST', '#1'] : ['in', 'VISITOR', '#' + trip.visitor]) : backStamp(s) || (s.kind === 'return' ? (s.go ? ['rt', 'A WEEK ON', 'Still fine'] : ['no', 'A WEEK ON', 'Turned back']) : s.go ? ['ok', 'CHECKS', 'Passed'] : ['no', 'QALI', 'Turned back'])
  const note = (trip ? `Every check passed, so I went in and stamped my Passport. ${trip.visitor === 1 ? 'Nobody had been in before me, so I am visitor number one, and that never changes.' : `I was visitor number ${trip.visitor}.`} ` : '') + esc(trip ? said(s).replace(/ ?Nothing on the chain worried me\.$|,? and nothing on the chain worried me\.$/, '.').replace(/\.\.$/, '.').replace(/^\.$/, '') : said(s))
  const url = `/p/${s.id}`
  const x = `https://x.com/intent/post?text=${encodeURIComponent(`${s.kind === 'return' && s.facts?.milestone && s.go ? 'Qali went back to' : 'Qali visited'} ${s.symbol ? '$' + s.symbol : s.name || 'a new place'} on Robinhood Chain and ${s.go ? 'every check passed' : 'turned back'}.\n\n${s.token}`)}&url=${encodeURIComponent('https://qalibre.app' + url)}`
  return `<article class="pc${s.go ? '' : ' back'}" style="--r:${((parseInt(s.token.slice(-2), 16) % 7) - 3) * 0.25}deg"><div class="pc-card"><div class="pc-art" style="background-image:url(${img})"><img class="me" src="${wear(scarf)}" alt=""><div class="stamp ${st[0]}"><span>${st[1]}<b>${st[2]}</b>ON CHAIN</span></div></div>
<div class="pc-body"><div class="pc-note"><div class="to">${trip ? (trip.visitor === 1 ? 'QALI GOT THERE FIRST' : 'QALI WENT IN') : s.kind === 'return' ? (s.facts?.milestone?.key === 'again' ? (s.go ? 'ANOTHER LOOK' : 'FROM QALI') : s.facts?.milestone?.key === 'caught' ? 'WHAT I MISSED' : s.facts?.milestone ? 'BACK AGAIN' : 'BACK AGAIN, A WEEK LATER') : 'FROM QALI'}</div><h3>${title}${sym}</h3><p>${note}</p></div><ul class="pc-facts">${factLines(s).map(([t, c]) => `<li${c ? ` class="${c}"` : ''}>${esc(t)}</li>`).join('')}</ul></div></div>
<div class="pc-foot"><span>${ago(s.at)} · ${s.token.slice(0, 6)}…${s.token.slice(-4)}</span><span>${trip?.tx && explorer ? `<a href="${explorer}/tx/${trip.tx}" target="_blank" rel="noopener">Stamp on chain</a>` : ''}${s.facts?.milestone?.key === 'caught' && /^0x[0-9a-f]{64}$/.test(s.facts.milestone.tx || '') ? `<a href="https://explorer.chain.robinhood.com/tx/${s.facts.milestone.tx}" target="_blank" rel="noopener">The proof</a>` : ''}${share ? `<a href="${url}">Open</a><a href="${x}" target="_blank" rel="noopener">Share</a>` : ''}</span></div></article>`
}

const ICON = {
  launches: '<svg viewBox="0 0 28 28" aria-hidden="true"><rect class="f" x="4" y="5" width="20" height="18" rx="3"/><path class="s" d="M8.5 10.5h11M8.5 14h11M8.5 17.5h7"/></svg>',
  today: '<svg viewBox="0 0 28 28" aria-hidden="true"><path class="f" d="M4.5 13 14 5l9.5 8v9.5a1.5 1.5 0 0 1-1.5 1.5h-5v-6.5h-6V24H6a1.5 1.5 0 0 1-1.5-1.5z"/></svg>',
  send: '<svg viewBox="0 0 28 28" aria-hidden="true"><circle class="f" cx="12.5" cy="12.5" r="7.5"/><path class="s" d="M18 18l6 6"/><path class="s" d="M12.5 9.5v6M9.5 12.5h6"/></svg>',
  pass: '<svg viewBox="0 0 28 28" aria-hidden="true"><rect class="f" x="6" y="3.5" width="16" height="21" rx="3"/><circle class="s" cx="14" cy="12" r="3.6"/><path class="s" d="M10.5 19h7"/></svg>',
  qali: '<svg viewBox="0 0 28 28" aria-hidden="true"><path class="f" d="M7 16.5a7 7 0 0 1 14 0v2.5a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z"/><path class="s" d="M3.5 12.6c3-1.4 6.6-2.1 10.5-2.1s7.5.7 10.5 2.1M8.6 11.2C9 7.4 11.2 5 14 5s5 2.4 5.4 6.2"/><circle class="e" cx="11.6" cy="16.8" r="1.3"/><circle class="e" cx="16.4" cy="16.8" r="1.3"/></svg>',
}

const DASH_CSS = `
body.dusk .bar input{background:rgba(255,255,255,.08);color:#FBF8F1;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}body.dusk .bar input::placeholder{color:rgba(251,248,241,.4)}body.dusk .bar button{background:#FBF8F1;color:#16173C}body.dusk .err{color:#FF9C8A}
.dash{max-width:1120px;margin:0 auto;padding:100px clamp(16px,4vw,48px) calc(130px + env(safe-area-inset-bottom,0px))}
.hi{display:flex;align-items:center;gap:18px}
.hi img{width:64px;height:auto;filter:drop-shadow(0 8px 10px rgba(11,27,63,.2))}
.hi h1{font-weight:800;font-size:clamp(28px,3.6vw,44px);letter-spacing:-.045em;line-height:1}
.hi p{font-weight:500;font-size:15px;color:rgba(11,27,63,.6);margin-top:6px}
.bar{display:flex;gap:10px;margin-top:30px}
.bar input{flex:1;min-width:0;font:500 16px M,monospace;padding:17px 20px;border-radius:16px;border:0;background:rgba(11,27,63,.056);color:var(--ink);outline:none;box-shadow:inset 0 0 0 1px rgba(11,27,63,.080)}
.bar input:focus{box-shadow:inset 0 0 0 2px var(--blue)}.bar input::placeholder{color:rgba(11,27,63,.35)}
.bar button{font:800 16px B,system-ui;padding:17px 24px;border-radius:16px;border:0;background:var(--blue);color:#fff;cursor:pointer;white-space:nowrap}
.bar button:disabled{opacity:.5;cursor:wait}
.nums{display:grid;grid-template-columns:repeat(4,1fr);margin-top:48px;border-top:1px solid rgba(11,27,63,.080);border-bottom:1px solid rgba(11,27,63,.080)}
.nums div{padding:22px 0 22px 22px;border-left:1px solid rgba(11,27,63,.080)}.nums div:first-child{border-left:0;padding-left:0}
.nums b{display:block;font-weight:800;font-size:clamp(30px,3.4vw,42px);letter-spacing:-.045em;line-height:1}
.nums span{display:block;margin-top:8px;font-family:M;font-size:10.5px;letter-spacing:.14em;color:rgba(11,27,63,.5)}
.nums .g b{color:var(--green)}.nums .r b{color:var(--red)}
.top{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,400px);gap:clamp(30px,5vw,64px);align-items:center}
.feat{display:block;text-decoration:none;color:inherit;border-radius:20px;overflow:hidden;background:#fff;box-shadow:0 1px 0 rgba(11,27,63,.06),0 30px 60px -30px rgba(11,27,63,.4);transform:rotate(1.2deg);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.feat:hover{transform:rotate(0) translateY(-4px)}
.fi{position:relative;aspect-ratio:16/10;background:#2A2C6E center/cover no-repeat}
.fi .me{position:absolute;left:5%;bottom:-2%;width:22%;height:auto;filter:drop-shadow(0 10px 10px rgba(0,0,0,.35))}
.fi .stamp{width:clamp(76px,22%,96px)}.fi .stamp b{font-size:13px}
.feat.back .fi{filter:saturate(.55) brightness(.82)}
.ft{padding:16px 20px 18px}
.ft small{display:block;font-family:M;font-size:10.5px;letter-spacing:.14em;color:rgba(11,27,63,.45)}
.ft b{display:block;margin-top:6px;font-weight:800;font-size:19px;letter-spacing:-.03em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ft b span{font-weight:500;font-size:14px;color:rgba(11,27,63,.45);margin-left:6px}
.ft em{display:block;margin-top:3px;font-style:normal;font-weight:500;font-size:14px;color:var(--green)}.feat.back .ft em{color:var(--red)}.fi .stamp.in b{font-size:20px}
.err:empty,#res:empty{display:none}
.qback{display:block;margin-top:16px;padding:0;border:0;background:none;cursor:pointer;text-align:left;font:800 15.5px/1.45 B,system-ui;color:var(--blue)}.qback[hidden]{display:none}.qback i{font-style:normal;white-space:nowrap}.qback span{display:inline-block;margin-left:8px;transition:transform .2s}.qback:hover span{transform:translateX(4px)}
.hint{margin-top:14px;font-weight:500;font-size:14px;line-height:1.55;color:rgba(11,27,63,.5);max-width:520px}
.why{margin-top:16px;font-weight:500;font-size:14.5px;color:rgba(11,27,63,.6)}.why b{color:var(--ink)}
.cols{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:clamp(30px,5vw,64px);margin-top:54px}
.hd{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px}
.hd h2{font-weight:800;font-size:20px;letter-spacing:-.03em}.hd a,.hd button{font:800 14px B,system-ui;color:var(--blue);text-decoration:none;background:none;border:0;cursor:pointer;padding:0}
.rows{list-style:none;margin:0;padding:0}
.row a{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:14px;align-items:center;padding:14px 0;text-decoration:none;color:inherit}
.row a:hover b{color:var(--blue)}
.row+.row{border-top:1px solid rgba(11,27,63,.056)}
.dot{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;border:2px solid currentColor}
.dot svg{width:18px;height:18px}
.row.ok .dot{color:var(--green)}.row.no .dot{color:var(--red)}.row.rt .dot{color:var(--blue)}
.row b{display:block;font-weight:800;font-size:16px;letter-spacing:-.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row b span{font-weight:500;color:rgba(11,27,63,.45);font-size:14px;margin-left:6px}
.row small{display:block;font-weight:500;font-size:13.5px;color:rgba(11,27,63,.6);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row.no small{color:var(--red)}
.row time{font-family:M;font-size:11px;color:rgba(11,27,63,.4);white-space:nowrap}
.empty{font-weight:500;font-size:15px;line-height:1.6;color:rgba(11,27,63,.55);padding:14px 0}
.chips{display:flex;gap:8px;margin:22px 0 10px}
.chips button{font:800 13.5px B,system-ui;padding:9px 16px;border-radius:999px;border:0;background:rgba(11,27,63,.048);color:rgba(11,27,63,.7);cursor:pointer}
.chips button[aria-pressed=true]{background:var(--blue);color:#fff}
.strip{display:flex;flex-wrap:wrap;gap:18px;padding:12px 0 0}.strip::-webkit-scrollbar{display:none}
.strip .st2 i{width:76px;height:76px;font-size:12px}
#res{margin-top:26px;max-width:640px}
.going2{display:none;align-items:center;gap:12px;margin-top:18px;font-weight:500;color:rgba(11,27,63,.75)}.going2.on{display:flex}.going2 img{width:46px;animation:walk .6s ease-in-out infinite alternate}
.v2{display:none}.v2.on{display:block}
.row.in .dot{color:var(--blue);font:800 13px B,system-ui;letter-spacing:-.02em}
.qx{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,64px);align-items:start}
.qx .st{height:560px;margin-top:0}
.qx .st{overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent);mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent)}
.out #av{visibility:hidden}
#qc{-webkit-mask-image:radial-gradient(closest-side,#000 72%,transparent 100%);mask-image:radial-gradient(closest-side,#000 72%,transparent 100%);position:absolute;left:50%;bottom:10%;width:min(440px,72vw,52vh);height:auto;aspect-ratio:1;transform:translateX(-50%);display:none;pointer-events:none}
.live #qc{display:block}.live #av{visibility:hidden;animation:none}
.away{position:absolute;left:0;right:0;bottom:30%;text-align:center;display:none;font-weight:500;font-size:15px;line-height:1.55;color:rgba(11,27,63,.55)}
.away b{display:block;font-weight:800;font-size:19px;letter-spacing:-.02em;color:var(--ink)}
.out .away{display:block}.out #qc{visibility:hidden}
.cap{position:absolute;left:50%;top:6%;transform:translate(-50%,6px);max-width:min(340px,86%);padding:11px 16px;border-radius:16px;background:#fff;box-shadow:0 12px 30px -16px rgba(11,27,63,.45);font-weight:700;font-size:14.5px;line-height:1.4;text-align:center;color:var(--ink);opacity:0;transition:opacity .35s,transform .35s;pointer-events:none}
.cap.on{opacity:1;transform:translate(-50%,0)}
.ql{margin-top:16px;font-weight:500;font-size:16.5px;line-height:1.6;color:rgba(11,27,63,.7);max-width:500px}
.qb{margin-top:24px;display:flex;gap:10px}
.qb button{font:800 16px B,system-ui;padding:17px 26px;border-radius:16px;border:0;cursor:pointer}
.qb .go{background:var(--blue);color:#fff;box-shadow:0 14px 30px -14px rgba(29,91,234,.7)}.qb .go:disabled{opacity:.55;cursor:default;box-shadow:none}
.qb .ghost{background:rgba(11,27,63,.06);color:var(--ink)}
.qf{margin-top:12px;font-weight:500;font-size:13.5px;line-height:1.5;color:rgba(11,27,63,.5);max-width:460px}
.sub{font-weight:800;font-size:18px;letter-spacing:-.03em;margin-top:44px}
.stamps.small{grid-template-columns:repeat(auto-fill,minmax(84px,1fr));margin-top:18px}.stamps.small .st2 i{width:72px;height:72px;font-size:11px;opacity:.8}
.fx{display:flex;gap:22px;align-items:center;margin-top:30px;max-width:620px}.fx>i{flex:none;width:104px;height:104px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border:2.5px dashed rgba(11,27,63,.28);color:rgba(11,27,63,.42);position:relative;transform:rotate(-8deg);font-style:normal}.fx>i small{font:500 8.5px M,monospace;letter-spacing:.16em}.fx>i b{font:800 26px B,system-ui;letter-spacing:-.03em;line-height:1.05}
.fx.on>i{border:2.5px solid var(--blue);color:var(--blue)}.fx.on>i:before{content:"";position:absolute;inset:5px;border-radius:50%;border:1px solid currentColor}
.fx h3{font-weight:800;font-size:19px;letter-spacing:-.025em}.fx p{font-weight:500;font-size:14.5px;line-height:1.55;color:rgba(11,27,63,.66);margin-top:6px}.fx .fl{color:var(--ink);font-weight:700;font-size:13.5px;margin-top:10px}.fx .fc{font:500 10.5px M,monospace;letter-spacing:.16em;color:var(--blue);margin-top:8px}
@media (max-width:420px){.fx{flex-direction:column;align-items:flex-start;gap:14px}.fx>i{width:88px;height:88px}.fx>i b{font-size:22px}.fx>i small{font-size:7.5px}}
.tn{margin-top:18px;font-weight:500;font-size:13.5px;line-height:1.55;color:rgba(11,27,63,.55);max-width:520px}.tn a{color:var(--blue);font-weight:700;text-decoration:none}
.mapw{margin-top:48px;margin-bottom:8px;max-width:760px}.mp{display:flex;align-items:center;gap:12px}.mp a{flex:1;min-width:0}.mp button{flex:none;font:800 13.5px B,system-ui;padding:10px 16px;border-radius:999px;border:0;background:rgba(29,91,234,.1);color:var(--blue);cursor:pointer}.mp button[aria-pressed=true]{background:var(--blue);color:#fff}.mp button:disabled{opacity:.6;cursor:wait}
.onchain{margin-top:40px}.onchain a{font:800 14px B,system-ui;color:var(--blue);text-decoration:none}
@media (min-width:861px){
 .dash .tabbar{position:sticky;top:86px;left:auto;bottom:auto;transform:none;width:max-content;margin:0 0 36px;padding:5px;border-radius:999px;box-shadow:inset 0 0 0 1px rgba(11,27,63,.08),0 10px 30px -18px rgba(11,27,63,.3)}
 .dash .tabbar button{flex-direction:row;gap:8px;min-width:0;padding:9px 16px;border-radius:999px;font-size:14px;font-weight:800}
 .dash .tabbar svg{width:20px;height:20px}
 .dash{padding-bottom:90px}
}
.v2 .wd{bottom:6%}
@media (max-width:860px){
 .dash{padding:84px 16px calc(116px + env(safe-area-inset-bottom,0px))}
 .hi img{width:52px}
 .bar{flex-direction:column}
 .nums{grid-template-columns:repeat(2,1fr)}.nums div:nth-child(3){border-left:0;padding-left:0}.nums div:nth-child(n+3){border-top:1px solid rgba(11,27,63,.080)}
 .cols{grid-template-columns:1fr;gap:40px;margin-top:40px}
 .qx{grid-template-columns:1fr;gap:0}.qx .st{order:-1;height:360px;min-height:0;margin:-6px 0 6px}#qc{bottom:18%;width:min(300px,70vw)}.away{bottom:38%}.qx .st img{bottom:30%;width:min(220px,52vw)}.qx .st:before{bottom:27%}.qb button{flex:1}
 .top{grid-template-columns:1fr;gap:28px}.row small{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.feat{transform:none}.nums{margin-top:32px}
}`

const ok = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const no = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'

/** One place as a single line: stamp, name, the main reason or what passed, and when. */
export const passStamp = (s, trip = null, i = 0) => trip ? `<a class="st2 in${trip.visitor === 1 ? ' first' : ''}" href="/place/${s.token}" style="--r:${(i % 5) * 4 - 8}deg"><i><em>#${trip.visitor}</em>${esc((s.symbol || '?').slice(0, 8))}</i><small>${trip.visitor === 1 ? 'FIRST VISITOR' : 'VISITOR #' + trip.visitor}</small></a>` : `<a class="st2 ${s.go ? 'ok' : 'no'}" href="/place/${s.token}" style="--r:${(i % 5) * 4 - 8}deg"><i>${esc((s.symbol || '?').slice(0, 8))}</i><small>${s.go ? 'PASSED' : 'TURNED BACK'}</small></a>`

export function row(s) {
  const c = s.kind === 'return' && s.go ? 'rt' : s.go ? 'ok' : 'no'
  const more = s.reasons.length > 1 ? ` · ${s.reasons.length - 1} more` : ''
  const line = s.go ? (s.kind === 'return' ? backLine(s) || 'A week on, still fine' : 'Every check passed') : s.reasons.length ? brief(s.reasons[0]) + more : 'Turned back'
  return `<li class="row ${c}" data-go="${s.go ? 1 : 0}"><a href="/place/${s.token}"><span class="dot">${s.go ? ok : no}</span><span><b>${esc(placeName(s))}${s.symbol ? `<span>$${esc(s.symbol)}</span>` : ''}</b><small>${esc(line)}</small></span><time>${ago(s.at)}</time></a></li>`
}

/** How a stamped place is doing now, in a few words: '1,240 wallets now'. Empty when Qali has not read it again. */
const nowLine = (t, size) => { const n = size?.get(t.token.toLowerCase()); return typeof n === 'number' && n > 0 ? `${big(n)} ${t.s?.facts?.type ? 'transactions' : 'wallets'} now` : '' }
const tripRow = (t, size) => `<li class="row in"><a href="/place/${t.token}"><span class="dot">#${t.visitor}</span><span><b>${esc(placeName(t.s))}${t.s?.symbol ? `<span>$${esc(t.s.symbol)}</span>` : ''}</b><small>${t.visitor === 1 ? 'First visitor' : 'Visitor #' + t.visitor} · ${t.souvenir ? `brought home ${esc(t.souvenir)}` : nowLine(t, size) || 'stamped on the chain'}</small></span><time>${ago(t.at)}</time></a></li>`
/** A place on today's map, with the button that sends Qali there next. */
const mapRow = (s, picked) => `<li class="row ok mp"><a href="/place/${s.token}"><span class="dot">${ok}</span><span><b>${esc(placeName(s))}${s.symbol ? `<span>$${esc(s.symbol)}</span>` : ''}</b><small>Every check passed · ${ago(s.at)}</small></span></a><button data-pick="${s.token}" aria-pressed="${!!picked && picked.toLowerCase() === s.token.toLowerCase()}">${picked && picked.toLowerCase() === s.token.toLowerCase() ? 'Going first' : 'Go next'}</button></li>`

/** Your Qali, signed in. Home: today on the chain, your watchlist and the newest launches. */
export function myPage(w, { catches = 0, stats = {}, watch = [], latest = [], mine = [], counts = { places: 0, safe: 0 }, trips = [], exploring = 0, exploreOn = false, chain = null, founder = null, streak = 0, rank = null, map = [], picked = null, size = null, taste = { n: 0, ready: false, lean: [] } } = {}) {
  const name = esc(w.name), scarf = SCARVES.some(([k]) => k === w.scarf) ? w.scarf : 'sunset'
  // On testnet the Passport is a practice round: say so where stamps are made and shown, and where to tell us what broke.
  const practice = chain?.id === 46630 ? `<p class="tn">This is the practice round, on Robinhood Chain testnet. Stamps here are for testing and start fresh on mainnet. Something wrong? <a href="https://x.com/qalibrehq" target="_blank" rel="noopener">Tell us on X</a>.</p>` : ''
  const sc = SCARVES.find(([k]) => k === scarf)
  // Founding Explorers: three days in the practice round, with three stamps, earns a numbered stamp on mainnet day one.
  const day = (t) => new Date(t * 1000).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const fw = founder?.week
  const founding = !founder?.practice ? '' : founder.n
    ? `<div class="fx on"><i><small>FOUNDING</small><b>#${founder.n}</b><small>EXPLORER</small></i><div><h3>${name} is Founding Explorer #${founder.n}.</h3><p>On mainnet day one you collect this stamp with one fingerprint. It stays in ${name}'s Passport for good, and the number is yours alone.</p></div></div>`
    : founder.left
      ? `<div class="fx"><i><small>FOUNDING</small><b>#?</b><small>EXPLORER</small></i><div><h3>Become a Founding Explorer.</h3><p>Three days of exploring here and three stamps earn ${name} a numbered Founding Explorer stamp on mainnet day one.</p>${fw ? `<p class="fl">${fw.stamps} of 3 stamps. Day three is ${day(fw.day3)}.</p>` : ''}<p class="fc">${founder.left} OF 100 LEFT</p></div></div>`
      : '<p class="tn">All 100 Founding Explorer places are taken.</p>'
  const swatches = SCARVES.map(([k, c, n]) => `<label style="--c:${c}" title="${n}"><input type="radio" name="scarf" value="${k}" aria-label="${n} scarf"${k === scarf ? ' checked' : ''}></label>`).join('')
  const stampsOf = (list) => list.map((s, i) => passStamp(s, null, i)).join('')
  const tripStamps = (list) => list.filter((t) => t.s).map((t, i) => passStamp(t.s, t, i)).join('')
  const until = exploring ? new Date(exploring * 1000).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''
  const today = trips.filter((t) => t.at > Date.now() / 1000 - 86400).length
  // What this Qali has learned about its owner, in plain words: 'apps and brand-new launches'.
  const lean = taste.lean || []
  const learned = taste.ready && lean.length ? (lean.length === 1 ? lean[0] : lean.slice(0, -1).join(', ') + ' and ' + lean.at(-1)) : ''
  const tasteLine = !taste.n ? `${name} does not know your taste yet. Every place you pick or send it to teaches it what you like, and it explores more of that.`
    : !taste.ready ? `${name} is starting to learn your taste: ${taste.n} of ${3} picks so far. After three, it leans its trips toward what you like.`
    : learned ? `${name} has learned you like ${learned}. It goes there first, and still tries something new now and then.`
    : `${name} is learning your taste. Your picks are a real mix so far, so it keeps exploring a bit of everything.`
  const back = mine.filter((s) => !s.go)
  const firsts = trips.filter((t) => t.visitor === 1).length
  const tab = (id, label, on) => `<button role="tab" aria-selected="${on}" data-v="${id}">${ICON[id]}<span>${label}</span></button>`
  const st = { launches: 0, checked: 0, passed: 0, back: 0, reason: null, ...stats }
  const lastTrip = trips.find((t) => t.s)
  const feat = lastTrip?.s || latest.find((s) => s.go && s.painted) || latest.find((s) => s.painted) || latest.find((s) => s.go) || latest[0]
  const ft = lastTrip && feat && lastTrip.s.id === feat.id ? lastTrip : null
  return `${head(`${name} · Qalibre`, 'Your Qali on Robinhood Chain.', START_CSS + MY_CSS + DASH_CSS).replace('initial-scale=1"', 'initial-scale=1,viewport-fit=cover"')}<body class="me-app">${nav('/qali')}
<main class="dash">
<div class="tabbar" role="tablist" aria-label="${name}">${tab('today', 'Home', true)}${tab('launches', 'Launches', false)}${tab('pass', 'Passport', false)}${tab('qali', name, false)}</div>
<section class="v2 on" id="v-today">
 <div class="top"><div class="lead">
 <div class="hi"><img src="${wear(scarf)}" alt="" width="562" height="627"><div><h1>Hi, ${name}.</h1><p>${exploring ? `${name} is exploring. ${today ? `${today} new place${today === 1 ? '' : 's'} stamped today.` : 'The next place that passes every check is next.'}${streak > 1 ? ` Day ${streak} in a row.` : ''}` : st.checked ? `${name} checked ${st.checked} new launch${st.checked === 1 ? '' : 'es'} today.` : `${name} is out checking today's launches.`}</p></div></div>
 <form class="bar" id="sf"><input id="addr" placeholder="Paste a token address, 0x…" autocomplete="off" spellcheck="false" aria-label="Token address" required pattern="0x[0-9a-fA-F]{40}"><button id="sb">Send ${name}</button></form>
 <div class="going2" id="going"><img src="${wear(scarf)}" alt=""><span>${name} is on the way, reading the chain…</span></div><div class="err" id="serr" role="status"></div>${lastTrip ? `<button class="qback" id="qback" data-go-tab="qali" hidden>${name} is back from ${esc(placeName(lastTrip.s))} with a <i>postcard<span aria-hidden="true">→</span></i></button>` : ""}<p class="hint">Any token on Robinhood Chain. ${name} reads the chain, comes back in seconds and keeps an eye on it for you.</p><div id="res"></div>
 </div>${feat ? `<a class="feat${feat.go ? '' : ' back'}" href="/place/${feat.token}"><div class="fi" style="background-image:url(${feat.painted ? `/art/${feat.id}.jpg), url(/wander/${feat.scene}.webp` : `/wander/${feat.scene}.webp`})"><img class="me" src="${wear(scarf)}" alt=""><div class="stamp ${ft ? (ft.visitor === 1 ? 'in first' : 'in') : feat.go ? 'ok' : 'no'}"><span>${ft ? (ft.visitor === 1 ? 'FIRST' : 'VISITOR') : feat.go ? 'CHECKS' : 'QALI'}<b>${ft ? '#' + ft.visitor : feat.go ? 'Passed' : 'Turned back'}</b>ON CHAIN</span></div></div><div class="ft"><small>${ft ? `${name.toUpperCase()} WENT IN · ${ago(ft.at).toUpperCase()}` : `LATEST POSTCARD · ${ago(feat.at).toUpperCase()}`}</small><b>${esc(placeName(feat))}${feat.symbol ? `<span>$${esc(feat.symbol)}</span>` : ''}</b><em>${ft ? (ft.visitor === 1 ? `Every check passed. ${name} got there first` : `Every check passed. Stamped as visitor #${ft.visitor}`) : feat.go ? 'Every check passed' : esc(brief(feat.reasons[0]))}</em></div></a>` : ''}</div>
 ${map.length ? `<div class="mapw"><div class="hd"><h2>Where should ${name} go next?</h2></div><p class="hint" style="margin-top:4px">${learned ? `${name} has learned you like ${learned}, so those come first.` : `New places that passed every check. Each one you pick teaches ${name} what you like.`} Pick one and ${name} goes there ${exploring ? 'now, if it has a trip left today' : 'first once it is exploring'}.</p><ul class="rows" id="mp">${map.slice(0, 5).map((s) => mapRow(s, picked)).join('')}</ul><div class="err" id="merr" role="status"></div></div>` : ''}
 <div class="nums"><div><b>${st.launches}</b><span>LAUNCHES TODAY</span></div><div><b>${st.checked}</b><span>CHECKED</span></div><div class="g"><b>${st.passed}</b><span>PASSED</span></div><div class="r"><b>${st.back}</b><span>TURNED BACK</span></div></div>
 ${st.reason ? `<p class="why">Turned back most for: <b>${esc(st.reason.replace(/\.$/, '').toLowerCase())}</b>.</p>` : ''}
 <div class="cols">
  <div><div class="hd"><h2>Newest launches</h2><button data-go-tab="launches">See all</button></div>
   ${latest.length ? `<ul class="rows">${latest.slice(0, 6).map(row).join('')}</ul>` : `<p class="empty">The first reports arrive in a few minutes.</p>`}</div>
  <div><div class="hd"><h2>Your watchlist</h2></div>
   ${watch.length ? `<ul class="rows" id="wl">${watch.slice(0, 6).map(row).join('')}</ul>` : `<ul class="rows" id="wl"></ul><p class="empty" id="wl0">Send ${name} to a token and it lands here. ${name} goes back when something big happens there and tells you.</p>`}
   <div class="hd" style="margin-top:36px"><h2>Passport</h2><button data-go-tab="pass">Open</button></div>
   ${trips.length ? `<div class="strip" id="ps">${tripStamps(trips.slice(0, 8))}</div>` : `<div class="strip" id="ps"></div><p class="empty" id="ps0">No stamps yet. When ${name} goes into a new place that passed every check, it stamps it here, on the chain.</p>`}</div>
 </div>
</section>
<section class="v2" id="v-launches"><div class="k">Robinhood Chain</div><h2 style="font-weight:800;font-size:clamp(30px,4vw,48px);letter-spacing:-.045em">Every launch, <em style="font-style:normal;color:var(--blue)">checked.</em></h2>
 <div class="chips" role="group" aria-label="Show"><button aria-pressed="true" data-f="all">All</button><button aria-pressed="false" data-f="1">Passed</button><button aria-pressed="false" data-f="0">Turned back</button></div>
 ${latest.length ? `<ul class="rows" id="all">${latest.map(row).join('')}</ul>` : `<p class="empty">The first reports arrive in a few minutes.</p>`}</section>
<section class="v2" id="v-pass"><div class="k">Passport</div><h2 style="font-weight:800;font-size:clamp(30px,4vw,48px);letter-spacing:-.045em">Everywhere ${name} <em style="font-style:normal;color:var(--blue)">has been.</em></h2>
 ${practice}
 ${founding}
 <div class="tally"><div><b>${trips.length}</b><span>PLACES</span></div><div><b>${firsts}</b><span>FIRST VISITOR</span></div><div><b>${rank ? rank.early : 0}</b><span>EARLY FINDS</span></div><div><b>${streak}</b><span>DAYS IN A ROW</span></div>${catches ? `<div><b>${catches}</b><span>CAUGHT</span></div>` : ''}</div>
 <p class="tn">${rank ? `${name} is number ${rank.rank} among explorers. ` : ''}An early find is a place where ${name} was one of the first 10 visitors and that now has 100 wallets or more. ${streak >= 7 ? `Seven days in a row: ${name} gets a fourth trip each day.` : `Seven days in a row earns ${name} a fourth trip each day.`} ${name}'s name shows on the early finders list, never your address. ${catches ? `${name} caught ${catches === 1 ? 'one thing' : catches + ' things'} Qali missed, proven on the chain. ` : ''}<a href="/explorers">See the best early finders</a></p>
 ${trips.length ? `<div class="stamps">${tripStamps(trips)}</div>` : `<p class="empty" style="margin-top:24px">No stamps yet. Every place ${name} goes into is stamped here with its visitor number, from ${name}'s own account on the chain, so an early find can be proven later.</p>`}
 ${back.length ? `<h3 class="sub">Turned back from</h3><div class="stamps small">${stampsOf(back)}</div>` : ''}
 ${chain?.explorer ? `<p class="onchain"><a href="${chain.explorer}/address/${w.address}" target="_blank" rel="noopener">See ${name}'s Passport on the chain</a></p>` : ''}</section>
<section class="v2" id="v-qali"><div class="qx"><div class="qs">
 <div class="k">${name}</div><h2 style="font-weight:800;font-size:clamp(30px,4vw,48px);letter-spacing:-.045em">${exploring ? `Out <em style="font-style:normal;color:var(--blue)">exploring.</em>` : `Ready <em style="font-style:normal;color:var(--blue)">to go.</em>`}</h2>
 ${exploring ? `<p class="ql">${name} is exploring until ${until}. It goes into up to ${streak >= 7 ? 'four' : 'three'} new places a day, only ones that pass every check, and stamps each one in its Passport.</p><div class="qb"><button class="ghost" id="rb">Bring ${name} home</button></div>${founder?.practice && !founder.n && founder.left && fw && Date.now() / 1000 < fw.day3 ? `<p class="qf">Keep ${name} out until ${day(fw.day3)} to become a Founding Explorer.</p>` : ''}`
   : `<p class="ql">${name} finds what is new on Robinhood Chain, checks it, and goes into the places that pass. Each one is stamped in its Passport, from its own account, with the visitor number it got.</p><div class="qb"><button class="go" id="xb"${exploreOn ? '' : ' disabled'}>${exploreOn ? `Let ${name} explore this week` : 'Exploring opens soon'}</button></div><p class="qf" id="xm">One fingerprint. ${name} can only stamp its Passport and bring home souvenirs, nothing else, and it stops by itself after seven days.</p>`}
 <div class="hd" style="margin-top:40px"><h2>What ${name} has learned</h2>${taste.n ? '<button id="tf">Start fresh</button>' : ''}</div><p class="ql" id="tl" style="margin-top:6px">${tasteLine}</p>
 ${practice}
 <div class="hd" style="margin-top:40px"><h2>Where ${name} went</h2></div>
 ${trips.length ? `<ul class="rows">${trips.slice(0, 8).map((t) => tripRow(t, size)).join('')}</ul>` : `<p class="empty">${exploring ? 'Nowhere yet. The next place that passes every check is first.' : 'Nowhere yet.'}</p>`}
 </div><div class="st" id="stg"><img id="av" src="${wear(scarf)}" width="562" height="627" alt="${name}"><canvas id="qc" width="480" height="480" aria-hidden="true"></canvas><p class="away" id="away"><b>${name} is out exploring.</b>${lastTrip ? `<span>Last stamp: ${esc(placeName(lastTrip.s))}, ${ago(lastTrip.at)}.</span>` : "<span>The first place that passes every check is next.</span>"}</p><p class="cap" id="qcap" aria-live="polite"></p><div class="wd"><fieldset class="sw"><legend style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Scarf</legend>${swatches}</fieldset><p><span id="scn">${sc[2]} scarf</span>. It wears it on every postcard.</p></div></div></div></section>
</main>
<script>
(()=>{const bs=[...document.querySelectorAll('.tabbar button')]
const pick=(v)=>{bs.forEach((b)=>b.setAttribute('aria-selected',b.dataset.v===v));document.querySelectorAll('.v2').forEach((s)=>s.classList.toggle('on',s.id==='v-'+v));scrollTo(0,0);history.replaceState(null,'',v==='today'?location.pathname:'#'+v)}
bs.forEach((b)=>b.addEventListener('click',()=>pick(b.dataset.v)));document.querySelectorAll('[data-go-tab]').forEach((b)=>b.addEventListener('click',()=>pick(b.dataset.goTab)))
const h=location.hash.slice(1);if(['launches','pass','qali'].includes(h))pick(h)
document.querySelectorAll('.chips button').forEach((c)=>c.addEventListener('click',()=>{document.querySelectorAll('.chips button').forEach((x)=>x.setAttribute('aria-pressed',x===c));document.querySelectorAll('#all .row').forEach((r)=>r.hidden=c.dataset.f!=='all'&&r.dataset.go!==c.dataset.f)}))
const SC=${JSON.stringify(Object.fromEntries(SCARVES.map(([k, , n]) => [k, n])))},img=(k)=>'/wander/film/wave'+(k==='sunset'?'':'_'+k)+'.webp'
let t=0;document.querySelectorAll('.sw input').forEach((r)=>r.addEventListener('change',async()=>{const k=r.value,n=document.getElementById('scn');document.querySelectorAll('#av,.hi img,.pc-art .me,.going2 img').forEach((i)=>i.src=img(k));n.textContent=SC[k]+' scarf';n.classList.remove('ok');if(clips)load(k)
const ok=await fetch('/api/wanderer/scarf',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({scarf:k})}).then((x)=>x.ok,()=>false)
clearTimeout(t);n.textContent=ok?SC[k]+' scarf saved':'Not saved, try again';n.classList.toggle('ok',ok);t=setTimeout(()=>{n.textContent=SC[k]+' scarf';n.classList.remove('ok')},1600)}))
const f=document.getElementById('sf'),g=document.getElementById('going'),e=document.getElementById('serr'),out=document.getElementById('res'),b=document.getElementById('sb')
f.addEventListener('submit',async(ev)=>{ev.preventDefault();e.textContent='';out.innerHTML='';g.classList.add('on');b.disabled=true
try{const r=await fetch('/api/qali/send',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({address:document.getElementById('addr').value.trim()})});const j=await r.json();if(!r.ok)throw new Error(j.error||'Qali could not get there.');out.innerHTML=j.html;const wl=document.getElementById('wl');if(wl&&j.row){[...wl.children].forEach((li)=>{if(li.querySelector('a').getAttribute('href')==='/place/'+j.token)li.remove()});wl.insertAdjacentHTML('afterbegin',j.row);document.getElementById('wl0')?.remove()};const ps=document.getElementById('ps');if(ps&&j.visited&&j.stamp&&!ps.querySelector('[href="/place/'+j.token+'"]')){ps.insertAdjacentHTML('afterbegin',j.stamp);document.getElementById('ps0')?.remove()}}catch(x){e.textContent=x.message}finally{g.classList.remove('on');b.disabled=false}})
const xb=document.getElementById('xb'),xm=document.getElementById('xm');if(xb)xb.addEventListener('click',async()=>{xb.disabled=true;const was=xm.textContent;xm.textContent='Approve with your fingerprint or face…';try{const Q=window.Qali||await new Promise((r)=>addEventListener('qali-ready',()=>r(window.Qali),{once:true}));await Q.explore();sessionStorage.setItem('qleave','1');location.hash='qali';location.reload()}catch(x){xm.textContent=x&&x.name==='NotAllowedError'?'Not approved. Nothing changed.':(x&&x.message||'Something went wrong.').split(String.fromCharCode(10))[0].slice(0,160);xb.disabled=false;setTimeout(()=>{xm.textContent=was},5000)}})
document.querySelectorAll('[data-pick]').forEach((pb)=>pb.addEventListener('click',async()=>{const me=document.getElementById('merr');me.textContent='';pb.disabled=true;const was=pb.textContent;pb.textContent='On the way…'
try{const r=await fetch('/api/qali/pick',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:pb.dataset.pick})});const j=await r.json();if(!r.ok)throw new Error(j.error||'Qali could not go there.')
if(j.visited){out.innerHTML=j.html;pb.closest('li').remove();const ps=document.getElementById('ps');if(ps&&j.stamp){ps.insertAdjacentHTML('afterbegin',j.stamp);document.getElementById('ps0')?.remove()};out.scrollIntoView({behavior:'smooth',block:'center'})}
else{document.querySelectorAll('[data-pick]').forEach((x)=>{x.setAttribute('aria-pressed','false');x.textContent='Go next'});pb.setAttribute('aria-pressed','true');pb.textContent='Going first'}}catch(x){me.textContent=x.message;pb.textContent=was}finally{pb.disabled=false}}))
const tf=document.getElementById('tf');if(tf)tf.addEventListener('click',async()=>{tf.disabled=true;const ok=await fetch('/api/qali/taste/forget',{method:'POST'}).then((x)=>x.ok,()=>false);if(ok){document.getElementById('tl').textContent=QD.name+' has forgotten your taste and starts fresh. Every place you pick teaches it again.';tf.remove()}else tf.disabled=false})
const rb=document.getElementById('rb');if(rb)rb.addEventListener('click',async()=>{rb.disabled=true;await fetch('/api/qali/rest',{method:'POST'});sessionStorage.setItem('qhome','1');location.hash='qali';location.reload()})
const stg=document.getElementById('stg'),cv=document.getElementById('qc'),cap=document.getElementById('qcap'),QD=${JSON.stringify({ exploring: !!exploring, scarf, name: w.name, trip: lastTrip ? { id: lastTrip.id, visitor: lastTrip.visitor, place: placeName(lastTrip.s) } : null }).replace(/</g, '\\u003c')}
const N={idle:24,turn:8,walk:12,show:14};let clips=null,job=0,started=false
const ctx=cv.getContext('2d'),wait=(ms)=>new Promise((r)=>setTimeout(r,ms))
const load=(k)=>Promise.all(Object.keys(N).map((c)=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok([c,i]);i.onerror=no;i.src='/wander/live/'+k+'/'+c+'.webp'}))).then((a)=>{clips=Object.fromEntries(a)})
const draw=(c,f)=>{ctx.clearRect(0,0,480,480);ctx.drawImage(clips[c],f*480,0,480,480,0,0,480,480)}
const at=(x)=>{cv.style.transform='translateX(calc(-50% + '+x+'px))'}
async function play(id,c,from,to,fps){const s=from<=to?1:-1;for(let f=from;;f+=s){if(id!==job)throw 0;draw(c,f);await wait(1000/(fps||24));if(f===to)break}}
async function walk(id,x0,x1,ms){const t0=performance.now();for(let f=0;;f++){if(id!==job)throw 0;const t=Math.min(1,(performance.now()-t0)/ms);at(x0+(x1-x0)*t);draw('walk',f%12);if(t>=1)break;await wait(1000/24)}}
async function idle(id,ms){at(0);const t0=performance.now();for(let f=0;;f=(f+1)%24){if(id!==job)throw 0;draw('idle',f);await wait(1000/12);if(ms&&performance.now()-t0>ms)break}}
const say=(t,ms)=>{cap.textContent=t;cap.classList.add('on');clearTimeout(say.t);say.t=setTimeout(()=>cap.classList.remove('on'),ms||3400)}
const far=()=>stg.clientWidth/2+240
async function leave(id){await play(id,'turn',0,7);await walk(id,0,far(),2300);stg.classList.add('out')}
async function back(id,card){stg.classList.remove('out');await walk(id,-far(),0,2300);await play(id,'turn',7,0);if(card){await play(id,'show',0,13,20);say(QD.name+' is back from '+QD.trip.place+(QD.trip.visitor===1?'. Nobody had been there before it.':'. Stamped as visitor #'+QD.trip.visitor+'.'),4200);await wait(4200)}}
async function run(){const id=++job;try{
 if(QD.exploring){const fresh=QD.trip&&localStorage.getItem('qseen')!==String(QD.trip.id)
  if(fresh){localStorage.setItem('qseen',QD.trip.id);document.getElementById('qback')?.remove();await back(id,true);await idle(id,1400);say('Off again.',2000);await leave(id)}
  else if(sessionStorage.getItem('qleave')){sessionStorage.removeItem('qleave');await idle(id,1500);say('Back soon, with a postcard.',2400);await leave(id)}
  else stg.classList.add('out')}
 else{if(sessionStorage.getItem('qhome')){sessionStorage.removeItem('qhome');await back(id,false);say('Home again.',2400)}await idle(id)}}catch(e){}}
const start=()=>{if(started)return;if(matchMedia('(prefers-reduced-motion: reduce)').matches){if(QD.exploring)stg.classList.add('out');return};started=true;load(QD.scarf).then(()=>{stg.classList.add('live');run()},()=>{})}
bs.forEach((b)=>b.addEventListener('click',()=>{if(b.dataset.v==='qali')start()}));document.querySelectorAll('[data-go-tab=qali]').forEach((b)=>b.addEventListener('click',start))
if(location.hash==='#qali')start()
if(QD.exploring&&QD.trip&&localStorage.getItem('qseen')!==String(QD.trip.id)){const q=document.getElementById('qback');if(q)q.hidden=false}})()
</script>${exploreOn && !exploring && chain ? `<script>window.QALI_CHAIN=${JSON.stringify({ id: chain.id, rpc: chain.rpc })}</script><script src="/wanderer.js?v=${WANDER_V}" defer></script>` : ''}</body></html>`
}

const PLACE_CSS = `
.plw{max-width:1120px;margin:0 auto;padding:110px clamp(16px,4vw,48px) 90px;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:clamp(30px,5vw,70px);align-items:start}
.plw h1{font-weight:800;font-size:clamp(34px,4.4vw,60px);letter-spacing:-.05em;line-height:1;overflow-wrap:anywhere}
.plw h1 span{color:rgba(11,27,63,.45);font-weight:500;font-size:.5em;letter-spacing:-.02em;margin-left:10px}
.plw .ad{font-family:M;font-size:12.5px;color:rgba(11,27,63,.5);margin-top:12px;overflow-wrap:anywhere}
.side h2{font-weight:800;font-size:20px;letter-spacing:-.03em;margin-top:40px}
.side h2:first-child{margin-top:0}
.side p{font-weight:500;font-size:15px;line-height:1.6;color:rgba(11,27,63,.65);margin-top:8px}
.tl{list-style:none;margin:12px 0 0;padding:0}
.tl li{display:flex;justify-content:space-between;gap:12px;padding:12px 0;box-shadow:0 1px 0 rgba(11,27,63,.056);font-weight:500;font-size:14.5px}
.tl li b.g{color:var(--green)}.tl li b.r{color:var(--red)}
.code{position:relative;margin-top:12px}
.code pre{margin:0;font:500 12.5px/1.6 M,monospace;color:var(--blue);background:rgba(11,27,63,.05);border-radius:14px;padding:16px 86px 16px 18px;white-space:pre-wrap;word-break:break-all}
.code button{position:absolute;right:8px;top:8px;font:800 12.5px B,system-ui;padding:7px 12px;border-radius:999px;border:0;background:var(--blue);color:#fff;cursor:pointer}
.badgeprev{margin-top:14px;display:block}
.fix{list-style:none;margin:12px 0 0;padding:0}.fix li{font-weight:500;font-size:14.5px;line-height:1.55;color:rgba(11,27,63,.75);padding:8px 0 8px 18px;position:relative}.fix li:before{content:"";position:absolute;left:0;top:16px;width:7px;height:7px;border-radius:50%;background:var(--blue)}
.again{margin-top:18px}
.cl{margin-top:14px;display:grid;gap:10px}.cl[hidden]{display:none}
.cl label{display:grid;gap:6px;font:600 11px M,monospace;letter-spacing:.12em;text-transform:uppercase;color:rgba(11,27,63,.5)}
.cl input{font:500 15px M,monospace;padding:14px 16px;border-radius:14px;border:0;background:rgba(11,27,63,.056);color:var(--ink);outline:none;box-shadow:inset 0 0 0 1px rgba(11,27,63,.08);width:100%;min-width:0;letter-spacing:0;text-transform:none}
.cl input:focus{box-shadow:inset 0 0 0 2px var(--blue)}.cl input::placeholder{color:rgba(11,27,63,.32)}
.cl details summary{cursor:pointer;font:800 14.5px B,system-ui;color:var(--blue);list-style:none;padding:4px 0}.cl details summary::-webkit-details-marker{display:none}
.cl details[open] summary{margin-bottom:10px}.cl details>div{display:grid;gap:10px}
.cl small{font-weight:500;font-size:13px;line-height:1.5;color:rgba(11,27,63,.55)}
.cl button{font:800 15px B,system-ui;padding:15px 20px;border-radius:999px;border:0;background:var(--blue);color:#fff;cursor:pointer;margin-top:4px}
.cl button:disabled{opacity:.6;cursor:default}
.by{font:500 12.5px M,monospace;color:rgba(11,27,63,.5);margin-top:6px;overflow-wrap:anywhere}
.side .got{font-weight:700;color:var(--ink)}
.side a.tx,.side .chg{font:800 14px B,system-ui;color:var(--blue);display:inline-block;margin-top:10px;margin-right:18px;text-decoration:none;background:none;border:0;padding:0;cursor:pointer}
@media (max-width:860px){.plw{grid-template-columns:1fr;padding:90px 16px 70px}}`

const FIXES = {
  crowd: 'Spread the supply: when the top 10 wallets hold under 60%, this check passes.',
  vault: 'Keep under half of the supply in any one contract made for the token, like staking.',
  sold: 'This one stays on the record. Qali counts it on every launch from the same wallet.',
  hidden: 'Hold less, or move tokens to a burn or a lock: the builder and the wallets it funded need to hold under 15% together.',
  record: 'Launch from a wallet with a clean record. Qali reads every token the same wallet made before.',
  powers: 'Give up ownership, or remove the functions that print, freeze or swap the code.',
  funded: 'This stays on the record: it is about the wallet that first paid for yours. Launch from a wallet funded from a clean source.',
  pull: 'Lock or burn the liquidity position, or add it through a launchpad that holds it, so no wallet can pull it.',
  sells: 'Let every holder sell, and keep any tax under 10%. Qali tries a real sale on every visit.',
  empty: 'No one holds it yet. Qali will look again once people do.',
  used: 'Get people using it. Qali goes in once it has ten transactions.',
  lookalike: 'Use a name in plain letters. Names that imitate known ones with lookalike letters are always turned back.',
  swap: 'Put the upgrade rights behind a group wallet or a timelock, or give them up, so one wallet cannot swap the code.',
  upgrade: 'Put the upgrade key behind a multisig that needs two or more signers, or a timelock of at least a day, or give it up.',
  caught: 'This stays on the record. An explorer proved it on the chain, and every place from the same wallet is turned back after it.',
  spree: 'Ship the real contract rather than many small throwaway ones. Ten or more small contracts from one wallet in a week turns it back; full contracts, however many, never do.',
}

/** A place: the newest postcard, every visit, and what the builder can do with it. */
export function placePage(token, s, visits, { base = 'https://qalibre.app', claim = null, creator = null, chain = null, me = null, catches = [] } = {}) {
  const nm = s ? esc(placeName(s)) : 'A place Qali has not visited'
  const badge = `${base}/badge/${token}.svg`, page = `${base}/place/${token}`
  const html = `<a href="${page}"><img src="${badge}" alt="Checked by Qali" height="40"></a>`
  const md = `[![Checked by Qali](${badge})](${page})`
  const og = s ? `<meta property="og:title" content="${esc(`${s.symbol ? '$' + s.symbol : nm}: ${s.go ? 'every check passed' : 'Qali turned back'}`)}"><meta property="og:description" content="${esc(factLines(s).slice(0, 3).map(([x]) => x).join(' · '))}"><meta property="og:image" content="${base}/card/p/${s.id}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:site" content="@qalibrehq"><meta name="twitter:card" content="summary_large_image">` : ''
  // Advice only for what the chain actually showed. A part Qali could not read gets no fix, just a fresh look later.
  const ck = s && !s.go ? (s.facts?.type ? checkPlace : check)(s.facts) : { failed: [], reasons: [] }
  const failed = ck.failed.filter((k, i) => !/^Qali could not/.test(ck.reasons[i] || ''))
  const unread = ck.reasons.some((r) => /^Qali could not/.test(r))
  return `${head(`${s?.symbol ? '$' + esc(s.symbol) : nm} · Checked by Qali`, 'What Qali found on Robinhood Chain.', START_CSS + MY_CSS + DASH_CSS + PLACE_CSS + BACK_CSS).replace(/<!--og-->[\s\S]*?<!--\/og-->/, og)}<body class="me-app">${nav('/place')}
<main class="plw"><div>${back(me)}<div class="k">Checked by Qali</div><h1>${nm}${s?.symbol ? `<span>$${esc(s.symbol)}</span>` : ''}</h1><div class="ad">${token}</div>
<div style="margin-top:30px">${s ? postcard(s, 'sunset', { share: true }) : `<p class="empty">Qali has not been here yet. Send it now, it takes a few seconds.</p>`}</div>
<form class="bar again" id="vf"><button id="vb" style="flex:1">${s ? 'Ask Qali to look again' : 'Send Qali here'}</button></form><div class="err" id="verr" role="status"></div></div>
<aside class="side">
 <h2>Every visit</h2>${visits.length ? `<ul class="tl">${visits.slice().reverse().map((v) => `<li><span>${v.kind === 'return' ? 'Went back' : 'First visit'} · ${new Date(v.at * 1000).toUTCString().slice(5, 16)}</span><b class="${v.go ? 'g' : 'r'}">${v.go ? 'Passed' : 'Turned back'}</b></li>`).join('')}</ul>` : '<p>None yet.</p>'}
 <p>Qali goes back when the place passes 100 or 1,000 wallets or transactions, a month on, or if a check it passed now fails.</p>
 ${missedPart(token, s, me, catches)}
 ${claimPart(token, s, claim, creator, chain)}
 ${failed.length || unread ? `<h2>What it takes to pass</h2><p>For the next visit:</p><ul class="fix">${failed.map((k) => `<li>${FIXES[k]}</li>`).join('')}${unread ? '<li>Some of the chain could not be read on this visit, and Qali never goes in on a guess. Ask Qali to look again and it reads everything fresh.</li>' : ''}</ul>` : ''}
 <h2>Put the badge on your site</h2><p>It updates itself after every visit, so it always shows what Qali found last.</p>
 <img class="badgeprev" src="/badge/${token}.svg" alt="Checked by Qali badge" height="40">
 <div class="code"><pre id="c1">${esc(html)}</pre><button data-c="c1">Copy</button></div>
 <div class="code"><pre id="c2">${esc(md)}</pre><button data-c="c2">Copy</button></div>
 <h2>Use it in your app</h2><p>Wallets, bots and sites can read the same report as JSON, free.</p>
 <div class="code"><pre id="c3">GET ${base}/api/place/${token}</pre><button data-c="c3">Copy</button></div>
</aside></main>${footer('/place')}
<script>(()=>{document.querySelectorAll('[data-c]').forEach((b)=>b.addEventListener('click',()=>{navigator.clipboard.writeText(document.getElementById(b.dataset.c).textContent).then(()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy',1400)})}))
const cf=document.getElementById('cf'),chg=document.getElementById('chg')
if(chg)chg.addEventListener('click',()=>{cf.hidden=false;chg.hidden=true;cf.elements.souvenir.focus()})
if(cf){const cb=document.getElementById('cb'),ce=document.getElementById('cerr'),post=async(u,o)=>{const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)});const j=await r.json();if(!r.ok)throw new Error(j.error);return j}
cf.addEventListener('submit',async(ev)=>{ev.preventDefault();ce.textContent='';cb.disabled=true;cb.textContent='Check your wallet…'
try{if(!window.ethereum)throw new Error('Open this page in the browser of the wallet that launched the token.')
const accts=await window.ethereum.request({method:'eth_requestAccounts'}),acct=accts[0],v=(n)=>cf.elements[n].value
const m=await post('/api/place/claim-message',{token:'${token}',souvenir:v('souvenir'),target:v('target'),fn:v('fn')})
if(acct.toLowerCase()!==m.creator.toLowerCase())throw new Error('Switch to the wallet that launched it, '+m.creator.slice(0,6)+'…'+m.creator.slice(-4)+'.')
const hex='0x'+Array.from(new TextEncoder().encode(m.message)).map((x)=>x.toString(16).padStart(2,'0')).join('')
const sig=await window.ethereum.request({method:'personal_sign',params:[hex,acct]})
cb.textContent='Saving on the chain…';await post('/api/place/claim',{message:m.message,signature:sig});location.reload()}
catch(x){ce.textContent=x.code===4001?'Not signed. Nothing changed.':(x.message||'That did not work.');cb.disabled=false;cb.textContent='Claim with the builder wallet'}})}
const mf=document.getElementById('mf');if(mf){const mb=document.getElementById('mb'),me=document.getElementById('merr')
mf.addEventListener('submit',async(ev)=>{ev.preventDefault();me.textContent='';mb.disabled=true;mb.textContent='Qali is reading it…'
try{const r=await fetch('/api/place/missed',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:'${token}',tx:mf.elements.tx.value.trim()})});const j=await r.json();if(!r.ok)throw new Error(j.error);location.replace('/p/'+j.id)}catch(x){me.textContent=x.message||'Qali could not read it.';mb.disabled=false;mb.textContent='Show Qali'}})}
const f=document.getElementById('vf'),b=document.getElementById('vb'),e=document.getElementById('verr')
f.addEventListener('submit',async(ev)=>{ev.preventDefault();b.disabled=true;b.textContent='Qali is on the way…';e.textContent=''
try{const r=await fetch('/api/place/visit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({address:'${token}'})});const j=await r.json();if(!r.ok)throw new Error(j.error);location.reload()}catch(x){e.textContent=x.message||'Qali could not get there.';b.disabled=false;b.textContent='Try again'}})})()</script></body></html>`
}

const BACK_CSS = `a.back{display:inline-flex;align-items:center;gap:8px;margin:0 0 22px;font:800 14.5px B,system-ui;color:var(--ink);text-decoration:none;padding:9px 16px 9px 12px;border-radius:999px;background:rgba(11,27,63,.056);transition:background .2s}a.back:hover{background:rgba(11,27,63,.09)}a.back svg{transition:transform .2s}a.back:hover svg{transform:translateX(-3px)}.back[hidden]{display:none}`
const BACK_ARROW = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
/** A back link. Signed in: back to your Qali (to the tab you left, when you came from it). Otherwise: back to the Qalibre page you came from, if any. */
function back(me) {
  const PAGES = { '/today': 'Today', '/builders': 'Builders', '/faq': 'FAQ', '/': 'Qalibre' }
  return `<a class="back" id="back" href="${me ? '/qali' : '/today'}"${me ? '' : ' hidden'}>${BACK_ARROW}<span>${me ? `Back to ${esc(me.name)}` : 'Back'}</span></a>
<script>(()=>{const b=document.getElementById('back');let r;try{r=new URL(document.referrer)}catch{return}if(r.origin!==location.origin)return
const P=${JSON.stringify(PAGES)};if(r.pathname==='/qali'){b.href='/qali'+r.hash}else if(!${me ? 'true' : 'false'}&&P[r.pathname]){b.href=r.pathname;b.lastElementChild.textContent='Back to '+P[r.pathname];b.hidden=false}else return
b.addEventListener('click',(e)=>{if(history.length>1){e.preventDefault();history.back()}})})()</script>`
}

/** Catch what Qali missed: on a place Qali passed, anyone with a Qali can show it a transaction that proves otherwise. */
function missedPart(token, s, me, list) {
  const done = list.length ? `<ul class="tl">${list.map((c) => `<li><span>${esc(c.name || 'An explorer')} · ${new Date(c.at * 1000).toUTCString().slice(5, 16)}</span><b class="r">${esc(CAUGHT_SAID[c.kind] || 'Caught')}</b></li>`).join('')}</ul>` : ''
  if (!s?.go) return list.length ? `<h2>Caught by explorers</h2><p>What explorers proved on the chain after Qali passed it.</p>${done}` : ''
  return `<h2>Did Qali miss something?</h2><p>If the builder sold, the code was swapped or new tokens were printed after Qali passed it, paste the transaction. Qali reads it on the chain itself. If it is true, Qali goes back and says so, and the catch goes in your Passport.</p>${done}
 ${me ? `<form class="cl" id="mf"><label>Transaction<input name="tx" placeholder="0x…" spellcheck="false" autocomplete="off" required pattern="0x[0-9a-fA-F]{64}"></label><button id="mb">Show Qali</button><div class="err" id="merr" role="status"></div></form>` : `<a class="tx" href="/wanderer">Get your own Qali to report it →</a>`}`
}

/** The builder's part of a place page: what a claimed place gives, or how to claim it. */
function claimPart(token, s, c, creator, chain) {
  const short = (a) => a.slice(0, 6) + '…' + a.slice(-4)
  const nm = esc(s?.symbol ? '$' + s.symbol : s?.name || 'it')
  const form = (open) => creator ? `<form class="cl" id="cf"${open ? '' : ' hidden'}>
  <label>Souvenir<input name="souvenir" maxlength="32" placeholder="Harbour pass" value="${esc(c?.souvenir || '')}" required></label>
  <details${c?.target ? ' open' : ''}><summary>Add one thing Qali does here</summary><div>
   <label>Your contract<input name="target" placeholder="0x…" spellcheck="false" autocomplete="off" value="${esc(c?.target || '')}"></label>
   <label>Function<input name="fn" placeholder="mint(address)" spellcheck="false" autocomplete="off" value="${esc(c?.fn || '')}"></label>
   <small>Qali calls it with its own address, like a free mint. The call comes from Qalibre's Trips contract, so your contract can never take anything from a Qali.</small>
  </div></details>
  <button id="cb">Claim with the builder wallet</button><div class="err" id="cerr" role="status"></div>
 </form>` : ''
  if (c) return `<h2>Claimed by its builder</h2><p>Every Qali that visits brings home <span class="got">${esc(c.souvenir)}</span>${c.target ? `, and <span class="got">${esc(c.fn.replace('(address)', ''))}</span> runs for it on ${short(c.target)}` : ''}.</p>
 ${c.live && c.tx && chain ? `<a class="tx" href="${chain.explorer}/tx/${c.tx}" target="_blank" rel="noopener">Set on the chain →</a>` : '<p>Going on the chain shortly.</p>'}${creator ? '<button class="chg" id="chg" type="button">Change it</button>' : ''}
 ${form(false)}`
  return `<h2>Is this your place?</h2><p>${creator ? `Claim it with the wallet that ${s?.facts?.type ? 'deployed' : 'launched'} ${nm}. Every Qali that visits brings home your souvenir, and you can add one thing it does here.` : 'Qali has not found who made this place yet. Claiming opens once it has.'}</p>
 ${creator ? `<div class="by">${s?.facts?.type ? 'Deployed' : 'Launched'} by ${short(creator)}</div>` : ''}${form(true)}`
}

/** The live badge: a small stamp that shows what Qali found on its last visit. */
export function badge(s) {
  const st = !s ? ['Not visited yet', '#9AA0B5'] : s.go ? [s.kind === 'return' ? 'Still fine' : 'Checks passed', '#2FBF7F'] : ['Turned back', '#E5533F']
  const w = 118 + st[0].length * 7.4
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="40" viewBox="0 0 ${w} 40" role="img" aria-label="Checked by Qali: ${st[0]}"><rect width="${w}" height="40" rx="20" fill="#14153A"/><circle cx="20" cy="20" r="11" fill="none" stroke="${st[1]}" stroke-width="2.4"/>${s ? (s.go ? `<path d="M15 20.5l3.4 3.4 6.6-7" fill="none" stroke="${st[1]}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="M16 16l8 8M24 16l-8 8" fill="none" stroke="${st[1]}" stroke-width="2.4" stroke-linecap="round"/>`) : `<circle cx="20" cy="20" r="2.4" fill="${st[1]}"/>`}<text x="40" y="17" font-family="ui-monospace,Menlo,monospace" font-size="8.5" letter-spacing="1.4" fill="#FBF8F1" fill-opacity=".55">CHECKED BY QALI</text><text x="40" y="31" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="13" font-weight="800" fill="${st[1]}">${st[0]}</text></svg>`
}

const PUB_CSS = `.cta.ghost2{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--line)}body.pub{background:var(--paper);color:var(--ink)}.pubw{max-width:760px;margin:0 auto;padding:110px clamp(16px,4vw,40px) 80px}.pubw .k{color:var(--blue)}.pubw .cta{margin-top:0}.pubw .end{margin-top:40px}.pubw .pnote{margin:22px 0 0;max-width:560px;font-size:14px;line-height:1.55;color:var(--mute)}.pubw .th{font-weight:800;font-size:clamp(34px,5vw,56px);letter-spacing:-.045em;line-height:1}.pubw .th em{font-style:normal;color:var(--blue)}.pubw .lead{font-weight:500;font-size:16.5px;line-height:1.55;color:rgba(11,27,63,.62);margin-top:14px;max-width:560px}.pubw .end{display:flex;gap:12px;flex-wrap:wrap}`

/** A postcard on its own page, to share. */
export function postcardPage(s, { me = null } = {}) {
  const t = `Qali visited ${s.symbol ? '$' + esc(s.symbol) : esc(s.name || 'a new place')}: ${s.go ? 'checks passed' : 'turned back'}`
  const og = `<meta property="og:title" content="${t}"><meta property="og:description" content="${esc(factLines(s).slice(0, 3).map(([x]) => x).join(' · '))}"><meta property="og:image" content="https://qalibre.app/card/p/${s.id}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:site" content="@qalibrehq"><meta name="twitter:card" content="summary_large_image">`
  return `${head(`${t} · Qalibre`, 'Qali visits every new token, app and collection on Robinhood Chain first.', START_CSS + MY_CSS + PUB_CSS + BACK_CSS).replace(/<!--og-->[\s\S]*?<!--\/og-->/, og)}<body class="me-app pub">${nav('/p')}
<main class="pubw">${back(me)}<div class="k">A postcard from Qali</div>${postcard(s, me?.scarf || 'sunset', { share: false })}
<p class="pnote">Qali reads what the chain shows. A builder can keep wallets nobody can link to them, so a passed check is never a reason to buy on its own.</p>
<div class="end"><a class="cta" href="/wanderer">Get your own Qali</a><a class="cta ghost2" href="/faq#safety">How Qali checks a place</a></div></main>${footer('/p')}</body></html>`
}

/** Today on Robinhood Chain, for everyone: the newest reports, no account needed. */
export function todayPage(list) {
  return `${head('Today on Robinhood Chain · Qalibre', 'Qali visits every new token, app and collection on Robinhood Chain first and writes home with what it found.', START_CSS + MY_CSS + DASH_CSS + PUB_CSS)}<body class="me-app pub">${nav('/today')}
<main class="pubw"><div class="k">Today on Robinhood Chain</div><h2 class="th">Qali went <em>first.</em></h2><p class="lead">Every new token, app and collection, Qali visits before you do. It reads who holds it, who made it and what their record is, what the code can do and whether anyone uses it. All from the chain.</p>
${list.some((s) => s.go) ? `<div class="feed">${list.filter((s) => s.go).map((s) => postcard(s)).join('')}</div>` : `<p class="none">${list.length ? 'Nothing new has passed every check yet today.' : 'Qali is out visiting the newest places. The first postcards arrive in a few minutes.'}</p>`}
${list.some((s) => !s.go) ? `<h3 class="tb">Turned back</h3><p class="tbl">Places Qali stopped at the gate, and why.</p><ul class="rows">${list.filter((s) => !s.go).map(row).join('')}</ul>` : ''}
<div class="end"><a class="cta" href="/wanderer">Get your own Qali</a><a class="cta ghost2" href="/faq">How it works</a></div></main>${footer('/today')}</body></html>`
}

/** The best early finders: explorers ranked by places they reached among the first visitors that later grew. */
export function explorersPage(list, { me = null } = {}) {
  const line = (r) => `<li class="row in lb"><div><span class="dot">${r.rank}</span><img src="${wear(SCARVES.some(([k]) => k === r.scarf) ? r.scarf : 'sunset')}" alt="" width="40" height="45"><span><b>${esc(r.name)}${me && me.name === r.name ? '<span>you</span>' : ''}</b><small>${r.early} early find${r.early === 1 ? '' : 's'} · ${r.stamps} stamp${r.stamps === 1 ? '' : 's'}${r.caught ? ` · ${r.caught} caught` : ''}</small></span></div></li>`
  return `${head('Best early finders · Qalibre', 'The explorers whose Qali got to new places on Robinhood Chain first, before they grew.', START_CSS + MY_CSS + DASH_CSS + PUB_CSS + '.lb>div{display:grid;grid-template-columns:40px 40px minmax(0,1fr);gap:14px;align-items:center;padding:14px 0}.lb img{width:40px;height:auto}.lb .dot{font:800 15px B,system-ui}')}<body class="me-app pub">${nav('/explorers')}
<main class="pubw"><div class="k">Explorers</div><h2 class="th">Who got there <em>first.</em></h2><p class="lead">An early find is a place where a Qali was one of the first 10 visitors, and that now has 100 or more wallets, or transactions for an app. Every visitor number is a stamp on the chain, so nobody can claim one they did not earn.</p>
${list.length ? `<ul class="rows" style="max-width:640px">${list.map(line).join('')}</ul>` : '<p class="none">No stamps yet. The first explorers show up here as soon as their Qali goes in somewhere.</p>'}
<div class="end"><a class="cta" href="/wanderer">Get your own Qali</a><a class="cta ghost2" href="/today">See today's places</a></div></main>${footer('/explorers')}</body></html>`
}

/** A postcard as plain parts, for places that are not web pages (Telegram). Same words as the card. */
export function postcardText(s) {
  return { title: placeName(s), symbol: s.symbol || null, note: said(s), facts: factLines(s).map(([t]) => t), go: s.go, token: s.token, id: s.id, image: s.painted ? `/art/${s.id}.jpg` : null }
}

/**
 * Send Qali anywhere, no account: qalibre.app/go/0x… Anyone can open it, and any app can link to it.
 * The page shows Qali on the way while it reads the chain, then opens the postcard.
 */
export function goPage(address = '', { telegram = null } = {}) {
  const a = /^0x[0-9a-fA-F]{40}$/.test(address) ? address : ''
  return `${headImg('/card/go.png', 'Send Qali · Qalibre', 'Send Qali to any token, app or collection on Robinhood Chain. It reads the chain and comes back with a postcard in seconds.', START_CSS + MY_CSS + DASH_CSS + PUB_CSS + `.gow{max-width:640px}.gow .bar{margin-top:28px}.gow .going2{margin-top:24px}.gow .going2 img{width:64px}.gow .going2 span{font-size:16.5px}.gow .note{margin-top:18px;font-weight:500;font-size:14px;line-height:1.55;color:rgba(11,27,63,.5)}`)}<body class="me-app pub">${nav('/go')}
<main class="pubw gow"><div class="k">Send Qali</div><h2 class="th">Before you touch it, <em>send Qali.</em></h2><p class="lead">Paste any token, app or collection on Robinhood Chain. Qali goes there first, reads who made it, who holds it and what the code can do, and comes back with a postcard in seconds. No account needed.</p>
<form class="bar" id="gf"><input id="ga" value="${a}" placeholder="0x…" autocomplete="off" spellcheck="false" aria-label="Address on Robinhood Chain" required pattern="0x[0-9a-fA-F]{40}"><button id="gb">Send Qali</button></form>
<div class="going2" id="gg"><img src="${wear('sunset')}" alt=""><span>Qali is on the way, reading the chain…</span></div><div class="err" id="ge" role="status"></div>
<p class="note">${telegram ? `On Telegram too: send any address to <a href="https://t.me/${esc(telegram)}" rel="noopener" style="color:var(--blue);font-weight:700;text-decoration:none">@${esc(telegram)}</a>, or add it to a group and write /qali. ` : ''}Builders and apps can link straight here: qalibre.app/go/ followed by the address.</p>
<div class="end"><a class="cta" href="/wanderer">Get your own Qali</a><a class="cta ghost2" href="/today">See today's places</a></div></main>${footer('/go')}
<script>(()=>{const f=document.getElementById('gf'),a=document.getElementById('ga'),b=document.getElementById('gb'),g=document.getElementById('gg'),e=document.getElementById('ge')
async function go(){const v=a.value.trim();if(!/^0x[0-9a-fA-F]{40}$/.test(v)){e.textContent='That is not an address. It starts with 0x and has 40 letters and numbers after it.';return}
e.textContent='';b.disabled=true;g.classList.add('on');history.replaceState(null,'','/go/'+v)
try{const r=await fetch('/api/look',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({address:v})});const j=await r.json();if(!r.ok)throw new Error(j.error||'Qali could not get there.');location.replace('/p/'+j.id)}catch(x){e.textContent=x.message;g.classList.remove('on');b.disabled=false}}
f.addEventListener('submit',(ev)=>{ev.preventDefault();go()});if(a.value)go()})()</script></body></html>`
}

// A page that does not exist: Qali went looking and found nothing there.
const LOST_CSS = `
.lost{min-height:100vh;min-height:100svh;display:flex;align-items:center;padding:110px 0 70px}
.lost .wrap{width:100%;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.8fr);gap:clamp(30px,5vw,80px);align-items:center}
.lost .k{font-family:M;font-size:13px;letter-spacing:.18em;color:var(--blue)}
.lost h1{font-weight:800;font-size:clamp(44px,5.6vw,84px);letter-spacing:-.055em;line-height:.94;margin-top:16px}
.lost h1 em{font-style:normal;color:var(--blue)}
.lost p{font-weight:500;font-size:clamp(17px,1.4vw,20px);line-height:1.55;color:var(--mute);max-width:470px;margin-top:22px}
.lost .end{display:flex;gap:12px;flex-wrap:wrap;margin-top:34px}
.lost .lg{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px rgba(11,27,63,.18)}.lost .lg:hover{background:rgba(11,27,63,.05)}
.lost img{width:100%;max-width:460px;height:auto;justify-self:center;mix-blend-mode:multiply;-webkit-mask-image:radial-gradient(closest-side,#000 72%,transparent);mask-image:radial-gradient(closest-side,#000 72%,transparent)}
@media (max-width:860px){.lost .wrap{grid-template-columns:1fr;text-align:center}.lost p{margin-left:auto;margin-right:auto}.lost .end{justify-content:center}.lost img{max-width:250px;order:-1;margin:-20px auto -50px}.lost{padding-top:96px}}`

export function lostPage(why) {
  const say = why ? String(why).replace(/<[^>]+>/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]) : 'Qali went to this address and found nothing there. The link may be old, or a letter may be off.'
  return `${head('Not found · Qalibre', 'Qali looked, but there is nothing at this address.', PAGE_CSS + LOST_CSS)}
<body>${nav('')}
<main class="lost"><div class="wrap"><div><div class="k">404</div><h1>Nothing <em>here.</em></h1>
<p>${say}</p>
<div class="end"><a class="cta" href="/">Back home</a><a class="cta lg" href="/today">See today’s postcards</a></div></div>
<img src="/wander/film/f_000.webp" alt="Qali holding a magnifying glass" width="1008" height="1008"></div></main>
${footer('')}</body></html>`
}
