"""Offline checks for the Writer validation tooling."""
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools" / "writer"))
import l10n
import qt_font
import validate


class ValidationTests(unittest.TestCase):
    def test_manifest(self):
        assets = json.loads(validate.MANIFEST.read_text())
        validate.check_manifest(assets)
        with self.assertRaisesRegex(ValueError, "Invalid asset path"):
            validate.check_manifest({**assets, "../escape": assets["soffice.wasm"]})
        with self.assertRaisesRegex(ValueError, "Invalid upstream URL"):
            validate.check_manifest({**assets, "soffice.wasm":
                                     {**assets["soffice.wasm"], "url": "http://example.invalid/wasm"}})

    def test_tampered_cache_and_download_fail_closed(self):
        with tempfile.TemporaryDirectory() as folder:
            cache = Path(folder)
            target = cache / "soffice.wasm"
            asset = {"sha256": "0" * 64, "url": "https://example.invalid/soffice.wasm"}
            with patch.object(validate, "CACHE", cache):
                target.write_bytes(b"bad")
                with patch.object(validate.subprocess, "run") as run:
                    with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
                        validate.download((target.name, asset))
                    run.assert_not_called()
                target.unlink()

                def fake_download(args, **_):
                    Path(args[args.index("--output") + 1]).write_bytes(b"bad")

                with patch.object(validate.subprocess, "run", side_effect=fake_download):
                    with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
                        validate.download((target.name, asset))
                self.assertEqual(list(cache.iterdir()), [])

    def test_locale_overlay(self):
        def source(component):
            return f"""<oor:data xmlns:oor="http://openoffice.org/2001/registry">
              <oor:component-data oor:name="{component}"><node oor:name="UserInterface">
              <prop oor:name="Label"><value xml:lang="en-US">Format</value></prop>
              <prop oor:name="Stale"><value xml:lang="en-US">Current source</value></prop>
              </node></oor:component-data></oor:data>""".encode()

        entries = []
        for component in ("GenericCommands", "WriterCommands"):
            entries.extend(SimpleNamespace(
                msgctxt=f"{component}.xcu\n..{component}.UserInterface\n{prop}\nvalue.text",
                msgid=source_text, msgstr="서식", translated=lambda: True,
            ) for prop, source_text in (("Label", "Format"), ("Stale", "Old source")))
        packed = {
            "/instdir/program/versionrc": b"AllLanguages=en-US\nbuildid=efaf0670b4d055f838a2849becb10f08aa06a257\n",
            l10n.REGISTRY + "/Langpack-en-US.xcd": b'<node oor:name="en-US"/>',
            l10n.REGISTRY + "/main.xcd": source("GenericCommands"),
            l10n.REGISTRY + "/writer.xcd": source("WriterCommands"),
        }
        metadata = {"files": []}
        combined = bytearray()
        for name, data in packed.items():
            metadata["files"].append({"filename": name, "start": len(combined), "end": len(combined) + len(data)})
            combined.extend(data)
        with tempfile.TemporaryDirectory() as folder:
            cache = Path(folder)
            output = cache / "output"
            output.mkdir()
            (cache / "soffice.data").write_bytes(combined)
            (cache / "soffice.data.js.metadata").write_text(json.dumps(metadata))
            fake_polib = SimpleNamespace(pofile=lambda _: entries)
            with patch.dict(sys.modules, {"polib": fake_polib}), patch.object(sys, "path", sys.path.copy()):
                self.assertEqual(l10n.prepare(cache, output, {}), {"GenericCommands": 1, "WriterCommands": 1})
            data = (output / "soffice.data").read_bytes()
            result = json.loads((output / "soffice.data.js.metadata").read_text())
            self.assertEqual(result["remote_package_size"], len(data))
            replacement = next(entry for entry in result["files"] if entry["filename"].endswith("ko.xcd")
                               and "/res/" in entry["filename"])
            labels = ET.fromstring(data[replacement["start"]:replacement["end"]])
            self.assertEqual([value.text for value in labels.iter("value")], ["서식", "서식"])

    def test_qt_path_patch_is_local_and_equal_size(self):
        with tempfile.TemporaryDirectory() as folder:
            original = Path(folder) / "original"
            derived = Path(folder) / "derived"
            font = ":/fonts/Vera.ttf"
            data = ("x" + font + "y").encode("utf-16le")
            original.write_bytes(data)
            qt_font.redirect_font(original, derived)
            self.assertEqual(original.read_bytes(), data)
            self.assertEqual(derived.read_bytes(), ("x/" + font[1:] + "y").encode("utf-16le"))
            original.write_bytes(data * 2)
            with self.assertRaisesRegex(ValueError, "resource layout changed"):
                qt_font.redirect_font(original, derived)


if __name__ == "__main__":
    unittest.main()
