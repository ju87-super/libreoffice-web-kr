"""Redirect one Qt WASM font resource to the experiment's virtual file system."""

UPSTREAM_SHA256 = "9ebd9a487e849a24b9c69f843ebdb451709c27b7722c010e36846433474a5bd4"


def redirect_font(original, derived):
    source = ":/fonts/Vera.ttf".encode("utf-16le")
    target = "//fonts/Vera.ttf".encode("utf-16le")
    binary = original.read_bytes()
    if binary.count(source) != 1 or len(source) != len(target):
        raise ValueError("The pinned Qt font resource layout changed")
    # Preserve the QString length, the data section layout, and the upstream file.
    derived.write_bytes(binary.replace(source, target, 1))
