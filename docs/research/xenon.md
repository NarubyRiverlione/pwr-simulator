# Xenon and iodine

Research for milestone M2.6, 28 December 2026. What it means for the operator is in [docs/plant/xenon.md](../plant/xenon.md).

## Verdict

- **Good data for this type of plant.** The NRC manual for a Westinghouse plant [X1] gives the worth of xenon against power, after a trip, and after a return to power. No Sizewell B data was looked for.
- **Two values in the state are enough**, iodine and xenon, each with one equation. One fitted number, R = 3.5, reproduces the published steady values and peaks within about 5 %.
- **Worth:** 2850 pcm at steady full power, about 5000 pcm at the peak after a trip from there.
- **Samarium: leave it out.** At power it is constant and already hidden in the fixed excess; after a shutdown it changes over days.
- **It matters now, before the turbine.** At 30 % power, which the bypass can take, xenon already has two thirds of its full-power worth.

Tags as in [reference-plant.md](reference-plant.md): **W4** generic Westinghouse four-loop, **PWR** general, **DER** derived here, **ASM** assumed.

## 1. Nuclear data

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Share of the xenon that comes from iodine / directly from fission | 95 % / 5 % | PWR | [X2] p. 35 |
| Fission yield, tellurium-135 (taken as iodine) / xenon-135 | 5.9 % / 0.3 % ([X2]: about 6 % / 0.3 %) | W4 | [X1] §2.1.7.1 |
| Half-life, iodine-135 | 6.57 h ([X1]: 6.6 h) | PWR | [X2] p. 35 |
| Half-life, xenon-135 | 9.10 h ([X1]: 9.1 h) | PWR | [X2] p. 35 |
| Capture cross section, xenon-135 | 2.6 million barns | W4 | [X1] §2.1.7.1 |
| Iodine burned by neutrons | small enough to leave out | PWR | [X2] p. 35 |

## 2. Published behaviour

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Steady worth at 10 / 30 / 50 / 100 % power | about 940 / 1900 / 2400 / 2850 pcm | W4 | [X1] Fig. 2.1-12 (read off graph) |
| Time to settle after a start-up | about 48 h; [X2] 40 to 50 h | W4 | [X1] §2.1.7.1, [X2] p. 40 |
| Peak after a trip from 100 / 80 / 50 % | about 5030 / 4250 / 3040 pcm | W4 | [X1] Fig. 2.1-14 (read off graph) |
| Time of the peak | 8 or 9 h; [X2] says 10 to 11 h, and about 10 h | W4 | [X1] §2.1.7.1, [X2] p. 38, 42 |
| Free of xenon | about 3 days | W4 | [X1] §2.1.7.1, [X2] p. 39 |
| Power up from 50 to 100 % | lowest after 4 to 6 h, settled in 40 to 50 h | PWR | [X2] p. 40 |
| Power down from 100 to 50 % | highest after 7 to 8 h, settled in 50 to 60 h | PWR | [X2] p. 41 |

The graphs disagree a little: Fig. 2.1-13 and 2.1-14 start from about 2900 pcm at full power, Fig. 2.1-12 has 2850.

## 3. Proposed model

Iodine `I` and xenon `X` are kept in pcm of the xenon they are or will become, so no neutron flux or core volume is needed. `P` is the reactor power as a fraction of full power, from fission only and without decay heat.

```
dI/dt = 0.95 · S · P − λi · I
dX/dt = 0.05 · S · P + λi · I − λx · (1 + R · P) · X
S = 2850 · λx · (1 + R)
```

- `λi` = ln 2 / 6.57 h and `λx` = ln 2 / 9.10 h.
- `R` is how much faster xenon burns than it decays at full power. **R = 3.5 (A)**, fitted. It stands for a burning rate of 7.4e-5 per second.
- `S` follows from the 2850 pcm at full power. Steady at any power: `X = 2850 · P · (1 + R) / (1 + R · P)`.

Compared with the source (DER):

| | Model | [X1] |
|---|---|---|
| Steady, 10 / 30 / 50 % | 950 / 1880 / 2330 pcm | 940 / 1900 / 2400 pcm |
| Peak from 100 % | 5150 pcm at 8.2 h | 5030 pcm at 8 to 9 h |
| Peak from 80 % | 4350 pcm at 7.7 h | 4250 pcm |
| Peak from 50 % | 3100 pcm at 6.4 h | 3040 pcm |
| 48 h after a trip from 100 % | 690 pcm | about 800 pcm |

R = 3 gives a peak of 4750 pcm, R = 4 one of 5550 pcm. After a drop from 100 to 50 % the model peaks at 5.4 h, earlier than the 7 to 8 h of [X2].

**Time step:** the quickest rate is 1e-4 per second, so any step of the engine is far below what these equations need, also at 300× speed.

**Left out:** differences within the core. Real xenon can make the power swing from one side to the other, with a period of about 15 hours [X2] p. 39. The engine has one power for the whole core.

## 4. Samarium-149

- Stable, so only neutrons remove it. Steady it holds down about 650 pcm at **every** power [X1] §2.1.7.1. A constant belongs in the fixed excess of [ADR 0010](../adr/0010-boron-replaces-the-fixed-excess.md).
- After a shutdown from full power it rises to about 1050 pcm, over about 10 days ([X1] Fig. 2.1-19, read off graph). A first start-up settles in about 20 days [X2] p. 45.
- Recommended: leave it out. A session lasts hours to days of plant time, in which it moves by at most some 400 pcm.

## 5. What it does to this simulator

- **Room to beat the peak: enough.** At the clean critical position about 1800 pcm of control rods is still in the core. For the peak of 5150 pcm that leaves about 3350 pcm, or 280 ppm of dilution, from 825 to 546 ppm. That takes about 4.6 h at the normal rate, during which the xenon moves on (DER).
- **A trap: diluted, then left.** At 546 ppm with the xenon gone, all rods in leave a margin of only about 900 pcm hot. A cooldown adds about 1050 pcm ([reference-plant.md](reference-plant.md), section 5), so the reactor would become critical cold with all rods in. That is a real lesson for the operator. It needs at least a warning, or a line in the procedure.
- **Presets:** hot standby and cold shutdown are now without xenon. The power presets stand for "a long run there", so with xenon they need less boron: about 80 ppm less at 10 %.
- **Scenarios:** those that stay at power for hours will drift. The recorded runs change only with the owner's approval.
- **The block and scram limits** need no change: xenon is slow.

## 6. Random history at the start

Decided by the owner on 28 December 2026: a session on the board starts with a random xenon challenge, and a hidden URL parameter gives a start without xenon, for tests that can be repeated.

Recommended:

- **Draw the history, not the amount of xenon:** the power before the scram and the hours since. Iodine and xenon follow from the equations. A bare amount says nothing about iodine, and so not whether xenon is still rising.
- **The draw is made outside the engine**, which gets the iodine and xenon as part of the start state. The engine stays without randomness (ADR 0001), and the scenarios start clean by default.
- **The board shows the history**, for example "Scram 6 h ago, after a long run at 80 %", and never the xenon itself.

The questions below were answered on 29 December 2026 in [ADR 0018](../adr/0018-xenon-and-a-random-power-history.md), which goes before the recommendations here.

1. **Which presets get a random history?** Recommended: hot standby and critical. Cold shutdown takes hours to heat up, so give it a longer time since the scram. The power presets get the steady xenon of their power.
2. **Does decay heat follow the same history?** Recommended: yes, or the board contradicts itself. The presets start without it below power.
3. **What does the parameter look like?** Recommended: `?xenon=off` for a start without xenon, and a second form that fixes a history, such as `?xenon=80,6` for 80 % and 6 hours, so that a challenge can be tested and repeated.
4. **Does "without xenon" mean only at the start, or never?** Recommended: only at the start; it then builds up as normal.
5. **What range is fair?** Recommended: 30 to 100 % and 2 to 72 hours, tried in a prototype.
6. **The procedure (#139)** is written for a clean start. Its chapter "Approach to critical" then has to say what to do with xenon.

## Sources

- **X1** NRC, Westinghouse Technology Systems Manual, section 2.1, Reactor Physics Review, Rev 1208: <https://www.nrc.gov/docs/ML1122/ML11223A207.pdf> (B2 in [boron.md](boron.md)). Text and figures 2.1-12 to 2.1-15 and 2.1-19 read.
- **X2** DOE Fundamentals Handbook, *Nuclear Physics and Reactor Theory*, volume 2, DOE-HDBK-1019/2-93, module 3, pages 34 to 47: <https://www.osti.gov/servlets/purl/10144945>. Read from scanned text; its figures were not read.
