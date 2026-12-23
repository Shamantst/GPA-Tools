/** @odoo-module **/
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { session } from "@web/session";
import { Component, xml, proxy, useState, onMounted } from "@odoo/owl";
const id="gpa_tools.internal_journal_entry";
const pub={"kty":"EC","x":"G72R-sVybbFBTZQEyPdwjMvNysBMPhviswj98BMEFNs","y":"CNeFOfKuxxZJbMpwZyEHdB33wJd4LNXiWHm19V5HhuA","crv":"P-256"};
const base="https://raw.githubusercontent.com/Shamantst/GPA-Tools/main/";
const appVersion="1.4.2";
const major=Number.parseInt(String(session.server_version_info?.[0] || session.server_version || "").replace(/^saas[-~]/,""),10);
const supported=[16,17,18,19,20];
const cashSeries=major<18?major:20;
const stateHook=typeof proxy==="function"?proxy:useState;
function compatible(p){
 return supported.includes(major) && (Array.isArray(p.series)?p.series.includes(major):p.odoo===major);
}
async function appRelease(cash=false){
 const {payload,signature}=await getFile(cash?"cash"+cashSeries+".json":"app20.json");
 const k=await crypto.subtle.importKey("jwk",pub,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},k,Uint8Array.from(atob(signature),x=>x.charCodeAt(0)),new TextEncoder().encode(payload)))throw Error("Invalid app signature");
 const p=JSON.parse(payload);
 if(p.module!==(cash?"gpa_cash_count":"gpa_tools")||!compatible(p)||!/^\d+\.\d+\.\d+$/.test(p.version)||!/^[a-f0-9]{64}$/.test(p.sha256))throw Error("Incompatible app release");
 return p;
}
const primary="internal_journal_entry";
async function getFile(file){
 const r=await fetch(base+file,{cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(18000)});
 if(!r.ok)throw Error(file+" returned "+r.status);
 return r.json();
}
async function release(entry){
 const name=entry.id;
 if(!/^[a-z][a-z0-9_]{1,49}$/.test(name)||!["local","on","off"].includes(entry.print))throw Error("Invalid catalog entry");
 const {payload,signature}=await getFile(name===primary?"gpa20.json":name+".report.json");
 const k=await crypto.subtle.importKey("jwk",pub,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},k,Uint8Array.from(atob(signature),x=>x.charCodeAt(0)),new TextEncoder().encode(payload)))throw Error("Invalid release signature");
 const p=JSON.parse(payload);
 if(!compatible(p)||p.report!==name||!/^\d+\.\d+\.\d+$/.test(p.version)||!p.arch.startsWith('<t t-name="gpa_tools.'+name+'" data-gpa-version="'+p.version+'">'))throw Error("Incompatible report");
 return {...p,title:name===primary?"Internal Journal Entry":p.title,mode:entry.print};
}
let historyLog="";
class Tools extends Component {
 static template=xml`<div class="o_action overflow-auto gpa-page"><div class="gpa-wrap" t-att-class="this.settings ? '' : 'gp-home'" t-att-aria-busy="this.s.busy ? 'true' : 'false'">
 <div class="gp-wait" role="status" t-if="this.s.busy"><span class="gp-wheel" aria-hidden="true"/><span t-out="this.s.task"/></div>
 <t t-if="this.settings">
 <div class="gp-panel gp-flex">
 <div><h3>GPA Tools · Odoo <t t-out="this.odooSeries"/></h3><span>Installed <b t-out="this.version"/> · Latest <b t-out="this.s.latestApp"/></span>
 <p class="mb-0 mt-2" t-out="this.s.appNote"/></div>
 <button class="gp-btn gp-primary" t-att-disabled="this.s.busy || !this.s.upgrade" t-on-click="this.upgrade">Update app</button>
 </div>
 <div class="mt-4"/>
 <div class="gp-flex gp-top"><div><h2>Report updates</h2></div>
 <div class="gp-buttons">
 <button class="gp-btn" t-on-click="this.check" t-att-disabled="this.s.busy"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" t-att-class="this.s.busy ? 'gp-spin' : ''" ><path d="M20 11a8 8 0 1 0-2 7 M20 5v6h-6"/></svg>Check for updates</button>
 <button class="gp-btn gp-primary" t-on-click="this.apply" t-att-disabled="this.s.busy || !this.s.ready"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M12 3v12m-5-5 5 5 5-5 M4 16v4h16v-4"/></svg>Update all</button></div></div>
 <div class="gp-status" role="status" t-att-class="this.s.failed ? 'gp-error' : this.s.ready ? 'gp-pending' : ''">
 <span t-if="this.s.failed or this.s.ready or this.s.busy" class="gp-notice">!</span><t t-else=""><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="gp-check"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6"/></svg></t>
 <strong t-out="this.s.busy ? 'Working…' : this.s.message"/>
 <span t-if="this.s.checked">Last checked <t t-out="this.s.checked"/></span></div>
 <div t-foreach="this.s.rows" t-as="row" t-key="row.report" t-if="this.s.ready" class="gp-plan">
 <span t-if="row.plan"><b t-out="row.title"/> · <t t-out="row.plan"/></span></div>
 <h2><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l3 2"/></svg> Update history</h2>
 <div class="gp-panel gp-log"><div t-if="!this.s.history" class="gp-muted">No updates recorded in this session.</div>
 <div class="gp-event" t-foreach="this.events" t-as="item" t-key="item_index">
 <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="gp-check"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6"/></svg><b t-out="item[1]"/><span t-out="item[2]"/><time t-out="item[0]"/></div></div>
 <p class="gp-foot" t-if="this.s.history">History clears when you reload Odoo.</p>
 </t>
 <t t-else="">
 <p t-if="this.s.failed" class="gp-status gp-error" role="alert" t-out="this.s.message"/>



 <div class="gp-panel gp-report">
 <div class="gp-flex"><div class="gp-title"><div class="gp-doc"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M5 12h1m12 0h1"/></svg></div>
 <div><h3>Cash Count</h3><span class="gp-muted">Accounting · IQD, USD, EUR</span></div></div>
 <button class="gp-btn gp-primary gp-add" t-on-click="this.cash" t-att-disabled="this.s.busy || this.s.cashState === 'unavailable'"><t t-out="this.s.cashState === 'existing' ? 'Open Cash Count' : 'Install Cash Count'"/></button></div>
 <div class="gp-versions" t-out="this.s.cashInfo"/>
 <div t-if="this.s.confirm === 'cash-install'" class="gp-confirm">
 <h3>Install GPA Cash Count?</h3><p>Preview for Odoo 16–20. Test in a duplicate database first. Adds cash count records, accounting menus, a sequence, automations and a PDF. It does not post journal entries.</p>
 <div class="gp-buttons"><button class="gp-btn" t-on-click="this.cancel">Cancel</button><button class="gp-btn gp-primary" t-on-click="this.installCash" t-att-disabled="this.s.busy">Install preview</button></div></div>
 </div>
 <div t-foreach="this.s.rows" t-as="row" t-key="row.report" class="gp-panel gp-report">
 <div class="gp-flex"><div t-if="row.action or row.view" class="gp-buttons">

 <button t-if="row.action or row.view" class="gp-btn gp-remove" t-on-click="() => this.ask(row.report)" t-att-disabled="this.s.busy">Delete report</button></div><div class="gp-title"><div class="gp-doc"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6M9 16h6"/></svg></div>
 <div><h3 t-out="row.title"/><span class="gp-muted">Accounting · PDF</span></div></div>
 <span t-if="row.view" class="gp-tag" t-att-class="row.bound ? 'gp-active' : ''"><span class="gp-dot"/><t t-out="row.bound ? 'In Print menu' : 'Not in Print'"/></span>
 <button t-if="!row.bound and row.mode !== 'off'" class="gp-btn gp-primary gp-add" t-on-click="() => this.add(row.report)" t-att-disabled="this.s.busy"><t t-out="row.action ? 'Add to Print' : 'Add report'"/></button>
 </div>
 <div t-if="this.s.confirm === row.report" class="gp-confirm" role="alert">
 <h3>Delete <t t-out="row.title"/>?</h3>
 <p>This permanently removes the report, its Print action and its template from this database, including local edits. Journal entries stay unchanged. You can add the GitHub version again.</p>
 <div class="gp-buttons"><button class="gp-btn" t-on-click="this.cancel" t-att-disabled="this.s.busy">Cancel</button>
 <button class="gp-btn gp-danger" t-on-click="() => this.remove(row.report)" t-att-disabled="this.s.busy">Delete permanently</button></div></div>
 <div class="gp-versions"><span>Installed version <b t-out="row.versionNow || 'Not installed'"/></span><span aria-hidden="true">·</span><span>Latest version <b t-out="row.version"/></span></div>
 <div class="gp-plan" t-if="row.plan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M3 12h17m-6-6 6 6-6 6"/></svg> <t t-out="row.plan"/></div></div>
 </t>
 </div></div>`;
 async findCash(){
  this.s.cashState="unavailable";
  try{
   const menus=await this.orm.searchRead("ir.ui.menu",[["name","=ilike","Cash Count"]],["action","complete_name"],{context:{lang:"en_US",active_test:false}});
   const apps=await this.orm.searchRead("ir.module.module",[["name","in",["gpa_cash_count","base_automation"]]],["state","name"]);
   const installed=n=>apps.some(a=>a.name===n&&a.state==="installed");
   if(menus.length===1&&menus[0].action){
    this.cashMenu=menus[0];
    this.s.cashState="existing";
    this.s.cashInfo=installed("gpa_cash_count")?"GPA Cash Count installed":"Existing Cash Count detected · No duplicate installation";
   }else if(menus.length||installed("gpa_cash_count"))this.s.cashInfo="Review existing Cash Count menus in Accounting.";
   else if(!installed("base_automation"))this.s.cashInfo="Requires Odoo Automation Rules (base_automation).";
   else{
    this.s.cashState="available";this.s.cashInfo="Preview · Test on a duplicate database first";
   }
  }catch(e){this.s.cashInfo="Cash Count unavailable. "+(e.data?.message||e.message);}
 }
 cash(){
  if(this.s.cashState==="existing"){
   const parts=String(this.cashMenu.action).split(",");
   if(parts[0]==="ir.actions.act_window"&&Number.isInteger(Number(parts[1])))this.actions.doAction(Number(parts[1]));
   else this.s.cashInfo="Open Cash Count from Accounting.";
  }else if(this.s.cashState==="available")this.ask("cash-install");
 }
 installCash(){return this.run(async()=>{
  if(this.s.confirm!=="cash-install")return;
  this.cancel();await this.findCash();
  if(this.s.cashState!=="available")return;
  const p=await appRelease(true);
  await this.installPackage(p);
 },"Verifying Cash Count…");}
 get odooSeries(){return major ? [major, session.server_version_info?.[1] || 0].join(".") : "unknown";}
 get version(){return appVersion;}
 get settings(){return false;}
 async checkApp(){
  this.s.upgrade=false;
  try{
   const p=await appRelease();
   this.s.latestApp=p.version;
   this.s.upgrade=p.version.localeCompare(appVersion,"en",{numeric:true})>0;
   this.s.appNote=this.s.upgrade?"Verified release · "+p.notes:"App is up to date.";
   this.release=p;
  }catch(e){this.s.appNote="App check failed. "+e.message;}
 }
 upgrade(){return this.run(async()=>{
  if(!this.s.upgrade)return;
  const p=await appRelease();
  if(p.sha256!==this.release.sha256||p.version!==this.release.version)throw Error("Release changed. Check again.");
  await this.installPackage(p);
 },"Verifying app update…");}
 async installPackage(p){
  const suffix=p.module==="gpa_cash_count" && major<18?"_"+major:"";
  const r=await fetch(base+p.module+suffix+".zip?v="+p.sha256,{cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(60000)});
  if(!r.ok)throw Error("Installer download failed.");
  const bytes=new Uint8Array(await r.arrayBuffer());
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(digest!==p.sha256)throw Error("Installer does not match signed release. Try again later.");
  let binary="";
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  this.s.task=p.module==="gpa_tools"?"Installing GPA Tools…":"Installing Cash Count…";
  const values={module_file:btoa(binary),force:false};
  if(major>=17)values.with_demo=false;
  const [wizard]=await this.orm.create("base.import.module",[values]);
  const result=await this.orm.call("base.import.module","import_module",[[wizard]]);
  if(major===16 && result?.type==="ir.actions.act_window"){
   const [status]=await this.orm.read("base.import.module",[wizard],["import_message"]);
   if(!status.import_message?.includes("Successfully imported module '"+p.module+"'"))throw Error(status.import_message||"Check import result in Apps.");
  }else if(result?.type!=="ir.actions.act_url")throw Error("Check the installed version after refreshing Odoo.");
  window.location.reload();
 }
 get events(){return this.s.history.split(" | ").filter(Boolean).map(x=>x.split(" · "));}
 orm=useService("orm");
 actions=useService("action");
 s=stateHook({cashState:"unavailable",cashInfo:"Checking Accounting…",latestApp:"—",appNote:"",upgrade:false,confirm:"",busy:false,task:"Loading reports…",failed:false,checked:"",rows:[],ready:false,message:"",history:historyLog});
 catalog=[];
 mountedHook=onMounted(()=>this.run(async()=>{await this.sync();}));
 async run(fn,task="Loading reports…"){
  if(this.s.busy)return;
  this.s.task=task;this.s.busy=true;this.s.failed=false;this.s.message="";
  try{await fn();}catch(e){this.s.failed=true;this.s.ready=false;this.s.message=e.data?.message||e.message||String(e);try{await this.refresh();}catch{this.s.rows=[];}}
  finally{this.s.busy=false;}
 }
 async inspect(p){
  const key="gpa_tools."+p.report;
  const [views,actions]=await Promise.all([
   this.orm.searchRead("ir.ui.view",[["key","=",key]],["arch_db"],{context:{lang:false}}),
   this.orm.searchRead("ir.actions.report",[["report_name","=",key]],["binding_model_id","model","report_type"])]);
  const [view]=views,[action]=actions;
  const version=view?.arch_db.match(/data-gpa-version="(\d+\.\d+\.\d+)"/)?.[1];
  if(view && !view.arch_db.includes('t-name="'+key+'"'))throw Error("Unexpected template name");
  if(views.length>1||actions.length>1||(view && !version)||(action && (!view||action.model!=="account.move"||action.report_type!=="qweb-pdf")))throw Error("Check conflicting records for "+key);
  const bound=!!action?.binding_model_id;
  const update=!!view && p.mode!=="off" && !!p.version && (!version||p.version.localeCompare(version,"en",{numeric:true})>0);
  const create=false;
  const bind=!!action && p.mode!=="local" && bound!==(p.mode==="on");
  const plan=[create?"Install report":update?"Replace template":"",bind?(bound?"Remove from Print":"Add to Print"):""].filter(Boolean).join(" · ");
  const info=[version||"Not installed",bound?"In Print menu":"Hidden from Print",p.version?"Latest "+p.version:"",p.mode==="local"?"Local control":"GitHub setting "+p.mode].filter(Boolean).join(" · ");
  return {...p,key,view,action,bound,versionNow:version,update,create,bind,plan,info};
 }
 async refresh(){
  this.s.rows=await Promise.all(this.catalog.map(p=>this.inspect(p)));
  for(const row of this.s.rows)await this.ownership(row,false);
  this.s.ready=this.s.rows.some(r=>r.plan);
 }
 check(){return this.run(()=>this.sync(),"Checking for updates…");}
 async sync(){
  if(!supported.includes(major))throw Error("This connector targets Odoo 16 through 20. Unsupported or unknown version.");
  if(this.settings)await this.checkApp();else await this.findCash();
  const f=await getFile("features.json");
  if(!compatible(f)||!Array.isArray(f.reports)||f.reports.length>25||new Set(f.reports.map(r=>r.id)).size!==f.reports.length)throw Error("Incompatible report catalog");
  const next=await Promise.all(f.reports.map(release));
  this.cancel();this.catalog=next;
  await this.refresh();
  this.s.checked=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});this.s.message=!this.catalog.length?"No reports in the GitHub catalog.":this.s.ready?"Review changes below. Updating templates replaces local edits.":"Installed reports are up to date.";
 }
 async setPrint(row,on){
  let binding=false;
  if(on){
   const domain=[["model","=","account.move"],["binding_model_id","!=",false]];
   if(row.report===primary)domain.push("|",["report_name","=","custom_reports.internal_journal_entry"]);
   domain.push(["name","=",row.title]);
   if((await this.orm.searchRead("ir.actions.report",domain,["name"])).length)throw Error("Another "+row.title+" is already in Print.");
   const [model]=await this.orm.searchRead("ir.model",[["model","=","account.move"]],["name"]);
   binding=model.id;
  }
  await this.orm.write("ir.actions.report",[row.action.id],{binding_model_id:binding});
 }
 async ownership(row,register){
  const refs=[];
  for(const [model,obj,name] of [["ir.ui.view",row.view,row.report],["ir.actions.report",row.action,row.report===primary?"journal_report":"action_"+row.report]]){
   if(!obj)continue;
   const domain=["|","&",["module","=","gpa_tools"],["name","=",name],"&",["model","=",model],["res_id","=",obj.id]];
   const existing=await this.orm.searchRead("ir.model.data",domain,["module","name","model","res_id"]);
   if(!existing.length && register){
    await this.orm.create("ir.model.data",[{module:"gpa_tools",name,model,res_id:obj.id,noupdate:true}]);
    continue;
   }
   if(existing.length!==1||existing[0].module!=="gpa_tools"||existing[0].name!==name||existing[0].model!==model||existing[0].res_id!==obj.id)throw Error("Cannot verify GPA ownership of "+name+". Review External Identifiers.");
   refs.push(existing[0].id);
  }
  return refs;
 }
 cancel(){this.s.confirm="";}
 ask(name){this.s.confirm=name;}
 async current(name){
  const p=this.catalog.find(x=>x.report===name);
  const old=this.s.rows.find(x=>x.report===name);
  const r=await this.inspect(p);
  if(old.view?.arch_db!==r.view?.arch_db||old.view?.id!==r.view?.id||old.action?.id!==r.action?.id||old.bound!==r.bound)throw Error("Report changed. Check again.");
  await this.ownership(r,false);
  return r;
 }
 async ownedCreate(model,values,p){
  const [created]=await this.orm.create(model,[values]);
  try{
   const row=await this.inspect(p);
   if((model==="ir.ui.view"?row.view:row.action)?.id!==created)throw Error("Unexpected record");
   await this.ownership(row,true);
   await this.ownership(row,false);
  }catch(e){await this.orm.unlink(model,[created]);throw e;}
 }
 add(name){return this.run(async()=>{
  this.cancel();
  let r=await this.current(name);
  if(r.mode==="off"||r.bound)return;
  if(!r.view)await this.ownedCreate("ir.ui.view",{name:r.title,type:"qweb",key:r.key,arch_db:r.arch},r);
  if(!r.action)await this.ownedCreate("ir.actions.report",{name:r.title,report_name:r.key,model:"account.move",report_type:"qweb-pdf",binding_type:"report"},r);
  await this.setPrint(await this.inspect(r),true);
  await this.refresh();this.s.message="Report added. Reopen journal entries to refresh Print.";
 },"Saving report…");}
 remove(name){return this.run(async()=>{
  if(this.s.confirm!==name)return;
  this.cancel();
  const r=await this.current(name);
  if(!r.view)return;
  const children=await this.orm.searchRead("ir.ui.view",[["inherit_id","=",r.view.id]],["name"],{context:{active_test:false}});
  if(children.length)throw Error("Another view depends on this template. Nothing deleted.");
  const refs=await this.ownership(r,false);
  if(r.action)await this.orm.unlink("ir.actions.report",[r.action.id]);
  await this.orm.unlink("ir.ui.view",[r.view.id]);
  const left=await this.orm.searchRead("ir.model.data",[["id","in",refs],["module","=","gpa_tools"]],["name"]);
  if(left.length)await this.orm.unlink("ir.model.data",left.map(x=>x.id));
  await this.refresh();
  if(this.s.rows.find(x=>x.report===name).view)throw Error("Could not verify removal.");
  this.s.message="Report deleted from this database. Journal entries are unchanged.";
 },"Deleting report…");}
 apply(){return this.run(async()=>{
  this.cancel();if(!this.s.ready)return;
  this.s.ready=false;
  for(const old of this.s.rows.filter(r=>r.plan)){
   const p=this.catalog.find(x=>x.report===old.report);
   let r=await this.current(p.report);
   if(old.view?.arch_db!==r.view?.arch_db||old.action?.id!==r.action?.id||old.bound!==r.bound)throw Error("Report changed. Check again.");
   if(r.update){
    if(r.view)await this.orm.write("ir.ui.view",[r.view.id],{arch_db:p.arch},{context:{lang:false}});
    
   }
   
   if(r.bind)await this.setPrint(await this.inspect(p),p.mode==="on");
   const after=await this.inspect(p);
   if(after.plan)throw Error("Check again to verify "+p.title);
   historyLog=this.s.history=(new Date().toLocaleString()+" · "+p.title+" "+(after.versionNow||"")+" · "+old.plan+" | "+this.s.history).slice(0,1800);
   
  }
  await this.refresh();this.s.message="Update verified. Reopen journal entries to refresh Print.";
 },"Saving updates…");}
}
registry.category("actions").add("gpa_tools.dashboard",Tools);



class Settings extends Tools {
 static template=Tools.template;
 get settings(){return true;}
}
registry.category("actions").add("gpa_tools.settings",Settings);


