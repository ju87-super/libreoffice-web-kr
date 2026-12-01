"""Overlay a subset of the exact upstream Korean catalogs on the local data pack."""
import json
import shutil
import sys
from xml.etree import ElementTree as ET

REGISTRY = "/instdir/share/registry"
OOR = "{http://openoffice.org/2001/registry}"
LANG = "{http://www.w3.org/XML/1998/namespace}lang"
ET.register_namespace("oor", OOR[1:-1])


def command_labels(po, component, original):
    """Match PO context and source value against the registry of this binary."""
    root = ET.fromstring(original)
    source = next(node for node in root.findall(OOR + "component-data")
                  if node.get(OOR + "name") == component)
    output = ET.Element(OOR + "component-data", source.attrib)
    catalog = {tuple(entry.msgctxt.split("\n")): entry for entry in po
               if entry.translated() and entry.msgctxt}
    count = 0

    def add_values(src, dst, parts):
        nonlocal count
        for node in src.findall("node"):
            name = node.attrib[OOR + "name"]
            child = ET.Element("node", {OOR + "name": name})
            add_values(node, child, (*parts, name))
            if len(child):
                dst.append(child)
        for prop in src.findall("prop"):
            name = prop.attrib[OOR + "name"]
            value = next((v for v in prop.findall("value") if v.get(LANG) == "en-US"), None)
            key = (component + ".xcu", ".." + ".".join(parts), name, "value.text")
            entry = catalog.get(key)
            if entry is not None and value is not None and entry.msgid == value.text:
                dst_prop = ET.SubElement(dst, "prop", {OOR + "name": name})
                ET.SubElement(dst_prop, "value", {LANG: "ko"}).text = entry.msgstr
                count += 1

    add_values(source, output, (component,))
    if not count:
        raise ValueError(f"No matching Korean labels for {component}")
    return output, count


def prepare(cache, output, assets, qt_font_probe=False):
    sys.path.insert(0, str(cache / "polib.whl"))
    import polib

    data_path = cache / "soffice.data"
    metadata_path = cache / "soffice.data.js.metadata"
    metadata = json.loads(metadata_path.read_text())
    entries = {entry["filename"]: entry for entry in metadata["files"]}
    with data_path.open("rb") as stream:
        def read(name):
            entry = entries[name]
            stream.seek(entry["start"])
            return stream.read(entry["end"] - entry["start"])

        version = read("/instdir/program/versionrc")
        if b"buildid=efaf0670b4d055f838a2849becb10f08aa06a257" not in version:
            raise ValueError("Unexpected Core build ID")
        pack = read(REGISTRY + "/Langpack-en-US.xcd")
        catalogs = polib.pofile(str(cache / "po/UI.po"))
        registry = ET.Element(OOR + "data")
        counts = {}
        for component, name in (("GenericCommands", "main.xcd"), ("WriterCommands", "writer.xcd")):
            labels, counts[component] = command_labels(catalogs, component, read(f"{REGISTRY}/{name}"))
            registry.append(labels)

    additions = {
        "/instdir/program/versionrc": version.replace(b"AllLanguages=en-US\n", b"AllLanguages=en-US ko\n"),
        REGISTRY + "/Langpack-ko.xcd": pack.replace(b'oor:name="en-US"', b'oor:name="ko"'),
        REGISTRY + "/res/writer-validation-ko.xcd": ET.tostring(registry, encoding="utf-8", xml_declaration=True),
    }
    for name in sorted(assets):
        path = cache / name
        if name.startswith("po/") and path.stem != "UI":
            additions[f"/instdir/program/resource/ko/LC_MESSAGES/{path.stem}.mo"] = polib.pofile(str(path)).to_binary()
        if name.startswith("fonts/") and path.suffix == ".otf":
            additions[f"/instdir/share/fonts/truetype/{path.name}"] = path.read_bytes()
    if qt_font_probe:
        additions["/fonts/Vera.ttf"] = additions[
            "/instdir/share/fonts/truetype/NotoSansCJKkr-Regular.otf"
        ]

    with output.joinpath("soffice.data").open("wb") as pack_stream:
        with data_path.open("rb") as base:
            shutil.copyfileobj(base, pack_stream)
        for name, content in additions.items():
            start = pack_stream.tell()
            pack_stream.write(content)
            entries[name] = {"filename": name, "start": start, "end": pack_stream.tell()}
        metadata["remote_package_size"] = pack_stream.tell()
    metadata["files"] = list(entries.values())
    output.joinpath(metadata_path.name).write_text(json.dumps(metadata))
    return counts
