// qalibre.app pages: paste a call from X, its receipt, The Roll, and a page for every caller, token and creator.
// One stylesheet, no build step.
import { judge, VERDICT } from './verdict.js'

import { bot, botMark, BOT_CSS } from './mascot.js'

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
export const who = (caller, src = 'x') => (src === 'x' && /^@\w{1,15}$/.test(caller || '') ? `<a class="ul" href="/${esc(caller)}">${esc(caller)}</a>` : esc(caller))
const tagOf = (w) => [w.status === 'done' ? w.verdict : w.status, w.status === 'done' ? VERDICT[w.verdict] : w.status === 'failed' ? 'NOT CHECKED' : 'WATCHING']
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const ago = (t) => {
  const s = Math.floor(Date.now() / 1000) - t
  return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`
}

const CSS = `
:root{--bg:#F6F4EF;--paper:#FFFFFF;--ink:#0B0D10;--ink2:#444951;--mute:#7C8189;--soft:#EEEBE4;--teal:#0E7C66;--led:#9AD8FF;--red:#D8432B;--ledr:#FF5A3C;
 --sh:0 1px 2px rgba(11,13,16,.04),0 8px 24px -12px rgba(11,13,16,.14);--sh2:0 2px 6px rgba(11,13,16,.05),0 28px 56px -24px rgba(11,13,16,.26)}
*{margin:0;box-sizing:border-box}
html{background:var(--bg);overflow-x:clip;scroll-behavior:smooth}
body{font-family:'Geist',system-ui,-apple-system,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;min-height:100vh;overflow-x:clip}
.m{font-family:'Geist Mono',ui-monospace,monospace}
a{color:inherit;text-decoration:none}
::selection{background:rgba(154,216,255,.35)}
.wrap{max-width:1180px;margin:0 auto;padding:0 clamp(20px,5vw,48px)}
/* nav */
.nav{position:sticky;top:0;z-index:50;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:18px clamp(20px,5vw,48px);transition:background .3s}
.nav.stuck{background:rgba(246,244,239,.82);-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6)}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:20px;letter-spacing:-.03em;color:var(--ink)}
.mini{width:34px;height:24px;border-radius:9px;background:linear-gradient(#FBF8F1,#E2D9C8);box-shadow:inset 0 1px 0 #fff,0 2px 4px rgba(60,45,25,.25);display:flex;align-items:center;justify-content:center}
.mini b{width:22px;height:11px;border-radius:5px;background:#0D1112;display:flex;gap:4px;align-items:center;justify-content:center}
.mini b i{width:5px;height:2.5px;border-radius:2px;background:var(--led);box-shadow:0 0 3px var(--led)}
.links{display:flex;gap:34px;align-items:center;font-size:15px;color:var(--ink2)}
.links a{transition:color .2s}.links a:hover,.links a.on{color:var(--ink)}
.cta{display:inline-flex;align-items:center;background:var(--ink);color:#fff!important;padding:11px 20px;border-radius:999px;font-weight:500;font-size:15px;white-space:nowrap;border:0;font-family:inherit;cursor:pointer;transition:transform .2s cubic-bezier(.2,.8,.2,1),box-shadow .2s}
.cta:hover{transform:translateY(-1px);box-shadow:0 10px 22px -10px rgba(11,13,16,.6)}
.ghost{display:inline-flex;align-items:center;padding:11px 20px;border-radius:999px;background:var(--paper);box-shadow:var(--sh);font:inherit;font-weight:500;font-size:15px;color:var(--ink);border:0;cursor:pointer;white-space:nowrap;transition:transform .2s,box-shadow .2s}
.ghost:hover{transform:translateY(-1px);box-shadow:var(--sh2)}
.arrow:after{content:'→';margin-left:8px;transition:transform .2s}.arrow:hover:after{transform:translateX(3px)}
/* hero */
.hero{position:relative;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:40px;max-width:1280px;margin:0 auto;padding:20px clamp(20px,5vw,48px) 40px;min-height:calc(100vh - 80px)}
.hero:before{content:'';position:absolute;z-index:-1;left:40%;right:-10%;top:-140px;height:980px;pointer-events:none;filter:blur(20px);
 background:radial-gradient(38% 42% at 55% 34%,rgba(154,216,255,.30),transparent 70%),radial-gradient(30% 36% at 85% 60%,rgba(255,176,128,.26),transparent 72%),radial-gradient(34% 34% at 35% 70%,rgba(130,160,255,.16),transparent 72%)}
.lede{padding-top:70px;min-width:0}
.eyebrow{display:inline-flex;align-items:center;gap:10px;font-size:14px;font-weight:500;color:var(--ink2);background:rgba(255,255,255,.75);padding:8px 16px 8px 12px;border-radius:999px;box-shadow:var(--sh)}
.eyebrow i{width:8px;height:8px;border-radius:50%;background:var(--teal);box-shadow:0 0 0 4px rgba(14,124,102,.14);animation:live 2.2s infinite}
@keyframes live{50%{box-shadow:0 0 0 7px rgba(14,124,102,0)}}
h1{font-size:clamp(56px,7.4vw,112px);line-height:.95;letter-spacing:-.05em;font-weight:600;margin-top:30px}
h1 em{font-style:normal;background:linear-gradient(100deg,#0B6E5A 10%,#17B48C 55%,#0E7C66 90%);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{max-width:520px;font-size:20px;line-height:1.55;color:var(--ink2);margin-top:28px}
.paste{display:flex;gap:8px;margin-top:38px;max-width:580px;padding:6px;background:var(--paper);border-radius:14px;box-shadow:0 1px 2px rgba(17,18,20,.06),0 0 0 1px rgba(17,18,20,.06);transition:box-shadow .25s}
.paste:focus-within{box-shadow:0 0 0 4px rgba(14,124,102,.16),var(--sh2)}
.paste input{flex:1;min-width:0;font:inherit;font-size:16px;padding:13px 18px;border:0;background:transparent;color:var(--ink);outline:none}
.paste input::placeholder{color:#9A9EA5}
.paste button{font:inherit;font-weight:500;font-size:15px;border:0;border-radius:10px;padding:0 24px;background:var(--ink);color:#fff;cursor:pointer;white-space:nowrap;transition:transform .2s,background .2s}
.paste button:hover{background:#20252C}.paste button:active{transform:scale(.98)}
.paste button[disabled]{background:var(--teal);cursor:wait}
.assure{list-style:none;padding:0 0 0 12px;display:flex;gap:26px;flex-wrap:wrap;margin-top:22px;font-size:14px;color:var(--ink2)}
.assure li{display:flex;align-items:center;gap:8px}
.assure li:before,.ticks li:before{content:'';flex:none;width:18px;height:18px;border-radius:50%;background:rgba(14,124,102,.12) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230E7C66' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") no-repeat center/10px}
.stage{position:relative;min-height:780px}
.glow{position:absolute;left:50%;top:-40px;width:min(720px,100vw);height:720px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(255,255,255,.7),rgba(255,255,255,0))}
/* the printer */
.pr{position:absolute;left:50%;top:0;width:470px;height:300px;margin-left:-235px;z-index:3}
.feet{position:absolute;left:70px;right:70px;bottom:-8px;height:20px;display:flex;justify-content:space-between}
.feet i{width:64px;height:20px;border-radius:0 0 12px 12px;background:linear-gradient(#2A2C30,#141518)}
.body{position:absolute;inset:0;border-radius:96px;background:radial-gradient(120% 70% at 30% 0%,rgba(255,255,255,.9),rgba(255,255,255,0) 60%),linear-gradient(180deg,#FBF8F1 0%,#EFE8DA 52%,#DCD2BF 100%);
 box-shadow:inset 0 3px 0 rgba(255,255,255,.95),inset 0 -14px 26px rgba(120,96,60,.2),inset 14px 0 22px rgba(255,255,255,.45),inset -16px 0 26px rgba(120,96,60,.12),0 30px 50px -18px rgba(60,45,25,.4);animation:buzz 6s infinite}
.grille{position:absolute;left:62px;top:40px;display:flex;gap:6px}
.grille i{width:26px;height:5px;border-radius:3px;background:linear-gradient(#CFC5B2,#E2D9C7);box-shadow:inset 0 1px 1px rgba(90,70,40,.35),0 1px 0 #fff}
.btn{position:absolute;right:58px;top:30px;width:32px;height:32px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#3FC7A4,var(--teal) 55%,#075646);box-shadow:inset 0 -2px 3px rgba(0,0,0,.25),0 2px 0 rgba(255,255,255,.9),0 3px 6px rgba(7,86,70,.4)}
.screen{position:absolute;left:84px;top:62px;width:302px;height:132px;border-radius:52px;background:radial-gradient(90% 90% at 50% 20%,#1B2826,#080B0C 70%);box-shadow:inset 0 6px 14px rgba(0,0,0,.75),inset 0 -2px 4px rgba(255,255,255,.06),0 2px 0 rgba(255,255,255,.95),0 -1px 0 rgba(120,96,60,.35);overflow:hidden}
.screen:before{content:'';position:absolute;inset:0;background:radial-gradient(circle,rgba(255,255,255,.05) 1px,transparent 1.4px) 0 0/6px 6px}
.screen:after{content:'';position:absolute;left:-20%;top:-60%;width:90%;height:120%;background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,0) 55%);transform:rotate(-8deg)}
.eyes{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:58px}
.eye{width:54px;height:18px;border-radius:9px;background:var(--led);box-shadow:0 0 10px rgba(154,216,255,.9),0 0 28px rgba(154,216,255,.45);animation:blink 6s infinite,mood 6s infinite}
.slot{position:absolute;left:78px;right:78px;top:236px;height:16px;border-radius:8px;background:linear-gradient(#050607,#24262A);box-shadow:inset 0 3px 5px rgba(0,0,0,.9),0 1.5px 0 rgba(255,255,255,.9)}
.shadow{position:absolute;left:50%;top:278px;width:410px;margin-left:-205px;height:40px;border-radius:50%;background:radial-gradient(closest-side,rgba(60,45,25,.3),rgba(60,45,25,0))}
.feed{position:absolute;left:50%;top:244px;width:300px;margin-left:-150px;height:620px;overflow:hidden;z-index:4}
.paper{position:absolute;left:0;right:0;top:0;animation:feed 6s infinite}
/* the slip */
.slip{position:relative;margin:0 4px;background:#fff;padding:26px 24px 36px;font-family:'Geist Mono',monospace;font-size:12.5px;color:#545962;box-shadow:0 24px 40px -18px rgba(40,30,15,.35),inset 0 14px 14px -10px rgba(40,30,15,.12);
 -webkit-mask:linear-gradient(#000,#000) top/100% calc(100% - 9px) no-repeat,conic-gradient(from 135deg at 50% 100%,#000 90deg,#0000 0) bottom/16px 9px repeat-x;mask:linear-gradient(#000,#000) top/100% calc(100% - 9px) no-repeat,conic-gradient(from 135deg at 50% 100%,#000 90deg,#0000 0) bottom/16px 9px repeat-x}
.c{text-align:center;letter-spacing:1.4px;font-size:10.5px;color:#8A8F97;text-transform:uppercase}
.c b{display:block;font-family:'Geist',sans-serif;font-weight:700;font-size:23px;letter-spacing:-.04em;color:var(--ink);margin:4px 0 2px;text-transform:none}
.c.f{margin-top:20px;text-transform:none;letter-spacing:.2px}
.who2{margin-top:20px}
.kv{display:flex;justify-content:space-between;gap:12px;padding:3px 0}
.kv span{white-space:nowrap;color:#8A8F97}
.kv b{font-weight:500;color:var(--ink);text-align:right}.kv b.bad{color:var(--red)}.kv b.good{color:var(--teal)}
.claim{font-family:'Geist',sans-serif;font-weight:600;font-size:21px;letter-spacing:-.03em;color:var(--ink);margin:14px 0 4px;line-height:1.18;word-break:break-word}
.mid{display:block;width:max-content;margin:16px auto 12px;padding:5px 11px;border-radius:999px;background:#F3F1EC;font-size:10px;letter-spacing:1.4px;color:#7A7F87;text-transform:uppercase}
.stamp{position:relative;margin:20px auto 4px;width:max-content;padding:6px 18px;text-align:center;border:3px solid var(--red);border-radius:9px;color:var(--red);font-family:'Geist',sans-serif;font-weight:800;font-size:24px;letter-spacing:1.2px;transform:rotate(-6deg)}
.stamp.held{color:var(--teal);border-color:var(--teal)}.stamp.recorded{color:#5F584B;border-color:#5F584B}
.hero .stamp{animation:stamp 6s infinite}
.cp{margin-top:12px;padding:9px 11px;background:#E8F4EF;color:#0B5747;border-radius:8px;font-size:11.5px;line-height:1.45}
@keyframes feed{0%,8%{transform:translateY(-100%)}55%,100%{transform:translateY(0)}}
@keyframes buzz{0%,8%,55%,100%{transform:none}10%,18%,26%,34%,42%,50%{transform:translateY(-.6px)}14%,22%,30%,38%,46%,53%{transform:translateY(.6px)}}
@keyframes stamp{0%,58%{opacity:0;transform:rotate(-6deg) scale(1.9)}61%{opacity:1;transform:rotate(-6deg) scale(.96)}63%,100%{opacity:1;transform:rotate(-6deg) scale(1)}}
@keyframes mood{0%,60%{background:var(--led);box-shadow:0 0 10px rgba(154,216,255,.9),0 0 28px rgba(154,216,255,.45)}62%,96%{background:var(--vled,var(--ledr));box-shadow:0 0 10px var(--vled,var(--ledr)),0 0 30px var(--vled,var(--ledr))}}
@keyframes blink{0%,3%,6%,80%,83%,100%{transform:scaleY(1)}4.5%,81.5%{transform:scaleY(.15)}}
/* sections */
.block{padding:140px 0 0}
.kicker{font-size:15px;font-weight:500;color:var(--teal);margin-bottom:16px}
h2{font-size:clamp(38px,4.6vw,62px);font-weight:600;letter-spacing:-.045em;line-height:1.02}
.lead{font-size:19px;line-height:1.6;color:var(--ink2);margin-top:20px;max-width:560px}
.sh{display:flex;justify-content:space-between;align-items:end;gap:24px;margin-bottom:44px;flex-wrap:wrap}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:72px;align-items:center}
.ticks{list-style:none;padding:0;margin-top:36px;display:grid;gap:22px}
.ticks li{display:flex;gap:14px;font-size:17px;line-height:1.55;color:var(--ink2)}
.ticks li:before{width:26px;height:26px;background-size:13px;margin-top:1px}
.ticks b{color:var(--ink);font-weight:600}
.more{margin-top:36px}
/* the thread */
.thread{position:relative;background:var(--paper);border-radius:28px;padding:30px;box-shadow:var(--sh2)}
.thread:before{content:'';position:absolute;inset:-50px -30px;z-index:-1;filter:blur(12px);background:radial-gradient(50% 50% at 70% 40%,rgba(154,216,255,.24),transparent 70%),radial-gradient(40% 40% at 20% 80%,rgba(255,176,128,.22),transparent 70%)}
.xp{display:grid;grid-template-columns:44px minmax(0,1fr);gap:14px}
.xp+.xp{margin-top:28px}
.av{width:44px;height:44px;border-radius:50%}
.a1{background:linear-gradient(135deg,#FFB27A,#F2643D)}.a2{background:linear-gradient(135deg,#5FE6C4,#0E7C66)}
.xn{display:flex;gap:6px;align-items:baseline;font-size:15px;flex-wrap:wrap}.xn span{color:var(--mute);font-size:14px}
.xp p{font-size:17px;line-height:1.45;margin-top:4px}
.lc{margin-top:14px;border-radius:18px;overflow:hidden;background:var(--bg);display:grid;grid-template-columns:160px minmax(0,1fr)}
.lcs{display:flex;align-items:center;justify-content:center;background:#fff;padding:18px}
.lcs .stamp{font-size:15px;padding:4px 10px;margin:0;border-width:2.5px}
.lct{padding:16px 18px;display:flex;flex-direction:column;gap:5px;font-size:14px;line-height:1.45;color:var(--ink2)}
.lct b{color:var(--ink);font-size:15px;font-weight:600}.lct em{font-style:normal;color:var(--mute);font-size:13px}
/* dark */
.dark{margin:140px clamp(12px,2vw,24px) 0;border-radius:32px;background:#0C0F12;color:#F4F2EE;padding:110px 0;position:relative;overflow:hidden}
.dark:before{content:'';position:absolute;inset:0;pointer-events:none;background:radial-gradient(50% 60% at 85% 0%,rgba(154,216,255,.18),transparent 70%),radial-gradient(40% 50% at 0% 100%,rgba(130,160,255,.12),transparent 70%)}
.dark .kicker{color:var(--led)}
.dark h2{font-size:clamp(42px,5.4vw,76px);position:relative}
.trio{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:64px;position:relative}
.trio div{background:rgba(255,255,255,.05);border-radius:22px;padding:30px 28px}
.trio b{display:block;font-size:20px;font-weight:600;letter-spacing:-.02em}
.trio p{font-size:16px;line-height:1.6;color:#A9AEB5;margin-top:10px}
/* cards */
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.it{display:block;background:var(--paper);border-radius:20px;padding:22px 22px 20px;box-shadow:var(--sh);transition:transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .25s}
.it:hover{transform:translateY(-3px);box-shadow:var(--sh2)}
.it .h{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--mute)}
.it .cl{font-size:19px;font-weight:600;letter-spacing:-.02em;line-height:1.3;margin:14px 0;word-break:break-word}
.it .v{font-size:14px;color:var(--ink2)}
.tag{white-space:nowrap;font-weight:600;font-size:12px;letter-spacing:.3px;padding:5px 10px;border-radius:999px;background:var(--soft);color:var(--mute)}
.tag.broke{background:rgba(216,67,43,.1);color:var(--red)}.tag.held{background:rgba(14,124,102,.1);color:var(--teal)}
.roll{max-width:660px;margin:36px auto 0;display:grid;gap:12px}
.rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}
.rules div{background:var(--paper);border-radius:22px;padding:28px 26px;box-shadow:var(--sh)}
.rules b{display:block;font-size:19px;font-weight:600;letter-spacing:-.02em}
.rules p{font-size:15.5px;line-height:1.6;color:var(--ink2);margin-top:10px}
/* closing */
.end{padding:150px 0 20px;text-align:center}
.end h2{font-size:clamp(42px,5.6vw,80px)}
.end .lead{margin:18px auto 0}
.end .paste{margin:40px auto 0}
.look{display:flex;gap:6px;margin:16px auto 0;max-width:470px;padding:5px;border-radius:999px;background:var(--soft)}
.look input{flex:1;min-width:0;font:inherit;font-size:14px;padding:10px 16px;border:0;background:transparent;color:var(--ink);outline:none}
.look button{font:inherit;font-weight:500;font-size:14px;border:0;border-radius:999px;padding:0 18px;background:var(--paper);color:var(--ink);cursor:pointer;box-shadow:0 1px 3px rgba(11,13,16,.1)}
.tg{font-size:15px;color:var(--mute);margin-top:30px}.tg a{color:var(--ink);font-weight:500}
/* inner pages */
.ph1{max-width:820px;margin:0 auto;padding:70px clamp(20px,5vw,48px) 0;text-align:center}
.ph1 h1{font-size:clamp(48px,6.4vw,88px);margin-top:0}
.ph1 .lead{margin:22px auto 0}
.faq{max-width:780px;margin:64px auto 0;padding:0 clamp(20px,5vw,48px);display:grid;gap:10px}
.faq details{background:var(--paper);border-radius:18px;padding:22px 26px;box-shadow:var(--sh)}
.faq summary{cursor:pointer;font-weight:500;font-size:17.5px;letter-spacing:-.01em;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:20px}
.faq summary::-webkit-details-marker{display:none}
.faq summary:after{content:'';flex:none;width:14px;height:14px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230B0D10' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E") no-repeat center/contain;transition:transform .3s cubic-bezier(.2,.8,.2,1)}
.faq details[open] summary:after{transform:rotate(45deg)}
.faq details p{font-size:16px;line-height:1.65;color:var(--ink2);margin-top:12px;max-width:640px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:64px}
.steps div{background:var(--paper);border-radius:22px;padding:30px 28px;box-shadow:var(--sh)}
.steps b{display:block;font-size:20px;font-weight:600;letter-spacing:-.02em;margin-top:22px}
.steps p{font-size:16px;line-height:1.6;color:var(--ink2);margin-top:10px}
.ic{width:44px;height:44px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:rgba(14,124,102,.1)}
.ic svg{width:22px;height:22px;stroke:var(--teal);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
/* footer */
.foot{margin-top:130px;padding:70px 0 50px}
.fi{display:grid;grid-template-columns:1.6fr 1fr 1fr;gap:40px}
.fi p{font-size:15px;line-height:1.6;color:var(--mute);margin-top:16px;max-width:340px}
.fi>div>b{display:block;font-size:14px;color:var(--ink);font-weight:600;margin-bottom:12px}
.tk>.sec:first-of-type{margin-top:36px}
.fi a:not(.brand){display:block;font-size:15px;padding:5px 0;color:var(--ink2);transition:color .2s}.fi a:not(.brand):hover{color:var(--ink)}
.fb{margin-top:60px;font-size:13.5px;color:var(--mute);display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}
/* receipt, lists, people */
.page{max-width:1120px;margin:0 auto;padding:30px clamp(20px,5vw,48px) 0}
.rp{display:grid;grid-template-columns:360px minmax(0,1fr);gap:64px;align-items:start;margin-top:20px}
.rp h2{font-size:clamp(44px,5.4vw,72px);line-height:.95;letter-spacing:-.05em}
.rp h2.broke{color:var(--red)}.rp h2.held{color:var(--teal)}
.rp p{font-size:18px;line-height:1.6;color:var(--ink2);margin-top:18px;max-width:540px}
.actions{display:flex;gap:10px;margin-top:30px;flex-wrap:wrap}
.post{background:var(--paper);border-radius:20px;padding:20px 22px;margin-top:26px;max-width:540px;box-shadow:var(--sh)}
.post .ph{font-size:15px}.post .ph span{color:var(--mute);margin-left:6px;font-size:14px}
.post p{font-size:16.5px!important;color:var(--ink)!important;margin-top:8px!important;white-space:pre-line;word-break:break-word;line-height:1.5!important}
.post a{display:inline-block;font-size:13px;color:var(--mute);margin-top:12px}
h3.sm{font-size:16px;font-weight:600;color:var(--ink);margin-top:48px;letter-spacing:-.01em}
.jd{font-size:16px!important;margin-top:8px!important}
.proof{font-size:13px!important;color:var(--mute)!important;margin-top:12px!important;line-height:1.7!important}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:34px}
.chips a{padding:9px 16px;border-radius:999px;background:var(--soft);font-size:14px;color:var(--ink2);transition:background .2s,color .2s}.chips a:hover{background:#E5E1D7;color:var(--ink)}
.tl{list-style:none;padding:0;margin:16px 0 0;max-width:540px;display:grid;gap:16px}
.tl li{position:relative;padding-left:26px;font-size:16px;line-height:1.5;color:var(--ink)}
.tl li:before{content:'';position:absolute;left:2px;top:7px;width:10px;height:10px;border-radius:50%;background:#CFCBC2}
.tl li.lock:before{background:var(--ink)}.tl li.alarm:before,.tl li.broke:before{background:var(--red)}.tl li.held:before{background:var(--teal)}.tl li.due:before{background:transparent;box-shadow:inset 0 0 0 2px var(--mute)}
.tl span{display:block;font-size:13px;color:var(--mute);margin-bottom:1px}
.follow{font:inherit;font-weight:500;font-size:15px;cursor:pointer;padding:11px 18px 11px 42px;border-radius:999px;border:0;background:var(--paper) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%230B0D10' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9'/%3E%3Cpath d='M10.3 21a1.94 1.94 0 0 0 3.4 0'/%3E%3C/svg%3E") no-repeat 17px 50%;box-shadow:var(--sh);color:var(--ink);transition:box-shadow .2s}
.follow:hover{box-shadow:var(--sh2)}
.follow.on{background-color:var(--ink);color:#fff;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E")}
.follow[disabled]{opacity:.6;cursor:wait}
.fw{margin-top:18px}.note{font-size:14px;color:var(--mute);margin-top:10px;max-width:520px;line-height:1.5}
.pick{all:unset;box-sizing:border-box;cursor:pointer;width:100%;display:flex;justify-content:space-between;gap:16px;padding:16px 20px;background:var(--paper);border-radius:14px;box-shadow:var(--sh);font-size:15px;transition:box-shadow .2s}
.pick:hover{box-shadow:var(--sh2)}
.list,.board{display:grid;gap:8px}
.list a,.list div.r{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 20px;background:var(--paper);border-radius:14px;box-shadow:var(--sh);font-size:15px;transition:transform .2s,box-shadow .2s}
.list a:hover,.board a:hover{transform:translateY(-1px);box-shadow:var(--sh2)}
.list .m{font-size:13px;color:var(--mute)}.list .me{font-weight:600}.list .sym{font-weight:600;margin-right:8px}
.board a{display:grid;grid-template-columns:30px minmax(0,1fr) 90px 130px 60px;gap:14px;align-items:center;padding:16px 20px;background:var(--paper);border-radius:14px;box-shadow:var(--sh);font-size:15px;transition:transform .2s,box-shadow .2s}
.board .rk{color:var(--mute);font-size:14px}.board .hd{font-weight:600;font-size:16px;overflow:hidden;text-overflow:ellipsis}
.board .m{font-size:13px;color:var(--mute)}.board .pct{text-align:right;font-weight:600;font-size:18px}
.board .pct.good{color:var(--teal)}.board .pct.bad{color:var(--red)}
.tk{max-width:1060px;margin:0 auto;padding:40px clamp(20px,5vw,48px) 0}
.tk h2{font-size:clamp(48px,7vw,88px);letter-spacing:-.05em;line-height:1}
.tk .nm{color:var(--mute);font-size:19px;margin-top:10px}
.tk .ad{font-size:13px;color:var(--mute);margin-top:16px;word-break:break-all;line-height:1.6}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:24px;margin:36px 0 56px}
.facts div{padding:0}
.facts span{display:block;font-size:13.5px;color:var(--mute);margin-bottom:8px}
.facts b{font-size:26px;font-weight:600;letter-spacing:-.03em}
.facts b.bad{color:var(--red)}.facts b.good{color:var(--teal)}
.tk h3{font-size:22px;font-weight:600;letter-spacing:-.02em;margin:0 0 16px}
.tk .sec{margin-bottom:56px}
.pfh{display:flex;align-items:center;gap:18px}.pfh .cav{width:72px;height:72px;font-size:28px}
.pfh h2{font-size:clamp(32px,5vw,56px);letter-spacing:-.04em;line-height:1.05;overflow-wrap:anywhere}
.pfh a{display:inline-block;margin-top:6px;font-size:15px;color:var(--mute)}.pfh a:hover{color:var(--ink)}
.pfh+.fw{margin-top:22px}
.rc-ai{color:var(--ink2);margin-bottom:10px}

/* Inner pages: plain type on paper. The green frame is kept for the home page. */
.qph{padding:clamp(48px,7vw,96px) 0 0}
.qph-in{max-width:1160px;margin:0 auto;padding:0 20px;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:40px;align-items:end}.qph-in.solo{grid-template-columns:minmax(0,1fr)}
.qph-k{font-size:15px;font-weight:600;color:var(--green);margin-bottom:16px}
.qph h1{font-size:clamp(40px,5vw,68px);font-weight:600;letter-spacing:-.045em;line-height:1.02;color:var(--ink);max-width:860px}
.qph-s{margin-top:18px;font-size:18px;line-height:1.55;color:var(--ink2);max-width:580px}
.qph .seg{background:rgba(23,32,27,.06);justify-self:end}.qph .seg a{color:var(--ink2)}.qph .seg a.on{background:#fff;color:var(--ink)}
.qph .find{background:#fff;justify-self:end}
@media (max-width:700px){.qph{padding:36px 0 0}.qph-in{grid-template-columns:minmax(0,1fr);gap:26px}.qph h1{font-size:40px}.qph-s{font-size:16.5px;margin-top:14px}.qph .seg,.qph .find{justify-self:stretch;max-width:none}}
/* Sign in: one centred column, like the best sign-in pages. */
body:has(.sx) .foot{display:none}
.sx{min-height:calc(100svh - 80px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 20px 28px;text-align:center}
.sx-in{width:100%;max-width:380px;margin:auto 0}
.sx-bot{display:flex;justify-content:center;margin-bottom:22px}
.sx h1{font-size:clamp(30px,3.4vw,38px);font-weight:600;letter-spacing:-.04em;line-height:1.1}
.sx-sub{margin-top:12px;font-size:16.5px;line-height:1.55;color:var(--ink2)}
.sx .err{margin-top:16px}
.sx-ways{display:grid;gap:10px;margin-top:30px}
.sx .si-btn.alt{box-shadow:inset 0 0 0 1px rgba(23,32,27,.12)}
.sx-fine{margin-top:18px;font-size:13.5px;line-height:1.55;color:var(--mute)}
.sx-legal{margin-top:40px;font-size:13px;color:var(--mute)}.sx-legal a{color:var(--ink2);text-decoration:underline;text-underline-offset:3px}
/* Plain step numbers and FAQ signs, no tiles. */
.hw-n,.hwm .hw-n,.hw-steps li.on .hw-n{width:auto;height:auto;border-radius:0;background:none!important;font-family:'IBM Plex Mono',ui-monospace,monospace;font-weight:500;font-size:14px;color:var(--mute)!important;padding-top:3px}
.hw-steps li.on .hw-n,.hwm .hw-n{color:var(--green)!important}
.fq-list summary i,.fq-list details[open] summary i{background:none!important}.fq-list details[open] summary i:before,.fq-list details[open] summary i:after{background:var(--ink)!important}
/* The example record: a real-looking profile, numbers not tiles. */
.cc-top .cav{width:48px;height:48px;font-size:20px;flex:none}.cc-top b{display:flex;align-items:center;gap:8px;font-size:17px}.cc-top .vf{margin-left:0;padding:3px 9px;font-size:12px}.cc-top small{display:block;font-size:14px;color:var(--mute);margin-top:2px}
.cc-stats div{background:none!important;padding:0!important;border-radius:0}.cc-stats{gap:24px;margin:22px 0 16px}
/* Empty pages on a phone: just the message. */
@media (max-width:700px){.ghost-b .gb{display:none}.ghost-b .gcard{position:static;transform:none;width:auto;background:none;box-shadow:none;padding:24px 0 8px;text-align:center}}
.bt,.sechead p,.qph-s{text-wrap:pretty}
.qhv{position:relative;width:340px;height:390px;justify-self:center}.qhv .fslip{display:block!important}
.qhv-s{left:50%;top:0;margin-left:-112px;--r:-4deg;--y:0px;animation:none;z-index:1}.qhv .kv b{color:var(--red)}
.qhv-b{position:absolute;left:50%;bottom:0;transform:translateX(-50%);z-index:2}
@media (max-width:700px){.qhv{width:340px;height:390px;margin:0 auto -66px;transform:scale(.83);transform-origin:50% 0}}
.qst{padding:clamp(56px,7vw,96px) 0 0}
.qst-l{list-style:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:40px;max-width:1160px}
.qst-l span{display:block;font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:14px;color:var(--green);margin-bottom:14px}
.qst-l b{display:block;font-size:19px;letter-spacing:-.02em;line-height:1.3}
.qst-l p{margin-top:8px;font-size:16px;line-height:1.55;color:var(--ink2)}
@media (max-width:900px){.qst-l{grid-template-columns:repeat(2,minmax(0,1fr));gap:36px 28px}}
@media (max-width:560px){.qst{padding-top:44px}.qst-l{grid-template-columns:minmax(0,1fr);gap:26px}.qst-l li{display:grid;grid-template-columns:34px minmax(0,1fr)}.qst-l span{grid-row:span 2;margin:4px 0 0}.qst-l b{font-size:18px}.qst-l p{margin-top:4px}}
@media (max-width:560px){main .sechead,body .sechead{text-align:left;margin-left:0}body .sechead .bt,body .sechead p{margin-left:0}body .frame .hbot{z-index:2}body .frame svg.c1{width:44px;height:44px;left:calc(50% - 150px);bottom:128px;z-index:1;transform:rotate(-14deg);filter:drop-shadow(0 10px 14px rgba(0,0,0,.28))}body .frame svg.c2{width:34px;height:34px;left:calc(50% + 112px);bottom:66px;z-index:1;transform:rotate(12deg);filter:drop-shadow(0 8px 10px rgba(0,0,0,.25))}}
.qfq{padding:clamp(36px,5vw,64px) 0 0}
.qfq-l{max-width:760px}
.qfq-l details{border-top:1px solid #E8E3D9}.qfq-l details:last-child{border-bottom:1px solid #E8E3D9}
.qfq-l summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:20px;padding:20px 0;font-size:17px;font-weight:600;letter-spacing:-.015em}.qfq-l summary::-webkit-details-marker{display:none}
.qfq-l summary i{flex:none;position:relative;width:14px;height:14px}.qfq-l summary i:before,.qfq-l summary i:after{content:'';position:absolute;left:0;top:6px;width:14px;height:2px;border-radius:2px;background:var(--ink);transition:transform .25s}.qfq-l summary i:after{transform:rotate(90deg)}.qfq-l details[open] summary i:after{transform:rotate(0)}
.qfq-l details p{padding:0 40px 22px 0;font-size:16px;line-height:1.6;color:var(--ink2)}
.qfq-end{margin-top:32px;font-size:15.5px;color:var(--ink2)}.qfq-end a{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
@media (max-width:560px){.qfq{padding-top:28px}.qfq-l summary{padding:17px 0;font-size:16.5px}.qfq-l details p{padding-right:0;font-size:15.5px}}
.rcp .rc-links{gap:6px 22px}.rcp .rc-links a{padding:0;background:none!important;border-radius:0;font-size:15px;color:var(--ink);text-decoration:underline;text-decoration-color:rgba(23,32,27,.3);text-underline-offset:4px}
@media (max-width:700px){.qph+section{padding-top:40px!important}body .rc-stage{background:none;padding:8px 0 4px;border-radius:0}body .rc-stage .slip{box-shadow:0 24px 48px -20px rgba(16,24,40,.35)}.rc-act.sm{margin-top:10px}}
.pf-none{margin:36px 0 8px;font-size:17px;line-height:1.6;color:var(--ink2);max-width:560px}
.rgh{background:#fff;border-radius:22px;padding:24px;display:flex;flex-direction:column;gap:12px;min-height:170px}
.rgh>i,.rgh span i{display:block;height:12px;border-radius:6px;background:#ECE8DF}.rgh>i:first-child{align-self:flex-end;height:20px}
.rgh span{display:flex;align-items:center;gap:10px;margin-top:auto}.rgh span b{width:32px;height:32px;border-radius:50%;background:#E3DED3}
.rg-none{margin-top:28px;font-size:17px;color:var(--ink2)}.rg-none a{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
.ft{max-width:1160px}
.foot{padding-top:clamp(72px,9vw,120px)!important}
.ft-top{display:flex;justify-content:space-between;gap:48px}
.ft-brand{max-width:300px}.ft-brand .brand{display:inline-flex;align-items:center;gap:10px;font-weight:600;font-size:18px;color:var(--ink)}
.ft-brand p{margin-top:12px;font-size:14.5px;line-height:1.55;color:var(--ink2)}.ft-brand .fmail{margin:14px 0 0 -10px}
.ft-cols{display:grid;grid-template-columns:repeat(3,auto);gap:72px}
.ft-cols div{display:flex;flex-direction:column;gap:10px}.ft-cols b{font-size:13px;font-weight:600;color:var(--ink);margin-bottom:4px}
.ft-cols a{font-size:14.5px;color:var(--ink2)}.ft-cols a:hover{color:var(--ink)}
.ft-base{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:56px;font-size:13px;color:var(--mute)}
@media (max-width:900px){.ft-top{flex-direction:column;gap:36px}.ft-cols{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.ft-cols a{font-size:15px;padding:3px 0}.ft-base{flex-direction:column;gap:6px;margin-top:40px}}
.lg{max-width:720px;margin:0 auto;padding:56px clamp(20px,5vw,32px) 24px}
.lg .pk{color:var(--green);font-weight:600;font-size:15px;margin-bottom:14px}
.lg h1{font-size:clamp(40px,5vw,60px);letter-spacing:-.045em;line-height:1.02}
.lg-sub{font-size:19px;line-height:1.55;color:var(--ink2);margin-top:16px}
.lg-date{font-size:14px;color:var(--mute);margin-top:10px}
.lg h2{font-size:20px;letter-spacing:-.02em;margin:44px 0 10px}
.lg p:not(.pk):not(.lg-sub):not(.lg-date){font-size:16.5px;line-height:1.7;color:var(--ink2)}
.lg a{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
.si{max-width:1180px;margin:0 auto;padding:40px clamp(20px,5vw,48px) 24px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(40px,6vw,88px);align-items:center;min-height:calc(100vh - 240px)}
.si .pk{color:var(--green);font-weight:600;font-size:15px;margin-bottom:16px}
.si h1{font-size:clamp(38px,4.4vw,58px);letter-spacing:-.045em;line-height:1.03;max-width:560px}
.si-sub{font-size:18px;line-height:1.55;color:var(--ink2);margin-top:18px;max-width:460px}
.si .err{margin-top:18px}
.si-ways{display:grid;gap:10px;margin-top:34px;max-width:400px}
.si-btn{display:flex;align-items:center;justify-content:center;gap:10px;height:56px;border-radius:14px;border:0;background:var(--ink);color:#F3EFE6!important;font:inherit;font-weight:600;font-size:16px;cursor:pointer;transition:transform .2s,background .2s}
.si-btn:hover{background:#1E2B26}.si-btn:active{transform:scale(.98)}.si-btn:disabled{opacity:.7}
.si-btn svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.si-btn.alt{background:#fff;color:var(--ink)!important}.si-btn.alt:hover{background:#FBFAF7}.si-btn.alt svg{fill:currentColor;stroke:none;width:18px;height:18px}
.si-fine{font-size:14.5px;color:var(--ink2);margin-top:20px;max-width:400px;line-height:1.55}
.si-legal{font-size:13.5px;color:var(--mute);margin-top:12px;max-width:400px}.si-legal a{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
.si-stage{position:relative;height:540px;border-radius:32px;overflow:hidden;background:radial-gradient(70% 60% at 50% 0%,rgba(255,255,255,.12),transparent 70%),linear-gradient(180deg,#2F7BFF,#1450E6)}
.si .si-slip{--r:-5deg;--y:0px;left:50%;top:54px;margin-left:-112px;animation:none}
.si-bot{position:absolute;left:50%;bottom:36px;transform:translateX(-50%)}
@media (max-width:900px){.si{grid-template-columns:minmax(0,1fr);min-height:0;padding-top:28px}.si-art{display:none}.si-ways,.si-fine,.si-legal{max-width:none}}
.fmail{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;color:var(--ink2);transition:color .2s,background .2s}.fmail:hover{color:var(--ink);background:#E9E4D9}
.tk .sec{padding-top:0}
.list.cps{gap:0}.list.cps a{border-radius:0;box-shadow:none;padding:8px 0;background:none}
.facts.pst{grid-template-columns:repeat(4,minmax(0,1fr));gap:0;margin:32px 0 48px}
.facts.pst div{background:none;box-shadow:none;border-radius:0;padding:0}
@media (max-width:700px){
 .pfh{gap:14px}.pfh .cav{width:56px;height:56px;font-size:22px}
 .facts{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 16px;margin:28px 0 44px}.facts b{font-size:22px}
 .facts.pst{grid-template-columns:repeat(4,minmax(0,1fr));gap:0}.facts.pst div{padding:0}.facts.pst span{font-size:12.5px;margin-bottom:6px}
 .tk h3{font-size:20px}.tk .sec{margin-bottom:44px}
}

.rec{font-size:19px;color:var(--ink2);margin-top:16px;max-width:640px;line-height:1.55}.rec b{color:var(--ink)}
.small{font-size:13.5px;color:var(--mute);line-height:1.7;max-width:680px}
.ul{text-decoration:underline;text-decoration-color:rgba(11,13,16,.25);text-underline-offset:3px}
.empty{padding:44px 24px;text-align:center;font-size:16px;color:var(--mute);background:var(--paper);border-radius:18px;box-shadow:var(--sh)}
.rolltitle{text-align:center;margin-top:40px}.rolltitle h2{font-size:clamp(44px,6vw,76px);letter-spacing:-.05em}.rolltitle p{color:var(--ink2);margin-top:14px;font-size:18px;line-height:1.55}
.tabs{display:flex;justify-content:center;gap:4px;margin:30px auto 0;padding:5px;background:var(--soft);border-radius:999px;width:max-content;max-width:100%;flex-wrap:wrap}
.tabs a{padding:8px 16px;border-radius:999px;font-size:14px;color:var(--ink2);transition:background .2s}
.tabs a.on{background:var(--paper);color:var(--ink);box-shadow:0 1px 3px rgba(11,13,16,.1)}
@media (max-width:960px){.hero{grid-template-columns:1fr;min-height:0}.lede{padding-top:30px}.stage{min-height:760px;margin-top:10px}.pr{transform:scale(.8);transform-origin:top center}
 .two{grid-template-columns:1fr;gap:56px}.cards,.trio,.steps{grid-template-columns:1fr}.links a:not(.cta){display:none}.rp{grid-template-columns:1fr;gap:40px}
 .fi{grid-template-columns:1fr 1fr}.fi>div:first-child{grid-column:1/-1}.board a{grid-template-columns:24px minmax(0,1fr) 54px}.board a .m{display:none}
 .block{padding-top:96px}.dark{padding:80px 0;margin-top:100px}.end{padding-top:110px}.ph1{padding-top:40px}}
@media (max-width:600px){.paste{flex-direction:column;border-radius:24px}.paste input{padding:14px 16px}.paste button{padding:15px 18px;border-radius:18px}.lc{grid-template-columns:1fr}.thread{padding:22px}.assure{gap:16px}}
`

const SITE_JS = `
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* the paste: a printing screen with honest steps while the server reads the chain */
document.querySelectorAll('form.paste,form.line').forEach(f=>f.addEventListener('submit',()=>{const b=f.querySelector('button');b.disabled=true;b.textContent='Reading the chain…';
  const o=document.getElementById('printing');if(!o)return;o.hidden=false;const li=[...o.querySelectorAll('li')];let i=0;li[0].className='on';
  const t=setInterval(()=>{if(i<li.length-1){li[i].className='done';li[++i].className='on'}else clearInterval(t)},1700)}));
/* the block counter: polls the chain and ticks between polls at the measured rate */
(()=>{const els=[...document.querySelectorAll('[data-head]')];if(!els.length)return;let base=0,at=0,rate=8;
  const show=()=>{if(!base)return;const n=Math.floor(base+Math.min(rate*(performance.now()-at)/1000,rate*6));const s=n.toLocaleString('en-US');els.forEach(e=>e.textContent=s)};
  const poll=async()=>{try{const j=await (await fetch('/api/head')).json();const now=performance.now();if(base&&j.block>base){const r=(j.block-base)/((now-at)/1000);if(r>0&&r<60)rate=rate*.6+r*.4}if(j.block>=base){base=j.block;at=now}}catch(e){}};
  poll();setInterval(poll,4000);setInterval(show,still?1000:90)})();
/* the hero prints each example in turn; the printer's eyes take the verdict's colour */
(()=>{const p=document.getElementById('paper'),st=document.getElementById('stage'),tp=document.getElementById('ex');if(!p||!tp||still)return;
  const ex=[...tp.content.children],leds=st.dataset.leds.split(',');let i=0;
  p.addEventListener('animationiteration',()=>{i=(i+1)%ex.length;p.innerHTML=ex[i].innerHTML;st.style.setProperty('--vled',leds[i])})})();
/* sections rise into view; numbers count up */
(()=>{const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const el=e.target;el.classList.add('in');io.unobserve(el);
  el.querySelectorAll('[data-n]').forEach(b=>{const end=+b.dataset.n;if(still||!end)return;const t0=performance.now();const f=(t)=>{const k=Math.min(1,(t-t0)/1100),v=Math.round(end*(1-Math.pow(1-k,3)));b.textContent=v.toLocaleString('en-US');if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)})}),{rootMargin:'0px 0px -12% 0px'});
  document.querySelectorAll('[data-r]').forEach(el=>io.observe(el))})();
/* the story: scroll-linked, the call slides into the printer and the receipt feeds out */
(()=>{const sec=document.querySelector('.story');if(!sec)return;const st=sec.querySelector('.st'),stw=sec.querySelector('.stw'),x=sec.querySelector('.xcard'),caps=[...sec.querySelectorAll('.cap')],dots=[...sec.querySelectorAll('.dots i')];
  const fit=()=>{const mob=innerWidth<960;const sc=Math.min(1,(innerHeight-(mob?370:150))/860,stw.clientWidth/480);st.style.transform='scale('+sc+')';stw.style.height=(860*sc)+'px'};
  const cl=(v)=>v<0?0:v>1?1:v,seg=(p,a,b)=>cl((p-a)/(b-a)),ease=(t)=>1-Math.pow(1-t,3);let last=-1,q=0;
  const tick=()=>{q=0;const r=sec.getBoundingClientRect();const p=still?1:cl(-r.top/Math.max(1,r.height-innerHeight));if(Math.abs(p-last)<.0005)return;last=p;
    const a=ease(seg(p,.04,.3));x.style.transform='translateY('+(a*232)+'px) scale('+(1-a*.72)+')';x.style.opacity=String(1-seg(p,.22,.3));
    const k=ease(seg(p,.33,.8));st.style.setProperty('--k',k.toFixed(4));st.classList.toggle('run',k>0&&k<1);st.classList.toggle('done',p>.84);
    const i=p<.33?0:p<.68?1:2;caps.forEach((c,j)=>c.classList.toggle('on',j===i));dots.forEach((d,j)=>d.classList.toggle('on',j===i))};
  fit();tick();addEventListener('resize',()=>{fit();last=-1;tick()});addEventListener('scroll',()=>{if(!q)q=requestAnimationFrame(tick)},{passive:true})})();
/* the statement lights up word by word as it passes */
(()=>{const el=document.querySelector('.say p');if(!el)return;const ws=[...el.querySelectorAll('span')];let q=0;
  const tick=()=>{q=0;const r=el.getBoundingClientRect();const p=still?1:Math.min(1,Math.max(0,(innerHeight*.82-r.top)/(r.height+innerHeight*.35)));const n=Math.round(p*ws.length);ws.forEach((w,i)=>w.classList.toggle('on',i<n))};
  tick();addEventListener('scroll',()=>{if(!q)q=requestAnimationFrame(tick)},{passive:true})})();
/* pointer details, only for devices that really hover */
if(matchMedia('(hover: hover) and (pointer: fine)').matches&&!still){
  document.querySelectorAll('.it,.rules>div,.steps>div,.faq details,.list a,.board a,.facts div,.pick').forEach((el)=>{el.classList.add('spot');el.addEventListener('pointermove',(e)=>{const r=el.getBoundingClientRect();el.style.setProperty('--mx',(e.clientX-r.left)+'px');el.style.setProperty('--my',(e.clientY-r.top)+'px')})});
  document.querySelectorAll('[data-mag]').forEach((b)=>{b.addEventListener('pointermove',(e)=>{const r=b.getBoundingClientRect();b.classList.add('near');b.style.transform='translate('+((e.clientX-r.left-r.width/2)*.22)+'px,'+((e.clientY-r.top-r.height/2)*.3)+'px)'});
    b.addEventListener('pointerleave',()=>{b.classList.remove('near');b.style.transform=''})})}
/* the nav settles onto a frosted bar once the page scrolls */
(()=>{const n=document.querySelector('.nav');const f=()=>n.classList.toggle('stuck',scrollY>8);addEventListener('scroll',f,{passive:true});f()})();
`

const FOLLOW_JS = `
const say=(b,t,html)=>{let n=b.parentNode.querySelector('.note');if(!n){n=document.createElement('p');n.className='note';b.parentNode.append(n)}html?n.innerHTML=t:n.textContent=t};
const post=(u,d)=>fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)}).then(r=>r.json());
const toSignIn=()=>{location.href='/signin?next='+encodeURIComponent(location.pathname)};
const u8=(s)=>{const p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from([...r].map(c=>c.charCodeAt(0)))};
/* follow and save live on the account; signed-out visitors are sent to sign in first */
document.querySelectorAll('[data-kind]').forEach(b=>b.addEventListener('click',async()=>{if(b.dataset.auth!=='1')return toSignIn();
  const on=!b.classList.contains('on');b.disabled=true;
  try{const j=await post('/api/me/follow',{kind:b.dataset.kind,ref:b.dataset.ref,on});if(!j.ok)throw new Error(j.error);b.classList.toggle('on',on);if(b.dataset.off)b.textContent=on?b.dataset.on:b.dataset.off;
    if(on&&b.dataset.hint==='1'&&!(window.Notification&&Notification.permission==='granted'))say(b,'Added to your feed. <a class=ul href=/settings#notify>Turn on notifications</a> to hear about it the moment it happens.',1)}
  catch(e){say(b,e.message||'Something went wrong. Try again.')}finally{b.disabled=false}}));
document.querySelectorAll('[data-save]').forEach(b=>b.addEventListener('click',async()=>{if(b.dataset.auth!=='1')return toSignIn();
  const on=!b.classList.contains('on');b.disabled=true;try{const j=await post('/api/me/save',{id:b.dataset.save,on});if(!j.ok)throw 0;b.classList.toggle('on',on);b.textContent=on?'Saved':'Save'}catch(e){}b.disabled=false}));
/* notifications: link this browser to the account */
window.qPush=async(b)=>{if(!('serviceWorker' in navigator)||!('PushManager' in window)){const ios=/iPhone|iPad/.test(navigator.userAgent);return say(b,ios?'On iPhone and iPad, add Qalibre to your Home Screen first (Share, then Add to Home Screen), then turn notifications on from there.':'This browser can\\u2019t show notifications.')}
  try{b.disabled=true;const reg=await navigator.serviceWorker.register('/sw.js');if((await Notification.requestPermission())!=='granted'){b.disabled=false;return say(b,'Notifications are blocked for this site. Allow them in your browser settings, then try again.')}
    const key=(await (await fetch('/api/push/key')).json()).key;const sub=(await reg.pushManager.getSubscription())||(await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(key)}));
    const j=await post('/api/me/push',{sub:sub.toJSON()});if(!j.ok)throw 0;b.textContent='Notifications are on';b.classList.add('on');say(b,'You\\u2019ll hear about new calls, dev wallets moving and receipts printing for everything you follow.');b.dispatchEvent(new Event('pushed',{bubbles:true}))}
  catch(e){say(b,'Couldn\\u2019t turn on notifications. Try again in a moment.')}finally{b.disabled=false}};
document.querySelectorAll('[data-push]').forEach(b=>b.addEventListener('click',()=>qPush(b)));
/* wallet sign-in: one free signature, nothing moves */
document.querySelectorAll('[data-wallet]').forEach(b=>b.addEventListener('click',async()=>{const eth=window.ethereum;
  if(!eth){return say(b,'No wallet found in this browser. Open this page in your wallet app\\u2019s browser (MetaMask, Rabby, Coinbase Wallet or Rainbow), or install a wallet extension, then try again.')}
  try{b.disabled=true;b.textContent='Waiting for your wallet\\u2026';const [a]=await eth.request({method:'eth_requestAccounts'});const m=(await (await fetch('/api/auth/nonce')).json()).message;
    const hex='0x'+[...new TextEncoder().encode(m)].map(x=>x.toString(16).padStart(2,'0')).join('');const sig=await eth.request({method:'personal_sign',params:[hex,a]});
    const j=await post('/api/auth/wallet',{address:a,message:m,signature:sig,next:b.dataset.next});if(!j.ok)throw new Error(j.error);location.href=j.next}
  catch(e){b.textContent='Continue with a wallet';say(b,e&&e.code===4001?'Signing was cancelled. Nothing was shared.':(e.message||'That didn\\u2019t work. Try again.'))}finally{b.disabled=false}}));
/* the phone menu */
(()=>{const t=document.querySelector('.burger'),n=document.querySelector('.nav');if(!t)return;const set=o=>{n.classList.toggle('open',o);t.setAttribute('aria-expanded',o);t.setAttribute('aria-label',o?'Close menu':'Open menu');document.body.style.overflow=o?'hidden':''};t.addEventListener('click',()=>set(!n.classList.contains('open')));document.querySelectorAll('.sheet a').forEach(a=>a.addEventListener('click',()=>set(false)));addEventListener('keydown',e=>{if(e.key==='Escape')set(false)});addEventListener('pageshow',()=>set(false))})();
`

/** Motion: entrances, reveals, the printing screen, receipts arriving. All of it stops for
 *  visitors who ask their device for less motion. */
const MOTION = `
.rise .ln{display:block;overflow:hidden;padding-bottom:.1em;margin-bottom:-.1em}
.rise .ln>span{display:block;animation:up 1s cubic-bezier(.16,1,.3,1) both}
.rise .ln:nth-child(2)>span{animation-delay:.08s}.rise .ln:nth-child(3)>span{animation-delay:.16s}
.fade{animation:fadeup .9s cubic-bezier(.16,1,.3,1) both;animation-delay:var(--d,0s)}
@keyframes up{from{transform:translateY(105%)}to{transform:none}}
@keyframes fadeup{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.js [data-r]{opacity:0;transform:translateY(32px);transition:opacity 1s cubic-bezier(.16,1,.3,1),transform 1s cubic-bezier(.16,1,.3,1)}
.js [data-r].in{opacity:1;transform:none}
.js [data-r] :is(.ticks li,.it,.rules>div,.trio>div,.steps>div){opacity:0;transform:translateY(18px);transition:opacity .8s cubic-bezier(.16,1,.3,1),transform .8s cubic-bezier(.16,1,.3,1)}
.js [data-r].in :is(.ticks li,.it,.rules>div,.trio>div,.steps>div){opacity:1;transform:none}
${Array.from({ length: 6 }, (_, i) => `.js [data-r].in :is(.ticks li,.it,.rules>div,.trio>div,.steps>div):nth-child(${i + 1}){transition-delay:${(0.12 + i * 0.08).toFixed(2)}s}`).join('\n')}
.printing{position:fixed;inset:0;z-index:80;background:rgba(246,244,239,.86);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;animation:fadeup .4s both}
.printing[hidden]{display:none}
.pc{background:var(--paper);border-radius:24px;padding:34px 36px 30px;box-shadow:var(--sh2);min-width:min(420px,90vw)}
.pmini{width:96px;height:62px;border-radius:24px;background:linear-gradient(#FBF8F1,#E2D9C8);box-shadow:inset 0 2px 0 #fff,0 8px 16px -6px rgba(60,45,25,.35);display:flex;align-items:center;justify-content:center;margin-bottom:24px}
.pmini b{width:64px;height:30px;border-radius:12px;background:#0D1112;display:flex;gap:10px;align-items:center;justify-content:center}
.pmini i{width:14px;height:6px;border-radius:3px;background:var(--led);box-shadow:0 0 8px var(--led);animation:blink 2.4s infinite}
.pc ol{list-style:none;padding:0;margin:0;font-size:16px}
.pc li{padding:7px 0 7px 28px;position:relative;color:#B0B3B8;transition:color .3s}
.pc li:before{content:'';position:absolute;left:2px;top:13px;width:10px;height:10px;border-radius:50%;background:#E3E0DA}
.pc li.on{color:var(--ink)}.pc li.on:before{background:var(--teal);animation:pulse 1s infinite}
.pc li.done{color:var(--ink)}.pc li.done:before{background:var(--teal)}
@keyframes pulse{50%{box-shadow:0 0 0 5px rgba(14,124,102,.18)}}
.rp .slip{animation:feedin 1s cubic-bezier(.16,1,.3,1) both}
.rp .stamp{animation:slam .45s cubic-bezier(.3,1.6,.5,1) 1s both}
.rp h2{animation:fadeup .8s cubic-bezier(.16,1,.3,1) .15s both}
@keyframes feedin{from{clip-path:inset(0 0 100% 0);transform:translateY(-24px)}to{clip-path:inset(0 0 0 0);transform:none}}
@keyframes slam{from{opacity:0;transform:rotate(-6deg) scale(1.8)}to{opacity:1;transform:rotate(-6deg) scale(1)}}
@media (prefers-reduced-motion:reduce){.rise .ln>span,.fade,.paper,.body,.eye,.hero .stamp,.rp .slip,.rp .stamp,.rp h2,.pmini i,.eyebrow i{animation:none!important}.js [data-r],.js [data-r] *{opacity:1!important;transform:none!important;transition:none!important}html{scroll-behavior:auto}}
`

/** The home page's story, page transitions, spotlight and spring details. */
const STORY_CSS = `
@view-transition{navigation:auto}
.nav{view-transition-name:nav}
.links a.on{position:relative;isolation:isolate;color:var(--ink)}
.links a.on:before{content:'';position:absolute;inset:-8px -13px;border-radius:999px;background:rgba(11,13,16,.065);z-index:-1;view-transition-name:navpill}
::view-transition-old(root){animation:vt-out .22s cubic-bezier(.4,0,1,1) both}
::view-transition-new(root){animation:vt-in .55s cubic-bezier(.16,1,.3,1) both}
::view-transition-group(navpill){animation-duration:.55s;animation-timing-function:cubic-bezier(.34,1.35,.64,1)}
@keyframes vt-out{to{opacity:0;transform:translateY(-8px)}}
@keyframes vt-in{from{opacity:0;transform:translateY(16px)}}
.cta:active,.ghost:active,.paste button:active,.follow:active,.look button:active{transform:scale(.97)}
[data-mag]{transition:transform .6s cubic-bezier(.34,1.56,.64,1)}
[data-mag].near{transition:transform .15s ease-out}
.spot{position:relative}
.spot:after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .35s;background:radial-gradient(340px circle at var(--mx,50%) var(--my,50%),rgba(154,216,255,.16),transparent 62%)}
.spot:hover:after{opacity:1}
/* the opening */
.top{position:relative;text-align:center;max-width:1160px;margin:0 auto;padding:96px clamp(20px,5vw,48px) 30px}
.top:before{content:'';position:absolute;z-index:-1;left:-10%;right:-10%;top:-160px;height:900px;pointer-events:none;filter:blur(30px);
 background:radial-gradient(30% 40% at 30% 40%,rgba(154,216,255,.26),transparent 70%),radial-gradient(28% 36% at 72% 34%,rgba(255,176,128,.24),transparent 72%),radial-gradient(30% 30% at 52% 80%,rgba(130,160,255,.14),transparent 72%)}
.top h1{font-size:clamp(60px,9.4vw,150px);line-height:.9;margin-top:30px}
.top .sub{margin:30px auto 0;max-width:620px;font-size:21px}
.top .paste{margin:42px auto 0}
.top .assure{justify-content:center;padding:0}
/* the story: a call goes into the printer, the receipt comes out, pinned while you scroll */
.story{position:relative;height:340vh}
.pin{position:sticky;top:0;height:100vh;display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);align-items:center;gap:48px;max-width:1240px;margin:0 auto;padding:60px clamp(20px,5vw,48px) 0}
.dots{display:flex;gap:8px;margin-bottom:30px}
.dots i{width:26px;height:6px;border-radius:3px;background:#DCD8CF;transition:background .5s,width .5s cubic-bezier(.34,1.56,.64,1)}
.dots i.on{background:var(--ink);width:46px}
.capbox{position:relative;min-height:290px}
.cap{position:absolute;inset:0 0 auto;opacity:0;transform:translateY(26px);filter:blur(6px);transition:opacity .7s cubic-bezier(.16,1,.3,1),transform .7s cubic-bezier(.16,1,.3,1),filter .7s}
.cap.on{opacity:1;transform:none;filter:none}
.cap h2{font-size:clamp(40px,4.8vw,70px)}
.cap p{font-size:19px;line-height:1.6;color:var(--ink2);margin-top:20px;max-width:470px}
.stw{position:relative}
.st{position:absolute;left:50%;top:0;width:480px;margin-left:-240px;height:860px;transform-origin:top center}
.st .pr{top:150px}.st .shadow{top:428px}.st .feed{top:394px;height:470px}
.st .paper{animation:none;transform:translateY(calc((var(--k,0) - 1) * 100%))}
.st .body{animation:none}.st.run .body{animation:buzz 1.4s infinite}
.st .eye{animation:blink 6s infinite;transition:background .3s,box-shadow .3s}
.st.done .eye{background:var(--ledr);box-shadow:0 0 10px var(--ledr),0 0 30px var(--ledr)}
.st .stamp{opacity:0;transform:rotate(-6deg) scale(1.9);transition:opacity .2s,transform .55s cubic-bezier(.3,1.8,.5,1)}
.st.done .stamp{opacity:1;transform:rotate(-6deg) scale(1)}
.xcard{position:absolute;left:50%;top:0;width:350px;margin-left:-175px;z-index:5;background:#fff;border-radius:18px;padding:16px 18px;box-shadow:var(--sh2);display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;text-align:left;transform-origin:50% 50%;will-change:transform,opacity}
.xcard .av{width:40px;height:40px}.xcard p{font-size:15.5px;line-height:1.4;margin-top:3px}
/* the statement */
.say{padding:170px 0}
.say p{font-size:clamp(40px,5.8vw,88px);font-weight:600;letter-spacing:-.045em;line-height:1.04;max-width:1060px;position:relative}
.say span{opacity:.16;transition:opacity .35s}.say span.on{opacity:1}.say span.t{color:var(--led)}
/* the wall of receipts */
.wall{padding:150px 0 0;overflow:hidden}
.beltw{-webkit-mask:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent);mask:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent)}
.belt{display:flex;gap:26px;width:max-content;padding:34px 13px 70px;animation:roll 80s linear infinite}
.beltw:hover .belt{animation-play-state:paused}
@keyframes roll{to{transform:translateX(-50%)}}
.tw{flex:none;display:block;filter:drop-shadow(0 16px 20px rgba(40,30,15,.16));transform:rotate(var(--r));transition:transform .6s cubic-bezier(.34,1.56,.64,1)}
.tw:hover{transform:rotate(0) translateY(-10px) scale(1.03)}
.tkt{width:270px;background:#fff;padding:20px 20px 30px;font-family:'Geist Mono',monospace;font-size:12px;color:#7C8189;
 -webkit-mask:linear-gradient(#000,#000) top/100% calc(100% - 8px) no-repeat,conic-gradient(from 135deg at 50% 100%,#000 90deg,#0000 0) bottom/14px 8px repeat-x;mask:linear-gradient(#000,#000) top/100% calc(100% - 8px) no-repeat,conic-gradient(from 135deg at 50% 100%,#000 90deg,#0000 0) bottom/14px 8px repeat-x}
.tkt .h{display:flex;justify-content:space-between;align-items:center}
.tkt .cl{font-family:'Geist',sans-serif;font-size:18px;font-weight:600;letter-spacing:-.02em;line-height:1.28;color:var(--ink);margin:16px 0 14px;word-break:break-word;min-height:46px}
@media (max-width:960px){.top{padding-top:56px}.top .sub{font-size:18px}
 .pin{grid-template-columns:1fr;align-content:start;gap:6px;padding-top:84px}.capbox{min-height:200px}.cap h2{font-size:36px}.cap p{font-size:16px;margin-top:12px}.dots{margin-bottom:18px}
 .say{padding:110px 0}.wall{padding-top:100px}}
/* accounts */
.follow[data-save]:not(.on){background-image:none;padding-left:18px}
.fw{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.fw .note{flex-basis:100%}
.me{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#5FE6C4,#0E7C66);color:#fff!important;font-weight:600;font-size:15px}
.burger{display:none;border:0;background:transparent;width:40px;height:40px;cursor:pointer;flex-direction:column;align-items:center;justify-content:center;gap:6px}
.burger i{display:block;width:20px;height:2px;border-radius:2px;background:var(--ink);transition:transform .35s cubic-bezier(.34,1.56,.64,1)}
.nav.open .burger i:first-child{transform:translateY(4px) rotate(45deg)}.nav.open .burger i:last-child{transform:translateY(-4px) rotate(-45deg)}
.sheet{display:none}
.auth{max-width:520px;margin:0 auto;padding:70px clamp(20px,5vw,32px) 0}
.auth.wide{max-width:680px}
.ac{background:var(--paper);border-radius:28px;padding:44px clamp(24px,5vw,48px) 40px;box-shadow:var(--sh2);text-align:center}
.auth.left .ac{text-align:left}
.ac h1{font-size:clamp(34px,4.6vw,48px);margin-top:20px;letter-spacing:-.04em;line-height:1.05}
.auth.left .ac h1{margin-top:0}
.ac .lead{font-size:17px;margin:16px auto 0}
.mini.big{width:72px;height:50px;border-radius:18px;margin:0 auto}.mini.big b{width:46px;height:22px;border-radius:9px;gap:8px}.mini.big b i{width:10px;height:4px}
.ways{display:grid;gap:10px;margin-top:32px}
.way{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;padding:16px 20px;border-radius:16px;border:0;font:inherit;font-weight:500;font-size:16px;cursor:pointer;background:var(--soft);color:var(--ink);transition:transform .2s,background .2s}
.way:hover{background:#E6E2D9}.way:active{transform:scale(.98)}.way[disabled]{opacity:.7;cursor:wait}
.way.x{background:var(--ink);color:#fff}.way.x:hover{background:#20252C}
.way svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.way.x svg{fill:currentColor;stroke:none}
.fine{font-size:13.5px;line-height:1.6;color:var(--mute);margin-top:22px}
.err{margin-top:18px;padding:12px 16px;border-radius:12px;background:rgba(216,67,43,.08);color:var(--red);font-size:15px}
.ok{margin-top:18px;padding:12px 16px;border-radius:12px;background:rgba(14,124,102,.08);color:var(--teal);font-size:15px}
.ac .note{margin-left:auto;margin-right:auto}
.dots{justify-content:center}.auth.left .dots{justify-content:flex-start}
.wz{display:none}.wz.on{display:block;animation:fadeup .6s cubic-bezier(.16,1,.3,1) both}
.wz h1{margin-top:6px}
.wn{display:flex;justify-content:space-between;gap:10px;margin-top:36px}
.picks{text-align:left;margin-top:28px}.picks h3{font-size:14px;font-weight:600;color:var(--mute);margin:18px 0 10px}
.chips2{display:flex;flex-wrap:wrap;gap:8px}
.chip{font:inherit;font-size:15px;font-weight:500;padding:10px 16px;border-radius:999px;border:0;background:var(--soft);color:var(--ink);cursor:pointer;transition:background .2s,color .2s,transform .3s cubic-bezier(.34,1.56,.64,1)}
.chip:hover{background:#E6E2D9}.chip.on{background:var(--ink);color:#fff;transform:scale(1.04)}
.chip.on:before{content:'✓ ';}
.wz .cta.big{margin-top:30px;padding:15px 26px;font-size:16px}
.claim2{text-align:left;margin-top:24px}
.claim2 .code{font-size:24px;letter-spacing:2px;padding:16px;border-radius:14px;background:var(--soft);text-align:center;color:var(--ink)}
.claim2 ol{margin:18px 0 0;padding-left:20px;font-size:15.5px;line-height:1.7;color:var(--ink2)}
.claim2 .paste{margin-top:18px;box-shadow:var(--sh)}
.vf{display:inline-flex;align-items:center;gap:6px;vertical-align:middle;margin-left:14px;font-size:13px;font-weight:600;letter-spacing:0;padding:5px 11px;border-radius:999px;background:rgba(14,124,102,.1);color:var(--teal)}
.vf:before{content:'';width:12px;height:12px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230E7C66' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") no-repeat center/contain}
.set{margin-top:40px}.set h3{font-size:16px;font-weight:600;margin-bottom:10px}.set .small{margin-bottom:14px}
.row{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:14px 18px;border-radius:14px;background:var(--bg);margin-top:8px;font-size:15px}
.row span{color:var(--mute)}.row b{font-weight:500}.row .mute{color:var(--mute)}
.dash{max-width:1180px;margin:0 auto;padding:40px clamp(20px,5vw,48px) 0;display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:48px;align-items:start}
.hi h1{font-size:clamp(40px,5vw,64px);letter-spacing:-.05em}.hi p{font-size:18px;color:var(--ink2);margin-top:10px}
.dash .paste{margin-top:28px;max-width:none}
.tabs.left{margin:34px 0 0}
.dash .roll{max-width:none;margin-top:18px}
.ds{display:grid;gap:14px;position:sticky;top:90px}
.box{background:var(--paper);border-radius:20px;padding:22px;box-shadow:var(--sh)}
.box b{display:block;font-size:16px;font-weight:600}.box p{font-size:14.5px;line-height:1.55;color:var(--ink2);margin-top:6px}
.box .cta,.box .ghost{margin-top:14px}
.box.hl{background:#0C0F12;color:#F4F2EE}.box.hl p{color:#A9AEB5}.box.hl .cta{background:#fff;color:var(--ink)!important}
.fl{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.fl a{padding:7px 12px;border-radius:999px;background:var(--soft);font-size:13.5px}
@media (max-width:960px){
 .links{display:none}.burger{display:flex}
 .sheet{display:flex;position:fixed;inset:0;top:0;z-index:-1;flex-direction:column;gap:4px;padding:96px 28px 40px;background:var(--bg);opacity:0;pointer-events:none;transform:translateY(-12px);transition:opacity .3s,transform .4s cubic-bezier(.16,1,.3,1)}
 .nav.open .sheet{opacity:1;pointer-events:auto;transform:none}
 .sheet a{font-size:30px;font-weight:600;letter-spacing:-.03em;padding:10px 0}
 .sheet .cta{margin-top:24px;justify-content:center;font-size:17px;padding:16px}
 .nav.open{background:var(--bg);-webkit-backdrop-filter:none;backdrop-filter:none}
 .nav.open{position:fixed;top:0;left:0;right:0;background:#F3EFE6!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
 .sheet{position:fixed;inset:64px 0 0 0;z-index:49;padding:20px 24px 40px;gap:2px;overflow-y:auto}
 .sheet a{font-size:28px;padding:12px 0;color:var(--ink2)}.sheet a.on{color:var(--ink)}
 .sheet a.bn{margin-top:28px;font-size:17px;padding:0;height:54px;display:flex;align-items:center;justify-content:center;color:#F3EFE6;letter-spacing:0}
 .nav.open .bn-small{visibility:hidden}
 .burger{position:relative;z-index:51}
 .dash{grid-template-columns:1fr;gap:28px}.ds{position:static}}
@media (prefers-reduced-motion:reduce){.story{height:auto}.pin{position:static;height:auto;padding-top:80px}.belt{animation:none}.say span{opacity:1}
 ::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}
`

/** The classic layer: serif headlines, ink on paper, no decoration. Loaded last, so it wins. */
const CLASSIC = `
:root{--bg:#F5F3EE;--ink:#111214;--ink2:#4A4D52;--mute:#8A8C90}
body{background:var(--bg)}
h1,h2,.rp h2,.tk h2,.rolltitle h2,.ac h1,.hi h1,.ph1 h1,.end h2{font-family:'Instrument Serif',Georgia,serif;font-weight:400;letter-spacing:-.015em}
h1 em,.hl h1 em{font-style:italic;background:none;-webkit-text-fill-color:currentColor;color:inherit}
.kicker{color:var(--mute);font-size:14px;font-weight:500}
.nav{padding:26px clamp(20px,5vw,56px)}
.nav.stuck{background:rgba(245,243,238,.9)}
.brand{font-size:19px;letter-spacing:-.02em}
.links{gap:30px;font-size:15px}
.links a.on:before{display:none}.links a.on{color:var(--ink)}
.me{width:30px;height:30px}
/* home */
.hw{max-width:1240px;margin:0 auto;padding:90px clamp(20px,5vw,56px) 40px;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:72px;align-items:center}
.hl h1{font-size:clamp(64px,8.6vw,136px);line-height:.94;margin:0;animation:fadeup 1.1s cubic-bezier(.16,1,.3,1) both}
.hs{font-size:20px;line-height:1.6;color:var(--ink2);max-width:540px;margin-top:34px;animation:fadeup 1.1s cubic-bezier(.16,1,.3,1) .1s both}
.line{display:flex;align-items:center;gap:16px;max-width:560px;margin-top:44px;padding:0 0 14px;box-shadow:inset 0 -1.5px 0 var(--ink);animation:fadeup 1.1s cubic-bezier(.16,1,.3,1) .18s both}
.line input{flex:1;min-width:0;font:inherit;font-size:18px;border:0;background:transparent;color:var(--ink);outline:none;padding:6px 0}
.line input::placeholder{color:#A3A5A9}
.line button{font:inherit;font-size:16px;font-weight:500;border:0;background:var(--ink);color:#fff;border-radius:10px;padding:11px 20px;cursor:pointer;transition:background .2s}
.line button:hover{background:#2A2C30}.line button[disabled]{background:var(--teal)}
.hn{font-size:14px;color:var(--mute);margin-top:16px}
.obj{margin:0;display:flex;justify-content:center;animation:fadeup 1.3s cubic-bezier(.16,1,.3,1) .25s both}
.obj .slip{width:330px;transform:rotate(2deg);box-shadow:none;filter:drop-shadow(0 30px 40px rgba(30,25,15,.16)) drop-shadow(0 2px 3px rgba(30,25,15,.08))}
.three{max-width:1240px;margin:0 auto;padding:110px clamp(20px,5vw,56px) 0;display:grid;grid-template-columns:repeat(3,1fr);gap:56px}
.three p{font-size:17px;line-height:1.6;color:var(--ink2)}.three b{display:block;font-family:'Instrument Serif',Georgia,serif;font-weight:400;font-size:30px;color:var(--ink);letter-spacing:-.01em;margin-bottom:8px;line-height:1.1}
.ledger{max-width:1240px;margin:0 auto;padding:130px clamp(20px,5vw,56px) 0}
.lh{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:26px}
.lh h2{font-size:clamp(40px,4.6vw,60px)}.lh a{font-size:15px;color:var(--ink2)}.lh a:hover{color:var(--ink)}
.lr{display:grid;grid-template-columns:110px minmax(0,1fr) 220px 50px;gap:24px;align-items:baseline;padding:20px 0;transition:opacity .2s}
.lr+.lr{margin-top:2px}
.ledger:hover .lr{opacity:.45}.ledger .lr:hover{opacity:1}
.vd{font-size:14px;font-weight:600}.vd.held{color:var(--teal)}.vd.broke{color:var(--red)}.vd.watching,.vd.recorded,.vd.failed{color:var(--mute)}
.q{font-family:'Instrument Serif',Georgia,serif;font-size:24px;line-height:1.25;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.by{font-size:14px;color:var(--mute);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ag{font-size:14px;color:var(--mute);text-align:right}
/* quieter everywhere else */
.steps div,.rules div,.faq details{background:none;box-shadow:none;padding:0}
.steps{gap:56px}.ic{display:none}.steps b{margin-top:0;font-family:'Instrument Serif',Georgia,serif;font-weight:400;font-size:30px;letter-spacing:-.01em}
.rules{gap:44px 56px}.rules b{font-family:'Instrument Serif',Georgia,serif;font-weight:400;font-size:28px}
.faq{gap:28px}.faq summary{font-size:19px}
.ph1{text-align:left;max-width:1240px;padding-left:clamp(20px,5vw,56px);padding-right:clamp(20px,5vw,56px)}.ph1 .lead{margin-left:0}
.ph1 h1{font-size:clamp(56px,7vw,110px)}
.end{text-align:left;max-width:1240px;margin:0 auto;padding-left:clamp(20px,5vw,56px);padding-right:clamp(20px,5vw,56px)}.end .wrap{padding:0;max-width:none}.end .lead{margin-left:0}.end .paste{margin-left:0}
.spot:after{display:none}[data-mag]{transform:none!important}
.foot{margin-top:160px}
@media (max-width:960px){.hw{grid-template-columns:1fr;gap:56px;padding-top:40px}.obj .slip{width:300px}.three{grid-template-columns:1fr;gap:34px;padding-top:80px}
 .lr{grid-template-columns:1fr auto;gap:4px 16px}.lr .q{grid-column:1/-1;white-space:normal}.lr .by{grid-column:1}.lr .ag{grid-row:1;grid-column:2}.ledger{padding-top:90px}}
@media (prefers-reduced-motion:reduce){.hl h1,.hs,.line,.obj{animation:none}}
`

/** Paper and ink, with green and brass. Loaded last. */
const PAPERINK = `
:root{--bg:#F6F4EF;--paper:#FFFFFF;--paper2:#ECE8DF;--ink:#111214;--ink2:#5B5E66;--mute:#A3A39C;--soft:#ECE8DF;--green:#0F4D3A;--green2:#13603F;--mint:#A9BEE3;--brass:#B08D57;--teal:#0F4D3A;--red:#A33A2B;--ease:cubic-bezier(.3,.6,.1,1)}
body{background:var(--bg);font-family:'Inter',system-ui,-apple-system,'Segoe UI',sans-serif;font-feature-settings:'cv11','ss01'}
h1,h2,h3,.rp h2,.tk h2,.rolltitle h2,.ac h1,.hi h1,.ph1 h1,.end h2{font-family:'Inter',system-ui,sans-serif;font-weight:600}
h1{font-size:clamp(46px,6.6vw,86px);line-height:.98;letter-spacing:-.048em;text-wrap:balance}
h2{font-size:clamp(32px,4.2vw,52px);line-height:1.04;letter-spacing:-.035em;text-wrap:balance}
h1 span,h2 span{display:block}h1 em{font-style:normal;color:var(--green);background:none;-webkit-text-fill-color:currentColor}
.g{color:var(--green)}.mint{color:var(--mint)}.center{text-align:center}.narrow{margin-left:auto;margin-right:auto}
.wrap{max-width:1160px;padding:0 max(20px,env(safe-area-inset-left,0px))}
/* nav */
.nav{height:68px;padding:0 max(20px,calc((100vw - 1160px)/2));background:rgba(246,244,239,.86);-webkit-backdrop-filter:saturate(1.4) blur(12px);backdrop-filter:saturate(1.4) blur(12px);gap:24px}
.nav.stuck{background:rgba(246,244,239,.86)}
.brand{color:var(--ink)}
.links{margin-left:auto;gap:24px;font-size:15px;color:var(--ink2)}.links a.on{color:var(--ink)}
.me{width:34px;height:34px}
/* buttons */
.bn,.cta{display:inline-flex;align-items:center;justify-content:center;height:54px;padding:0 24px;border-radius:14px;background:var(--green);color:#F6F4EF!important;font-weight:600;font-size:16px;border:0;cursor:pointer;transition:transform .15s var(--ease),background .2s;box-shadow:none}
.bn:hover,.cta:hover{background:var(--green2);transform:none;box-shadow:none}.bn:active,.cta:active{transform:scale(.98)}
.bn-small{height:40px;padding:0 16px;font-size:14px;border-radius:11px;white-space:nowrap;flex:none}
.bn-light{background:#F6F4EF;color:var(--green)!important;margin-top:30px}.bn-light:hover{background:#fff}
.ghost{height:54px;padding:0 22px;border-radius:14px;background:transparent;box-shadow:inset 0 0 0 1.5px rgba(17,18,20,.14);font-weight:600}
.ghost:hover{background:rgba(17,18,20,.04);box-shadow:inset 0 0 0 1.5px rgba(17,18,20,.14);transform:none}
.actions .cta,.actions .ghost,.fw .follow{height:46px}
:focus-visible{outline:2px solid var(--brass);outline-offset:3px;border-radius:6px}
/* type helpers */
.eyebrow{display:flex;align-items:center;gap:10px;margin:0 0 18px;font-size:14px;font-weight:600;color:var(--green);background:none;box-shadow:none;padding:0}
.eyebrow.center{justify-content:center}
.ring{width:12px;height:12px;border-radius:6px;box-shadow:inset 0 0 0 3.5px var(--brass),inset 0 0 0 12px var(--bg);position:relative}
.ring:after{content:'';position:absolute;inset:-5px;border-radius:50%;border:1.5px solid var(--brass);opacity:0;animation:ringp 2.4s var(--ease) infinite}
@keyframes ringp{0%{opacity:.7;transform:scale(.6)}100%{opacity:0;transform:scale(1.5)}}
.lede{padding-top:0!important;margin:26px 0 0;max-width:34em;font-size:clamp(17px,1.5vw,20px);line-height:1.55;color:var(--ink2)}
.bt{margin:22px 0 0;max-width:36em;font-size:17px;line-height:1.65;color:var(--ink2)}
.note{margin:18px 0 0;font-size:14px;line-height:1.55;color:var(--mute);max-width:36em}
.kicker{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:14px;font-weight:600;color:var(--ink2)}
.kicker b{color:var(--green);font-variant-numeric:tabular-nums}.kicker.gold{color:#D9C49D}
/* paste */
.paste{display:flex;gap:10px;margin-top:34px;max-width:560px;padding:0;background:transparent;box-shadow:none;border-radius:0}
.paste:focus-within{box-shadow:none}
.paste input{height:54px;flex:1 1 auto;min-width:0;padding:0 18px;border-radius:14px;background:#fff;font-size:16px;box-shadow:inset 0 0 0 1.5px rgba(17,18,20,.1);transition:box-shadow .2s}
.paste input:focus{box-shadow:inset 0 0 0 1.5px var(--green)}
.paste button{height:54px;padding:0 22px;border-radius:14px;background:var(--green);color:#F6F4EF;font-weight:600;font-size:16px}
.paste button:hover{background:var(--green2)}
/* hero */
.hero{display:block;min-height:0;padding:clamp(20px,5vh,72px) 0 clamp(56px,8vw,110px)}.hero:before{display:none}
.hero-in{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:clamp(32px,6vw,80px);align-items:center}
.hero h1{font-size:clamp(46px,min(6.6vw,11vh),86px)}
/* the phone plays the product */
.phone{justify-self:center;width:min(360px,100%);aspect-ratio:9/17;border-radius:46px;background:var(--ink);padding:11px;box-shadow:0 40px 80px -36px rgba(27,47,85,.45),0 18px 36px -24px rgba(17,18,20,.5)}
.phone-top{height:64px;border-radius:36px 36px 0 0;background:#FBFAF7;display:flex;align-items:center;gap:10px;padding:0 20px;font-size:14px}
.phone-top small{display:block;color:var(--mute);font-size:12px}
.av{width:34px;height:34px;border-radius:50%;flex:none}
.a1{background:conic-gradient(from 90deg,#2F5E7A 0 50%,#6E5A3A 0 100%)}.a2{background:conic-gradient(from 200deg,#5C4A86 0 50%,#2E6E5E 0 100%)}
.chat{height:calc(100% - 64px);border-radius:0 0 36px 36px;background:#E7E2D7;padding:14px 12px;display:flex;flex-direction:column;justify-content:flex-end;gap:8px;overflow:hidden}
.msg{max-width:88%;border-radius:16px;padding:9px 12px;font-size:13px;line-height:1.4;background:#fff;box-shadow:0 1px 1px rgba(17,18,20,.06)}
.msg.in b{font-weight:500}.msg .meta{display:block;margin-top:4px;font-size:11px;color:var(--mute)}
.msg.out{align-self:flex-end;background:#DCEFD9}
.typing{display:flex;align-items:center;gap:4px;color:var(--ink2)}
.typing i{width:5px;height:5px;border-radius:3px;background:var(--mute);animation:dot 1s infinite}
.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}.typing span{margin-left:6px;font-size:12px}
@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}
.msg.card{padding:4px;max-width:96%}
.rc{background:#fff;border-radius:12px;padding:12px 14px 14px;font-family:'Geist Mono',monospace;font-size:11px;color:var(--ink2);box-shadow:inset 0 0 0 1px #EEE9DF}
.rch{display:flex;justify-content:space-between;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--mute)}
.rc p{font-family:'Inter',sans-serif;font-weight:600;font-size:16px;letter-spacing:-.02em;color:var(--ink);margin:8px 0 6px}
.rc .kv{padding:2px 0}.rc .kv b.bad{color:var(--red)}
.rc .stamp{display:block;font-size:15px;padding:3px 10px;margin:10px auto 0;border-width:2.5px;color:var(--red);border-color:var(--red)}
.done b{display:block;font-size:14px;font-weight:600}.done span{font-size:12px;color:var(--ink2)}
.s1,.s2,.s3,.s4{animation-duration:11s;animation-iteration-count:infinite;animation-timing-function:var(--ease);animation-fill-mode:both}
.s1{animation-name:s1}.s2{animation-name:s2}.s3{animation-name:s3}.s4{animation-name:s4}
.press{animation:pressq 11s infinite}
@keyframes s1{0%,4%{opacity:0;transform:translateY(10px)}8%,94%{opacity:1;transform:none}100%{opacity:0}}
@keyframes s2{0%,10%{opacity:0;max-height:0;padding-block:0;margin-top:-8px}13%,27%{opacity:1;max-height:40px;padding-block:9px;margin-top:0}30%,100%{opacity:0;max-height:0;padding-block:0;margin-top:-8px}}
@keyframes s3{0%,29%{opacity:0;transform:translateY(14px) scale(.98);max-height:0}34%,94%{opacity:1;transform:none;max-height:300px}100%{opacity:0;max-height:300px}}
@keyframes s4{0%,58%{opacity:0;transform:translateY(10px);max-height:0;padding-block:0}62%,94%{opacity:1;transform:none;max-height:80px;padding-block:9px}100%{opacity:0;max-height:80px}}
@keyframes pressq{0%,40%{opacity:0;transform:rotate(-6deg) scale(1.8)}44%{opacity:1;transform:rotate(-6deg) scale(.95)}47%,100%{opacity:1;transform:rotate(-6deg) scale(1)}}
/* bands */
.band,.band-ink{background:#0C0D0E;color:var(--bg)}
.stats-in{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;padding-block:38px}
.stats b{display:block;font-size:clamp(30px,3.4vw,44px);letter-spacing:-.03em;font-weight:600;font-variant-numeric:tabular-nums;color:var(--bg)}
.stats span{font-size:14px;color:#A3A6AD}
.section{padding:clamp(80px,11vw,150px) 0}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(36px,7vw,100px);align-items:center}
.band-green{background:var(--green);color:var(--bg)}.band-green .bt{color:rgba(246,244,239,.78)}
.band-ink .note{color:#7D8088}.band-ink .note a{color:#C9CBD0}
/* pillars */
.pillars{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:60px}
.pillar{background:#fff;border-radius:26px;padding:14px 14px 28px;display:flex;flex-direction:column}
.pillar .kicker{margin:24px 14px 10px}.pillar h3{margin:0 14px;font-size:clamp(22px,2.2vw,27px);letter-spacing:-.03em;line-height:1.15}
.pillar>p:last-child{margin:12px 14px 0;color:var(--ink2);font-size:15px;line-height:1.6}
.viz{background:var(--bg);border-radius:18px;padding:20px;min-height:168px;display:flex;flex-direction:column;justify-content:center}
.minipost{display:flex;align-items:center;gap:10px}.minipost b{display:block;font-size:14px}.minipost small{font-size:12px;color:var(--ink2);font-variant-numeric:tabular-nums}
.vline{font-size:13px;color:var(--ink2);margin-top:14px;line-height:1.5}
.tag{margin-left:auto;font-size:13px;font-weight:600;padding:4px 10px;border-radius:10px;letter-spacing:0;background:none}
.tag.ok,.tag.held{color:var(--ok);background:rgba(20,110,80,.09)}.tag.broke{color:var(--red);background:rgba(163,58,43,.08)}.tag.watching,.tag.recorded,.tag.failed{color:var(--ink2);background:rgba(17,18,20,.05)}
.bars{display:grid;gap:16px}.bars div{display:grid;gap:8px;font-size:13px;color:var(--ink2)}
.bars i{display:block;height:12px;width:var(--w);border-radius:6px;background:var(--paper2);transition:width 1.1s var(--ease) .4s}.bars i.r{background:var(--red)}
.js [data-r]:not(.in) .bars i{width:0}
.perms{list-style:none;margin:0;padding:0}
.perms li{display:flex;justify-content:space-between;gap:12px;padding:7px 0;font-size:14px;color:var(--ink2)}
.perms b{color:var(--ink);font-weight:600}.perms b.bad{color:var(--red)}
.js [data-r] .pillar{opacity:0;transform:translateY(22px);transition:opacity .8s var(--ease),transform .8s var(--ease)}
.js [data-r].in .pillar{opacity:1;transform:none}.js [data-r].in .pillar:nth-child(2){transition-delay:.12s}.js [data-r].in .pillar:nth-child(3){transition-delay:.24s}
/* the caller card */
.caller-card{background:#fff;color:var(--ink);border-radius:26px;padding:26px;max-width:440px;width:100%;justify-self:center;box-shadow:0 30px 60px -34px rgba(0,0,0,.5)}
.cc-top{display:flex;align-items:center;gap:12px}.cc-top b{font-size:17px}.cc-top .vf{margin-left:10px}
.cc-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:20px 0 14px}
.cc-stats div{background:var(--bg);border-radius:16px;padding:14px 16px}.cc-stats b{display:block;font-size:26px;letter-spacing:-.03em}.cc-stats span{font-size:13px;color:var(--ink2)}
.caller-card .perms li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.okc{color:var(--ok)!important}.bad2{color:var(--red)!important}
.two.rev>:first-child{order:0}
/* receipt cards */
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:54px 0 40px}
.cards img{width:100%;height:auto;border-radius:18px;box-shadow:0 24px 48px -30px rgba(17,18,20,.4)}
.final{text-align:center}.final h2{margin-bottom:30px}.final .paste{margin:0 auto}.final .paste input{background:#1A1C1F;color:#fff;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.12)}.final .paste button{background:var(--bg);color:var(--green)}.final .note{margin-left:auto;margin-right:auto}
/* footer */
.foot{margin-top:0;padding:34px 0 calc(34px + env(safe-area-inset-bottom));font-size:14px;color:var(--ink2)}
.foot-in{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;max-width:1160px}.foot nav{display:flex;gap:22px;flex-wrap:wrap}.foot a:hover{color:var(--ink)}
/* the rest of the site in the same system: white panels on paper, no shadows */
.it,.list a,.list div.r,.board a,.box,.pick,.empty,.post,.faq details,.steps div,.rules div{background:#fff;box-shadow:none;border-radius:20px}
.faq details,.steps div,.rules div{padding:24px 26px}
.it:hover,.list a:hover,.board a:hover{transform:none;box-shadow:none;background:#FCFBF8}
.ac{box-shadow:none;border-radius:26px}
.tabs{background:var(--paper2)}
.ph1{text-align:center;max-width:860px}.ph1 .lead{margin:22px auto 0}
.end{text-align:center}.end .lead{margin:18px auto 0}.end .paste{margin:36px auto 0}
.chips a,.chip{background:var(--paper2)}
.vf{background:rgba(43,76,140,.1);color:#2B4C8C}.vf:before{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%232B4C8C' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E")}
.three,.ledger,.hw{display:none}
@media (max-width:880px){.links{display:none}.hero-in,.two{grid-template-columns:minmax(0,1fr)}.stats-in{grid-template-columns:repeat(2,minmax(0,1fr))}.pillars,.cards{grid-template-columns:minmax(0,1fr)}.pillars{margin-top:40px}
 .nav .bn-small{margin-left:auto}.paste{flex-direction:column}.paste input{flex:none;width:100%}.paste button{width:100%}.phone{margin-top:20px}}
@media (prefers-reduced-motion:reduce){.s2{display:none}.s1,.s3,.s4{opacity:1;transform:none;max-height:none;animation:none}.press{animation:none;opacity:1}.ring:after{animation:none}}
`

/** Design I: a green frame with the printer, paper everywhere else. Loaded last. */
const BRAND = `
${BOT_CSS}
:root{--bg:#F3EFE6;--ink:#101828;--ink2:#4A5263;--mute:#8C909B;--green:#1D5BEA;--green2:#1450E6;--btn:#101828;--ok:#14704F}
body{background:var(--bg);color:var(--ink)}
h1,h2,h3{color:inherit}
/* nav */
.nav{position:sticky;top:0;height:76px;background:rgba(243,239,230,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);padding:0 max(24px,calc((100vw - 1320px)/2));gap:16px}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:21px;letter-spacing:-.035em;color:var(--ink)}
.links{margin:0 auto;display:flex;gap:2px;background:#fff;padding:5px;border-radius:14px;font-size:14px}
.links a{padding:8px 14px;border-radius:10px;color:var(--ink2)}.links a:hover{background:#F3EFE6;color:var(--ink)}.links a.on{background:#F3EFE6;color:var(--ink)}
.bn,.cta,.paste button{background:var(--btn)!important;color:#F3EFE6!important}
.bn:hover,.cta:hover,.paste button:hover{background:#1F2A3D!important}.frame .paste button,.ef .paste button{background:#C9A66B!important;color:#101828!important}.frame .paste button:hover,.ef .paste button:hover{background:#D6B67E!important}
.bn-small{height:42px;border-radius:12px;padding:0 18px}
/* the frame */
.frame-wrap{padding:6px 20px 0}
.frame{position:relative;max-width:1360px;margin:0 auto;height:min(820px,calc(100vh - 96px));min-height:720px;border-radius:32px;overflow:hidden;background:linear-gradient(180deg,var(--green),var(--green2));text-align:center;color:#F3EFE6}
.frame h1{position:relative;z-index:3;font-size:clamp(46px,5.6vw,80px);font-weight:600;letter-spacing:-.045em;line-height:1.02;padding:clamp(48px,8vh,80px) 24px 0;color:#F3EFE6}
.fsub{position:relative;z-index:3;font-size:18px;line-height:1.55;color:rgba(243,239,230,.8);margin:18px auto 0;max-width:470px;padding:0 20px}
.frame .paste{position:relative;z-index:3;margin:30px auto 0;max-width:480px;padding:6px;background:#F3EFE6;border-radius:16px;gap:6px}
.frame .paste input{background:transparent;box-shadow:none;height:50px;color:var(--ink)}.frame .paste input:focus{box-shadow:none}
.frame .paste button{height:50px;border-radius:11px}
.hbot{position:absolute;left:50%;bottom:44px;transform:translateX(-50%);z-index:2}
.ex{position:absolute;right:26px;bottom:20px;font-size:12px;color:rgba(243,239,230,.5);z-index:3}
/* slips */
.fslip,.tslip,.pslip{background:#fff;color:#666;font-family:'Geist Mono',monospace;font-size:11px;text-align:left;padding:16px 16px 22px;-webkit-mask:linear-gradient(#000,#000) top/100% calc(100% - 8px) no-repeat,radial-gradient(circle at 6px 8px,transparent 5px,#000 5.5px) bottom left/12px 8px repeat-x;mask:linear-gradient(#000,#000) top/100% calc(100% - 8px) no-repeat,radial-gradient(circle at 6px 8px,transparent 5px,#000 5.5px) bottom left/12px 8px repeat-x}
.fslip .c,.tslip .c,.pslip .c{text-align:center;letter-spacing:.6px;color:#999}
.fslip .c b,.tslip .c b,.pslip .c b{display:block;font-family:Inter,sans-serif;font-weight:700;font-size:17px;letter-spacing:-.03em;color:#111;margin-top:2px}
.fslip .cl,.tslip .cl,.pslip .cl{font-family:Inter,sans-serif;font-weight:600;font-size:15px;letter-spacing:-.02em;color:#111;margin:10px 0 8px;line-height:1.25}
.fslip .kv,.pslip .kv{display:flex;justify-content:space-between;gap:10px;padding:2px 0}.fslip .kv b,.pslip .kv b{font-weight:500;color:#111}
b.bad{color:#C2412D!important}b.good{color:#0E7C66!important}
.stp{margin:14px auto 0;width:max-content;padding:3px 10px;border:2.5px solid #C2412D;color:#C2412D;border-radius:6px;font-family:Inter,sans-serif;font-weight:800;font-size:15px;letter-spacing:.8px;transform:rotate(-6deg)}
.stp.held{color:#0E7C66;border-color:#0E7C66}.stp.recorded{color:#5B5E66;border-color:#5B5E66}
.fslip{position:absolute;width:214px;z-index:2;box-shadow:0 24px 40px -18px rgba(0,0,0,.45);transition:transform .6s cubic-bezier(.3,.6,.1,1)}
.fs1{left:max(40px,calc(50% - 560px));top:46%;transform:rotate(-10deg)}.fs2{right:max(40px,calc(50% - 560px));top:40%;transform:rotate(8deg)}
.fs1.on{transform:rotate(-6deg) translateY(-14px) scale(1.04)}.fs2.on{transform:rotate(4deg) translateY(-14px) scale(1.04)}
.coin{position:absolute;z-index:1;width:78px;height:78px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFE6A0,#E0A93A 60%,#A9761D);box-shadow:inset 0 -5px 8px rgba(0,0,0,.2),0 16px 26px -12px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;font-weight:800;color:#8A5E14;font-size:28px}
.c1{left:calc(50% - 330px);bottom:70px;transform:rotate(-14deg)}.c2{right:calc(50% - 320px);bottom:150px;width:54px;height:54px;font-size:19px;transform:rotate(18deg)}
.facts3{list-style:none;display:flex;justify-content:center;gap:40px;flex-wrap:wrap;padding:26px 20px 0;margin:0;font-size:14px;color:var(--ink2)}
/* sections */
.sec{padding:clamp(80px,10vw,140px) 0 0}.sec.tight{padding-top:clamp(70px,8vw,110px)}
.sec h2,.endframe h2{font-size:clamp(34px,3.6vw,50px);font-weight:600;letter-spacing:-.04em;line-height:1.05}
.split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(40px,7vw,100px);align-items:center}
.split .bt{margin-top:20px}.split .bn{margin-top:30px}
.split.rev>:first-child{justify-self:center}

.scr{height:100%;border-radius:44px;background:#FBF9F5;overflow:hidden;color:#111}
.tb{display:flex;justify-content:space-between;align-items:center;padding:16px 28px 0;font-size:13px;font-weight:600}.bt3{display:flex;gap:3px}.bt3 i{width:4px;height:9px;border-radius:1px;background:#111}
.hd{display:flex;align-items:center;gap:10px;padding:20px 22px 0}.hd b{display:block;font-size:15px}.hd small{font-size:12px;color:#888}
.post{margin:12px 22px 0;font-size:15px;line-height:1.45}.post small{display:block;color:#999;font-size:12px;margin-top:6px}
.rp{margin:14px 22px 0;padding-top:12px;border-top:1px solid #ECE7DC;display:flex;gap:10px;align-items:center;font-size:14px}.rp small{color:#888;font-size:12px}
.pslip{margin:10px 22px 0 62px;box-shadow:0 14px 30px -18px rgba(0,0,0,.35),inset 0 0 0 1px #EEE9DF}
.rowhead{display:flex;justify-content:space-between;align-items:baseline;gap:20px}.rowhead a{font-size:15px;color:var(--ink2)}
.slips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;margin-top:36px;align-items:start}
.tslip{display:block;box-shadow:0 18px 34px -22px rgba(40,30,15,.35);transition:transform .3s cubic-bezier(.3,.6,.1,1)}.tslip:hover{transform:translateY(-4px)}
.tslip .d{text-align:center;color:#999;font-size:10.5px}
.caller-card{position:relative;box-shadow:0 30px 60px -40px rgba(16,24,40,.5)}.ex2{position:absolute;right:20px;top:-26px;font-size:12px;color:var(--mute)}
/* the closing frame */
.endframe{padding:clamp(80px,10vw,140px) 20px 0}
.ef{max-width:1160px;margin:0 auto;border-radius:32px;background:linear-gradient(180deg,var(--green),var(--green2));color:#F3EFE6;display:grid;grid-template-columns:300px 1fr;gap:50px;align-items:center;padding:56px 64px}
.ef h2{color:#F3EFE6}.ef .paste{margin-top:26px;max-width:520px;padding:6px;background:#F3EFE6;border-radius:16px;gap:6px}.ef .paste input{background:transparent;box-shadow:none;height:50px}.ef .paste button{height:50px;border-radius:11px}
.foot{padding-top:60px}

/* premium hero pass */
@property --y{syntax:'<length>';inherits:false;initial-value:0px}
.frame{background:radial-gradient(70% 55% at 50% 0%,rgba(255,255,255,.10),transparent 70%),linear-gradient(180deg,#2F7BFF,#1450E6)}
.frame:after{content:'';position:absolute;inset:0;pointer-events:none;opacity:.22;mix-blend-mode:overlay;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.hbot{bottom:52px}.floor{position:absolute;left:8%;right:8%;bottom:-22px;height:26px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.38),transparent);z-index:-1}
.fslip{position:absolute;width:224px;padding:0;background:none;-webkit-mask:none;mask:none;z-index:2;transform:rotate(var(--r)) translateY(var(--y)) scale(var(--k,1));animation:bob 7s ease-in-out infinite;transition:--k .6s cubic-bezier(.3,.6,.1,1),filter .6s;filter:drop-shadow(0 26px 22px rgba(0,0,0,.32))}
.fin{height:236px;padding:20px 18px 22px;display:flex;flex-direction:column;background:linear-gradient(90deg,#FFFFFF 0%,#FBFAF7 55%,#EFECE5 100%);-webkit-mask:radial-gradient(circle at 6px 0,transparent 5px,#000 5.5px) top left/12px 51% repeat-x,radial-gradient(circle at 6px 100%,transparent 5px,#000 5.5px) bottom left/12px 51% repeat-x;mask:radial-gradient(circle at 6px 0,transparent 5px,#000 5.5px) top left/12px 51% repeat-x,radial-gradient(circle at 6px 100%,transparent 5px,#000 5.5px) bottom left/12px 51% repeat-x}
.fin .c{font-size:10.5px;letter-spacing:.8px;text-transform:uppercase;color:#9A9A94}.fin .c b{font-size:18px;text-transform:none;letter-spacing:-.03em;margin-top:3px}
.fin .cl{font-size:15.5px;margin:12px 0 10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fin .kv{border-top:1px dashed #E2DED5;padding:6px 0 4px}
.fin .stp{margin-top:auto}
.fs1{--r:-9deg;left:max(40px,calc(50% - 570px));top:44%}.fs2{--r:7deg;right:max(40px,calc(50% - 570px));top:38%;animation-delay:-3.5s}
.fslip.on{--k:1.05;filter:drop-shadow(0 34px 26px rgba(0,0,0,.38))}
@keyframes bob{0%,100%{--y:0px}50%{--y:-9px}}
.coin{position:absolute;z-index:1;width:84px;height:84px;filter:drop-shadow(0 18px 14px rgba(0,0,0,.35));animation:bob 6s ease-in-out infinite;transform:rotate(var(--r)) translateY(var(--y))}
.c1{--r:-16deg;left:calc(50% - 360px);bottom:76px;animation-delay:-1s}.c2{--r:14deg;width:58px;height:58px;right:calc(50% - 330px);bottom:170px;animation-delay:-2.6s}.c3{--r:24deg;width:40px;height:40px;left:calc(50% - 470px);top:30%;opacity:.9;animation-delay:-4s}
.pbw.l .eyes{transform:translateX(-30px)}.pbw.r .eyes{transform:translateX(30px)}
@media (prefers-reduced-motion:reduce){.fslip,.coin{animation:none}}

/* a realistic phone showing a real X thread */
.iph{position:relative;justify-self:center;width:min(372px,100%);aspect-ratio:372/770;border-radius:62px;padding:5px;background:linear-gradient(145deg,#5E6066,#2A2B2F 22%,#1A1B1E 50%,#3B3C41 80%,#6A6C72);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18),0 50px 80px -40px rgba(16,24,40,.55),0 24px 40px -24px rgba(0,0,0,.4)}
.iph>i{position:absolute;width:4px;border-radius:2px;background:linear-gradient(90deg,#2A2B2F,#55575C)}
.iph .b1{left:-3px;top:118px;height:30px}.iph .b2{left:-3px;top:170px;height:56px}.iph .b3{left:-3px;top:236px;height:56px}.iph .b4{right:-3px;top:190px;height:88px;background:linear-gradient(270deg,#2A2B2F,#55575C)}
.ibz{height:100%;border-radius:57px;background:#000;padding:9px}
.iscr{position:relative;height:100%;border-radius:48px;background:#fff;overflow:hidden;color:#0F1419;font-family:-apple-system,'SF Pro Text',Inter,system-ui,sans-serif}
.isb{height:50px;display:flex;align-items:center;justify-content:space-between;padding:0 26px 0 32px;font-size:15px;font-weight:600}
.iisl{position:absolute;left:50%;top:11px;width:104px;height:31px;margin-left:-52px;border-radius:20px;background:#000}
.iic{display:flex;align-items:center;gap:5px}.iic svg{height:11px;fill:#0F1419}.ibat{width:24px;height:12px;border-radius:3.5px;border:1.3px solid rgba(15,20,25,.4);padding:1.3px;position:relative}.ibat i{display:block;height:100%;width:78%;border-radius:1.5px;background:#0F1419}.ibat:after{content:'';position:absolute;right:-3.5px;top:3.2px;width:1.8px;height:3.6px;border-radius:0 1px 1px 0;background:rgba(15,20,25,.4)}
.ihd{display:flex;align-items:center;gap:22px;height:46px;padding:0 16px;font-size:18px}.ihd svg{width:22px;height:22px}
.twp{padding:6px 16px 0}.twh{display:flex;align-items:center;gap:10px}.twh .av{width:40px;height:40px}.twh b{display:block;font-size:15px}.twh small{font-size:14px;color:#536471}
.twt{font-size:17px;line-height:1.35;margin:12px 0 0}.twm{font-size:14px;color:#536471;margin:12px 0 0;padding-bottom:10px;border-bottom:1px solid #EFF3F4}.twm b{color:#0F1419}
.twa{display:flex;justify-content:space-between;align-items:center;color:#536471;font-size:12.5px}.twa span{display:flex;align-items:center;gap:4px}.twa svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.twa.big{padding:10px 4px;border-bottom:1px solid #EFF3F4}.twa.big svg{width:20px;height:20px}.twa span:last-child{gap:14px}
.twr{display:flex;gap:10px;padding:12px 16px 0}.twav{width:40px;height:40px;border-radius:50%;background:#F3EFE6;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 1px rgba(0,0,0,.06)}
.twbody{flex:1;min-width:0}.twn{font-size:15px;display:flex;gap:5px;align-items:baseline}.twn small{color:#536471;font-size:14px}
.twt2{font-size:15px;line-height:1.35;margin:2px 0 0}
.twcard{margin:10px 0 10px;border-radius:16px;border:1px solid #CFD9DE;background:#F3EFE6;padding:14px 16px;overflow:hidden}
.twcard .pslip{margin:0;box-shadow:0 10px 20px -14px rgba(0,0,0,.4);font-size:10px;padding:12px 12px 18px}.twcard .pslip .c b{font-size:15px}.twcard .pslip .cl{font-size:13.5px;margin:7px 0 6px}.twcard .stp{font-size:12.5px;margin-top:9px}
.ihome{position:absolute;left:50%;bottom:8px;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:#0F1419}
.twcomp{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:10px;padding:12px 16px 30px;border-top:1px solid #EFF3F4;background:#fff;font-size:15px;color:#536471}.twcomp b{margin-left:auto;background:#0F1419;color:#fff;font-size:14px;padding:7px 16px;border-radius:999px;opacity:.5}
.twme{width:32px;height:32px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#9CC4E8,#3E6E9C)}
.twh .av{background:radial-gradient(circle at 35% 30%,#F5C27A,#C4622D)}

/* the receipt that explains itself */
.sechead{text-align:center;max-width:640px;margin:0 auto}.sechead .bt{margin:16px auto 0}
.tape{max-width:760px;margin:48px auto 0;background:linear-gradient(90deg,#fff,#FBFAF7 60%,#F2EFE8);padding:36px 44px 40px;font-family:'Geist Mono',monospace;color:#6A6A64;filter:drop-shadow(0 30px 30px rgba(40,30,15,.18));-webkit-mask:radial-gradient(circle at 7px 0,transparent 6px,#000 6.5px) top left/14px 51% repeat-x,radial-gradient(circle at 7px 100%,transparent 6px,#000 6.5px) bottom left/14px 51% repeat-x;mask:radial-gradient(circle at 7px 0,transparent 6px,#000 6.5px) top left/14px 51% repeat-x,radial-gradient(circle at 7px 100%,transparent 6px,#000 6.5px) bottom left/14px 51% repeat-x}
.tph{display:flex;justify-content:space-between;align-items:baseline;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#A09E96;padding-bottom:18px;border-bottom:1.5px dashed #DDD8CD}.tph b{font-family:Inter,sans-serif;font-size:22px;letter-spacing:-.04em;text-transform:none;color:#111}
.tpl{list-style:none;margin:0;padding:6px 0 0}
.tpl li{display:grid;grid-template-columns:92px 1fr;gap:18px;padding:16px 0;border-bottom:1px dashed #E6E1D7}
.tpl time{font-size:13px;color:#8A887F;padding-top:2px}.tpl b{display:block;font-family:Inter,sans-serif;font-weight:600;font-size:17px;letter-spacing:-.02em;color:#111}.tpl span{display:block;margin-top:4px;font-size:13px;line-height:1.5}
.tpf{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-top:24px;font-size:12px;color:#A09E96}.tpf .stp{margin:0;font-size:22px;padding:5px 16px;border-width:3px}
.endframe .ef{background:radial-gradient(70% 70% at 20% 0%,rgba(255,255,255,.1),transparent 70%),linear-gradient(180deg,#2F7BFF,#1450E6)}
.efbot{display:flex;justify-content:center}
.foot-in{align-items:center}
/* phone: premium, not squeezed */
@media (max-width:900px){
 .nav{height:64px}.brand{font-size:19px}
 .frame-wrap{padding:4px 12px 0}.frame{border-radius:28px;padding:0 0 calc(312px * .52 + 64px)}
 .frame h1{font-size:44px;padding:44px 20px 0;letter-spacing:-.05em}.fsub{font-size:16px;margin-top:14px}
 .frame .paste{margin:26px 18px 0}
 .frame .coin{display:block!important}.frame .coin.c3{display:none!important}.frame .c1{width:52px;height:52px;left:22px;bottom:40px;z-index:3}.frame .c2{width:38px;height:38px;right:26px;bottom:150px;z-index:3}
 .hbot .pbw{--s:.52!important}.hbot{bottom:40px}
 .facts3{gap:6px;padding:18px 8px 0}.facts3{flex-wrap:nowrap}.facts3 li{white-space:nowrap;background:#fff;border-radius:999px;padding:7px 11px;font-size:12px;box-shadow:0 1px 2px rgba(16,24,40,.05)}
 .sec{padding-top:72px}.sec h2,.endframe h2{font-size:34px}
 .iph{width:100%;aspect-ratio:auto;border-radius:22px;padding:0;background:none;box-shadow:0 24px 50px -30px rgba(16,24,40,.45)}
 .iph>i,.isb,.ihd,.ihome,.twcomp{display:none}.ibz{padding:0;border-radius:22px;background:none}.iscr{border-radius:22px;padding:6px 0 14px;box-shadow:inset 0 0 0 1px #E6E1D7}
 .tape{margin-top:32px;padding:26px 20px 30px}.tpl li{grid-template-columns:1fr;gap:4px}.tph b{font-size:19px}.tpf{flex-direction:column;align-items:flex-start;gap:14px}
 .caller-card{padding:20px}
 .endframe{padding:72px 12px 0}.ef{border-radius:28px;gap:18px;padding:36px 20px 28px}
 .foot{padding:44px 0 34px}.foot-in{flex-direction:column;align-items:flex-start;gap:16px}.foot-in{flex-direction:column-reverse!important;align-items:stretch!important;gap:22px!important}.foot nav{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}.foot nav a{padding:8px 0;font-size:15px;color:var(--ink)}.foot-in>span{font-size:13px;color:var(--mute)}
}

/* the thread plays */
.twtyping{display:flex;align-items:center;gap:8px;padding:0 16px;font-size:14px;color:#536471;max-height:0;opacity:0;overflow:hidden;transition:max-height .4s,opacity .3s,padding .4s}
.twtyping i{width:5px;height:5px;border-radius:3px;background:#8B98A5;animation:tdot 1s infinite}.twtyping i:nth-of-type(2){animation-delay:.15s}.twtyping i:nth-of-type(3){animation-delay:.3s}
@keyframes tdot{0%,100%{opacity:.25;transform:none}50%{opacity:1;transform:translateY(-2px)}}
.twrw{position:relative}.twtyping{position:absolute;left:0;right:0;top:0;z-index:2}.iph.pread .twtyping{max-height:64px;opacity:1;padding:12px 16px}
.js .iph .twr{opacity:0;transform:translateY(12px);transition:opacity .45s,transform .6s cubic-bezier(.3,.6,.1,1)}
.js .iph.preply .twr{opacity:1;transform:none}
.js .iph .twc{clip-path:inset(0 0 100% 0);transition:clip-path 1.1s cubic-bezier(.45,.1,.2,1) .3s}
.js .iph.preply .twc{clip-path:inset(0 0 -2px 0)}
.js .iph .twc .stp{opacity:0}
.js .iph.pstamp .twc .stp{animation:slam .42s cubic-bezier(.2,.9,.3,1.2) forwards}
@keyframes slam{0%{opacity:0;transform:rotate(-6deg) scale(2.2)}70%{opacity:1;transform:rotate(-6deg) scale(.94)}100%{opacity:1;transform:rotate(-6deg) scale(1)}}
.twa em{font-style:normal;font-variant-numeric:tabular-nums}
@media (prefers-reduced-motion:reduce){.js .iph .twr,.js .iph .twc,.js .iph .twc .stp{opacity:1;transform:none;clip-path:none;animation:none}.twtyping{display:none}}

/* inner pages */
.pframe{height:auto;min-height:0;text-align:left;padding:clamp(44px,6vw,72px) clamp(28px,5vw,72px)}
.pf-in{position:relative;z-index:3;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:40px;align-items:center}
.pframe h1{padding:0;font-size:clamp(40px,4.6vw,64px);text-align:left}.pframe .fsub{margin:18px 0 0;padding:0;max-width:520px}
.pk{font-size:14px;font-weight:600;color:#D6E4FF;margin:0 0 16px}
.pf-bot{justify-self:center}
.find{display:flex;gap:6px;padding:6px;background:#F3EFE6;border-radius:16px;width:100%;max-width:420px;justify-self:end}.find input{flex:1;min-width:0;height:50px;border:0;background:transparent;padding:0 14px;font:inherit;font-size:16px;color:var(--ink);outline:0}.find button{height:50px;padding:0 20px;border:0;border-radius:11px;background:var(--btn);color:#F3EFE6;font:inherit;font-weight:600;cursor:pointer}
.steps2{display:grid;gap:clamp(56px,7vw,96px)}
.st2>*{min-width:0}.st2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(36px,6vw,90px);align-items:center}
.st2:nth-child(even) .stx{order:2}
.no{display:inline-flex;width:40px;height:40px;border-radius:12px;align-items:center;justify-content:center;background:var(--ink);color:#F3EFE6;font-weight:700;font-size:16px;margin-bottom:22px}
.stx h3{font-size:clamp(28px,2.8vw,38px);font-weight:600;letter-spacing:-.035em;line-height:1.1}.stx .bt{margin-top:14px}
.viz2{background:#fff;border-radius:28px;padding:clamp(28px,4vw,48px);min-height:280px;display:flex;flex-direction:column;justify-content:center;box-shadow:0 30px 60px -44px rgba(16,24,40,.45)}
.v-paste{display:flex;gap:6px;padding:6px;border-radius:14px;background:#F3EFE6}.v-paste span{flex:1;min-width:0;display:flex;align-items:center;padding:0 12px;font-size:14px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.v-paste b{background:var(--btn);color:#F3EFE6;padding:12px 16px;border-radius:10px;font-size:14px}
.v-cap{margin-top:16px;font-size:14px;color:var(--ink2)}
.v-pin{display:flex;align-items:center;gap:16px}.v-post{display:flex;gap:10px;align-items:center;background:#F3EFE6;border-radius:16px;padding:14px 16px}.v-post b{display:block;font-size:14px}.v-post small{font-size:12.5px;color:var(--ink2);font-variant-numeric:tabular-nums}
.v-arrow{flex:1;min-width:24px;height:2px;background:repeating-linear-gradient(90deg,var(--green) 0 6px,transparent 6px 11px);position:relative}.v-arrow:after{content:'';position:absolute;right:-2px;top:-4px;border:5px solid transparent;border-left:7px solid var(--green)}
.v-block{background:var(--green);color:#F3EFE6;border-radius:16px;padding:14px 18px}.v-block small{display:block;font-size:12px;opacity:.75}.v-block b{font-family:'Geist Mono',monospace;font-size:18px;font-weight:500}
.v-tbl{width:100%;border-collapse:collapse;font-size:15px}.v-tbl th{text-align:right;font-size:12px;font-weight:500;color:var(--mute);padding:0 0 12px}.v-tbl td{padding:12px 0;border-top:1px solid #EFEBE2;text-align:right;font-family:'Geist Mono',monospace;color:var(--ink)}.v-tbl td:first-child,.v-tbl th:first-child{text-align:left;font-family:Inter,sans-serif;color:var(--ink2)}.v-tbl td.bad{color:#C2412D}
.v-slip{margin:0 auto;width:min(260px,100%);box-shadow:0 24px 40px -24px rgba(0,0,0,.35),inset 0 0 0 1px #EEE9DF}
.rl{max-width:920px;margin:44px auto 0;background:#fff;border-radius:28px;padding:8px clamp(20px,3vw,36px)}
.rlr{display:grid;grid-template-columns:200px 1fr auto;gap:24px;align-items:center;padding:22px 0;border-top:1px solid #EFEBE2}.rlr:first-child{border-top:0}
.rlr b{font-size:17px;letter-spacing:-.02em}.rlr p{font-size:15px;line-height:1.55;color:var(--ink2)}.rlo{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.rlo .tag{font-style:normal;white-space:nowrap}
.narrow2{max-width:920px}
.note2{font-size:14px;color:var(--ink2);max-width:360px;text-align:right}
.brd{margin-top:28px;background:#fff;border-radius:24px;padding:6px 10px}
.br,.rr{display:flex;align-items:center;gap:14px;padding:14px 12px;border-radius:16px;transition:background .2s}.br:hover,.rr:hover{background:#F8F6F1}.br+.br,.rr+.rr{box-shadow:0 -1px 0 #EFEBE2}
.brk{width:26px;font-family:'Geist Mono',monospace;font-size:14px;color:var(--mute);text-align:center}.br.top .brk{color:var(--green);font-weight:600}
.cav{width:42px;height:42px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:16px}
.brn{flex:1;min-width:0}.brn b{display:block;font-size:16px;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.brn small{font-size:13px;color:var(--ink2)}
.brbar{width:140px;height:8px;border-radius:4px;background:#F1D9D3;overflow:hidden}.brbar i{display:block;height:100%;background:var(--green);border-radius:4px}
.brp{width:56px;text-align:right;font-size:20px;font-weight:600;letter-spacing:-.03em}.brp.good{color:var(--ok)}.brp.bad{color:#C2412D}
.rr .tag{font-style:normal;white-space:nowrap}
.emp{margin-top:28px;background:#fff;border-radius:24px;padding:36px;display:flex;gap:32px;align-items:center}.emp b{font-size:20px;letter-spacing:-.02em}.emp p{margin:8px 0 20px;color:var(--ink2);line-height:1.6;max-width:440px}
@media (max-width:900px){
 .frame.pframe{padding:40px 22px 36px!important}.st2>*,.steps2>*{min-width:0}.v-arrow{display:none!important}.v-pin{gap:12px}.pf-in{grid-template-columns:1fr;gap:28px}.pframe h1{font-size:40px}.pf-bot{display:none}.find{justify-self:stretch;max-width:none}
 .st2{grid-template-columns:1fr;gap:24px}.st2:nth-child(even) .stx{order:0}.viz2{min-height:0;padding:24px;border-radius:22px}
 .v-pin{flex-direction:column;align-items:stretch}.v-arrow{width:2px;height:26px;flex:none;margin:0 auto;background:repeating-linear-gradient(180deg,var(--green) 0 6px,transparent 6px 11px)}.v-arrow:after{right:-4px;top:auto;bottom:-4px;border:5px solid transparent;border-top:7px solid var(--green)}
 .rlr{grid-template-columns:1fr;gap:8px}.rlo{justify-content:flex-start}
 .rowhead{flex-direction:column;align-items:flex-start;gap:8px}.note2{text-align:left}
 .brbar{display:none}.brd{padding:4px}.br,.rr{gap:12px;padding:12px 10px}
 .emp{flex-direction:column;text-align:center;padding:28px 22px}.emp p{margin-left:auto;margin-right:auto}
}

/* how it works: the stage */
.hwx{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(28px,5vw,64px);align-items:center}
.hwm{display:none}
@media (max-width:900px){
 .hwx{display:none}
 .hwm{display:grid;gap:26px;list-style:none;padding-top:0;padding-bottom:0}
 .hwm li{display:flex;gap:14px;align-items:flex-start}
 .hwm .hw-n{background:var(--ink);color:#F3EFE6;flex:none}
 .hwm b{display:block;font-size:18px;letter-spacing:-.02em;line-height:1.3;margin-top:3px}
 .hwm p{font-size:16px;line-height:1.5;color:var(--ink2);margin-top:4px}
}
.hw-steps{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.hw-steps li{position:relative;border-radius:20px;overflow:hidden;transition:background .3s}
.hw-steps li.on{background:#fff;box-shadow:0 20px 40px -32px rgba(16,24,40,.45)}
.hw-steps button{all:unset;cursor:pointer;display:flex;gap:16px;padding:20px 22px;width:100%;box-sizing:border-box}
.hw-steps button:focus-visible{outline:2px solid var(--green);outline-offset:-2px;border-radius:20px}
.hw-n{flex:none;width:32px;height:32px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;background:#E6E1D6;color:var(--ink2);transition:.3s}
.hw-steps li.on .hw-n{background:var(--ink);color:#F3EFE6}
.hw-steps b{display:block;font-size:18px;letter-spacing:-.02em;color:var(--ink2);transition:color .3s}.hw-steps li.on b{color:var(--ink)}
.hw-steps small{display:block;max-height:0;overflow:hidden;opacity:0;font-size:14.5px;line-height:1.55;color:var(--ink2);transition:max-height .5s,opacity .4s,margin .4s}
.hw-steps li.on small{max-height:120px;opacity:1;margin-top:8px}
.hw-steps li>i{position:absolute;left:22px;right:22px;bottom:0;height:2px;background:#EFEBE2;opacity:0}
.hw-steps li.on>i{opacity:1}.hw-steps li.on>i:after{content:'';display:block;height:100%;width:0;background:var(--green);animation:hwfill var(--hwt,5s) linear forwards}
.hwx.paused .hw-steps li.on>i:after{animation:none;width:100%}
@keyframes hwfill{to{width:100%}}
.hw-stage{position:relative;height:500px;border-radius:32px;overflow:hidden;background:radial-gradient(70% 60% at 50% 0%,rgba(255,255,255,.1),transparent 70%),linear-gradient(180deg,#2F7BFF,#1450E6)}
.hw-scene{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:40px;opacity:0;transform:translateY(14px);transition:opacity .5s,transform .6s cubic-bezier(.3,.6,.1,1);pointer-events:none}
.hw-scene.on{opacity:1;transform:none}
.hw-post{width:min(420px,100%);background:#fff;border-radius:20px;padding:18px 20px;color:#0F1419;box-shadow:0 30px 50px -30px rgba(0,0,0,.5)}.hw-post p{font-size:16px;line-height:1.4;margin:10px 0 8px}.hw-post>small{font-size:13px;color:#536471}
.hw-post .twh .av{width:38px;height:38px}
.hw-paste{width:min(420px,100%);display:flex;gap:6px;padding:6px;border-radius:16px;background:#F3EFE6}.hw-paste b{flex:none;background:var(--btn);color:#F3EFE6;padding:13px 18px;border-radius:11px;font-size:14px}
.hw-type{flex:1;min-width:0;display:flex;align-items:center;padding:0 12px;font-size:14px;color:var(--ink);white-space:nowrap;overflow:hidden}
.hw-scene.on .hw-type{animation:hwtype 1.6s steps(32) .4s both}
.hw-type:after{content:'';width:1.5px;height:18px;margin-left:2px;background:var(--ink);animation:blinkc 1s steps(1) infinite}
@keyframes hwtype{from{max-width:0}to{max-width:100%}}@keyframes blinkc{50%{opacity:0}}
.hw-time{text-align:center;color:#F3EFE6}.hw-time small{display:block;font-size:13px;opacity:.7}.hw-time b{display:block;font-family:'Geist Mono',monospace;font-weight:500;font-size:44px;letter-spacing:-.02em;margin:4px 0}.hw-time span{font-size:13px;opacity:.7}
.hw-chain{display:flex;gap:10px}
.hw-blk{width:112px;border-radius:14px;padding:12px;background:rgba(255,255,255,.08);color:rgba(243,239,230,.7);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);transition:transform .5s,background .5s}
.hw-blk small{display:block;font-size:11px;opacity:.7}.hw-blk b{display:block;font-family:'Geist Mono',monospace;font-weight:500;font-size:13px;margin:3px 0}.hw-blk span{font-family:'Geist Mono',monospace;font-size:11px;opacity:.7}
.hw-scene.on .hw-blk.hit{background:#F3EFE6;color:var(--ink);transform:translateY(-8px);box-shadow:0 20px 30px -18px rgba(0,0,0,.5);transition-delay:.4s}
.hw-cap{font-size:14px;color:rgba(243,239,230,.75);text-align:center}
.hw-cmp{display:grid;grid-template-columns:1fr 1fr;gap:14px;width:min(520px,100%)}
.hw-cmp>div{background:#fff;border-radius:20px;padding:20px;box-shadow:0 30px 50px -30px rgba(0,0,0,.5)}.hw-cmp small{display:block;font-size:12px;color:var(--mute);margin-bottom:12px}
.hw-row{display:flex;justify-content:space-between;font-size:14px;color:var(--ink2);margin-top:10px}.hw-row b{font-family:'Geist Mono',monospace;font-weight:500;color:var(--ink)}.hw-row b.bad{color:#C2412D}
.hw-bar{display:block;height:8px;border-radius:4px;background:#EFEBE2;margin-top:8px;overflow:hidden;position:relative}.hw-bar:after{content:'';position:absolute;inset:0;width:var(--w);border-radius:4px;background:var(--green);transform-origin:left;transform:scaleX(0);transition:transform 1s cubic-bezier(.3,.6,.1,1) .3s}.hw-bar.r:after{background:#C2412D}
.hw-scene.on .hw-bar:after{transform:scaleX(1)}
.hw-print{display:flex;flex-direction:column;align-items:center}
.hw-slip{width:236px;margin:-14px 0 0;position:relative;z-index:1;clip-path:inset(0 0 100% 0);box-shadow:0 24px 40px -20px rgba(0,0,0,.5)}
.hw-print .pbw{position:relative;z-index:2}
.hw-scene.on .hw-slip{clip-path:inset(0 0 -4px 0);transition:clip-path 1.2s cubic-bezier(.45,.1,.2,1) .3s}
.hw-slip .stp{opacity:0}.hw-scene.on .hw-slip .stp{animation:slam .42s cubic-bezier(.2,.9,.3,1.2) 1.6s forwards}
@media (prefers-reduced-motion:reduce){.hw-scene,.hw-scene.on .hw-type,.hw-bar:after,.hw-slip{transition:none;animation:none}.hw-slip{clip-path:none}.hw-slip .stp{opacity:1}}
/* faq */
.fq{display:grid;grid-template-columns:300px minmax(0,1fr);gap:clamp(24px,4vw,48px);align-items:start;max-width:1080px}
.fq-side{position:sticky;top:100px}.fq-card{padding:0;display:flex;flex-direction:column;align-items:flex-start;gap:10px}.fq-card b{font-size:19px;letter-spacing:-.02em;margin-top:8px}.fq-card p{font-size:14.5px;line-height:1.6;color:var(--ink2)}.fq-card .bn{margin-top:8px;height:46px}.fq-card .ul{font-size:14px;color:var(--ink2)}
.fq-list{padding:0}
.fq-list details{border-top:1px solid #EFEBE2}.fq-list details:first-child{border-top:0}
.fq-list summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:20px;padding:22px 0;font-size:17px;font-weight:600;letter-spacing:-.015em}.fq-list summary::-webkit-details-marker{display:none}
.fq-list summary i{flex:none;width:28px;height:28px;border-radius:9px;background:#F3EFE6;position:relative;transition:transform .3s,background .3s}.fq-list summary i:before,.fq-list summary i:after{content:'';position:absolute;left:8px;right:8px;top:13.25px;height:1.5px;border-radius:1px;background:var(--ink)}.fq-list summary i:after{transform:rotate(90deg);transition:transform .3s}
.fq-list details[open] summary i{background:var(--ink)}.fq-list details[open] summary i:before,.fq-list details[open] summary i:after{background:#F3EFE6}.fq-list details[open] summary i:after{transform:rotate(0)}
.fq-list details p{padding:0 48px 24px 0;font-size:15.5px;line-height:1.65;color:var(--ink2)}
/* receipts list */
.seg{display:inline-flex;gap:4px;padding:5px;border-radius:14px;background:rgba(0,0,0,.18);justify-self:end;flex-wrap:wrap}.seg a{padding:10px 16px;border-radius:10px;font-size:14px;color:rgba(243,239,230,.8)}.seg a.on{background:#F3EFE6;color:var(--ink);font-weight:600}
.rgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.rcd{display:flex;flex-direction:column;gap:14px;background:#fff;border-radius:22px;padding:22px 24px;transition:transform .25s cubic-bezier(.3,.6,.1,1),box-shadow .25s}.rcd:hover{transform:translateY(-3px);box-shadow:0 24px 40px -30px rgba(16,24,40,.45)}
.rcd-h{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--mute)}.rcd-h .tag{font-style:normal}
.rcd-c{font-size:18px;font-weight:600;letter-spacing:-.02em;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rcd-f{display:flex;align-items:center;gap:10px;margin-top:auto}.rcd-f .cav{width:32px;height:32px;font-size:13px}.rcd-f b{display:block;font-size:14px}.rcd-f small{font-size:13px;color:var(--ink2)}
/* receipt page */
.rcp{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(32px,5vw,72px);align-items:start;padding-top:12px}
.rc-stage{position:sticky;top:96px;border-radius:32px;padding:clamp(36px,5vw,64px) 24px;display:flex;justify-content:center;background:radial-gradient(70% 60% at 50% 0%,rgba(255,255,255,.1),transparent 70%),linear-gradient(180deg,#2F7BFF,#1450E6)}
.rc-sl{width:min(400px,100%);filter:drop-shadow(0 30px 30px rgba(0,0,0,.35))}.rc-sl .slip{margin:0;box-shadow:none}
.rc-body{padding-top:clamp(8px,2vw,24px)}
.rc-k{font-size:14px;font-weight:600;margin:0 0 10px;color:var(--ink2)}.rc-k.held{color:var(--ok)}.rc-k.broke{color:#C2412D}
.rc-v{font-size:clamp(44px,5vw,72px);font-weight:600;letter-spacing:-.05em;line-height:1}.rc-v.held{color:var(--ok)}.rc-v.broke{color:#C2412D}
.rc-t{margin-top:18px;font-size:17px;line-height:1.6;color:var(--ink2)}.rc-t a{color:var(--ink)}
.rc-x{margin-top:24px;background:#fff;border-radius:20px;padding:18px 20px;color:#0F1419}.rc-x .twh .cav{width:40px;height:40px}.rc-x p{font-size:15.5px;line-height:1.45;margin:12px 0 10px;white-space:pre-line;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}.rc-x a{font-size:13px;color:#536471}
.rc-act{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}.rc-act.sm{margin-top:10px}
.pill,.rc-act .follow{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:54px;padding:0 20px;border-radius:14px;background:#fff;color:var(--ink);font:inherit;font-weight:600;font-size:15px;border:0;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(16,24,40,.1)}
.rc-act.sm .follow{height:42px;font-size:14px;border-radius:12px;padding:0 16px}.pill:hover,.rc-act .follow:hover{background:#FBFAF7}.rc-act .follow.on{background:var(--ink);color:#F3EFE6}
.rc-pn{margin-top:36px;padding:0}.rc-pn:first-of-type{margin-top:28px}.rc-pn h3{font-size:16px;letter-spacing:-.01em;margin-bottom:12px}.rc-pn p{font-size:15px;line-height:1.6;color:var(--ink2)}.rc-pn .proof{margin-top:12px;font-size:12.5px;color:var(--mute)}
.rc-pn .tl{margin:0}
.rc-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.rc-links a{padding:9px 14px;border-radius:999px;background:#E9E4D9;font-size:14px;color:var(--ink)}.rc-links a:hover{background:#E1DBCD}
@media (max-width:900px){
 .hwx{grid-template-columns:1fr}.hw-stage{order:-1;height:420px;border-radius:26px}.hw-scene{padding:24px}.hw-chain{gap:6px}.hw-blk{width:auto;flex:1;padding:10px 8px}.hw-blk b{font-size:11px}.hw-blk:first-child,.hw-blk:last-child{display:none}.hw-time b{font-size:36px}.hw-cmp{grid-template-columns:1fr;gap:10px}.hw-cmp>div{padding:14px 16px}.hw-cmp small{margin-bottom:4px}
 .fq{grid-template-columns:1fr}.fq-side{position:static;order:2}.fq-list{padding:0}.fq-list details p{padding-right:0}
 .seg{justify-self:stretch;flex-wrap:nowrap}.seg a{flex:1;text-align:center;padding:10px 4px;font-size:13px;white-space:nowrap}.rgrid{grid-template-columns:1fr}
 .rcp{grid-template-columns:minmax(0,1fr)}.rcp>*{min-width:0}.rc-sl .slip *{overflow-wrap:anywhere}.rc-stage{position:static;border-radius:26px;padding:30px 16px}
}

.sub2{margin-top:12px;max-width:600px;text-wrap:balance}
.rl4{max-width:960px;margin:56px auto 0;display:grid;gap:34px}
.rl4>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:48px;align-items:baseline}
.rl4 dt{font-size:clamp(21px,2.3vw,27px);font-weight:600;letter-spacing:-.025em;line-height:1.2;color:var(--ink)}
.rl4 dd{margin:0;font-size:17px;line-height:1.55;color:var(--ink2)}
.rl4-n dt{color:var(--mute)}
.rl4-foot{max-width:960px;margin:64px auto 0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:48px}
.rl4-foot p{font-size:15.5px;line-height:1.6;color:var(--ink2)}.rl4-foot b{display:block;color:var(--ink);margin-bottom:4px}
@media (max-width:700px){.rl4{gap:28px;margin-top:40px}.rl4>div{grid-template-columns:minmax(0,1fr);gap:6px}.rl4-foot{grid-template-columns:minmax(0,1fr);gap:20px;margin-top:44px}}
.rl2{max-width:920px;margin:44px auto 0;background:#fff;border-radius:28px;padding:8px clamp(22px,3.4vw,40px)}
.rl2r{display:grid;grid-template-columns:240px 1fr;gap:28px;padding:26px 0;border-top:1px solid #EFEBE2}.rl2r:first-child{border-top:0}
.rl2r b{display:block;font-size:18px;letter-spacing:-.02em}.rl2r small{display:block;margin-top:6px;font-size:14px;color:var(--mute)}
.rl2r p{display:flex;gap:12px;align-items:baseline;font-size:15.5px;line-height:1.55;color:var(--ink2)}.rl2r p+p{margin-top:8px}
.rl2r em{font-style:normal;font-weight:600;color:var(--ink)}
.dot{flex:none;width:8px;height:8px;border-radius:50%;transform:translateY(-1px)}.dot.g{background:var(--ok)}.dot.r{background:#C2412D}.dot.n{background:#A8A49A}
.rl2n{padding-left:20px;font-size:14px!important;color:var(--mute)!important}
.rl2-foot{max-width:920px;margin:16px auto 0;display:grid;grid-template-columns:1fr 1fr;gap:16px}.rl2-foot>div{background:#E9E4D9;border-radius:22px;padding:22px 26px}.rl2-foot b{font-size:16px}.rl2-foot p{margin-top:8px;font-size:15px;line-height:1.6;color:var(--ink2)}
@media (max-width:900px){.rl2r{grid-template-columns:1fr;gap:14px}.rl2-foot{grid-template-columns:1fr}}

.ghost-b{position:relative;margin-top:28px}
.gb{margin-top:0;filter:saturate(.2);opacity:.55;pointer-events:none;-webkit-mask:linear-gradient(#000 30%,rgba(0,0,0,.35));mask:linear-gradient(#000 30%,rgba(0,0,0,.35))}
.gb .gc{background:#E6E1D6}.gl{display:block;height:10px;border-radius:5px;background:#E6E1D6}.gl.s{height:8px;margin-top:8px;background:#EFEBE2}
.gb .brp{color:var(--mute)}
.gcard{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(380px,calc(100% - 32px));background:#fff;border-radius:24px;padding:24px 28px 26px;text-align:center;display:flex;flex-direction:column;align-items:center;box-shadow:0 30px 60px -30px rgba(16,24,40,.45),0 0 0 1px rgba(16,24,40,.04)}
.gcard b{margin-top:12px;font-size:19px;letter-spacing:-.02em}.gcard p{margin:6px 0 18px;font-size:15px;color:var(--ink2);text-wrap:balance}.gcard .bn{height:46px}
@media (max-width:900px){.ghost-b .brd{padding:4px}.gl{max-width:40vw}.gcard{top:28px;transform:translateX(-50%)}}

.dv{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;align-items:start}
.dv-pn{padding:0}.dv-pn+.dv-pn{margin-top:44px}.dv-pn h3{font-size:18px;letter-spacing:-.02em;margin-bottom:8px}
.dv-ep{padding:16px 0;border-top:1px solid #EFEBE2}.dv-ep:first-of-type{border-top:0}
.dv-ep code{font-family:'Geist Mono',monospace;font-size:14px;color:var(--ink)}.dv-ep code b{font-weight:600;color:var(--green);margin-right:6px}
.dv-ep p{margin-top:6px;font-size:15px;line-height:1.6;color:var(--ink2)}
.dv-sg{display:flex;gap:14px;align-items:baseline;padding:10px 0}.dv-sg .tag{flex:none;width:84px;margin:0!important;box-sizing:border-box;padding:4px 0;border-radius:8px;text-align:center;font-style:normal;font-size:13px;font-weight:600}.dv-sg p{font-size:15px;line-height:1.55;color:var(--ink2)}
.dv-un{background:#EFEBE2;color:var(--ink2)}.dv-note{margin-top:14px;font-size:13.5px;line-height:1.6;color:var(--mute)}
.dv-side{position:sticky;top:96px}
.dv-code{background:#101828;border-radius:20px;overflow:hidden}.dv-code+.dv-code{margin-top:12px}
.dv-bar{display:flex;align-items:center;gap:6px;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.08)}.dv-bar i{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.16)}.dv-bar span{margin-left:8px;font-size:12px;color:rgba(243,239,230,.55)}
.dv-code pre{margin:0;padding:18px 20px;font-family:'Geist Mono',monospace;font-size:13px;line-height:1.65;color:#E8EEF8;overflow-x:auto;white-space:pre}
@media (max-width:900px){.dv{grid-template-columns:minmax(0,1fr)}.dv>*,.dv-main>*{min-width:0}.dv-code pre{overflow-x:auto}.dv-side{position:static}.dv-pn{padding:0}.dv-ep code{font-size:12.5px;word-break:break-all}.dv-code pre{font-size:11.5px}}
.lost{display:flex;justify-content:center;padding:clamp(48px,8vw,110px) 0}.lost-in{max-width:520px;text-align:center;display:flex;flex-direction:column;align-items:center}
.lost h1{margin-top:24px;font-size:clamp(34px,4.4vw,52px);font-weight:600;letter-spacing:-.045em;line-height:1.05}.lost p{margin-top:14px;font-size:17px;line-height:1.6;color:var(--ink2);text-wrap:balance}.lost-a{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:26px}
@media (max-width:900px){
 .links{display:none}.nav .bn-small{margin-left:auto}
 .frame{height:auto;min-height:0;padding-bottom:calc(312px * .52 + 64px)}.hbot .pbw{--s:.52!important}.hbot{bottom:36px}.fslip,.coin,.ex{display:none}.hbot{width:auto}
 .frame .paste{margin-left:16px;margin-right:16px;flex-direction:row}.frame .paste input{width:auto;flex:1}.frame .paste button{width:auto}
 .split{grid-template-columns:minmax(0,1fr)}.split.rev>:first-child{order:2}.slips{grid-template-columns:repeat(2,minmax(0,1fr))}
 .ef{grid-template-columns:1fr;padding:40px 24px;text-align:center}.efbot{width:auto;margin:0 auto}.efbot .pbw{--s:.42!important}.ef .paste{margin-left:auto;margin-right:auto}
 .facts3{gap:10px 24px}
}
@media (max-width:520px){.frame .paste,.ef .paste{flex-direction:column;background:transparent;padding:0}.frame .paste input,.ef .paste input{background:#F3EFE6;border-radius:14px;width:100%;flex:none;height:54px!important;padding:0 18px}.frame .paste button,.ef .paste button{width:100%}.slips{grid-template-columns:1fr}}
`

const HERO_JS = `(()=>{const w=document.querySelector('.hbot .pbw'),i=document.querySelector('.frame input'),L=document.querySelector('.fs1'),R=document.querySelector('.fs2');if(!w)return;let busy=false;
if(i){i.addEventListener('focus',()=>{busy=true;w.className='pbw up';L&&L.classList.remove('on');R&&R.classList.remove('on')});i.addEventListener('blur',()=>{busy=false;w.classList.remove('up')})}
if(!L||!L.offsetParent||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
const st=[['',0,2600],['l',L,2600],['',0,1600],['r',R,2600]];let k=0;const go=()=>{if(!busy){const [c,el,t]=st[k++%4];w.className='pbw'+(c?' '+c:'');L.classList.toggle('on',el===L);R.classList.toggle('on',el===R);setTimeout(go,t)}else setTimeout(go,800)};go()})();(()=>{const ph=document.querySelector('.iph');if(!ph)return;const ns=[...ph.querySelectorAll('em[data-n]')];
const fm=n=>n>=1000?(n/1000).toFixed(1)+'K':String(Math.round(n));const show=f=>ns.forEach(e=>{e.textContent=fm(+e.dataset.n*f)});
if(matchMedia('(prefers-reduced-motion: reduce)').matches){ph.classList.add('preply','pstamp');return}
const w=t=>new Promise(r=>setTimeout(r,t));let run=false;
const count=()=>{const t0=performance.now();const f=t=>{const k=Math.min(1,(t-t0)/1400);show(1-Math.pow(1-k,3));if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)};
const loop=async()=>{for(;;){ph.classList.remove('preply','pstamp');show(0);await w(700);ph.classList.add('pread');await w(2200);ph.classList.remove('pread');ph.classList.add('preply');count();await w(1300);ph.classList.add('pstamp');await w(6000)}};
new IntersectionObserver((es,o)=>{if(es[0].isIntersecting&&!run){run=true;o.disconnect();loop()}},{threshold:.35}).observe(ph)})();(()=>{const hw=document.querySelector('.hwx');if(!hw)return;const L=[...hw.querySelectorAll('.hw-steps li')],S=[...hw.querySelectorAll('.hw-scene')];let k=0,t;const T=5200;hw.style.setProperty('--hwt',T+'ms');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const go=(i,user)=>{k=i;L.forEach((l,j)=>l.classList.toggle('on',j===i));S.forEach((s,j)=>s.classList.toggle('on',j===i));clearTimeout(t);if(user||still){hw.classList.add('paused');return}t=setTimeout(()=>go((k+1)%L.length),T)};
L.forEach((l,i)=>l.querySelector('button').addEventListener('click',()=>go(i,true)));
new IntersectionObserver((es,o)=>{if(es[0].isIntersecting){o.disconnect();go(0)}},{threshold:.3}).observe(hw)})();`

/** A follow button: browser notifications for a receipt, a caller or a token. */
const fkey = (kind, ref) => `${kind}:${kind === 'caller' ? String(ref).toLowerCase().replace(/^@?/, '@') : String(ref).toLowerCase()}`
/** A follow button. Follows live on the account; signed out, it leads to sign-in. */
const follow = (env, kind, ref, off, on) => {
  const is = !!env.follows?.has(fkey(kind, ref))
  return `<button class="follow${is ? ' on' : ''}" data-kind="${kind}" data-ref="${esc(ref)}" data-off="${esc(off)}" data-on="${esc(on)}" data-auth="${env.user ? 1 : 0}" data-hint="1">${esc(is ? on : off)}</button>`
}
const who1 = (u) => (u.x_handle ? u.x_handle : `${u.wallet.slice(0, 6)}…${u.wallet.slice(-4)}`)
const initial = (u) => (u.x_handle ? u.x_handle[1].toUpperCase() : '')
// A wallet account gets a colour of its own, made from its address, instead of a letter.
const hue = (u) => (u.wallet ? parseInt(u.wallet.slice(2, 8), 16) % 360 : 165)
const avatarStyle = (u) => `background:linear-gradient(135deg,hsl(${hue(u)} 75% 68%),hsl(${(hue(u) + 50) % 360} 60% 38%))`

const LOGO = '<svg viewBox="0 -6 257 88" width="96" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="8"><circle cx="24" cy="40" r="16"/><path d="M40 24 V78"/><circle cx="73" cy="40" r="16"/><path d="M89 24 V60"/><path d="M106 4 V60"/><path d="M123 24 V60"/><path d="M140 4 V60"/><circle cx="156" cy="40" r="16"/><path d="M189 24 V60 M189 42 A16 16 0 0 1 205 26"/><path d="M215 40 H247 M247 40 A16 16 0 1 0 242.3 51.3"/></g><circle cx="123" cy="10" r="5.6" fill="#B08D57"/><circle cx="123" cy="10" r="1.9" fill="#F6F4EF"/></svg>'
const NAV = [['/roll', 'Receipts'], ['/callers', 'Callers'], ['/how', 'How it works'], ['/faq', 'Questions']]
const navFor = (env) => (env.user ? [['/home', 'Your feed'], ['/roll', 'Receipts'], ['/callers', 'Callers'], ['/faq', 'FAQ']] : [['/roll', 'Receipts'], ['/callers', 'Callers'], ['/how', 'How it works'], ['/faq', 'FAQ']])
const shell = (env, title, body, desc = 'Paste any call from X. Qalibre checks it against Robinhood Chain and tells you whether it held up.', image = null, here = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<link rel="icon" href="/brand/icon-192.png"><link rel="apple-touch-icon" href="/brand/icon-180.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#F6F4EF">
${(image = image || `${env.BASE_URL}/brand/og.png`) ? `<meta property="og:image" content="${esc(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(image)}">` : '<meta name="twitter:card" content="summary">'}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>${CSS}${MOTION}${STORY_CSS}${PAPERINK}${BRAND}</style><script>document.documentElement.classList.add('js')</script><script type="speculationrules">{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/x*"}}]},"eagerness":"moderate"}]}</script></head><body>
<nav class="nav"><a class="brand" href="/" aria-label="Qalibre home">${botMark(30)}<span>qalibre</span></a>
<div class="links">${navFor(env).map(([h, l]) => `<a href="${h}"${h === here ? ' class="on"' : ''}>${l}</a>`).join('')}</div>${env.user ? `<a class="me" href="/settings" title="Your account" style="${avatarStyle(env.user)}"><span>${esc(initial(env.user))}</span></a>` : (here === '/signin' ? '' : '<a class="bn bn-small" href="/signin">Sign in</a>')}<div hidden></div>
<button class="burger" aria-label="Open menu" aria-expanded="false"><i></i><i></i></button>
<div class="sheet" id="sheet">${[...navFor(env), ...(navFor(env).some(([h]) => h === '/how') ? [] : [['/how', 'How it works']]), ['/developers', 'Developers']].map(([h, l]) => `<a href="${h}"${h === here ? ' class="on"' : ''}>${l}</a>`).join('')}${env.user ? '<a class="bn" href="/settings">Your account</a>' : '<a class="bn" href="/signin">Sign in</a>'}</div></nav>
${body}
<footer class="foot"><div class="wrap ft">
  <div class="ft-top">
    <div class="ft-brand"><a class="brand" href="/" aria-label="Qalibre home">${botMark(26)}<span>qalibre</span></a><p>Reputation, proven on-chain.</p>
      <a class="fmail" href="mailto:hello@qalibre.app" aria-label="Email hello@qalibre.app" title="hello@qalibre.app"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg></a>${env.GITHUB_URL ? `<a class="fmail" href="${esc(env.GITHUB_URL)}" aria-label="Qalibre on GitHub" title="Open source on GitHub" rel="noopener"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.82 1.19 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg></a>` : ''}</div>
    <div class="ft-cols">
      <div><b>Product</b><a href="/roll">Receipts</a><a href="/callers">Callers</a><a href="/how">How it works</a><a href="/faq">FAQ</a></div>
      <div><b>Build</b><a href="/developers">Developers</a>${env.GITHUB_URL ? `<a href="${esc(env.GITHUB_URL)}" rel="noopener">GitHub</a>` : ''}${env.BOT_USERNAME ? `<a href="https://t.me/${esc(env.BOT_USERNAME)}">Telegram</a>` : ''}</div>
      <div><b>Legal</b><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/disclaimer">Disclaimer</a></div>
    </div>
  </div>
  <div class="ft-base"><span>© ${new Date().getUTCFullYear()} Qalibre</span><span>Not financial advice. Built on Robinhood Chain.</span></div>
</div></footer>
<div class="printing" id="printing" hidden><div class="pc"><div class="pmini"><b><i></i><i></i></b></div><ol>${['Reading the post on X', 'Finding the moment it went out', 'Rebuilding the chain at that moment', 'Checking what happened next', 'Printing the receipt'].map((t) => `<li>${t}</li>`).join('')}</ol></div></div>
<script>${SITE_JS}document.querySelectorAll('.copy').forEach(b=>b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(b.dataset.url);b.textContent='Copied'}catch{}}));${FOLLOW_JS}${HERO_JS}</script>
</body></html>`

const onDay = (t) => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const utc = (t) => `${new Date(t * 1000).toUTCString().slice(5, 22)} UTC`

/** The thermal slip: who, what was said, what the chain did, the stamp. No rules, no barcodes. */
function slip(env, w, j) {
  const rows = j ? j.facts.map(([k, v, tone]) => `<div class="kv"><span>${esc(k)}</span><b class="${tone}">${esc(v)}</b></div>`).join('') : ''
  const head = w.example ? 'Example' : w.lock_time ? onDay(w.lock_time) : 'Receipt'
  return `<div class="slip">
  <div class="c">${head}<b>qalibre</b>Robinhood Chain</div>
  <div class="who2"><div class="kv"><span>caller</span><b>${esc(w.caller)}</b></div><div class="kv"><span>token</span><b>$${esc(w.symbol)}</b></div></div>
  <div class="claim">“${esc(clip(pretty(w).split('\n')[0], w.src === 'x' ? 70 : 140))}”</div>
  ${j ? `<span class="mid">${span(w.check_time - w.lock_time).toLowerCase()} later</span>${rows}` : `<span class="mid">watching live</span><div class="kv"><span>checks by</span><b>${utc(w.due)}</b></div>`}
  ${w.copy_of ? `<div class="cp">Copycat. An earlier $${esc(w.symbol)} launched first.</div>` : ''}
  ${j ? `<div class="stamp ${j.verdict}">${VERDICT[j.verdict]}</div>` : ''}
  <div class="c f">${w.example ? 'qalibre.app' : `${esc(env.BASE_URL.replace(/^https?:\/\//, ''))}/r/${w.id}`}</div>
</div>`
}

// The hero prints these in turn: one that didn't hold, two that did. All marked EXAMPLE on the slip.
const Z = '0x0000000000000000000000000000000000000000'
const DEMOS = [
  [{ id: 417, example: true, token: Z, caller: '@moonboi_rh', symbol: 'MOONCAT', claim: 'Dev will never sell.', lock_block: 136712408, check_block: 137058151, lock_time: 0, check_time: 86400, copy_of: '0x5a3e000000000000000000000000000000000c1f' },
    { verdict: 'broke', facts: [['dev wallet', 'moved out 6.2% of supply', 'bad'], ['price since the call', '−41%', 'bad']] }, '#FF5A3C'],
  [{ id: 418, example: true, token: Z, caller: '@3x_or_bust_rh', symbol: 'GLOW', claim: '$GLOW does 3x by Friday.', lock_block: 136402118, check_block: 136921775, lock_time: 0, check_time: 259200 },
    { verdict: 'held', facts: [['price since the call', '+212%', 'good'], ['dev wallet', 'no change', '']] }, '#9AD8FF'],
  [{ id: 419, example: true, token: Z, caller: '@burnbook_rh', symbol: 'EMBER', claim: 'Burning 10% of supply tonight.', lock_block: 137011602, check_block: 137044930, lock_time: 0, check_time: 43200 },
    { verdict: 'held', facts: [['burned since the call', '10.00% of supply', 'good'], ['price since the call', '+18%', 'good']] }, '#9AD8FF'],
]
const [DEMO, DEMO_J] = DEMOS[0]

const pasteForm = (value = '', token = '', id = true) => `<form class="paste" action="/x" method="post"${id ? ' id="check"' : ''}><input name="u" value="${esc(value)}" placeholder="Paste a link to a call on X" autocomplete="off" spellcheck="false" required>${token}<button>Check it</button></form>`

/** A receipt card for lists: verdict, what was said, who said it. */
const mini = (w) => {
  const [state, label] = tagOf(w)
  return `<a class="it" href="/r/${w.id}"><div class="h"><span class="tag ${state}">${label}</span><span>${ago(w.lock_time)}</span></div>
    <div class="cl">“${esc(clip(pretty(w).split('\n')[0], 90))}”</div>
    <div class="v">${esc(w.caller)} on $${esc(clip(w.symbol, 12))}</div></a>`
}

const RULES = [
  ['“Dev won’t sell”', 'Held up if the creator’s wallet moved out 0.1% of supply or less in the window. Didn’t hold if it moved more. On record if the creator held none when the post went out.'],
  ['“2x”, “10x”', 'Held up if the price is at that multiple or above when it is checked. Hitting it while Qalibre watches live settles it on the spot.'],
  ['“Burning”', 'Held up if tokens were sent to the dead address in the window.'],
  ['“Going up”, “send it”', 'Held up if the price is higher when it is checked than when the post went out.'],
  ['Anything else', 'On record: the facts are printed, with no verdict, because the chain can’t settle an opinion.'],
]
const FAQ = [
  ['Does it cost anything?', 'No. Checking a call needs no account. A free account lets you follow callers and tokens, save receipts and get alerts.'],
  ['Why make an account?', 'To follow the callers and tokens you care about, save receipts, get alerts when a dev wallet moves, and claim your own caller page.'],
  ['Is signing in with a wallet safe?', 'Yes. You sign a short message, not a transaction. It costs no gas and gives Qalibre no access to your funds.'],
  ['Is AI involved?', 'Only to read. AI quotes the exact words of the promise and fixed rules check it. The verdict is arithmetic on chain data.'],
  ['Where do the numbers come from?', 'Robinhood Chain’s public node. Every receipt names the blocks it was read at, so anyone can check it.'],
  ['How can it check an old post?', 'A post’s ID on X carries the second it went out. Qalibre finds that block and rebuilds the token’s state from the chain’s own records.'],
  ['Who is “the dev”?', 'The creator the launchpad recorded, or the contract’s owner. If neither exists, the receipt leaves the dev wallet out rather than guess.'],
  ['When does it check?', 'When the post says, like “tonight” or “by Friday”, or 24 hours after it went out. Posts from the last 30 days can be checked.'],
  ['Can a receipt be changed or removed?', 'No. It’s printed once from what the chain recorded, and it keeps the post’s text even if the post is deleted.'],
  ['How do notifications work?', 'Follow a caller or token and turn alerts on. Your browser tells you when a dev wallet moves, liquidity is pulled or a receipt prints. On iPhone, add Qalibre to your Home Screen first.'],
]

/** A gold coin with the printer struck into it. */
const coin = (cls) => `<svg class="coin ${cls}" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="cg${cls}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#FFEFC2"/><stop offset=".45" stop-color="#E8B54C"/><stop offset="1" stop-color="#A8731C"/></radialGradient><linearGradient id="ci${cls}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C98F2A"/><stop offset="1" stop-color="#F2CB6E"/></linearGradient></defs>
<circle cx="50" cy="50" r="48" fill="url(#cg${cls})"/><circle cx="50" cy="50" r="44.5" fill="none" stroke="#9A6A1A" stroke-opacity=".55" stroke-width="3.5" stroke-dasharray="1.6 1.6"/>
<circle cx="50" cy="50" r="38" fill="url(#ci${cls})"/><circle cx="50" cy="50" r="38" fill="none" stroke="#FFF3CF" stroke-opacity=".7" stroke-width="1.2"/>
<g transform="translate(27 33)"><rect x="0" y="0" width="46" height="34" rx="13" fill="#B07A22" stroke="#FFE9B0" stroke-opacity=".8" stroke-width="1.4"/><rect x="8" y="6" width="30" height="14" rx="7" fill="#8A5C14"/><rect x="13" y="11.5" width="7" height="3.6" rx="1.8" fill="#FFE29A"/><rect x="26" y="11.5" width="7" height="3.6" rx="1.8" fill="#FFE29A"/><rect x="9" y="25" width="28" height="2.6" rx="1.3" fill="#8A5C14"/></g>
<ellipse cx="36" cy="24" rx="16" ry="7" fill="#fff" opacity=".28" transform="rotate(-25 36 24)"/></svg>`

export const home = (env) => shell(env, 'Qalibre: the track record for crypto calls', `<section class="frame-wrap"><div class="frame">
  <h1>The track record for crypto calls.</h1>
  <p class="fsub">Paste a call from X and see how it really ended, straight from the chain.</p>
  ${pasteForm()}
  <div class="fslip fs1"><div class="fin"><div class="c">@moonboi_rh<b>$MOONCAT</b></div><div class="cl">“Dev will never sell.”</div><div class="kv"><span>dev wallet</span><b class="bad">sold 6.2%</b></div><div class="kv"><span>price</span><b class="bad">−41%</b></div><div class="stp broke">DIDN’T HOLD</div></div></div>
  <div class="fslip fs2"><div class="fin"><div class="c">@burnbook_rh<b>$EMBER</b></div><div class="cl">“Burning 10% tonight.”</div><div class="kv"><span>burned</span><b class="good">10.00%</b></div><div class="kv"><span>price</span><b class="good">+18%</b></div><div class="stp held">HELD UP</div></div></div>
  ${coin('c1')}${coin('c2')}${coin('c3')}
  <div class="hbot">${bot({ size: 0.86 })}<i class="floor"></i></div>
  <p class="ex">Examples</p>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sechead"><h2>How a receipt is made.</h2><p class="bt">Every receipt shows its working, line by line.</p></div>
  <div class="tape" role="img" aria-label="An example receipt showing each step">
    <div class="tph"><span>Example</span><b>qalibre</b><span>Robinhood Chain</span></div>
    <ol class="tpl">
      <li><time>16:01:07</time><div><b>Call posted on X</b><span>@moonboi_rh: “Dev will never sell.”</span></div></li>
      <li><time>16:01:07</time><div><b>Moment pinned</b><span>Block 136,712,408, the second the post went out</span></div></li>
      <li><time>16:01:09</time><div><b>Starting point read</b><span>Dev wallet holds 6.2% of supply. Price $0.0041</span></div></li>
      <li><time>+24h</time><div><b>Checked again</b><span>Dev wallet sold all 6.2%. Price down 41%</span></div></li>
    </ol>
    <div class="tpf"><div class="stp broke">DIDN’T HOLD</div><span>Kept for good, even if the post is deleted.</span></div>
  </div>
</div></section>

<section class="sec"><div class="wrap split rev">
  <div class="caller-card"><div class="cc-top">${cav('@remy')}<div><b>Remy <span class="vf">Verified</span></b><small>@onchain_remy</small></div></div>
    <div class="cc-stats"><div><b>7 of 9</b><span>calls held up</span></div><div><b>78%</b><span>record</span></div></div>
    <ul class="perms"><li><span>“$EMBER burns 10% tonight”</span><b class="okc">Held up</b></li><li><span>“$GLOW 3x by Friday”</span><b class="okc">Held up</b></li><li><span>“Dev won’t sell $PIX”</span><b class="bad2">Didn’t hold</b></li></ul><p class="ex2">Example</p></div>
  <div>
    <h2>Every caller gets a record.</h2>
    <p class="bt">Every call lands on the caller’s own page, the ones that held up and the ones that didn’t. Verify your X handle to show it’s really you.</p>
    <a class="bn" href="${env.user ? '/settings#claim' : '/signin?next=/settings'}">Verify your handle</a>
  </div>
</div></section>`)

const ICONS = [
  '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
]

const OUTCOME = [['held', 'Held up'], ['broke', 'Didn’t hold'], ['recorded', 'On record']]
const RULES2 = [
  ['Dev will never sell', 'Held up if the dev wallet sold 0.1% of the supply or less.'],
  ['10x by Friday', 'Held up if the price reached 10x before the deadline.'],
  ['Burning 10% tonight', 'Held up if tokens reached the burn address in time.'],
  ['Send it', 'Held up if the price is higher when it’s checked.'],
]

/** The green hero used by inner pages. */
const pageHero = (kicker, title, sub, side = '') => `<section class="qph"><div class="qph-in${side ? '' : ' solo'}">
  <div><p class="qph-k">${kicker}</p><h1>${title}</h1><p class="qph-s">${sub}</p></div>${side}
</div></section>`


// The four steps of How it works. On a wide screen they play beside one stage; on a phone each step
// carries its own picture, so the words and what they describe are always on screen together.
const HOW_ART = () => `<div class="qhv" aria-hidden="true"><div class="fslip qhv-s"><div class="fin"><div class="c">@moonboi_rh<b>$MOONCAT</b></div><div class="cl">“Dev will never sell.”</div><div class="kv"><span>dev sold</span><b>6.2%</b></div><div class="kv"><span>price</span><b>−41%</b></div><div class="stp">DIDN’T HOLD</div></div></div><div class="qhv-b">${bot({ size: 0.56 })}</div></div>`
const HOW_STEPS = [
  ['You paste a link', 'Any post on X. AI reads it and finds the exact promise.'],
  ['It finds the exact second', 'Qalibre pins the post to the block it went out in.'],
  ['It reads then and now', 'The token at that moment, and again when the time is up.'],
  ['The receipt prints', 'Held up or didn’t hold, kept for good.'],
]
const howScenes = () => [
`      <div class="hw-post"><div class="twh"><span class="av a1"></span><div><b>moonboi</b><small>@moonboi_rh</small></div></div><p>Dev will never sell. $MOONCAT is the one, loading every dip.</p><small>4:01:07 PM · Dec 12, 2026</small></div>
      <div class="hw-paste"><span class="hw-type">x.com/moonboi_rh/status/1867204…</span><b>Check it</b></div>`,
`      <div class="hw-time"><small>Posted on X</small><b>16:01:07</b><span>12 Dec 2026 · UTC</span></div>
      <div class="hw-chain">${[406, 407, 408, 409, 410].map((n) => `<div class="hw-blk${n === 408 ? ' hit' : ''}"><small>Block</small><b>136,712,${n}</b><span>16:01:0${n - 402}</span></div>`).join('')}</div>
      <p class="hw-cap">Pinned to the block that went out in the same second.</p>`,
`      <div class="hw-cmp">
        <div><small>At the call · 16:01:07</small><div class="hw-row"><span>Dev wallet</span><b>6.2%</b></div><i class="hw-bar" style="--w:62%"></i><div class="hw-row"><span>Price</span><b>$0.0041</b></div><i class="hw-bar" style="--w:80%"></i></div>
        <div><small>24 hours later</small><div class="hw-row"><span>Dev wallet</span><b class="bad">0%</b></div><i class="hw-bar r" style="--w:2%"></i><div class="hw-row"><span>Price</span><b class="bad">$0.0024</b></div><i class="hw-bar r" style="--w:47%"></i></div>
      </div>
      <p class="hw-cap">Both read straight from Robinhood Chain.</p>`,
`      <div class="hw-print">${bot({ size: 0.5 })}<div class="pslip hw-slip"><div class="c">@moonboi_rh<b>$MOONCAT</b></div><div class="cl">“Dev will never sell.”</div><div class="kv"><span>dev wallet</span><b class="bad">sold 6.2%</b></div><div class="kv"><span>price</span><b class="bad">−41%</b></div><div class="stp broke">DIDN’T HOLD</div></div></div>`,
]

/** How it works: one stage that plays the process, a step list beside it, then the rules. */
export const howPage = (env) => shell(env, 'How it works · Qalibre', `${pageHero('How it works', 'From a post on X to a verdict.', 'From the post to the receipt, in four steps.', HOW_ART())}

<section class="qst"><ol class="wrap qst-l">
${HOW_STEPS.map(([t, d], i) => `  <li><span>${String(i + 1).padStart(2, '0')}</span><b>${t}</b><p>${d}</p></li>`).join('\n')}
</ol></section>

<section class="sec" id="rules"><div class="wrap">
  <div class="sechead"><h2>One plain test for every promise.</h2><p class="bt">Pass it and the call held up. Miss it and it didn’t.</p></div>
  <dl class="rl4">${RULES2.map(([q, t]) => `<div><dt>“${q}”</dt><dd>${t}</dd></div>`).join('')}
    <div class="rl4-n"><dt>“Best community on the chain”</dt><dd>Nothing to settle, so it’s on record as facts only.</dd></div>
  </dl>
  <div class="rl4-foot"><p><b>When it’s checked.</b> By the deadline the post names, or 24 hours after it went out.</p><p><b>Who decides.</b> AI reads the promise; plain arithmetic on Robinhood Chain data settles it. No person or AI picks the verdict.</p></div></div>
</div></section>`,
  'How Qalibre turns a call on X into a receipt from Robinhood Chain, and the rules every call is judged by.', null, '/how')

/** The public API, documented on one page. */
export const devPage = (env) => {
  const b = esc(env.BASE_URL)
  const eps = [
    ['GET', '/api/v1/token/{address}', 'A token’s creator, their promise record, every call about it, and a one-word signal.'],
    ['GET', '/api/v1/caller/{handle}', 'A caller’s record: calls made, how many held up, latest receipts.'],
    ['GET', '/api/v1/receipt/{id}', 'One receipt: the claim, the verdict and the blocks it was read at.'],
  ]
  const sample = `{
  "symbol": "MOONCAT",
  "signal": "caution",
  "creator": {
    "tokens": 4,
    "dev_promises": {
      "checked": 3,
      "held": 0,
      "broke": 3
    }
  },
  "copycat": false,
  "calls": {
    "total": 7,
    "held": 1,
    "broke": 4
  },
  "receipts": [ … ]
}`
  return shell(env, 'Developers · Qalibre', `${pageHero('Developers', 'Ask the chain before you act.', 'A free, open API for apps, wallets and AI agents.')}
<section class="sec tight"><div class="wrap dv">
  <div class="dv-main">
    <div class="dv-pn"><h3>Endpoints</h3>${eps.map(([m, path, d]) => `<div class="dv-ep"><code><b>${m}</b> ${path}</code><p>${d}</p></div>`).join('')}</div>
    <div class="dv-pn"><h3>The signal</h3>
      <div class="dv-sg"><span class="tag broke">caution</span><p>The creator broke a “won’t sell” promise, or the token is a copy.</p></div>
      <div class="dv-sg"><span class="tag held">clean</span><p>Every promise checked so far held.</p></div>
      <div class="dv-sg"><span class="tag dv-un">unknown</span><p>No history yet. Not a warning.</p></div>
      <p class="dv-note">Arithmetic on chain data, never an opinion, with the receipts linked.</p></div>
  </div>
  <div class="dv-side">
    <div class="dv-code"><div class="dv-bar"><i></i><i></i><i></i><span>Request</span></div><pre>curl ${b}/api/v1/token/0x4f2a…9c1e</pre></div>
    <div class="dv-code"><div class="dv-bar"><i></i><i></i><i></i><span>Response</span></div><pre>${esc(sample)}</pre></div>
    <p class="dv-note">No key. JSON, open CORS, 600 requests an hour.</p>
  </div>
</div></section>`, 'The Qalibre API: what a token’s creator promised on X and whether it held, read from Robinhood Chain.', null, '/developers')
}

// Answers that depend on whether the X bot is switched on, so the page is never wrong about it.
const botFaq = (env) => env.XBOT_ON
  ? [['Does Qalibre post on X?', 'Only when someone asks. Tag the Qalibre account in a reply under a call: it answers with the receipt, then comes back to the same thread with the verdict. It never replies to anyone who didn’t tag it.'],
     ['How many times can I tag it?', 'Everyone gets a few free tags a day. Link your X account on Qalibre and you get more. QLB holders get the most. Pasting a link on the site is always free and unlimited.']]
  : [['Does Qalibre post on X?', 'Not yet. The reply button opens a post from your own account, with the receipt attached as a link.']]

/** Questions, on their own page. */
export const faqPage = (env) => shell(env, 'Questions · Qalibre', `${pageHero('Questions', 'Good to know.', 'Short answers to what people ask most.')}
<section class="qfq"><div class="wrap"><div class="qfq-l">${[...FAQ, ...botFaq(env)].map(([q, a]) => `<details><summary>${q}<i></i></summary><p>${a}</p></details>`).join('')}</div>
  <p class="qfq-end">Still have a question? <a href="mailto:hello@qalibre.app">hello@qalibre.app</a></p></div></section>`, 'Answers about Qalibre: what it costs, where the numbers come from, and how receipts work.', null, '/faq')

export const signinPage = (env, { next = '/home', xOn = false, error = '' } = {}) => shell(env, 'Sign in · Qalibre', `<main class="sx">
  <div class="sx-in">
    <div class="sx-bot">${bot({ size: 0.3 })}</div>
    <h1>Sign in to Qalibre</h1>
    <p class="sx-sub">Follow callers and tokens, save receipts, and get an alert the moment a dev wallet moves.</p>
    ${error ? `<p class="err">${esc(error)}</p>` : ''}
    <div class="sx-ways">
      <button class="si-btn" data-wallet data-next="${esc(next)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.2"/></svg>Continue with a wallet</button>
      ${xOn ? `<a class="si-btn alt" href="/auth/x?next=${encodeURIComponent(next)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z"/></svg>Continue with X</a>` : ''}
    </div>
    <p class="sx-fine">You sign one short message to prove the wallet is yours. No gas, and no access to your funds.</p>
  </div>
  <p class="sx-legal">By continuing you agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.</p>
</main>`, 'Sign in to Qalibre to follow callers and tokens, save receipts and get notified.', null, '/signin')

/** Terms, privacy and the not-advice notice: plain words that match what the app really does. */
const LEGAL_DATE = '14 December 2026'
const LEGAL = {
  terms: ['Terms of use', 'The rules for using Qalibre, in plain words.', [
    ['What Qalibre is', 'Qalibre reads public posts on X and public data on Robinhood Chain, and prints receipts that show what happened after a call was made. It is free to use. By using the site, the API or the bots, you agree to these terms.'],
    ['Not financial advice', 'Nothing on Qalibre is financial, investment or trading advice, and nothing is a recommendation to buy or sell anything. A verdict is arithmetic on chain data under the <a href="/how#rules">published rules</a>. It can be wrong if a post is misread or data is missing. Crypto is risky. Do your own research. See the <a href="/disclaimer">disclaimer</a>.'],
    ['Your account', 'You sign in with a wallet signature or with X. A wallet signature is not a transaction and gives Qalibre no access to your funds. Qalibre will never ask for your private key or recovery phrase. Anyone who does is not us.'],
    ['Posts and receipts', 'Posts belong to the people who wrote them. A receipt quotes a public post and public chain data, and it stays up even if the post is later deleted, because it records what was said in public. If you think a receipt is wrong, write to <a href="mailto:hello@qalibre.app">hello@qalibre.app</a> and we will check it against the chain.'],
    ['Fair use', 'Don’t attack the service, get around its limits, overload it with automated requests, or claim an X handle that isn’t yours. The API is free within its published limits. We may block access that breaks these terms.'],
    ['No warranty', 'Qalibre is provided as it is, without any warranty. To the fullest extent the law allows, Qalibre is not liable for losses that come from using it or relying on it, including trading decisions.'],
    ['Changes', 'We may update these terms as the product grows. The date at the top always shows the latest version, and continuing to use Qalibre means you accept it.'],
    ['Contact', 'Questions about these terms: <a href="mailto:hello@qalibre.app">hello@qalibre.app</a>.'],
  ]],
  privacy: ['Privacy policy', 'What Qalibre keeps, why, and what it never does.', [
    ['What we keep', 'If you sign in with a wallet, we keep its public address. If you sign in with X, we keep your X account ID, handle and display name. We also keep the callers and tokens you follow, the receipts you save, and, if you turn alerts on, the address your browser gives us for notifications.'],
    ['What is public', 'Receipts and caller pages are public by design: they show public posts and public chain data. If you paste a link, the receipt it makes is public too. If you tag Qalibre on X, we keep your X account ID and the post, to reply and to apply daily limits.'],
    ['Technical data', 'Your IP address is used briefly, in memory, to rate-limit requests. It is not stored with your account. Our hosting provider keeps standard server logs for security.'],
    ['Cookies', 'One cookie keeps you signed in. Its value is stored only in scrambled (hashed) form. There are no advertising or analytics trackers.'],
    ['What we never do', 'We never ask for private keys or recovery phrases, never sell your data, and never show ads.'],
    ['Who helps us run it', 'Render hosts the site. Turso stores the database. Cloudflare runs the domain’s DNS. Fonts load from Google Fonts. Posts are read from X, and chain data from Robinhood Chain’s public node.'],
    ['Deleting your data', 'Write to <a href="mailto:hello@qalibre.app">hello@qalibre.app</a> from your account’s X handle or with your wallet address, and we will delete your account, follows and saves. Public receipts stay as a record of public posts.'],
    ['Contact', 'Privacy questions: <a href="mailto:hello@qalibre.app">hello@qalibre.app</a>.'],
  ]],
  disclaimer: ['Disclaimer', 'Qalibre shows what happened. It doesn’t tell you what to do.', [
    ['Not advice', 'Qalibre is an information tool. Nothing on it is financial, investment, legal or tax advice, and no receipt, verdict, caller record or API signal is a recommendation to buy, sell or hold any token.'],
    ['How verdicts work', 'Verdicts come from fixed rules applied to Robinhood Chain data: who held what, at which block, and at what price. They describe the past. They say nothing certain about the future.'],
    ['Limits', 'A post can be misread, a token can be indexed late, and a dev can use wallets Qalibre can’t see. When Qalibre isn’t sure a post makes a promise, it prints the facts without a verdict instead of guessing.'],
    ['Your responsibility', 'Crypto tokens can lose all their value. Only risk what you can afford to lose, and do your own research before any trade.'],
  ]],
}
export const legalPage = (env, which) => {
  const [title, sub, parts] = LEGAL[which]
  return shell(env, `${title} · Qalibre`, `<main class="lg">
  <p class="pk">Legal</p><h1>${title}</h1><p class="lg-sub">${sub}</p><p class="lg-date">Last updated ${LEGAL_DATE}</p>
  ${parts.map(([h, t]) => `<h2>${h}</h2><p>${t}</p>`).join('\n  ')}
</main>`, `${title} for Qalibre.`, null, '/' + which)
}

/** First sign-in: three short steps, one at a time, no reloads. */
export function welcomePage(env, sug, code) {
  const u = env.user
  const chip = (kind, ref, label) => { const on = env.follows?.has(fkey(kind, ref)); return `<button class="chip${on ? ' on' : ''}" data-kind="${kind}" data-ref="${esc(ref)}" data-auth="1">${esc(label)}</button>` }
  const picks = sug.callers.length || sug.tokens.length
    ? `${sug.callers.length ? `<h3>Callers</h3><div class="chips2">${sug.callers.map((c) => chip('caller', c, c)).join('')}</div>` : ''}${sug.tokens.length ? `<h3>Tokens</h3><div class="chips2">${sug.tokens.map((t) => chip('token', t.address, '$' + clip(t.symbol || '?', 14))).join('')}</div>` : ''}`
    : '<p class="small">Nobody to suggest yet. Follow any caller or token from its page and it lands in your feed.</p>'
  const steps = [
    ['Who do you want to keep an eye on?', 'Pick a few callers and tokens. Their new calls and every receipt show up in your feed.', `<div class="picks">${picks}</div>`],
    ['Hear about it the moment it happens.', 'When a dev wallet moves, liquidity is pulled or a receipt prints, your phone or computer tells you, even with Qalibre closed.', `<button class="cta big" data-push>Turn on notifications</button>`],
    ...(u.x_handle ? [] : [['Do you post calls on X?', 'Prove the handle is yours and your caller page gets a verified mark, so people know the record is really you.', claimBox(code)]]),
  ]
  return shell(env, 'Welcome · Qalibre', `<main class="auth wide"><div class="ac" id="wiz">
  <div class="dots">${steps.map((_, i) => `<i${i === 0 ? ' class="on"' : ''}></i>`).join('')}</div>
  ${steps.map(([h, t, body], i) => `<section class="wz${i === 0 ? ' on' : ''}"><h1>${h}</h1><p class="lead">${t}</p>${body}
    <div class="wn">${i < steps.length - 1 ? `<button class="ghost" data-skip>Not now</button><button class="cta" data-next>Continue</button>` : `<button class="ghost" data-done>Skip</button><button class="cta" data-done>Go to your feed</button>`}</div></section>`).join('')}
</div></main>
<script>(()=>{const w=document.getElementById('wiz'),ss=[...w.querySelectorAll('.wz')],ds=[...w.querySelectorAll('.dots i')];let i=0;
  const go=(n)=>{ss[i].classList.remove('on');i=n;ss[i].classList.add('on');ds.forEach((d,k)=>d.classList.toggle('on',k===i));scrollTo(0,0)};
  w.querySelectorAll('[data-next],[data-skip]').forEach(b=>b.addEventListener('click',()=>go(Math.min(i+1,ss.length-1))));
  w.addEventListener('pushed',()=>setTimeout(()=>go(Math.min(i+1,ss.length-1)),900));
  w.querySelectorAll('[data-done]').forEach(b=>b.addEventListener('click',async()=>{await fetch('/api/me/onboarded',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});location.href='/home'}))})()</script>`)
}

const claimBox = (code) => `<div class="claim2"><div class="code m">${esc(code)}</div>
  <ol><li>Post that code from your X account. <a class="ul" href="https://x.com/intent/post?text=${encodeURIComponent(`Verifying my caller record on Qalibre: ${code}`)}" target="_blank" rel="noopener">Post it now</a></li><li>Paste the link to that post here. You can delete the post afterwards.</li></ol>
  <form class="paste" action="/claim" method="post"><input name="u" placeholder="Link to your post with the code" required autocomplete="off"><button>Verify</button></form></div>`

/** The signed-in home: your feed, what you saved, who you follow. */
export function feedPage(env, d, tab = 'feed') {
  const u = env.user
  const list = tab === 'saved' ? d.saved : tab === 'mine' ? d.mine : d.feed
  const empty = {
    feed: d.callers.length || d.tokens.length ? 'Nothing new from who you follow yet. New calls and receipts land here as they come in.' : 'Your feed is empty. Follow a caller or a token from any receipt and their calls show up here.',
    saved: 'No saved receipts yet. Tap Save on any receipt to keep it here.',
    mine: 'No calls of yours have been checked yet. When someone pastes one of your posts, it shows up here.',
  }[tab]
  const tabs = [['feed', 'Feed'], ['saved', `Saved${d.saved.length ? ' ' + d.saved.length : ''}`], ...(u.x_handle ? [['mine', 'Your calls']] : [])]
  return shell(env, 'Your feed · Qalibre', `<main class="dash">
  <div class="dm">
    <div class="hi"><h1>${u.x_handle ? `Hey ${esc(u.x_handle)}.` : 'Your feed.'}</h1><p>Everything from the callers and tokens you follow, newest first.</p></div>
    ${pasteForm()}
    <nav class="tabs left">${tabs.map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" href="/home${k === 'feed' ? '' : '?tab=' + k}">${l}</a>`).join('')}</nav>
    <div class="roll">${list.map(mini).join('') || `<div class="empty">${empty}${tab === 'feed' && !d.callers.length ? ' <a class="ul" href="/callers">Browse callers</a>' : ''}</div>`}</div>
  </div>
  <aside class="ds">
    ${d.pushOn ? '' : `<div class="box hl"><b>Turn on notifications</b><p>Hear about new calls and dev wallets moving, even with Qalibre closed.</p><button class="cta" data-push>Turn on</button></div>`}
    <div class="box"><b>Following</b>${d.callers.length || d.tokens.length ? `<div class="fl">${d.callers.map((c) => `<a href="/${esc(c)}">${esc(c)}</a>`).join('')}${d.tokens.map((t) => `<a href="/t/${esc(t.address)}">$${esc(clip(t.symbol, 14))}</a>`).join('')}</div>` : '<p>No one yet. <a class="ul" href="/callers">Find callers</a></p>'}</div>
    ${u.x_handle ? `<div class="box"><b>Your caller page</b><p>${esc(u.x_handle)} is verified as yours.</p><a class="ghost arrow" href="/${esc(u.x_handle)}">Open it</a></div>` : `<div class="box"><b>Post calls on X?</b><p>Prove your handle and your caller page gets a verified mark.</p><a class="ghost arrow" href="/settings#claim">Verify your handle</a></div>`}
  </aside>
</main>`, 'Your Qalibre feed.', null, '/home')
}

/** Account settings: sign-in methods, handle, notifications, sign out. */
export function settingsPage(env, { code, pushOn, xOn, msg = '', error = '' }) {
  const u = env.user
  return shell(env, 'Your account · Qalibre', `<main class="auth wide left"><div class="ac">
  <h1>Your account.</h1>
  ${msg ? `<p class="ok">${esc(msg)}</p>` : ''}${error ? `<p class="err">${esc(error)}</p>` : ''}
  <section class="set"><h3>Signed in with</h3>
    ${u.wallet ? `<div class="row"><span>Wallet</span><b class="m">${esc(u.wallet.slice(0, 8))}…${esc(u.wallet.slice(-6))}</b></div>` : ''}
    <div class="row"><span>X</span>${u.x_handle ? `<b>${esc(u.x_handle)} <span class="vf">Verified</span></b>` : xOn ? `<a class="ghost" href="/auth/x?next=/settings">Connect X</a>` : '<b class="mute">Not verified yet</b>'}</div></section>
  ${u.x_handle ? '' : `<section class="set" id="claim"><h3>Verify your X handle</h3><p class="small">If you post calls, this puts a verified mark on your caller page so people know the record is really yours.</p>${claimBox(code)}</section>`}
  <section class="set" id="notify"><h3>Notifications</h3><p class="small">${pushOn ? 'On for at least one of your devices. Turn them on here too to get them on this device.' : 'Off. Turn them on to hear about new calls, dev wallets moving and receipts printing.'}</p><button class="cta" data-push>Turn on for this device</button></section>
  <section class="set"><h3>Sign out</h3><form action="/signout" method="post"><button class="ghost">Sign out of this device</button></form></section>
</div></main>`, 'Your Qalibre account.', null, '/settings')
}

/** When the post doesn't say which token it means: show the post, ask for the contract address. */
export const needToken = (env, post, why, choices = []) =>
  shell(env, 'Which token? · Qalibre', `<main class="page"><div class="rp"><div>
  <div class="post"><div class="ph"><b>${esc(post.name)}</b><span class="m">@${esc(post.handle)}</span></div><p>${esc(post.text)}</p><a class="m" href="${esc(post.url)}" rel="noopener">${new Date(post.time * 1000).toUTCString().slice(5, 22)} UTC · view on X</a></div></div>
  <div><h2>Which token?</h2><p>${esc(why)}${choices.length ? '' : ' Paste its contract address and Qalibre will find it anywhere on Robinhood Chain.'}</p>
  ${choices.length ? `<div class="list" style="margin-top:22px">${choices.map((c) => `<form action="/x" method="post" style="margin:0"><input type="hidden" name="u" value="${esc(post.url)}"><input type="hidden" name="token" value="${esc(c.address)}"><button class="pick"><span><span class="sym">$${esc(clip(c.symbol || '?', 14))}</span><span class="m">${esc(short(c.address))}</span></span><span class="m">${BigInt(c.liq) > 0n ? 'trading' : 'no liquidity'}</span></button></form>`).join('')}</div><p class="small" style="margin-top:12px">Listed: tokens Qalibre has indexed with this ticker (every Pons launch and every token from the last week). If the right one isn’t here, paste its address below.</p>` : ''}
  <form class="paste" action="/x" method="post" style="margin-top:24px"><input type="hidden" name="u" value="${esc(post.url)}"><input class="m" name="token" placeholder="0x… contract address" pattern="\\s*0x[a-fA-F0-9]{40}\\s*" required autocomplete="off" spellcheck="false"><button>Print the receipt</button></form></div>
</div></main>`)

/** A post that couldn't be read or checked: say why, and let them try another. */
export const pasteError = (env, why, value) =>
  shell(env, 'Couldn’t check that · Qalibre', `<main class="page" style="max-width:720px"><div class="rolltitle" style="text-align:left"><h2>Couldn’t check that.</h2><p style="font-size:18px;margin-top:14px;color:#544E44">${esc(why)}</p></div>${pasteForm(value)}</main>`)

const JUDGED = {
  dev: 'Read as “the dev won’t sell”: judged on how much of the supply left the creator’s wallet.',
  target: (w) => `Read as a ${w.target}x call: judged on whether the price reached ${w.target} times its level at the post.`,
  burn: 'Read as a burn promise: judged on tokens sent to the dead address.',
  up: 'Read as “the price goes up”: judged on the price at the check against the price at the post.',
  none: 'This post makes no promise the chain can settle, so the facts are on record without a verdict.',
}
export function receiptPage(env, w, j, events = []) {
  const title = `${j ? VERDICT[j.verdict] : 'Watching'}: "${clip(pretty(w), 60)}"`
  const lead = j ? { held: 'Held up.', broke: 'Didn’t hold.', recorded: 'On record.' }[j.verdict] : 'Watching.'
  const x = w.src === 'x'
  const said = x ? 'posted this about' : 'said this about'
  const text = j
    ? `${who(w.caller, w.src)} ${said} $${esc(w.symbol)} on ${onDay(w.lock_time)}. Qalibre checked it ${span(w.check_time - w.lock_time).toLowerCase()} later against Robinhood Chain and printed what happened in between.`
    : `${who(w.caller, w.src)} ${said} $${esc(w.symbol)} on ${onDay(w.lock_time)}. ${w.kind && w.kind !== 'none' ? `Qalibre is watching it live and will print the receipt by ${utc(w.due)}, sooner if the chain settles it first.` : `It makes no promise the chain can settle, so on ${utc(w.due)} Qalibre prints the facts: the price and the dev wallet then, against now.`}`
  const url = `${env.BASE_URL}/r/${w.id}`
  const replyText = j ? `${lead} Here’s the receipt, read straight from Robinhood Chain.` : 'Qalibre is watching this call on Robinhood Chain. The receipt prints when its time is up.'
  const reply = `https://x.com/intent/post?in_reply_to=${esc(w.x_id)}&text=${encodeURIComponent(replyText)}&url=${encodeURIComponent(url)}`
  const share = `https://x.com/intent/post?text=${encodeURIComponent(`${lead} ${w.caller} on $${w.symbol}`)}&url=${encodeURIComponent(url)}`
  const post = x ? `<div class="post"><div class="ph"><b>${esc(w.x_name || w.caller)}</b><span>${esc(w.caller)}</span></div><p>${esc(w.claim)}</p><a href="https://x.com/${esc(w.caller.slice(1))}/status/${esc(w.x_id)}" rel="noopener">${utc(w.lock_time)} · View on X</a></div>` : ''
  const judged = typeof JUDGED[w.kind] === 'function' ? JUDGED[w.kind](w) : JUDGED[w.kind] || JUDGED.none
  const steps = [
    [w.lock_time, x ? 'Posted on X. The call is pinned here.' : 'Called in Telegram. The call is pinned here.', 'lock'],
    ...events.filter((e) => e.kind !== 'checked').map((e) => [e.time, e.text, 'alarm']),
    j ? [w.check_time, `${events.find((e) => e.kind === 'checked')?.text || 'Checked.'} ${VERDICT[j.verdict]}.`, j.verdict] : [w.due, w.kind && w.kind !== 'none' ? 'Checked by this time at the latest, sooner if the chain settles it first.' : 'The facts print at this time.', 'due'],
  ]
  const timeline = `<ol class="tl">${steps.map(([t, s, k]) => `<li class="${k}"><span>${utc(t)}</span>${esc(s)}</li>`).join('')}</ol>`
  const xcard = x ? `<div class="rc-x"><div class="twh">${cav(w.caller)}<div><b>${esc(w.x_name || w.caller)}</b><small>${esc(w.caller)}</small></div></div><p>${esc(w.claim)}</p><a href="https://x.com/${esc(w.caller.slice(1))}/status/${esc(w.x_id)}" rel="noopener">${utc(w.lock_time)} · View on X</a></div>` : ''
  const v = j?.verdict || 'watching'
  return shell(env, `${title} · Qalibre`, `<main class="rcp wrap">
  <div class="rc-stage"><div class="rc-sl">${slip(env, w, j)}</div></div>
  <div class="rc-body">
    <p class="rc-k ${v}">${j ? 'Verdict' : 'Watching live'}</p>
    <h1 class="rc-v ${v}">${lead}</h1>
    <p class="rc-t">${text}</p>
    ${xcard}
    <div class="rc-act">${x ? `<a class="bn" href="${reply}" rel="noopener">Reply on X with this receipt</a><a class="pill" href="${share}" rel="noopener">Share</a>` : `<a class="bn" href="${share}" rel="noopener">Share receipt</a>`}<button class="pill copy" data-url="${esc(url)}">Copy link</button></div>
    <div class="rc-act sm"><button class="follow${env.saved?.has(w.id) ? ' on' : ''}" data-save="${w.id}" data-auth="${env.user ? 1 : 0}">${env.saved?.has(w.id) ? 'Saved' : 'Save'}</button>${x ? ` ${follow(env, 'caller', w.caller, `Follow ${w.caller}`, `Following ${w.caller}`)}` : ''}</div>
    <div class="rc-pn"><h3>What happened</h3>${timeline}</div>
    <div class="rc-pn"><h3>How this was judged</h3>${w.read_by === 'ai' && w.promise ? `<p class="rc-ai">AI read the promise as “${esc(w.promise)}”, and the rules checked that reading against the post. The verdict itself is arithmetic on chain data.</p>` : ''}<p>${esc(judged)}</p><p class="proof m">Pinned at block ${fmt(w.lock_block)}${j ? `, checked at block ${fmt(w.check_block)}` : ''}. Anyone can verify both on Robinhood Chain.</p></div>
    <div class="rc-links"><a href="/t/${esc(w.token)}">$${esc(clip(w.symbol, 14))} token page</a>${w.creator ? `<a href="/c/${esc(w.creator)}">Creator’s other tokens</a>` : ''}${x ? `<a href="/${esc(w.caller)}">${esc(w.caller)}’s record</a>` : ''}</div>
  </div>
</main>`, text.replace(/<[^>]+>/g, ''), `${env.BASE_URL}/r/${w.id}.png`)
}

/** A receipt card for the list. */
const rcard = (w) => {
  const [state, label] = tagOf(w)
  return `<a class="rcd" href="/r/${w.id}"><div class="rcd-h"><i class="tag ${state}">${label}</i><span>${ago(w.lock_time)}</span></div>
    <p class="rcd-c">“${esc(clip(pretty(w).split('\n')[0], 140))}”</p>
    <div class="rcd-f">${cav(w.caller)}<span><b>${esc(w.caller)}</b><small>on $${esc(clip(w.symbol, 14))}</small></span></div></a>`
}

export function roll(env, rows, v = null) {
  const tabs = [['', 'All'], ['held', 'Held up'], ['broke', 'Didn’t hold'], ['watching', 'Watching']]
  return shell(env, 'Receipts · Qalibre', `${pageHero('Receipts', 'Every call, on record.', 'Every call checked, newest first.',
    rows.length || v ? `<nav class="seg">${tabs.map(([k, l]) => `<a class="${(v || '') === k ? 'on' : ''}" href="/roll${k ? '?v=' + k : ''}">${l}</a>`).join('')}</nav>` : '')}
<section class="sec tight"><div class="wrap">
  ${rows.length ? `<div class="rgrid">${rows.map(rcard).join('')}</div>` : v
    ? `<p class="rg-none">No receipts ${{ held: 'that held up', broke: 'that didn’t hold', watching: 'being watched' }[v] || 'here'} yet. <a href="/roll">See all receipts</a></p>`
    : `<div class="ghost-b"><div class="rgrid gb" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<div class="rgh"><i style="width:${[34, 26, 30, 22][i]}%"></i><i></i><i style="width:${[72, 58, 66, 50][i]}%"></i><span><b></b><i style="width:${[38, 30, 44, 34][i]}%"></i></span></div>`).join('')}</div>
    <div class="gcard">${bot({ size: 0.2 })}<b>The first receipts are printing.</b><p>Every call Qalibre checks lands here, newest first.</p><a class="bn" href="/#check">Paste a call</a></div></div>`}
</div></section>`, undefined, null, '/roll')
}

/** Callers ranked by the share of their checkable calls that held up. */
const hueOf = (t) => [...String(t).toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)
const cav = (h) => `<span class="cav" style="background:linear-gradient(135deg,hsl(${hueOf(h)} 55% 62%),hsl(${(hueOf(h) + 40) % 360} 45% 36%))">${esc(String(h).replace(/^@/, '').charAt(0).toUpperCase())}</span>`

export function board(env, d) {
  const rankRow = (r, i) => {
    const checked = (r.held || 0) + (r.broke || 0)
    const pct = checked ? Math.round((100 * (r.held || 0)) / checked) : 0
    return `<a class="br${i < 3 ? ' top' : ''}" href="/${esc(r.caller)}"><span class="brk">${i + 1}</span>${cav(r.caller)}<span class="brn"><b>${esc(r.caller)}</b><small>${r.held || 0} of ${checked} held up · ${fmt(r.calls)} call${r.calls === 1 ? '' : 's'}</small></span>
      <span class="brbar"><i style="width:${pct}%"></i></span><span class="brp ${pct >= 50 ? 'good' : 'bad'}">${pct}%</span></a>`
  }
  const recentRow = (r) => {
    const checked = (r.held || 0) + (r.broke || 0)
    const chip = r.open ? `<i class="tag watching">${r.open} watching</i>` : checked ? `<i class="tag ${r.held / checked >= 0.5 ? 'held' : 'broke'}">${r.held || 0} of ${checked} held</i>` : '<i class="tag recorded">On record</i>'
    return `<a class="rr" href="/${esc(r.caller)}">${cav(r.caller)}<span class="brn"><b>${esc(r.caller)}</b><small>${fmt(r.calls)} call${r.calls === 1 ? '' : 's'}${r.last ? ' · ' + ago(r.last) : ''}</small></span>${chip}</a>`
  }
  return shell(env, 'Callers · Qalibre', `${pageHero('Callers on X', 'Every caller, on record.', 'Ranked by the calls that held up.',
    `<form class="find" action="/callers" onsubmit="event.preventDefault();var v=this.q.value.trim().replace(/^.*x\\.com\\//,'').replace(/^@/,'').split(/[/?]/)[0];if(v)location.href='/@'+v"><input name="q" placeholder="Find a caller, e.g. @handle" autocomplete="off" spellcheck="false" aria-label="Find a caller"><button>Find</button></form>`)}

<section class="sec tight"><div class="wrap narrow2">
  <h2>Top callers.</h2><p class="bt sub2">${d.min} checked calls to get on the board.</p>
  ${d.ranked.length ? `<div class="brd">${d.ranked.map(rankRow).join('')}</div>` : `<div class="ghost-b"><div class="brd gb" aria-hidden="true">${[[82, 'a'], [71, 'b'], [64, 'c'], [55, 'd'], [47, 'e']].map(([w, k], i) => `<div class="br"><span class="brk">${i + 1}</span><span class="cav gc"></span><span class="brn"><i class="gl" style="width:${110 + w}px"></i><i class="gl s" style="width:${90 + w / 2}px"></i></span><span class="brbar"><i style="width:${w}%"></i></span><span class="brp">${w}%</span></div>`).join('')}</div>
    <div class="gcard">${bot({ size: 0.2 })}<b>The board opens soon.</b><p>Callers appear here as their receipts come back.</p><a class="bn" href="/#check">Paste a call</a></div></div>`}
</div></section>

${d.recent.length ? `<section class="sec tight"><div class="wrap narrow2">
  <div class="rowhead"><h2>Recently called.</h2></div>
  <div class="brd">${d.recent.map(recentRow).join('')}</div>
</div></section>` : ''}`, 'Callers on X ranked by how their Robinhood Chain calls held up, from receipts read straight from the chain.', null, '/callers')
}

const lost = (env, title, h, p) => shell(env, title, `<main class="wrap lost"><div class="lost-in">${bot({ size: 0.5 })}<h1>${h}</h1><p>${p}</p><div class="lost-a"><a class="bn" href="/">Paste a call</a><a class="pill" href="/roll">See every receipt</a></div></div></main>`)
export const notFound = (env, why) => lost(env, 'Not found · Qalibre', 'Nothing printed here.', why ? esc(why.replace(/<[^>]+>/g, '')) : 'That page doesn’t exist, or the link was cut short.')
export const errorPage = (env) => lost(env, 'Something went wrong · Qalibre', 'The printer jammed.', 'Something went wrong on our side. Try again in a moment. Every receipt is safe.')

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
  const shown = d.copies.slice(0, 6)
  const copies = shown.map((c, i) => `<a href="/t/${esc(c.address)}"><span class="m ${c.address === t.address ? 'me' : ''}" title="${esc(c.address)}">${esc(short(c.address))}${c.address === t.address ? ' · this one' : ''}</span><span class="m">${i === 0 ? 'the first one' : ''}</span></a>`).join('')
  const made = d.siblings.map((c) => `<a href="/t/${esc(c.address)}"><span>$${esc(c.symbol)} <span class="m">${esc(short(c.address))}</span></span></a>`).join('')
  const creator = t.creator ? `${short(t.creator)}${t.creator_src === 'owner' ? ' (contract owner)' : ''}` : 'unknown'
  const desc = `${d.calls.length} calls on $${t.symbol} on Robinhood Chain, ${held} held up, ${broke} didn’t. ${isFirst ? '' : 'An earlier $' + t.symbol + ' exists.'}`.trim()
  return shell(env, `$${t.symbol} · Qalibre`, `<main class="tk">
  <h2>$${esc(t.symbol)}</h2><div class="nm">${esc(t.name || '')}</div>
  <div class="ad m">${esc(t.address)}${t.creator ? ` · made by <a class="ul" href="/c/${esc(t.creator)}">${esc(creator)}</a>` : ''}</div>
  <div class="fw">${follow(env, 'token', t.address, `Follow $${clip(t.symbol, 12)}`, `Following $${clip(t.symbol, 12)}`)}</div>
  <div class="facts">${facts.map(([k, v, c]) => `<div><span>${esc(k)}</span><b class="${c}">${v}</b></div>`).join('')}</div>
  <div class="sec"><h3>What was said, and what happened</h3><div class="list">${calls || `<div class="r"><span>No calls on $${esc(t.symbol)} yet. <a class="ul" href="/#check">Paste one from X</a> and it lands here.</span></div>`}</div></div>
  ${d.copyCount > 1 ? `<div class="sec"><h3>Every $${esc(t.symbol)} seen, oldest first</h3><div class="list cps">${copies}</div>${d.copyCount > shown.length ? `<p class="small" style="margin-top:12px">Showing the first ${shown.length} of ${fmt(d.copyCount)} Qalibre has indexed.</p>` : ''}</div>` : ''}
  ${d.siblings.length ? `<div class="sec"><h3>Other tokens from this creator</h3><div class="list">${made}</div></div>` : ''}
  <p class="small">Qalibre sees every Pons launch, every token that started trading on Uniswap v4 in the last week, and any token someone looks up. Counts and “earliest seen” cover those.</p>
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
  const tokens = [...new Map(d.calls.map((w) => [w.token, w])).values()]
  const facts = [['Calls', fmt(d.calls.length), ''], ['Held up', fmt(n.held), n.held ? 'good' : ''], ['Didn\u2019t hold', fmt(n.broke), n.broke ? 'bad' : ''], ['Watching', fmt(n.open), '']]
  const desc = `${d.handle} on Qalibre: ${d.calls.length} calls on Robinhood Chain, ${n.held} held up, ${n.broke} didn\u2019t.`
  return shell(env, `${d.handle} \u00b7 Qalibre`, `<main class="tk">
  <div class="pfh">${cav(d.handle)}<div><h2>${esc(d.handle)}${env.verified ? '<span class="vf" title="This caller has proved the handle is theirs">Verified</span>' : ''}</h2><a href="https://x.com/${esc(d.handle.slice(1))}" rel="noopener">${checked ? `${n.held} of ${checked} checked calls held up` : 'Caller on X'}</a></div></div>
  <div class="fw">${follow(env, 'caller', d.handle, `Follow ${d.handle}`, `Following ${d.handle}`)}</div>
  ${d.calls.length ? `<div class="facts pst">${facts.map(([k, v, c]) => `<div><span>${esc(k)}</span><b class="${c}">${v}</b></div>`).join('')}</div>
  <div class="sec"><h3>Calls</h3><div class="list">${d.calls.map((w) => callRow(w, true)).join('')}</div></div>` : `<p class="pf-none">No checkable calls from ${esc(d.handle)} yet. When someone pastes a promise they made, it lands here with its receipt.</p>`}
  ${tokens.length > 1 ? `<div class="sec"><h3>Tokens called</h3><div class="list">${tokens.map((w) => `<a href="/t/${esc(w.token)}"><span><span class="sym">$${esc(w.symbol)}</span><span class="m">${esc(short(w.token))}</span></span><span class="m">${((n) => `${n} call${n === 1 ? '' : 's'}`)(d.calls.filter((c) => c.token === w.token).length)}</span></a>`).join('')}</div></div>` : ''}
  <p class="small">Calls land here when someone pastes them. Posts that make no promise the chain can check aren’t listed.</p>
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
  <div class="kicker">Creator</div><h2 class="m" style="font-size:clamp(28px,4.4vw,52px);letter-spacing:-1.5px;font-weight:500">${esc(short(d.address))}</h2>
  <div class="ad m">${esc(d.address)}</div>
  <p class="rec">${how}${d.reused?.n > 1 ? ` <b>It used the ticker $${esc(d.reused.symbol)} ${d.reused.n} times.</b>` : ''}</p>
  <div class="facts">${facts.map(([k, v, c]) => `<div><span>${esc(k)}</span><b class="${c}">${v}</b></div>`).join('')}</div>
  <div class="sec"><h3>Tokens</h3><div class="list">${d.tokens.map((t) => `<a href="/t/${esc(t.address)}"><span><span class="sym">$${esc(clip(t.symbol || '?', 16))}</span><span class="m">${esc(clip(t.name || '', 30))}</span></span><span class="m">${d.per[t.address] ? `${d.per[t.address]} call${d.per[t.address] === 1 ? '' : 's'}` : ''}</span></a>`).join('')}</div>${d.count > d.tokens.length ? `<p class="small" style="margin-top:12px">Newest ${d.tokens.length} of ${fmt(d.count)}.</p>` : ''}</div>
  ${d.calls.length ? `<div class="sec"><h3>What was said about them</h3><div class="list">${d.calls.map((w) => callRow(w, true)).join('')}</div></div>` : ''}
</main>`, desc)
}
