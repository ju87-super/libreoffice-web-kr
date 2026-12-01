"""Check that rapid composition and editing reached the downloaded Writer document."""
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile


with ZipFile(sys.argv[1]) as archive:
    assert archive.read("mimetype") == b"application/vnd.oasis.opendocument.text"
    content = ET.fromstring(archive.read("content.xml"))
    namespace = {"text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0"}
    paragraphs = ["".join(node.itertext()) for node in content.findall(".//text:p", namespace)]
    assert paragraphs == ["한한", "다음"], paragraphs
print("ODT rapid commits, backspace, paragraph break and save order verified.")
