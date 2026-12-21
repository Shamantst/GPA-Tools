const fs=require("node:fs"),assert=require("node:assert/strict");
const js=fs.readFileSync("tools.js","utf8");
const envelope=JSON.parse(fs.readFileSync("gpa20.json"));
const catalog=JSON.parse(fs.readFileSync("features.json"));
const views=[{id:4,arch_db:JSON.parse(envelope.payload).arch.replace("1.0.1","1.0.0")}];
const actions=[{id:1,model:"account.move",report_type:"qweb-pdf",binding_model_id:false}];
const orm={
 searchRead:async(m,d)=>structuredClone(m==="ir.model"?[{id:2}]:m==="ir.ui.view"?views:d.length===1?actions:[]),
 write:async(m,ids,v)=>Object.assign((m==="ir.ui.view"?views:actions)[0],v)
};
const Tools=new Function("Component","xml","proxy","useService","onMounted","fetch","localStorage",js.slice(js.indexOf("const id="),js.indexOf("registry.category"))+"return Tools;")(class{},()=>{},x=>x,()=>orm,()=>{},async url=>({ok:true,json:async()=>url.endsWith("features.json")?catalog:envelope}),{setItem(){}});
(async()=>{
const app=new Tools();
await app.check();assert.equal(app.s.ready,true,app.s.message);
await app.apply();assert.equal(app.s.rows[0].versionNow,"1.0.1",app.s.message);
for(const mode of ["on","off","local"]){
 catalog.reports[0].print=mode;await app.check();await app.apply();
 assert.equal(app.s.rows[0].bound,mode==="on",app.s.message);
}
await app.toggle("internal_journal_entry");assert(app.s.rows[0].bound);
envelope.payload+=" ";await app.check();assert.match(app.s.message,/signature/);console.log("Mock tests passed");
})();
