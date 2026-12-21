const fs=require("node:fs"),c=require("node:crypto");
const js=fs.readFileSync("tools.js","utf8");
const pub=JSON.parse(js.match(/const pub=(.*);/)[1]);
const version=js.match(/const appVersion="([0-9.]+)"/)[1];
const sha256=c.createHash("sha256").update(fs.readFileSync("gpa_tools.zip")).digest("hex");
const payload=JSON.stringify({module:"gpa_tools",odoo:20,version,sha256,notes:process.argv[3]||"GPA Tools update"});
const signature=c.sign("sha256",Buffer.from(payload),{key:fs.readFileSync(process.argv[2]),dsaEncoding:"ieee-p1363"});
if(!c.verify("sha256",Buffer.from(payload),{key:c.createPublicKey({key:pub,format:"jwk"}),dsaEncoding:"ieee-p1363"},signature))throw Error("Wrong key");
fs.writeFileSync("app20.json",JSON.stringify({payload,signature:signature.toString("base64")}));
