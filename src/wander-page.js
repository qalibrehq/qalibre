// The Wanderer start page: meet Qali, make a passkey, and get your own Qali on Robinhood Chain.
import { readFileSync } from 'node:fs'
import { qali } from './qali.js'

const font = (f) => readFileSync(new URL(`../assets/fonts/${f}`, import.meta.url)).toString('base64')
let fonts = null
const fontCss = () => (fonts ??= `@font-face{font-family:B;font-weight:800;font-display:swap;src:url(data:font/woff;base64,${font('bricolage-grotesque-latin-800-normal.woff')})}
@font-face{font-family:B;font-weight:500;font-display:swap;src:url(data:font/woff;base64,${font('bricolage-grotesque-latin-500-normal.woff')})}
@font-face{font-family:M;font-weight:500;font-display:swap;src:url(data:font/woff;base64,${font('ibm-plex-mono-latin-500-normal.woff')})}`)

export function wanderPage(cfg) {
  const testnet = process.env.WANDERER_CHAIN !== 'mainnet'
  const chain = testnet ? { id: 46630, rpc: 'https://rpc.testnet.chain.robinhood.com' } : { id: 4663, rpc: 'https://rpc.mainnet.chain.robinhood.com' }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Meet your Qali · Qalibre</title><meta name="robots" content="noindex">
<style>${fontCss()}
*{margin:0;box-sizing:border-box}
:root{--ink:#0B1B3F;--blue:#1D5BEA;--paper:#FBF8F1;--mute:#5B6478;--cream:#FFE3A8}
body{min-height:100vh;background:var(--paper);color:var(--ink);font-family:B,system-ui,sans-serif;-webkit-font-smoothing:antialiased;display:flex;flex-direction:column}
header{display:flex;justify-content:space-between;align-items:center;padding:24px clamp(20px,5vw,56px)}
.logo{font-weight:800;font-size:22px;letter-spacing:-.03em;color:var(--ink);text-decoration:none}
.net{font-family:M;font-size:12px;letter-spacing:.16em;color:var(--mute);border:1px solid rgba(11,27,63,.14);border-radius:99px;padding:7px 12px}
main{flex:1;display:grid;grid-template-columns:1.05fr .95fr;align-items:center;gap:40px;padding:0 clamp(20px,5vw,56px) 56px;max-width:1240px;margin:0 auto;width:100%}
@media (max-width:860px){main{grid-template-columns:1fr;text-align:center;gap:8px}.stage{order:-1}.stage svg{width:min(190px,50vw)!important}header{padding:18px 20px}.net{font-size:10px;padding:6px 10px}h1{font-size:clamp(38px,10.5vw,56px)}p.lead{font-size:16px;margin:12px auto 18px}input,button{padding:16px 18px}form{flex-direction:column;align-items:stretch}}
.k{font-family:M;font-size:13px;letter-spacing:.22em;color:var(--blue);margin-bottom:18px}
h1{font-weight:800;font-size:clamp(44px,6.4vw,86px);letter-spacing:-.055em;line-height:.93}
h1 em{font-style:normal;color:var(--blue)}
p.lead{font-weight:500;font-size:clamp(18px,1.6vw,21px);line-height:1.5;color:var(--mute);margin:22px 0 32px;max-width:520px}
@media (max-width:860px){p.lead{margin-left:auto;margin-right:auto}}
form{display:flex;gap:10px;max-width:520px;flex-wrap:wrap}
@media (max-width:860px){form{margin:0 auto;justify-content:center}}
input{flex:1;min-width:200px;font:500 18px B,system-ui;padding:18px 20px;border-radius:16px;border:1.5px solid rgba(11,27,63,.16);background:#fff;color:var(--ink);outline:none}
input:focus{border-color:var(--blue);box-shadow:0 0 0 4px rgba(29,91,234,.12)}
button{font:800 18px B,system-ui;letter-spacing:-.01em;padding:18px 26px;border-radius:16px;border:0;background:var(--blue);color:#fff;cursor:pointer;box-shadow:0 12px 26px -12px rgba(29,91,234,.8)}
button:disabled{opacity:.55;cursor:wait}
.alt{margin-top:18px;font-weight:500;font-size:15px;color:var(--mute)}
.alt a{color:var(--ink);font-weight:800;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.msg{margin-top:16px;font-weight:500;font-size:15px;min-height:22px}
.msg.err{color:#C2412D}
.stage{position:relative;display:flex;justify-content:center}
.stage .glow{position:absolute;inset:8% 6%;background:radial-gradient(closest-side,rgba(29,91,234,.18),transparent);filter:blur(8px)}
.stage svg{position:relative;width:min(420px,80vw);height:auto;animation:bob 3.2s ease-in-out infinite}
@keyframes bob{50%{transform:translateY(-10px)}}
.card{display:none;background:#fff;border-radius:24px;padding:28px;box-shadow:0 30px 60px -30px rgba(11,27,63,.35);max-width:520px}
.card h2{font-weight:800;font-size:32px;letter-spacing:-.04em}
.card .addr{font-family:M;font-size:13px;color:var(--mute);margin-top:10px;word-break:break-all}
.card .row{display:flex;gap:10px;margin-top:20px;font-weight:500;color:var(--mute);font-size:15px;line-height:1.5}
.fine{font-family:M;font-size:12px;letter-spacing:.08em;color:var(--mute);margin-top:26px;opacity:.8}
</style></head><body>
<header><a class="logo" href="/">Qalibre</a><div class="net">${testnet ? 'ROBINHOOD CHAIN · TESTNET' : 'ROBINHOOD CHAIN'}</div></header>
<main>
<section>
  <div id="start">
    <div class="k">MEET YOUR QALI</div>
    <h1>Your own explorer on <em>Robinhood Chain.</em></h1>
    <p class="lead">Name your Qali and it heads off to visit new apps on the chain. It comes home with postcards and real souvenirs. Sign in with Face ID or your fingerprint. No seed words.</p>
    <form id="f"><input id="name" maxlength="24" placeholder="Name your Qali" autocomplete="off" required><button id="go" type="submit">Create my Qali</button></form>
    <div class="alt">Already have one? <a id="back">Unlock with your passkey</a></div>
    <div class="msg" id="msg"></div>
  </div>
  <div class="card" id="card">
    <div class="k">READY TO EXPLORE</div>
    <h2 id="cname">Qali</h2>
    <div class="addr" id="caddr"></div>
    <div class="row">Your passkey owns this explorer's wallet on Robinhood Chain. Nobody else can move what's in it, including us.</div>
  </div>
  <div class="fine">FREE TO START · YOUR PASSKEY, YOUR QALI</div>
</section>
<div class="stage"><div class="glow"></div>${qali('hero', {})}</div>
</main>
<script>window.QALI_CHAIN=${JSON.stringify(chain)}</script>
<script src="/wanderer.js" defer></script>
<script>
const $=(i)=>document.getElementById(i), msg=(t,err)=>{$('msg').textContent=t;$('msg').className='msg'+(err?' err':'')}
const show=(w)=>{$('start').style.display='none';$('card').style.display='block';$('cname').textContent=w.name;$('caddr').textContent=w.address}
const busy=(b)=>{$('go').disabled=b}
const nice=(e)=>/NotAllowed|cancel|abort/i.test(String(e&&(e.name||e.message)))?'Passkey cancelled. Try again when you are ready.':(e&&e.message)||'Something went wrong.'
window.addEventListener('qali-ready',async()=>{const w=await Qali.me();if(w)show(w)})
$('f').onsubmit=async(e)=>{e.preventDefault();busy(true);msg('Waiting for your passkey…');try{show(await Qali.create($('name').value.trim()))}catch(x){msg(nice(x),1)}finally{busy(false)}}
$('back').onclick=async()=>{busy(true);msg('Waiting for your passkey…');try{show(await Qali.unlock())}catch(x){msg(nice(x),1)}finally{busy(false)}}
</script>
</body></html>`
}
