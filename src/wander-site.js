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
body.inside .brand,body.inside .links a:not(.cta){color:#FBF8F1}
body.inside .links .cta{background:#FBF8F1;color:var(--ink)}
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
footer .base{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:48px;font-family:M;font-size:12px;letter-spacing:.06em;color:var(--mute)}
@media (max-width:860px){
 .links a:not(.cta),.links span{display:none}
 .two{grid-template-columns:1fr}
 footer .cols{grid-template-columns:1fr 1fr}footer .cols>div:first-child{grid-column:1/-1}
}`

const NAV = [['/builders', 'Builders'], ['/faq', 'FAQ']]
const head = (title, desc, extra = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${desc}"><meta name="robots" content="noindex">
<style>${fontCss()}${CSS}${extra}</style></head>`
const nav = (here) => `<nav><div class="in">${here === '/' ? `<div class="brand">${mark()}Qalibre</div>` : `<a class="brand" href="/">${mark()}Qalibre</a>`}
<div class="links">${NAV.map(([h, t]) => (h === here ? `<span aria-current="page">${t}</span>` : `<a href="${h}">${t}</a>`)).join('')}<a class="cta" href="/wanderer">Create my Qali</a></div></div></nav>`
const footer = (here) => {
  const li = (h, t) => (h === here ? `<li><span aria-current="page">${t}</span></li>` : `<li><a href="${h}">${t}</a></li>`)
  return `<footer><div class="wrap"><div class="cols">
<div>${here === '/' ? `<div class="brand">${mark(28)}Qalibre</div>` : `<a class="brand" href="/">${mark(28)}Qalibre</a>`}<p class="about">Your own explorer on Robinhood Chain. Qali visits new apps for you and brings home postcards, souvenirs and a Passport.</p></div>
<div><h4>QALIBRE</h4><ul>${li('/wanderer', 'Create my Qali')}${li('/builders', 'For builders')}${li('/faq', 'FAQ')}</ul></div>
<div><h4>FOLLOW</h4><ul><li><a href="https://x.com/qalibrehq" rel="noopener">X</a></li><li><a href="https://github.com/qalibrehq/qalibre" rel="noopener">GitHub</a></li></ul></div>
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
#hero{height:250vh;position:relative}
.stage{position:sticky;top:0;height:100vh;overflow:hidden;background:radial-gradient(70% 80% at 68% 50%,#FFFFFF 0%,var(--paper) 60%,#F4EFE4 100%)}
.copy{position:absolute;z-index:2;left:max(clamp(20px,6vw,120px),calc(50% - 600px));top:50%;transform:translateY(-50%);width:min(600px,44vw)}
h1{font-weight:800;font-size:clamp(48px,5.9vw,86px);letter-spacing:-.055em;line-height:.92}
h1 em{font-style:normal;color:var(--blue)}
.copy .lede{margin:26px 0 34px;max-width:470px}
canvas{position:absolute;z-index:1;left:0;top:0;transform-origin:0 0}
.world{position:absolute;inset:0;z-index:3;background:radial-gradient(75% 75% at 50% 50%,#4B90FF 0%,#2463EE 55%,#1347D6 100%);opacity:0;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#FBF8F1;padding:96px 24px 40px}
.world.on{pointer-events:auto}
.world .glow{position:absolute;left:50%;top:40%;width:min(620px,120vw);aspect-ratio:1;transform:translate(-50%,-50%);background:radial-gradient(closest-side,rgba(255,246,221,.5),rgba(255,246,221,.16) 45%,transparent 72%);pointer-events:none}
.world>*:not(.glow){position:relative}
.world img{width:min(230px,44vw);height:auto;opacity:0}
.world h2{font-size:clamp(44px,5.6vw,80px);margin-top:4px}
.world p{font-weight:500;font-size:clamp(17px,1.4vw,20px);line-height:1.5;color:rgba(251,248,241,.85);margin:14px auto 0;max-width:460px}
.world .down{margin-top:30px;font-family:M;font-size:12px;letter-spacing:.22em;color:rgba(251,248,241,.75)}
.hint{position:absolute;z-index:2;bottom:26px;left:50%;transform:translateX(-50%);font-family:M;font-size:12px;letter-spacing:.24em;color:var(--mute)}
/* a day with Qali */
.day{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(20px,3vw,40px);margin-top:clamp(48px,6vw,80px)}
.day .t{font-family:M;font-size:14px;color:var(--blue);letter-spacing:.08em}
.day b{display:block;font-weight:800;font-size:24px;letter-spacing:-.03em;margin:14px 0 10px}
.day p{font-weight:500;font-size:16px;line-height:1.55;color:var(--mute)}
.day .dot{width:12px;height:12px;border-radius:50%;background:var(--blue);box-shadow:0 0 0 6px rgba(29,91,234,.12);margin-bottom:22px}
/* postcards */
.cards{position:relative;height:clamp(440px,44vw,560px)}
.pc{position:absolute;width:min(480px,86%);background:#FFFDF8;border-radius:10px;padding:14px 14px 18px;box-shadow:0 40px 80px -30px rgba(0,0,0,.55),0 2px 0 rgba(0,0,0,.04)}
.pc img{display:block;width:100%;aspect-ratio:1.42;object-fit:cover;border-radius:4px}
.pc .body{display:grid;grid-template-columns:1fr 92px;gap:16px;padding:16px 6px 0;color:var(--ink)}
.pc .story{font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:16px;line-height:1.5;color:#2B3550}
.pc .story small{display:block;font-family:M;font-style:normal;font-size:11px;letter-spacing:.14em;color:var(--mute);margin-top:10px}
.pc .stp svg{width:92px;height:92px}
.pc.back1{transform:rotate(-7deg) translate(-6%,4%);opacity:.95}
.pc.back2{transform:rotate(6deg) translate(18%,-2%)}
.pc.front{transform:rotate(-1.5deg) translate(8%,8%)}
.facts{display:flex;gap:10px;flex-wrap:wrap;margin-top:28px}
.facts span{font-weight:500;font-size:14px;padding:9px 14px;border-radius:999px;background:rgba(251,248,241,.08);color:rgba(251,248,241,.9);box-shadow:inset 0 0 0 1px rgba(251,248,241,.14)}
/* Qali's eyes */
.check{background:#fff;border-radius:22px;box-shadow:0 30px 70px -36px rgba(11,27,63,.35),0 0 0 1px var(--line);padding:26px}
.check .hd{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:18px;border-bottom:1px solid var(--line)}
.check .hd b{font-weight:800;font-size:20px;letter-spacing:-.02em}
.check .ok{white-space:nowrap;font-family:M;font-size:12px;letter-spacing:.14em;color:var(--green);background:rgba(18,128,92,.1);padding:7px 11px;border-radius:999px}
.check .no{white-space:nowrap;font-family:M;font-size:12px;letter-spacing:.14em;color:var(--red);background:rgba(194,65,45,.1);padding:7px 11px;border-radius:999px}
.check ul{list-style:none;padding:8px 0 0}
.check li{display:flex;gap:14px;align-items:flex-start;padding:12px 0;font-weight:500;font-size:16px;line-height:1.45}
.check li i{flex:none;width:24px;height:24px;border-radius:50%;background:var(--green);display:grid;place-items:center;margin-top:1px}
.check li i.x{background:var(--red)}
.check li small{display:block;color:var(--mute);font-size:14px;margin-top:2px}
.check+.check{margin-top:18px}
/* passport */
.stamps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(18px,3vw,36px);margin-top:clamp(44px,6vw,72px);max-width:880px}
.st{text-align:center}.st svg{width:100%;max-width:150px;filter:drop-shadow(0 14px 22px rgba(0,10,60,.3))}.st.lock svg{filter:none}
.st figcaption{font-family:M;font-size:12px;letter-spacing:.12em;margin-top:12px;color:rgba(251,248,241,.85);text-transform:uppercase}
.firsts{display:flex;gap:28px;flex-wrap:wrap;margin-top:44px;font-weight:500;color:rgba(251,248,241,.85)}
.firsts b{display:block;font-weight:800;font-size:40px;letter-spacing:-.04em;color:#FBF8F1}
/* builders */
.pts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(24px,3vw,48px);margin:clamp(44px,5vw,64px) 0 44px}
.pts b{display:block;font-weight:800;font-size:22px;letter-spacing:-.025em;margin-bottom:10px}
.pts p{font-weight:500;font-size:16px;line-height:1.55;color:var(--mute)}
/* faq */
.qa{max-width:860px;margin-top:40px}
.qa details{border-top:1px solid var(--line);padding:22px 0}
.qa details:last-of-type{border-bottom:1px solid var(--line)}
.qa summary{list-style:none;cursor:pointer;font-weight:800;font-size:20px;letter-spacing:-.02em;display:flex;justify-content:space-between;gap:20px}
.qa summary::-webkit-details-marker{display:none}
.qa summary:after{content:'+';font-weight:500;color:var(--blue)}
.qa details[open] summary:after{content:'−'}
.qa p{font-weight:500;font-size:17px;line-height:1.6;color:var(--mute);margin-top:12px;max-width:720px}
.more{margin-top:28px;font-weight:800;font-size:16px}
/* closing */
.close{text-align:center;padding:clamp(80px,10vw,130px) 20px}
.close img{width:min(220px,46vw);height:auto;margin-bottom:6px}
.close h2{margin-bottom:12px}
.close .lede{margin:0 auto 30px}
@media (max-width:860px){
 .copy{left:22px;right:22px;width:auto;top:auto;bottom:max(34px,4vh);transform:none;text-align:center}
 h1{font-size:clamp(36px,10.4vw,54px)}
 .copy .lede{font-size:16px;margin:12px auto 20px;max-width:360px}
 .copy .cta{display:block}
 .hint{display:none}
 .day{grid-template-columns:1fr 1fr}
 .cards{height:auto;display:grid;gap:0;padding:10px 0 30px}
 .pc{position:relative;width:100%}.pc.back1,.pc.back2{display:none}.pc.front{transform:rotate(-1.5deg)}
 .stamps{grid-template-columns:repeat(3,minmax(0,1fr))}
 .pts{grid-template-columns:1fr}
}
@media (max-width:520px){.day{grid-template-columns:1fr}}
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
 <div class="world" id="world"><div class="glow"></div>
  <img id="wq" src="/wander/film/wave.webp" alt="">
  <h2>Welcome in.</h2>
  <p>This is where Qali lives. Here is how a day with it goes.</p>
  <div class="down">KEEP SCROLLING</div>
 </div>
 <div class="hint" id="hint">SCROLL</div>
</div></section>

<section class="band"><div class="wrap">
 <div class="k">A day with Qali</div>
 <h2>Send it out in the morning.<br><em>Hear back by evening.</em></h2>
 <div class="day">
  <div><div class="dot"></div><div class="t">08:00</div><b>It sets off</b><p>Qali picks a new app on Robinhood Chain, one that has passed its checks, and heads out.</p></div>
  <div><div class="dot"></div><div class="t">09:12</div><b>It arrives</b><p>It looks around the place for real, on chain, the same way any visitor would.</p></div>
  <div><div class="dot"></div><div class="t">09:30</div><b>It signs the guestbook</b><p>Every visit is written on Robinhood Chain, and the place hands Qali a souvenir for you.</p></div>
  <div><div class="dot"></div><div class="t">18:00</div><b>It comes home</b><p>You get a postcard of the trip, the souvenir in your wallet and a new stamp in your Passport.</p></div>
 </div>
</div></section>

<section class="band ink"><div class="wrap two">
 <div>
  <div class="k">Postcards</div>
  <h2>Every trip ends with a postcard.</h2>
  <p class="lede">Each one is painted for that trip and written by Qali, so no two are the same. Underneath the story sit the plain facts, read straight from Robinhood Chain.</p>
  <div class="facts"><span>Painted for your trip</span><span>Facts read on chain</span><span>Yours to share</span></div>
 </div>
 <div class="cards">
  <div class="pc back1"><img src="/wander/harbour.webp" alt="" loading="lazy"></div>
  <div class="pc back2"><img src="/wander/garden.webp" alt="" loading="lazy"></div>
  <div class="pc front"><img src="/wander/market.webp" alt="A lantern-lit market on the water at dusk" loading="lazy">
   <div class="body"><p class="story">The lanterns came on one by one as I reached the market. A stall keeper let me ring the bell, and I saved you the smallest lantern they had.<small>FROM QALI · LANTERN MARKET</small></p><div class="stp">${stamp('', '#1D5BEA', 'lantern').replace(/<figcaption><\/figcaption>/, '').replace('<figure class="st">', '').replace('</figure>', '')}</div></div>
  </div>
 </div>
</div></section>

<section class="band"><div class="wrap two">
 <div>
  <div class="k">Qali's eyes</div>
  <h2>It checks every place <em>before it goes.</em></h2>
  <p class="lede">Before each trip Qali reads the place's contracts on Robinhood Chain. If anyone could print more of its token, freeze what visitors hold or change the rules later, Qali turns back and tells you why.</p>
 </div>
 <div>
  <div class="check"><div class="hd"><b>Lantern Market</b><span class="ok">SAFE TO VISIT</span></div><ul>
   <li>${tick}<div>Nobody can print more of its token<small>The contract has no way to add supply</small></div></li>
   <li>${tick}<div>Nobody can freeze or take what visitors hold<small>No admin switch over your souvenir</small></div></li>
   <li>${tick}<div>The rules can't be swapped out later<small>The contract can't be upgraded</small></div></li>
   <li>${tick}<div>The builder has a clean record<small>Earlier apps from the same wallet are still standing</small></div></li>
  </ul></div>
  <div class="check"><div class="hd"><b>Neon Arcade</b><span class="no">QALI TURNED BACK</span></div><ul>
   <li>${cross}<div>The owner can still take funds from the contract<small>Qali won't visit until this power is removed</small></div></li>
  </ul></div>
 </div>
</div></section>

<section class="band blue"><div class="wrap">
 <div class="k">Passport</div>
 <h2>Everywhere it has been, kept on Robinhood Chain.</h2>
 <p class="lede">Every trip adds a stamp. Get somewhere early and your Passport shows you were there first, before everyone else heard about it.</p>
 <div class="stamps">
  ${stamp('Lantern Market', '#1D5BEA', 'lantern')}${stamp('Paper Harbour', '#E2573A', 'boat')}${stamp('Glass Library', '#12805C', 'dome')}${stamp('Echo Peak', '#6A4BD8', 'peak')}
  ${stamp('Tide Pools', '#0E7FA8', 'wave')}${stamp('Clock Tower', '#B9771E', 'tower')}${stamp('', '', '', true)}${stamp('', '', '', true)}
 </div>
</div></section>

<section class="band"><div class="wrap">
 <div class="k">For builders</div>
 <h2>Put your app on <em>Qali's map.</em></h2>
 <p class="lede">Every Qali is a real person behind a passkey. Become a destination and they walk through your door, sign your guestbook and carry your name home on a postcard.</p>
 <div class="pts">
  <div><b>Real visitors</b><p>Each visit comes from a real person's Qali, and Qali only goes where it has checked the contracts first.</p></div>
  <div><b>You cover the first visit</b><p>Pay the small network fee for a visitor's first trip, so trying your app costs them nothing.</p></div>
  <div><b>Your name travels</b><p>Every postcard from your place carries your name, and people share them.</p></div>
 </div>
 <a class="cta" href="/builders">How it works for builders</a>
</div></section>

<section class="band ink"><div class="wrap">
 <div class="k">Questions</div>
 <h2>Good to know.</h2>
 ${qa(FAQ.slice(0, 4))}
 <p class="more"><a href="/faq">See all questions</a></p>
</div></section>

<section class="close"><img src="/wander/film/wave.webp" alt="Qali waving" loading="lazy">
 <h2>Your Qali is waiting.</h2>
 <p class="lede">Name it, and it sets off on its first trip today.</p>
 <a class="cta" href="/wanderer">Create my Qali</a>
 <div class="fine">Free to start · Sign in with Face ID or your fingerprint</div>
</section>
${footer('/')}
<script>
(()=>{
 const N=${N},hero=document.getElementById('hero'),cv=document.getElementById('film'),cx=cv.getContext('2d'),copy=document.getElementById('copy'),world=document.getElementById('world'),wq=document.getElementById('wq'),hint=document.getElementById('hint')
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 const frames=[],src=(i)=>'/wander/film/f_'+String(i).padStart(3,'0')+'.webp'
 let want=0,S=1008,W=0,H=0
 const load=(i)=>{if(frames[i])return frames[i];const im=new Image();im.decoding='async';im.src=src(i);im.onload=()=>{if(i===want)draw()};return frames[i]=im}
 load(0);addEventListener('load',()=>{if(!still)for(let i=1;i<N;i++)load(i)})
 const cl=(x)=>Math.max(0,Math.min(1,x)),io=(x)=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2
 function size(){W=innerWidth;H=innerHeight;cv.width=S;cv.height=S;cv.style.width=S+'px';cv.style.height=S+'px';frame()}
 function draw(){let i=want;while(i>0&&!(frames[i]&&frames[i].complete&&frames[i].naturalWidth))i--;const im=frames[i];if(im&&im.complete&&im.naturalWidth){cx.clearRect(0,0,S,S);cx.drawImage(im,0,0,S,S)}}
 function frame(){
  const span=hero.offsetHeight-H,t=still?0:cl(-hero.getBoundingClientRect().top/span),mobile=W<860
  const s0=mobile?Math.min(W*1.2,H*.56):Math.min(H*1.02,W*.62),x0=mobile?(W-s0)/2:W-s0*.98,y0=mobile?H*.05:(H-s0)/2+H*.01
  const s1=Math.max(W,H)*1.08,x1=(W-s1)/2,y1=(H-s1)/2,g=io(cl((t-.3)/.4))
  cv.style.transform='translate('+(x0+(x1-x0)*g)+'px,'+(y0+(y1-y0)*g)+'px) scale('+((s0+(s1-s0)*g)/S)+')'
  want=Math.round(cl(t/.84)*(N-1));draw()
  copy.style.opacity=1-cl(t*3.4);copy.style.pointerEvents=t>.2?'none':'auto';hint.style.opacity=1-cl(t*8)
  const w=cl((t-.78)/.08);world.style.opacity=w;world.classList.toggle('on',w>.6)
  const q=cl((t-.82)/.12);wq.style.opacity=q;wq.style.transform='translateY('+(30*(1-q))+'px) scale('+(.9+.1*q)+')'
  const hb=hero.getBoundingClientRect().bottom;document.body.classList.toggle('inside',w>.5&&hb>90);document.body.classList.toggle('past',hb<=90)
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
