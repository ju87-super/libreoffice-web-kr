"""Verify the bridge changed the selected text and retained its character style."""
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile

NS = {"text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
      "style": "urn:oasis:names:tc:opendocument:xmlns:style:1.0"}

with ZipFile(sys.argv[1]) as archive:
    content = ET.fromstring(archive.read("content.xml"))
    styles = ET.fromstring(archive.read("styles.xml"))

style = styles.find(".//style:style[@style:name='ValidationSerif'][@style:family='text']", NS)
assert style is not None
paragraph = next(node for node in content.findall(".//text:p", NS)
                 if "Latin-값" in "".join(node.itertext()))
line = "".join(paragraph.itertext())
assert "Latin-값 456!" in line and "English XYZ" not in line, line
assert line.count("값") == 1
qualified = "{"+NS["text"]+"}style-name"
assert paragraph.get(qualified) == "ValidationBody"
assert any("Latin-값" in "".join(span.itertext())
           for span in paragraph.findall(".//text:span[@text:style-name='ValidationSerif']", NS))
print("ODT IME commit and ValidationSerif retained.")
