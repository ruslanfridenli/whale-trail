const $ = id => document.getElementById(id);
const I18N = {
  en: { watch:"tracked wallets", demo:"▶ start demo feed", notify:"🔔 enable notifications", import:"⇪ import csv/json", feed:"live buys", empty:"no buys yet — add a wallet or start the demo feed", self:"run your own watcher", selftxt:"this static build ships a simulated feed. for real on-chain monitoring run the node backend from the repo: npm install && npm run dev, then point it at a helius / quicknode rpc url. wallets never leave this browser.", disc:"always verify on-chain", added:"added", invalid:"not a solana address", demoOn:"demo feed running — simulated buys", notifyOn:"notifications enabled", notifyOff:"notifications blocked", impOk:"imported", buy:"buy", sell:"sell" },
  de: { watch:"beobachtete wallets", demo:"▶ demo-feed starten", notify:"🔔 benachrichtigungen", import:"⇪ csv/json importieren", feed:"live-käufe", empty:"noch keine käufe — wallet hinzufügen oder demo-feed starten", self:"eigenen watcher starten", selftxt:"dieser statische build liefert einen simulierten feed. für echtes on-chain-monitoring das node-backend aus dem repo starten: npm install && npm run dev, dann eine helius-/quicknode-rpc-url eintragen. wallets verlassen diesen browser nie.", disc:"immer on-chain prüfen", added:"hinzugefügt", invalid:"keine solana-adresse", demoOn:"demo-feed läuft — simulierte käufe", notifyOn:"benachrichtigungen an", notifyOff:"benachrichtigungen blockiert", impOk:"importiert", buy:"kauf", sell:"verkauf" }
};
let lang='en';
const t=k=>(I18N[lang]||I18N.en)[k]||k;
function applyLang(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-i]').forEach(el=>el.textContent=t(el.dataset.i));
  document.querySelectorAll('.lang button').forEach(b=>b.classList.toggle('on',b.dataset.lang===lang));
}
document.querySelectorAll('.lang button').forEach(b=>b.onclick=()=>{lang=b.dataset.lang;applyLang();});

const LS='wt-wallets';
let wallets=JSON.parse(localStorage.getItem(LS)||'[]');
let feed=[],demoTimer=null,notifyOn=false;
const TOKENS=['BONK','WIF','POPCAT','MEW','GOAT','ACT','FWOG','CHILLGUY','PNUT','TURBO'];
const cv=$('cv'),ctx=cv.getContext('2d');

function save(){localStorage.setItem(LS,JSON.stringify(wallets));renderWallets();}
function validAddr(a){return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a.trim());}

function renderWallets(){
  $('wallets').innerHTML = wallets.length? wallets.map((w,i)=>
    '<div class="wrow"><span class="lbl"></span><span class="addr" title="'+w.address+'">'+w.address.slice(0,6)+'…'+w.address.slice(-4)+'</span>'+(w.name?'<span class="lbl">'+esc(w.name)+'</span>':'')+'<button data-i="'+i+'">✕</button></div>'
  ).join('') : '<p class="dim">—</p>';
  $('wallets').querySelectorAll('button').forEach(b=>b.onclick=()=>{wallets.splice(+b.dataset.i,1);save();});
}
function esc(s){return String(s).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));}

$('add').onclick=()=>{
  const a=$('addr').value.trim(),n=$('name').value.trim();
  if(!validAddr(a)){status(t('invalid'));return;}
  if(wallets.some(w=>w.address===a))return;
  wallets.push({address:a,name:n});$('addr').value='';$('name').value='';save();status(t('added')+' '+a.slice(0,8)+'…');
};
$('addr').addEventListener('keydown',e=>{if(e.key==='Enter')$('add').click();});
let statusTimer;
function status(m){$('feed').insertAdjacentHTML('afterbegin','<p class="dim">'+esc(m)+'</p>');}

$('demo').onclick=()=>{
  if(demoTimer){clearInterval(demoTimer);demoTimer=null;return;}
  status(t('demoOn'));
  demoTimer=setInterval(pumpBuy,1800+Math.random()*2200);
};
$('notify').onclick=async()=>{
  if(!('Notification' in window)){status('notifications unsupported');return;}
  const p=await Notification.requestPermission();
  notifyOn=p==='granted';status(notifyOn?t('notifyOn'):t('notifyOff'));
};
$('import').onclick=()=>$('impfile').click();
$('impfile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const txt=await f.text();let data;
    if(f.name.endsWith('.json'))data=JSON.parse(txt);
    else data=txt.split(/\r?\n/).filter(Boolean).map(l=>{const[a,...r]=l.split(',');return{address:a.trim(),name:r.join(',').trim()};});
    const list=Array.isArray(data)?data:(data.profiles||[]);
    let n=0;
    for(const p of list){
      const a=(p.address||p.walletAddress||p.solanaAddress||p.wallet||p.publicKey||'').trim();
      if(!validAddr(a))continue;
      if(/do not copy trade me/i.test(p.bio||p.description||''))continue;
      if(!wallets.some(w=>w.address===a)){wallets.push({address:a,name:p.name||p.username||p.handle||''});n++;}
    }
    save();status(t('impOk')+' '+n);
  }catch(err){status('import failed');}
};

function pumpBuy(){
  const w=wallets.length?wallets[Math.floor(Math.random()*wallets.length)]:{address:'demo…',name:'demo wallet'};
  const tok=TOKENS[Math.floor(Math.random()*TOKENS.length)];
  const amt=(Math.random()*40+0.5).toFixed(3);
  const ev={wallet:w.address,name:w.name,tok,amt:parseFloat(amt),t:Date.now()};
  feed.unshift(ev);if(feed.length>60)feed.pop();
  renderFeed();draw();
  if(notifyOn&&Math.random()<0.4){try{new Notification('whale-trail — '+tok+' buy',{body:(w.name||w.address.slice(0,8))+' bought '+amt+' SOL of '+tok});}catch(e){}}
}
function renderFeed(){
  const el=$('feed');
  el.innerHTML = feed.length? feed.slice(0,25).map(e=>
    '<div class="frow"><span class="tok">'+e.tok+'</span><span class="meta">'+(e.name?esc(e.name)+' · ':'')+e.wallet.slice(0,4)+'…'+e.wallet.slice(-4)+'</span><span class="amt">'+e.amt+' sol</span></div>'
  ).join('') : '<p class="dim">'+t('empty')+'</p>';
}
function resize(){const r=cv.parentElement.getBoundingClientRect();cv.width=r.width*devicePixelRatio;cv.height=140*devicePixelRatio;draw();}
addEventListener('resize',resize);resize();
function draw(){
  ctx.clearRect(0,0,cv.width,cv.height);
  // baseline + grid so the canvas is never blank
  ctx.strokeStyle='rgba(255,255,255,.08)';ctx.lineWidth=1;
  for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(0,cv.height*i/4);ctx.lineTo(cv.width,cv.height*i/4);ctx.stroke();}
  ctx.strokeStyle='rgba(61,220,151,.35)';
  ctx.beginPath();ctx.moveTo(0,cv.height-1);ctx.lineTo(cv.width,cv.height-1);ctx.stroke();
  const bw=cv.width/60;
  feed.slice(0,60).reverse().forEach((e,i)=>{
    const h=(0.15+Math.min(1,e.amt/40))*cv.height*0.85;
    ctx.fillStyle=e.tok.length%2?'#3ddc97':'#4da3ff';
    ctx.globalAlpha=0.35+i*0.01;
    ctx.fillRect(i*bw+1,cv.height-h,bw-2,h);
  });
  ctx.globalAlpha=1;
}
renderWallets();applyLang();
