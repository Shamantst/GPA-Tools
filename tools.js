/** @odoo-module **/
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { Component, xml, proxy, onMounted } from "@odoo/owl";
const id="gpa_tools.internal_journal_entry";
const pub={"kty":"EC","x":"G72R-sVybbFBTZQEyPdwjMvNysBMPhviswj98BMEFNs","y":"CNeFOfKuxxZJbMpwZyEHdB33wJd4LNXiWHm19V5HhuA","crv":"P-256"};
const base="https://raw.githubusercontent.com/Shamantst/GPA-Tools/main/";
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
 if(p.odoo!==20||p.report!==name||!/^\d+\.\d+\.\d+$/.test(p.version)||!p.arch.startsWith('<t t-name="gpa_tools.'+name+'" data-gpa-version="'+p.version+'">'))throw Error("Incompatible report");
 return {...p,title:name===primary?"Internal Journal Entry":p.title,mode:entry.print};
}
class Tools extends Component {
 static template=xml`<div class="o_action p-4 overflow-auto"><div class="container py-4" style="max-width:880px">
 <div class="text-uppercase text-muted mb-2">GPA Tools / Odoo 20</div><h1>Report updates</h1>
 <div class="d-flex gap-2 my-3">
 <button class="btn btn-primary" t-on-click="this.check" t-att-disabled="this.s.busy">Check for updates</button>
 <button class="btn btn-success" t-on-click="this.apply" t-att-disabled="this.s.busy || !this.s.ready">Update all</button></div>
 <p role="status" t-esc="this.s.message"/>
 <div t-foreach="this.s.rows" t-as="row" t-key="row.report" class="card mb-3 p-4">
 <h3 t-esc="row.title"/><p t-esc="row.info"/><strong t-esc="row.plan"/>
 <div class="mt-2" t-if="row.mode === 'local' and row.action">
 <button class="btn btn-secondary" t-on-click="() => this.toggle(row.report)" t-att-disabled="this.s.busy"><t t-esc="row.bound ? 'Remove from Print' : 'Add to Print'"/></button></div></div>
 <h4 class="mt-4">Update history on this browser</h4><p t-esc="this.s.history || 'No updates recorded.'"/>
 </div></div>`;
 orm=useService("orm");
 s=proxy({busy:false,rows:[],ready:false,message:"",history:""});
 catalog=[];
 mountedHook=onMounted(()=>this.run(async()=>{this.s.history=localStorage.getItem("gpa20.history")||"";await this.sync();}));
 async run(fn){
  if(this.s.busy)return;
  this.s.busy=true;this.s.message="";
  try{await fn();}catch(e){this.s.ready=false;this.s.message=e.data?.message||e.message||String(e);}
  finally{this.s.busy=false;}
 }
 async inspect(p){
  const key="gpa_tools."+p.report;
  const [views,actions]=await Promise.all([
   this.orm.searchRead("ir.ui.view",[["key","=",key]],["arch_db"],{context:{lang:false}}),
   this.orm.searchRead("ir.actions.report",[["report_name","=",key]],["binding_model_id","model","report_type"])]);
  const [view]=views,[action]=actions;
  const version=view?.arch_db.match(/data-gpa-version="(\d+\.\d+\.\d+)"/)?.[1];
  if(views.length>1||actions.length>1||(view && !version)||(action && (!view||action.model!=="account.move"||action.report_type!=="qweb-pdf")))throw Error("Check conflicting records for "+key);
  const bound=!!action?.binding_model_id;
  const update=p.mode!=="off" && !!p.version && (!version||p.version.localeCompare(version,"en",{numeric:true})>0);
  const create=!action && p.mode!=="off" && !!p.version;
  const bind=p.mode!=="local" && bound!==(p.mode==="on");
  const plan=[create?"Install report":update?"Replace template":"",bind?(bound?"Remove from Print":"Add to Print"):""].filter(Boolean).join(" · ");
  const info=[version||"Not installed",bound?"In Print menu":"Hidden from Print",p.version?"Latest "+p.version:"",p.mode==="local"?"Local control":"GitHub setting "+p.mode].filter(Boolean).join(" · ");
  return {...p,key,view,action,bound,versionNow:version,update,create,bind,plan,info};
 }
 async refresh(){
  this.s.rows=await Promise.all(this.catalog.map(p=>this.inspect(p)));
  this.s.ready=this.s.rows.some(r=>r.plan);
 }
 check(){return this.run(()=>this.sync());}
 async sync(){
  const f=await getFile("features.json");
  if(f.odoo!==20||!Array.isArray(f.reports)||f.reports.length>25||new Set(f.reports.map(r=>r.id)).size!==f.reports.length)throw Error("Invalid Odoo 20 catalog");
  const next=await Promise.all(f.reports.map(release));
  this.catalog=next;
  await this.refresh();
  this.s.message=!this.catalog.length?"No reports in the GitHub catalog.":this.s.ready?"Review changes below. Updating templates replaces local edits.":"Up to date.";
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
 toggle(name){return this.run(async()=>{
  const p=this.catalog.find(x=>x.report===name);
  if(p.mode!=="local")return;
  const row=await this.inspect(p);
  await this.setPrint(row,!row.bound);await this.refresh();this.s.message="Reopen the entry to refresh Print.";
 });}
 apply(){return this.run(async()=>{
  if(!this.s.ready)return;
  this.s.ready=false;
  for(const old of this.s.rows.filter(r=>r.plan)){
   const p=this.catalog.find(x=>x.report===old.report);
   let r=await this.inspect(p);
   if(old.view?.arch_db!==r.view?.arch_db||old.action?.id!==r.action?.id||old.bound!==r.bound)throw Error("Report changed. Check again.");
   if(r.update){
    if(r.view)await this.orm.write("ir.ui.view",[r.view.id],{arch_db:p.arch},{context:{lang:false}});
    else await this.orm.create("ir.ui.view",[{name:p.title,type:"qweb",key:r.key,arch_db:p.arch}]);
   }
   if(r.create)await this.orm.create("ir.actions.report",[{name:p.title,report_name:r.key,model:"account.move",report_type:"qweb-pdf",binding_type:"report"}]);
   if(r.bind)await this.setPrint(await this.inspect(p),p.mode==="on");
   const after=await this.inspect(p);
   if(after.plan)throw Error("Check again to verify "+p.title);
   this.s.history=(new Date().toLocaleString()+" · "+p.title+" "+(after.versionNow||"")+" · "+old.plan+" | "+this.s.history).slice(0,1800);
   localStorage.setItem("gpa20.history",this.s.history);
  }
  await this.refresh();this.s.message="Update verified. Reopen journal entries to refresh Print.";
 });}
}
registry.category("actions").add("gpa_tools.dashboard",Tools);

