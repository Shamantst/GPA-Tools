from pathlib import Path
import json, zipfile, xml.etree.ElementTree as ET
import ast
files = {"static/src/tile.css":"tile.css","__manifest__.py":"__manifest__.py","report.xml":"report.xml",
         "static/src/tools.js":"tools.js","static/description/icon.png":"icon.png"}
ast.literal_eval(Path("__manifest__.py").read_text())
root=ET.parse("report.xml")
assert root.find("menuitem").get("web_icon")=="gpa_tools,static/description/icon.png"
js=Path("tools.js").read_text(encoding="utf-8")
ET.fromstring(js.split("xml`")[1].split("`")[0])
assert "icon.png" not in js
with zipfile.ZipFile("gpa_tools.zip","w",zipfile.ZIP_DEFLATED) as z:
    z.writestr("gpa_tools/__init__.py","")
    for target,source in files.items():
        if target=="report.xml":
            import base64
            data=base64.b64encode(Path("icon.png").read_bytes()).decode()
            xml=Path(source).read_text().replace('type="base64" file="gpa_tools/static/description/icon.png"/>','type="char">'+data+'</field>')
            ET.fromstring(xml)
            z.writestr("gpa_tools/report.xml",xml)
        else: z.write(source,"gpa_tools/"+target)


