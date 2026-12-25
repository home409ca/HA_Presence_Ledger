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
 const errors=[]
 page.on("pageerror",err=>errors.push(String(err)))
 await page.setContent('<body></body>')
 await page.addScriptTag({path:path.resolve("custom_components/presence_ledger/ledger.js")})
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
  assert.equal(await root.locator("nav button").count(),n)
  for(let i=0;i<n;i++){
   await root.locator("nav button").nth(i).click()
   await root.locator("nav button.on").nth(0).waitFor()
   assert.equal(await root.locator(".error").count(),0)
   if(i===1){assert.equal(await root.locator(".grid button").count(),data.days.length);await root.locator(".grid button").first().click()}
  }
 }
 await p.locator('[data-v=settings]').click()
 await p.locator("details summary").first().click()
 await p.locator("form[data-k='person.anna'] [name=tolerance]").fill("12")
 await p.locator("form[data-k='person.anna'] button").click()
 assert.equal(await page.evaluate(()=>sent.find(m=>m.op==="settings").args.config.people["person.anna"].tolerance),12)
 await p.locator("details summary").filter({hasText:"Dodaj osobę"}).click()
 const form=p.locator("form#person[data-k='']")
 await form.locator("[name=entity]").selectOption("person.demo")
 await form.locator("[name='zone.home']").selectOption("other")
 await form.locator("button").click()
 const demo=await page.evaluate(()=>sent.filter(m=>m.op==="settings").at(-1).args.config.people["person.demo"])
 assert.deepEqual(demo.zones,{"zone.home":"other"})
 assert.deepEqual(demo.sources,["person.demo"])
 await p.locator('[data-v=history]').click()
 await p.locator('[data-a=visit]').first().click()
 await p.locator("#visit [name=note]").fill("Kontrola")
 await p.locator("#visit button[type=submit]").click()
 assert.equal(await page.evaluate(()=>sent.find(m=>m.op==="visit").args.note),"Kontrola")
 await page.evaluate(()=>document.querySelector("presence-ledger-editor").addEventListener("config-changed",e=>window.changed=e.detail.config))
 await page.locator("presence-ledger-editor [name=view]").selectOption("review")
 assert.equal(await page.evaluate(()=>changed.view),"review")
 assert.deepEqual(errors,[])
 console.log("OK: 12 panel tabs, 6 card views, settings, correction and editor")
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
