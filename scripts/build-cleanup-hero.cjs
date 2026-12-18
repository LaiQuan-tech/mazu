// 承心淨灘主視覺：媽祖在左前方帶路，三個人在右邊、都面向媽祖（2026-12-19 廟方指定）；大家在同一片沙灘上跟著走、邊走邊撿。神明圖只縮放，不重畫
const s=require('sharp');const P='/Users/chiehfanchung/Documents/coding/環島海報/淨灘人物_無白邊/',M='/Users/chiehfanchung/Documents/coding/mazu/public/beach-cleanup/';
const W=1250,H=880;
const puff=(x,y,r,o=1)=>`<g opacity="${o}" transform="translate(${x} ${y}) scale(${r/40})"><path d="M-50 26C-84 32-92-2-66-10C-66-38-32-46-20-28C-8-54 34-48 36-20C62-28 86 2 60 20C48 34 26 32 16 25C2 36-22 38-34 24C-38 28-44 28-50 26Z" fill="#fdefdf" stroke="#e6b99a" stroke-width="3.2" stroke-linejoin="round"/><path d="M-44 4q8-14 20-4M6-10q14-10 22 6" fill="none" stroke="#efcdb2" stroke-width="3" stroke-linecap="round"/></g>`;
const foot=(x,y)=>`<g fill="#c9a877" opacity=".5"><ellipse cx="${x}" cy="${y}" rx="13" ry="4.5"/><ellipse cx="${x+26}" cy="${y+11}" rx="13" ry="4.5"/></g>`;
const back=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
<radialGradient id="g"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset=".45" stop-color="#ffe9a8" stop-opacity=".5"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
<radialGradient id="sh"><stop offset="0" stop-color="#8a6a3c" stop-opacity=".5"/><stop offset=".6" stop-color="#8a6a3c" stop-opacity=".28"/><stop offset="1" stop-color="#8a6a3c" stop-opacity="0"/></radialGradient></defs><g transform="translate(${W} 0) scale(-1 1)">
<circle cx="945" cy="400" r="303" fill="url(#g)"/>
<ellipse cx="945" cy="775" rx="230" ry="26" fill="url(#sh)"/>
<ellipse cx="185" cy="745" rx="180" ry="24" fill="url(#sh)"/><ellipse cx="520" cy="832" rx="215" ry="28" fill="url(#sh)"/>
${foot(20,800)}${foot(110,815)}${foot(205,828)}
${puff(742,690,42)}${puff(655,668,33,.95)}${puff(572,648,25,.9)}${puff(500,630,18,.8)}${puff(440,616,12,.65)}</g>
</svg>`;
// 還沒撿的垃圾在前面，走過的沙灘是乾淨的
const front=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g transform="translate(${W} 0) scale(-1 1)">
<g transform="translate(742 838) rotate(-78)" stroke="#5c7f86" stroke-width="3" stroke-linejoin="round"><path d="M-12 30V-12Q-12-22-6-26V-36H6V-26Q12-22 12-12V30Z" fill="#d9f0f2" fill-opacity=".9"/><rect x="-8" y="-45" width="16" height="10" rx="2" fill="#5aa0c8"/><path d="M-12-4H12V14H-12Z" fill="#8fc7dc"/></g>
<g transform="translate(1090 830) rotate(74)" stroke="#a3552f" stroke-width="3" stroke-linejoin="round"><path d="M-14-18H14L10 20H-10Z" fill="#f2b28a"/><ellipse cx="0" cy="-18" rx="14" ry="5" fill="#fbe3d2"/></g>
</g></svg>`;
(async()=>{
const trim=(f,h,flop)=>{let i=s(f).trim().resize({height:h});return (flop?i.flop():i).png().toBuffer()};
const a=await trim(P+'和平島淨灘.png',395,true),b=await trim(P+'台江國家公園淨灘.png',400,false),m=await trim('/Users/chiehfanchung/Documents/coding/環島海報/製作檔/淨灘主視覺/媽祖原圖_600.webp',597,false);
for(const x of [a,b,m]){const q=await s(x).metadata();console.log(q.width,q.height)}
const out=await s({create:{width:W,height:H,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:Buffer.from(back)},{input:a,left:921,top:355},{input:m,left:96,top:165},{input:b,left:565,top:440},{input:Buffer.from(front)}]).png().toBuffer();
await s(out).webp({quality:86,alphaQuality:90}).toFile(M+'follow.webp').then(i=>console.log(i.size));
await s({create:{width:W,height:H,channels:3,background:'#f0dfba'}}).composite([{input:out}]).png().toFile('follow.png')})()
