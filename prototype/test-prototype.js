// Test automatique du prototype Hémicycle V1.0 : parcourt tous les écrans et actions pour les 4 profils.
// Utilisation : npm install jsdom@24 && node tests/crawl.js
const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(require('path').join(__dirname,'hemicycle-prototype-v1.0.html'),'utf8');
async function run(role){
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true});const w=dom.window,d=w.document;const errs=[];
 w.addEventListener('error',e=>errs.push(e.message));w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLFormElement.prototype.requestSubmit=function(){this.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}))};
 await new Promise(r=>setTimeout(r,50));
 const click=el=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
 const q=s=>d.querySelector(s);
 click(q('[data-v=role]'));click(q(`[data-a=role][data-v=${role}]`));click(q('#app .btn[data-a=go]'));click(q('[data-a=finish]'));
 const nav=v=>{const b=d.createElement('button');b.dataset.a='go';b.dataset.v=v;d.body.appendChild(b);click(b);b.remove()};
 const seen=new Set(),queue=[],bad=[],dead=new Set();
 const harvest=()=>{d.querySelectorAll('[data-a=go]').forEach(b=>{const v=b.dataset.v;if(!seen.has(v)){seen.add(v);queue.push(v)}});
  d.querySelectorAll('#app button:not([data-a]):not([type=submit]), #app .row:not(button):not(label):not([data-a]) .t1[style*=underline]').forEach(b=>dead.add(b.textContent.trim().slice(0,40)));
  const txt=d.querySelector('#app').textContent;if(/undefined|NaN|\[object/.test(txt))bad.push('bad text on '+cur);};
 let cur='';
 for(const t of ['espace','home','fil','search','suivis','agenda']){const tb=q(`[data-a=tab][data-v=${t}]`);if(tb){click(tb);cur='tab:'+t;harvest()}}
 // texte tabs
 let n=0;while(queue.length&&n<400){const v=queue.shift();n++;click(q('[data-a=tab][data-v=home]'));nav(v);cur=v;
  if(d.querySelector('#app').innerHTML.length<80||/introuvable/.test(d.querySelector('#app').textContent))bad.push('empty '+v);
  harvest();
  if(v.startsWith('texte:')){for(const tt of ['apercu','texte','articles','amend','votes','positions','parcours']){click(q(`[data-a=tt][data-v=${tt}]`));harvest();
    if(tt==='amend'){for(const s of ['com','seance'])for(const k of ['groupe','article','theme']){click(q(`[data-a=stage][data-v=${s}]`));click(q(`[data-a=amtab][data-v=${k}]`));harvest()}const c=q('[data-a=amc]');if(c)click(c);for(const f of ['Adopté','Rejeté','all'])click(q(`[data-a=amf][data-v="${f}"]`))}
    if(tt==='texte'){d.querySelectorAll('[data-a=ver]').forEach(b=>{click(q(`[data-a=ver][data-v=${b.dataset.v}]`));harvest()})}}}
  d.querySelectorAll('#app [data-a=vid]').forEach(b=>{click(b);if(!d.querySelector('.sheet'))bad.push('novid '+cur);const c=d.querySelector('.sheet button[data-a=close]');c&&click(c)});
  // try other actions on page
  for(const a of ['vid','ff','refresh','cal','dtab','mesam','agv','agm','wk','day','qf','try','sugg','inv','tog','stage','mf']){const b=q(`#app [data-a=${a}]`);if(b){try{click(b)}catch(e){errs.push(a+':'+e.message)}const c=q('#layer [data-a=close]');if(c)click(q('.sheet button[data-a=close]'))}}
 }
 // account flows
 click(q('#bar .me'));d.querySelectorAll('[data-nt]').forEach(c=>{c.checked=!c.checked;c.dispatchEvent(new w.Event('change',{bubbles:true}))});click(q('#bar .me'));click(q('[data-a=tab][data-v=home]'));click(q('[data-a=push]'));const pt=d.querySelector('#push').textContent;click(q('#bar .me'));d.querySelectorAll('[data-nt]').forEach(c=>{c.checked=true;c.dispatchEvent(new w.Event('change',{bubbles:true}))});click(q('#bar .me'));for(const a of ['zoom','logoutask','logoutx']){const b=q(`[data-a=${a}]`);b&&click(b)}
 const nm=q('[data-name]');if(nm){nm.value='Test Nom';nm.dispatchEvent(new w.Event('change',{bubbles:true}))}
 click(q('[data-a=logoutask]'));click(q('[data-a=logout]'));const atRole=!!q('[data-a=role]');
 await new Promise(r=>setTimeout(r,50));
 const ai=!!q('.navai');console.log(role,'navAssistant',ai,'routes',seen.size,'visited',n,'errors',errs.slice(0,5),'bad',bad.slice(0,8),'dead',[...dead].slice(0,10),'logout→role',atRole);
}
(async()=>{for(const r of ['citoyen','collab','depute','presse'])await run(r);process.exit(0)})();
