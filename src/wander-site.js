// Qalibre Wanderer public site: home (film opening + product sections), builders, FAQ.
// Served only when WANDERER_ON=1. Every link goes to a different page; the current page is never a link.
import { readFileSync } from 'node:fs'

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
.cta{display:inline-block;font:800 17px B,system-ui;letter-spacing:-.01em;padding:18px 28px;border-radius:16px;background:var(--ink);color:#FBF8F1;text-decoration:none;transition:transform .2s,background .3s,color .3s}
.cta:hover{transform:translateY(-2px)}
.links .cta{font-size:15px;padding:12px 20px;border-radius:999px;margin-left:8px}
.links .cta:hover{background:var(--ink)}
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
footer .cols{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:40px}
footer .about{font-weight:500;color:var(--mute);font-size:15px;line-height:1.55;max-width:340px;margin-top:14px}
footer h4{font-family:M;font-size:12px;letter-spacing:.18em;color:var(--mute);font-weight:500;margin-bottom:14px}
footer ul{list-style:none;padding:0;display:grid;gap:10px}
footer li a,footer li span{font-weight:500;font-size:15px;text-decoration:none}
footer li span{color:var(--blue)}
footer li a:hover{color:var(--blue)}
.social{display:flex;gap:10px}
.social a{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;color:var(--ink);box-shadow:inset 0 0 0 1px var(--line);transition:background .2s,color .2s}
.social a:hover{background:var(--ink);color:#FBF8F1}
footer .base{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:48px;font-family:M;font-size:12px;letter-spacing:.06em;color:var(--mute)}
@media (max-width:860px){
 .links a:not(.cta),.links span{display:none}
 .two{grid-template-columns:1fr}
 footer .cols{grid-template-columns:1fr 1fr}footer .cols>div:first-child{grid-column:1/-1}
}`

const NAV = [['/builders', 'Builders'], ['/faq', 'FAQ']]
const head = (title, desc, extra = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(mark(64).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '))}">
<title>${title}</title><meta name="description" content="${desc}"><meta name="robots" content="noindex">
<style>${fontCss()}${CSS}${extra}</style></head>`
const nav = (here) => `<nav><div class="in">${here === '/' ? `<div class="brand">${mark()}Qalibre</div>` : `<a class="brand" href="/">${mark()}Qalibre</a>`}
<div class="links">${NAV.map(([h, t]) => (h === here ? `<span aria-current="page">${t}</span>` : `<a href="${h}">${t}</a>`)).join('')}<a class="cta" href="/wanderer">Create my Qali</a></div></div></nav>`
const footer = (here) => {
  const li = (h, t) => (h === here ? `<li><span aria-current="page">${t}</span></li>` : `<li><a href="${h}">${t}</a></li>`)
  return `<footer><div class="wrap"><div class="cols">
<div>${here === '/' ? `<div class="brand">${mark(28)}Qalibre</div>` : `<a class="brand" href="/">${mark(28)}Qalibre</a>`}<p class="about">Your own explorer on Robinhood Chain. Qali visits new apps for you and brings home postcards, souvenirs and a Passport.</p></div>
<div><h4>QALIBRE</h4><ul>${li('/wanderer', 'Create my Qali')}${li('/builders', 'For builders')}${li('/faq', 'FAQ')}</ul></div>
<div><h4>FOLLOW</h4><div class="social"><a href="https://x.com/qalibrehq" rel="noopener" aria-label="Qalibre on X"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg></a><a href="https://github.com/qalibrehq/qalibre" rel="noopener" aria-label="Qalibre on GitHub"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg></a></div></div>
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
#hero{height:190vh;position:relative}
.stage{position:sticky;top:0;height:100vh;overflow:hidden;background:radial-gradient(70% 80% at 68% 50%,#FFFFFF 0%,var(--paper) 60%,#F4EFE4 100%)}
.copy{position:absolute;z-index:2;left:max(clamp(20px,6vw,120px),calc(50% - 600px));top:50%;transform:translateY(-50%);width:min(600px,44vw)}
h1{font-weight:800;font-size:clamp(48px,5.9vw,86px);letter-spacing:-.055em;line-height:.92}
h1 em{font-style:normal;color:var(--blue)}
.copy .lede{margin:26px 0 34px;max-width:470px}
canvas{position:absolute;z-index:1;left:0;top:0;transform-origin:0 0}
.hint{position:absolute;z-index:2;bottom:26px;left:50%;transform:translateX(-50%);font-family:M;font-size:12px;letter-spacing:.24em;color:var(--mute)}
/* product */
.prod{position:relative;z-index:4;margin-top:-20vh;padding:calc(10vh + 16px) 0 clamp(72px,8vw,104px);background:linear-gradient(rgba(46,108,242,0) 0,#2E6CF2 10vh,#2463EE 50%,#1D5BEA 100%);color:#FBF8F1;overflow:hidden}
.prod:before{content:"";position:absolute;inset:0 0 auto;height:520px;pointer-events:none;opacity:.7;background-image:radial-gradient(1.6px 1.6px at 12% 18%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 27% 62%,#fff 50%,transparent 51%),radial-gradient(1.8px 1.8px at 81% 24%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 68% 8%,#fff 50%,transparent 51%),radial-gradient(1.4px 1.4px at 91% 58%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 6% 74%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 40% 12%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 58% 44%,#fff 50%,transparent 51%);-webkit-mask:linear-gradient(#000,transparent);mask:linear-gradient(#000,transparent)}
.prod .wrap{position:relative}
.fade{position:absolute;z-index:2;left:0;right:0;bottom:0;height:45vh;background:linear-gradient(rgba(46,108,242,0),#2E6CF2);opacity:0;pointer-events:none}
.prod h2 em{color:#FFE3A8}
.prod .tile p{color:rgba(251,248,241,.78)}
.welcome{text-align:center;display:flex;flex-direction:column;align-items:center}
.welcome img{width:min(220px,46vw);height:auto;filter:drop-shadow(0 0 60px rgba(255,246,221,.45))}
.welcome h2{font-size:clamp(46px,5.6vw,80px);margin-top:2px}
.welcome p{font-weight:500;font-size:clamp(17px,1.4vw,20px);line-height:1.5;color:rgba(251,248,241,.82);margin-top:12px;max-width:460px}
.tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:clamp(36px,4vw,52px)}
.tile .viz{height:300px;border-radius:22px;overflow:hidden;position:relative;display:grid;place-items:center}
.tile b{display:block;font-weight:800;font-size:20px;letter-spacing:-.025em;margin:20px 0 6px}
.tile p{font-weight:500;font-size:16px;line-height:1.5;color:var(--mute);max-width:340px}
.v1{background:var(--ink)}
.v1 .pc{width:76%;background:#FFFDF8;border-radius:8px;padding:9px 9px 12px;transform:rotate(-3deg);box-shadow:0 30px 50px -24px rgba(0,0,0,.7)}
.v1 .pc img{display:block;width:100%;aspect-ratio:1.5;object-fit:cover;border-radius:3px}
.v1 .pc p{font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:13px;line-height:1.45;color:#2B3550;padding:10px 4px 0}
.v2{background:#FBF8F1}
.v2 .check{color:var(--ink);width:82%;background:#fff;border-radius:16px;box-shadow:0 24px 50px -30px rgba(11,27,63,.4),0 0 0 1px var(--line);padding:18px}
.check .hd{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:12px;border-bottom:1px solid var(--line)}
.check .hd b{font-weight:800;font-size:16px;letter-spacing:-.02em;margin:0}
.check .ok{white-space:nowrap;font-family:M;font-size:10px;letter-spacing:.14em;color:var(--green);background:rgba(18,128,92,.1);padding:6px 9px;border-radius:999px}
.check ul{list-style:none;padding:6px 0 0}
.check li{display:flex;gap:10px;align-items:center;padding:8px 0;font-weight:500;font-size:14px}
.check li i{flex:none;width:20px;height:20px;border-radius:50%;background:var(--green);display:grid;place-items:center}
.v3{background:radial-gradient(90% 120% at 50% 0%,#17327A 0%,#0B1B3F 100%)}
.v3 .stamps{display:grid;grid-template-columns:repeat(3,72px);gap:16px 22px}
.v3 .st svg{width:72px;filter:drop-shadow(0 10px 14px rgba(0,10,60,.3))}
.v3 .st.lock svg{filter:none}
.v3 figcaption{display:none}
.strip{background:var(--ink);color:#FBF8F1}
.strip .wrap{display:flex;align-items:center;justify-content:space-between;gap:24px;padding-top:44px;padding-bottom:44px;flex-wrap:wrap}
.strip p{font-weight:800;font-size:clamp(22px,2.2vw,30px);letter-spacing:-.03em;line-height:1.15}
.strip p span{color:#8FB4FF}
@media (max-width:860px){
 .copy{left:22px;right:22px;width:auto;top:auto;bottom:max(34px,4vh);transform:none;text-align:center}
 h1{font-size:clamp(36px,10.4vw,54px)}
 .copy .lede{font-size:16px;margin:12px auto 20px;max-width:360px}
 .copy .cta{display:block}
 .hint{display:none}
 .tiles{grid-template-columns:1fr}
 .tile .viz{height:260px}
}
@media (prefers-reduced-motion:reduce){#hero{height:100vh}}`

const tick = '<i><svg width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></i>'
const cross = '<i class="x"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg></i>'

const FAQ = [
  ['What is Qali?', 'Qali is your own explorer on Robinhood Chain. You name it, and it visits new apps on the chain for you, then comes home with a postcard of each trip, a souvenir and a stamp in your Passport.'],
  ['Do I need a wallet or seed words?', 'No. You sign in with a passkey, which means Face ID, your fingerprint or your phone lock. The passkey owns Qali\'s wallet on Robinhood Chain, and there are no seed words to write down.'],
  ['What does it cost?', 'Starting is free. The first trips are paid for by the apps Qali visits. Later you can give Qali a little pocket money in USDG for trips that need it, and you decide how much.'],
  ['Can Qalibre move what is in Qali\'s wallet?', 'No. Only your passkey controls it. When Qali goes on a trip it carries a permission that only works at the places on that trip, only until the trip ends, and it can never move your money to anyone else.'],
  ['How does Qali decide where it is safe to go?', 'Before every trip Qali reads the place\'s contracts on Robinhood Chain. It checks whether anyone can print more of its token, freeze or take what visitors hold, or change the rules later, and whether the builder has a clean record. If something is wrong, it turns back and tells you why.'],
  ['What are souvenirs?', 'A souvenir is a small collectible that the place gives every visitor. It lives on Robinhood Chain and belongs to you, so you can keep it, show it or send it to a friend.'],
  ['What is the Passport?', 'Your Passport is the record of everywhere your Qali has been, kept on Robinhood Chain. It shows the places you reached first, before everyone else heard about them.'],
  ['Is this on mainnet?', 'Qali is starting on the Robinhood Chain testnet, so you can explore freely while everything is tested in the open. Mainnet follows once the testnet trips run smoothly.'],
]
const qa = (list) => `<div class="qa">${list.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`

export function homePage() {
  const N = 73
  return `${head('Qalibre · Your own explorer on Robinhood Chain', 'Qali visits the newest apps on Robinhood Chain for you and comes home with postcards, souvenirs and a Passport of everywhere it has been.', HOME_CSS)}
<body>${nav('/')}
<section id="hero"><div class="stage">
 <canvas id="film" role="img" aria-label="Qali peeks at you through a magnifying glass"></canvas>
 <div class="copy" id="copy">
  <h1>Your own explorer on <em>Robinhood Chain.</em></h1>
  <p class="lede">Qali visits the newest apps on the chain for you and comes home with postcards, souvenirs and a Passport of everywhere it has been.</p>
  <a class="cta" href="/wanderer">Create my Qali</a>
  <div class="fine">Free to start · Sign in with Face ID or your fingerprint</div>
 </div>
 <div class="fade" id="fade"></div>
 <div class="hint" id="hint">SCROLL</div>
</div></section>

<section class="prod" id="prod"><div class="wrap">
 <div class="welcome"><img src="/wander/film/wave.webp" alt="Qali waving"><h2>Welcome in.</h2><p>This is where Qali lives. Every trip, it comes home with three things.</p></div>
 <div class="tiles">
  <div class="tile"><div class="viz v1"><div class="pc"><img src="/wander/market.webp" alt="A lantern-lit market on the water at dusk" loading="lazy"><p>The lanterns came on one by one as I reached the market. I saved you the smallest one.</p></div></div>
   <b>Postcards</b><p>A painted story of every trip, with the facts underneath read straight from Robinhood Chain.</p></div>
  <div class="tile"><div class="viz v2"><div class="check"><div class="hd"><b>Lantern Market</b><span class="ok">SAFE TO VISIT</span></div><ul>
   <li>${tick}Nobody can print more of its token</li><li>${tick}Nobody can freeze what you hold</li><li>${tick}The rules can't change later</li><li>${tick}The builder has a clean record</li></ul></div></div>
   <b>Checked first</b><p>Qali reads a place's contracts before it goes, and turns back if anything is wrong.</p></div>
  <div class="tile"><div class="viz v3"><div class="stamps">${stamp('', '#1D5BEA', 'lantern')}${stamp('', '#E2573A', 'boat')}${stamp('', '#12805C', 'dome')}${stamp('', '#6A4BD8', 'peak')}${stamp('', '#0E7FA8', 'wave')}${stamp('', '', '', true)}</div></div>
   <b>Passport</b><p>Every stamp is kept on Robinhood Chain, so your Passport shows where you got to first.</p></div>
 </div>
</div></section>
<section class="strip"><div class="wrap"><p>Building on Robinhood Chain?<br><span>Put your app on Qali's map.</span></p><a class="cta light" href="/builders">For builders</a></div></section>
${footer('/')}
<script>
(()=>{
 const N=${N},USE=67,fade=document.getElementById('fade'),hero=document.getElementById('hero'),prod=document.getElementById('prod'),cv=document.getElementById('film'),cx=cv.getContext('2d'),copy=document.getElementById('copy'),hint=document.getElementById('hint')
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 const frames=[],src=(i)=>'/wander/film/f_'+String(i).padStart(3,'0')+'.webp'
 let want=0,S=1008,W=0,H=0
 const load=(i)=>{if(frames[i])return frames[i];const im=new Image();im.decoding='async';im.src=src(i);im.onload=()=>{if(i===want)draw()};return frames[i]=im}
 load(0);addEventListener('load',()=>{if(!still)for(let i=1;i<USE;i++)load(i)})
 const cl=(x)=>Math.max(0,Math.min(1,x)),io=(x)=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2
 function size(){W=innerWidth;H=innerHeight;cv.width=S;cv.height=S;cv.style.width=S+'px';cv.style.height=S+'px';frame()}
 function draw(){let i=want;while(i>0&&!(frames[i]&&frames[i].complete&&frames[i].naturalWidth))i--;const im=frames[i];if(im&&im.complete&&im.naturalWidth){cx.clearRect(0,0,S,S);cx.drawImage(im,0,0,S,S)}}
 function frame(){
  const span=hero.offsetHeight-H,t=still?0:cl(-hero.getBoundingClientRect().top/span),mobile=W<860
  const s0=mobile?Math.min(W*1.2,H*.56):Math.min(H*1.02,W*.62),x0=mobile?(W-s0)/2:W-s0*.98,y0=mobile?H*.05:(H-s0)/2+H*.01
  const s1=Math.max(W,H)*1.08,x1=(W-s1)/2,y1=(H-s1)/2,g=io(cl((t-.3)/.4))
  cv.style.transform='translate('+(x0+(x1-x0)*g)+'px,'+(y0+(y1-y0)*g)+'px) scale('+((s0+(s1-s0)*g)/S)+')'
  want=Math.round(cl(t/.96)*(USE-1));draw();fade.style.opacity=cl((t-.82)/.18)
  copy.style.opacity=1-cl(t*3.4);copy.style.pointerEvents=t>.2?'none':'auto';hint.style.opacity=1-cl(t*8)
  const hb=hero.getBoundingClientRect().bottom,inProd=hb<=70&&prod.getBoundingClientRect().bottom>70
  document.body.classList.toggle('inside',(t>.84&&hb>70)||inProd);document.body.classList.toggle('frost',scrollY>8)
 }
 let raf=0;addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;frame()})},{passive:true})
 addEventListener('resize',size);size()
})()
</script></body></html>`
}

const PAGE_CSS = `
.top{padding:clamp(140px,16vw,200px) 0 clamp(60px,8vw,100px)}
.top h1{font-weight:800;font-size:clamp(44px,6vw,84px);letter-spacing:-.055em;line-height:.94;max-width:900px}
.top h1 em{font-style:normal;color:var(--blue)}
.steps{list-style:none;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(32px,4vw,56px) clamp(32px,5vw,80px);margin-top:clamp(40px,5vw,64px)}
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
.end{display:flex;gap:12px;flex-wrap:wrap;margin-top:40px}
@media (max-width:860px){.steps{grid-template-columns:1fr}.need li{flex-direction:column;gap:6px}.need li b{width:auto}}`

export function buildersPage() {
  return `${head('For builders · Qalibre', 'Put your Robinhood Chain app on Qali\'s map and real people walk in.', PAGE_CSS)}<body class="solid">${nav('/builders')}
<header class="top"><div class="wrap"><div class="k">For builders</div><h1>Real people walk into <em>your app.</em></h1>
<p class="lede">Every Qali belongs to a real person who signed in with a passkey. When your app is on Qali's map, those explorers visit, sign your guestbook and carry your name home on a postcard.</p>
<div class="end"><a class="cta" href="https://x.com/qalibrehq" rel="noopener">Talk to us on X</a></div></div></header>
<section class="band ink"><div class="wrap"><div class="k">How it works</div><h2>From contract address to first visitor.</h2>
<ol class="steps">
 <li><span>01</span><b>Send your contract address</b><p>Tell us which app on Robinhood Chain you want Qali to visit. One address is enough to start.</p></li>
 <li><span>02</span><b>Qali checks it</b><p>Qali reads your contracts the same way it reads every place. Apps that pass go on the map.</p></li>
 <li><span>03</span><b>Open your guestbook</b><p>Visitors sign a guestbook on Robinhood Chain and receive a souvenir you design, so every visit leaves a trace.</p></li>
 <li><span>04</span><b>Cover the first visit</b><p>Pay the small network fee for a visitor's first trip. Trying your app costs them nothing, and you see every visit as it happens.</p></li>
</ol></div></section>
<section class="band"><div class="wrap"><div class="k">What Qali checks</div><h2>Only places people can trust.</h2>
<p class="lede">Qali's checks protect the people behind every Qali, and they protect your name too. These are the things that keep a place off the map.</p>
<ul class="need">
 <li><b>Printing more tokens</b><span>If someone can add supply whenever they like, Qali won't go.</span></li>
 <li><b>Freezing or taking</b><span>If an owner can freeze, block or take what visitors hold, Qali won't go.</span></li>
 <li><b>Changing the rules</b><span>If the contract can be swapped for new code later, Qali waits until that power is gone.</span></li>
 <li><b>The builder's record</b><span>Qali looks at earlier apps from the same wallet. A clean record matters.</span></li>
</ul>
<div class="end"><a class="cta" href="https://x.com/qalibrehq" rel="noopener">Talk to us on X</a><a class="cta ghost" href="/faq">Read the FAQ</a></div></div></section>
${footer('/builders')}</body></html>`
}

export function faqPage() {
  return `${head('FAQ · Qalibre', 'Answers about Qali, passkeys, souvenirs, the Passport and Robinhood Chain.', PAGE_CSS)}<body class="solid">${nav('/faq')}
<header class="top"><div class="wrap"><div class="k">FAQ</div><h1>Questions, <em>answered.</em></h1>
<p class="lede">Everything about Qali, passkeys, souvenirs and the Passport. If something is missing, ask us on X.</p></div></header>
<section style="padding-bottom:clamp(80px,10vw,130px)"><div class="wrap">${qa(FAQ)}
<div class="end"><a class="cta" href="/wanderer">Create my Qali</a><a class="cta ghost" href="https://x.com/qalibrehq" rel="noopener">Ask on X</a></div></div></section>
${footer('/faq')}</body></html>`
}
