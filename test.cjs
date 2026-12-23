const fs=require("node:fs"),assert=require("node:assert/strict");
const js=fs.readFileSync("tools.js","utf8");
const envelope=JSON.parse(fs.readFileSync("gpa20.json"));
const catalog=JSON.parse(fs.readFileSync("features.json"));
const views=[{id:4,arch_db:JSON.parse(envelope.payload).arch.replace("1.0.1","1.0.0")}];
const actions=[{id:1,model:"account.move",report_type:"qweb-pdf",binding_model_id:false}];
const refs=[{id:6,module:"gpa_tools",name:"internal_journal_entry",model:"ir.ui.view",res_id:4},{id:7,module:"gpa_tools",name:"journal_report",model:"ir.actions.report",res_id:1}];
let counter=12,blocked=false;
const tables={"ir.ui.view":views,"ir.actions.report":actions,"ir.model.data":refs};
const orm={
 searchRead:async(m,d)=>structuredClone(m==="ir.model"?[{id:2}]:m==="ir.model.data"?(d[0]==="|"?refs.filter(x=>x.name===d[3][2]):refs.filter(x=>d[0][2].includes(x.id))):m==="ir.ui.view" && d[0][0]==="inherit_id"?(blocked?[{}]:[]):d.length===1?tables[m]:[]),
 create:async(m,[v])=>{tables[m].push({...v,id:++counter});return [counter];},
 unlink:async(m,ids)=>{for(const id of ids){const i=tables[m].findIndex(x=>x.id===id);assert(i>=0);tables[m].splice(i,1);}},
 write:async(m,ids,v)=>Object.assign(tables[m][0],v)
};
const Tools=new Function("session","useState","Component","xml","proxy","useService","onMounted","fetch","localStorage",js.slice(js.indexOf("const id="),js.indexOf("registry.category"))+"return Tools;")({server_version_info:[Number(process.argv[2]||20),0]},x=>x,class{},()=>{},Number(process.argv[2]||20)>=20?x=>x:undefined,()=>orm,()=>{},async url=>({ok:true,json:async()=>url.endsWith("features.json")?catalog:envelope}),{setItem(){}});
(async()=>{
const app=new Tools();
await app.check();assert.equal(app.s.ready,true,app.s.message);
await app.apply();assert.equal(app.s.rows[0].versionNow,"1.0.1",app.s.message);
for(const mode of ["on","off","local"]){
 catalog.reports[0].print=mode;await app.check();await app.apply();
 assert.equal(app.s.rows[0].bound,mode==="on",app.s.message);
}
const name="internal_journal_entry";
await app.add(name);assert(app.s.rows[0].bound,app.s.message);
app.ask(name);app.cancel();await app.remove(name);assert.equal(actions.length,1);
blocked=true;app.ask(name);await app.remove(name);assert.equal(actions.length,1);blocked=false;
refs[0].module="other";app.ask(name);await app.remove(name);assert.equal(actions.length,1);refs[0].module="gpa_tools";await app.check();
app.ask(name);await app.remove(name);assert.equal(views.length+actions.length+refs.length,0,app.s.message);
await app.check();await app.apply();assert.equal(views.length,0);
await app.add(name);assert.equal(refs.length,2,app.s.message);assert(app.s.rows[0].bound);

envelope.payload+=" ";await app.check();assert.match(app.s.message,/signature/);console.log("Mock tests passed");
})();
assert(!js.includes("t-esc="),"SaaS 20.1 requires t-out");
