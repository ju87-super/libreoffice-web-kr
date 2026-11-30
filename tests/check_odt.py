"""Compare the semantic ODT and PDF evidence for the synthetic Writer fixture."""
import argparse
import re
import subprocess
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

NS = {name: f"urn:oasis:names:tc:opendocument:xmlns:{name}:1.0"
      for name in ("office", "style", "text")}
NS["fo"] = "urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
NS["svg"] = "urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"
HEADINGS = ("한국어 Writer 검증", "문단과 문자 스타일", "다단계 번호 목록")
MIXED = ("한글 가나다, 漢字 한자, English ABC 123!", "English XYZ 456!", "[괄호]", "“인용”.")
FONTS = ("Noto Sans CJK KR", "Noto Serif CJK KR")


def attribute(node, name):
    namespace, key = name.split(":")
    return node.attrib[f"{{{NS[namespace]}}}{key}"]


def assert_contains(body, items):
    for expected in items:
        assert expected in body, f"Missing: {expected}"


def named_style(roots, element, name):
    for root in roots:
        found = root.find(f".//{element}[@style:name='{name}']", NS)
        if found is not None:
            return found
    raise AssertionError(f"Missing {element}: {name}")


def mm(value):
    match = re.fullmatch(r"([0-9.]+)(in|cm|mm)", value)
    assert match, value
    number, unit = match.groups()
    return float(number) * {"in": 25.4, "cm": 10, "mm": 1}[unit]


def check_odt(path, markers, updated):
    with ZipFile(path) as archive:
        assert archive.read("mimetype") == b"application/vnd.oasis.opendocument.text"
        content = ET.fromstring(archive.read("content.xml"))
        styles = ET.fromstring(archive.read("styles.xml"))
    headings = content.findall(".//text:h", NS)
    assert [attribute(h, "text:outline-level") for h in headings] == ["1", "2", "3"]
    for node, label in zip(headings, HEADINGS):
        assert label in "".join(node.itertext())
    first_style = named_style((content, styles), "style:style", attribute(headings[0], "text:style-name"))
    assert attribute(first_style, "style:parent-style-name") == "Heading_20_1"
    assert attribute(first_style, "style:master-page-name") == "ValidationPage"
    assert [attribute(node, "text:style-name") for node in headings[1:]] == ["Heading_20_2", "Heading_20_3"]
    assert_contains("".join(content.itertext()), (*MIXED, *markers))

    for family, name, font in zip(("paragraph", "text"), ("ValidationBody", "ValidationSerif"), FONTS):
        style = styles.find(f".//style:style[@style:name='{name}'][@style:family='{family}']", NS)
        props = style.find("style:text-properties", NS)
        for key in ("style:font-name", "style:font-name-asian"):
            ref = attribute(props, key)
            face = named_style((styles, content), "style:font-face", ref)
            assert font in attribute(face, "svg:font-family"), (name, ref)
    assert content.find(".//text:p[@text:style-name='ValidationBody']", NS) is not None
    assert content.find(".//text:span[@text:style-name='ValidationSerif']", NS) is not None

    level_three = "text:list-item/text:list/text:list-item/text:list/text:list-item/text:p"
    assert content.find(".//text:list/" + level_three, NS).text == "셋째 단계"
    numbering = styles.find(".//text:list-style[@style:name='ValidationNumbering']", NS)
    levels = numbering.findall("text:list-level-style-number", NS)
    assert [attribute(level, "text:level") for level in levels[:3]] == ["1", "2", "3"]

    toc = content.find(".//text:table-of-content/text:index-body", NS)
    assert toc is not None
    if updated:
        assert_contains("".join(toc.itertext()), HEADINGS)
    master = styles.find(".//style:master-page[@style:name='ValidationPage']", NS)
    layout = attribute(master, "style:page-layout-name")
    page = styles.find(f".//style:page-layout[@style:name='{layout}']/style:page-layout-properties", NS)
    for key, target in {"page-width": 210, "page-height": 297, "margin-top": 20,
                        "margin-bottom": 23, "margin-left": 21, "margin-right": 22}.items():
        assert abs(mm(attribute(page, f"fo:{key}")) - target) < 0.15, (key, page.attrib)
    print(f"ODT XML OK {path}")


def tool(*args):
    return subprocess.check_output(args, text=True, encoding="utf-8")


def check_pdf(path, markers):
    text = " ".join(tool("pdftotext", str(path), "-").split())
    assert_contains(text, (*HEADINGS, *MIXED, *markers))
    assert_contains(tool("pdffonts", str(path)), ("NotoSansCJKkr", "NotoSerifCJKkr"))
    info = tool("pdfinfo", str(path))
    assert re.search(r"^Pages:\s+1$", info, flags=re.M)
    assert re.search(r"^Page size:.*595.*841", info, flags=re.M)
    print(f"PDF content/fonts/A4 OK {path}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("odt", type=Path)
    parser.add_argument("--pdf", type=Path)
    parser.add_argument("--marker", action="append", default=[])
    parser.add_argument("--initial", action="store_true")
    args = parser.parse_args()
    check_odt(args.odt, args.marker, not args.initial)
    if args.pdf:
        check_pdf(args.pdf, args.marker)


if __name__ == "__main__":
    main()
