// Local web components. All business rules and durations come from the server.
const views={overview:"Pulpit",calendar:"Kalendarz",timeline:"Oś czasu",report:"Raport",family:"Rodzina",review:"Do sprawdzenia"}
const pages={...views,history:"Historia",work:"Praca",care:"Opieka",edit:"Korekty",settings:"Ustawienia",csv:"Eksport"}
const labels={standard:"Zgodnie z planem",shift:"Przesunięcie",short:"Krótszy",long:"Dłuższy",off:"Wolne",holiday:"Święto",leave:"Urlop",sick:"Chorobowe",other:"Inne",absent:"Nieobecność",missing:"Brak danych",review:"Do sprawdzenia",incomplete:"Niekompletny",complete:"Potwierdzony",manual:"Ręczny",inferred:"Wnioskowany",interrupted:"Przerwany",open:"W toku",care:"Opieka",work:"Praca"}
const kinds={other:"Zwykły pobyt (np. Dom)",work:"Praca",care:"Opieka"}
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))
const options=(o,v)=>Object.entries(o).map(([k,t])=>`<option value="${esc(k)}" ${(Array.isArray(v)?v.includes(k):v===k)?"selected":""}>${esc(t)}</option>`).join("")
const sel=(n,t,o,v,m=false)=>`<label>${t}<select name="${n}" ${m?"multiple":""}>${options(o,v)}</select></label>`
const inp=(n,t,v="",type="text")=>`<label>${t}<input name="${n}" type="${type}" ${type==="datetime-local"?'step="1"':""} value="${esc(v)}"></label>`
const timestamp=(n,t,value)=>{
 let wall=value?warsaw(value):""
 let off=value?(Date.parse(wall+"Z")/1000-value)/3600:null
 let ambiguous=wall&&[value-3600,value+3600].some(v=>warsaw(v)===wall)
 return inp(n,t,wall,"datetime-local")+sel(n+"Offset","Czas przy zmianie zegara",{"":"Automatycznie","+02:00":"Letni (+02)","+01:00":"Zimowy (+01)"},ambiguous?(off===2?"+02:00":"+01:00"):"")
}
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
  this.shadowRoot.innerHTML=css+"<form>"+sel("person","Osoba",people,c.person||"selector")+sel("view","Widok",views,c.view||"overview")+sel("period","Okres",periods,c.period||"current_month")+flag("show_person_selector","Pokaż wybór osoby",c.show_person_selector??(c.person==="selector"))+flag("show_tabs","Przełączanie widoków",c.show_tabs!==false)+flag("show_activity","Ostatnia aktywność",c.show_activity!==false)+flag("show_chart","Wykres raportu",c.show_chart!==false)+"</form>"
  this.events?.abort();this.events=new AbortController()
  this.shadowRoot.addEventListener('change',e=>{let t=e.target;this.c={...this.c,[t.name]:t.type==="checkbox"?t.checked:t.value}
   if(t.name==="person")this.c.show_person_selector=t.value==="selector"
   this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:this.c},bubbles:true,composed:true}))},{signal:this.events.signal})
 }
}
class LedgerCard extends HTMLElement{
 static getConfigElement(){return document.createElement("presence-ledger-editor")}
 static getStubConfig(){return {person:"selector",view:"overview",period:"current_month"}}
 constructor(){super();this.attachShadow({mode:"open"});this.c={};this.view="overview";this.person="";this.day=warsaw().slice(0,10);this.range("current_month")}
 getCardSize(){return 6}
 setConfig(c){this.c=c;this.view=c.view||"overview";this.person=["all","selector",undefined].includes(c.person)?"":c.person;this.range(c.view==="family"?"today":c.period);this.fetchData()}
 set hass(h){this.h=h;if(!this.data&&!this.busy)this.fetchData()}
 connectedCallback(){this.fetchData();this.timer=setInterval(()=>{if(!["edit","settings","csv"].includes(this.view)&&!this.shadowRoot.activeElement){let today=warsaw().slice(0,10);if(this.data?.today!==today&&this.day===this.data?.today){this.day=today;this.range(this.period)}this.fetchData()}},60000)}
 disconnectedCallback(){clearInterval(this.timer)}
 range(p="current_month"){
  this.period=p;let d=new Date(this.day)
  this.from=this.to=this.day
  if(p==="current_week"){this.from=shift(this.day,-((d.getUTCDay()+6)%7));this.to=shift(this.from,6)}
  if(p==="current_month"){this.from=this.day.slice(0,8)+"01";this.to=dateStr(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)))}
 }
 api(op,args){return this.h.callWS({type:"presence_ledger/request",op,args})}
 args(){return {from:this.from,to:this.to,person:this.person,zone:this.view==="history"?this.zone:"",kind:this.view==="history"?this.kind:""}}
 async fetchData(){
  if(!this.h||!this.isConnected)return
  const token=this.busy=Symbol()
  try{let r=await this.api("read",this.args());if(this.busy!==token)return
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
 status(k){return `<i class="dot ${esc(k)}"></i>${esc(labels[k]||k)}`}
 visitTable(rows){return this.table("Osoba|Strefa|Wejście|Wyjście|Stan|Źródło|Notatka|",rows.slice().reverse().map(v=>[this.who(v.person),esc(this.name(v.zone)),warsaw(v.start).replace("T"," "),v.end?warsaw(v.end).replace("T"," "):"—",this.status(v.quality),esc(v.source),esc(v.note),this.full?btn("visit","Edytuj",v.id):""]))}
 daily(rows){return this.table("Data|Osoba|Plan / opieka|Od – do|Obecność|Zaliczone|Przesunięcie|Odchylenie|Saldo|Stan|Powód|",rows.map(r=>[r.day,this.who(r.person),r.zone?this.who(r.driver)+" → "+this.who(r.collector):esc(r.plan),clock(r.first)+" – "+clock(r.last),hm(r.raw),hm(r.credit),hm(r.shift),hm(r.delta),hm(r.balance),this.status(r.status)+(r.manual?" · ręcznie":"")+(r.review?" ⚑":""),esc(r.note),this.full?btn("day","Korekta",r.person+"|"+r.day):""]))}
 zoneSummary(){
  const rows=this.data.zone_totals||[]
  if(!rows.length)return ""
  return "<h3>Czas w strefach · "+esc(this.from)+" – "+esc(this.to)+"</h3>"+this.table("Osoba|Strefa|Łącznie (h:mm)|W tym teraz|Pobyty|Do sprawdzenia",rows.map(r=>[
   this.who(r.person),esc(this.name(r.zone)),r.count?hm(r.minutes):"—",r.active?hm(r.current):"—",r.count,r.uncertain
  ]))+"<small>Łącznie z trwającym pobytem w wybranym okresie. Niepewne pobyty pominięto.</small>"
 }
 overview(){
  let d=this.data,s=""
  for(const [k,t] of Object.entries(d.totals)){
   let child=this.cfg.children[k]
   let tiles=child?{"Dni opieki":t.days,"Pobyt":hm(t.raw)}:{"Dni z pobytem":t.days,"Obecność":hm(t.raw),"Zaliczone":hm(t.credit),"Odchylenie":hm(t.delta),"Saldo okresu":t.balance==null?hm(t.plus)+" / "+hm(t.minus):hm(t.balance),"Nieobecności":t.absences}
   s+=`<h3>${this.who(k)}</h3><div class="tiles">${Object.entries(tiles).map(([l,x])=>'<div class="tile"><small>'+l+'</small><b>'+x+'</b></div>').join("")}</div>`
   if(t.period)s+="<small>Bilans od "+t.period+" · do sprawdzenia "+t.review+"</small>"
  }
  return this.zoneSummary()+s+"<h3>Trwające pobyty</h3>"+this.visitTable(d.active)+(this.c.show_activity===false?"":"<h3>Ostatnie pobyty</h3>"+this.visitTable(d.visits.slice(-5)))
 }
 calendar(){
  let d=this.data,rows=[...d.work,...d.care]
  return '<section><div class="grid">'+["Pn","Wt","Śr","Cz","Pt","So","Nd"].map(x=>"<b>"+x+"</b>").join("")+"<span></span>".repeat(d.days[0].weekday)+d.days.map(x=>`<button data-a="date" data-v="${x.day}" class="${x.day===this.day?"on":""}">${x.day.slice(-2)}<br>${rows.filter(r=>r.day===x.day).map(r=>`<i class="dot ${r.status}" title="${this.who(r.person)} · ${labels[r.status]}"></i>`).join("")}</button>`).join("")+'</div><small>'+[...new Set(rows.map(r=>r.status))].map(k=>this.status(k)).join(" · ")+'</small></section>'+this.details()
 }
 details(){let d=this.data,x=d.days.find(r=>r.day===this.day);if(!x)return "Wybierz dzień"
  return "<h3>"+this.day+"</h3>"+this.daily([...d.work,...d.care].filter(r=>r.day===this.day))+this.visitTable(d.visits.filter(v=>v.start<x.end&&(v.end|| (v.quality==="interrupted"?v.start:d.now))>=x.start))}
 timeline(){
  let d=this.data,x=d.days.find(r=>r.day===this.day);if(!x)return "Wybierz dzień"
  let bars=[...d.visits,...d.care.filter(r=>r.first&&r.last).map(r=>({...r,start:r.first,end:r.last}))]
  return '<section>00:00 ··· 06:00 ··· 12:00 ··· 18:00 ··· 24:00'+bars.filter(v=>v.start<x.end&&(v.end||d.now)>x.start&&v.quality!=="interrupted").map(v=>{
    let a=Math.max(x.start,v.start),b=Math.min(x.end,v.end||d.now)
    return `<p>${this.who(v.person)} · ${esc(this.name(v.zone))} · ${clock(v.start)} – ${clock(v.end)}</p><div class="track"><i style="left:${100*(a-x.start)/(x.end-x.start)}%;width:${100*(b-a)/(x.end-x.start)}%"></i></div>`
   }).join("")+"</section>"+this.details()
 }
 content(){
  let d=this.data
  switch(this.view){
   case "overview":return this.overview()
   case "calendar":return this.calendar()
   case "timeline":return this.timeline()
   case "history":return sel("zone","Strefa",{"":"Wszystkie",...this.entities("zone",d.visits.map(v=>v.zone))},this.zone)+sel("kind","Typ",{"":"Wszystkie",...kinds},this.kind)+this.zoneSummary()+this.visitTable(d.visits)
   case "family":return Object.entries(this.cfg.people).filter(([k])=>!this.person||this.person===k).map(([k,p])=>"<section><b>"+this.who(k)+"</b> · "+(p.active?p.sources.map(s=>esc(({home:"Dom",not_home:"Poza strefą"})[d.states[s]]||d.states[s]||"Brak danych")).join(" / "):"Wyłączono")+"</section>").join("")+"<h3>Opieka</h3>"+this.daily(d.care.filter(r=>r.day===this.day)) + this.details()
   case "review":return "<h3>Niepewne pobyty</h3>"+this.visitTable(d.visits.filter(v=>["interrupted","review"].includes(v.quality)))+"<h3>Dni wymagające uwagi</h3>"+this.daily([...d.work,...d.care].filter(r=>r.review||["review","incomplete"].includes(r.status)))
   case "report":return this.overview()+(this.c.show_chart===false?"":"<h3>Obecność dzienna</h3>"+[...d.work,...d.care].filter(r=>r.raw).map(r=>`<p>${r.day} · ${this.who(r.person)} · ${hm(r.raw)}</p><div class="bar" style="width:${Math.min(100,r.raw/14.4)}%"></div>`).join(""))+this.daily([...d.work,...d.care])+this.exports()
   case "work":return btn("page","Harmonogramy","settings")+this.daily(d.work)
   case "care":return btn("page","Reguły opieki","settings")+this.daily(d.care)
   case "settings":return this.settings()
   case "edit":return this.edit()
   case "csv":return this.exports()
  }
  return "Wybierz widok"
 }
 exports(){return "<section><h3>CSV · wybrany okres i osoba</h3><div class='row'>"+btn("csv","Pobyty","visits")+btn("csv","Praca","work")+btn("csv","Opieka","care")+"</div></section>"}
 edit(){
  let d=this.data,k=this.person
  if(!k)return "<section>Wybierz osobę z listy u góry.</section>"
  let child=this.cfg.children[k],p=this.cfg.people[k],v=d.visits.find(x=>x.id===this.uid)||{},r=d.edits[k+"|"+this.day]||{},care=d.care.find(x=>x.day===this.day)||{}

  let submit='<button type="submit">Zapisz korektę</button>'
  let fields=child?sel("status","Stan",{manual:"Pobyt",absent:"Nieobecność"},r.status)+timestamp("first","Przyjazd",care.first)+timestamp("last","Odbiór",care.last)+["driver","collector"].map(n=>sel(n,n==="driver"?"Przywiózł":"Odebrał",Object.fromEntries(Object.keys(this.cfg.people).map(i=>[i,this.names[i]])),care[n])).join(""):
    sel("status","Klasyfikacja",{"":"Automatyczna",...Object.fromEntries("standard shift short long absent off holiday leave sick other review".split(" ").map(i=>[i,labels[i]]))},r.status)+inp("plan","Wyjątek np. 09:00-17:00",r.plan)+inp("credit","Zaliczone minuty (opcjonalnie)",r.credit??"","number")+flag("approved","Zatwierdzono",r.approved)
  let s='<section><h3>'+this.who(k)+" · "+this.day+'</h3><form id="day">'+fields+inp("note","Powód",r.note)+submit+(r.note?btn("reset","Cofnij wyjątek"):"")+"</form></section>"
  if(child)return s
  return s+'<section><h3>'+(v.id?"Edycja pobytu":"Nowy pobyt")+'</h3><form id="visit">'+sel("zone","Strefa",this.entitiesOnly([...new Set([...Object.keys(p.zones),...(v.zone?[v.zone]:[])])]),v.zone)+timestamp("start","Wejście",v.start)+timestamp("end","Wyjście",v.end)+inp("note","Powód",v.note)+submit+(v.id?btn("delete","Usuń pobyt")+btn("new","Nowy"):"")+'</form></section>'+this.visitTable(d.visits)
 }
 entitiesOnly(keys){return Object.fromEntries(keys.map(k=>[k,this.name(k)]))}
 settings(){
  const c=this.cfg
  let adults=Object.fromEntries(Object.keys(c.people).map(k=>[k,this.names[k]]))
  let s='<section><b>Osoby i strefy · 0.1.1</b><p>Rozwiń osobę, aby zmienić strefy, lub wybierz „Dodaj osobę”. Przy Dom wybierz „Zwykły pobyt” i zapisz osobę.</p><form id="global">'+sel("retention","Retencja w miesiącach",{"0":"Bez limitu",3:3,6:6,12:12,24:24,36:36},String(c.retention))+inp("delay","Stabilizacja (s)",c.delay,"number")+inp("gap","Przerwa sygnału (min)",c.gap,"number")+'<button type="submit">Zapisz</button></form></section>'
  for(let [k,p] of [...Object.entries(c.people),["",null]]){
   let q=p||{zones:{},sources:[],active:true,schedule:["","","","","","",""],tolerance:15,pause:0,period:"month",length:28,anchor:"2024-01-01",compensate:true}
   s+='<details><summary>'+(k?this.who(k):"+ Dodaj osobę")+'</summary><form id="person" data-k="'+esc(k)+'">'+sel("entity","Osoba HA",this.entities("person",q.entity?[q.entity]:[]),q.entity)+flag("active","Monitoruj",q.active)+'<hr><b>Trackery · puste oznacza encję osoby</b><hr>'
   for(let [e,t] of Object.entries(this.entities("device_tracker",q.sources.filter(e=>e.startsWith("device_tracker.")))))s+=flag(e,esc(t),q.sources.includes(e))
   s+="<hr><b>Strefy</b><hr>"
   for(let [z,t] of Object.entries(this.entities("zone",Object.keys(q.zones))))s+=sel(z,esc(t),{"":"Pomiń",...kinds},q.zones[z])
   s+="<hr><b>Grafik · 07:00-15:00 lub puste</b><hr>"+q.schedule.map((v,i)=>inp("s"+i,["Pon","Wt","Śr","Czw","Pt","Sob","Nd"][i],v)).join("")+"<hr>"
   s+=inp("tolerance","Tolerancja ± min",q.tolerance,"number")+inp("pause","Przerwa niepłatna (min)",q.pause,"number")+sel("period","Bilans",{week:"Tydzień",month:"Miesiąc",custom:"Własny"},q.period)+inp("length","Własny okres (dni)",q.length,"number")+inp("anchor","Początek okresu",q.anchor,"date")
   for(let [n,t] of Object.entries({compensate:"Kompensuj saldo",carry:"Przenoś saldo",count_absence:"Wliczaj nieobecność do salda",approve:"Wymagaj zatwierdzenia"}))s+=flag(n,t,q[n])
   s+='<button type="submit">Zapisz osobę</button></form></details>'
  }
  for(let [k,r] of [...Object.entries(c.children),["",{parents:[],min:3,max:60,return:20,drop:"06:00-11:00",pick:"12:00-19:00"}]]){
   s+='<details><summary>'+(k?this.who(k):"+ Dodaj dziecko bez trackera")+'</summary><form id="child" data-k="'+esc(k)+'">'+inp("name","Imię",r.name)+sel("zone","Strefa opieki",this.entities("zone",r.zone?[r.zone]:[]),r.zone)+"<hr>Opiekunowie z przypisaną strefą typu Opieka<hr>"
   for(let [id,t] of Object.entries(adults))s+=flag(id,esc(t),r.parents.includes(id))
   s+=inp("min","Minimum (min)",r.min,"number")+inp("max","Maksimum (min)",r.max,"number")+inp("return","Powrót (min)",r.return,"number")+inp("drop","Przyjazd od-do",r.drop)+inp("pick","Odbiór od-do",r.pick)+'<button type="submit">Zapisz opiekę</button></form></details>'
  }
  return s+'<details><summary>Usuwanie historii</summary><form id="purge">'+sel("target","Zakres",{"":"Wybierz",...this.names,"*":"Cała historia"},"")+inp("confirm","Wpisz USUŃ")+'<button type="submit">Usuń historię</button></form></details>'
 }
 draw(){
  let root=this.shadowRoot,scroll=root.querySelector(".panel")?.scrollTop||0
  let nav=this.full?pages:views
  let menu=Object.entries(nav).map(([k,v])=>btn("page",v,k)).join("")
  let chooser=this.full||(this.c.show_person_selector??(this.c.person==="selector"||!this.c.person))
  root.innerHTML=css+(this.full?'<div class="panel">':'<ha-card>')+'<main><header>'+(this.full?'<ha-menu-button></ha-menu-button>':'')+'<h2>Ewidencja obecności</h2><small>Szacunki · Warszawa</small>'+btn("refresh","Odśwież")+'</header>'+(this.full||this.c.show_tabs!==false?"<nav>"+menu+"</nav>":"")+'<div class="row">'+(chooser?sel("who","Osoba",{"":"Wszyscy",...this.names},this.person):"")+inp("date","Dzień",this.day,"date")+sel("periodSelect","Okres",{...periods,range:"Zakres"},this.period)+(this.period==="range"?inp("from","Od",this.from,"date")+inp("to","Do",this.to,"date"):"")+'</div><p role="status">'+esc(this.notice)+'</p>'+this.content()+"</main>"+(this.full?"</div>":"</ha-card>")
  if(this.full){root.querySelector(".panel").scrollTop=this.view===this.prevView?scroll:0;this.prevView=this.view;root.querySelector("ha-menu-button").hass=this.h}
  root.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.dataset.v===this.view))
  this.events?.abort();this.events=new AbortController();const opt={signal:this.events.signal}
  root.addEventListener('click',e=>{let b=e.target.closest("[data-a]");if(b)this.action(b.dataset.a,b.dataset.v).catch(err=>this.error(err))},opt)
  root.addEventListener('change',e=>{let t=e.target;if(t.closest("form"))return
   if(t.name==="who"){this.person=t.value;this.uid=null}
   if(t.name==="date"&&t.value){this.uid=null;this.day=t.value;this.range(this.period==="range"?"current_month":this.period)}
   if(t.name==="periodSelect"){if(t.value==="range")this.period="range";else this.range(t.value)}
   if(["from","to","zone","kind"].includes(t.name))this[t.name]=t.value
   if(this.from>this.to||Date.parse(this.to)-Date.parse(this.from)>366*86400000){this.error({message:"Wybierz prawidłowy okres do 367 dni"});return}
   this.fetchData()},opt)
  root.addEventListener('submit',e=>{e.preventDefault();this.submit(e.target).catch(err=>this.error(err))},opt)
 }
 error(e){let out=this.shadowRoot.querySelector('[role=status]');out.className="error";out.textContent=e.message||"Nie udało się zapisać";out.scrollIntoView({block:"nearest"})}
 async action(a,v){
  this.notice=""
  if(a==="csv"){
   let csv=await this.api("csv",{...this.args(),table:v}),link=document.createElement("a")
   link.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));link.download="ewidencja-"+v+"-"+this.from+".csv";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);return
  }
  if(a==="page"){if(this.view==="family"&&v!=="family")this.range(this.c.period);this.view=v;this.uid=null;if(v==="family"){this.day=warsaw().slice(0,10);this.range("today")}if(v==="calendar")this.range("current_month")}
  if(a==="date"){this.day=v;this.draw();return}
  if(a==="visit"){let r=this.data.visits.find(x=>x.id===v)||this.data.active.find(x=>x.id===v);this.person=r.person;this.day=warsaw(r.start).slice(0,10);this.range("current_month");this.uid=v;this.view="edit"}
  if(a==="day"){[this.person,this.day]=v.split("|");this.uid=null;this.view="edit"}
  if(a==="new")this.uid=null
  if(a==="delete"&&confirm("Usunąć wybrany pobyt?")){await this.api("visit",{person:this.person,id:this.uid,original_end:this.data.visits.find(x=>x.id===this.uid).end,delete:true,confirm:"USUŃ"});this.uid=null}
  if(a==="reset"&&confirm("Cofnąć korektę dnia?"))await this.api("day",{person:this.person,day:this.day,reset:true})
  await this.fetchData()
 }
 async submit(f){
  const a={}, k=f.dataset.k, c=JSON.parse(JSON.stringify(this.cfg))
  for(const t of f.querySelectorAll("input[name],select[name]")){
   if(t.disabled)continue
   a[t.name]=t.type==="checkbox"?t.checked:t.type==="number"?(t.value===""?null:Number(t.value)):t.value
  }
  for(let n of ["start","end","first","last"])if(a[n]&&a[n+"Offset"])a[n]+=a[n+"Offset"]
  if(f.id==="day")await this.api("day",{...a,person:this.person,day:this.day})
  else if(f.id==="visit"){await this.api("visit",{...a,id:this.uid,original_end:this.data.visits.find(x=>x.id===this.uid)?.end,person:this.person});this.uid=null}
  else if(f.id==="purge"){if(!a.target||a.confirm!=="USUŃ"||!confirm("Trwale usunąć historię wybranego zakresu?"))return;await this.api("purge",{person:a.target,confirm:a.confirm})}
  else{
   if(f.id==="global"){if(+a.retention&&(!c.retention||+a.retention<c.retention)&&!confirm("Starsze dane zostaną usunięte przy kolejnym czyszczeniu. Czy wykonano eksport?"))return;Object.assign(c,a,{retention:Number(a.retention)})}
   if(f.id==="person"){
    if(!a.entity)throw Error("Wybierz osobę z Home Assistant.")
    if(Object.entries(c.people).some(([id,p])=>id!==k&&(id===a.entity||p.entity===a.entity)))throw Error("Ta osoba jest już dodana. Rozwiń jej profil powyżej i zmień strefy.")
    let p={zones:{},sources:[],schedule:[]}
    for(let [n,v] of Object.entries(a)){if(n.startsWith("zone.")){if(v)p.zones[n]=v}
     else if(n.startsWith("device_tracker.")){if(v)p.sources.push(n)}
     else if(/^s[0-6]$/.test(n))p.schedule.push(v.trim())
     else p[n]=v}
    if(!Object.keys(p.zones).length)throw Error("Wybierz przynajmniej jedną strefę. Dla domu wybierz Zwykły pobyt.")
    if(!p.sources.length)p.sources=[p.entity]
    c.people[k||p.entity]=p
   }
   if(f.id==="child"){a.parents=[];for(let n of Object.keys(c.people)){if(a[n])a.parents.push(n);delete a[n]}c.children[k||"child."+Array.from(crypto.getRandomValues(new Uint32Array(3))).join("_")]=a}
   try{await this.api("settings",{previous:this.cfg,config:c})}
   catch(err){
    if(!/method not implemented/i.test(String(err?.message||err)))throw err
    throw Error("Serwer nie potwierdził zapisu. Odśwież panel i sprawdź ustawienia. Możesz też użyć opcji Konfiguruj w integracji HA.")
   }
  }
  this.notice="Zapisano";await this.fetchData()
 }
}
class LedgerPanel extends LedgerCard{constructor(){super();this.full=true}}
for(let [name,component] of [["presence-ledger-editor",Editor],["presence-ledger-card",LedgerCard],["presence-ledger-panel",LedgerPanel]])if(!customElements.get(name))customElements.define(name,component)
window.customCards=window.customCards||[]
if(!window.customCards.some(x=>x.type==="presence-ledger-card"))window.customCards.push({type:"presence-ledger-card",name:"HA Presence Ledger",description:"Obecność, praca i opieka",preview:true})
