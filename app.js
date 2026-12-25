(function(){
"use strict";
var MINP=3,MAXP=10,BOOK="https://de.wiktionary.org/";
// Einstellungen: Schlüssel, Name, Standard, Auswahl [Wert, Beschriftung]. Neue Zeilen erscheinen von selbst auf der Einstellungsseite.
var SETS=[
 ["end","Spielende","r1",[["r1","Jeder war 1-mal dran"],["r2","2-mal"],["r3","3-mal"],["p10","10 Punkte"],["p20","20 Punkte"],["no","Offen"]]],
 ["wt","Zeit zum Schreiben",0,[[0,"Ohne Limit"],[60,"1 min"],[120,"2 min"],[180,"3 min"],[300,"5 min"]]],
 ["vt","Zeit zum Abstimmen",0,[[0,"Ohne Limit"],[30,"30 s"],[60,"1 min"],[120,"2 min"]]],
 ["pv","Punkte je Stimme",1,[[1,"1"],[2,"2"],[3,"3"]]],
 ["pr","Punkte fürs Erkennen",1,[[0,"Keine"],[1,"1"],[2,"2"],[3,"3"]]],
 ["pl","Bonus fürs Vorlesen, wenn keiner die Lösung findet",0,[[0,"Keiner"],[1,"1"],[2,"2"],[3,"3"]]],
 ["kn","„Kenne das Wort“",1,[[1,"Einer reicht"],["half","Mehrheit"],[0,"Aus"]]],
 ["src","Woher die Wörter kommen","all",[["all","Alles, auch eigene"],["wik","Nur Wiktionary"],["buch","Nur eigenes Buch"],["zug","Nur Vorschläge"]]],
 ["sug","Zufällige Vorschläge",6,[[3,"3"],[6,"6"],[9,"9"],[12,"12"]]],
 ["len","Länge der Erklärung",160,[[100,"100 Zeichen"],[160,"160"],[250,"250"]]],
 ["live","Erklärungen zeigen",0,[[0,"Nach dem Vorlesen"],[1,"Schon beim Vorlesen"]]],
 ["edit","Stimme ändern",1,[[1,"Erlaubt"],[0,"Aus"]]],
 ["go","Weiter nach der Auflösung","all",[["all","Alle bereit"],["half","Mehrheit bereit"],[30,"Nach 30 s"]]],
 ["gone","Handy gilt als weg nach",60,[[30,"30 s"],[60,"1 min"],[180,"3 min"]]]
];
function cleanSet(o){ // nur bekannte Werte übernehmen, sonst Standard
 var r={};o=o&&typeof o==="object"?o:{};
 SETS.forEach(function(s){r[s[0]]=s[3].some(function(v){return v[0]===o[s[0]]})?o[s[0]]:s[2]});return r;
}
function rules(o){return{r1:"Jeder sucht 1-mal ein Wort aus",r2:"Jeder sucht 2-mal ein Wort aus",r3:"Jeder sucht 3-mal ein Wort aus",p10:"Bis 10 Punkte",p20:"Bis 20 Punkte",no:"Ohne festes Ende"}[o.end]+", "+(o.wt?o.wt/60+" min zum Schreiben":"ohne Zeitlimit")}
var THEMES=[["","Alle Themen"],["c","Charakter & Gefühle"],["m","Medizin & Körper"],["n","Natur & Weltall"],["g","Geschichte & Religion"],["k","Kunst, Musik & Bau"],["s","Sprache & Denken"],["r","Recht & Geld"],["a","Alltag, Mode & Essen"]];
var BROKERS=window.FW_BROKERS||["wss://broker.emqx.io:8084/mqtt","wss://broker.hivemq.com:8884/mqtt"]; // 1. Zeichen des Codes: A oder B
var COLS=["#ff8a1f","#ffd23f","#ff8fb0","#8fe3c6","#9cc8ff","#d3b5ff","#ff7a6b","#c6e36a"];
var TABS=["#ff7051","#d8f24a","#7fd6ff","#ffb0d9","#ffc53d","#8ff0c0","#c3a6ff","#ff9a76","#a9e34b","#74c0fc","#faa2c1"];

function $(i){return document.getElementById(i)}
function show(i,v){$(i).hidden=!v}
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function rnd(n){return Math.floor(Math.random()*n)}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=rnd(i+1),x=a[i];a[i]=a[j];a[j]=x}return a}
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}
function plain(s){s=String(s).toLowerCase();if(s.normalize)s=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"");return s.replace(/ß/g,"ss").replace(/œ/g,"oe").replace(/[^a-z0-9]/g,"")}
function tidy(s,n){return String(s||"").replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202f]+/g," ").replace(/\s+/g," ").trim().slice(0,n)}
// Alle Erklärungen gleich aussehen lassen, sonst verrät die Schreibweise die Lösung
function pretty(s,n){s=tidy(s,n||400).replace(/[.\s]+$/,"");return s.charAt(0).toUpperCase()+s.slice(1)}
function fill(box,kids){box.textContent="";kids.forEach(function(k){box.appendChild(k)})}
// Gesicht: Foto oder Anfangsbuchstabe auf Farbe
function okPic(s){return typeof s==="string"&&s.length<20000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(s)}
function face(p){
 var f=el("span","face");f.style.background=COLS[p.col]||COLS[0];
 if(okPic(p.pic)){var i=el("img");i.alt="";i.src=p.pic;f.appendChild(i)}else f.textContent=(p.name||"?").charAt(0).toUpperCase();
 return f;
}
function hash(s){var a=2166136261,b=5381;for(var i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619)>>>0;b=(Math.imul(b,33)^s.charCodeAt(i))>>>0}return a.toString(36)+b.toString(36)}
var isPhone=false;
var pics={}; // Fotos nach Fingerabdruck, jedes wird nur einmal übertragen
function pface(p){return face({name:p[1],col:p[2],pic:pics[p[7]]||""})} // p = Zeile aus dem Spielstand
var drawn="";
var SCREENS=["start","lobby","play","board","end","phone","profile","settings"];
function screen(n){SCREENS.forEach(function(s){show(s,s===n)});drawn="";fit()}
// ---------- Alles passt auf den Bildschirm ----------
// Größte Schrift suchen, bei der die sichtbare Ansicht ohne Scrollen hineinpasst
var fitH=0,fitS=0;
function fit(){
 var root=document.documentElement,W=window.innerWidth,H=window.innerHeight,s=SCREENS.filter(function(n){return!$(n).hidden})[0];
 if(!s||!W||!H)return;
 var a=document.activeElement;if(a&&(a.type==="text"||a.tagName==="TEXTAREA")&&fitS)return; // Tastatur offen
 var tall=W<H*1.05,mob=isPhone||s==="profile",min=mob?12.5:H<600?4.5:6,size=mob?Math.max(16,Math.min(19,W/22)):tall?Math.min(W/24,H/42):H<600?Math.min(W/64,H/33):Math.min(W/80,H/45); // kleine Bildschirme: größer anfangen
 if(root.classList.contains("tall")!==tall)root.className=tall?"tall":"";
 if(fitH!==H){fitH=H;root.style.setProperty("--h",H+"px")}
 for(var i=0;i<14;i++){
  if(fitS!==size){fitS=size;root.style.fontSize=size+"px"}
  if(size<=min||mob)break; // am Handy darf gescrollt werden
  var h=$(s).offsetHeight,w=root.scrollWidth;
  if(h<=H+1&&w<=W+1)break;
  size=Math.max(min,size*Math.min(.98,Math.sqrt(Math.min(H/h,W/w)))); // gleich in die Nähe springen
 }
}
window.addEventListener("resize",fit);window.addEventListener("orientationchange",function(){setTimeout(fit,300)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);

// ---------- Vollbild ----------
var RE=document.documentElement,reqFS=RE.requestFullscreen||RE.webkitRequestFullscreen;
function isFS(){return!!(document.fullscreenElement||document.webkitFullscreenElement)}
function full(on){
 if(!reqFS||on===isFS())return;
 try{var p=on?reqFS.call(RE,{navigationUI:"hide"}):(document.exitFullscreen||document.webkitExitFullscreen).call(document);if(p&&p.catch)p.catch(function(){})}catch(e){}
}
function fsLabel(){
 var on=isFS(),b=$("fs"),t=on?"Vollbild beenden":"Vollbild";b.title=t;b.setAttribute("aria-label",t);
 b.querySelector("path").setAttribute("d",on?"M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5":"M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5");
 setTimeout(fit,60);setTimeout(fit,400);
}
if(reqFS&&(document.fullscreenEnabled||document.webkitFullscreenEnabled))show("fs",true);
$("fs").onclick=function(){full(!isFS())};
document.addEventListener("fullscreenchange",fsLabel);document.addEventListener("webkitfullscreenchange",fsLabel);
var lockW=null;
function awake(){if(navigator.wakeLock&&!document.hidden&&(!lockW||lockW.released))navigator.wakeLock.request("screen").then(function(l){lockW=l}).catch(function(){})}
document.addEventListener("visibilitychange",function(){if(!document.hidden&&(tv||isPhone))awake()});

// ---------- Verbindung (öffentliche MQTT-Vermittler, ohne Konto) ----------
// Alles ist Ende-zu-Ende verschlüsselt (AES-GCM). Schlüssel und Kanalname entstehen aus dem Code auf dem Fernseher,
// der Code selbst wird nie übertragen. Wer ihn nicht kennt, kann weder mitlesen noch mitspielen.
var subtle=window.crypto&&crypto.subtle,CODE=/^[AB][A-Z0-9]{8}$/,vaults={};
function vault(c){
 if(!vaults[c])vaults[c]=subtle.importKey("raw",new Uint8Array(utf8(c)),"PBKDF2",false,["deriveBits"]).then(function(k){
  return subtle.deriveBits({name:"PBKDF2",salt:new Uint8Array(utf8("wortschwindel-v1")),iterations:100000,hash:"SHA-256"},k,384);
 }).then(function(b){
  var u=new Uint8Array(b),t="";for(var i=0;i<16;i++)t+=("0"+u[i].toString(16)).slice(-2);
  return subtle.importKey("raw",u.slice(16),"AES-GCM",false,["encrypt","decrypt"]).then(function(k){return{t:"wortschwindel/"+t+"/",k:k}});
 });
 return vaults[c];
}
function cleanCode(s){return String(s).toUpperCase().replace(/[^A-Z0-9]/g,"")}
function spaced(c){return c.replace(/(...)(?=.)/g,"$1 ")}
var TE=window.TextEncoder&&new TextEncoder(),TD=window.TextDecoder&&new TextDecoder();
function utf8(s){if(TE)return Array.prototype.slice.call(TE.encode(s));return unescape(encodeURIComponent(s)).split("").map(function(c){return c.charCodeAt(0)})}
function str(s){var b=utf8(s);return[b.length>>8,b.length&255].concat(b)}
function packet(type,body){var n=body.length,l=[];do{var d=n%128;n=Math.floor(n/128);l.push(n?d|128:d)}while(n);return new Uint8Array([type].concat(l,body))}
function text(b){if(TD)return TD.decode(b);var s="";for(var i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return decodeURIComponent(escape(s))}
function connect(url,key,sub,onOpen,onMsg,onClose){
 var ws,ok=false,dead=false,buf=[],last=Date.now(),timer,rx=Promise.resolve(),tx=Promise.resolve();
 function end(){if(dead)return;dead=true;clearInterval(timer);try{ws.close()}catch(e){}onClose(ok)}
 try{ws=new WebSocket(url,"mqtt")}catch(e){setTimeout(end,0);return{send:function(){},close:function(){dead=true}}}
 function read(u){
  if(u.length<29||u.length>200000)return;
  rx=rx.then(function(){return subtle.decrypt({name:"AES-GCM",iv:u.subarray(0,12)},key,u.subarray(12))}).then(function(p){
   var x=JSON.parse(text(new Uint8Array(p)));if(x&&typeof x==="object"&&!dead)onMsg(x);
  }).catch(function(e){if(e&&e.name!=="OperationError"&&window.console)console.log(e)});
 }
 ws.binaryType="arraybuffer";
 ws.onopen=function(){ws.send(packet(16,str("MQTT").concat([4,2,0,60],str("ow"+Math.random().toString(36).slice(2,14)))))};
 ws.onclose=ws.onerror=end;
 ws.onmessage=function(e){
  last=Date.now();buf=buf.concat(Array.prototype.slice.call(new Uint8Array(e.data)));
  while(buf.length>1){
   var len=0,m=1,i=1,d;do{if(i>=buf.length)return;d=buf[i++];len+=(d&127)*m;m*=128}while(d&128);
   if(buf.length<i+len)return;
   var t=buf[0]>>4,b=buf.slice(i,i+len);buf=buf.slice(i+len);
   if(t===2){if(b[1]){end();return}ws.send(packet(130,[0,1].concat(str(sub),[0])))}
   else if(t===9){ok=true;onOpen()}
   else if(t===3)read(new Uint8Array(b.slice(2+(b[0]<<8)+b[1])));
  }
 };
 timer=setInterval(function(){
  var idle=Date.now()-last;
  if(idle>(ok?45000:8000)){end();return}
  if(ok&&ws.readyState===1&&idle>15000)ws.send(new Uint8Array([192,0]));
 },4000);
 return{send:function(topic,o){
  var iv=crypto.getRandomValues(new Uint8Array(12)),d=new Uint8Array(utf8(JSON.stringify(o)));
  tx=tx.then(function(){return subtle.encrypt({name:"AES-GCM",iv:iv},key,d)}).then(function(c){
   if(ok&&!dead&&ws.readyState===1)ws.send(packet(48,str(topic).concat(Array.prototype.slice.call(iv),Array.prototype.slice.call(new Uint8Array(c)))));
  }).catch(function(){});
 },close:function(){dead=true;clearInterval(timer);try{ws.close()}catch(e){}}};
}

// ---------- Wörterbuch ----------
// OWN: eigenes Buch (woerter.js). WIK: Erklärungen aus dem Wiktionary (wiktionary.txt), wird erst am Handy nachgeladen.
// DICT: beides zusammen. Steht ein Wort in beiden, gilt die Erklärung aus dem Wiktionary.
function lines(t,wiki){return t.split("\n").map(function(l){var p=l.split("|"),e=p[2]||"";return{w:p[0],d:p[1],t:e.replace(/[^a-z]/g,"").charAt(0),e:e.indexOf("!")>=0,k:plain(p[0]),wiki:wiki}}).filter(function(x){return x.w&&x.d&&x.k&&x.w.charAt(0)!=="#"})}
function sorted(l){return l.sort(function(a,b){return a.k<b.k?-1:a.k>b.k?1:0})}
var OWN=sorted(lines(WOERTER,0)),WIK=[],DICT=OWN,wikAt=0,wikDone=null;
function useWik(t){
 var o={},n={};OWN.forEach(function(x){o[x.w]=x});
 WIK=lines(t,1);WIK.forEach(function(x){n[x.w]=1;var y=o[x.w];if(y){x.t=x.t||y.t;x.e=y.e}});sorted(WIK);
 DICT=sorted(WIK.concat(OWN.filter(function(x){return!n[x.w]})));
}
function loadWik(){ // klappt es nicht, bleibt das eigene Buch
 if(WIK.length||Date.now()-wikAt<20000||!window.fetch)return;wikAt=Date.now();
 fetch("wiktionary.txt",{cache:"no-cache"}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(t){useWik(t);if(wikDone)wikDone()}).catch(function(){});
}
function book(src){return src==="buch"?OWN:src==="wik"&&WIK.length?WIK:DICT}
function suggest(D,n,theme,not,len){
 var l=D.filter(function(x){return!x.e&&x.d.length<=len&&(!theme||x.t===theme)&&not.indexOf(x.w)<0});if(l.length<n)l=D.filter(function(x){return!theme||x.t===theme});
 return shuffle(l).slice(0,n);
}
function look(D,q,theme){
 var k=plain(q),t=q.toLowerCase().trim(),a=[],b=[],c=[];if(!k)return[];
 D.forEach(function(x){if(theme&&x.t!==theme)return;var i=x.k.indexOf(k);if(i===0)a.push(x);else if(i>0)b.push(x);else if(t.length>2&&x.d.toLowerCase().indexOf(t)>=0)c.push(x)});
 return a.concat(b,c).slice(0,60);
}
// Freies Wiktionary: Einträge, die mit dem Suchwort anfangen, samt Bedeutungen
function wikiClean(s){
 s=s.replace(/<!--[\s\S]*?-->/g,"").replace(/<ref[^>]*\/>/g,"").replace(/<ref[\s\S]*?<\/ref>/g,"").replace(/<[^>]+>/g,"");
 for(var i=0;i<4;i++)s=s.replace(/\{\{([^{}]*)\}\}/g,function(m,x){var p=x.split("|");return/^(L|Ü|W|w|Polytonisch|Hebr|Kyrl)$/.test(p[0].trim())&&p[1]?p[p.length>2&&/^[Ww]$/.test(p[0])?2:1]:""});
 s=s.replace(/\[\[(?:Datei|File|Bild):[^\]]*\]\]/g,"").replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g,"$1").replace(/\[\[([^\]]*)\]\]/g,"$1").replace(/\[https?:\S+ ?([^\]]*)\]/g,"$1").replace(/'{2,}/g,"");
 return s.replace(/&nbsp;/g," ").replace(/&[a-z]+;/g," ").replace(/^[\s,;:]+/,"").replace(/\s+([,;.])/g,"$1").replace(/\s+/g," ").trim();
}
function wikiParse(title,text){
 var i=text.search(/\{\{Sprache\|Deutsch\}\}/);if(i<0)return[];
 var t=text.slice(i),e=t.search(/\n==[^=]/);if(e>0)t=t.slice(0,e);
 var out=[],re=/\{\{Bedeutungen\}\}([\s\S]*?)(?=\n\{\{|\n==|$)/g,m;
 while((m=re.exec(t))&&out.length<4)m[1].split("\n").forEach(function(l){
  var x=/^:+\s*\[\d+[a-z]?\]\s*(.+)$/.exec(l);if(!x||out.length>3)return;
  var d=wikiClean(x[1]);if(d.length>5&&plain(d)!==plain(title))out.push({w:title,d:d,wiki:1});
 });
 return out;
}
function wiki(q){
 return fetch(BOOK+"w/api.php?action=query&format=json&formatversion=2&origin=*&generator=prefixsearch&gpsnamespace=0&gpslimit=12&prop=revisions&rvprop=content&rvslots=main&gpssearch="+encodeURIComponent(q)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){
  var l=(j.query&&j.query.pages||[]).slice().sort(function(a,b){return a.index-b.index}),out=[];
  l.forEach(function(p){var r=p.revisions&&p.revisions[0],c=r&&(r.slots?r.slots.main.content:r.content);if(c)out=out.concat(wikiParse(p.title,c))});
  return out;
 });
}

// ---------- Spielleitung: läuft auf dem Fernseher oder, ohne Fernseher, auf dem ersten Handy ----------
// Alle Ansichten (Fernseher und Handys) zeichnen nur, was publish() verschickt.
var host=false,tv=false,own="",view=null,link=null,box=null,code="",S=cleanSet(store("fw_set")),P=[],G=null,out={},endsAt=0,used=store("fw_used")||[],syncT=0;
function newGame(){G={p:"lobby",r:0,q:Math.random().toString(36).slice(2,8),t:"",w:"",d:"",s:"",l:[],n:0,note:"",c:0,no:[]}}
function here(p){return p.id===own||Date.now()-p.seen<S.gone*1000}
function byId(i){return P.filter(function(p){return p.id===i})[0]}
function reader(){return byId(G.t)}
function writers(){return P.filter(function(p){return here(p)&&p.id!==G.t})}
function voters(){return writers().filter(function(p){return G.no.indexOf(p.id)<0})}
function chef(){if(own)return own;var h=P.filter(here);return h.length?h[0].id:""}
function tok(){return G.p+":"+G.r}
function ready(p){return p.rdy===tok()}
function allReady(){var h=P.filter(here);return h.length>=MINP&&h.every(ready)}
function enough(){var h=P.filter(here),n=h.filter(ready).length;return h.length>0&&(n===h.length||(S.go==="half"&&n>h.length/2))}
function done(p){return G.p==="write"?p.id===G.t||!!p.txt:G.p==="vote"?p.id===G.t||G.no.indexOf(p.id)>=0||p.v!=null:ready(p)}
function needKnow(){return S.kn==="half"?Math.floor(writers().length/2)+1:1}
function limit(){return G.p==="write"?S.wt:G.p==="vote"?S.vt:0}
function state(){
 var o={p:G.p,r:G.r,q:G.q,f:S,c:chef(),t:G.t,nt:G.note,h:own?1:0,k:tok(),pl:P.map(function(p){return[p.id,p.name,p.col,p.pts,here(p)?1:0,done(p)?1:0,p.reads,p.ph||""]})};
 if(G.p==="pick")o.u=used.slice(-250);
 if(/write|check|read|vote|reveal/.test(G.p))o.w=G.w;
 if(limit())o.e=Math.max(0,Math.round((endsAt-Date.now())/1000));
 if(G.p==="write"){o.kn=P.filter(function(p){return p.know===G.r}).map(function(p){return p.id});o.kk=needKnow()}
 if(G.p==="check")o.ck=G.l.filter(function(x){return!x.y}).map(function(x){return[x.i,x.t]});
 if(G.p==="read"){o.n=G.n;o.m=G.l.length;o.x=G.l[G.n].t;if(S.live)o.l=G.l.slice(0,G.n+1).map(function(x){return x.t})}
 if(G.p==="vote"){o.l=G.l.map(function(x){return x.t});o.no=G.no}
 if(G.p==="reveal"){o.l=G.l.map(function(x){return[x.t,x.by,x.v,x.y?1:0]});o.no=G.no;o.nx=G.nx||[];o.s=G.s;o.res=G.res;o.fin=over()?1:0}
 return o;
}
function sync(){if(!syncT)syncT=setTimeout(function(){syncT=0;publish()},50)}
function publish(){if(!host)return;var o=state();if(link&&box)link.send(box.t+"alle",o);save();if(view)view(JSON.parse(JSON.stringify(o)))}
function save(){store("fw_game",{at:Date.now(),G:G,left:limit()?endsAt-Date.now():0,P:P.map(function(p){var o={};for(var k in p)if(k!=="pic"&&k!=="seen")o[k]=p[k];return o})})}
function savePics(){var o={};P.forEach(function(p){if(p.pic)o[p.ph]=p.pic});store("fw_pics",o)}
function restore(){
 var g=store("fw_game"),f=store("fw_pics")||{};
 if(!g||!g.G||Date.now()-g.at>108e5||g.G.p==="end"||!g.P.length||(g.G.p==="lobby"&&!g.G.r))return newGame();
 G=g.G;endsAt=Date.now()+Math.max(20000,g.left);P=g.P.map(function(p){p.seen=Date.now();p.pic=f[p.ph]||"";if(p.pic)pics[p.ph]=p.pic;return p}); // allen Zeit geben, sich wieder zu melden
}
function begin(p){G.p=p;G.note="";P.forEach(function(x){x.rdy=""});endsAt=Date.now()+limit()*1000;sync()}
function over(){
 var h=P.filter(here);if(!G.r||S.end==="no")return false;
 if(S.end.charAt(0)==="p")return P.some(function(p){return p.pts>=Number(S.end.slice(1))});
 return h.every(function(p){return p.reads>=Number(S.end.slice(1))});
}
// Reihum: dran ist, wer am längsten kein Wort ausgesucht hat
function nextRound(){
 if(over()){begin("end");return}
 var h=P.filter(here);if(h.length<MINP){toLobby("Es müssen mindestens "+MINP+" Handys verbunden sein.");return}
 var p=h.slice().sort(function(a,b){return a.turn-b.turn||P.indexOf(a)-P.indexOf(b)})[0];
 p.turn=++G.c;p.reads++;G.t=p.id;G.r++;clear();begin("pick");
}
function clear(){G.w=G.d=G.s="";G.l=[];G.n=0;G.no=[];G.nx=[];G.res={};P.forEach(function(p){p.txt="";p.v=null;p.know=-1})}
function toLobby(note){clear();begin("lobby");G.note=note||""}
function setWord(m){
 var w=tidy(m.w,60),d=pretty(m.d,300);if(w.length<2||d.length<4)return;
 clear();G.w=w;G.d=d;G.s=/^[we]$/.test(m.s)?m.s:"";used=used.filter(function(x){return x!==w}).concat(w).slice(-600);store("fw_used",used);begin("write");
}
// Jemand kennt das Wort: dieselbe Person sucht ein neues aus
function know(p){
 if(!S.kn)return;p.know=p.know===G.r?-1:G.r;
 var l=P.filter(function(x){return x.know===G.r});if(l.length<needKnow())return;
 var w=G.w;clear();begin("pick");G.note=l.map(function(x){return x.name}).join(" und ")+(l.length>1?" kennen":" kennt")+" das Wort „"+w+"“.";
}
function toCheck(){
 if(G.p!=="write")return;
 var l=[];P.forEach(function(p){
  if(p.id===G.t||!p.txt)return;
  var same=l.filter(function(x){return plain(x.t)===plain(p.txt)})[0];if(same)same.by.push(p.id);else l.push({t:p.txt,by:[p.id],v:[],y:false});
 });
 if(!l.length){var w=G.w;clear();begin("pick");G.note="Zu „"+w+"“ hat niemand etwas geschrieben.";return}
 // Wer wörtlich die richtige Erklärung trifft, zählt gleich als wissend
 G.no=[];l=l.filter(function(x){if(plain(x.t)!==plain(G.d))return true;G.no=G.no.concat(x.by);return false});
 l=shuffle(l.concat({t:G.d,by:[],v:[],y:true}));l.forEach(function(x,i){x.i=i});G.l=l;begin("check");
}
function toRead(ok){
 if(G.p!=="check")return;ok=Array.isArray(ok)?ok:[];
 G.nx=[];G.l=G.l.filter(function(x){if(x.y||ok.indexOf(x.i)<0)return true;G.no=G.no.concat(x.by);G.nx.push(x.t);return false});
 G.n=0;begin("read");
}
function toVote(){if(G.p==="check")toRead();if(G.p!=="read")return;begin("vote");allIn()}
function reveal(){
 if(G.p!=="vote")return;
 var res={},hit=0,cast=0;P.forEach(function(p){res[p.id]=[0,0,0,0]}); // Stimmen, erkannt, Bonus, Punkte
 G.l.forEach(function(x){x.v=P.filter(function(p){return p.v===x.i&&x.by.indexOf(p.id)<0}).map(function(p){return p.id})});
 G.l.forEach(function(x){cast+=x.v.length;if(x.y){hit=x.v.length;x.v.forEach(function(i){res[i][1]=1})}else x.by.forEach(function(i){if(res[i])res[i][0]+=x.v.length})});
 G.no.forEach(function(i){if(res[i])res[i][1]=1});
 if(S.pl&&cast&&!hit&&res[G.t])res[G.t][2]=1;
 P.forEach(function(p){var r=res[p.id];r[3]=r[0]*S.pv+r[1]*S.pr+r[2]*S.pl;p.pts+=r[3]});
 G.res=res;begin("reveal");
 if(typeof S.go==="number"){var k=tok(),q=G.q;setTimeout(function(){if(host&&tok()===k&&G.q===q)nextRound()},S.go*1000)}
}
function allIn(){
 if(G.p==="write"){var w=writers();if(w.length&&w.every(function(p){return p.txt}))later(toCheck)}
 if(G.p==="vote"&&voters().every(function(p){return p.v!=null}))later(reveal);
}
function later(f){var k=tok();setTimeout(function(){if(tok()!==k)return;var l=G.p==="write"?writers():voters();if(l.every(function(p){return G.p==="write"?p.txt:p.v!=null}))f()},400)}
// Spielleiter: weiter, ohne auf alle zu warten
function force(){({pick:nextRound,write:toCheck,check:toVote,read:toVote,vote:reveal,reveal:nextRound,end:again}[G.p]||function(){})()}
function again(){var h=P.filter(here);newGame();P=h;P.forEach(function(p){p.pts=0;p.reads=0;p.turn=0});toLobby()}
function kick(id){var p=byId(id);if(!p||id===own)return;P=P.filter(function(x){return x!==p});out[id]=Date.now();if(G.t===id&&/pick|check|read/.test(G.p))force();allIn();sync()}
function change(k,v){var o={};SETS.forEach(function(s){o[s[0]]=S[s[0]]});if(k==="*")o={};else o[k]=v;S=cleanSet(o);store("fw_set",S);sync()}
function onMsg(m){
 if(!host||!m||typeof m.i!=="string"||m.i.length<8||m.i.length>40)return;
 // Die Kennung bleibt geheim, die anderen Handys sehen nur ihren Fingerabdruck
 var id=hash(m.i),p=byId(id),was=p&&here(p);
 if(m.c==="join"){
  var n=tidy(m.n,12)||"Gast";
  if(!p){
   if(P.length>=MAXP||(out[id]&&!m.x))return sync();delete out[id];
   var h=P.filter(here);p={id:id,name:n,col:0,pic:"",ph:"",pts:0,reads:h.length?Math.min.apply(null,h.map(function(x){return x.reads})):0,turn:G.r?G.c:0,txt:"",v:null,know:-1,rdy:"",seen:0};P.push(p);
  }
  p.name=n;p.col=COLS[m.l|0]?m.l|0:0;if(!m.h){p.pic="";p.ph=""}
 }
 if(!p)return sync();
 p.seen=Date.now();
 if(m.c==="pic"&&okPic(m.f)){p.pic=m.f;p.ph=hash(m.f);pics[p.ph]=m.f;savePics();sendPic(p)}
 if(m.c==="want"){var x=P.filter(function(y){return y.ph&&y.ph===m.h})[0];if(x)sendPic(x);return}
 if(m.c==="bye"&&id!==own){kick(id);delete out[id];return}
 var cur=m.r===G.r;
 if(id===G.t){
  if(m.c==="word"&&G.p==="pick"&&cur)setWord(m);
  if(m.c==="start"&&cur)toRead(m.ok);
  if(m.c==="n"&&G.p==="read"&&cur&&G.l[m.v])G.n=m.v|0;
  if(m.c==="all"&&G.p==="read"&&cur&&G.n===G.l.length-1)toVote();
 }else{
  if(m.c==="txt"&&G.p==="write"&&cur){var t=pretty(m.x,S.len);if(t.length>2)p.txt=t;allIn()}
  if(m.c==="undo"&&G.p==="write"&&cur)p.txt="";
  if(m.c==="know"&&G.p==="write"&&cur)know(p);
  if(m.c==="v"&&G.p==="vote"&&cur&&G.no.indexOf(id)<0&&(p.v==null||S.edit)){var e=G.l[m.v|0];if(e&&e.by.indexOf(id)<0){p.v=e.i;allIn()}}
 }
 if(m.c==="rdy"&&m.k===tok()&&/lobby|reveal|end/.test(G.p)){p.rdy=m.v?tok():"";goOn()}
 if(id===chef()){
  if(G.p==="lobby"){if(m.c==="go"&&allReady())nextRound();if(m.c==="set")change(m.k,m.v)}
  if(m.c==="force"&&m.k===tok())force();
  if(m.c==="lobby"&&m.k===tok())again();
  if(m.c==="kick")kick(m.h);
 }
 if(m.c==="hi"&&was)return; // nur ein Lebenszeichen, der Spielstand kommt ohnehin alle 5 Sekunden
 sync();
}
var sentPic={};
function sendPic(p){if(!link||!box||!p.pic||Date.now()-(sentPic[p.ph]||0)<1500)return;sentPic[p.ph]=Date.now();link.send(box.t+"alle",{pic:p.pic,ph:p.ph})}
function goOn(){var k=tok();if((G.p==="reveal"&&enough())||(G.p==="end"&&enough()))setTimeout(function(){if(tok()===k&&enough()){if(G.p==="end")again();else nextRound()}},250)}
setInterval(function(){
 if(!host)return;
 if(limit()&&Date.now()>endsAt+1800){if(G.p==="write")toCheck();else if(G.p==="vote")reveal()}
},500);
setInterval(function(){
 if(!host)return;
 if(G.p==="lobby"&&!G.r)P=P.filter(function(p){return here(p)||Date.now()-p.seen<180000});
 var t=reader();if(/pick|check|read/.test(G.p)&&(!t||!here(t))){G.note="";force()} // Wer dran ist, ist weg: nicht alle warten lassen
 allIn();goOn();publish();
},5000);
var ABC="CDEFHJKLMNPRTUVWXY3479";
function openLine(n){
 if(!host)return;
 var s=store("fw_code");
 if(!s||!/^[A-Z0-9]{8}$/.test(s.c)||Date.now()-s.at>864e5){ // jeden Tag ein neuer Code
  var r=crypto.getRandomValues(new Uint32Array(8)),id="";for(var i=0;i<8;i++)id+=ABC.charAt(r[i]%ABC.length);s={c:id,at:Date.now()};store("fw_code",s);
 }
 var c=code||"AB".charAt(n)+s.c;
 vault(c).then(function(v){
  if(!host)return;
  link=connect(BROKERS[n],v.k,v.t+"spiel",function(){box=v;if(code!==c){code=c;drawQR()}publish()},onMsg,function(was){setTimeout(function(){openLine(code||was?n:(n+1)%BROKERS.length)},1500)});
 });
}
function lead(id,v){own=id;view=v;host=true;if(!G)restore();if(G.p==="pick"||G.p==="lobby"){var t=reader();if(G.p==="pick"&&!t)toLobby()}awake();openLine(code?"AB".indexOf(code.charAt(0)):0)}
function joinUrl(){return location.origin+location.pathname+"?c="+code}
function drawQR(){
 function go(){["qr","pqr"].forEach(function(i){var q=window.qrcode(0,"M");q.addData(joinUrl());q.make();$(i).innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true})})}
 $("code").textContent=$("pcodes").textContent=spaced(code);
 if(window.qrcode){go();return}
 var s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";s.crossOrigin="anonymous";
 s.integrity="sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k";s.onload=go;document.head.appendChild(s);
}

// ---------- Gemeinsame Bausteine der Ansichten ----------
var LET="ABCDEFGHIJKLMNOP";
function txtNode(t){return document.createTextNode(t)}
function link1(t,u){var a=el("a","",t);a.href=u;a.target="_blank";a.rel="noopener noreferrer";return a}
function pill(p){var w=el("span","who");w.title=p[1];w.appendChild(pface(p));w.appendChild(el("span","",p[1]));return w}
function find(o,i){return o.pl.filter(function(p){return p[0]===i})[0]}
function names(l){return l.map(function(p){return p[1]}).join(", ")}
function missing(o){return o.pl.filter(function(p){return p[4]&&!p[5]})}
// Eine Erklärung als Karteikarte mit Griffregister
function entry(i,t,cls,tag){var c=el(tag||"div","entry "+(cls||""));if(tag)c.type="button";var b=el("b","tab",LET.charAt(i));b.style.background=TABS[i%TABS.length];c.appendChild(b);c.appendChild(el("span","txt",t));return c}
function solved(o){return o.l.map(function(x,i){
 var c=entry(i,x[0],x[3]?"yes":x[2].length?"":"no"),f=el("span","foot"),by=el("span","by"),v=el("span","votes");
 if(x[3])by.appendChild(el("strong","","✓ Richtig"));else x[1].forEach(function(id){var p=find(o,id);if(p)by.appendChild(pill(p))});
 x[2].forEach(function(id){var p=find(o,id);if(p)v.appendChild(pface(p))});if(x[2].length)v.insertBefore(el("em","",x[2].length===1?"1 Stimme":x[2].length+" Stimmen"),v.firstChild);
 f.appendChild(by);f.appendChild(v);c.querySelector(".txt").appendChild(f);return c})}
function ranking(o){return o.pl.slice().sort(function(a,b){return b[3]-a[3]}).map(function(p){
 var d=el("div",p[5]&&o.p==="reveal"?"ready":""),r=o.res&&o.res[p[0]];d.appendChild(pface(p));d.appendChild(el("b","",p[1]));if(r&&r[3])d.appendChild(el("i","","+"+r[3]));d.appendChild(el("em","",p[3]));return d})}
function extra(o){ // wer die Lösung selbst geschrieben hat
 if(o.p!=="reveal"||!o.no.length)return"";
 return names(o.no.map(function(i){return find(o,i)}).filter(Boolean))+(o.no.length>1?" kannten":" kannte")+" die Lösung"+(o.nx.length?": „"+o.nx.join("“, „")+"“":"")+".";
}
function points(n){return n+(n===1?" Punkt":" Punkte")}
var clockEnd=0;
function secs(){return Math.max(0,Math.ceil((clockEnd-Date.now())/1000))}
function clockText(){var s=secs();return Math.floor(s/60)+":"+("0"+s%60).slice(-2)}

// ---------- Fernseher ----------
var O=null,lastKey="";
function hostTV(){
 if(isLocal)return;
 if(!subtle){$("msg").textContent="Dieser Browser ist zu alt für die sichere Verbindung. Bitte einen aktuelleren verwenden.";return}
 tv=true;full(true);screen("lobby");lead("",drawTV);publish();$("opts").focus();
}
function closeTV(m){host=tv=false;G=null;P=[];if(link)link.close();link=box=null;show("over",false);screen("start");$("msg").textContent=m||"";$("host").focus()}
function ask(t,a,af,b,bf){$("otext").textContent=t;[["oa",a,af],["ob",b,bf]].forEach(function(x){show(x[0],!!x[1]);$(x[0]).textContent=x[1]||"";$(x[0]).onclick=x[2]||null});show("over",true);$("oa").focus()}
function unask(){show("over",false);var f=$(O&&{lobby:"opts",end:"again"}[O.p]||(O&&O.p==="reveal"?"bnext":O&&O.p==="vote"?"bnext":"next"));if(f&&!f.disabled)f.focus()}
function tvForce(){
 var o=O;if(!o)return;var l=o.p==="write"||o.p==="vote"||o.p==="reveal"?missing(o):[],k=o.k;
 if(o.p==="pick"||o.p==="check"||o.p==="read"){var t=find(o,o.t);return ask(o.p==="pick"?(t?t[1]:"Diese Person")+" überspringen?":"Das Vorlesen abkürzen und alle Erklärungen zeigen?","Weiter warten",unask,o.p==="pick"?"Überspringen":"Alle zeigen",function(){unask();if(tok()===k)force()})}
 if(!l.length){force();return}
 ask("Es fehlt noch: "+names(l),"Auf alle warten",unask,{write:"Jetzt vorlesen lassen",vote:"Jetzt auflösen",reveal:"Trotzdem weiter"}[o.p],function(){unask();if(tok()===k)force()});
}
function tvMenu(){ask("Mitspielen geht noch mit dem Code "+spaced(code),"Weiterspielen",unask,"Spiel beenden",function(){show("over",false);again()})}
function drawTV(o){
 O=o;if(o.e!=null)clockEnd=Date.now()+o.e*1000;
 var now=JSON.stringify(o,function(k,v){return k==="e"?undefined:v})+Object.keys(pics).length+code;if(now===drawn)return;
 var t=find(o,o.t),key=o.k+o.q,fresh=key!==lastKey;
 if(o.p==="lobby"&&setView){drawSet();return}
 var scr={lobby:"lobby",pick:"play",write:"play",check:"play",read:"play",vote:"board",reveal:"board",end:"end"}[o.p];if($(scr).hidden)screen(scr);drawn=now;lastKey=key;if(fresh)show("over",false);
 if(o.p==="lobby"){
  var m=missing(o),n=o.pl.filter(function(p){return p[4]}).length;
  fill($("who"),o.pl.map(function(p){var c=el("button","chip"+(p[4]?"":" off")+(p[5]&&p[4]?" ready":""));c.type="button";c.appendChild(pface(p));c.appendChild(document.createTextNode(p[1]));c.appendChild(el("small","",!p[4]?"weg":p[5]?"bereit":"noch nicht bereit"));c.setAttribute("data-p",p[0]);c.onclick=function(){ask(p[1]+" aus der Runde nehmen?","Behalten",unask,"Entfernen",function(){unask();kick(p[0])})};return c}));
  $("hint").textContent=!code?"Verbindung wird aufgebaut …":(o.nt?o.nt+" ":"")+(n<MINP?"Ihr braucht mindestens "+MINP+" Handys, "+(n===1?"1 ist":n+" sind")+" da.":m.length?"Es fehlt noch: "+names(m):"Alle bereit!");
  $("go").disabled=n<MINP||!!m.length;if(!$("go").disabled&&(document.activeElement===document.body||document.activeElement===$("opts")))$("go").focus();$("rules").textContent=rules(o.f);fit();return;
 }
 if(o.p==="end"){
  var l=o.pl.slice().sort(function(a,b){return b[3]-a[3]}),w=l.filter(function(p){return p[3]===l[0][3]});
  fill($("champf"),w.slice(0,3).map(pface));$("champ").textContent=w.length>1?names(w)+" gewinnen gemeinsam!":l[0][1]+" gewinnt!";fill($("final"),ranking(o));$("ewait").textContent=missing(o).length?"Neue Runde, sobald alle bereit sind. Es fehlt noch: "+names(missing(o)):"";if(fresh)$("again").focus();fit();return;
 }
 if(scr==="play"){
  var miss=missing(o);
  $("no").textContent="Runde "+o.r;fill($("pf"),t?[pface(t)]:[]);show("word",o.p!=="pick");$("word").textContent=o.w||"";
  $("ph1").textContent=o.p==="pick"?(t?t[1]:"")+(o.nt?" sucht ein neues Wort aus":" sucht ein Fremdwort aus"):o.p==="write"?"Was könnte das bedeuten?":o.p==="check"?(t?t[1]:"")+" macht sich zum Vorlesen bereit":(t?t[1]:"")+" liest vor: Erklärung "+LET.charAt(o.n)+" von "+LET.charAt(o.m-1);
  $("plead").textContent=o.p==="pick"?o.nt||"Gleich seid ihr anderen dran mit Erfinden.":o.p==="write"?"Schreibt am Handy eine Erklärung, die alle für echt halten. "+(t?t[1]:"")+" kennt die richtige.":"Handys weg und gut zuhören. Danach stimmt ihr ab.";
  fill($("lives"),o.p==="read"&&o.l?o.l.map(function(x,i){return entry(i,x)}):[]);show("lives",o.p==="read"&&!!o.l);$("lives").className=o.l&&o.l.length>3?"two":"";
  fill($("done"),o.p==="write"?o.pl.filter(function(p){return p[0]!==o.t}).map(function(p){var c=el("div","chip"+(p[4]?"":" off")+(p[5]?" ready":""));c.appendChild(pface(p));c.appendChild(document.createTextNode(p[1]+(p[5]?" ✓":"")));return c}):ranking(o));$("done").className=o.p==="write"?"":"scores";
  $("next").textContent={pick:"Überspringen",write:"Jetzt vorlesen",check:"Alle zeigen",read:"Alle zeigen"}[o.p];if(fresh&&$("over").hidden)$("next").focus();
 }else{
  $("bw").textContent=o.w;$("bh").textContent=o.p==="vote"?"Welche Erklärung stimmt?":"Die Auflösung";
  fill($("list"),o.p==="vote"?o.l.map(function(x,i){return entry(i,x)}):solved(o));$("list").className=(o.l.length>4?"two":"")+(o.p==="reveal"?" pop":"");
  fill($("rank"),o.p==="vote"?o.pl.filter(function(p){return p[0]!==o.t&&o.no.indexOf(p[0])<0}).map(function(p){var c=el("div",p[5]?"ready":"");c.appendChild(pface(p));c.appendChild(el("b","",p[1]+(p[5]?" ✓":"")));return c}):ranking(o));
  $("bwait").textContent=o.p==="vote"?"Stimmt am Handy ab."+(o.no.length?" "+names(o.no.map(function(i){return find(o,i)}).filter(Boolean))+" kannte die Lösung und setzt aus.":""):extra(o)+(missing(o).length?" Es fehlt noch: "+names(missing(o)):" Es geht weiter …");
  show("src",o.p==="reveal"&&o.s==="w");$("src").textContent="Erklärung: de.wiktionary.org/wiki/"+o.w+", CC BY-SA 4.0, ggf. gekürzt";$("bnext").textContent=o.p==="vote"?"Auflösen":o.fin?"Zur Siegerehrung":"Nächste Runde";if(fresh&&$("over").hidden)$("bnext").focus();
 }
 fit();
}
setInterval(function(){
 if(!tv||!O)return;var on=O.e!=null&&(O.p==="write"||O.p==="vote");
 [["clock","write"],["bclock","vote"]].forEach(function(x){show(x[0],on&&O.p===x[1]);if(on&&O.p===x[1]){$(x[0]).textContent=clockText();$(x[0]).className="clock"+(secs()<=10?" late":"")}});
},300);
$("host").onclick=hostTV;$("solo").onclick=function(){location.search="?h=1"};$("play1").onclick=function(){location.search="?c="};$("prof").onclick=function(){profile(function(){screen("start");$("prof").focus()})};
$("go").onclick=function(){if(allReady())nextRound()};$("leave").onclick=function(){closeTV()};$("next").onclick=$("bnext").onclick=tvForce;$("menu").onclick=$("bmenu").onclick=tvMenu;$("again").onclick=again;

// ---------- Einstellungen ----------
var setView=null; // {get,set,done}, solange die Seite offen ist
function drawSet(){
 if(!setView||$("settings").hidden)return;
 var now=setView.get(),a=document.activeElement&&document.activeElement.getAttribute("data-s");
 fill($("setl"),SETS.map(function(s){
  var r=el("div","srow"),o=el("div","mix");r.setAttribute("role","group");r.setAttribute("aria-label",s[1]);r.appendChild(el("b","",s[1]));
  s[3].forEach(function(v){var on=now[s[0]]===v[0],b=el("button",on?"on":"",v[1]);b.type="button";b.setAttribute("aria-pressed",on);b.setAttribute("data-s",s[0]+":"+v[0]);b.onclick=function(){setView.set(s[0],v[0]);drawSet()};o.appendChild(b)});
  r.appendChild(o);return r;
 }));
 if(a){var f=$("setl").querySelector('[data-s="'+a+'"]');if(f)f.focus()}
}
function openSet(v){setView=v;$("settings").className=isPhone?"ph":"";screen("settings");drawSet();fit();scrollTo(0,0);$("sok").focus()}
function closeSet(){if(!setView)return;var d=setView.done;setView=null;d()}
$("sok").onclick=closeSet;$("sdef").onclick=function(){if(setView){setView.set("*",0);drawSet()}};
$("opts").onclick=function(){openSet({get:function(){return S},set:change,done:function(){screen("lobby");drawTV(state());$("opts").focus()}})};

// Fernbedienung
var backAt=0;
function back(){
 if(Date.now()-backAt<400)return;backAt=Date.now();
 if(!$("over").hidden){$("oa").click();return}
 if(setView)closeSet();
 else if(O&&O.p==="lobby")closeTV();
 else if(O&&O.p==="end")again();
 else tvMenu();
}
document.addEventListener("keydown",function(e){
 if(isPhone)return;
 var k=e.keyCode,a=document.activeElement||document.body;
 if(k===461||k===10009||k===27){if(tv){e.preventDefault();back()}return}
 if(k===13&&e.repeat){e.preventDefault();return}
 if(k===70&&a.tagName!=="INPUT"&&!e.ctrlKey&&!e.metaKey){full(!isFS());return}
 if(k<37||k>40||a.type==="range"||(a.tagName==="INPUT"&&k%2))return;
 e.preventDefault();var dx=k===37?-1:k===39?1:0,dy=k===38?-1:k===40?1:0,best=null,bd=1e9,ov=!$("over").hidden;
 var btn=Array.prototype.filter.call(document.querySelectorAll("button,input"),function(b){return b.offsetParent!==null&&!b.disabled&&(!ov||$("over").contains(b))||(ov&&$("over").contains(b)&&!b.hidden)});
 if(ov)btn=btn.filter(function(b){return $("over").contains(b)});
 if(btn.indexOf(a)<0){if(btn[0])btn[0].focus();return}
 var A=a.getBoundingClientRect();
 btn.forEach(function(b){
  var B=b.getBoundingClientRect(),x=(B.left+B.right-A.left-A.right)/2,y=(B.top+B.bottom-A.top-A.bottom)/2;
  if(b===a||(dx?x*dx<5||(B.top>=A.bottom||B.bottom<=A.top):y*dy<5))return;
  var ovl=dx||(B.left<A.right&&B.right>A.left),d=Math.abs(dx?x:y)+Math.abs(dx?y:x)*(ovl?.2:2);
  if(d<bd){bd=d;best=b}
 });
 if(best)best.focus();
});

// ---------- Profil (liegt nur auf diesem Gerät) ----------
// Beim ersten Mal Name, Farbe und Foto aus dem Spiel „Ohrwurm“ übernehmen (liegt auf derselben Webadresse)
var me=store("fw_me");if(!me){var ow=store("ow_me")||{};me={n:typeof ow.n==="string"?ow.n.slice(0,12):"",col:COLS[ow.col]?ow.col:null,pic:okPic(ow.pic)?ow.pic:""}}
function keep(){store("fw_me",me)}
function fresh(){me={id:"",n:"",col:rnd(COLS.length),pic:"",st:null};newId()}
function newId(){var r=window.crypto?crypto.getRandomValues(new Uint32Array(3)):[Math.random()*4e9,Math.random()*4e9,Math.random()*4e9];me.id=Array.prototype.map.call(r,function(x){return Math.floor(x).toString(36)}).join("")}
if(!me.id||me.id.length<12)newId();if(me.col==null)me.col=rnd(COLS.length);if(!me.st)me.st={};if(!me.pic)me.pic="";
function mine0(){return{name:me.n,col:me.col,pic:me.pic}}
var picked=null;
function takePic(cb){picked=cb;$("file").value="";$("file").click()}
$("file").onchange=function(){
 var f=$("file").files[0];if(!f)return;
 var u=URL.createObjectURL(f),im=new Image();
 im.onload=function(){
  // Quadratisch zuschneiden und stark verkleinern, das Original verlässt das Handy nie
  var c=document.createElement("canvas"),s=Math.min(im.naturalWidth,im.naturalHeight),q=.75,d;c.width=c.height=144;
  c.getContext("2d").drawImage(im,(im.naturalWidth-s)/2,(im.naturalHeight-s)*.35,s,s,0,0,144,144);
  do{d=c.toDataURL("image/jpeg",q);q-=.12}while(d.length>14000&&q>.2);
  URL.revokeObjectURL(u);if(okPic(d)){me.pic=d;keep();if(picked)picked()}
 };
 im.onerror=function(){URL.revokeObjectURL(u);window.console&&console.log("Bild nicht lesbar")};
 im.src=u;
};
// Knopf mit Rückfrage: erst beim zweiten Tippen passiert etwas
function twice(b,label,sure,fn){
 var t=0;b.textContent=label;b.className="";
 b.onclick=function(){if(Date.now()<t){t=0;b.textContent=label;b.className="";fn();return}t=Date.now()+5000;b.textContent=sure;b.className="on";setTimeout(function(){if(t&&Date.now()>=t){t=0;b.textContent=label;b.className=""}},5100)};
}
function profile(done,onWipe){
 screen("profile");
 function draw(){
  fill($("oface"),[face(mine0())]);show("odel",!!me.pic);
  fill($("cols"),COLS.map(function(c,i){var b=el("button",i===me.col?"on":"");b.type="button";b.style.background=c;b.setAttribute("aria-label","Farbe "+(i+1));b.onclick=function(){me.col=i;keep();draw()};return b}));
  var s=me.st;
  fill($("stats"),[["Spiele",s.g||0],["Siege",s.w||0],["Stimmen bekommen",s.v||0],["Lösung erkannt",s.t||0],["Erklärungen",s.r||0],["Wörter ausgesucht",s.b||0]].map(function(x){var d=el("div");d.appendChild(el("b","",x[1]));d.appendChild(el("span","",x[0]));return d}));
  fit();
 }
 $("oname").value=me.n||"";$("oname").oninput=function(){me.n=$("oname").value.replace(/\s+/g," ").trim().slice(0,12);keep();if(!me.pic)fill($("oface"),[face(mine0())])};
 $("opic").onclick=function(){takePic(draw)};$("odel").onclick=function(){me.pic="";keep();draw()};
 twice($("oreset"),"Statistik zurücksetzen","Wirklich alles auf null? Nochmal tippen",function(){me.st={l:me.st.l,e:me.st.e};keep();draw()});
 twice($("owipe"),"Profil löschen","Foto, Name und Statistik löschen? Nochmal tippen",function(){if(onWipe)onWipe();fresh();me.st={};keep();if(onWipe)location.href=location.pathname;else{$("oname").value="";draw()}});
 $("osave").onclick=function(){keep();done()};draw();scrollTo(0,0);
}

// ---------- Handy ----------
function phone(c,lead1){
 isPhone=true;screen("phone");
 var ok=CODE.test(c),pid=hash(me.id),bx=null,opening=false,bus=null,st=null,seen=0,t0=Date.now(),was=false,picAt=0,pkey="",sel=null,marks=[],draft=store("fw_draft")||{},wanted={};
 $("pname").value=me.n||"";$("pcode").value=ok?spaced(c):"";show("jcode",!lead1&&!ok);$("jh").textContent=lead1?"Du bist der Host":"Mitspielen";show("jlead",!!lead1);
 function jf(){fill($("jface"),[face({name:$("pname").value||"?",col:me.col,pic:me.pic})])}jf();$("pname").oninput=function(){if(!me.pic)jf()};$("jpic").onclick=function(){takePic(jf)};
 $("pme").onclick=function(){profile(function(){screen("phone");if(!me.n)me.n="Gast";join();draw(true)},function(){send({c:"bye"})})};
 var PARTS=["phead","pword","pmsg","ppick","pwrite","plist","pbtns","prank","pboss"];
 function form(on){show("join",on);PARTS.forEach(function(i){show(i,!on)})}
 $("join").onsubmit=function(e){
  e.preventDefault();var v=lead1?"":cleanCode($("pcode").value),n=tidy($("pname").value,12);
  if(!lead1&&!CODE.test(v)){$("pcode").focus();return}
  if(!subtle){$("jwarn").textContent="Dieser Browser ist zu alt für die sichere Verbindung.";return}
  if(!n){$("pname").focus();return}
  me.n=n;me.c=lead1?"h":v;keep();
  if(!lead1&&v!==c){location.search="?c="+v;return}
  document.activeElement.blur();awake();form(false);go();
 };
 document.addEventListener("click",function(){if(st)awake()});
 function send(o){o.i=me.id;if(o.r==null&&st)o.r=st.r;if(lead1)onMsg(o);else if(bus&&bx)bus.send(bx.t+"spiel",o)}
 function join(x){send({c:"join",n:me.n,l:me.col,h:me.pic?1:0,x:x?1:0})}
 function mine(){return st?find(st,pid):null}
 function take(m){
  if(m.pic){if(okPic(m.pic)&&m.ph===hash(m.pic)&&!pics[m.ph]){pics[m.ph]=m.pic;draw(true)}return}
  if(!m.pl)return;st=m;seen=Date.now();if(m.e!=null)clockEnd=Date.now()+m.e*1000;count();
  // fehlende Fotos einzeln nachfragen
  faces();
  if(m.f.src!=="buch")loadWik();
  if(setView){if(m.p==="lobby"&&m.c===pid)drawSet();else closeSet()}draw();
 }
 function faces(){var w=mine();if(w)st.pl.forEach(function(p){if(p[7]&&!pics[p[7]]&&Date.now()-(wanted[p[7]]||0)>1800){wanted[p[7]]=Date.now();send({c:"want",h:p[7]})}})}
 function beat(){
  faces();
  var w=mine();if(w){was=true;if(me.pic&&w[7]!==hash(me.pic)&&Date.now()-picAt>3000){picAt=Date.now();pics[hash(me.pic)]=me.pic;send({c:"pic",f:me.pic})}}else if(!was&&st)join();
  // Kam etwas nicht an (Host kurz weg), noch einmal schicken
  if(w&&!w[5]&&st.t!==pid&&draft.k===dkey()&&Date.now()-sentAt>2500){if(st.p==="write"&&draft.z)put({c:"txt",x:draft.x});else if(st.p==="vote"&&draft.v!=null&&st.no.indexOf(pid)<0)put({c:"v",v:draft.v})}
 }
 var sentAt=0;function put(o){sentAt=Date.now();send(o)}
 function go(){
  if(lead1){lead(pid,take);join();setInterval(beat,1000)}
  else{
   open();
   setInterval(function(){if(!document.hidden)beat()},1000);
   setInterval(function(){if(!document.hidden)send({c:"hi"});draw()},8000);
   document.addEventListener("visibilitychange",function(){if(!document.hidden){awake();if(Date.now()-seen>20000)open();else send({c:"hi"})}});
  }
  setInterval(tick,300);draw();
 }
 function open(){
  if(opening)return;opening=true;if(bus)bus.close();
  vault(c).then(function(v){
   opening=false;bx=v;
   bus=connect(BROKERS["AB".indexOf(c.charAt(0))],v.k,v.t+"alle",function(){join(!was)},take,function(){setTimeout(open,1500)});
  });
 }
 // Statistik: jede Runde und jedes Spiel zählt genau einmal, auch nach dem Neuladen
 function count(){
  var m=mine();if(!m)return;var s=me.st,r=st.res&&st.res[pid];
  if(st.p==="reveal"&&s.l!==st.q+":"+st.r){s.l=st.q+":"+st.r;if(st.t===pid)s.b=(s.b||0)+1;else if(st.l.some(function(x){return x[1].indexOf(pid)>=0}))s.r=(s.r||0)+1;if(r){s.v=(s.v||0)+r[0];s.t=(s.t||0)+r[1]}keep()}
  if(st.p==="end"&&s.e!==st.q){s.e=st.q;s.g=(s.g||0)+1;var b=Math.max.apply(null,st.pl.map(function(x){return x[3]}));if(m[3]===b)s.w=(s.w||0)+1;keep()}
 }
 function dkey(){return st.q+":"+st.r+":"+st.w}
 function tick(){
  if(!st||$("phone").hidden)return;var on=st.e!=null&&(st.p==="write"||st.p==="vote"),m=mine();show("pclock",on);
  if(on){$("pclock").textContent=clockText();$("pclock").className="clock"+(secs()<=10?" late":"");
   if(st.p==="write"&&m&&!m[5]&&st.t!==pid&&secs()<=0&&draft.k===dkey()&&!draft.z&&tidy(draft.x,400).length>2){draft.z=1;put({c:"txt",x:draft.x})}} // Zeit um: Entwurf zählt
 }

 // ----- Wort aussuchen -----
 var pv="tip",theme="",letter="A",more=1,sugs=[],sugKey="",wt=0,wq="",wres={},chosen=null;
 function row(x){
  var b=el("button","word");b.type="button";b.appendChild(el("b","",x.w));b.appendChild(el("span","",pretty(x.d)));if(x.wiki)b.appendChild(el("small","","Wiktionary"));
  b.onclick=function(){openWord(x)};return b;
 }
 function openWord(x){chosen=x;show("pfind",false);show("pedit",true);$("ew").value=x.w;$("ed").value=x.d?pretty(x.d,300):"";$("ew").readOnly=!!x.d;show("esrc",!!x.wiki);$("eh").textContent=x.d?"Dieses Wort nehmen?":"Eigenes Wort";edit();scrollTo(0,0);if(!x.d)$("ew").focus()}
 function edit(){var n=tidy($("ed").value,400).length;$("en").textContent=n>st.f.len?"Etwas lang ("+n+" Zeichen). Kürze sie, sonst fällt sie auf. Die anderen haben "+st.f.len+".":"Du darfst die Erklärung umformulieren.";$("en").className=n>st.f.len?"warn":"soft";$("eok").disabled=tidy($("ew").value,60).length<2||n<4}
 $("ew").oninput=$("ed").oninput=edit;
 $("eback").onclick=function(){chosen=null;show("pedit",false);show("pfind",true)};
 $("eok").onclick=function(){send({c:"word",w:$("ew").value,d:$("ed").value,s:chosen&&chosen.wiki?"w":chosen&&chosen.d?"":"e"});$("eok").disabled=true};
 function tabs(){
  var src=st.f.src,l=[["tip","Vorschläge"]].concat(src==="zug"?[]:[["buch","Wörterbuch"]],src==="all"?[["own","Eigenes"]]:[]);
  show("ptabs",l.length>1);fill($("ptabs"),l.map(function(x){var b=el("button",x[0]===pv?"on":"",x[1]);b.type="button";b.onclick=function(){if(x[0]==="own"){openWord({w:"",d:""});return}pv=x[0];find1()};return b}));
  fill($("pth"),THEMES.map(function(x){var b=el("option","",x[1]);b.value=x[0];b.selected=x[0]===theme;return b}));
 }
 function find1(){ // Vorschläge oder Wörterbuch
  if(st.f.src!=="buch")loadWik();var D=book(st.f.src),live=st.f.src==="all"||st.f.src==="wik";tabs();show("pmore",pv==="tip");show("pq",pv==="buch");show("paz",false);
  if(pv==="tip"){
   var k=st.q+st.r+theme+st.f.sug+st.f.src+(st.nt||"");if(k!==sugKey){sugKey=k;sugs=suggest(D,st.f.sug,theme,st.u||[],st.f.len)}
   fill($("pres"),sugs.map(row));$("pinfo").textContent="";return;
  }
  var q=$("pq").value,used1=st.u||[];
  if(plain(q).length){
   var l=look(D,q,theme),key=q.toLowerCase().trim(),w=wres[key];
   var have=l.map(function(x){return x.k}),extra=w&&w!==1&&w!==2?w.filter(function(x){return have.indexOf(plain(x.w))<0}):[];
   fill($("pres"),l.map(row).concat(extra.length?[el("h3","","Aus dem Wiktionary")].concat(extra.map(row)):[]));
   $("pinfo").textContent=live&&plain(q).length>2?(w===1?"Suche im Wiktionary …":w===2?"Das Wiktionary antwortet gerade nicht.":!l.length&&!extra.length&&w?"Nichts gefunden."+(st.f.src==="all"?" Unter „Eigenes“ kannst du jedes Wort selbst eintragen.":""):""):l.length?"":"Nichts gefunden.";
   if(live&&plain(q).length>2&&!w&&wq!==key){wq=key;clearTimeout(wt);wt=setTimeout(function(){wres[key]=1;if(cur()===key)find1();wiki(q.trim()).then(function(r){wres[key]=r},function(){wres[key]=2}).then(function(){if(cur()===key)find1();if(wres[key]===2)delete wres[key]})},500)}
   return;
  }
  wq="";show("paz",true);
  var by={};D.forEach(function(x){if(theme&&x.t!==theme)return;var a=x.k.charAt(0).toUpperCase();(by[a]=by[a]||[]).push(x)});
  var ks=Object.keys(by).sort();if(!by[letter])letter=ks[0];
  fill($("paz"),ks.map(function(a){var b=el("button",a===letter?"on":"",a);b.type="button";b.onclick=function(){letter=a;more=1;find1()};return b}));
  var n=0;for(var a in by)n+=by[a].length;$("pinfo").textContent=String(n).replace(/(\d)(\d{3})$/,"$1.$2")+" Wörter"+(theme?" in diesem Thema":" im Buch")+(used1.length?", bereits gespielte sind blasser":"");
  var all=by[letter]||[],rows=all.slice(0,more*100).map(function(x){var r=row(x);if(used1.indexOf(x.w)>=0)r.className+=" old";return r});
  if(all.length>rows.length){var mb=el("button","","Weitere zeigen ("+(all.length-rows.length)+")");mb.type="button";mb.style.width="100%";mb.onclick=function(){more++;find1()};rows.push(mb)}
  fill($("pres"),rows);
 }
 wikDone=function(){if(st&&st.p==="pick"&&!$("ppick").hidden&&!$("pfind").hidden){sugKey="";find1()}};
 function cur(){return st&&st.p==="pick"&&pv==="buch"?$("pq").value.toLowerCase().trim():null}
 $("pq").oninput=function(){wq="";clearTimeout(wt);find1()};$("pth").onchange=function(){theme=$("pth").value;more=1;find1()};$("pmore").onclick=function(){sugKey="";find1()};

 // ----- Schreiben -----
 $("wt").oninput=function(){draft={k:dkey(),x:$("wt").value};store("fw_draft",draft);left()};
 function left(){var n=tidy($("wt").value,400).length;$("wn").textContent=n+" von "+st.f.len;$("wok").disabled=n<3}
 $("wok").onclick=function(){draft={k:dkey(),x:$("wt").value,z:1};store("fw_draft",draft);put({c:"txt",x:draft.x});if(navigator.vibrate)navigator.vibrate(20);document.activeElement.blur()};
 twice($("wknow"),"Ich kenne das Wort","Wirklich? Nochmal tippen",function(){send({c:"know"})});
 var bossK="";
 function boss(show1){
  var o=st,t=o&&find(o,o.t),lab=!show1?"":{pick:(t?t[1]:"")+" überspringen",write:"Nicht länger warten, jetzt vorlesen",check:"Vorlesen abkürzen",read:"Vorlesen abkürzen",vote:"Nicht länger warten, auflösen",reveal:"Nicht länger warten, weiter",end:"Neue Runde starten"}[o.p]||"";
  show("pboss",!!lab);if(!lab){bossK="";return}var k=o.k;if(k===bossK)return;bossK=k;
  twice($("bforce"),lab,"Wirklich? Nochmal tippen",function(){send({c:"force",k:k})});show("bquit",o.p!=="end");
  twice($("bquit"),"Spiel beenden","Wirklich zurück zur Lobby? Nochmal tippen",function(){send({c:"lobby",k:k})});
 }
 function draw(force1){
  if($("phone").hidden||!$("join").hidden)return;
  var on=st&&(lead1||Date.now()-seen<25000),m=mine(),lost=!on&&(seen||Date.now()-t0>12000);
  var now=(on?JSON.stringify(st,function(k,v){return k==="e"?undefined:v}):"")+[!!on,!!lost,was,me.n,me.col,me.pic.length,code].join();
  if(now===drawn&&force1!==true)return;drawn=now;
  var p=on?st.p:"",k=on?st.k+st.q:"",fresh=k!==pkey,t=on&&find(st,st.t),me1=on&&st.t===pid,tn=t?t[1]:"",knew=on&&st.no&&st.no.indexOf(pid)>=0;
  if(fresh&&on){pkey=k;sel=null;marks=[];chosen=null;scrollTo(0,0);if(navigator.vibrate&&(p==="vote"||p==="write"&&!me1||p==="pick"&&me1))try{navigator.vibrate(30)}catch(e){}}
  fill($("pface"),[face(mine0())]);$("pstat").className=lost?"bad":"";$("pstat").textContent=lost?"Nicht verbunden":on&&m?m[1]:"Verbinde …";$("pcount").textContent=on&&m&&st.r?points(m[3]):"";
  var big="",sub="",btn="",act=null,btn2="",act2=null,list=[],rank=false,word=on&&m&&/write|check|read|vote|reveal/.test(p)?st.w:"",pick=false,write=false,miss=on?missing(st):[],waits=miss.length?"Es fehlt noch: "+miss.map(function(x){return x[0]===pid?"du":x[1]}).join(", ")+".":"Alle sind bereit.",rdy=m&&m[5];
  function toggle(){send({c:"rdy",k:st.k,v:rdy?0:1})}
  var lob=false,cards="";
  if(!on){big=lost?"Der Host antwortet nicht":"Einen Moment …";sub=lost?"Läuft dort noch die Runde? Sobald ja, geht es von selbst weiter. Sonst den neuen QR-Code scannen.":""}
  else if(!m){if(was){big="Du bist nicht mehr in der Runde";btn="Wieder mitspielen";act=function(){was=false;join(1)}}else big=st.pl.length>=MAXP?"Die Runde ist voll":"Du wirst angemeldet …"}
  else if(p==="lobby"){
   var n=st.pl.filter(function(x){return x[4]}).length,b1=st.c===pid;lob=true;big=lead1?"Deine Runde":rdy?"Du bist bereit":"Bereit?";
   sub=(st.nt?st.nt+" ":"")+(n<MINP?"Ihr braucht mindestens "+MINP+" Handys, "+(n===1?"1 ist":n+" sind")+" da.":waits+(b1&&miss.length?" Du startest, sobald alle bereit sind.":""))+" Regeln: "+rules(st.f)+".";
   btn=!rdy?"Ich bin bereit":b1&&n>=MINP&&!miss.length?"Spiel starten":"Warte auf die anderen …";act=!rdy?toggle:b1&&n>=MINP&&!miss.length?function(){send({c:"go"})}:null;if(rdy){btn2="Doch noch nicht";act2=toggle}
  }
  else if(p==="pick"){if(me1){pick=true;big=st.nt?"Such ein neues Wort aus":"Du suchst ein Wort aus";sub=st.nt||"Am besten eins, das keiner kennt."}else{big=tn+(st.nt?" sucht ein neues Wort aus":" sucht ein Fremdwort aus");sub=st.nt||"Gleich darfst du dir eine Erklärung ausdenken.";rank=true}}
  else if(p==="write"){
   if(me1){sub="Die anderen erfinden gerade ihre Erklärungen. "+waits;big="Danach liest du alle vor"}
   else if(m[5]){big="Deine Erklärung ist drin";sub=waits.replace("Alle sind bereit.","Gleich geht es los.");btn2="Nochmal ändern";act2=function(){draft.z=0;store("fw_draft",draft);send({c:"undo"})}}
   else write=true;
  }
  else if(p==="check"){
   if(me1){big="Lies sie dir kurz durch";sub="Hat jemand die richtige Bedeutung getroffen? Dann tippe sie an. Das gibt die Punkte fürs Erkennen, und sie wird nicht vorgelesen.";
    list=st.ck.map(function(x,i){var c=entry(i,x[1],marks.indexOf(x[0])>=0?"yes":"","button");c.querySelector(".tab").textContent=marks.indexOf(x[0])>=0?"✓":"";c.onclick=function(){var j=marks.indexOf(x[0]);if(j<0)marks.push(x[0]);else marks.splice(j,1);draw(true)};return c});
    btn="Vorlesen starten";act=function(){send({c:"start",ok:marks})}}
   else{big="Gleich liest "+tn+" vor";sub="Leg das Handy kurz weg und hör gut zu."}
  }
  else if(p==="read"){
   if(me1){big="Erklärung "+LET.charAt(st.n)+" von "+LET.charAt(st.m-1);sub="Lies sie laut vor und verzieh keine Miene.";list=[entry(st.n,st.x,"loud")];var last=st.n===st.m-1;btn=last?"Alle zeigen und abstimmen":"Nächste Erklärung";act=function(){send(last?{c:"all"}:{c:"n",v:st.n+1})};if(st.n){btn2="Zurück";act2=function(){send({c:"n",v:st.n-1})}}}
   else{big=tn+" liest Erklärung "+LET.charAt(st.n)+" von "+LET.charAt(st.m-1);sub="Welche klingt echt? Merk dir den Buchstaben.";if(st.l)list=st.l.map(function(x,i){return entry(i,x)})}
  }
  else if(p==="vote"){
   var dk=draft.k===dkey()?plain(pretty(draft.x,st.f.len)):"",can=!me1&&!knew,lock=m[5]&&!st.f.edit,sent=draft.k===dkey()?draft.v:null;if(!can)dk="";
   big=me1?"Jetzt wird abgestimmt":knew?"Du kennst die Lösung":m[5]?"Deine Stimme ist da":"Welche stimmt?";sub=me1?waits:knew?"Diesmal setzt du beim Abstimmen aus. "+waits:m[5]?waits:"Deine eigene kannst du nicht wählen.";
   if(sel==null&&m[5]&&sent!=null)sel=sent;
   list=st.l.map(function(x,i){var mineX=dk&&plain(x)===dk,c=entry(i,x,(sel===i?"on ":"")+(mineX?"own":""),can?"button":"");if(mineX)c.querySelector(".txt").appendChild(el("small",""," Deine"));if(can){c.disabled=!!mineX||lock;c.setAttribute("aria-pressed",sel===i);c.onclick=function(){sel=i;draw(true)}}return c});
   if(can){var chg=m[5]&&sel!==sent;btn=sel==null?"Erklärung antippen":m[5]&&!chg?"Abgestimmt für "+LET.charAt(sel):(m[5]?"Ändern auf ":"Abstimmen für ")+LET.charAt(sel);act=sel==null||(m[5]&&!chg)||lock?null:function(){if(draft.k!==dkey())draft={k:dkey(),x:""};draft.v=sel;store("fw_draft",draft);put({c:"v",v:sel})}}
  }
  else if(p==="reveal"){
   var r=st.res[pid]||[0,0,0,0],a=[];if(r[0])a.push(r[0]===1?"1 ist auf dich reingefallen":r[0]+" sind auf dich reingefallen");if(r[1])a.push("Lösung erkannt");if(r[2])a.push("niemand hat die Lösung gefunden");
   big=r[3]?"+"+points(r[3]):"Diesmal keine Punkte";sub=(a.length?a.join(", ").replace(/^./,function(x){return x.toUpperCase()})+". ":"")+extra(st);list=solved(st);rank=true;
   btn=rdy?"Warte auf: "+(miss.map(function(x){return x[1]}).join(", ")||"den Host"):st.fin?"Bereit für die Siegerehrung":"Bereit für die nächste Runde";act=rdy?null:toggle;
  }
  else if(p==="end"){var l=st.pl.slice().sort(function(a,z){return z[3]-a[3]}),w=l.filter(function(x){return x[3]===l[0][3]});big=w.some(function(x){return x[0]===pid})?(w.length>1?"Ihr teilt euch den Sieg!":"Du hast gewonnen!"):names(w)+(w.length>1?" gewinnen!":" hat gewonnen!");sub=waits;rank=true;btn=rdy?"Warte auf die anderen …":"Bereit für ein neues Spiel";act=rdy?null:toggle}
  show("pword",!!word);$("pword").textContent=word;show("pmsg",!!(big||sub));$("pbig").textContent=big;$("psub").textContent=sub;
  show("ppick",pick);if(pick&&fresh){pv="tip";show("pedit",false);show("pfind",true);$("pq").value="";sugKey="";find1()}
  show("pwrite",write);if(write){if(fresh||$("wt").getAttribute("data-k")!==k){$("wt").setAttribute("data-k",k);$("wt").value=draft.k===dkey()?draft.x||"":""}$("wt").maxLength=st.f.len;left();show("wknow",!!st.f.kn);$("wknown").textContent=st.kn.length?names(st.kn.map(function(i){return find(st,i)}).filter(Boolean))+" kennt es schon ("+st.kn.length+" von "+st.kk+" nötig).":""}
  show("plist",list.length>0);fill($("plist"),list);var cr=p==="reveal"&&st.s!=="e";show("psrc",cr);if(cr)fill($("psrc"),(st.s==="w"?[txtNode("Erklärung: "),link1(st.w+" im Wiktionary","https://de.wiktionary.org/wiki/"+encodeURIComponent(st.w)),txtNode(", Autoren siehe dort, "),link1("CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/deed.de"),txtNode(", ggf. gekürzt. ")]:[]).concat(link1("Mehr im DWDS","https://www.dwds.de/wb/"+encodeURIComponent(st.w))));
  show("plob",lob);show("pwho",lob);if(!lob)show("popts",false);if(lob){show("pinv",!!lead1);show("popts",st.c===pid);fill($("pwho"),st.pl.map(function(x){var c=el("span","chip"+(x[4]?"":" off")+(x[5]&&x[4]?" ready":""));c.appendChild(pface(x));c.appendChild(document.createTextNode(x[1]+(x[4]?x[5]?" ✓":"":" (weg)")));if(st.c===pid&&x[0]!==pid){var d=el("button","","×");d.type="button";d.setAttribute("aria-label",x[1]+" entfernen");var tt=0;d.onclick=function(){if(tt){send({c:"kick",h:x[0]});return}tt=1;d.textContent="Raus?";setTimeout(function(){tt=0;d.textContent="×"},4000)};c.appendChild(d)}return c}))}
  [["pgo",btn,act],["pother",btn2,act2]].forEach(function(x){show(x[0],!!x[1]);$(x[0]).textContent=x[1];$(x[0]).disabled=!x[2];$(x[0]).onclick=function(){if(!x[2])return;$(x[0]).disabled=true;x[2]();setTimeout(function(){draw(true)},900)}});
  show("prank",rank);if(rank)fill($("prank"),ranking(st));boss(on&&m&&st.c===pid&&p!=="lobby");tick();fit();
 }
 $("popts").onclick=function(){openSet({get:function(){return st.f},set:function(k,v){send({c:"set",k:k,v:v});var o=k==="*"?{}:JSON.parse(JSON.stringify(st.f));if(k!=="*")o[k]=v;st.f=cleanSet(o)},done:function(){screen("phone");draw(true)}})};
 $("pshare").onclick=function(){if(!code)return;var u=joinUrl();if(navigator.share)navigator.share({title:"Wortschwindel",text:"Spiel mit!",url:u}).catch(function(){});else if(navigator.clipboard)navigator.clipboard.writeText(u).then(function(){$("pshare").textContent="Link kopiert"})};
 form(true);fit();if(me.n&&((lead1&&me.c==="h")||(ok&&me.c===c))){form(false);go()}else(ok||lead1?$("pname"):$("pcode")).focus();
}

// ---------- Start ----------
var isLocal=!/^https?:$/.test(location.protocol)||window.origin==="null",q=/[?&]c=([^&]*)/.exec(location.search);
if(q&&!isLocal)phone(cleanCode(decodeURIComponent(q[1])));
else if(/[?&]h=1/.test(location.search)&&!isLocal)phone("",true);
else{
 if(isLocal){$("msg").textContent="Bitte über die Webadresse öffnen, als Datei funktioniert das Spiel nicht.";["host","solo","play1","prof"].forEach(function(i){show(i,false)})}
 else{$("host").focus();if(window.history&&history.pushState){history.pushState({k:1},"");window.addEventListener("popstate",function(){if(!tv){history.back();return}history.pushState({k:1},"");back()})}}
}
})();
