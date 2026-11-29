// v5.92: a Hands-free sport chip is the name with a circle (the state is in data-s and the tooltip). Tests written before that read the old words ("NBA: Shadow (switch to Live)"): this rebuilds them from the name and the state, so their expectations still describe the same chip.
const OLD={'NFL':'Football','Basketball':'NBA','Hockey':'NHL'};
async function chipSay(p, sel){ const o=await p.evaluate(s=>{ const e=document.querySelector(s); return e?{t:e.textContent.replace(/\s+/g,' ').trim(), s:e.getAttribute('data-s')||'', ti:e.title||'', d:!!e.disabled, h:!!e.hidden}:null; }, sel); if(!o) return '';
  const n=OLD[o.t]||o.t; if(o.d && /follows the mode/.test(o.ti)) return n+': follows the mode';
  const v=o.s==='live'?'LIVE (switch to Shadow)':o.s==='off'?'OFF':o.s==='shadow'?'Shadow (switch to Live)':''; return v?n+': '+v:n; }
module.exports={chipSay};
