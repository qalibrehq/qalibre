// qalibre.app pages: paste a call from X, its receipt, The Roll, and a page for every caller, token and creator.
// One stylesheet, no build step.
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
export const who = (caller, src = 'x') => (src === 'x' && /^@\w{1,15}$/.test(caller || '') ? `<a class="ul" href="/${esc(caller)}">${esc(caller)}</a>` : esc(caller))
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
/* site-wide */
button.ghost{font:inherit;background:transparent;cursor:pointer;padding:13px 18px;border-radius:12px;font-weight:600;font-size:15px;color:var(--ink)}
.follow{font:inherit;font-weight:600;font-size:15px;cursor:pointer;padding:11px 16px 11px 38px;border-radius:12px;border:1.5px solid var(--ink);background:var(--paper) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2316181C' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9'/%3E%3Cpath d='M10.3 21a1.94 1.94 0 0 0 3.4 0'/%3E%3C/svg%3E") no-repeat 14px 50%;color:var(--ink)}
.follow.on{background-color:var(--ink);color:#fff;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E")}
.follow[disabled]{opacity:.6;cursor:wait}
.fw{margin-top:22px}.note{font-size:14px;color:var(--mute);margin-top:10px;max-width:520px;line-height:1.5}
.stats{max-width:1180px;margin:150px auto 0;padding:10px clamp(20px,5vw,80px) 0;display:grid;grid-template-columns:repeat(5,1fr);gap:1px}
.stats div{padding:26px 4px 26px 0;border-top:1px solid var(--line)}
.stats b{display:block;font-size:clamp(34px,4vw,52px);font-weight:800;letter-spacing:-.04em;line-height:1}
.stats b.good{color:var(--teal)}.stats b.bad{color:var(--red)}
.stats span{display:block;font-size:14px;color:var(--mute);margin-top:8px}
.latest{max-width:1180px;margin:0 auto;padding:40px clamp(20px,5vw,80px) 90px}
.sh{display:flex;justify-content:space-between;align-items:end;gap:20px;margin-bottom:28px}
.sh h2,.rules h2,.faq h2{font-size:clamp(36px,4.6vw,58px);font-weight:800;letter-spacing:-.04em;line-height:1}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.cards .it{background:var(--paper);border:0!important;box-shadow:0 0 0 1px rgba(22,24,28,.07),0 10px 26px rgba(60,45,25,.07);transition:transform .15s}
.cards .it:hover{transform:translateY(-2px)}
.rules{max-width:1180px;margin:0 auto;padding:90px clamp(20px,5vw,80px);display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:60px;border-top:1px solid var(--line)}
.rules p{font-size:18px;line-height:1.55;color:#544E44;margin-top:18px;max-width:440px}
.rules dl div{padding:20px 0;border-top:1px solid var(--line)}.rules dl div:first-child{border-top:0;padding-top:0}
.rules dt{font-weight:600;font-size:19px;letter-spacing:-.3px}
.rules dd{margin:6px 0 0;font-size:16px;line-height:1.55;color:#544E44}
.faq{max-width:860px;margin:0 auto;padding:90px clamp(20px,5vw,40px) 60px}
.faq h2{margin-bottom:26px}
.faq details{border-top:1px solid var(--line);padding:18px 0}.faq details:last-child{border-bottom:1px solid var(--line)}
.faq summary{cursor:pointer;font-weight:600;font-size:19px;letter-spacing:-.3px;list-style:none;display:flex;justify-content:space-between;gap:20px}
.faq summary::-webkit-details-marker{display:none}
.faq summary:after{content:'+';font-weight:400;font-size:24px;line-height:1;color:var(--mute)}
.faq details[open] summary:after{content:'–'}
.faq details p{font-size:17px;line-height:1.6;color:#544E44;margin-top:10px;max-width:700px}
.tl{list-style:none;padding:0;margin:14px 0 0;max-width:520px}
.tl li{position:relative;padding:0 0 18px 24px;font-size:16px;line-height:1.45;color:var(--ink)}
.tl li:before{content:'';position:absolute;left:3px;top:6px;width:9px;height:9px;border-radius:50%;background:var(--line)}
.tl li:after{content:'';position:absolute;left:7px;top:19px;bottom:2px;width:1px;background:var(--line)}
.tl li:last-child:after{display:none}
.tl li.lock:before{background:var(--ink)}.tl li.alarm:before,.tl li.broke:before{background:var(--red)}.tl li.held:before{background:var(--teal)}.tl li.due:before{background:transparent;box-shadow:inset 0 0 0 1.5px var(--mute)}
.tl span{display:block;font-size:12.5px;color:var(--mute);margin-bottom:2px}
h3.sm{font-size:13px;letter-spacing:1.6px;text-transform:uppercase;color:var(--mute);font-weight:500;font-family:'IBM Plex Mono',monospace;margin-top:38px}
.jd{font-size:16px!important;margin-top:10px!important}
.tabs{display:flex;justify-content:center;gap:6px;margin:22px 0 0;flex-wrap:wrap}
.tabs a{padding:8px 14px;border-radius:999px;font-size:14px;color:var(--mute);border:1px solid transparent}
.tabs a.on{color:var(--ink);border-color:var(--ink);background:var(--paper)}
.board{border-top:1px solid var(--line)}
.board a{display:grid;grid-template-columns:34px minmax(0,1fr) 90px 130px 60px;gap:14px;align-items:center;padding:15px 2px;border-bottom:1px solid var(--line);font-size:15px}
.board .rk{color:var(--mute);font-size:13px}.board .hd{font-weight:600;font-size:17px;overflow:hidden;text-overflow:ellipsis}
.board .m{font-size:13px;color:var(--mute)}.board .pc{text-align:right;font-weight:800;font-size:18px}
.board .pc.good{color:var(--teal)}.board .pc.bad{color:var(--red)}
.foot{border-top:1px solid var(--line);margin-top:40px}
.fi{max-width:1180px;margin:0 auto;padding:50px clamp(20px,5vw,80px) 60px;display:grid;grid-template-columns:1.6fr 1fr 1fr;gap:40px}
.fi p{font-size:14px;line-height:1.6;color:var(--mute);margin-top:14px;max-width:360px}
.fi b{display:block;font-size:13px;letter-spacing:1.4px;text-transform:uppercase;color:var(--mute);font-weight:500;margin-bottom:12px}
.fi a:not(.brand),.fi span{display:block;font-size:15px;padding:4px 0}.fi span{font-size:12.5px;color:var(--mute);margin-top:8px}
@media (max-width:900px){.stats{grid-template-columns:repeat(2,1fr);margin-top:60px}.cards{grid-template-columns:1fr}.rules{grid-template-columns:1fr;gap:30px;padding:60px 20px}.fi{grid-template-columns:1fr 1fr}.fi>div:first-child{grid-column:1/-1}.board a{grid-template-columns:28px minmax(0,1fr) 54px}.board a .m{display:none}}
/* paste a call */
.paste{display:flex;gap:10px;margin-top:34px;max-width:580px;padding:7px;background:var(--paper);border:1.5px solid var(--ink);border-radius:16px;box-shadow:4px 4px 0 var(--ink)}
.paste input{flex:1;min-width:0;font:inherit;font-size:16px;padding:12px 12px;border:0;background:transparent;color:var(--ink);outline:none}
.paste button{font:inherit;font-weight:600;font-size:16px;border:0;border-radius:11px;padding:0 20px;background:var(--ink);color:#fff;cursor:pointer;white-space:nowrap}
.paste button[disabled]{background:var(--teal);cursor:wait}
.hero section{min-width:0}
@media (max-width:600px){.paste{flex-direction:column;box-shadow:3px 3px 0 var(--ink)}.paste button{padding:14px 18px}.proof{gap:22px 30px}}
.hint{font-size:14px;color:var(--mute);margin-top:14px}
.post{background:var(--paper);border-radius:16px;padding:18px 20px;margin-top:22px;max-width:520px;box-shadow:0 0 0 1px rgba(22,24,28,.08),0 8px 24px rgba(60,45,25,.06)}
.post .ph{font-size:15px}.post .ph span{color:var(--mute);margin-left:4px}
.post p{font-size:17px!important;color:var(--ink)!important;margin-top:8px!important;white-space:pre-line;word-break:break-word}
.post a{display:inline-block;font-size:12.5px;color:var(--mute);margin-top:12px}
.pick{all:unset;box-sizing:border-box;cursor:pointer;width:100%;display:flex;justify-content:space-between;gap:16px;padding:13px 2px;border-bottom:1px solid var(--line);font-size:15px}
.pick:hover{background:rgba(255,254,249,.6)}
.tg{max-width:1180px;margin:0 auto;padding:0 clamp(20px,5vw,80px) 90px;font-size:15px;color:var(--mute)}
.tg a{color:var(--ink)}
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
.cta{color:#fff;background:var(--ink);padding:10px 18px;border-radius:11px;font-weight:600;white-space:nowrap}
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

const SITE_JS = `
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* the paste: a printing screen with honest steps while the server reads the chain */
document.querySelectorAll('form.paste').forEach(f=>f.addEventListener('submit',()=>{const b=f.querySelector('button');b.disabled=true;b.textContent='Reading the chain…';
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
/* the nav settles onto a frosted bar once the page scrolls */
(()=>{const n=document.querySelector('.nav');const f=()=>n.classList.toggle('stuck',scrollY>8);addEventListener('scroll',f,{passive:true});f()})();
`

const FOLLOW_JS = `
const FK='qalibre.follows',fs=new Set(JSON.parse(localStorage.getItem(FK)||'[]'));
const say=(b,t)=>{let n=b.parentNode.querySelector('.note');if(!n){n=document.createElement('p');n.className='note';b.parentNode.append(n)}n.textContent=t};
const u8=(s)=>{const p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from([...r].map(c=>c.charCodeAt(0)))};
const paint=(b)=>{const on=fs.has(b.dataset.kind+':'+b.dataset.ref);b.classList.toggle('on',on);b.textContent=on?b.dataset.on:b.dataset.off};
document.querySelectorAll('.follow').forEach(b=>{paint(b);b.addEventListener('click',async()=>{
  const k=b.dataset.kind+':'+b.dataset.ref,on=!fs.has(k);
  if(!('serviceWorker' in navigator)||!('PushManager' in window)){const ios=/iPhone|iPad/.test(navigator.userAgent);return say(b,ios?'On iPhone and iPad, add Qalibre to your Home Screen first (Share, then Add to Home Screen), then follow from there.':'This browser can\\u2019t show notifications.')}
  try{b.disabled=true;
    const reg=await navigator.serviceWorker.register('/sw.js');
    if(on&&(await Notification.requestPermission())!=='granted'){b.disabled=false;return say(b,'Notifications are turned off for this site. Allow them in your browser settings, then try again.')}
    const key=(await (await fetch('/api/push/key')).json()).key;
    const sub=(await reg.pushManager.getSubscription())||(await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(key)}));
    const r=await fetch('/api/follow',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sub:sub.toJSON(),kind:b.dataset.kind,ref:b.dataset.ref,on})});
    if(!(await r.json()).ok)throw 0;
    on?fs.add(k):fs.delete(k);localStorage.setItem(FK,JSON.stringify([...fs]));paint(b);
    say(b,on?b.dataset.done:'Unfollowed.');
  }catch(e){say(b,'Couldn\\u2019t turn on notifications. Try again in a moment.')}finally{b.disabled=false}
})});`

/** Motion and finish: entrances, the ticker, the method section, the printing screen. All of it stops
 *  for visitors who ask their device for less motion. */
const MOTION = `
html{scroll-behavior:smooth}
body:after{content:'';position:fixed;inset:0;pointer-events:none;z-index:90;opacity:.055;mix-blend-mode:multiply;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.nav{position:sticky;top:0;transition:background .3s,box-shadow .3s,padding .3s}
.nav.stuck{background:rgba(237,230,217,.78);-webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4);box-shadow:0 1px 0 rgba(22,24,28,.07);padding-top:16px;padding-bottom:16px}
.cta,.ghost,.paste button,.follow,.look button{transition:transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s,background .18s}
.cta:hover,.paste button:hover,.look button:hover{transform:translateY(-1px);box-shadow:0 8px 18px -8px rgba(22,24,28,.55)}
.cta:active,.paste button:active,.ghost:active,.follow:active{transform:translateY(0) scale(.98)}
.paste{transition:box-shadow .25s,transform .25s}
.paste:focus-within{box-shadow:5px 5px 0 var(--ink),0 0 0 6px rgba(14,124,102,.14);transform:translate(-1px,-1px)}
.rise .ln{display:block;overflow:hidden;padding-bottom:.06em;margin-bottom:-.06em}
.rise .ln>span{display:block;animation:up 1s cubic-bezier(.16,1,.3,1) both}
.rise .ln:nth-child(2)>span{animation-delay:.08s}.rise .ln:nth-child(3)>span{animation-delay:.16s}
.fade{animation:fadeup .9s cubic-bezier(.16,1,.3,1) both;animation-delay:var(--d,0s)}
@keyframes up{from{transform:translateY(105%)}to{transform:none}}
@keyframes fadeup{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes mood{0%,60%{background:var(--led);box-shadow:0 0 10px rgba(59,227,185,.9),0 0 28px rgba(59,227,185,.45)}62%,96%{background:var(--vled);box-shadow:0 0 10px var(--vled),0 0 30px var(--vled)}}
.js [data-r]{opacity:0;transform:translateY(28px);transition:opacity .9s cubic-bezier(.16,1,.3,1),transform .9s cubic-bezier(.16,1,.3,1)}
.js [data-r].in{opacity:1;transform:none}
.js [data-r] li,.js [data-r] .it,.js [data-r] dl>div,.js .who>div{opacity:0;transform:translateY(16px);transition:opacity .7s cubic-bezier(.16,1,.3,1),transform .7s cubic-bezier(.16,1,.3,1)}
.js [data-r].in li,.js [data-r].in .it,.js [data-r].in dl>div,.js .who.in>div{opacity:1;transform:none}
${Array.from({ length: 8 }, (_, i) => `.js [data-r].in li:nth-child(${i + 1}),.js [data-r].in .it:nth-child(${i + 1}),.js [data-r].in dl>div:nth-child(${i + 1}),.js .who.in>div:nth-child(${i + 1}){transition-delay:${(0.12 + i * 0.07).toFixed(2)}s}`).join('\n')}
.cards .it{transition:transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .25s}
.cards .it:hover{transform:translateY(-4px) rotate(-.4deg);box-shadow:0 0 0 1px rgba(22,24,28,.08),0 22px 40px -14px rgba(60,45,25,.28)}
/* the ticker */
.ticker{position:relative;overflow:hidden;border-top:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--paper);margin-top:170px;-webkit-mask:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
.tt{display:flex;width:max-content;animation:roll 60s linear infinite}
.ticker:hover .tt{animation-play-state:paused}
.tt a{display:flex;align-items:center;gap:10px;padding:15px 30px;font-size:14px;white-space:nowrap;border-right:1px dashed var(--line)}
.tt a span{color:var(--mute)}.tt .tag{font-size:11px}
@keyframes roll{to{transform:translateX(-50%)}}
/* the method */
.chain{background:#121417;color:#F3EFE7;margin:40px clamp(12px,2vw,28px);border-radius:28px;padding:90px clamp(24px,6vw,90px) 70px;overflow:hidden;position:relative}
.chain:before{content:'';position:absolute;inset:0;background:radial-gradient(60% 50% at 80% 0%,rgba(59,227,185,.12),transparent 70%);pointer-events:none}
.chain .kicker{color:#8C9590}.chain h2{font-size:clamp(46px,6.4vw,92px);font-weight:800;letter-spacing:-.05em;line-height:.9}
.chain p{font-size:19px;line-height:1.55;color:#B9B4AA;margin-top:22px;max-width:520px}
.rail{position:relative;margin:64px calc(-1 * clamp(24px,6vw,90px)) 0;height:190px}
.track{display:flex;gap:10px;width:max-content;animation:blocks 34s linear infinite;padding-top:96px}
.track i{width:64px;height:64px;border-radius:12px;background:#1D2024;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06);display:flex;flex-wrap:wrap;gap:5px;padding:12px;align-content:flex-start}
.track s{width:9px;height:9px;border-radius:3px;background:#2B3036;animation:tx 3.2s infinite;animation-delay:calc(var(--t) * -.29s)}
.track s:nth-child(2){animation-delay:calc(var(--t) * -.41s)}.track s:nth-child(3){animation-delay:calc(var(--t) * -.17s)}
@keyframes tx{0%,70%,100%{background:#2B3036}78%{background:#3BE3B9;box-shadow:0 0 8px #3BE3B9}}
@keyframes blocks{to{transform:translateX(-50%)}}
.pin{position:absolute;top:0;display:flex;flex-direction:column;gap:3px;padding-left:16px;border-left:2px solid}
.pin:after{content:'';position:absolute;left:-2px;top:100%;height:96px;border-left:2px dashed;opacity:.6}
.pin span{font-size:11px;letter-spacing:1.6px}.pin b{font-size:15px;font-weight:500}.pin em{font-style:normal;font-size:13px;color:#8C9590}
.pin.a{left:22%;border-color:#F3EFE7;color:#F3EFE7}.pin.b{left:64%;border-color:#FF5A3C;color:#FF5A3C}
.pin.b b{color:#F3EFE7}
.diff{display:flex;flex-wrap:wrap;gap:12px 40px;margin-top:30px;font-size:14px;color:#8C9590;align-items:baseline}
.diff b{font-weight:500;margin-left:6px}.diff b.bad{color:#FF5A3C}.diff .ex{margin-left:auto;font-size:12px}
/* the printing screen */
.printing{position:fixed;inset:0;z-index:80;background:rgba(237,230,217,.86);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;animation:fadeup .4s both}
.printing[hidden]{display:none}
.pc{background:var(--paper);border-radius:22px;padding:34px 36px 30px;box-shadow:0 30px 80px -30px rgba(60,45,25,.5),0 0 0 1px rgba(22,24,28,.06);min-width:min(420px,90vw)}
.pmini{width:96px;height:62px;border-radius:24px;background:linear-gradient(#FBF8F1,#E2D9C8);box-shadow:inset 0 2px 0 #fff,0 8px 16px -6px rgba(60,45,25,.35);display:flex;align-items:center;justify-content:center;margin-bottom:24px}
.pmini b{width:64px;height:30px;border-radius:12px;background:#0D1112;display:flex;gap:10px;align-items:center;justify-content:center}
.pmini i{width:14px;height:6px;border-radius:3px;background:var(--led);box-shadow:0 0 8px var(--led);animation:blink 2.4s infinite}
.pc ol{list-style:none;padding:0;margin:0;font-size:16px}
.pc li{padding:7px 0 7px 28px;position:relative;color:#B3AC9F;transition:color .3s}
.pc li:before{content:'';position:absolute;left:2px;top:13px;width:10px;height:10px;border-radius:50%;box-shadow:inset 0 0 0 1.5px currentColor}
.pc li.on{color:var(--ink)}.pc li.on:before{box-shadow:inset 0 0 0 1.5px var(--teal);animation:pulse 1s infinite}
.pc li.done{color:var(--ink)}.pc li.done:before{background:var(--teal);box-shadow:none}
@keyframes pulse{50%{box-shadow:inset 0 0 0 5px var(--teal)}}
/* receipts arrive: the slip feeds out, then the stamp lands */
.rp .slip{animation:feedin 1s cubic-bezier(.16,1,.3,1) both}
.rp .stamp{animation:slam .45s cubic-bezier(.3,1.6,.5,1) 1s both}
.rp h2{animation:fadeup .8s cubic-bezier(.16,1,.3,1) .15s both}
@keyframes feedin{from{clip-path:inset(0 0 100% 0);transform:translateY(-24px)}to{clip-path:inset(0 0 0 0);transform:none}}
@keyframes slam{from{opacity:0;transform:rotate(-6deg) scale(1.8)}to{opacity:1;transform:rotate(-6deg) scale(1)}}
/* the footer's wordmark */
.huge{font-weight:800;font-size:clamp(90px,21vw,330px);letter-spacing:-.06em;line-height:.8;text-align:center;color:transparent;-webkit-text-stroke:1.5px rgba(22,24,28,.3);padding-top:60px;user-select:none;overflow:hidden}
@media (max-width:900px){.pin.a{left:6%}.pin.b{left:50%}.diff .ex{margin-left:0}.chain{padding-top:60px}}
@media (prefers-reduced-motion:reduce){.rise .ln>span,.fade,.tt,.track,.track s,.rp .slip,.rp .stamp,.rp h2,.pmini i{animation:none!important}.js [data-r],.js [data-r] *{opacity:1!important;transform:none!important;transition:none!important}html{scroll-behavior:auto}}
`

/** A follow button: browser notifications for a receipt, a caller or a token. */
const follow = (kind, ref, off, on, done) => `<button class="follow" data-kind="${kind}" data-ref="${esc(ref)}" data-off="${esc(off)}" data-on="${esc(on)}" data-done="${esc(done)}">${esc(off)}</button>`

const shell = (env, title, body, desc = 'Paste any call from X. Qalibre checks it against Robinhood Chain and prints the receipt, block numbers included.', image = null) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<link rel="icon" href="/brand/icon-192.png"><link rel="apple-touch-icon" href="/brand/icon-180.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#EDE6D9">
${(image = image || `${env.BASE_URL}/brand/og.png`) ? `<meta property="og:image" content="${esc(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(image)}">` : '<meta name="twitter:card" content="summary">'}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,800&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>${CSS}${MOTION}</style><style>.ticker+.stats,.ticker~.stats{margin-top:70px}</style><script>document.documentElement.classList.add('js')</script></head><body>
<nav class="nav"><a class="brand" href="/"><span class="mini"><b><i></i><i></i></b></span>qalibre</a>
<div class="blk m"><i></i>printing at block <span data-head>…</span></div>
<div class="links"><a href="/roll"><span>The Roll</span></a><a href="/callers"><span>Callers</span></a><a href="/#how"><span>How it works</span></a><a class="cta" href="/#check">Check a call</a></div></nav>
${body}
<footer class="foot"><div class="huge" aria-hidden="true">qalibre</div><div class="fi">
  <div><a class="brand" href="/"><span class="mini"><b><i></i><i></i></b></span>qalibre</a><p>Receipts for calls about Robinhood Chain tokens. Every number is read from the chain and tied to a block. Nothing is edited afterwards.</p></div>
  <div><b>Use it</b><a href="/#check">Check a call</a><a href="/roll">The Roll</a><a href="/callers">Callers</a><a href="/#how">How a call is judged</a></div>
  <div><b>Know it</b><a href="/#faq">Questions</a>${env.BOT_USERNAME ? `<a href="https://t.me/${esc(env.BOT_USERNAME)}">Telegram</a>` : ''}<span class="m">Robinhood Chain · 4663</span></div>
</div></footer>
<div class="printing" id="printing" hidden><div class="pc"><div class="pmini"><b><i></i><i></i></b></div><ol>${['Reading the post on X', 'Finding the block it went out', 'Rebuilding the chain at that block', 'Checking it against its deadline', 'Printing the receipt'].map((t) => `<li>${t}</li>`).join('')}</ol></div></div>
<script>${SITE_JS}document.querySelectorAll('.copy').forEach(b=>b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(b.dataset.url);b.textContent='Copied'}catch{}}));document.querySelectorAll('.copy').forEach(b=>b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(b.dataset.url);b.textContent='Copied'}catch{}}));${FOLLOW_JS}</script>
</body></html>`

const bars = Array.from({ length: 46 }, (_, i) => `<i style="width:${[1, 2, 1, 3, 1, 2, 2, 1][i % 8]}px;margin-right:${[2, 1, 3, 1, 2, 2, 1, 3][(i * 3) % 8]}px"></i>`).join('')

function slip(env, w, j) {
  const rows = j ? j.facts.map(([k, v, tone]) => `<div class="kv"><span>${esc(k)}</span><b class="${tone}">${esc(v)}</b></div>`).join('') : ''
  return `<div class="slip">
  <div class="c">${w.example ? 'EXAMPLE RECEIPT' : `RECEIPT NO. ${String(w.id).padStart(4, '0')}`}<b>qalibre</b>robinhood chain · 4663</div>
  <div class="hr"></div>
  <div class="kv"><span>CALLER</span><b>${esc(w.caller)}</b></div>
  <div class="kv"><span>TOKEN</span><b>$${esc(w.symbol)}</b></div>
  <div class="claim">"${esc(clip(pretty(w).split('\n')[0], w.src === 'x' ? 70 : 140))}"</div>
  <div class="kv"><span>LOCKED</span><b>blk ${fmt(w.lock_block)}</b></div>
  ${j ? `<div class="mid">· · · ${span(w.check_time - w.lock_time)} LATER · · ·</div>${rows}` : `<div class="mid">· · · WATCHING · · ·</div><div class="kv"><span>comes back</span><b>${new Date(w.due * 1000).toUTCString().slice(5, 22)} UTC</b></div>`}
  ${w.copy_of ? `<div class="cp">COPY. An earlier $${esc(w.symbol)} launched first: ${short(w.copy_of)}.</div>` : ''}
  ${j ? `<div class="stamp ${j.verdict}">${VERDICT[j.verdict]}</div><div class="hr"></div><div class="kv"><span>CHECKED</span><b>blk ${fmt(w.check_block)}</b></div>` : ''}
  <div class="bc">${bars}</div>
  <div class="c" style="font-size:11px">${esc(env.BASE_URL.replace(/^https?:\/\//, ''))}/r/${w.id}</div>
</div>`
}

// The hero prints these in turn: one that didn't hold, two that did. All marked EXAMPLE on the slip.
const Z = '0x0000000000000000000000000000000000000000'
const DEMOS = [
  [{ id: 417, example: true, token: Z, caller: '@moonboi_rh', symbol: 'MOONCAT', claim: 'Dev will never sell.', lock_block: 136712408, check_block: 137058151, lock_time: 0, check_time: 86400, copy_of: '0x5a3e000000000000000000000000000000000c1f' },
    { verdict: 'broke', facts: [['dev wallet', 'moved out 6.2% of supply', 'bad'], ['price since the call', '−41%', 'bad']] }, '#FF5A3C'],
  [{ id: 418, example: true, token: Z, caller: '@3x_or_bust_rh', symbol: 'GLOW', claim: '$GLOW does 3x by Friday.', lock_block: 136402118, check_block: 136921775, lock_time: 0, check_time: 259200 },
    { verdict: 'held', facts: [['price since the call', '+212%', 'good'], ['dev wallet', 'no change', '']] }, '#3BE3B9'],
  [{ id: 419, example: true, token: Z, caller: '@burnbook_rh', symbol: 'EMBER', claim: 'Burning 10% of supply tonight.', lock_block: 137011602, check_block: 137044930, lock_time: 0, check_time: 43200 },
    { verdict: 'held', facts: [['burned since the call', '10.00% of supply', 'good'], ['price since the call', '+18%', 'good']] }, '#3BE3B9'],
]
const [DEMO, DEMO_J] = DEMOS[0]

const pasteForm = (value = '', token = '') => `<form class="paste" action="/x" method="post" id="check"><input name="u" value="${esc(value)}" placeholder="Paste a link to a call on X" autocomplete="off" spellcheck="false" required>${token}<button>Print the receipt</button></form>`

/** A small receipt for lists: claim, who, verdict. */
const mini = (w) => {
  const [state, label] = tagOf(w)
  return `<a class="it" href="/r/${w.id}"><div class="h"><span>NO. ${String(w.id).padStart(4, '0')} · ${ago(w.lock_time)}</span><span>blk ${fmt(w.check_block || w.lock_block)}</span></div>
    <div class="cl">"${esc(clip(pretty(w).split('\n')[0], 90))}"</div>
    <div class="v"><span>${esc(w.caller)} · $${esc(clip(w.symbol, 12))}</span><span class="tag ${state}">${label}</span></div></a>`
}

const RULES = [
  ['“Dev won’t sell”', 'Held up if the creator’s wallet moved out 0.1% of supply or less in the window. Didn’t hold if it moved more. On record if the creator held none when the post went out.'],
  ['“2x”, “10x”', 'Held up if the price is at that multiple or above when it is checked. Hitting it while Qalibre watches live settles it on the spot.'],
  ['“Burning”', 'Held up if tokens were sent to the dead address in the window.'],
  ['“Going up”, “send it”', 'Held up if the price is higher when it is checked than when the post went out.'],
  ['Anything else', 'On record: the facts are printed, with no verdict, because the chain can’t settle an opinion.'],
]
const FAQ = [
  ['Does it cost anything?', 'No. There is no account and no wallet to connect. Paste a link and read the receipt.'],
  ['Where do the numbers come from?', 'Straight from Robinhood Chain’s public node. Every receipt names the block it was locked at and the block it was checked at, so anyone can verify it.'],
  ['How can it check an old post?', 'A post’s ID on X carries the second it was posted. Qalibre finds the block from that moment and rebuilds the token’s state there from the chain’s own transfer and swap records.'],
  ['Who is “the dev”?', 'For Pons launches, the creator the launchpad recorded on chain. For other tokens, the contract’s owner() when it has one, which is often the deployer but can be a multisig. When neither exists, the receipt leaves the dev wallet out rather than guess.'],
  ['When does it check?', 'Twenty-four hours after the post, unless the post says when: “in 3 days”, “by Friday”, “tonight”, “next week”. Calls from the last 30 days can be checked.'],
  ['Can a receipt be changed or removed?', 'No. A receipt is printed once from what the chain recorded. If the post is deleted later, the receipt keeps the text it read.'],
  ['Does Qalibre post on X?', 'No. The reply button opens a post from your own account, with the receipt attached as a link.'],
  ['How do notifications work?', 'Follow a receipt, a caller or a token and your browser tells you when a dev wallet moves, liquidity is pulled, a receipt prints, or that caller makes a new call. On iPhone, add Qalibre to your Home Screen first.'],
]

export const home = (env, d = { stats: {}, latest: [] }) => {
  const n = d.stats || {}
  const stats = n.total ? `<section class="stats" data-r><div><b data-n="${n.total}">${fmt(n.total)}</b><span>calls on record</span></div><div><b class="good" data-n="${n.held || 0}">${fmt(n.held || 0)}</b><span>held up</span></div><div><b class="bad" data-n="${n.broke || 0}">${fmt(n.broke || 0)}</b><span>didn’t hold</span></div><div><b data-n="${n.watching || 0}">${fmt(n.watching || 0)}</b><span>being watched now</span></div><div><b data-n="${n.callers || 0}">${fmt(n.callers || 0)}</b><span>callers with a page</span></div></section>` : ''
  const tick = (w) => { const [state, label] = tagOf(w); return `<a href="/r/${w.id}"><b class="tag ${state}">${label}</b>${esc(w.caller)} on $${esc(clip(w.symbol, 12))}<span>“${esc(clip(pretty(w).split('\n')[0], 54))}”</span></a>` }
  const ticker = d.latest?.length >= 3 ? `<div class="ticker" aria-label="Latest receipts"><div class="tt">${[...d.latest, ...d.latest].map(tick).join('')}</div></div>` : ''
  const latest = d.latest?.length ? `<section class="latest" data-r><div class="sh"><h2>Just printed.</h2><a class="ghost" href="/roll">See The Roll</a></div><div class="cards">${d.latest.map(mini).join('')}</div></section>` : ''
  return shell(env, 'Qalibre: every call gets a receipt', `<main class="hero">
  <section>
    <h1 class="rise"><span class="ln"><span>Every call</span></span><span class="ln"><span>gets a</span></span><span class="ln"><span><em>receipt.</em></span></span></h1>
    <p class="sub fade" style="--d:.35s">Paste any call from X. Qalibre finds the exact block it went out, follows Robinhood Chain from there, and prints what really happened. <b>Block numbers included.</b></p>
    <div class="fade" style="--d:.5s">${pasteForm()}</div>
    <p class="hint fade" style="--d:.6s">Old calls get their verdict in seconds. New ones are watched live, block by block.</p>
    <div class="proof"><div><b class="m">On chain</b>every line links to a block</div><div><b class="m">Unbiased</b>no opinions, only records</div><div><b class="m">Copies caught</b>linked to the first token</div></div>
  </section>
  <section class="stage" id="stage" aria-label="The Qalibre printer printing example receipts" style="--vled:#FF5A3C" data-leds="${DEMOS.map((x) => x[2]).join(',')}">
    <div class="glow"></div><div class="shadow"></div>
    <div class="pr"><div class="feet"><i></i><i></i></div><div class="body"></div><div class="seam"></div><div class="grille"><i></i><i></i><i></i></div><div class="btn"></div>
      <div class="screen"><div class="eyes"><div class="eye"></div><div class="eye"></div></div></div><div class="slot"></div></div>
    <div class="feed"><div class="paper" id="paper">${slip(env, DEMO, DEMO_J)}</div></div>
    <template id="ex">${DEMOS.map(([w, j]) => `<div>${slip(env, w, j)}</div>`).join('')}</template>
  </section>
</main>
${ticker}
${stats}
<section class="how" id="start" data-r>
  <h2>Three steps, no account.</h2>
  <ol>
    <li><span class="n m">01</span><b>Copy the link to a call.</b><p>Any post on X that names a Robinhood Chain token, by $TICKER or contract address.</p></li>
    <li><span class="n m">02</span><b>Paste it here.</b><p>Qalibre locks the call at the block the post went out, so it doesn’t matter when you paste it.</p></li>
    <li><span class="n m">03</span><b>Reply with the receipt.</b><p>One tap posts it under the original call, from your own account, where everyone who saw the call sees how it ended.</p></li>
  </ol>
  <form class="look" action="/t" method="get"><input class="m" name="q" placeholder="Look up a token address" autocomplete="off" spellcheck="false"><button>Look up</button></form>
</section>
${latest}
<section class="chain" data-r>
  <div class="ci"><div class="kicker m">The method</div><h2>Two blocks.<br>One verdict.</h2>
    <p>A call is words. The chain keeps numbers: what a token held at the block the post went out, and what it held when the call’s time was up. Qalibre reads both and prints the difference.</p></div>
  <div class="rail" aria-hidden="true"><div class="track">${Array.from({ length: 48 }, (_, i) => `<i style="--t:${(i * 37) % 11}"><s></s><s></s><s></s></i>`).join('')}</div>
    <div class="pin a"><span class="m">LOCKED</span><b class="m">blk 136,712,408</b><em>the post goes out</em></div>
    <div class="pin b"><span class="m">CHECKED</span><b class="m">blk 137,058,151</b><em>its time is up</em></div></div>
  <div class="diff m"><span>dev wallet <b class="bad">moved out 6.2% of supply</b></span><span>price <b class="bad">−41%</b></span><span>verdict <b class="bad">DIDN’T HOLD</b></span><span class="ex">the example receipt above</span></div>
</section>
<section class="rules" id="how" data-r>
  <div class="rl"><div class="kicker m">How a call is judged</div><h2>Rules you can read in a minute.</h2><p>Qalibre reads what the post promises, then compares the chain at two blocks: the one the post went out at, and the one it was checked at. Nothing else counts.</p></div>
  <dl>${RULES.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
</section>
<section class="who" data-r>
  <div><b>Traders</b><p>Before you follow a call, see how that caller’s last ones ended. Every X handle has a page.</p></div>
  <div><b>Callers</b><p>Every call you get right is on your page with its block number. Proof travels.</p></div>
  <div><b>Trackers</b><p>Paste a call from last week and get the verdict in seconds, then reply with it where everyone can see.</p></div>
  <div><b>Projects</b><p>Make a promise in public, and let the chain stamp it when you keep it.</p></div>
</section>
<section class="faq" id="faq" data-r><h2>Questions.</h2>${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>
${env.BOT_USERNAME ? `<p class="tg">In a Telegram group? <a class="ul" href="${addTo(env)}">Add Qalibre</a> and reply /remember under a call.</p>` : ''}`)
}

/** When the post doesn't say which token it means: show the post, ask for the contract address. */
export const needToken = (env, post, why, choices = []) =>
  shell(env, 'Which token? · Qalibre', `<main class="page"><div class="rp"><div>
  <div class="post"><div class="ph"><b>${esc(post.name)}</b><span class="m">@${esc(post.handle)}</span></div><p>${esc(post.text)}</p><a class="m" href="${esc(post.url)}" rel="noopener">${new Date(post.time * 1000).toUTCString().slice(5, 22)} UTC · view on X</a></div></div>
  <div><h2>Which token?</h2><p>${esc(why)}${choices.length ? '' : ' Paste its contract address and Qalibre will find it anywhere on Robinhood Chain.'}</p>
  ${choices.length ? `<div class="list" style="margin-top:22px">${choices.map((c) => `<form action="/x" method="post" style="margin:0"><input type="hidden" name="u" value="${esc(post.url)}"><input type="hidden" name="token" value="${esc(c.address)}"><button class="pick"><span><span class="sym">$${esc(clip(c.symbol || '?', 14))}</span><span class="m">${esc(short(c.address))}</span></span><span class="m">${BigInt(c.liq) > 0n ? 'trading' : 'no liquidity'} · first seen blk ${fmt(c.first_block)}</span></button></form>`).join('')}</div><p class="m" style="font-size:12.5px;color:var(--mute);margin-top:10px;line-height:1.6">Listed: tokens Qalibre has indexed with this ticker (every Pons launch and every token from the last week). If the right one isn’t here, paste its address below.</p>` : ''}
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
const utc = (t) => `${new Date(t * 1000).toUTCString().slice(5, 22)} UTC`

export function receiptPage(env, w, j, events = []) {
  const title = `${j ? VERDICT[j.verdict] : 'Watching'}: "${clip(pretty(w), 60)}"`
  const lead = j ? { held: 'Held up.', broke: 'Didn’t hold.', recorded: 'On record.' }[j.verdict] : 'Watching.'
  const x = w.src === 'x'
  const said = x ? 'posted this about' : 'said this about'
  const text = j
    ? `${who(w.caller, w.src)} ${said} $${esc(w.symbol)} at block ${fmt(w.lock_block)}. Qalibre checked it at block ${fmt(w.check_block)} and printed what the chain recorded in between.`
    : `${who(w.caller, w.src)} ${said} $${esc(w.symbol)} at block ${fmt(w.lock_block)}. Qalibre is watching it live and prints the receipt on ${new Date(w.due * 1000).toUTCString().slice(0, 22)} UTC, sooner if the chain answers first.`
  const url = `${env.BASE_URL}/r/${w.id}`
  const replyText = j ? `${lead} Checked against Robinhood Chain at block ${fmt(w.check_block)}.` : `Locked at block ${fmt(w.lock_block)}. Qalibre is watching this call.`
  const reply = `https://x.com/intent/post?in_reply_to=${esc(w.x_id)}&text=${encodeURIComponent(replyText)}&url=${encodeURIComponent(url)}`
  const share = `https://x.com/intent/post?text=${encodeURIComponent(`${lead} ${w.caller} on $${w.symbol}`)}&url=${encodeURIComponent(url)}`
  const post = x ? `<div class="post"><div class="ph"><b>${esc(w.x_name || w.caller)}</b><span class="m">${esc(w.caller)}</span></div><p>${esc(w.claim)}</p><a class="m" href="https://x.com/${esc(w.caller.slice(1))}/status/${esc(w.x_id)}" rel="noopener">${utc(w.lock_time)} · view on X</a></div>` : ''
  const judged = typeof JUDGED[w.kind] === 'function' ? JUDGED[w.kind](w) : JUDGED[w.kind] || JUDGED.none
  const steps = [
    [w.lock_time, w.lock_block, x ? 'Posted on X. The call is locked here.' : 'Called in Telegram. The call is locked here.', 'lock'],
    ...events.filter((e) => e.kind !== 'checked').map((e) => [e.time, e.block, e.text, 'alarm']),
    j ? [w.check_time, w.check_block, `${events.find((e) => e.kind === 'checked')?.text || 'Checked.'} ${VERDICT[j.verdict]}.`, j.verdict] : [w.due, null, 'Checked here at the latest, sooner if the chain answers first.', 'due'],
  ]
  const timeline = `<ol class="tl">${steps.map(([t, b, s, k]) => `<li class="${k}"><span class="m">${utc(t)}${b ? ` · blk ${fmt(b)}` : ''}</span>${esc(s)}</li>`).join('')}</ol>`
  return shell(env, `${title} · Qalibre`, `<main class="page"><div class="rp">
  <div>${slip(env, w, j)}</div>
  <div><h2 class="${j?.verdict || ''}">${lead}</h2><p>${text}</p>${post}
    <div class="actions">${x ? `<a class="cta" href="${reply}" rel="noopener">Reply on X with this receipt</a><a class="ghost" href="${share}" rel="noopener">Share</a>` : `<a class="cta" href="${share}" rel="noopener">Share receipt</a>`}<button class="ghost copy" data-url="${esc(url)}">Copy link</button></div>
    ${j ? '' : `<div class="fw">${follow('r', w.id, 'Notify me when it prints', 'Following this call', 'Done. Your browser will tell you when the dev wallet moves, liquidity is pulled, or the receipt prints.')}</div>`}
    <h3 class="sm">Timeline</h3>${timeline}
    <h3 class="sm">How this was judged</h3><p class="jd">${esc(judged)}</p>
    <p class="m" style="font-size:13px;margin-top:26px;line-height:1.8">Token <a class="ul" href="/t/${esc(w.token)}">$${esc(w.symbol)} · ${esc(w.token)}</a><br>Creator ${w.creator ? `<a class="ul" href="/c/${esc(w.creator)}">${esc(w.creator)}</a>` : 'unknown'}${x ? `<br>Caller <a class="ul" href="/${esc(w.caller)}">${esc(w.caller)}</a>` : ''}</p></div>
</div></main>`, text.replace(/<[^>]+>/g, ''), `${env.BASE_URL}/r/${w.id}.png`)
}

export function roll(env, rows, v = null) {
  const tabs = [['', 'All'], ['held', 'Held up'], ['broke', 'Didn’t hold'], ['watching', 'Watching']]
  return shell(env, 'The Roll · Qalibre', `<main class="page"><div class="rolltitle"><h2>The Roll</h2><p>Every call Qalibre is watching, and every receipt it printed.</p></div>
  <nav class="tabs">${tabs.map(([k, l]) => `<a class="${(v || '') === k ? 'on' : ''}" href="/roll${k ? '?v=' + k : ''}">${l}</a>`).join('')}</nav>
  <div class="roll">${rows.map(mini).join('') || '<div class="empty">Nothing here yet. <a class="ul" href="/#check">Paste a call from X</a> and it prints here.</div>'}</div></main>`)
}

/** Callers ranked by the share of their checkable calls that held up. */
export function board(env, d) {
  const row = (r, i) => {
    const checked = (r.held || 0) + (r.broke || 0)
    return `<a href="/${esc(r.caller)}"><span class="rk m">${i === null ? '' : String(i + 1).padStart(2, '0')}</span><span class="hd">${esc(r.caller)}</span><span class="m">${fmt(r.calls)} call${r.calls === 1 ? '' : 's'}</span><span class="m">${checked ? `${r.held || 0} of ${checked} held` : 'none checked yet'}</span><span class="pc ${checked && r.held / checked >= 0.5 ? 'good' : checked ? 'bad' : ''}">${checked ? Math.round((100 * (r.held || 0)) / checked) + '%' : '–'}</span></a>`
  }
  return shell(env, 'Callers · Qalibre', `<main class="tk">
  <div class="kicker m">Callers on X</div><h2>Who called it.</h2>
  <p class="rec">Ranked by the share of checkable calls that held up. A caller needs ${d.min} checked calls to be ranked, so one lucky call isn’t a record. “On record” calls don’t count either way.</p>
  <div class="sec"><div class="board">${d.ranked.map(row).join('') || `<div class="empty">No caller has ${d.min} checked calls yet. The board fills as calls are pasted and come back.</div>`}</div></div>
  ${d.recent.length ? `<div class="sec"><h3>Recently called</h3><div class="board">${d.recent.map((r) => row(r, null)).join('')}</div></div>` : ''}
</main>`, 'Callers on X ranked by how their Robinhood Chain calls held up, from receipts read straight from the chain.')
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
  <div class="fw">${follow('token', t.address, `Follow $${clip(t.symbol, 12)}`, `Following $${clip(t.symbol, 12)}`, `Done. Your browser will tell you about new calls on $${t.symbol} and every alarm on them.`)}</div>
  <div class="facts">${facts.map(([k, v, c]) => `<div><span>${esc(k)}</span><b class="${c}">${v}</b></div>`).join('')}</div>
  <div class="sec"><h3>What was said, and what happened</h3><div class="list">${calls || `<div class="r"><span>No calls on $${esc(t.symbol)} yet. <a class="ul" href="/#check">Paste one from X</a> and it lands here.</span></div>`}</div></div>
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
  <div class="kicker m">Caller on X</div><h2>${esc(d.handle)}</h2><div class="ad m"><a class="ul" href="https://x.com/${esc(d.handle.slice(1))}" rel="noopener">x.com/${esc(d.handle.slice(1))}</a></div>
  <div class="fw">${follow('caller', d.handle, `Follow ${d.handle}`, `Following ${d.handle}`, `Done. Your browser will tell you when ${d.handle} makes a new call and when each one prints.`)}</div>
  <p class="rec">${record} Every call below links to its receipt and the blocks it was checked at.</p>
  <div class="facts">${facts.map(([k, v, c]) => `<div><span>${esc(k)}</span><b class="${c}">${v}</b></div>`).join('')}</div>
  <div class="sec"><h3>Calls</h3><div class="list">${d.calls.map((w) => callRow(w, true)).join('')}</div></div>
  <div class="sec"><h3>Tokens called</h3><div class="list">${tokens.map((w) => `<a href="/t/${esc(w.token)}"><span><span class="sym">$${esc(w.symbol)}</span><span class="m">${esc(short(w.token))}</span></span><span class="m">${((n) => `${n} call${n === 1 ? '' : 's'}`)(d.calls.filter((c) => c.token === w.token).length)}</span></a>`).join('')}</div></div>
  <p class="m" style="font-size:12.5px;color:var(--mute);line-height:1.7">A call counts here when someone pastes it into Qalibre. Calls are locked at the block the post went out. \u201cOn record\u201d calls, where the chain can\u2019t settle the claim, are listed but not counted as held or broken.</p>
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
