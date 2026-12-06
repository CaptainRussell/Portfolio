# Block Recovery Toolkit (Course Project 3, Option 2)

*Created by Captain Scott Russell for CPRE 5360.*

A file-system analysis toolkit for file recovery. It takes a pile of shuffled 512-byte
blocks that came from a few files and sorts the blocks into one set per file. It was built
for the course block set (899 blocks from one PDF, one Word document and one JPEG picture)
and tested on block sets made fresh with a known answer.

It uses only the Python 3 standard library. The blocks are only read, never changed.

## Run it

```
py -3 -m blockrecover CP3-3-blockset.zip --out sorted
```

(`python3` on Mac or Linux.) The input is the ZIP itself or the folder of block files.
To try it without the course set, use `sample-blockset.zip` (167 blocks from a PDF, a Word file
and a picture, made by `eval/make_sets.py`, seed 3; its answer key is `answer_key.csv`).
The output folder holds:

* `report.html`: one offline page with the results. It has three tabs: an overview with each
  set's checks and the input's hashes, a map of every block (point at one to see which file
  it was sorted into and why), and *How it works* in plain words.
* `block_map.csv`: one row per block: its MD5, the first guess from its own bytes, the file
  it was sorted into, and the reason.
* `summary.json`: the same as data, with the run log.

## How it works

The order of work matters: the PDF first, then the Word file from what is left, then the
picture from what is left after that. A quick first guess from each block's own bytes is
kept beside it for comparison, but it never decides anything.

**PDF.** A PDF carries its own map. The first block gives the file's length; the
cross-reference tables give the offset of every object; each object starts with
`N 0 obj`. So most blocks are matched by reading that map. The insides of streams (page
drawings, fonts, pictures) are not on the map. For those, each remaining block is tried
and the stream is decoded to see whether it still makes sense. The course file's streams
are RC4-encrypted with an empty user password (it may be opened but not copied), so each
candidate is first decrypted with the key bytes for its exact place. What "makes sense"
depends on the stream:

| Stream | Test |
|---|---|
| Page drawings, object lists | PDF syntax, each operator with the right number of operands |
| TrueType fonts | table directory, table checksums, glyph structure, signature records (ASN.1 DER) |
| Colour profiles (ICC) | tag table, tag types, curve shapes, padding |
| Other compressed data | the compressor's habits: a wrong block "spells out" repeats a real compressor would copy |
| JPEG pictures inside the PDF | the picture's rows must join without seams |
| XML metadata | readable UTF-8 text |

At the end of each stream its own check must pass: zlib's Adler-32 checksum, or the
picture's end marker right after its last row. A block only joins the PDF's set when it
passes these checks.

**Word.** A `.doc` file is a small file system (Compound File). The first block names the
blocks holding the allocation table (FAT), and the FAT lists every stream's chain of blocks.
Word's header (FIB) then gives the offset of each table it keeps; one of them lists every
paragraph end, so each text block is matched by the exact positions of its paragraph marks.
Text blocks without a paragraph mark are matched by how their words join the blocks around
them, numbered tables by their numbers, and empty areas take the all-zero blocks.

**JPEG.** By elimination. Once the PDF and Word sets are confirmed, the blocks left over
form the picture's set. The header block is found by the JPEG signature (FF D8 FF), and
each block's reason notes whether its bytes look like JPEG picture data (every FF byte
followed by 00). The toolkit does not put the picture, or any file, back in order.

## Browser edition

`BlockRecovery.html` is the same toolkit as one offline web page. Open it in a browser and
drop the ZIP (or all the block files) on it. Nothing is uploaded; the work runs on your
computer. While it works it shows the pile of blocks, each one leaving the pile when it is
sorted into a file's set. At the end it offers the block map, the summary and the report
(also shown in its *Report* tab). It gives the same block map as the command line.

The page is built from `web/` with `py -3 web/build.py`. The JavaScript in `web/src/`
mirrors the Python modules one for one, and `tests/test_web.py` runs it under Node to check
that both editions sort every block the same way, for the same reason.

## Results

See `RESULTS.md` (course set and evaluation sets).

## Tests

```
py -3 -m unittest discover -s tests
```

The JPEG tests need Pillow, and the browser-edition tests need Node. Put the course block set at `tests/data/CP3-3-blockset.zip`
(it is not in the repository) to run the end-to-end check on it.

To build evaluation sets with a known answer (needs LibreOffice and Pillow, used only to
make the test files) and score the toolkit on them:

```
py -3 eval/make_sets.py --out eval/sets --seeds 1 2 3
py -3 eval/evaluate.py eval/sets/set01 eval/sets/set02 eval/sets/set03 --out eval/results.json
```
