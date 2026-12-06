"""Score the toolkit on block sets whose answer is known.

For each set: run the toolkit, then compare with the answer key.
  sorted right     the block was put in the set of the file it came from
The first-pass guess is scored too, so the gain from the files' own structure is visible.

    py -3 eval/evaluate.py eval/sets/set01 eval/sets/set02 ... --out eval/results.json
"""

import argparse
import csv
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

from blockrecover import recover  # noqa: E402


def score(d, progress=None):
    t = time.time()
    R = recover.run(os.path.join(d, "blocks"), progress=progress)
    took = time.time() - t
    key = {}
    with open(os.path.join(d, "answer_key.csv"), newline="") as fh:
        for r in csv.DictReader(fh):
            key[r["block"]] = r["file"]
    placed = R.placed()
    out = {"set": os.path.basename(d), "seconds": round(took, 1), "blocks": len(key), "files": {}}
    out["first_guess_right"] = sum(1 for b, f in key.items() if R.guesses[b][0] == f)
    out["first_guess_unsure"] = sum(1 for b in key if R.guesses[b][0] == "unsure")
    out["sorted_right"] = sum(1 for b, f in key.items() if b in placed and placed[b][0]["kind"] == f)
    for kind in sorted(set(key.values())):
        f = next((x for x in R.files if x["kind"] == kind), None)
        mine = {b.name for b in f["layout"].at if b} if f else set()
        truth = {b for b, k in key.items() if k == kind}
        out["files"][kind] = {"blocks": len(truth), "found": f is not None, "checked": bool(f and f["ok"]),
                              "sorted_right": len(mine & truth), "wrongly_included": len(mine - truth)}
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sets", nargs="+")
    ap.add_argument("--out", default=None)
    a = ap.parse_args()
    results = []
    for d in a.sets:
        r = score(d)
        results.append(r)
        print(json.dumps(r))
    if a.out:
        with open(a.out, "w") as fh:
            json.dump(results, fh, indent=1)


if __name__ == "__main__":
    main()
