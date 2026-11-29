// v5.92: the chance tabs show the range ("70–75% 1") instead of the emoji and name ("🛋️ Tranqui 1"). Tests written before that read the old words: this maps a tab's text back so their expectations still describe the same tab.
const MAP={'75%+':'😴 Boring','70–75%':'🛋️ Tranqui','65–70%':'💪 Machín','60–65%':'⚖️ Parejo','55–60%':'🪙 Volado','50–55%':'🎲 Dado','45–50%':'🍀 Suertudo','<45%':'🔮 Brujo'};
function legacyTab(t){ t=String(t==null?'':t); for(const k in MAP){ if(t.startsWith(k)) return MAP[k]+t.slice(k.length); } return t; }
module.exports={legacyTab, MAP};
