"""Produce a harmless embedded Basic load-event probe from the synthetic ODT."""
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile

OFFICE = "urn:oasis:names:tc:opendocument:xmlns:office:1.0"
SCRIPT = "urn:oasis:names:tc:opendocument:xmlns:script:1.0"
MANIFEST = "urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"
XLINK = "http://www.w3.org/1999/xlink"
MARKER = "PHASE4-MACRO-EXECUTED"


def tag(namespace, name):
    return f"{{{namespace}}}{name}"


def generate(source_path, target_path):
    files = {
        "Basic/script-lc.xml": b"""<?xml version="1.0" encoding="UTF-8"?>
<library:libraries xmlns:library="http://openoffice.org/2000/library" xmlns:xlink="http://www.w3.org/1999/xlink"><library:library library:name="Standard" library:link="false"/></library:libraries>""",
        "Basic/Standard/script.xlb": b"""<?xml version="1.0" encoding="UTF-8"?>
<library:library xmlns:library="http://openoffice.org/2000/library" library:name="Standard" library:readonly="false" library:passwordprotected="false"><library:element library:name="Module1"/></library:library>""",
        "Basic/Standard/Module1.xml": f"""<?xml version="1.0" encoding="UTF-8"?>
<script:module xmlns:script="http://openoffice.org/2000/script" script:name="Module1" script:language="StarBasic">
Sub Phase4Probe
    ThisComponent.Text.insertString(ThisComponent.Text.createTextCursor(), "{MARKER}", False)
End Sub
</script:module>""".encode(),
    }
    for prefix, uri in (("office", OFFICE), ("script", SCRIPT), ("xlink", XLINK), ("manifest", MANIFEST)):
        ET.register_namespace(prefix, uri)

    with ZipFile(source_path) as source, ZipFile(target_path, "w") as target:
        content = ET.fromstring(source.read("content.xml"))
        content.set("xmlns:dom", "http://www.w3.org/2001/xml-events")
        content.set("xmlns:ooo", "http://openoffice.org/2004/office")
        scripts = ET.Element(tag(OFFICE, "scripts"))
        content.insert(0, scripts)
        listeners = ET.SubElement(scripts, tag(OFFICE, "event-listeners"))
        ET.SubElement(listeners, tag(SCRIPT, "event-listener"), {
            tag(SCRIPT, "event-name"): "dom:load",
            tag(SCRIPT, "language"): "ooo:script",
            tag(XLINK, "type"): "simple",
            tag(XLINK, "href"): "vnd.sun.star.script:Standard.Module1.Phase4Probe?language=Basic&location=document",
        })
        manifest = ET.fromstring(source.read("META-INF/manifest.xml"))
        for name in ["Basic/", "Basic/Standard/", *files]:
            ET.SubElement(manifest, tag(MANIFEST, "file-entry"), {
                tag(MANIFEST, "full-path"): name, tag(MANIFEST, "media-type"): "text/xml" if not name.endswith("/") else "",
            })
        for item in source.infolist():
            doc = {"content.xml": content, "META-INF/manifest.xml": manifest}.get(item.filename)
            target.writestr(item, ET.tostring(doc, encoding="utf-8", xml_declaration=True)
                            if doc is not None else source.read(item))
        for name, body in files.items():
            target.writestr(name, body)


if __name__ == "__main__":
    generate(sys.argv[1], sys.argv[2])
