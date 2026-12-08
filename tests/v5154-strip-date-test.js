// v5.154: the PLACED strip shows a date for a bet from another day (the owner took yesterday's five for today's).
const fs=require('fs'), s=fs.readFileSync(__dirname+'/../control.html','utf8'); let p=0,f=0; const check=(n,ok)=>{ if(ok){p++;console.log('PASS '+n);}else{f++;console.log('FAIL '+n);} };
const m=/function clockD\(ms\)\{[^\n]*\}/.exec(s);
check('clockD exists and the strip uses it', !!m && /clockD\(r\.t\)/.test(s));
const clock=ms=>new Date(ms).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const clockD=new Function('clock', m[0]+'\nreturn clockD;')(clock);
check('a bet from now shows only the time', clockD(Date.now())===clock(Date.now()));
const old=Date.now()-30*3600e3; check('a bet from 30 hours ago shows its date', /^[A-Z][a-z]{2} \d{1,2} /.test(clockD(old)));
console.log('\n'+p+' passed, '+f+' failed'); process.exit(f?1:0);
