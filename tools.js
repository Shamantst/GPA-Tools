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
 static template=xml`<div class="o_action overflow-auto gpa-page"><div class="gpa-wrap">
 <div class="gp-flex gp-top"><div>
 <div class="gp-kicker">GPA Tools <span> / </span> Odoo 20</div>
 <h1>Report center</h1></div>
 <div class="gp-buttons">
 <button class="gp-btn" t-on-click="this.check" t-att-disabled="this.s.busy"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" t-att-class="this.s.busy ? 'gp-spin' : ''" ><path d="M20 11a8 8 0 1 0-2 7 M20 5v6h-6"/></svg>Check for updates</button>
 <button class="gp-btn gp-primary" t-on-click="this.apply" t-att-disabled="this.s.busy || !this.s.ready"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M12 3v12m-5-5 5 5 5-5 M4 16v4h16v-4"/></svg>Update all</button></div></div>
 <div class="gp-status" role="status" t-att-class="this.s.failed ? 'gp-error' : this.s.ready ? 'gp-pending' : ''">
 <span t-if="this.s.failed or this.s.ready or this.s.busy" class="gp-notice">!</span><t t-else=""><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="gp-check"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6"/></svg></t>
 <strong t-esc="this.s.busy ? 'Working…' : this.s.message"/>
 <span t-if="this.s.checked">Last checked <t t-esc="this.s.checked"/></span></div>
 <h2>Journal reports <small t-esc="this.s.rows.length"/></h2>
 <div t-foreach="this.s.rows" t-as="row" t-key="row.report" class="gp-panel gp-report">
 <div class="gp-flex"><div class="gp-title"><div class="gp-doc"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6M9 16h6"/></svg></div>
 <div><h3 t-esc="row.title"/><span class="gp-muted">Accounting · PDF</span></div></div>
 <div class="gp-buttons">
 <span class="gp-tag" t-att-class="row.bound ? 'gp-active' : ''"><span class="gp-dot"/><t t-esc="row.bound ? 'In Print menu' : 'Hidden from Print'"/></span>
 <button t-if="row.mode === 'local' and row.action" class="gp-btn" t-att-class="row.bound ? 'gp-remove' : 'gp-primary'" t-on-click="() => this.toggle(row.report)" t-att-disabled="this.s.busy"><t t-if="row.bound"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M5 12h14"/></svg></t><t t-else=""><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M5 12h14 M12 5v14"/></svg></t><t t-esc="row.bound ? 'Remove from Print' : 'Add to Print'"/></button></div></div>
 <div class="gp-data"><div>Installed version<b t-esc="row.versionNow || 'Not installed'"/></div><div>Latest version<b t-esc="row.version"/></div><div>Print settings<b t-esc="row.mode === 'local' ? 'This database' : 'GitHub · '+row.mode"/></div></div>
 <div class="gp-plan" t-if="row.plan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M3 12h17m-6-6 6 6-6 6"/></svg> <t t-esc="row.plan"/></div></div>
 <h2><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l3 2"/></svg> Update history</h2>
 <div class="gp-panel gp-log"><div t-if="!this.s.history" class="gp-muted">No updates recorded on this browser.</div>
 <div class="gp-event" t-foreach="this.events" t-as="item" t-key="item_index">
 <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="gp-check"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6"/></svg><b t-esc="item[1]"/><span t-esc="item[2]"/><time t-esc="item[0]"/></div></div>
 <p class="gp-foot" t-if="this.s.history">History is saved on this browser only.</p>
 </div></div>`;
 get events(){return this.s.history.split(" | ").filter(Boolean).map(x=>x.split(" · "));}
 orm=useService("orm");
 s=proxy({busy:false,failed:false,checked:"",rows:[],ready:false,message:"",history:""});
 catalog=[];
 mountedHook=onMounted(()=>this.run(async()=>{this.s.history=localStorage.getItem("gpa20.history")||"";await this.sync();}));
 async run(fn){
  if(this.s.busy)return;
  this.s.busy=true;this.s.failed=false;this.s.message="";
  try{await fn();}catch(e){this.s.failed=true;this.s.ready=false;this.s.message=e.data?.message||e.message||String(e);}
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
  this.s.checked=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});this.s.message=!this.catalog.length?"No reports in the GitHub catalog.":this.s.ready?"Review changes below. Updating templates replaces local edits.":"All reports are up to date.";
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


