# Rod clusters per bank and group

Research for [issue 13](https://github.com/NarubyRiverlione/pwr-simulator/issues/13), 22 December 2026.

## Verdict

**The prototype's bank totals are right:** control A to D 4/8/8/5, shutdown SA to SE 8/8/4/4/4, together 53 (Wolf Creek USAR [R1]).

**Not every bank has two groups.** SC, SD and SE are single groups of four. Bank D splits unevenly, 2 and 3.

These are SNUPPS figures. No source naming Sizewell B's banks was found, so using them for Sizewell B rests on its SNUPPS design basis (see [reference-plant.md](reference-plant.md) on branch `research/reference-plant`). The total of 53 does not prove it: see "Two layouts give 53".

## Table

| Bank | Clusters | Groups | Group 1 | Group 2 | Tag |
|---|---|---|---|---|---|
| Control A | 4 | 2 | 2 | 2 | SNP |
| Control B | 8 | 2 | 4 | 4 | SNP |
| Control C | 8 | 2 | 4 | 4 | SNP |
| Control D | 5 | 2 | 2 | 3 | SNP |
| Shutdown SA | 8 | 2 | 4 | 4 | SNP |
| Shutdown SB | 8 | 2 | 4 | 4 | SNP |
| Shutdown SC | 4 | 1 | 4 | | SNP |
| Shutdown SD | 4 | 1 | 4 | | SNP |
| Shutdown SE | 4 | 1 | 4 | | SNP |
| **Total** | **53** (control 25, shutdown 28) | **15** | | | DER |

Tags are those of `reference-plant.md`: SZB Sizewell B, SNP SNUPPS sister plant (Callaway, Wolf Creek), W4 generic Westinghouse four-loop, DER derived, ASM assumed.

## Sources per question

### Clusters per bank

Wolf Creek USAR Figure 4.3-36 [R1] has a core map and a table: A 4, B 8, C 8, D 5 (25); SA 8, SB 8, SC 4, SD 4, SE 4 (28). The banks are named A to D and SA to SE, also in the Callaway FSAR §4.3.2.5 [R2].

### Groups

- Callaway Technical Specification Bases B 3.1.4 [R3]: all control banks and shutdown banks A and B have two rod groups; C, D and E have one. B 3.1.5 says the same.
- Callaway FSAR §4.3.2.5 [R2]: every bank has two groups "with the exception of shutdown banks SC, SD, and SE".
- NRC manual Figure 8.1-3 [R4] lists the groups per power cabinet. SC, SD and SE appear only as group 1, four rods each. Only D (group 1 = 2, group 2 = 3) and SE are marked `*SNUPPS`. The other splits are unmarked, common to both layouts, and add up to the Wolf Creek bank totals [R1].
- NRC manual §8.1.5 [R4]: shutdown banks C and D hold four rods each and are not divided into groups (generic example, without SE).

**Disagreement:** the Wolf Creek USAR text (§4.3.2.5, page 4.3-27) [R1] says each bank "is composed of two subgroups", with no exception. It is taken here to be loose wording: two Callaway documents state the exception explicitly, and the cabinet figure for SNUPPS agrees with them.

### The centre cluster

The centre position (H8) belongs to bank D [R1]. The 2/3 split is sourced [R4], but no source read says which group holds H8. By symmetry it is group 2: the centre plus one diagonal pair of the other four (D4, M4, D12, M12), with group 1 the other pair (DER).

## Two layouts give 53

Figure 8.1-3 [R4] shows two four-loop layouts:

| Layout | D | SE | Total |
|---|---|---|---|
| Unmarked values (generic, W4) | 4 + 5 = 9 | none | 53 |
| `*SNUPPS` values | 2 + 3 = 5 | 4 | 53 |

So a plant with 53 clusters may have either. The prototype's numbers are the SNUPPS layout.

## Conflicts with current decisions

Reported only; none of these files was edited.

1. **ADR 0008, "each bank has two" groups.** False for SC, SD and SE. The engine, the group selection and the core display must all allow a bank with one group.
2. **ADR 0008, moving one group.** A departure from the real plant rather than an error. The bank selector switch described in manual §8.1.4.1 [R4] selects manual, automatic or one bank; it has no position for a single group.
3. **`docs/mockups/operator-board.html`**
   - `BANKS` has SC, SD and SE as `[2,2]`; they are one group of `[4]`.
   - `BANKS` has D as `[3,2]`; group 1 is 2 and group 2 is 3.
   - `preset()` gives every bank two positions, and `inserted()` counts each group as half the bank's worth. Both assume two groups, and D's two are not equal.
   - Its header already says the rods per bank are unverified.
4. **`GLOSSARY.md`.** "Rod group: part of a bank" is slightly off for SC, SD and SE, where the group is the whole bank. Note also that the FSARs use "group" and "bank" as synonyms [R2], unlike the glossary.

A side note for `reference-plant.md`, which gives 64 steps/min for the shutdown banks: that is manual §8.1.4.1, while §8.1.8 says banks C and D are normally set to 72 [R4].

## Not sourced

- Anything about Sizewell B's own banks. One web search found nothing.
- Which D group holds the centre cluster.
- Not opened: Wolf Creek and Callaway chapter 7.7, Wolf Creek's Technical Specification Bases, NRC manual §3.1. Callaway's Figure 4.3-36 was not in the chapter 4 file read, so the counts rest on the Wolf Creek figure.

## Sources

Opened and read. Page numbers called "PDF page" count from the start of the file. The BEAVRS benchmark was not used (57 clusters).

- **R1** Wolf Creek Updated Safety Analysis Report, chapter 4: <https://www.nrc.gov/docs/ML0712/ML071270719.pdf>. §4.3.2.5, page 4.3-27, Rev. 12 (PDF page 131); Figure 4.3-36, Rev. 0, a scan read as an image (PDF page 179).
- **R2** Callaway Final Safety Analysis Report, chapter 4: <https://www.nrc.gov/docs/ML1707/ML17072A015.pdf>. §4.3.2.5, page 4.3-29, Rev. OL-21 (PDF page 98).
- **R3** Callaway Technical Specification Bases, B 3.1: <https://www.nrc.gov/docs/ML2119/ML21194A266.pdf>. B 3.1.4 (PDF page 22, Revision 12) and B 3.1.5 (PDF page 31, Revision 10).
- **R4** NRC Westinghouse Technology Systems Manual §8.1, Rod Control System, Rev 0209: <https://www.nrc.gov/docs/ML1122/ML11223A252.pdf>. §8.1.4.1 (PDF pages 9 and 10), §8.1.5 (PDF page 12), §8.1.8 (PDF page 20), Figure 8.1-3 (PDF page 25).
