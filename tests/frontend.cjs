// Headless contract test: real report, simulated HA host.
const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const path=require("node:path")
const data=JSON.parse(require("fs").readFileSync(process.argv[2],"utf8").replace(/^\uFEFF/,""))
;(async()=>{
 const b=await chromium.launch(process.env.LEDGER_EDGE?{channel:"msedge"}:{})
 try{
 const page=await b.newPage({viewport:{width:760,height:850}})
 page.setDefaultTimeout(4000)
 await page.clock.setFixedTime(new Date("2026-01-05T16:00:00Z"))
 const errors=[]
 page.on("pageerror",err=>errors.push(String(err)))
 await page.setContent('<body></body>')
 const source=require("fs").readFileSync(path.resolve("custom_components/presence_ledger/ledger.js"),"utf8")
 await page.route("https://ledger.test/**",route=>route.fulfill({contentType:"text/javascript",headers:{"Access-Control-Allow-Origin":"*"},body:source}))
 await page.addScriptTag({type:"module",url:"https://ledger.test/presence_ledger_assets/ledger.js?v=0.1.7"})
 await page.evaluate(()=>customElements.whenDefined("presence-ledger-card"))
 assert.equal(await page.evaluate(()=>document.createElement("presence-ledger-card").setConfig instanceof Function),true)
 await page.addScriptTag({type:"module",url:"https://ledger.test/presence_ledger_assets/ledger.js"})
 assert.equal(await page.evaluate(()=>window.customCards.filter(c=>c.type==="presence-ledger-card").length),1)
 await page.evaluate(r=>{
  window.sent=[]
  window.structuredClone=()=>{throw Error("Method not implemented.")}
  window.FormData=class {constructor(){throw Error("Method not implemented.")}}
  const host={states:{"person.demo":{attributes:{friendly_name:"Demo"}},"zone.home":{attributes:{friendly_name:"Dom"}},"person.anna":{attributes:{friendly_name:"Anna"}},"zone.praca":{attributes:{friendly_name:"Biuro"}}},callWS:async m=>{window.sent.push(m);return r}}
  for(const name of ["panel","card","editor"]){
   let el=document.createElement("presence-ledger-"+name)
   document.body.append(el)
   if(name!=="panel")el.setConfig({person:"selector"})
   el.hass=host
  }
 },data)
 const p=page.locator("presence-ledger-panel")
 const card=page.locator("presence-ledger-card")
 for(const [root,n] of [[p,12],[card,6]]){
  assert.equal(await root.locator(".personRow").count(),3)
  for(const level of ["normal","detail","brief"]){
   await root.locator("[name=level]").selectOption(level)
   assert.equal(await root.locator(".sheet").count(),level==="brief"?0:3)
   assert.equal(await root.locator(".error").count(),0)
  }
  await root.locator(".personRow").first().click()
  assert.equal(await root.locator(".sheet").count(),1)
  await root.locator(".sheet .grid button").first().click()
  assert.equal(await root.locator(".sheet table,.metrics").count(),0)
  assert.equal(await page.evaluate(()=>sent.filter(m=>m.op==="day").at(-1).args.mark),"declared")
  await root.locator(".sheet [data-a=free]").click()
  assert.equal(await page.evaluate(()=>sent.filter(m=>m.op==="day").at(-1).args.mark),"off")
  assert.equal(await root.locator(".months [data-a=next]").isVisible(),false)
  await root.locator(".months [data-a=prev]").click()
  assert.equal(await root.evaluate(el=>el.from),"2025-12-01")
  await root.locator(".personRow").first().click()
  assert.equal(await root.locator("[data-a=current]").count(),1)
  await root.locator(".personRow").first().click()
  await root.locator(".months [data-a=next]").click()
  assert.equal(await root.evaluate(el=>el.from),"2026-01-01")
  assert.equal(await root.locator(".months [data-a=next]").isVisible(),false)
  await root.locator(".personRow").last().click()
  await root.locator(".sheet").last().locator(".grid button").first().click()
  assert.equal(await root.locator(".sheet table").count(),0)
  assert.equal(await page.evaluate(()=>sent.filter(m=>m.op==="day").at(-1).args.person),"child.a")
  assert.equal(await root.locator(".sheet").count(),2)
  await root.locator(".personRow").first().click()
  await root.locator(".personRow").last().click()
  assert.equal(await root.locator(".sheet").count(),0)
  assert.equal(await root.locator(".personRow").count(),3)
  assert.equal(await root.locator("[name=who]").inputValue(),"")
  assert.equal(await root.locator("nav button").count(),2)
  const list=await root.locator("nav option").evaluateAll(opts=>opts.slice(1).map(o=>o.value))
  assert.equal(list.length,n-2)
  for(let i=0;i<n;i++){
   if(i<2)await root.locator("nav button").nth(i).click()
   else await root.locator("nav select").selectOption(list[i-2])
   assert.equal(await root.locator(".error").count(),0)
   if(i===1){assert.equal(await root.locator(".grid").first().locator("button").count(),data.days.length);await root.locator(".grid button").first().click()}
  }
 }
 await p.locator("nav select").selectOption("settings")
 for(const theme of ["night","paper","sage","auto"]){
  await p.locator("[name=theme]").selectOption(theme)
  assert.equal(await p.locator("main").getAttribute("data-theme"),theme)
 }
 await p.locator("details summary").first().click()
 await p.locator("form[data-k='person.anna'] [name=tolerance]").fill("12")
 await p.locator("form[data-k='person.anna'] button").click()
 assert.equal(await page.evaluate(()=>sent.find(m=>m.op==="settings").args.config.people["person.anna"].tolerance),12)
 await p.locator("details summary").filter({hasText:"Dodaj osobę"}).click()
 const form=p.locator("form#person[data-k='']")
 await form.locator("[name=entity]").selectOption("person.demo")
 await form.locator("[name='zone.home']").selectOption("other")
 assert.equal(await form.locator(".schedule").isVisible(),false)
 await form.locator("[name='zone.home']").selectOption("work")
 assert.equal(await form.locator(".schedule").isVisible(),true)
 await form.locator("[name='zone.home']").selectOption("other")
 await form.locator("button").click()
 const demo=await page.evaluate(()=>sent.filter(m=>m.op==="settings").at(-1).args.config.people["person.demo"])
 assert.deepEqual(demo.zones,{"zone.home":"other"})
 assert.deepEqual(demo.sources,["person.demo"])
 await p.locator("nav select").selectOption("history")
 await p.locator('[data-a=visit]').first().click()
 await p.locator("#visit [name=note]").fill("Kontrola")
 await p.locator("#visit button[type=submit]").click()
 assert.equal(await page.evaluate(()=>sent.find(m=>m.op==="visit").args.note),"Kontrola")
 await page.evaluate(()=>document.querySelector("presence-ledger-editor").addEventListener("config-changed",e=>window.changed=e.detail.config))
 await page.locator("presence-ledger-editor [name=view]").selectOption("review")
 assert.equal(await page.evaluate(()=>changed.view),"review")
 const editor=page.locator("presence-ledger-editor")
 await editor.locator("[name=view]").selectOption("list")
 await editor.locator('[name=member][value="child.a"]').uncheck()
 const selected=await page.evaluate(()=>changed)
 assert.deepEqual(selected.people,["person.anna","person.jan"])
 await page.evaluate(r=>{
  r.config.people["person.anna"].name="Anna"
  r.config.people["person.jan"].name="Wojtek"
  for(const [person,attended,posted] of [["person.anna",17,60],["person.jan",11,-120]]){
   r.totals[person]={planned:23,attended,settled:true,balance:posted}
   r.work=r.work.filter(row=>row.person!==person)
   r.work.push({...r.days[0],person,plan:"07:00-15:00",delta:posted,posted})
  }
  const el=document.querySelector("presence-ledger-card")
  el.hass={states:{},callWS:async()=>r}
  el.setConfig(changed)
 },data)
 assert.deepEqual(await card.locator(".line span").allTextContents(),["Anna","17/23 dni","Nadgodziny 1h","Wojtek","11/23 dni","Do odrobienia 2h"])
 assert.equal(await card.locator("nav,header,.row,details").count(),0)
 const expected=["Nieobecność 2 dni","Nieobecność 2 dni i 3h","Do odrobienia 3h","","Nadgodziny 1h"]
 assert.deepEqual(data.settlement_cases.map(t=>[t.absences,t.range_balance]),[[2,0],[2,-180],[0,-180],[0,0],[0,60]])
 for(const [i,t] of data.settlement_cases.entries()){
  for(const root of [card,p]){
   await root.evaluate((el,total)=>{
    el.view=el.full?"overview":"list"
    el.person="person.anna"
    el.data.totals["person.anna"]=total
    el.draw()
   },t)
   const output=root.locator(root===card?".line span:last-child":".personRow .net").first()
   assert.equal(await output.textContent(),expected[i])
   if(i===4)assert.equal(await output.locator(".overtime").evaluate(el=>getComputedStyle(el).color),"rgb(21, 101, 192)")
  }
 }
 await card.evaluate(el=>{
  const rows=el.data.work
  el.data.work=[{person:"person.anna",status:"absent",posted:-480},{person:"person.anna",status:"absent",posted:-480}]
  el.data.totals["person.anna"]={absences:2,balance:-960,planned:2,attended:0}
  el.draw()
  el.data.work=rows
  el.person=""
 })
 assert.equal(await card.locator(".line span:last-child").first().textContent(),"Nieobecność 2 dni")
 await page.setViewportSize({width:320,height:680})
 assert.equal(await card.locator("main").evaluate(el=>el.scrollWidth<=el.clientWidth),true)
 await card.locator(".line").first().click()
 assert.equal(await card.locator(".sheet").count(),1)
 await card.locator(".line").first().click()
 await editor.locator("[name=title]").fill("Praca <A>")
 await editor.locator("[name=title]").blur()
 for(const field of ["show_range","show_refresh","show_tabs","show_activity"])await editor.locator("[name="+field+"]").check()
 await card.evaluate(el=>el.setConfig(changed))
 assert.equal(await card.locator("header h2").textContent(),"Praca <A>")
 assert.equal(await card.locator("header a").count(),0)
 assert.equal(await card.locator("nav,[name=month],[data-a=refresh],details").count(),4)
 await card.locator("[name=month]").fill("2025-02")
 assert.equal(await card.evaluate(el=>el.to),"2025-02-28")
 await editor.locator("[name=show_header]").uncheck()
 await editor.locator('[name=member][value="person.jan"]').uncheck()
 await card.evaluate(el=>el.setConfig(changed))
 assert.equal(await card.locator("h2").count(),0)
 assert.equal(await card.locator(".line").count(),1)
 await card.evaluate(el=>el.setConfig({view:"list",people:[]}))
 assert.equal(await card.locator(".line").count(),0)
 await card.evaluate(el=>el.setConfig({view:"overview",person:"all",show_activity:false,show_tabs:false,show_range:false,show_header:false,show_refresh:false}))
 assert.equal(await card.locator("header,nav,details,main>.row").count(),0)
 for(const field of ["show_metrics","show_details"])assert.equal(await editor.locator("[name="+field+"]").isChecked(),false)
 await card.evaluate((el,r)=>{
  el.hass={states:{},callWS:async m=>{
   if(m.op==="read")return r
   const {mark,person,day}=m.args
   const row=r.work.find(x=>x.person===person&&x.day===day)
   row.status=mark
   r.edits[person+"|"+day]={status:mark,previous:{}}
  }}
  el.setConfig({view:"list",people:["person.anna"]})
 },data)
 await card.locator(".line").click()
 const day=card.locator(".sheet .grid button").first()
 for(const status of ["declared","partial","absent","off","declared"]){
  await day.click()
  await card.locator(".grid button."+status).first().waitFor()
  assert.equal(await card.locator(".sheet table,.metrics").count(),0)
  assert.equal(await card.locator(".grid button").last().isDisabled(),true)
 }
 assert.equal(await card.locator(".grid button.off").count(),0)
 await card.evaluate(el=>el.setConfig({view:"list",people:["person.anna"],show_metrics:true,show_details:true,quick_marks:false}))
 await card.locator(".line").click()
 await day.click()
 assert.equal(await card.locator(".sheet table").count()>0,true)
 assert.equal(await card.locator(".metrics").count(),1)
 assert.equal(await day.getAttribute("data-a"),"inspect")
 assert.equal(await card.locator("main").evaluate(el=>el.scrollWidth<=el.clientWidth),true)
 const colors=await card.evaluate(el=>{
  const statuses=["standard","declared","extra","manual","inferred","ongoing","short","partial","absent","off","pending","sick","leave","holiday"]
  el.data.work=statuses.map((status,i)=>({status,person:"person.anna",day:el.data.days[i].day}))
  el.draw()
  return Array.from(el.shadowRoot.querySelectorAll(".grid button"),b=>getComputedStyle(b).backgroundColor).slice(0,statuses.length)
 })
 assert.deepEqual(colors,[...Array(5).fill("rgb(180, 230, 198)"),...Array(3).fill("rgb(255, 225, 146)"),"rgb(255, 181, 173)",...Array(5).fill("rgba(0, 0, 0, 0)")])
 assert.deepEqual(errors,[])
 console.log("OK: 12 panel tabs, 7 card views, settings, correction and editor")
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
