// qalibre.app pages: the home hero, a receipt, The Roll. One stylesheet, no build step.
import { judge, VERDICT } from './verdict.js'

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const fmt = (n) => Number(n).toLocaleString('en-US')
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`
// A pasted contract address reads as the ticker, with the address shortened beside it.
export const pretty = (w) => {
  const named = new RegExp(`\\$${String(w.symbol).replace(/[^\w]/g, '\\$&')}\\b`, 'i').test(w.claim)
  return w.claim
    .replace(/0x[a-fA-F0-9]{40}/g, (a) => (a.toLowerCase() !== w.token.toLowerCase() ? short(a) : named ? '' : `$${w.symbol}`))
    .replace(/\s{2,}/g, ' ')
    .trim()
}
export const span = (secs) => {
  const [n, unit] = secs < 3600 ? [Math.max(1, Math.round(secs / 60)), 'MINUTE'] : [Math.round(secs / 3600), 'HOUR']
  return `${n} ${unit}${n === 1 ? '' : 'S'}`
}
const addTo = (env) => `https://t.me/${esc(env.BOT_USERNAME)}?startgroup=true`
/** A caller's name, linked to their page when it is a public @username. */
export const who = (caller) => (/^@\w{3,}$/.test(caller || '') ? `<a class="ul" href="/${esc(caller)}">${esc(caller)}</a>` : esc(caller))
const tagOf = (w) => [w.status === 'done' ? w.verdict : w.status, w.status === 'done' ? VERDICT[w.verdict] : w.status === 'failed' ? 'NOT CHECKED' : 'WATCHING']
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const ago = (t) => {
  const s = Math.floor(Date.now() / 1000) - t
  return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`
}

const CSS = `

/* onboarding */
.how{max-width:1180px;margin:0 auto;padding:110px clamp(20px,5vw,80px) 40px}
.how h2{font-size:clamp(40px,5.4vw,68px);font-weight:800;letter-spacing:-2.6px;line-height:1}
.how ol{list-style:none;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin:46px 0 40px}
.how li{background:var(--paper);border-radius:18px;padding:28px 26px 30px;box-shadow:0 0 0 1px rgba(22,24,28,.07),0 10px 30px rgba(60,45,25,.06)}
.how .n{display:block;font-size:13px;color:var(--teal);letter-spacing:1px;margin-bottom:26px}
.how li b{display:block;font-size:22px;font-weight:600;letter-spacing:-.5px;line-height:1.2}
.how li code{font-size:19px;color:var(--teal)}
.how li p{margin-top:10px;font-size:16px;line-height:1.55;color:#544E44}
.ghost{display:inline-block;padding:10px 18px;border-radius:11px;border:1.5px solid var(--ink);font-weight:600;color:var(--ink)}
.go .ghost{padding:14px 22px;font-size:16px;border-radius:13px}
.go{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.cta.big{padding:16px 24px;font-size:17px;border-radius:13px}
.who{max-width:1180px;margin:0 auto;padding:40px clamp(20px,5vw,80px) 120px;display:grid;grid-template-columns:repeat(4,1fr);gap:30px;border-top:1px solid var(--line)}
.who b{display:block;font-size:17px;font-weight:600;margin:28px 0 8px}
.who p{font-size:15px;line-height:1.55;color:var(--mute)}
@media (max-width:900px){.how ol{grid-template-columns:1fr}.who{grid-template-columns:1fr 1fr}.how{padding-top:60px}}
/* people */
.kicker{font-size:13px;letter-spacing:1.6px;text-transform:uppercase;color:var(--mute);margin-bottom:12px}
.rec{font-size:19px;color:#544E44;margin-top:14px;max-width:640px;line-height:1.5}
.rec b{color:var(--ink)}
.list .sym{font-weight:600;margin-right:6px}
.ul{text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px}
.look{display:flex;gap:8px;margin:26px 0 0;max-width:520px}
.look input{flex:1;min-width:0;font-size:14px;padding:13px 14px;border-radius:11px;border:1px solid var(--line);background:var(--paper);color:var(--ink);outline:none}
.look input:focus{border-color:var(--ink)}
.look button{font:inherit;font-weight:600;border:0;border-radius:11px;padding:0 18px;background:var(--ink);color:#fff;cursor:pointer}
.tk{max-width:1060px;margin:0 auto;padding:20px clamp(20px,5vw,40px) 80px}
.tk h2{font-size:clamp(46px,7vw,84px);font-weight:800;letter-spacing:-3px;line-height:1}
.tk .nm{color:var(--mute);font-size:19px;margin-top:8px}
.tk .ad{font-size:13px;color:var(--mute);margin-top:14px;word-break:break-all}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:16px;overflow:hidden;margin:32px 0 44px}
.facts div{background:var(--paper);padding:18px 20px}
.facts span{display:block;font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:var(--mute);margin-bottom:6px}
.facts b{font-size:22px;font-weight:600;letter-spacing:-.4px}
.facts b.bad{color:var(--red)}.facts b.good{color:var(--teal)}
.tk h3{font-size:22px;letter-spacing:-.4px;margin:0 0 14px}
.tk .sec{margin-bottom:44px}
.list{border-top:1px solid var(--line)}
.list a,.list div.r{display:flex;justify-content:space-between;gap:16px;padding:13px 2px;border-bottom:1px solid var(--line);font-size:15px}
.list .m{font-size:13px;color:var(--mute)}
.list .me{font-weight:600}
:root{--ink:#16181C;--teal:#0E7C66;--led:#3BE3B9;--red:#D8432B;--ledr:#FF5A3C;--cream:#EDE6D9;--paper:#FFFEF9;--mute:#6B6456;--line:#CFC6B5}
*{margin:0;box-sizing:border-box}
html{background:var(--cream);overflow-x:hidden}
body{font-family:'Bricolage Grotesque',system-ui,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;min-height:100vh;overflow-x:hidden}
.m{font-family:'IBM Plex Mono',ui-monospace,monospace}
a{color:inherit;text-decoration:none}
.nav{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:30px clamp(20px,5vw,80px);font-size:15px;color:var(--mute);position:relative;z-index:5}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:23px;letter-spacing:-.5px;color:var(--ink)}
.mini{width:34px;height:24px;border-radius:9px;background:linear-gradient(#FBF8F1,#E2D9C8);box-shadow:inset 0 1px 0 #fff,0 2px 4px rgba(60,45,25,.25);display:flex;align-items:center;justify-content:center}
.mini b{width:22px;height:11px;border-radius:5px;background:#0D1112;display:flex;gap:4px;align-items:center;justify-content:center}
.mini b i{width:5px;height:2.5px;border-radius:2px;background:var(--led);box-shadow:0 0 3px var(--led)}
.links{display:flex;gap:30px;align-items:center}
.cta{color:#fff;background:var(--ink);padding:10px 18px;border-radius:11px;font-weight:600}
.blk{font-size:12.5px;display:flex;align-items:center;gap:8px}
.blk i{width:6px;height:6px;border-radius:50%;background:var(--teal);box-shadow:0 0 0 3px rgba(14,124,102,.15)}
/* hero */
.hero{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:40px;padding:30px clamp(20px,5vw,80px) 0;min-height:calc(100vh - 100px)}
h1{font-size:clamp(64px,8.2vw,124px);line-height:.86;letter-spacing:-.05em;font-weight:800;margin-top:40px}
h1 em{font-style:normal;color:var(--teal)}
.sub{max-width:480px;font-size:20px;line-height:1.5;color:#544E44;margin-top:30px}
.sub b{color:var(--ink);font-weight:600}
.try{display:flex;align-items:center;gap:16px;margin-top:34px;flex-wrap:wrap}
.chip{font-size:16px;padding:15px 18px;border-radius:12px;background:var(--paper);border:1.5px solid var(--ink);box-shadow:3px 3px 0 var(--ink);transition:transform .15s,box-shadow .15s}
.chip:hover{transform:translate(-1px,-1px);box-shadow:4px 4px 0 var(--ink)}
.chip span{color:var(--teal);font-weight:500}
.or{font-size:15px;color:var(--mute)}
.proof{display:flex;gap:44px;margin:70px 0 50px;font-size:14px;color:var(--mute);flex-wrap:wrap}
.proof b{display:block;font-weight:500;font-size:13px;color:var(--ink);margin-bottom:3px;letter-spacing:.3px}
.stage{position:relative;min-height:760px}
.glow{position:absolute;left:50%;top:-40px;width:min(720px,100vw);height:720px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(255,250,238,.95),rgba(255,250,238,0))}
/* the printer */
.pr{position:absolute;left:50%;top:0;width:470px;height:300px;margin-left:-235px;z-index:3}
.feet{position:absolute;left:70px;right:70px;bottom:-8px;height:20px;display:flex;justify-content:space-between}
.feet i{width:64px;height:20px;border-radius:0 0 12px 12px;background:linear-gradient(#2A2C30,#141518)}
.body{position:absolute;inset:0;border-radius:96px;background:radial-gradient(120% 70% at 30% 0%,rgba(255,255,255,.9),rgba(255,255,255,0) 60%),linear-gradient(180deg,#FBF8F1 0%,#EFE8DA 52%,#DCD2BF 100%);
 box-shadow:inset 0 3px 0 rgba(255,255,255,.95),inset 0 -14px 26px rgba(120,96,60,.2),inset 14px 0 22px rgba(255,255,255,.45),inset -16px 0 26px rgba(120,96,60,.12),0 30px 50px -18px rgba(60,45,25,.4);animation:buzz 6s infinite}
.seam{position:absolute;left:48px;right:48px;top:212px;height:2px;background:rgba(120,96,60,.18);box-shadow:0 1px 0 rgba(255,255,255,.7);border-radius:2px}
.grille{position:absolute;left:62px;top:40px;display:flex;gap:6px}
.grille i{width:26px;height:5px;border-radius:3px;background:linear-gradient(#CFC5B2,#E2D9C7);box-shadow:inset 0 1px 1px rgba(90,70,40,.35),0 1px 0 #fff}
.btn{position:absolute;right:58px;top:30px;width:32px;height:32px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#3FC7A4,var(--teal) 55%,#075646);box-shadow:inset 0 -2px 3px rgba(0,0,0,.25),0 2px 0 rgba(255,255,255,.9),0 3px 6px rgba(7,86,70,.4)}
.screen{position:absolute;left:84px;top:62px;width:302px;height:132px;border-radius:52px;background:radial-gradient(90% 90% at 50% 20%,#1B2826,#080B0C 70%);box-shadow:inset 0 6px 14px rgba(0,0,0,.75),inset 0 -2px 4px rgba(255,255,255,.06),0 2px 0 rgba(255,255,255,.95),0 -1px 0 rgba(120,96,60,.35);overflow:hidden}
.screen:before{content:'';position:absolute;inset:0;background:radial-gradient(circle,rgba(255,255,255,.05) 1px,transparent 1.4px) 0 0/6px 6px}
.screen:after{content:'';position:absolute;left:-20%;top:-60%;width:90%;height:120%;background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,0) 55%);transform:rotate(-8deg)}
.eyes{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:58px}
.eye{width:54px;height:18px;border-radius:9px;background:var(--led);box-shadow:0 0 10px rgba(59,227,185,.9),0 0 28px rgba(59,227,185,.45);animation:blink 6s infinite,mood 6s infinite}
.slot{position:absolute;left:78px;right:78px;top:236px;height:16px;border-radius:8px;background:linear-gradient(#050607,#24262A);box-shadow:inset 0 3px 5px rgba(0,0,0,.9),0 1.5px 0 rgba(255,255,255,.9)}
.shadow{position:absolute;left:50%;top:278px;width:410px;margin-left:-205px;height:40px;border-radius:50%;background:radial-gradient(closest-side,rgba(60,45,25,.34),rgba(60,45,25,0))}
.feed{position:absolute;left:50%;top:244px;width:300px;margin-left:-150px;height:620px;overflow:hidden;z-index:4}
.paper{position:absolute;left:0;right:0;top:0;animation:feed 6s infinite}
/* thermal slip, shared by the hero and receipt pages */
.slip{position:relative;margin:0 4px;background:var(--paper);padding:22px 22px 34px;font-family:'IBM Plex Mono',monospace;font-size:12.5px;color:#3E3A33;box-shadow:0 18px 30px -12px rgba(60,45,25,.3),inset 0 14px 14px -10px rgba(60,45,25,.18);
 -webkit-mask:linear-gradient(#000,#000) top/100% calc(100% - 9px) no-repeat,conic-gradient(from 135deg at 50% 100%,#000 90deg,#0000 0) bottom/16px 9px repeat-x;mask:linear-gradient(#000,#000) top/100% calc(100% - 9px) no-repeat,conic-gradient(from 135deg at 50% 100%,#000 90deg,#0000 0) bottom/16px 9px repeat-x}
.c{text-align:center;letter-spacing:1.2px}
.c b{display:block;font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:22px;letter-spacing:-.6px;color:var(--ink)}
.hr{border-top:1.5px dashed var(--line);margin:12px 0}
.kv{display:flex;justify-content:space-between;gap:12px;padding:3px 0}
.kv span{white-space:nowrap}
.kv b{font-weight:500;color:var(--ink);text-align:right}.kv b.bad{color:var(--red)}.kv b.good{color:var(--teal)}
.claim{font-family:'Bricolage Grotesque',sans-serif;font-weight:600;font-size:21px;letter-spacing:-.5px;color:var(--ink);margin:6px 0 4px;line-height:1.15;word-break:break-word}
.mid{text-align:center;color:#8A8273;letter-spacing:2px;font-size:11px;margin:12px 0 8px}
.stamp{position:relative;margin:16px auto 4px;width:max-content;padding:6px 18px;text-align:center;border:3.5px solid var(--red);border-radius:8px;color:var(--red);font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:25px;letter-spacing:1.5px;transform:rotate(-6deg)}
.stamp.held{color:var(--teal);border-color:var(--teal)}.stamp.recorded{color:#5F584B;border-color:#5F584B}
.hero .stamp{animation:stamp 6s infinite}
.cp{margin-top:10px;padding:8px 10px;background:#E5F1EC;color:#0B5747;border-radius:4px;font-size:11.5px;line-height:1.45}
.bc{display:flex;justify-content:center;height:34px;margin:14px 0 6px}
.bc i{display:block;height:100%;background:var(--ink)}
@keyframes feed{0%,8%{transform:translateY(-100%)}55%,100%{transform:translateY(0)}}
@keyframes buzz{0%,8%,55%,100%{transform:none}10%,18%,26%,34%,42%,50%{transform:translateY(-.6px)}14%,22%,30%,38%,46%,53%{transform:translateY(.6px)}}
@keyframes stamp{0%,58%{opacity:0;transform:rotate(-6deg) scale(1.9)}61%{opacity:1;transform:rotate(-6deg) scale(.96)}63%,100%{opacity:1;transform:rotate(-6deg) scale(1)}}
@keyframes mood{0%,60%{background:var(--led);box-shadow:0 0 10px rgba(59,227,185,.9),0 0 28px rgba(59,227,185,.45)}62%,96%{background:var(--ledr);box-shadow:0 0 10px rgba(255,90,60,.9),0 0 28px rgba(255,90,60,.45)}}
@keyframes blink{0%,3%,6%,80%,83%,100%{transform:scaleY(1)}4.5%,81.5%{transform:scaleY(.15)}}
@media (prefers-reduced-motion:reduce){.paper,.body,.eye,.hero .stamp{animation:none}}
/* receipt page + roll */
.page{max-width:1100px;margin:0 auto;padding:20px clamp(20px,5vw,40px) 80px}
.rp{display:grid;grid-template-columns:360px 1fr;gap:56px;align-items:start;margin-top:30px}
.rp h2{font-size:clamp(40px,5vw,64px);line-height:.92;letter-spacing:-.045em;font-weight:800}
.rp h2.broke{color:var(--red)}.rp h2.held{color:var(--teal)}
.rp p{font-size:18px;line-height:1.55;color:#544E44;margin-top:18px;max-width:520px}
.rp .actions{display:flex;gap:12px;margin-top:28px;flex-wrap:wrap}
.rp .actions a{padding:13px 18px;border-radius:12px;font-weight:600;font-size:15px}
.ghost{border:1.5px solid var(--ink)}
.roll{max-width:560px;margin:24px auto 0;background:var(--paper);box-shadow:0 2px 0 #E5DED1,0 18px 40px rgba(59,47,31,.12)}
.it{display:block;padding:16px 20px;font-family:'IBM Plex Mono',monospace;font-size:12px;color:#4A463F}
.it+.it{border-top:2px dashed #D8D0C1}
.it .h{display:flex;justify-content:space-between;color:#8B8477;letter-spacing:.4px}
.it .cl{font-family:'Bricolage Grotesque',sans-serif;font-size:18px;font-weight:600;color:var(--ink);margin:7px 0 6px;line-height:1.2;letter-spacing:-.3px;word-break:break-word}
.it .v{display:flex;justify-content:space-between;align-items:center;gap:10px}
.tag{white-space:nowrap;font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:12px;letter-spacing:.8px;padding:3px 8px;border-radius:5px;border:2px solid}
.tag.broke{color:var(--red)}.tag.held{color:var(--teal)}.tag.watching,.tag.recorded,.tag.failed{color:#8B8477}
.empty{padding:40px 24px;text-align:center;font-size:16px;color:var(--mute)}
.rolltitle{text-align:center;margin-top:20px}
.rolltitle h2{font-size:56px;font-weight:800;letter-spacing:-.04em}
.rolltitle p{color:var(--mute);margin-top:8px}
@media (max-width:900px){.hero{grid-template-columns:1fr}.stage{min-height:780px;margin-top:20px}.links span{display:none}.blk{display:none}.rp{grid-template-columns:1fr}.pr{transform:scale(.8);transform-origin:top center}}
`

const shell = (env, title, body, desc = 'Qalibre remembers calls on Robinhood Chain and comes back with the receipt.', image = null) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<link rel="icon" href="/brand/avatar.png">
${(image = image || `${env.BASE_URL}/brand/og.png`) ? `<meta property="og:image" content="${esc(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(image)}">` : '<meta name="twitter:card" content="summary">'}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,800&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body>
<nav class="nav"><a class="brand" href="/"><span class="mini"><b><i></i><i></i></b></span>qalibre</a>
<div class="blk m"><i></i>printing at block <span id="head">…</span></div>
<div class="links"><a href="/roll"><span>The Roll</span></a><a class="cta" href="${addTo(env)}">Add to Telegram</a></div></nav>
${body}
<script>(async()=>{try{const r=await fetch('/api/head');const j=await r.json();document.getElementById('head').textContent=j.block.toLocaleString('en-US')}catch{}})()</script>
</body></html>`

const bars = Array.from({ length: 46 }, (_, i) => `<i style="width:${[1, 2, 1, 3, 1, 2, 2, 1][i % 8]}px;margin-right:${[2, 1, 3, 1, 2, 2, 1, 3][(i * 3) % 8]}px"></i>`).join('')

function slip(env, w, j) {
  const rows = j ? j.facts.map(([k, v, tone]) => `<div class="kv"><span>${esc(k)}</span><b class="${tone}">${esc(v)}</b></div>`).join('') : ''
  return `<div class="slip">
  <div class="c">${w.example ? 'EXAMPLE RECEIPT' : `RECEIPT NO. ${String(w.id).padStart(4, '0')}`}<b>qalibre</b>robinhood chain · 4663</div>
  <div class="hr"></div>
  <div class="kv"><span>CALLER</span><b>${esc(w.caller)}</b></div>
  <div class="kv"><span>TOKEN</span><b>$${esc(w.symbol)}</b></div>
  <div class="claim">"${esc(clip(pretty(w), 140))}"</div>
  <div class="kv"><span>LOCKED</span><b>blk ${fmt(w.lock_block)}</b></div>
  ${j ? `<div class="mid">· · · ${span(w.check_time - w.lock_time)} LATER · · ·</div>${rows}` : `<div class="mid">· · · WATCHING · · ·</div><div class="kv"><span>comes back</span><b>${new Date(w.due * 1000).toUTCString().slice(5, 22)} UTC</b></div>`}
  ${w.copy_of ? `<div class="cp">COPY. An earlier $${esc(w.symbol)} launched first: ${short(w.copy_of)}.</div>` : ''}
  ${j ? `<div class="stamp ${j.verdict}">${VERDICT[j.verdict]}</div><div class="hr"></div><div class="kv"><span>CHECKED</span><b>blk ${fmt(w.check_block)}</b></div>` : ''}
  <div class="bc">${bars}</div>
  <div class="c" style="font-size:11px">${esc(env.BASE_URL.replace(/^https?:\/\//, ''))}/r/${w.id}</div>
</div>`
}

const DEMO = {
  id: 417, example: true, token: '0x0000000000000000000000000000000000000000', caller: '@moonboi_rh', symbol: 'MOONCAT', claim: 'Dev will never sell.', lock_block: 136712408, check_block: 137058151, lock_time: 0, check_time: 86400, copy_of: '0x5a3e000000000000000000000000000000000c1f',
}
const DEMO_J = { verdict: 'broke', facts: [['dev wallet', 'moved out 6.2% of supply', 'bad'], ['price since the call', '−41%', 'bad']] }

export const home = (env) =>
  shell(env, 'Qalibre: every call gets a receipt', `<main class="hero">
  <section>
    <h1>Every call<br>gets a<br><em>receipt.</em></h1>
    <p class="sub">Reply <b>/remember</b> to any call about a Robinhood Chain token. Qalibre locks it, watches the chain, and comes back to the same message with what the chain recorded, <b>block number included.</b></p>
    <div class="try"><a class="chip m" href="https://t.me/${esc(env.BOT_USERNAME)}"><span>/remember</span> under any call</a><span class="or">on Telegram now, X next</span></div>
    <form class="look" action="/t" method="get"><input class="m" name="q" placeholder="Paste a token address to see every call on it" autocomplete="off" spellcheck="false"><button>Look up</button></form>
    <div class="proof"><div><b class="m">On chain</b>every line links to a block</div><div><b class="m">Unbiased</b>no opinions, only records</div><div><b class="m">Copies caught</b>linked to the first token</div></div>
  </section>
  <section class="stage" aria-label="The Qalibre printer printing a receipt">
    <div class="glow"></div><div class="shadow"></div>
    <div class="pr"><div class="feet"><i></i><i></i></div><div class="body"></div><div class="seam"></div><div class="grille"><i></i><i></i><i></i></div><div class="btn"></div>
      <div class="screen"><div class="eyes"><div class="eye"></div><div class="eye"></div></div></div><div class="slot"></div></div>
    <div class="feed"><div class="paper">${slip(env, DEMO, DEMO_J)}</div></div>
  </section>
</main>
<section class="how" id="start">
  <h2>Start in ten seconds.</h2>
  <ol>
    <li><span class="n m">01</span><b>Add Qalibre to your group.</b><p>One tap and no settings. It stays quiet until someone asks for it.</p></li>
    <li><span class="n m">02</span><b>Reply <code class="m">/remember</code> under a call.</b><p>Any Robinhood Chain token, by ticker or contract address. Say “by Friday” and it comes back Friday, otherwise in a day.</p></li>
    <li><span class="n m">03</span><b>Get the receipt.</b><p>If the dev dumps or the pool is pulled, you hear it in the thread right away. Either way, the receipt lands under the original message.</p></li>
  </ol>
  <div class="go"><a class="cta big" href="${addTo(env)}">Add Qalibre to a group</a><a class="ghost" href="https://t.me/${esc(env.BOT_USERNAME)}">Or try it in a private chat</a></div>
</section>
<section class="who">
  <div><b>Traders</b><p>Paste any token and see every call made on it, and how each one ended.</p></div>
  <div><b>Callers</b><p>Every call you get right is on your page with its block number. Proof travels.</p></div>
  <div><b>Trackers</b><p>Spot something off about a token? One reply, and the whole group hears it the moment the dev wallet moves.</p></div>
  <div><b>Projects</b><p>Make a promise in public, and let the chain stamp it when you keep it.</p></div>
</section>`)

export function receiptPage(env, w, j) {
  const title = `${j ? VERDICT[j.verdict] : 'Watching'}: "${clip(pretty(w), 60)}"`
  const lead = j
    ? { held: 'Held up.', broke: "Didn't hold.", recorded: 'On record.' }[j.verdict]
    : 'Watching.'
  const text = j
    ? `${who(w.caller)} said this about $${esc(w.symbol)} at block ${fmt(w.lock_block)}. Qalibre came back at block ${fmt(w.check_block)} and printed what the chain recorded in between.`
    : `${who(w.caller)} said this about $${esc(w.symbol)} at block ${fmt(w.lock_block)}. Qalibre comes back on ${new Date(w.due * 1000).toUTCString().slice(0, 22)} UTC with the receipt.`
  return shell(env, `${title} · Qalibre`, `<main class="page"><div class="rp">
  <div>${slip(env, w, j)}</div>
  <div><h2 class="${j?.verdict || ''}">${lead}</h2><p>${text}</p>
    <p class="m" style="font-size:13px">Token <a class="ul" href="/t/${esc(w.token)}">${esc(w.token)}</a><br>Creator ${w.creator ? `<a class="ul" href="/c/${esc(w.creator)}">${esc(w.creator)}</a>` : 'unknown'}</p>
    <div class="actions"><a class="cta" href="https://x.com/intent/post?text=${encodeURIComponent(`${lead} ${env.BASE_URL}/r/${w.id}`)}">Share receipt</a><a class="ghost" href="/t/${esc(w.token)}">All calls on $${esc(w.symbol)}</a></div></div>
</div></main>`, text.replace(/<[^>]+>/g, ''), `${env.BASE_URL}/r/${w.id}.png`)
}

export function roll(env, rows) {
  const items = rows.map((w) => {
    const state = w.status === 'done' ? w.verdict : w.status
    const label = w.status === 'done' ? VERDICT[w.verdict] : w.status === 'failed' ? 'NOT CHECKED' : 'WATCHING'
    return `<a class="it" href="/r/${w.id}"><div class="h"><span>NO. ${String(w.id).padStart(4, '0')} · ${ago(w.lock_time)}</span><span>blk ${fmt(w.check_block || w.lock_block)}</span></div>
    <div class="cl">"${esc(clip(pretty(w), 90))}"</div>
    <div class="v"><span>${esc(w.caller)} · $${esc(w.symbol)}</span><span class="tag ${state}">${label}</span></div></a>`
  }).join('')
  return shell(env, 'The Roll · Qalibre', `<main class="page"><div class="rolltitle"><h2>The Roll</h2><p>Every call Qalibre is watching, and every receipt it printed.</p></div>
  <div class="roll">${items || '<div class="empty">Nothing on the roll yet. Reply /remember to a call in Telegram and it prints here.</div>'}</div></main>`)
}

export const notFound = (env, why) => shell(env, 'Not found · Qalibre', `<main class="page"><div class="rolltitle"><h2>Nothing here.</h2><p>${why ? esc(why.replace(/<[^>]+>/g, '')) + ' ' : ''}<a class="ul" href="/roll">See The Roll</a></p></div></main>`)

/** A token's page: who made it, every copy of its ticker, everything said about it and how it turned out. */
export function tokenPage(env, t, d) {
  const held = d.calls.filter((w) => w.verdict === 'held').length
  const broke = d.calls.filter((w) => w.verdict === 'broke').length
  const firstCopy = d.copies[0]
  const isFirst = !firstCopy || firstCopy.address === t.address
  const facts = [
    ['Calls on record', fmt(d.calls.length), ''],
    ['Held up / didn’t', d.calls.length ? `${held} / ${broke}` : '–', ''],
    [`Named $${clip(t.symbol, 10)}`, fmt(d.copyCount), d.copyCount > 1 ? 'bad' : ''],
    ['This one', isFirst ? 'Earliest seen' : 'A later copy', isFirst ? '' : 'bad'],
  ]
  const calls = d.calls.map((w) => {
    const label = w.status === 'done' ? VERDICT[w.verdict] : w.status === 'failed' ? 'NOT CHECKED' : 'WATCHING'
    const state = w.status === 'done' ? w.verdict : w.status
    return `<a href="/r/${w.id}"><span>"${esc(clip(pretty(w), 70))}" <span class="m">${esc(w.caller)}</span></span><span class="tag ${state}">${label}</span></a>`
  }).join('')
  const copies = d.copies.map((c) => `<a href="/t/${esc(c.address)}"><span class="m ${c.address === t.address ? 'me' : ''}" title="${esc(c.address)}">${esc(short(c.address))}${c.address === t.address ? ' · this one' : ''}</span><span class="m">blk ${fmt(c.first_block)}</span></a>`).join('')
  const made = d.siblings.map((c) => `<a href="/t/${esc(c.address)}"><span>$${esc(c.symbol)} <span class="m">${esc(short(c.address))}</span></span><span class="m">blk ${fmt(c.first_block)}</span></a>`).join('')
  const creator = t.creator ? `${short(t.creator)}${t.creator_src === 'owner' ? ' (contract owner)' : ''}` : 'unknown'
  const desc = `${d.calls.length} calls on $${t.symbol} on Robinhood Chain, ${held} held up, ${broke} didn’t. ${isFirst ? '' : 'An earlier $' + t.symbol + ' exists.'}`.trim()
  return shell(env, `$${t.symbol} · Qalibre`, `<main class="tk">
  <h2>$${esc(t.symbol)}</h2><div class="nm">${esc(t.name || '')}</div>
  <div class="ad m">${esc(t.address)} · first seen at block ${fmt(t.first_block)} · creator ${t.creator ? `<a class="ul" href="/c/${esc(t.creator)}">${esc(creator)}</a>` : 'unknown'}</div>
  <div class="facts">${facts.map(([k, v, c]) => `<div><span>${esc(k)}</span><b class="${c}">${v}</b></div>`).join('')}</div>
  <div class="sec"><h3>What was said, and what happened</h3><div class="list">${calls || `<div class="r"><span>No calls on $${esc(t.symbol)} yet. Reply /remember under one and it lands here.</span></div>`}</div></div>
  ${d.copyCount > 1 ? `<div class="sec"><h3>Every $${esc(t.symbol)} seen, oldest first</h3><div class="list">${copies}</div>${d.copyCount > d.copies.length ? `<p class="m" style="margin-top:10px;font-size:13px;color:var(--mute)">Showing the first ${d.copies.length} of ${fmt(d.copyCount)} Qalibre has indexed.</p>` : ''}</div>` : ''}
  ${d.siblings.length ? `<div class="sec"><h3>Other tokens from this creator</h3><div class="list">${made}</div></div>` : ''}
  <p class="m" style="font-size:12.5px;color:var(--mute);line-height:1.7">Qalibre sees every Pons launch, every token that started trading on Uniswap v4 in the last week, and any token someone looks up. Counts and “earliest seen” cover those.</p>
</main>`, desc)
}

const callRow = (w, showToken) => {
  const [state, label] = tagOf(w)
  return `<a href="/r/${w.id}"><span>${showToken ? `<span class="sym">$${esc(clip(w.symbol, 14))}</span>` : ''}"${esc(clip(pretty(w), 70))}"</span><span class="tag ${state}">${label}</span></a>`
}
const tally = (calls) => ({
  held: calls.filter((w) => w.verdict === 'held').length,
  broke: calls.filter((w) => w.verdict === 'broke').length,
  recorded: calls.filter((w) => w.verdict === 'recorded').length,
  open: calls.filter((w) => w.status === 'watching').length,
})

/** A caller's page: their record, call by call. No score until there is enough to score. */
export function callerPage(env, d) {
  const n = tally(d.calls)
  const checked = n.held + n.broke
  const record = checked
    ? `<b>${n.held} of ${checked}</b> checkable calls held up.`
    : 'No checkable call has come back yet.'
  const tokens = [...new Map(d.calls.map((w) => [w.token, w])).values()]
  const facts = [['Calls', fmt(d.calls.length), ''], ['Held up', fmt(n.held), n.held ? 'good' : ''], ['Didn\u2019t hold', fmt(n.broke), n.broke ? 'bad' : ''], ['Watching now', fmt(n.open), '']]
  const desc = `${d.handle} on Qalibre: ${d.calls.length} calls on Robinhood Chain, ${n.held} held up, ${n.broke} didn\u2019t.`
  return shell(env, `${d.handle} \u00b7 Qalibre`, `<main class="tk">
  <div class="kicker m">Caller</div><h2>${esc(d.handle)}</h2>
  <p class="rec">${record} Every call below links to its receipt and the blocks it was checked at.</p>
  <div class="facts">${facts.map(([k, v, c]) => `<div><span>${esc(k)}</span><b class="${c}">${v}</b></div>`).join('')}</div>
  <div class="sec"><h3>Calls</h3><div class="list">${d.calls.map((w) => callRow(w, true)).join('')}</div></div>
  <div class="sec"><h3>Tokens called</h3><div class="list">${tokens.map((w) => `<a href="/t/${esc(w.token)}"><span><span class="sym">$${esc(w.symbol)}</span><span class="m">${esc(short(w.token))}</span></span><span class="m">${((n) => `${n} call${n === 1 ? '' : 's'}`)(d.calls.filter((c) => c.token === w.token).length)}</span></a>`).join('')}</div></div>
  <p class="m" style="font-size:12.5px;color:var(--mute);line-height:1.7">A call counts here when someone replies /remember to it. \u201cOn record\u201d calls, where the chain can\u2019t settle the claim, are listed but not counted as held or broken.</p>
</main>`, desc)
}

/** A creator's page: every token tied to the wallet and what was promised about them. */
export function creatorPage(env, d) {
  const n = tally(d.calls)
  const dev = d.calls.filter((w) => w.kind === 'dev' && w.status === 'done')
  const kept = dev.filter((w) => w.verdict === 'held').length
  const broken = dev.filter((w) => w.verdict === 'broke').length
  const facts = [['Tokens from this wallet', fmt(d.count), d.count > 3 ? 'bad' : ''], ['Calls on them', fmt(d.calls.length), ''], ['\u201cDev won\u2019t sell\u201d kept', dev.length ? `${kept} of ${kept + broken}` : '\u2013', broken ? 'bad' : ''], ['Didn\u2019t hold', fmt(n.broke), n.broke ? 'bad' : '']]
  const how = d.source === 'pons' ? 'Launched through Pons, which records the creator on chain.' : 'This wallet is the owner() of these contracts. That is often the deployer, but it can be a launchpad or a multisig.'
  const desc = `Creator ${short(d.address)} on Qalibre: ${d.count} tokens, ${d.calls.length} calls, ${n.broke} didn\u2019t hold.`
  return shell(env, `Creator ${short(d.address)} \u00b7 Qalibre`, `<main class="tk">
  <div class="kicker m">Creator</div><h2 class="m" style="font-size:clamp(28px,4.4vw,52px);letter-spacing:-1.5px;font-weight:500">${esc(short(d.address))}</h2>
  <div class="ad m">${esc(d.address)}</div>
  <p class="rec">${how}${d.reused?.n > 1 ? ` <b>It used the ticker $${esc(d.reused.symbol)} ${d.reused.n} times.</b>` : ''}</p>
  <div class="facts">${facts.map(([k, v, c]) => `<div><span>${esc(k)}</span><b class="${c}">${v}</b></div>`).join('')}</div>
  <div class="sec"><h3>Tokens</h3><div class="list">${d.tokens.map((t) => `<a href="/t/${esc(t.address)}"><span><span class="sym">$${esc(clip(t.symbol || '?', 16))}</span><span class="m">${esc(clip(t.name || '', 30))}</span></span><span class="m">${d.per[t.address] ? `${d.per[t.address]} call${d.per[t.address] === 1 ? '' : 's'} \u00b7 ` : ''}blk ${fmt(t.first_block)}</span></a>`).join('')}</div>${d.count > d.tokens.length ? `<p class="m" style="margin-top:10px;font-size:13px;color:var(--mute)">Newest ${d.tokens.length} of ${fmt(d.count)}.</p>` : ''}</div>
  ${d.calls.length ? `<div class="sec"><h3>What was said about them</h3><div class="list">${d.calls.map((w) => callRow(w, true)).join('')}</div></div>` : ''}
</main>`, desc)
}
