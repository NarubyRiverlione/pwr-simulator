# Xenon and iodine

Splitting uranium leaves xenon-135 behind, an extremely strong absorber of neutrons. The operator cannot add or remove it. It follows from the power of the last days, and it has to be made up for with rods and boron.

The figures below are those of the simulator, with the model of the [research](../research/xenon.md), fitted to curves for a Westinghouse plant. They are rounded. A power preset starts with the xenon of its power. Cold shutdown, hot standby and critical start on the board with a random [power history](../../GLOSSARY.md): a run at 30 to 100 % power and a scram 2 to 72 hours ago (12 to 72 for cold shutdown). The reactor page shows both figures, never the xenon. Its card "Xenon after a scram" and the [procedure](procedure.md) give what to expect, in ppm of boron.

## Where it comes from and where it goes

```mermaid
flowchart LR
  F[Fission] -- "95 %" --> I[Iodine-135]
  F -- "5 %" --> X[Xenon-135]
  I -- "decays, half in 6.6 h" --> X
  X -- "decays, half in 9.1 h" --> C[Caesium-135, harmless]
  X -- "catches a neutron" --> E[Xenon-136, harmless]
```

- **Iodine is the store.** It does nothing to the reactor itself, but nearly all xenon comes from it, hours later. It follows the power with a delay of some hours.
- **Xenon goes in two ways:** it decays, and neutrons burn it away. At full power burning takes about three quarters of it.
- **That is why a change starts the wrong way round.** Less power means less burning at once, while the iodine of the old power goes on making xenon. So xenon first rises when power falls, and first falls when power rises.

## At steady power

It takes about two days to settle.

| Power | Xenon holds down | In boron |
| ----- | ---------------- | -------- |
| 1 %   | 120 pcm          | 10 ppm   |
| 10 %  | 950 pcm          | 80 ppm   |
| 30 %  | 1880 pcm         | 155 ppm  |
| 50 %  | 2330 pcm         | 195 ppm  |
| 100 % | 2850 pcm         | 250 ppm  |

It does not grow in step with the power: 30 % power has already two thirds of the xenon of full power. For comparison, the four control banks together are worth about 3700 pcm.

## After a scram

Burning stops at once, the iodine goes on. Xenon rises to a peak after 5 to 8 hours and is nearly gone after three days.

```mermaid
xychart-beta
  title "Xenon after a scram from 100 %, 50 % and 30 % (top to bottom)"
  x-axis "Hours after the scram" [0, 4, 8, 12, 16, 20, 24, 30, 36, 48, 72]
  y-axis "pcm held down" 0 --> 5500
  line [2850, 4690, 5150, 4910, 4350, 3680, 3030, 2170, 1510, 690, 130]
  line [2330, 3010, 3070, 2820, 2440, 2040, 1660, 1180, 810, 370, 70]
  line [1880, 2160, 2100, 1880, 1610, 1330, 1070, 760, 520, 230, 40]
```

The steps on the axis are not even: they are 4 hours up to 24 hours, and longer after that.

| Power before | At the scram | Peak, and when       | Back at the value of the scram |
| ------------ | ------------ | -------------------- | ------------------------------ |
| 100 %        | 2850 pcm     | 5150 pcm after 8 h   | after 25 h                     |
| 80 %         | 2700 pcm     | 4350 pcm after 8 h   | after 22 h                     |
| 50 %         | 2330 pcm     | 3100 pcm after 6.5 h | after 17 h                     |
| 30 %         | 1880 pcm     | 2170 pcm after 5 h   | after 12 h                     |
| 10 %         | 950 pcm      | 970 pcm after 2 h    | after 5 h                      |

The higher the power was, the higher the peak: there is more iodine in store.

## What it does to the operator

- **Starting up without xenon:** xenon builds from nothing after you reach power. At 30 % it takes away about 550 pcm in the first 8 hours and 1500 pcm in a day. Dilute or withdraw rods to hold the power.
- **Starting up again within a day:** the reactor becomes critical with the rods further out, or with less boron, than last time. How much depends on the power before and the hours since. The old critical position is no guide.
- **Coming up from the peak:** xenon now falls, by its decay and because the new power burns it. This adds reactivity without anyone touching a control. After a scram from 80 % and a return to 30 % six hours later, it is about 250 pcm in the first hour and 1750 pcm in twelve. Borate or insert rods, or the power climbs.
- **Waiting:** near the peak little changes for some hours. After that, waiting helps an operator who lacks reactivity.
- **Diluting against it is slow:** making up 2850 pcm takes nearly 4 hours at the normal rate, starting from 825 ppm. Borating back takes about 1 hour.
- **Staying shut down:** reactivity that you gave the core by diluting stays when the xenon is gone. **A reactor that is safely shut down at the peak can come close to critical a day or two later**, and cooling down adds more. Borate before the xenon decays.
- **Raising the power:** xenon dips first. From 50 to 100 % it falls about 400 pcm in the first 4 hours, then rises about 900 pcm in the two days after.
- **Lowering the power:** xenon rises first. From 100 to 50 % it is about 700 pcm in 5 hours, then it falls by 1250 pcm.

## No meter

A control room has no instrument for xenon. The operator works it out from the power history, or sees it in what the rods and the boron have to do to keep the reactor critical.
