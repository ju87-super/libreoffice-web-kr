"""Add simulated external references to the synthetic ODT for the network check."""
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile

NS = {name: f"urn:oasis:names:tc:opendocument:xmlns:{name}:1.0"
      for name in ("office", "text", "drawing")}
NS["xlink"] = "http://www.w3.org/1999/xlink"
NS["svg"] = "urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"
for prefix, uri in NS.items():
    ET.register_namespace("draw" if prefix == "drawing" else prefix, uri)


def q(name):
    prefix, local = name.split(":")
    return f"{{{NS[prefix]}}}{local}"


with ZipFile(sys.argv[1]) as source, ZipFile(sys.argv[2], "w") as target:
    document = ET.fromstring(source.read("content.xml"))
    body = document.find(".//office:body/office:text", NS)
    paragraph = ET.SubElement(body, q("text:p"))
    ET.SubElement(paragraph, q("text:a"), {
        q("xlink:href"): "https://example.invalid/writer-hyperlink", q("xlink:type"): "simple",
    }).text = "검증용 외부 링크"
    frame = ET.SubElement(paragraph, q("drawing:frame"), {
        q("text:anchor-type"): "as-char", q("svg:width"): "1cm", q("svg:height"): "1cm",
    })
    ET.SubElement(frame, q("drawing:image"), {
        q("xlink:href"): "https://example.invalid/writer-linked-image.png",
        q("xlink:type"): "simple", q("xlink:show"): "embed", q("xlink:actuate"): "onLoad",
    })
    for info in source.infolist():
        data = (ET.tostring(document, encoding="utf-8", xml_declaration=True)
                if info.filename == "content.xml" else source.read(info))
        target.writestr(info, data)
