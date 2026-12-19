/**
 * The Qalibre printer, as on the avatar: cream body, dark screen, mint eyes,
 * green button, paper slot. Only motion: a blink, and the eyes look up while
 * someone is pasting.
 */
export const bot = ({ label = 'The Qalibre printer', size = 1 } = {}) => `<div class="pbw" style="--s:${size}" role="img" aria-label="${label}"><div class="pbot">
<div class="feet"><i></i><i></i></div><div class="pbody"></div><div class="grille"><i></i><i></i><i></i></div><div class="pbtn"></div>
<div class="screen"><div class="eyes"><i></i><i></i></div></div><div class="seam"></div><div class="slot"></div></div></div>`

/** A small flat version for the nav. */
export const botMark = (size = 26) => `<svg class="mark" width="${size}" height="${Math.round(size * 0.76)}" viewBox="0 0 50 38" aria-hidden="true"><rect x="1" y="1" width="48" height="34" rx="14" fill="#F4EDE0" stroke="#101828" stroke-opacity=".12"/><rect x="9" y="7" width="32" height="15" rx="7.5" fill="#0C1110"/><rect x="15" y="12.5" width="7" height="4" rx="2" fill="#9AD8FF"/><rect x="28" y="12.5" width="7" height="4" rx="2" fill="#9AD8FF"/><rect x="11" y="27" width="28" height="3" rx="1.5" fill="#0C1110"/></svg>`

export const BOT_CSS = `
.pbw{position:relative;width:calc(470px * var(--s));height:calc(312px * var(--s))}
.pbot{position:absolute;left:0;top:0;width:470px;height:300px;transform:scale(var(--s));transform-origin:top left}
.pbot .feet{position:absolute;left:70px;right:70px;bottom:-8px;height:20px;display:flex;justify-content:space-between}
.pbot .feet i{width:64px;height:20px;border-radius:0 0 12px 12px;background:#1A1B1E}
.pbot .pbody{position:absolute;inset:0;border-radius:96px;background:linear-gradient(180deg,#FBF8F1 0%,#F1EBDF 60%,#E4DBCB 100%);box-shadow:inset 0 3px 0 rgba(255,255,255,.95),inset 0 -12px 22px rgba(120,96,60,.14),0 30px 50px -18px rgba(40,30,15,.45)}
.pbot .grille{position:absolute;left:62px;top:40px;display:flex;gap:6px}.pbot .grille i{width:26px;height:5px;border-radius:3px;background:#DCD2C0}
.pbot .pbtn{position:absolute;right:58px;top:30px;width:32px;height:32px;border-radius:50%;background:radial-gradient(circle at 38% 32%,#F2CB6E,#B08D57 55%,#7A5E2E);box-shadow:0 2px 0 rgba(255,255,255,.9),0 3px 6px rgba(90,60,20,.35)}
.pbot .screen{position:absolute;left:84px;top:62px;width:302px;height:132px;border-radius:52px;background:radial-gradient(90% 90% at 50% 20%,#142220,#07090A 70%);box-shadow:0 2px 0 rgba(255,255,255,.95);overflow:hidden}
.pbot .screen:before{content:'';position:absolute;inset:0;background:radial-gradient(circle,rgba(255,255,255,.05) 1px,transparent 1.4px) 0 0/6px 6px}
.pbot .eyes{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:58px;transition:transform .4s cubic-bezier(.3,.6,.1,1)}
.pbot .eyes i{width:54px;height:18px;border-radius:9px;background:#9AD8FF;box-shadow:0 0 10px rgba(154,216,255,.7),0 0 26px rgba(154,216,255,.35);animation:blink 6s infinite}
.pbot .seam{position:absolute;left:44px;right:44px;top:212px;height:1.5px;background:rgba(150,128,96,.28);box-shadow:0 1px 0 rgba(255,255,255,.7)}
.pbot .slot{position:absolute;left:79px;right:79px;top:237px;height:17px;border-radius:9px;background:#0B0C0E;box-shadow:0 1.5px 0 rgba(255,255,255,.9)}
.pbw.up .eyes{transform:translateY(-12px)}
@keyframes blink{0%,95%,100%{transform:scaleY(1)}97%{transform:scaleY(.12)}}
@media (prefers-reduced-motion:reduce){.pbot .eyes i{animation:none}.pbot .eyes{transition:none}}
`
