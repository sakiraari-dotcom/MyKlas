const fs=require('fs'); const D=require('../src/core/omr/detect'); const T=D._internal;
for (const f of process.argv.slice(2)) {
 const img=D.decode(fs.readFileSync(f)); const {g,w,h}=T.toGrayScaled(img); const mask=T.threshold(g,w,h);
 const comps=T.components(mask,w,h,Math.max(12,Math.round((Math.max(w,h)/400)**2)));
 console.log(f,w,h);
 console.log('big',comps.filter(c=>c.n>250).sort((a,b)=>b.n-a.n).slice(0,12).map(c=>[c.n,c.bw,c.bh,(c.n/(c.bw*c.bh)).toFixed(2),c.cx|0,c.cy|0].join(',')).join(' | '));
}
for (const f of process.argv.slice(2)) {
 const img=D.decode(fs.readFileSync(f)); const {g,w,h}=T.toGrayScaled(img); const mask=T.threshold(g,w,h);
 const comps=T.components(mask,w,h,Math.max(12,Math.round((Math.max(w,h)/400)**2)));
 console.log('sq-ish', comps.filter(c=>c.n>120 && c.bw/c.bh>0.55 && c.bw/c.bh<1.8).sort((a,b)=>b.n-a.n).slice(0,14).map(c=>[c.n,c.bw,c.bh,(c.n/(c.bw*c.bh)).toFixed(2),c.cx|0,c.cy|0].join(',')).join(' | '));
}
