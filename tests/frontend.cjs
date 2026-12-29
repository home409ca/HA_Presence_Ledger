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
 await page.addScriptTag({type:"module",url:"https://ledger.test/presence_ledger_assets/ledger.js?v=0.2.3"})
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
 for(const [root,n] of [[p,4],[card,3]]){
  assert.equal(await root.locator(".personRow").count(),2)
  for(const level of ["normal","detail","brief"]){
   await root.locator("[name=level]").selectOption(level)
   assert.equal(await root.locator(".sheet").count(),level==="brief"?0:2)
   assert.equal(await root.locator(".error").count(),0)
  }
  await root.locator(".personRow").first().click()
  assert.equal(await root.locator(".sheet").count(),1)
  await root.locator(".sheet .grid button").first().click()
  assert.equal(await root.locator(".sheet table,.metrics").count(),0)
  assert.equal(await root.locator(".sheet [data-a=editWork]").count(),1)
  assert.equal(await root.locator(".sheet [data-a=free],.sheet [data-a=declare],.sheet [data-a=undoDeclare]").count(),0)
  for(const mode of ["overtime","hours","remote"]){
   await root.locator(".sheet [data-a=editWork]").click()
   const work=root.locator(".workEdit")
   assert.deepEqual(await work.locator("select option").allTextContents(),["Inne godziny pracy","Nadgodziny","Praca zdalna"])
   await work.locator("[name=mode]").selectOption(mode)
   assert.equal(await work.locator("input:visible").count(),mode==="remote"?0:mode==="hours"?2:1)
   if(mode==="overtime")await work.locator("[name=duration]").fill("01:15")
   if(mode==="hours"){
    await work.locator("[name=start]").fill("08:00")
    await work.locator("[name=end]").fill("16:00")
   }
   await work.locator("button[type=submit]").click()
   const args=await page.evaluate(()=>sent.filter(m=>m.op==="work_edit").at(-1).args)
   assert.equal(args.mode,mode)
   if(mode==="hours")assert.equal(args.hours,"08:00-16:00")
   if(mode==="overtime")assert.equal(args.minutes,75)
   await root.locator(".sheet .grid button").first().click()
  }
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
  assert.equal(await root.locator(".personRow").count(),2)
  assert.equal(await root.locator("[name=who]").inputValue(),"")
  assert.deepEqual(await root.locator("nav button").allTextContents(),n===4?["Pulpit","Kalendarz","Historia","Ustawienia"]:["Pulpit","Kalendarz","Historia"])
  await root.locator("nav [data-v=calendar]").click()
  assert.equal(await root.locator(".grid").first().locator("button").count(),data.days.length)
  await root.locator("nav [data-v=history]").click()
  assert.equal(await root.locator("[name=onlyReview]").count(),1)
  await root.locator("[name=onlyReview]").check()
  assert.equal(await root.locator(".historyRow [data-a=editWork]").count(),0)
  await root.locator(".historyRow [name=workMark]").first().selectOption("hours")
  await root.locator("[data-a=cancelEdit]").click()
  assert.equal(await root.locator(".workEdit").count(),0)
 }
 await p.locator("nav [data-v=settings]").click()
 await p.locator(".displaySettings summary").click()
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
 await form.locator("[name='zone.home']").selectOption("care")
 assert.equal(await form.locator(".schedule").isVisible(),false)
 await form.locator("[name='zone.home']").selectOption("work")
 assert.equal(await form.locator(".schedule").isVisible(),true)
 await form.locator("[name='zone.home']").selectOption("care")
 await form.locator("button").click()
 const demo=await page.evaluate(()=>sent.filter(m=>m.op==="settings").at(-1).args.config.people["person.demo"])
 assert.deepEqual(demo.zones,{"zone.home":"care"})
 assert.deepEqual(demo.sources,["person.demo"])
 assert.equal(await form.locator("option[value=other]").count(),0)
 await p.locator("summary").filter({hasText:"Dodaj dziecko"}).click()
 const child=p.locator("form#child[data-k='']")
 await child.locator("[name=name]").fill("Test")
 await child.locator("[name=zone]").selectOption("zone.home")
 await child.locator("[name='person.anna']").check()
 await child.locator("button").click()
 const childSettings=await page.evaluate(()=>sent.filter(m=>m.op==="settings").at(-1).args.config)
 assert.equal(childSettings.people["person.anna"].zones["zone.home"],"care")
 assert.equal(Object.keys(childSettings.children).length,2)
 await page.evaluate(()=>document.querySelector("presence-ledger-editor").addEventListener("config-changed",e=>window.changed=e.detail.config))
 await page.locator("presence-ledger-editor [name=view]").selectOption("history")
 assert.equal(await page.evaluate(()=>changed.view),"history")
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
 const expected=["Urlop 2 dni","Urlop 2 dni i 3h","Do odrobienia 3h","","Nadgodziny 1h"]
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
 assert.equal(await card.locator(".line span:last-child").first().textContent(),"Urlop 2 dni")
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
  r.work[0].status="pending"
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
  assert.equal(await card.locator(".sheet [data-a=editWork]").count(),status==="partial"?1:0)
  assert.equal(await card.locator(".sheet table,.metrics").count(),0)
  assert.equal(await card.locator(".grid button").last().isDisabled(),true)
 }
 assert.equal(await card.locator(".grid button.off").count(),0)
 await card.evaluate(el=>el.setConfig({view:"list",people:["person.anna"],show_metrics:true,show_details:true,quick_marks:false}))
 await card.locator(".line").click()
 await day.click()
 assert.equal(await card.locator(".sheet table").count(),0)
 assert.equal(await card.locator(".metrics").count(),1)
 assert.equal(await day.getAttribute("data-a"),"inspect")
 assert.equal(await card.locator("main").evaluate(el=>el.scrollWidth<=el.clientWidth),true)
 const colors=await card.evaluate(el=>{
  const statuses=["standard","declared","extra","manual","inferred","ongoing","short","partial","absent","off","pending","sick","leave","holiday"]
  el.data.work=statuses.map((status,i)=>({status,person:"person.anna",day:el.data.days[i].day}))
  el.draw()
  return Array.from(el.shadowRoot.querySelectorAll(".grid button"),b=>getComputedStyle(b).backgroundColor).slice(0,statuses.length)
 })
 assert.deepEqual(colors,[...Array(2).fill("rgb(180, 230, 198)"),"rgb(163, 255, 18)",...Array(2).fill("rgb(180, 230, 198)"),...Array(3).fill("rgb(255, 225, 146)"),"rgb(255, 181, 173)",...Array(5).fill("rgba(0, 0, 0, 0)")])
 // Exercise the real Python day endpoint and SQLite, not a hardcoded response.
 const fs=require("node:fs"),os=require("node:os")
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"ledger-test-"))
 const bridge=msg=>JSON.parse(require("node:child_process").execFileSync(process.env.PYTHON||"python3",
   ["tests/day_bridge.py",path.join(temp,"ledger.sqlite")],{input:JSON.stringify(msg),encoding:"utf8"}))
 try{
  await page.exposeFunction("ledgerBridge",bridge)
  await card.evaluate(el=>{
   el.hass={states:{},callWS:window.ledgerBridge}
   el.setConfig({view:"calendar",person:"person.anna"})
  })
  const cell=card.locator('.grid button[data-v="person.anna|2026-01-05"]')
  const check=async status=>card.locator('.grid button.'+status+'[data-v="person.anna|2026-01-05"]').waitFor()
  const read=()=>bridge({op:"read",args:{from:"2026-01-05",to:"2026-01-05"}})
  await check("standard")
  await cell.click()
  await check("partial")
  assert.equal(await card.locator("[data-a=saveMark]").count(),0)
  for(const [mode,end,status,color] of [
   ["hours","16:00","shift","rgb(145, 202, 255)"],
   ["hours","15:59","short","rgb(255, 225, 146)"],
   ["hours","16:01","long","rgb(163, 255, 18)"],
   ["remote",null,"remote","rgb(211, 175, 255)"],
   ["overtime",null,"long","rgb(163, 255, 18)"]]){
   await card.locator("[data-a=editWork]").click()
   const form=card.locator(".workEdit")
   await form.locator("[name=mode]").selectOption(mode)
   if(end){
    await form.locator("[name=start]").fill("08:00")
    await form.locator("[name=end]").fill(end)
   }
   if(mode==="overtime")await form.locator("[name=duration]").fill("01:15")
   await form.locator("button[type=submit]").click()
   await form.waitFor({state:"detached"})
   await check(status)
   assert.equal(await cell.evaluate(b=>getComputedStyle(b).backgroundColor),color)
   const result=read()
   assert.equal(result.edits["person.anna|2026-01-05"].mode,mode)
   assert.equal(result.work[0].raw,480)
   assert.equal(result.visits.length,1)
  }
  await cell.click()
  await check("declared")
  await card.locator("[data-a=cancelMark]").click()
  await check("long")
  for(const status of ["declared","partial","absent","off","declared"]){
   await cell.click()
   await check(status)
   assert.equal(read().work[0].delta,75)
   assert.equal(await card.locator("[data-a=saveMark]").count(),status==="partial"?0:1)
  }
  await card.locator("[data-a=saveMark]").click()
  await card.locator("[data-a=saveMark]").waitFor({state:"detached"})
  assert.equal(read().work[0].status,"declared")
  assert.doesNotMatch(await cell.getAttribute("title"),/deklaracja/i)
  assert.equal(read().work[0].delta,0)
  await cell.click()
  await check("partial")
  await cell.click()
  await check("absent")
  assert.equal(read().work[0].status,"absent")
  assert.equal(await card.locator("[data-a=saveMark]").count(),0)
  await card.locator("nav [data-v=history]").click()
  const date=card.locator("[name=date]")
  const choose=async (field,value)=>{
   await field.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event("change",{bubbles:true}))},value)
   await page.waitForFunction(()=>{const el=document.querySelector("presence-ledger-card");return !el.busy&&!el.saving})
  }
  await card.locator("[name=onlyReview]").check()
  await choose(date,"2026-01-05")
  assert.equal(await card.locator("[name=onlyReview]").isChecked(),false)
  assert.equal(await card.locator("[name=periodSelect]").inputValue(),"today")
  assert.equal(await card.locator("tr").count(),2)
  const mark=card.locator("[name=workMark]")
  for(const [status,label] of [["declared","Byłem w pracy"],["absent","Urlop"],["off","Wolne/Święto"]]){
   await choose(mark,status)
   assert.equal(read().work[0].status,status)
   assert.ok((await card.locator(".historyRow").first().innerText()).includes(label))
  }
  assert.equal(await card.locator("[data-a=editWork]").count(),0)
  assert.deepEqual(await mark.locator("option").allTextContents(),["Zmień status","Byłem w pracy","Urlop","Wolne/Święto","Inne godziny pracy","Praca zdalna","Nadgodziny"])
  for(const [mode,count] of [["hours",2],["overtime",1],["remote",0]]){
   await choose(mark,mode)
   const form=card.locator(".workEdit")
   assert.equal(await form.locator("input:visible").count(),count)
   assert.equal(await form.locator("select").count(),1)
   if(mode==="hours")await form.locator("[name=end]").fill("14:10")
   if(mode==="overtime")await form.locator("[name=duration]").fill("01:10")
   await form.locator("button[type=submit]").click()
   await form.waitFor({state:"detached"})
   const result=read()
   assert.equal(result.edits["person.anna|2026-01-05"].mode,mode)
   assert.equal(result.work[0].credit,{hours:430,overtime:550,remote:480}[mode])
  }
  await choose(mark,"declared")
  assert.equal(read().work[0].status,"remote")
  await card.locator("[data-a=saveMark]").click()
  await card.locator("[data-a=saveMark]").waitFor({state:"detached"})
  assert.equal(read().work[0].status,"declared")
  await choose(date,"2026-01-04")
  assert.equal(await card.locator("tr").count(),4)
  assert.doesNotMatch(await card.locator("main").innerText(),/2026-01-05/)
  await choose(card.locator("[name=periodSelect]"),"range")
  await choose(card.locator("[name=to]"),"2026-01-05")
  assert.equal(await card.locator("tr").count(),5)
  await choose(card.locator("[name=from]"),"2026-01-05")
  assert.equal(await card.locator("tr").count(),2)
  await choose(card.locator("[name=from]"),"2026-01-04")
  const openVisits=()=>card.locator("details summary").filter({hasText:"Pobyty"}).click()
  await openVisits()
  page.once("dialog",d=>d.dismiss())
  await card.locator("[data-a=deleteHome]").click()
  assert.equal(await card.locator("tr").count(),5)
  page.once("dialog",d=>d.accept())
  await card.locator("[data-a=deleteVisit]").last().click()
  await card.locator("tr").nth(4).waitFor({state:"detached"})
  await openVisits()
  page.once("dialog",d=>d.accept())
  await card.locator("[data-a=deleteHome]").click()
  await card.locator("[data-a=deleteHome]").waitFor({state:"detached"})
  assert.equal(await card.locator("tr").count(),2)
  assert.equal(read().visits[0].zone,"zone.praca")
  await card.locator("nav [data-v=calendar]").click()
  const saturday=card.locator('.grid button[data-v="person.anna|2026-01-03"]')
  const saturdayEdit=()=>bridge({op:"read",args:{from:"2026-01-03",to:"2026-01-03"}}).edits["person.anna|2026-01-03"]
  const clickDay=async locator=>{
   await locator.click()
   await card.evaluate(el=>el.writes)
  }
  await clickDay(saturday)
  const prior=saturdayEdit()
  assert.equal(prior.status,"declared")
  await clickDay(saturday)
  assert.match(await saturday.getAttribute("class"),/partial preview/)
  assert.deepEqual(saturdayEdit(),prior)
  await card.locator("[data-a=editWork]").click()
  const past=card.locator(".workEdit")
  assert.equal(await past.locator("button[type=submit]").isDisabled(),true)
  await past.locator("[name=mode]").selectOption("hours")
  await past.locator("[name=start]").fill("09:00")
  await clickDay(cell)
  assert.match(await saturday.getAttribute("class"),/off/)
  assert.equal(saturdayEdit().status,"off")
  await clickDay(saturday)
  await clickDay(saturday)
  await clickDay(saturday)
  assert.equal(saturdayEdit().status,"absent")
  await clickDay(saturday)
  await clickDay(saturday)
  await clickDay(saturday)
  await card.locator("[data-a=editWork]").click()
  await past.locator("[name=mode]").selectOption("remote")
  await card.evaluate(el=>delete el.data.work_edit_api)
  await past.locator("button[type=submit]").click()
  await card.locator("[role=status]").filter({hasText:"Zaktualizuj cały katalog"}).waitFor()
  assert.equal(saturdayEdit().status,"declared")
  await card.evaluate(el=>el.data.work_edit_api=1)
  await past.locator("button[type=submit]").click()
  await past.waitFor({state:"detached"})
  assert.equal(saturdayEdit().mode,"remote")
 }finally{
  fs.rmSync(temp,{recursive:true,force:true})
 }
 assert.deepEqual(errors,[])
 console.log("OK: 4 panel tabs, 4 card views, history, yellow day edits and settings")
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
