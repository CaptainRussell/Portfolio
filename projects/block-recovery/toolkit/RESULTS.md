# Results

*Block Recovery Toolkit. Created by Captain Scott Russell for CPRE 5360.*

## The course block set (CP3-3-blockset.zip, MD5 017c90727e8dfcb757ae189cacc74c18)

899 blocks of 512 bytes. No answer key is given, so each set is judged by the file's own
internal checks.

| File | Blocks | How the set was confirmed |
|---|---|---|
| PDF | 271 | 31 compressed streams pass zlib's Adler-32 checksum after RC4 decryption; 5 embedded JPEGs end exactly at their last row; the XML metadata decrypts to clean UTF-8 |
| Word | 284 | FAT chains, directory, FIB, bin tables and all 48 formatting pages agree; all 135 text blocks are matched by their paragraph-mark positions |
| JPEG | 344 | by elimination: the blocks left after the PDF and Word, with the header block found by its signature |

The three sets account for all 899 blocks (271 + 284 + 344), so there were no
unallocated or stray blocks, as the assignment says.

## First guess compared with the final answer

Before sorting, each block is guessed from its own bytes (signatures, keywords, readable
text, randomness, the JPEG rule that every FF byte is followed by 00):

| Final set | guessed PDF | guessed Word | guessed JPEG | unsure |
|---|---|---|---|---|
| PDF | 244 | 0 | 0 | 27 |
| Word | 0 | 269 | 0 | 15 |
| JPEG | 0 | 1 | 176 | 167 |

Content alone gets 689 of 899 blocks right (77%), leaves 209 undecided (23%) and gets one
wrong (a JPEG block guessed as Word). The undecided ones are mostly encrypted PDF data and
JPEG data, which look the same (random-looking bytes). The structural step settles every one.

## Evaluation on sets with a known answer

Each set is made fresh by `eval/make_sets.py`: a LibreOffice PDF with text, an embedded
font and a picture, a LibreOffice `.doc`, and a Pillow JPEG landscape, cut into 512-byte
blocks, shuffled and renamed, with the answer kept aside. Results are in
`eval/results.json`.

| Set | Blocks | First guess right | Sorted right |
|---|---|---|---|
| set01 | 204 | 123 (60%) | 183 (90%) |
| set02 | 209 | 114 (55%) | 197 (94%) |
| set03 | 173 | 118 (68%) | 173 (100%) |
| **All** | 586 | 355 (61%) | 553 (94%) |

*Sorted right* means the block is in the set of the file it came from.

* **The one systematic failure is two pictures in one pile.** In sets 01 and 02 the PDF
  holds its own (unencrypted) JPEG, and the separate JPEG's data blocks decode as plausible
  continuations of it, so some were taken into the PDF's set (21 sorting errors in set01,
  12 in set02). The course PDF is encrypted, so its stream blocks cannot be confused with
  the separate picture's, and the problem does not arise there.
* **Content alone is not enough.** The first guess from each block's own bytes gets 61%
  right; using the files' own structure raises sorting to 94%.

The sample set on the project page (`sample-blockset.zip`, 167 blocks, seed 3) sorts
167 of 167 right in both editions.
