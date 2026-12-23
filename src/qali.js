// Qali, the Wanderer: pure SVG, parametric for poses and animation frames.
export const qali = (id = 'a', o = {}) => {
  const { mouth = 'laugh', arms = 'wave', extra = 'arcs', bob = 0, armRot = 0, tail = 0, blink = 0, step = 0, tilt = -5, hatTilt = -12, arc = '#1D5BEA' } = o
  const eyeRy = 25 * (1 - blink)
  const pup = (cx) => blink > .6 ? '' : `<ellipse cx="${cx + 5}" cy="152" rx="13" ry="${15 * (1 - blink)}" fill="#0B1B3F"/><circle cx="${cx + 10}" cy="145" r="5.5" fill="#fff"/><circle cx="${cx}" cy="159" r="2.4" fill="#fff"/>`
  const eye = (cx) => (mouth === 'sleep' || blink > .6)
    ? `<path d="M${cx - 16} 152 Q${cx} 164 ${cx + 16} 152" stroke="#0B1B3F" stroke-width="5" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="${cx}" cy="150" rx="21" ry="${Math.max(eyeRy, 2)}" fill="#fff"/>${pup(cx)}`
  const browY = mouth === 'o' ? 112 : 120
  const brows = mouth === 'sleep' ? '' : `<path d="M${112} ${browY + 4} Q128 ${browY - 6} 144 ${browY}" stroke="#0B1B3F" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M${170} ${browY} Q186 ${browY - 7} 202 ${browY + 3}" stroke="#0B1B3F" stroke-width="5" fill="none" stroke-linecap="round"/>`
  const mouths = {
    laugh: `<path d="M140 184 Q162 218 186 184 Q162 192 140 184Z" fill="#0B1B3F"/><path d="M150 198 Q162 212 175 198 Q162 192 150 198Z" fill="#FF6F8E"/><path d="M146 186 Q162 191 180 186" stroke="#fff" stroke-width="3" fill="none" opacity=".9"/>`,
    o: `<ellipse cx="162" cy="194" rx="11" ry="14" fill="#0B1B3F"/><ellipse cx="162" cy="200" rx="6" ry="5" fill="#FF6F8E"/>`,
    smile: `<path d="M146 188 Q162 202 178 188" stroke="#0B1B3F" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    sleep: `<ellipse cx="162" cy="194" rx="6" ry="5" fill="#0B1B3F"/>`,
  }
  const shoulderR = [222, 196], shoulderL = [80, 206]
  const armUp = (sx, sy, rot, mirror = false) => `<g transform="rotate(${rot} ${sx} ${sy})${mirror ? '' : ''}">
    <path d="M${sx} ${sy} C${sx + (mirror ? -30 : 30)} ${sy - 20} ${sx + (mirror ? -42 : 42)} ${sy - 54} ${sx + (mirror ? -38 : 38)} ${sy - 82}" stroke="#2466F0" stroke-width="24" fill="none" stroke-linecap="round"/>
    <circle cx="${sx + (mirror ? -38 : 38)}" cy="${sy - 86}" r="16" fill="#2F7BFF"/>
    <ellipse cx="${sx + (mirror ? -44 : 32)}" cy="${sy - 92}" rx="5" ry="3" fill="#fff" opacity=".35"/></g>`
  const armDown = (sx, sy, rot, mirror = false) => `<g transform="rotate(${rot} ${sx} ${sy})"><path d="M${sx} ${sy} C${sx + (mirror ? -20 : 20)} ${sy + 14} ${sx + (mirror ? -26 : 26)} ${sy + 32} ${sx + (mirror ? -22 : 22)} ${sy + 46}" stroke="#2466F0" stroke-width="24" fill="none" stroke-linecap="round"/><circle cx="${sx + (mirror ? -22 : 22)}" cy="${sy + 48}" r="14" fill="#2F7BFF"/></g>`
  const right = arms === 'down' ? armDown(...shoulderR, armRot * .3) : armUp(...shoulderR, armRot)
  const left = arms === 'both' ? armUp(...shoulderL, -armRot, true) : armDown(...shoulderL, 20 + armRot * .4, true)
  const arcs = extra === 'arcs' && arms !== 'down' ? `<g stroke="${arc}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".55"><path d="M${286 + armRot * .3} 78 q14 16 8 36"/><path d="M${300 + armRot * .3} 62 q22 26 10 58"/></g>` : ''
  const zz = extra === 'zz' ? `<g font-family="Georgia,serif" font-weight="700" fill="${arc}" opacity=".8"><text x="236" y="36" font-size="24">z</text><text x="260" y="6" font-size="32">z</text><text x="290" y="-22" font-size="40">Z</text></g>` : ''
  const confetti = extra === 'confetti' ? [[0,180,'#FF7A45',40],[300,200,'#12925A',-20],[-6,60,'#FF6F8E',70],[296,-4,'#FF7A45',15],[100,-6,'#2F7BFF',-40],[214,0,'#12925A',25],[30,40,'#FF7A45',20],[270,30,'#FFC861',-30],[60,90,'#12925A',45],[250,96,'#FF6F8E',10],[150,8,'#FFE3A8',60],[18,140,'#FFC861',-15],[290,150,'#2F7BFF',30]].map(([x,y,c,r])=>`<rect x="${x}" y="${y}" width="12" height="6" rx="2" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('') : ''
  return `<svg viewBox="-20 -20 340 350" xmlns="http://www.w3.org/2000/svg" overflow="visible"><defs>
<radialGradient id="bd${id}" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#79AEFF"/><stop offset=".5" stop-color="#2F7BFF"/><stop offset="1" stop-color="#1243CC"/></radialGradient>
<linearGradient id="ht${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFAF0"/><stop offset="1" stop-color="#E8DBBE"/></linearGradient>
<linearGradient id="bg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFCD6B"/><stop offset="1" stop-color="#E0951F"/></linearGradient>
<linearGradient id="sc${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF8A55"/><stop offset="1" stop-color="#EE4D2B"/></linearGradient></defs>
${zz}${confetti}
<ellipse cx="152" cy="312" rx="${78 + bob * .8}" ry="10" fill="rgba(8,24,70,.2)"/>
<g transform="translate(0 ${bob})">
 <!-- legs -->
 <g transform="rotate(${-18 + step} 126 270)"><rect x="112" y="250" width="26" height="40" rx="12" fill="#1C4FD8"/><path d="M98 292 C98 278 140 276 146 290 C150 302 100 304 98 292Z" fill="#0F2459"/><path d="M104 286 q12 -4 22 -2" stroke="#3B5CB0" stroke-width="3" fill="none" stroke-linecap="round"/></g>
 <g transform="rotate(${8 - step} 180 270)"><rect x="166" y="250" width="26" height="44" rx="12" fill="#1C4FD8"/><path d="M160 296 C160 282 204 280 210 294 C214 306 162 308 160 296Z" fill="#0F2459"/><path d="M168 290 q12 -4 22 -2" stroke="#3B5CB0" stroke-width="3" fill="none" stroke-linecap="round"/></g>
 <g transform="rotate(${tilt} 152 280)">
  <!-- scarf tails flowing back -->
  <g transform="skewY(${tail})"><path d="M84 204 C58 196 40 214 16 202 C24 218 12 232 -4 230 C24 246 56 230 88 222Z" fill="url(#sc${id})"/><path d="M80 212 C60 210 44 222 22 216" stroke="#FFB08A" stroke-width="3" fill="none" opacity=".7"/></g>
  <!-- backpack -->
  <g transform="rotate(-12 64 180)"><rect x="34" y="128" width="62" height="100" rx="22" fill="url(#bg${id})"/><rect x="40" y="176" width="50" height="34" rx="12" fill="#D08518"/><circle cx="65" cy="152" r="10" fill="#FF7A45"/><path d="M60 152 l4 4 l7-8" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/><rect x="48" y="118" width="34" height="14" rx="7" fill="#C27512"/><path d="M40 236 h50" stroke="#B8860B" stroke-width="0"/><rect x="40" y="226" width="50" height="14" rx="7" fill="#E9E0CC"/></g>
  <!-- body -->
  <path d="M70 202 C66 122 104 86 154 86 C204 86 240 122 236 202 C234 252 200 280 153 280 C106 280 72 252 70 202Z" fill="url(#bd${id})"/>
  <ellipse cx="118" cy="124" rx="28" ry="15" fill="#fff" opacity=".24" transform="rotate(-28 118 124)"/>
  <path d="M90 254 C116 272 190 272 216 252" stroke="#1243CC" stroke-width="6" fill="none" opacity=".35" stroke-linecap="round"/>
  <!-- strap -->
  <path d="M100 112 C88 150 88 196 98 240" stroke="#C27512" stroke-width="9" fill="none" stroke-linecap="round"/>
  ${left}
  <!-- scarf wrap -->
  <path d="M78 196 C112 218 184 218 228 194 L230 214 C186 238 112 238 76 216Z" fill="url(#sc${id})"/>
  <path d="M88 208 C122 226 180 226 220 206" stroke="#FFB08A" stroke-width="3" fill="none" opacity=".7"/>
  <!-- face -->
  ${brows}${eye(128)}${eye(186)}
  <ellipse cx="104" cy="182" rx="13" ry="8" fill="#FF9FBE" opacity=".85"/><ellipse cx="212" cy="180" rx="13" ry="8" fill="#FF9FBE" opacity=".85"/>
  ${mouths[mouth]}
  ${right}${arcs}
  <!-- hat -->
  <g transform="rotate(${hatTilt} 152 90)">
   <ellipse cx="152" cy="96" rx="94" ry="19" fill="#DCCDAA"/><ellipse cx="152" cy="92" rx="94" ry="18" fill="url(#ht${id})"/>
   <path d="M98 92 C100 48 126 30 152 30 C178 30 204 48 206 92Z" fill="url(#ht${id})"/>
   <path d="M100 78 C134 88 170 88 204 78 L205 92 C170 102 134 102 99 92Z" fill="#FF7A45"/>
   <path d="M188 82 C204 60 226 44 246 40 C234 56 216 74 194 88Z" fill="#12925A"/><path d="M192 86 C210 66 228 52 244 42" stroke="#0B6B40" stroke-width="2" fill="none"/>
   <path d="M116 50 C126 40 140 36 152 35" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/>
  </g>
 </g>
</g></svg>`
}
