// Local web components. All business rules and durations come from the server.
const views={overview:"Pulpit",calendar:"Kalendarz",history:"Historia"}
const pages={...views,settings:"Ustawienia"}
const yellow=r=>r&&(["short","partial","ongoing","incomplete","review","interrupted"].includes(r.status))
const viewFor=v=>Object.hasOwn(views,v)||v==="list"?v:["review","work","care","edit"].includes(v)?"history":"overview"
const themes={auto:"Systemowy",paper:"Papier",night:"Grafit",sage:"Szałwia"}
const layouts={simple:"Saldo i kalendarz",compact:"Tylko saldo",calendar:"Kalendarz"}

const levels={brief:"Skrót",normal:"Standard",detail:"Szczegóły"}
const preferences={show_metrics:"Obecność i zaliczone godziny",show_details:"Szczegóły dnia i tabele",quick_marks:"Zmieniaj oznaczenie kliknięciem dnia"}
const toggles=c=>Object.entries(preferences).map(([k,label])=>flag(k,label,c[k]??(k==="quick_marks"))).join("")
const labels={pending:"Oczekiwanie",partial:"Niepełny dzień",declared:"Ręczna deklaracja",closed:"Placówka zamknięta",extra:"Praca w dniu wolnym",ongoing:"Dzień w toku",remote:"Praca zdalna",trip:"Delegacja",standard:"Pełny dzień",shift:"Inne godziny pracy",short:"Krótszy",long:"Nadgodziny",off:"Wolne",holiday:"Święto",leave:"Urlop",sick:"Chorobowe",other:"Inne",absent:"Nieobecność",missing:"Brak danych",review:"Do sprawdzenia",incomplete:"Niekompletny",complete:"Potwierdzony",manual:"Ręczny",inferred:"Wnioskowany",interrupted:"Przerwany",open:"W toku",care:"Opieka",work:"Praca"}
const corrections={hours:"Inne godziny pracy",remote:"Praca zdalna",overtime:"Nadgodziny"}
const workMarks={declared:"Byłem w pracy",absent:"Urlop",off:"Wolne/Święto"}
const dayLabel=r=>!r.zone&&workMarks[r.status]||labels[r.status]||r.status
const kinds={work:"Praca",care:"Opieka"}
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))
const options=(o,v)=>Object.entries(o).map(([k,t])=>`<option value="${esc(k)}" ${(Array.isArray(v)?v.includes(k):v===k)?"selected":""}>${esc(t)}</option>`).join("")
const sel=(n,t,o,v,m=false)=>`<label>${t}<select name="${n}" ${m?"multiple":""}>${options(o,v)}</select></label>`
const inp=(n,t,v="",type="text")=>`<label>${t}<input name="${n}" type="${type}" ${type==="datetime-local"?'step="1"':""} value="${esc(v)}"></label>`
const flag=(n,t,v)=>`<label><input type="checkbox" name="${n}" ${v?"checked":""}> ${t}</label>`
const btn=(a,t,v="")=>`<button type="button" data-a="${a}" data-v="${esc(v)}">${esc(t)}</button>`
const dateStr=d=>d.toISOString().slice(0,10)
const shift=(s,n)=>dateStr(new Date(Date.parse(s)+86400000*n))
const warsaw=(t=Date.now()/1000)=>new Date(t*1000).toLocaleString("sv-SE",{timeZone:"Europe/Warsaw"}).replace(" ","T")
const clock=t=>t?warsaw(t).slice(11,16):"—"
const hm=n=>n==null?"—":(n<0?"−":"")+Math.floor(Math.abs(n)/60)+":"+String(Math.abs(n)%60).padStart(2,"0")
const css=`<style>
:host{display:block;color:var(--primary-text-color,#202b32);font:14px/1.5 var(--paper-font-body1_-_font-family,system-ui);height:auto}
*{box-sizing:border-box}main{max-width:1220px;margin:auto;padding:16px;container-type:inline-size}
.panel{height:100vh;overflow:auto;background:var(--primary-background-color,#f3f6fa)}
header,nav,.row,form{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
header{justify-content:space-between}h2,h3{margin:8px 0}small,label{color:var(--secondary-text-color,#637080)}
input,select,button{font:inherit;color:inherit;background:var(--card-background-color,#fff);border:1px solid var(--divider-color,#cad3da);border-radius:9px;padding:8px;max-width:100%}
button{cursor:pointer}button:hover,.on,button[type=submit]{background:var(--primary-color,#007e87);color:var(--text-primary-color,white)}
nav{margin:12px 0}label{display:grid;gap:3px}label:has([type=checkbox]){display:flex}
section,details,.tile{padding:14px;border:1px solid var(--divider-color,#ddd);border-radius:14px;background:var(--card-background-color,#fff);margin:10px 0}
summary{cursor:pointer;font-weight:600}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px}.tile b{display:block;font-size:1.55em}
.grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center}.grid button{padding:6px 0;min-height:56px}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#8994a2;margin:2px}.standard,.inferred,.complete{background:#149879}.shift,.manual{background:#548bdd}.short,.absent{background:#d75b63}.long{background:#8c68ca}.review,.incomplete,.interrupted{background:#df901f}.off,.holiday,.leave{background:#a5c9ca}
.scroll{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap}td,th{text-align:left;padding:9px;border-bottom:1px solid var(--divider-color,#ddd)}
.track{position:relative;height:20px;background:var(--divider-color,#eee);border-radius:6px;margin:6px 0 15px}.track i{position:absolute;height:100%;border-radius:5px;background:var(--primary-color,#168c91)}
.bar{height:7px;background:#159889;border-radius:4px}form{align-items:end}hr{width:100%;border:0;border-bottom:1px solid var(--divider-color,#ddd)}.error{color:var(--error-color,#b63d42)}
@container(max-width:480px){section{padding:8px}.grid button{font-size:12px}nav{gap:4px}button{padding:6px}}
main{--line:var(--divider-color,#d7dede);--muted:var(--secondary-text-color,#657273);--surface:var(--card-background-color,#fff);--ink:var(--primary-text-color,#172628);--accent:var(--primary-color,#19685d);color:var(--ink);font-variant-numeric:tabular-nums;max-width:950px;padding:clamp(12px,3vw,30px);min-height:0}
main[data-theme=paper]{--ink:#262824;--surface:#fffefa;--muted:#626661;--line:#e4e3de;--accent:#4a5149;background:#fffefa;color-scheme:light}
main[data-theme=night]{--ink:#edf2f4;--surface:#22282c;--muted:#b0bec3;--line:#394247;--accent:#9dddd1;background:#191e22;color-scheme:dark}
main[data-theme=sage]{--ink:#19392e;--surface:#fafcf9;--muted:#526c60;--line:#ceded4;--accent:#25624c;background:#eef4ee;color-scheme:light}
main :is(section,details,input,button,select){background:var(--surface);border-color:var(--line);color:var(--ink)}
main :is(label,small){color:var(--muted)}
main :is(th,td){border-color:var(--line)}
header h2{font-size:18px;font-weight:600;letter-spacing:-.4px;margin-right:auto}
header button,main nav button,main nav select{border:0;background:transparent;color:var(--muted);padding:7px 10px}
nav{border-bottom:1px solid var(--line);gap:8px;margin:6px 0 15px}
main nav button.on,main nav button:hover,main button:hover,main nav select:focus{color:var(--accent);background:transparent;box-shadow:inset 0 -2px var(--accent);border-radius:0}
main button[type=submit]{font-weight:650;color:var(--accent);border-color:var(--accent)}
main .row label{font-size:12px;min-width:0}main .row :is(select,input){font-size:14px;padding:6px 9px}
.sheet{padding:clamp(16px,3vw,30px);margin:18px 0}
.summary{display:grid;grid-template-columns:1fr minmax(210px,42%);gap:24px;align-items:center}
.summary h3{margin:0 0 14px;font-size:17px;font-weight:600}
.amount{font-size:clamp(34px,6cqw,52px);font-weight:550;letter-spacing:-1.6px;line-height:1.2}
.overtime{color:#1565c0;font-weight:600}[data-theme=night] .overtime{color:#87c5ff}
@media(prefers-color-scheme:dark){[data-theme=auto] .overtime{color:#87c5ff}}
.minus{color:#b36a00}[data-theme=night] .minus{color:#ffce70}
.metrics,.dates{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:13px;margin:12px 0;color:var(--muted)}
.metrics b{color:var(--ink);margin-left:3px;font-weight:600}.dates{gap:4px}.dates button{padding:2px 6px;border:0;text-decoration:underline;text-underline-offset:3px}
main .grid{gap:5px;max-width:570px;margin:auto;width:100%}
main .grid button{font-size:13px;min-height:32px;padding:4px 0;border:0;border-radius:7px;background:transparent}
main .grid .selected{outline:2px solid var(--accent);outline-offset:1px}
main .grid :disabled{cursor:default}main .grid .future{color:var(--muted);opacity:.62}
main :is(.grid button,.dot):is(.standard,.inferred,.complete,.manual,.declared){background:#b4e6c6;color:#124c30}
main :is(.grid button,.dot):is(.short,.partial,.incomplete,.review,.interrupted,.ongoing){background:#ffe192;color:#5a4000}
main :is(.grid button,.dot).remote{background:#d3afff;color:#391065}
main :is(.grid button,.dot):is(.long,.extra){background:#a3ff12;color:#1d4400;font-weight:700}
main :is(.grid button,.dot).shift{background:#91caff;color:#063566}
main .grid button.preview{outline:2px dashed var(--ink);outline-offset:1px}
main .dayEdit button[data-a=saveMark]{background:#006b62;color:white}
main :is(.grid button,.dot).absent{background:#ffb5ad;color:#791f1a}
main :is(.grid button,.dot):is(.pending,.missing,.off,.holiday,.closed,.leave,.sick,.trip,.other){background:transparent}
.legend{display:block;text-align:center}.legend i{margin:0 4px 0 9px}
main[data-layout=compact] .summary{display:block}
main[data-layout=calendar] .summary{grid-template-columns:2fr 1fr}
main[data-layout=calendar] .summary .grid{order:-1}
.schedule{width:100%;margin-top:8px}.schedule input{width:116px}main p:empty{display:none}
@container(max-width:570px){main .summary,main[data-layout=calendar] .summary{grid-template-columns:1fr;gap:12px}main .sheet{padding:14px}main .row{gap:6px}main .grid{gap:4px}main nav{gap:0}main .row label{max-width:100%}header h2{font-size:16px}}
main .roster{padding:0 16px;margin-top:18px}
main .personRow{display:grid;grid-template-columns:1.1fr 1fr 1fr 14px;align-items:center;text-align:left;width:100%;padding:17px 0;gap:8px;border:0;border-radius:0}
main .roster .personRow:hover{background:transparent;box-shadow:none;color:var(--accent)}
main .personRow+.personRow{border-top:1px solid var(--line)}
.personRow span{min-width:0;overflow-wrap:anywhere}.personRow small{display:block;font-size:12px}
.personRow b{font-size:16px;font-weight:600}.ratio{font-size:24px;font-weight:600;letter-spacing:-.7px}
.ratio small:first-child,.amount small{display:inline;font-size:16px;letter-spacing:0;font-weight:400}
.net{text-align:right}.net b{display:block;font-size:16px}.net{font-size:12px}
@container(max-width:440px){main .roster{padding:0 10px}.personRow b{font-size:14px}.ratio{font-size:20px}.ratio small:first-child{font-size:13px}.personRow small{font-size:11px}}
.arrow{width:7px;height:7px;transform:rotate(45deg);border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);justify-self:center}
[aria-expanded=true] .arrow{transform:rotate(225deg)}.roster .sheet{padding:0 0 16px;margin:0;border-bottom:1px solid var(--line)}
.sheet .scroll{margin-top:12px}.summary>div:empty{display:none}.summary .grid:only-child,.summary>div:empty+.grid{grid-column:1/-1}
main[data-layout=compact] .summary:has(.grid){display:grid}
@container(max-width:440px){main .personRow{grid-template-columns:1fr .95fr 1.2fr 10px;gap:4px}main .net b{font-size:16px}}
main .dayEdit{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}
main .dayEdit button{font-weight:600;color:var(--accent);border:1px solid var(--accent);padding:6px 10px}


fieldset{width:100%;display:flex;flex-wrap:wrap;gap:12px;border:1px solid var(--divider-color,#ddd);border-radius:10px}
main[data-list] .roster{margin:0;padding:0;border:none;background:transparent}
main .personRow.line{grid-template-columns:1fr .85fr 1.25fr;gap:6px;padding:11px 0;font-variant-numeric:tabular-nums;background:transparent}
.line span:last-child{text-align:right}.line span:nth-child(2){text-align:center}
.line span b{font-size:inherit}.line span:last-child b{display:inline-block}
@container(max-width:350px){main .personRow.line{font-size:12px}}
main [role=status]:empty{display:none}
header button:only-child{margin-left:auto}header h2{overflow-wrap:anywhere}
ha-card{display:block;overflow:hidden;border-radius:var(--ha-card-border-radius,20px)}
ha-card main{max-width:none;padding:8px 10px}
main .roster,main[data-list] .roster{padding:0;margin:4px 0 0;border:0;background:transparent}
main .roster:first-of-type{margin-top:0}
main .roster .personRow,main .roster .personRow.line{border:0;border-radius:18px;padding:8px 11px;background:color-mix(in srgb,var(--ink) 5%,var(--surface));min-height:42px}
main .roster .personRow+.personRow{margin-top:4px}
main .roster .personRow[aria-expanded=true]{background:color-mix(in srgb,var(--accent) 10%,var(--surface))}
main .roster .sheet{padding:4px 2px 6px;border:0}
main .roster .summary{gap:6px;grid-template-columns:minmax(0,1fr)}
main .roster .summary>div:empty+.monthGrid{grid-column:1/-1}
.monthGrid{min-width:0;width:100%;margin:auto;max-width:570px}
main .months{display:flex;align-items:center;justify-content:space-between;font-size:13px;text-transform:capitalize}
main .months button{background:transparent;border:0;color:var(--accent);font-size:24px;padding:0;width:36px;height:34px;line-height:1;border-radius:50%}
main .months button.current{width:auto;padding:0 10px;font-size:13px;border-radius:20px}
main .months button:disabled{visibility:hidden}
main .grid{gap:3px}main .grid button{border-radius:16px;min-height:31px;touch-action:manipulation}

main .dayEdit{gap:5px;margin:5px 0 0}main .dayEdit button{font-size:12px;padding:5px 9px;border-radius:20px}
ha-card main .row{gap:5px;margin-bottom:6px}ha-card main .row :is(input,select){padding:5px 8px;border-radius:14px}
ha-card main header h2{margin:4px 0}ha-card main nav{margin:2px 0 6px}
main .dayEdit{justify-content:center}
main form button[type=submit]{background:#006b62;color:white;border:0;border-radius:20px;padding:8px 15px}
main form details{width:100%;margin:2px 0;padding:8px}main form details label{margin:4px 0}
main .workEdit{width:100%;margin:8px 0;padding:10px;border-radius:16px;background:color-mix(in srgb,var(--accent) 6%,var(--surface))}
.workEdit fieldset{margin:0;padding:0;border:0;align-items:end}
.workEdit [hidden]{display:none}
.workEdit input{max-width:118px}
main .historyRow{padding:9px 2px;display:flex;gap:8px;align-items:center;border-bottom:1px solid var(--line);flex-wrap:wrap}
.historyRow>div{flex:1;min-width:120px}.historyRow small{display:block}
main .historyRow .workEdit{flex-basis:100%}main .historyRow button{border-radius:18px;font-size:12px}
</style>`
const periods={current_month:"Miesiąc",current_week:"Tydzień",today:"Dzisiaj"}
class Editor extends HTMLElement{
 constructor(){super();this.attachShadow({mode:"open"})}
 setConfig(c){this.c=c;this.draw()}
 set hass(h){this.h=h;if(!this.loaded)this.draw()}
 async draw(){
  if(!this.h||!this.c)return
  this.loaded=true
  let people={all:"Wszyscy",selector:"Przełącznik"}
  try{const d=warsaw().slice(0,10),r=await this.h.callWS({type:"presence_ledger/request",op:"read",args:{from:d,to:d}})
   for(const [k,p] of Object.entries({...r.config.people,...r.config.children}))people[k]=p.name||this.h.states[p.entity]?.attributes.friendly_name||k
  }catch{this.loaded=false}
  let c=this.c
  const list=c.view==="list",picked=Array.isArray(c.people)?c.people:null
  const members=Object.entries(people).filter(([k])=>!["selector","all"].includes(k))
  const selection=members.map(([k,name])=>`<label><input type="checkbox" name="member" value="${esc(k)}" ${!picked||picked.includes(k)?"checked":""}> ${esc(name)}</label>`).join("")
  this.shadowRoot.innerHTML=css+"<form>"+
   sel("view","Widok",{...views,list:"Lista osób"},viewFor(c.view))+
   (list?'<fieldset><legend>Osoby · bieżący miesiąc</legend>'+selection+'</fieldset>':
    sel("person","Osoba",people,c.person||"selector")+sel("period","Okres",periods,c.period||"current_month")+
    sel("level","Szczegółowość",levels,c.level||"brief")+sel("layout","Układ",layouts,c.layout||"simple")+
    flag("show_person_selector","Pokaż wybór osoby",c.show_person_selector??(!c.person||c.person==="selector")))+
   sel("theme","Motyw",themes,c.theme||"auto")+
   inp("title","Nagłówek karty",c.title??"Ewidencja obecności")+
   flag("show_header","Pokaż nagłówek",c.show_header??(!list||!!c.title))+
   flag("show_refresh","Odśwież",c.show_refresh??!list)+flag("show_tabs","Zakładki",c.show_tabs??!list)+
   flag("show_range","Wybór zakresu",c.show_range??!list)+flag("show_activity","Ostatnie pobyty",c.show_activity===true)+
   toggles(c)+"</form>"
  this.events?.abort();this.events=new AbortController()
  this.shadowRoot.addEventListener('change',e=>{let t=e.target
   if(t.name==="member")this.c={...this.c,people:Array.from(t.form.querySelectorAll("[name=member]:checked"),el=>el.value)}
   else this.c={...this.c,[t.name]:t.type==="checkbox"?t.checked:t.value}
   if(t.name==="title")this.c.show_header=!!t.value.trim()
   if(t.name==="view")this.draw()
   if(t.name==="title")t.form.elements.show_header.checked=this.c.show_header
   if(t.name==="person")this.c.show_person_selector=t.value==="selector"
   this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:this.c},bubbles:true,composed:true}))},{signal:this.events.signal})
 }
}
class LedgerCard extends HTMLElement{
 static getConfigElement(){return document.createElement("presence-ledger-editor")}
 static getStubConfig(){return {person:"selector",view:"overview",period:"current_month"}}
 constructor(){super();this.attachShadow({mode:"open"});this.c={};this.view="overview";this.person="";this.day=warsaw().slice(0,10);this.range("current_month")}
 getCardSize(){return Math.ceil((this.shadowRoot.querySelector("main")?.offsetHeight||300)/50)}
 setConfig(c){this.onlyReview=false;this.day=warsaw().slice(0,10);this.expanded?.clear();this.focusDays?.clear();this.c={...c};this.draft=null;this.editing=null;this.view=viewFor(c.view);this.person=(this.view==="list"||["all","selector",undefined].includes(c.person))?"":c.person;this.range(this.view==="list"?"current_month":c.period);this.fetchData()}
 set hass(h){this.h=h;if(!this.data&&!this.busy)this.fetchData()}
 connectedCallback(){this.fetchData();this.timer=setInterval(()=>{if(this.view!=="settings"&&!this.editing&&!this.saving&&!this.draft&&!this.shadowRoot.activeElement){let today=warsaw().slice(0,10);if(this.data?.today!==today&&this.day===this.data?.today&&this.period!=="range"){this.day=today;this.range(this.period)}this.fetchData()}},60000)}
 disconnectedCallback(){clearInterval(this.timer)}
 range(p="current_month"){
  this.period=p;let d=new Date(this.day)
  this.from=this.to=this.day
  if(p==="current_week"){this.from=shift(this.day,-((d.getUTCDay()+6)%7));this.to=shift(this.from,6)}
  if(p==="current_month"){this.from=this.day.slice(0,8)+"01";this.to=dateStr(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)))}
 }
 api(op,args){return this.h.callWS({type:"presence_ledger/request",op,args})}
 args(){return {from:this.from,to:this.to,person:this.person}}
 async fetchData(){
  if(!this.h||!this.isConnected)return
  const token=this.busy=Symbol()
  try{let r=await this.api("read",this.args());if(this.busy!==token)return
   if(this.c.view==="list"&&Array.isArray(this.c.people)){
    const selected=new Set(this.c.people)
    const keep=obj=>Object.fromEntries(Object.entries(obj).filter(([k])=>selected.has(k)))
    r={...r,config:{...r.config,people:keep(r.config.people),children:keep(r.config.children)},totals:keep(r.totals)}
    for(const key of ["visits","work","care"])r[key]=(r[key]||[]).filter(row=>selected.has(row.person))
   }
   this.data=r;this.cfg=r.config;this.names={}
   for(let [k,p] of Object.entries({...this.cfg.people,...this.cfg.children}))this.names[k]=p.name||this.name(p.entity)
   this.draw()
  }catch(e){if(token===this.busy)this.shadowRoot.innerHTML=css+'<section class="error">Nie udało się otworzyć ewidencji. Sprawdź uprawnienia administratora i integrację. '+esc(e.message)+'</section>'}
  finally{if(token===this.busy)this.busy=null}
 }
 name(k){return this.h.states[k]?.attributes.friendly_name||k||"—"}
 who(k){return esc(this.names[k]||k||"—")}
 entities(domain,old=[]){return Object.fromEntries([...new Set([...Object.keys(this.h.states).filter(k=>k.startsWith(domain+".")),...old])].map(k=>[k,this.name(k)+(!this.h.states[k]||["unknown","unavailable"].includes(this.h.states[k].state)?" · niedostępna":"")]))}
 table(head,rows){return rows.length?`<div class="scroll"><table><tr>${head.split("|").map(x=>"<th>"+x+"</th>").join("")}</tr>${rows.map(r=>"<tr>"+r.map(x=>"<td>"+x+"</td>").join("")+"</tr>").join("")}</table></div>`:"<p>Brak wpisów w tym zakresie.</p>"}
 status(r){const k=r.status;return `<i class="dot ${esc(k)}"></i>${esc(dayLabel(r))}`}
 visitTable(rows){
  const remove=this.view==="history"
  const homes=new Map()
  if(remove)for(const v of rows)if(v.zone==="zone.home"||this.name(v.zone).trim().toLowerCase()==="dom")homes.set(v.person+"|"+v.zone,v)
  const actions=[...homes.values()].map(v=>btn("deleteHome","Usuń pobyty w Domu · "+(this.names[v.person]||v.person),v.id)).join("")
  return actions+this.table("Osoba|Strefa|Wejście|Wyjście"+(remove?"|":""),rows.slice().reverse().map(v=>[this.who(v.person),esc(this.name(v.zone)),warsaw(v.start).replace("T"," "),v.end?warsaw(v.end).replace("T"," "):"—",...(remove?[btn("deleteVisit","Usuń",v.id)]:[])]))
 }
 workEditor(r,history=false){
  if(!r||r.zone||r.day>this.data.today||!Object.values(this.cfg.people[r.person]?.zones||{}).includes("work"))return ""
  const key=r.person+"|"+r.day
  const draft=this.draft?.key===key?this.draft:null
  if(draft&&this.editing!==key){
   return '<div class="dayEdit"><small>'+esc(workMarks[draft.mark]||labels[draft.mark])+'</small>'+
    (draft.mark==="partial"?btn("editWork","Edytuj",key):btn("saveMark","Zapisz",key))+btn("cancelMark","Anuluj",key)+"</div>"
  }
  if(!draft&&!history&&!yellow(r)&&!this.data.edits[key]?.mode)return ""
  const picker=history?'<select aria-label="Status pracy" data-day="'+esc(key)+'" name="workMark">'+options({"":"Zmień status",...workMarks,...corrections},this.editing===key?this.historyMode:"")+'</select>':""
  if(this.editing!==key)return '<div class="dayEdit">'+(history?picker:btn("editWork","Edytuj",key))+'</div>'
  const old=this.data.edits[key]||{}
  const reason=draft?.mark==="partial"&&r.day<this.data.today
  const mode=history?this.historyMode:reason?"":old.mode||"hours"
  const [start,end]=(old.hours||r.plan||"07:00-15:00").split("-")
  const time=(name,label,value)=>inp(name,label,value,"time")
  return `<form class="workEdit" data-k="${esc(key)}">
   <fieldset><legend>${this.who(r.person)} · ${r.day}</legend>
   ${history?picker:sel("mode",reason?"Powód korekty":"Rodzaj",{...(reason?{"":"Wybierz powód"}:{}),hours:"Inne godziny pracy",overtime:"Nadgodziny",remote:"Praca zdalna"},mode)}
   <fieldset data-mode="hours" ${mode==="hours"?"":"hidden disabled"}>
    ${time("start","Od",old.hours||!r.first?start:clock(r.first))}${time("end","Do",old.hours||!r.last?end:clock(r.last))}
   </fieldset>
   <fieldset data-mode="overtime" ${mode==="overtime"?"":"hidden disabled"}>
    ${time("duration","Dodatkowy czas (godz:min)",hm(old.minutes||60).padStart(5,"0"))}
   </fieldset>
   <button type="submit" ${mode?"":"disabled"}>Zapisz</button>${btn("cancelEdit","Anuluj")}
   </fieldset></form>`
 }
 daily(rows){
  if(!rows.length)return ""
  return this.table("Dzień|Osoba|Od|Do|Stan",rows.map(r=>[r.day,this.who(r.person),clock(r.first),clock(r.last),this.status(r)]))
 }
 history(){
  const d=this.data
  const rows=[...d.work,...d.care].filter(r=>!["pending","off","closed","missing"].includes(r.status)||r.manual||(!r.zone&&this.from===this.to))
   .filter(r=>!this.onlyReview||yellow(r)||r.review).sort((a,b)=>b.day.localeCompare(a.day))
  const items=rows.map(r=>{
   const key=r.person+"|"+r.day
   const edit=d.edits[key]
   const detail=edit?.mode==="overtime"?"Nadgodziny "+hm(edit.minutes):dayLabel(r)
   const interval=r.first?" · "+clock(r.first)+" – "+clock(r.last):""
   const people=r.zone&&r.driver?" · "+this.who(r.driver)+(r.collector?" / "+this.who(r.collector):""):""
   const action=r.zone?btn("openDay","Kalendarz",key):this.workEditor(r,true)
   return `<div class="historyRow"><div>${this.who(r.person)} · ${r.zone?"Opieka":"Praca"}<small>${r.day}${interval}${people}</small></div><i class="dot ${esc(r.status)}"></i>${esc(detail)}${action}</div>`
  }).join("")
  const visits=this.onlyReview?d.visits.filter(v=>["interrupted","review"].includes(v.quality)):d.visits
  return flag("onlyReview","Do sprawdzenia",this.onlyReview)+(items||"<p>Brak wpisów.</p>")+
   (visits.length?"<details><summary>Pobyty</summary>"+this.visitTable(visits)+"</details>":"")
 }
 settlement(t,key){
  if(!t)return ""
  const days=t.absences||0
  // Older reports may include an absent day's entire shift in the balance.
  const minutes=t.range_balance??(days?this.data.work
   .filter(r=>r.person===key&&r.status!=="absent")
   .reduce((sum,r)=>sum+(r.posted??r.delta??0),0):t.balance??0)
  const abs=Math.abs(minutes),hours=Math.floor(abs/60),rest=abs%60
  const duration=[hours?hours+"h":"",rest?rest+"min":""].filter(Boolean).join(" ")
  const surplus=minutes>0?`<strong class="overtime">Nadgodziny ${duration}</strong>`:""
  if(days){
   const count=days+(days===1?" dzień":" dni")
   return `Urlop <b class="minus">${count}${minutes<0?" i "+duration:""}</b>`+(surplus?"<br>"+surplus:"")
  }
  if(minutes<0)return `Do odrobienia <b class="minus">${duration}</b>`
  return surplus
 }
 listRow(k,t,child,open){
  const net=child?"Żłobek":this.settlement(t,k)
  const days=t?`${t.attended}/${t.planned} dni${t.extra?"<small>+"+t.extra+" poza planem</small>":""}`:"Bez planu"
  return `<button class="personRow line" aria-expanded="${open}" data-a="expand" data-v="${esc(k)}"><span><b>${this.who(k)}</b></span><span>${days}</span><span>${net}</span></button>`
 }
 overview(){
  const d=this.data,list=this.view==="list",level=list?"brief":this.c.level||"brief"
  const keys=Object.keys(this.names).filter(k=>(!this.person||this.person===k)&&d.totals[k])
  if(!keys.length)return "<p>Brak osób dla tego widoku.</p>"
  const result=keys.map(k=>{
   const t=d.totals[k],child=!!this.cfg.children[k]
   const note=child?"Żłobek":"Praca"
   const summary=`<span class="ratio">${t.attended}<small>/${t.planned} dni</small>${t.extra?'<small> + '+t.extra+' poza planem</small>':""}</span>`
   const open=this.expanded?.get(k)??(level!=="brief")
   const head=list?this.listRow(k,t,child,open):`<button class="personRow" aria-expanded="${open}" data-a="expand" data-v="${esc(k)}">
    <span><b>${this.who(k)}</b><small>${note}</small></span>${summary}
    <span class="net">${child?"":this.settlement(t,k)}</span>
    <i aria-hidden="true" class="arrow"></i></button>`
   if(!open)return head
   const selected=this.focusDays?.get(k)
   const rows=(child?d.care:d.work).filter(r=>r.person===k)
   const picked=rows.filter(r=>r.day===selected)
   const visible=selected?picked:rows.filter(r=>!child||!["missing","pending","off"].includes(r.status))
   const days=(label,items,kind)=>items?.length?`<div class="dates"><i class="dot ${kind}"></i>${label} <span>${items.map(x=>btn("inspect",x.slice(8)+"."+x.slice(5,7),k+"|"+x)).join("")}</span></div>`:""
   let meta=this.c.show_metrics&&t&&!child?`<div class="metrics"><span>Obecność <b>${hm(t.raw)}</b></span><span>Zaliczone <b>${hm(t.credit)}</b></span></div>`:""
   if(this.c.show_details&&t)meta+=days(child?"Nieobecności":"Urlop",t.absent_dates,"absent")+days("Krócej",t.short_dates,"short")
   if(child&&this.c.show_details){
    const last=rows.filter(r=>r.first||r.status==="declared").at(-1)
    if(last?.status==="declared"&&!last.first)meta+="<small>Ostatni pobyt · "+last.day+" · Ręczna deklaracja</small>"
    else if(last)meta+="<small>Ostatni pobyt · "+last.day+"</small><p>Przywiezienie · "+this.who(last.driver)+" "+clock(last.first)+"<br>Odbiór · "+this.who(last.collector)+" "+clock(last.last)+"</p>"
   }
   const grid=this.c.layout==="compact"&&level!=="brief"?"":this.grid(rows,k)
   let detail=this.workEditor(picked[0])
   if(!selected&&this.c.show_details&&level==="detail")detail+=this.daily(visible)
   return head+`<div class="sheet" data-person="${esc(k)}"><div class="summary"><div>${meta}</div>${grid}</div>${detail}</div>`
  }).join("")
  const past=this.period==="current_month"&&this.from.slice(0,7)<d.today.slice(0,7)
  const back=past&&!result.includes('class="months"')?`<div class="months"><b>${new Date(this.from+"T12:00Z").toLocaleString("pl-PL",{month:"long",year:"numeric"})}</b><button class="current" data-a="current">Bieżący miesiąc</button></div>`:""
  return back+'<section class="roster">'+result+"</section>"+(this.c.show_activity===true&&d.visits.length?"<details><summary>Ostatnie pobyty</summary>"+this.visitTable(d.visits.slice(-5))+"</details>":"")
 }
 grid(rows,key){
  const lookup=new Map(rows.map(r=>[r.day,r]))
  const days=this.data.days
  if(days.length>42)return "<small>Wybierz miesiąc, aby wyświetlić kalendarz.</small>"
  const month=this.from.slice(0,7),current=this.data.today.slice(0,7)
  const title=new Date(month+"-01T12:00Z").toLocaleString("pl-PL",{month:"long",year:"numeric",timeZone:"Europe/Warsaw"})
  const arrows=this.period==="current_month"?
   `<div class="months"><button data-a="prev" aria-label="Poprzedni miesiąc">‹</button><b>${title}</b><button data-a="next" aria-label="Następny miesiąc" ${month>=current?"disabled":""}>›</button></div>`:""
  const quick=this.c.quick_marks!==false&&!!(this.cfg.children[key]||Object.values(this.cfg.people[key]?.zones||{}).includes("work"))
  return '<div class="monthGrid">'+arrows+'<div class="grid">'+["Pn","Wt","Śr","Cz","Pt","So","Nd"].map(x=>"<small>"+x+"</small>").join("")+"<span></span>".repeat(days[0].weekday)+days.map(x=>{
   const r=lookup.get(x.day),preview=this.draft?.key===key+"|"+x.day?this.draft.mark:null
   const status=preview||(r?.status||"future")
   const measured=this.data.edits[key+"|"+x.day]?.mode?r?.credit:r?.raw
   const text=x.day+" · "+(status==="future"?"":dayLabel({...r,status}))+(measured?" · "+hm(measured):"")+(preview?" · Niezapisane":"")
   const cycle=quick&&r&&x.day<=this.data.today
   return `<button ${x.day>this.data.today?"disabled":""} data-a="${cycle?"cycle":"inspect"}" data-v="${esc(key)}|${x.day}" class="${status} ${preview?"preview":""} ${x.day===((["list","overview"].includes(this.view))?this.focusDays?.get(key):this.day)?"selected":""}" aria-label="${esc(text)}" title="${esc(text)}${cycle?" · Kliknij, aby zmienić oznaczenie":""}">${Number(x.day.slice(-2))}</button>`
  }).join("")+'</div></div>'
 }
 calendar(){
  const d=this.data
  return Object.keys(d.totals).map(k=>{
   const rows=[...d.work,...d.care].filter(r=>r.person===k)
   const selected=k===this.calendarKey?rows.find(r=>r.day===this.day):null
   return '<section><h3>'+this.who(k)+'</h3>'+this.grid(rows,k)+this.workEditor(selected)+'</section>'
  }).join("")||"<p>Brak osób dla tego widoku.</p>"
 }
 content(){
  switch(this.view){
   case "calendar":return this.calendar()
   case "history":return this.history()
   case "settings":return this.settings()
   default:return this.overview()
  }
 }
 settings(){
  const c=this.cfg
  let adults=Object.fromEntries(Object.keys(c.people).map(k=>[k,this.names[k]]))
  let s='<h3>Osoby i strefy</h3>'
  for(let [k,p] of [...Object.entries(c.people),["",null]]){
   let q=p||{zones:{},sources:[],active:true,schedule:["07:00-15:00","07:00-15:00","07:00-15:00","07:00-15:00","07:00-15:00","",""],tolerance:15,pause:0,period:"month",length:28,anchor:"2024-01-01",compensate:true}
   s+='<details><summary>'+(k?this.who(k):"+ Dodaj osobę")+'</summary><form id="person" data-k="'+esc(k)+'">'+sel("entity","Osoba HA",this.entities("person",q.entity?[q.entity]:[]),q.entity)+flag("active","Monitoruj",q.active)+'<details><summary>Trackery (opcjonalne)</summary>'
   for(let [e,t] of Object.entries(this.entities("device_tracker",q.sources.filter(e=>e.startsWith("device_tracker.")))))s+=flag(e,esc(t),q.sources.includes(e))
   s+="</details><hr><b>Strefy</b><hr>"
   for(let [z,t] of Object.entries(this.entities("zone",Object.keys(q.zones))))s+=sel(z,esc(t),{"":"Pomiń",...kinds},q.zones[z])
   s+='<div class="schedule" '+(Object.values(q.zones).includes("work")?"":"hidden")+'><b>Grafik pracy</b><p>Puste pole oznacza dzień wolny.</p><div class="row">'+q.schedule.map((v,i)=>inp("s"+i,["Pon","Wt","Śr","Czw","Pt","Sob","Nd"][i],v)).join("")+inp("tolerance","Tolerancja (min)",q.tolerance,"number")+"</div></div>"
   s+='<button type="submit">Zapisz osobę</button></form></details>'
  }
  for(let [k,r] of [...Object.entries(c.children),["",{parents:[],min:3,max:60,return:20,drop:"06:00-11:00",pick:"12:00-19:00"}]]){
   s+='<details><summary>'+(k?this.who(k):"+ Dodaj dziecko bez trackera")+'</summary><form id="child" data-k="'+esc(k)+'">'+inp("name","Imię",r.name)+sel("zone","Strefa opieki",this.entities("zone",r.zone?[r.zone]:[]),r.zone)+"<hr>Opiekunowie · strefa opieki zostanie przypisana automatycznie<hr>"
   for(let [id,t] of Object.entries(adults))s+=flag(id,esc(t),r.parents.includes(id))
   s+="<details><summary>Dni i godziny opieki</summary>"+["Pn","Wt","Śr","Cz","Pt","So","Nd"].map((day,i)=>flag("wd"+i,day,(r.weekdays||[0,1,2,3,4]).includes(i))).join("")+"<hr>"
   s+=inp("min","Minimum (min)",r.min,"number")+inp("max","Maksimum (min)",r.max,"number")+inp("return","Powrót (min)",r.return,"number")+inp("drop","Przyjazd od-do",r.drop)+inp("pick","Odbiór od-do",r.pick)+'</details><button type="submit">Zapisz opiekę</button></form></details>'
  }
  s+='<details class="displaySettings"><summary>Wygląd i obsługa</summary><div class="row">'+sel("theme","Motyw",themes,this.c.theme||"auto")+sel("level","Szczegółowość",levels,this.c.level||"brief")+sel("layout","Układ pulpitu",layouts,this.c.layout||"simple")+toggles(this.c)+'</div></details>'
  s+='<details><summary>Zaawansowane · 0.2.1</summary><form id="global">'+sel("retention","Retencja w miesiącach",{"0":"Bez limitu",3:3,6:6,12:12,24:24,36:36},String(c.retention))+inp("delay","Stabilizacja (s)",c.delay,"number")+inp("gap","Przerwa sygnału (min)",c.gap,"number")+'<button type="submit">Zapisz</button></form></details>'
  return s+'<details><summary>Usuwanie historii</summary><form id="purge">'+sel("target","Zakres",{"":"Wybierz",...this.names,"*":"Cała historia"},"")+inp("confirm","Wpisz USUŃ")+'<button type="submit">Usuń historię</button></form></details>'
 }
 draw(){
  let root=this.shadowRoot,displayOpen=root.querySelector(".displaySettings")?.open,scroll=root.querySelector(".panel")?.scrollTop||0
  const simple=this.c.view==="list",list=this.view==="list"
  const show=key=>this.full||(this.c[key]??!simple)
  const nav=this.full?pages:simple?{list:"Lista osób",calendar:"Kalendarz",history:"Historia"}:views
  const menu=Object.entries(nav).map(([k,v])=>btn("page",v,k)).join("")
  const title=this.c.title??"Ewidencja obecności"
  let header=this.full?'<ha-menu-button></ha-menu-button>':""
  if(this.full||(this.c.show_header??(!simple||!!this.c.title))&&String(title).trim())header+="<h2>"+esc(title)+"</h2>"
  if(show("show_refresh"))header+=btn("refresh","Odśwież")
  const chooser=this.full||(!simple&&(this.c.show_person_selector??(this.c.person==="selector"||!this.c.person)))
  let controls=chooser&&this.view!=="settings"?sel("who","Osoba",{"":"Wszyscy",...this.names},this.person):""
  if(show("show_range")&&this.view!=="settings"){
   controls+=list?inp("month","Miesiąc",this.day.slice(0,7),"month"):
    (this.period==="range"?"":inp("date","Dzień",this.day,"date"))+sel("periodSelect","Okres",{...periods,today:"Dzień",range:"Zakres"},this.period)+(this.period==="range"?inp("from","Od",this.from,"date")+inp("to","Do",this.to,"date"):"")
   if(this.view==="overview")controls+=sel("level","Widok",levels,this.c.level||"brief")
  }
  root.innerHTML=css+(this.full?'<div class="panel">':'<ha-card>')+'<main>'+
   (header?"<header>"+header+"</header>":"")+(show("show_tabs")?"<nav>"+menu+"</nav>":"")+
   (controls?'<div class="row">'+controls+"</div>":"")+'<p role="status">'+esc(this.notice)+'</p>'+this.content()+"</main>"+(this.full?"</div>":"</ha-card>")
  const main=root.querySelector("main")
  if(displayOpen&&main.querySelector(".displaySettings"))main.querySelector(".displaySettings").open=true
  const monthInput=main.querySelector("[name=month]")
  if(monthInput)monthInput.max=this.data.today.slice(0,7)
  const dateInput=main.querySelector("input[name=date]")
  if(dateInput&&["calendar","overview"].includes(this.view))dateInput.max=this.data.today
  main.toggleAttribute("data-list",list)
  main.dataset.theme=this.c.theme||"auto"
  main.dataset.layout=this.c.layout||"simple"
  if(this.full){root.querySelector(".panel").scrollTop=this.view===this.prevView?scroll:0;this.prevView=this.view;root.querySelector("ha-menu-button").hass=this.h}
  root.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.dataset.v===this.view))
  this.events?.abort();this.events=new AbortController();const opt={signal:this.events.signal}
  root.addEventListener("click",e=>{
   const b=e.target.closest("[data-a]")
   if(!b)return
   const {a,v}=b.dataset
   const run=()=>this.action(a,v)
   if(a==="cycle"||a==="saveMark"||a==="cancelMark"){
    this.writes=(this.writes||Promise.resolve()).then(run).catch(err=>this.error(err))
   }else run().catch(err=>this.error(err))
  },opt)
  root.addEventListener('change',async e=>{let t=e.target
   if(t.name==="mode"){
    t.form.querySelector("button[type=submit]").disabled=!t.value
    for(const field of t.form.querySelectorAll("[data-mode]"))field.hidden=field.disabled=field.dataset.mode!==t.value
    return
   }
   if(t.name!=="workMark"&&t.form?.classList.contains("workEdit"))return
   if(this.draft?.mark==="partial"){
    if(this.saving)return
    try{await this.clearPreview()}catch(err){this.error(err);return}
   }
   this.draft=null
   if(t.name==="workMark"&&t.value){
    const key=t.dataset.day,mark=t.value,previous=this.data.edits[key]||{}
    t.value=""
    if(this.busy||this.saving)return
    this.editing=null
    if(Object.hasOwn(corrections,mark)){
     this.editing=key;this.historyMode=mark;this.draw();return
    }
    if(previous.mode){this.draft={key,mark,previous};this.draw();return}
    const [person,day]=key.split("|")
    this.saving=true
    this.api("day",{person,day,mark,previous}).then(()=>this.fetchData()).catch(err=>this.error(err)).finally(()=>{this.saving=false})
    return
   }
   if(t.name==="onlyReview"){this.onlyReview=t.checked;this.editing=null;this.draw();return}
   if(this.full&&Object.hasOwn(preferences,t.name)){
    this.c[t.name]=t.checked
    try{localStorage.setItem("presence_ledger."+t.name,String(t.checked))}catch{}
    this.draw();return
   }
   if(t.name==="level"||(["theme","layout"].includes(t.name)&&this.full)){
    this.expanded?.clear();this.focusDays?.clear();this.c[t.name]=t.value
    try{if(this.full)localStorage.setItem("presence_ledger."+t.name,t.value)}catch{}
    this.draw();return
   }
   if(t.form?.id==="person"&&t.name.startsWith("zone."))t.form.querySelector(".schedule").hidden=![...t.form.querySelectorAll("select")].some(el=>el.name.startsWith("zone.")&&el.value==="work")
   if(t.closest("form"))return
   this.editing=null
   if(t.name==="who"){this.calendarKey=null;this.person=t.value;this.uid=null}
   this.focusDays?.clear()
   if(t.name==="month"&&t.value){if(t.value>this.data.today.slice(0,7)){t.value=this.day.slice(0,7);return}this.day=t.value+"-01";this.range("current_month")}
   if(t.name==="date"&&t.value){if(this.view==="history")this.onlyReview=false;if(t.max&&t.value>t.max){t.value=this.day;return}this.day=t.value;this.range(this.view==="history"?"today":this.period)}
   if(t.name==="periodSelect"){if(t.value==="range")this.period="range";else this.range(t.value)}
   if(["from","to"].includes(t.name)){
    const from=main.querySelector("[name=from]").value,to=main.querySelector("[name=to]").value
    if(!from||!to||from>to||Date.parse(to)-Date.parse(from)>366*86400000){this.error({message:"Wybierz prawidłowy okres do 367 dni"});return}
    this.from=from;this.to=to;this.day=from
   }
   if(this.from>this.to||Date.parse(this.to)-Date.parse(this.from)>366*86400000){this.error({message:"Wybierz prawidłowy okres do 367 dni"});return}
   this.fetchData()},opt)
  root.addEventListener('submit',e=>{e.preventDefault();this.submit(e.target).catch(err=>this.error(err))},opt)
 }
 error(e){let out=this.shadowRoot.querySelector('[role=status]');out.className="error";out.textContent=e.message||"Nie udało się zapisać";out.scrollIntoView({block:"nearest"})}
 async clearPreview(){
  const draft=this.draft
  if(draft?.mark!=="partial"||draft.previous.mode)return
  const [person,day]=draft.key.split("|")
  this.saving=true
  try{
   await this.api("day",{person,day,mark:"off",previous:draft.previous})
   this.draft=null;this.editing=null
   await this.fetchData()
  }finally{this.saving=false}
 }
 async action(a,v){
  this.notice=""
  if(this.saving)return
  if(this.draft?.mark==="partial"&&!(["cycle","editWork"].includes(a)&&this.draft.key===v))await this.clearPreview()
  if(a==="deleteVisit"||a==="deleteHome"){
   const visit=this.data.visits.find(x=>x.id===v)
   if(!visit)return
   const {person,zone,id,end}=visit,all=a==="deleteHome"
   const scope=all?"wszystkie pobyty, również poza wybranym zakresem":"pobyt od "+warsaw(visit.start).replace("T"," ")+(end?" do "+warsaw(end).replace("T"," "):" (otwarty)")
   if(!confirm("Usunąć "+scope+"?\n"+(this.names[person]||person)+" · "+this.name(zone)+" ("+zone+")\nAktywna strefa może rejestrować kolejne pobyty."))return
   this.saving=true
   try{
    await this.api(all?"purge_zone":"visit",{person,zone,id,original_end:end,delete:true,confirm:"USUŃ"})
    await this.fetchData()
   }finally{this.saving=false}
   return
  }
  if(a==="saveMark"){
   const draft=this.draft
   if(!draft||draft.key!==v||draft.mark==="partial")return
   const [person,day]=v.split("|")
   this.saving=true
   try{
    await this.api("day",{person,day,mark:draft.mark,previous:draft.previous,replace_edit:true})
    this.draft=null
    await this.fetchData()
   }finally{this.saving=false}
   return
  }
  if(!["cycle","editWork"].includes(a)||this.draft?.key!==v)this.draft=null
  if(a==="cancelMark"){this.draw();return}
  if(a==="editWork"){this.editing=v;this.draw();return}
  this.editing=null
  if(a==="cancelEdit"){this.draw();return}
  if(a==="prev"||a==="next"||a==="current"){
   if(this.busy||this.saving)return
   const month=a==="current"?this.data.today.slice(0,7):(a==="prev"?shift(this.from,-1):shift(this.to,1)).slice(0,7)
   if(month>this.data.today.slice(0,7))return
   this.day=month===this.data.today.slice(0,7)?this.data.today:month+"-01"
   this.focusDays?.clear();this.range("current_month")
   return this.fetchData()
  }
  if(a==="cycle"){
   this.saving=true
   try{
    const [person,day]=v.split("|")
    if(day<this.from||day>this.to||day>this.data.today)throw Error("Zmieniono zakres. Wybierz dzień ponownie.")
    const previous=this.data.edits[v]||{}
    const row=[...this.data.work,...this.data.care].find(r=>r.person===person&&r.day===day)
    const selected=this.view==="calendar"?this.calendarKey===person&&this.day===day:this.focusDays?.get(person)===day
    if(!row)return
    if(!row.zone&&previous.mode&&(selected||!yellow(row))){
     const next={declared:"partial",partial:"absent",absent:"off",off:"declared"}
     const mark=next[this.draft?.mark]||"declared"
     this.draft={key:v,mark,previous:this.draft?.previous||previous}
     if(this.view==="calendar"){this.day=day;this.calendarKey=person}
     else{this.focusDays??=new Map();this.focusDays.set(person,day)}
     this.draw()
     return
    }
    if(!row.zone&&yellow(row)&&!selected){
     if(this.view==="calendar"){this.day=day;this.calendarKey=person}
     else{this.focusDays??=new Map();this.focusDays.set(person,day)}
     this.draw()
     return
    }
    const next={declared:"partial",partial:"absent",absent:"off",remote:"partial",long:"partial",standard:"partial",shift:"partial",extra:"partial"}
    const mark=this.draft?.mark==="partial"||yellow(row)&&selected?"absent":next[previous.status||row.status]||"declared"
    const preview=!row.zone&&day<this.data.today&&mark==="partial"
    this.draft=preview?{key:v,mark,previous}:null
    if(!preview)await this.api("day",{person,day,mark,previous})
    if(this.view==="calendar"){this.day=day;this.calendarKey=person}
    else{this.focusDays??=new Map();this.focusDays.set(person,day)}
    if(preview)this.draw()
    else await this.fetchData()
   }finally{this.saving=false}
   return
  }
  if(a==="page"){if(v==="history")this.onlyReview=false;this.view=v;if(v==="calendar"||v==="list")this.range("current_month")}
  if(a==="openDay"){[this.calendarKey,this.day]=v.split("|");this.view="calendar";this.range("current_month")}
  if(a==="expand"){
   this.expanded??=new Map()
   const open=this.expanded.get(v)??(this.view!=="list"&&(this.c.level||"brief")!=="brief")
   this.expanded.set(v,!open)
   if(open)this.focusDays?.delete(v)
   this.draw()
   this.shadowRoot.querySelector('[data-a="expand"][data-v="'+CSS.escape(v)+'"]')?.focus({preventScroll:true})
   return
  }
  if(a==="inspect"){
   const [key,d]=v.split("|")
   if(["list","overview"].includes(this.view)){
    this.focusDays??=new Map()
    if(this.focusDays.get(key)===d)this.focusDays.delete(key)
    else this.focusDays.set(key,d)
    this.draw()
    this.shadowRoot.querySelector('[data-person="'+CSS.escape(key)+'"]')?.scrollIntoView({block:"nearest"})
    return
   }
   this.day=d;this.calendarKey=key;this.draw();return
  }
  await this.fetchData()
 }
 async submit(f){
  const a={}, k=f.dataset.k, c=JSON.parse(JSON.stringify(this.cfg))
  for(const t of f.querySelectorAll("input[name],select[name]")){
   if(t.disabled)continue
   a[t.name]=t.type==="checkbox"?t.checked:t.type==="number"?(t.value===""?null:Number(t.value)):t.value
  }
  if(f.classList.contains("workEdit")){
   const [person,day]=k.split("|")
   if(this.data.work_edit_api!==1)throw Error("Serwer nie obsługuje korekt tej karty. Zaktualizuj cały katalog presence_ledger do wersji 0.2.3, uruchom ponownie Home Assistant i odśwież stronę.")
   a.mode=a.workMark||a.mode
   const args={person,day,mode:a.mode,previous:this.data.edits[k]||{}}
   if(!a.mode)throw Error("Wybierz powód korekty.")
   if(a.mode==="hours"){
    if(!a.start||!a.end||a.start===a.end)throw Error("Podaj różne godziny rozpoczęcia i zakończenia.")
    args.hours=a.start+"-"+a.end
   }else if(a.mode==="overtime"){
    const [h,m]=(a.duration||"").split(":").map(Number)
    args.minutes=h*60+m
    if(!args.minutes)throw Error("Podaj czas nadgodzin.")
   }
   if(this.saving)return
   this.saving=true
   try{await this.api("work_edit",args)}finally{this.saving=false}
   this.editing=null
   this.draft=null
   return this.fetchData()
  }
  else if(f.id==="purge"){if(!a.target||a.confirm!=="USUŃ"||!confirm("Trwale usunąć historię wybranego zakresu?"))return;await this.api("purge",{person:a.target,confirm:a.confirm})}
  else{
   if(f.id==="global"){if(+a.retention&&(!c.retention||+a.retention<c.retention)&&!confirm("Starsze dane zostaną usunięte przy kolejnym czyszczeniu. Czy kontynuować?"))return;Object.assign(c,a,{retention:Number(a.retention)})}
   if(f.id==="person"){
    if(!a.entity)throw Error("Wybierz osobę z Home Assistant.")
    if(Object.entries(c.people).some(([id,p])=>id!==k&&(id===a.entity||p.entity===a.entity)))throw Error("Ta osoba jest już dodana. Rozwiń jej profil powyżej i zmień strefy.")
    let p={zones:{},sources:[],schedule:[],pause:0,period:"month",length:28,anchor:"2024-01-01",compensate:true,carry:false,count_absence:true,approve:false}
    for(let [n,v] of Object.entries(a)){if(n.startsWith("zone.")){if(v)p.zones[n]=v}
     else if(n.startsWith("device_tracker.")){if(v)p.sources.push(n)}
     else if(/^s[0-6]$/.test(n))p.schedule.push(v.trim())
     else p[n]=v}
    if(!Object.keys(p.zones).length)throw Error("Wybierz strefę pracy lub opieki.")
    if(!p.sources.length)p.sources=[p.entity]
    c.people[k||p.entity]=p
   }
   if(f.id==="child"){a.weekdays=[];for(let i=0;i<7;i++){if(a["wd"+i])a.weekdays.push(i);delete a["wd"+i]}a.parents=[];for(let n of Object.keys(c.people)){if(a[n])a.parents.push(n);delete a[n]}
    if(!a.parents.length||!a.zone)throw Error("Wybierz strefę i opiekuna.")
    for(const id of a.parents){
     if(c.people[id].zones[a.zone]==="work")throw Error(this.names[id]+" ma w tej strefie pracę. Wybierz inną strefę.")
     c.people[id].zones[a.zone]="care"
    }
    c.children[k||"child."+Array.from(crypto.getRandomValues(new Uint32Array(3))).join("_")]=a}
   try{await this.api("settings",{previous:this.cfg,config:c})}
   catch(err){
    if(!/method not implemented/i.test(String(err?.message||err)))throw err
    throw Error("Serwer nie potwierdził zapisu. Odśwież panel i sprawdź ustawienia. Możesz też użyć opcji Konfiguruj w integracji HA.")
   }
  }
  this.notice="Zapisano";await this.fetchData()
 }
}
class LedgerPanel extends LedgerCard{
 constructor(){
  super();this.full=true
  try{for(const k of Object.keys(preferences)){
   const v=localStorage.getItem("presence_ledger."+k)
   if(v!==null)this.c[k]=v==="true"
  }}catch{}
  try{for(let k of ["theme","layout","level"])this.c[k]=localStorage.getItem("presence_ledger."+k)||""}catch{}
 }
}
for(let [name,component] of [["presence-ledger-editor",Editor],["presence-ledger-card",LedgerCard],["presence-ledger-panel",LedgerPanel]])if(!customElements.get(name))customElements.define(name,component)
window.customCards=window.customCards||[]
if(!window.customCards.some(x=>x.type==="presence-ledger-card"))window.customCards.push({type:"presence-ledger-card",name:"HA Presence Ledger",description:"Obecność, praca i opieka",preview:true})
