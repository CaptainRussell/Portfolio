"""The whole job: sort a pile of blocks into one set per file.

Order of work: the PDF first (its own map places most of it, and its encryption
lets every other block be ruled out quickly), then the Word file from what is
left, then the JPEG picture from what is left after that. A PDF or Word block's
file is the file whose own structure accepts it at a checked place; the JPEG set
is what remains, by elimination. The first-pass guess is kept beside each block
for comparison. The tool sorts blocks; it does not write rebuilt files.
"""

import hashlib
import json
import os
import time

from . import blocks as blockmod, classify, features, pdf, streams, word
from .layout import Layout, PlaceError


# The MD5 the course published for its block set
COURSE_MD5 = "017c90727e8dfcb757ae189cacc74c18"


def fingerprint(name, data):
    """The input's hashes, recorded so anyone can confirm which evidence was analysed."""
    md5 = hashlib.md5(data).hexdigest()
    return {"name": name, "md5": md5, "sha256": hashlib.sha256(data).hexdigest(), "course_set": md5 == COURSE_MD5}


class Result:
    def __init__(self, blocks):
        self.blocks = blocks
        self.input = None          # fingerprint() of the ZIP, when the input was one
        self.files = []            # dicts: kind, name, layout, size, note, ok
        self.log = []              # (seconds, stage, message)
        self.t0 = time.time()

    def say(self, stage, *msg):
        self.log.append((round(time.time() - self.t0, 2), stage, " ".join(str(m) for m in msg)))

    def placed(self):
        out = {}
        for f in self.files:
            for p, b in enumerate(f["layout"].at):
                if b is not None:
                    out[b.name] = (f, p)
        return out


def run(path_or_blocks, progress=None, stages=("PDF", "Word", "JPEG")):
    blocks = blockmod.load(path_or_blocks) if isinstance(path_or_blocks, str) else path_or_blocks
    R = Result(blocks)
    if isinstance(path_or_blocks, str) and os.path.isfile(path_or_blocks):
        with open(path_or_blocks, "rb") as fh:
            R.input = fingerprint(os.path.basename(path_or_blocks), fh.read())

    def say(stage, *msg):
        R.say(stage, *msg)
        if progress:
            progress(stage, " ".join(str(m) for m in msg))

    say("start", "%d blocks of %d bytes" % (len(blocks), len(blocks[0].data) if blocks else 0))
    R.guesses = {b.name: classify.guess(b) for b in blocks}
    free = list(blocks)

    # PDF
    if "PDF" in stages and any(b.data.startswith(b"%PDF-") for b in free):
        P = pdf.PDF(free, log=say)
        try:
            P.anchor()
            for s in sorted(P.streams, key=lambda s: (s["filter"] == "DCTDecode", s["length"])):
                kind, placed = streams.order(P, s, log=say)
                for p, b in placed:
                    P.place(p, b, "inside stream %d (%s)" % (s["num"], kind))
                if placed:
                    say("stream", "object %d, %s: %d blocks placed and checked" % (s["num"], kind, len(placed)))
            ok, note = True, "every stream decrypts and closes correctly (zlib checksums, JPEG end markers)"
        except PlaceError as e:
            ok, note = False, str(e)
            say("PDF", "stopped:", e)
        if getattr(P, "L", None) is not None:
            R.files.append(_file("PDF", P.L, ok, note))
            free = list(P.free.values())

    # Word
    if "Word" in stages and any(b.data.startswith(word.MAGIC) for b in free):
        W = word.Word(free, log=say)
        try:
            W.anchor()
            # leftovers: low-content blocks that are not JPEG picture data. (A mostly-zero
            # Word block can pass the JPEG byte rule by chance; picture data is never that sparse.)
            cands = [b for b in W.free.values() if b"\xff\xd9" not in b.data and not b.data.startswith(b"\xff\xd8")
                     and features.entropy(b.data) < 6.5
                     and not (features.jpeg_scan_like(b.data) == "yes" and features.entropy(b.data) >= 6.0)]
            W.leftovers(cands)
            ok, note = all(x is not None for x in W.L.at), "header, FAT, directory and Word's own tables agree"
        except PlaceError as e:
            ok, note = False, str(e)
            say("Word", "stopped:", e)
        if getattr(W, "L", None) is not None:
            R.files.append(_file("Word", W.L, ok, note))
            free = list(W.free.values())

    # JPEG: the blocks left after the PDF and Word, by elimination
    if "JPEG" in stages and any(b.data[:3] == b"\xff\xd8\xff" for b in free):
        L, ok = jpeg_set(free)
        R.files.append(_file("JPEG", L, ok,
                             "assigned by elimination: the blocks left after the PDF and Word, "
                             "with the header block found by its JPEG signature"))
        say("picture", "%d blocks left after the PDF and Word form the picture's set" % len(free))
        free = []

    R.unplaced = free
    say("done", "%d blocks placed in %d files, %d left over" % (
        len(blocks) - len(free), len(R.files), len(free)))
    return R


def jpeg_set(free):
    """The picture's set: every block left, in the order given, each with its reason."""
    L = Layout(len(free))
    ok = any(b.data[:3] == b"\xff\xd8\xff" for b in free)
    for p, b in enumerate(free):
        scan = features.jpeg_scan_like(b.data)
        if b.data[:3] == b"\xff\xd8\xff":
            how = "JPEG signature (FF D8 FF): the picture's header block"
        elif b"\xff\xd9" in b.data:
            how = "left after the PDF and Word; holds the end-of-image marker (FF D9)"
        elif scan == "yes":
            how = "left after the PDF and Word; every FF byte is followed by 00, as in JPEG picture data"
        elif scan == "unsure":
            how = "left after the PDF and Word; consistent with JPEG picture data"
        else:
            how = "left after the PDF and Word; holds JPEG marker bytes (header tables or markers)"
        L.put(p, b, how)
    return L, ok


def _file(kind, L, ok, note):
    return {"kind": kind, "layout": L, "ok": ok, "note": note}


def write(R, out):
    """The block map (CSV and JSON) and the run log."""
    os.makedirs(out, exist_ok=True)
    placed = R.placed()
    rows = []
    for b in R.blocks:
        g, why = R.guesses[b.name]
        f, p = placed.get(b.name, (None, None))
        rows.append({
            "block": b.name, "md5": hashlib.md5(b.data).hexdigest(),
            "first_guess": g, "first_guess_reason": why,
            "file": f["kind"] if f else "unplaced",
            "how": f["layout"].how[p] if f else "",
        })
    with open(os.path.join(out, "block_map.csv"), "w", newline="", encoding="utf-8") as fh:
        import csv
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    summary = {
        "blocks": len(R.blocks),
        "files": [{k: f[k] for k in ("kind", "ok", "note")} | {"blocks": sum(1 for x in f["layout"].at if x)}
                  for f in R.files],
        "unplaced": [b.name for b in R.unplaced],
        "input": R.input,
        "log": R.log,
    }
    with open(os.path.join(out, "summary.json"), "w", encoding="utf-8") as fh:
        json.dump({"summary": summary, "blocks": rows}, fh, indent=1)
    return summary
