# Boron dosing

How much to add to change the boron concentration by a chosen amount. Real operators work this out from curves, tables or the plant computer, enter the quantity in a batch counter, and the makeup system stops by itself.

Near 825 ppm with the plant hot:

| To change by 1 ppm | Add                       | Time at the normal rate |
| ------------------ | ------------------------- | ----------------------- |
| Up (borate)        | about 33 L of boric acid  | about 17 s              |
| Down (dilute)      | about 245 L of water      | about 48 s              |

- Each ppm is worth about 12 pcm at 292 °C (ADR 0010).
- The water figure grows as the concentration drops, because there is less boron to wash out. At 475 ppm it is about 425 L.
- The figures follow from 7000 ppm boric acid, 202 t of coolant and the normal rates of 30 gpm (borate) and 80 gpm (dilute). The rates are assumed values (`docs/research/boron.md`).

## In the simulator

The board has a switch with five fixed positions instead of a batch counter, a simplification. Each position shows both amounts, joined by a line: water in blue on the outside, boric acid in orange-brown on the inside. A position changes the concentration about as much either way; the changes hold near 825 ppm with the plant hot:

| Position | Dilute (water)   | Borate (boric acid) | Change             | Use                 |
| -------- | ---------------- | ------------------- | ------------------ | ------------------- |
| 1        | 100 L, 20 s      | 15 L, 8 s           | about 0.4 ppm      | fine trim           |
| 2        | 250 L, 50 s      | 30 L, 16 s          | about 1 ppm        | normal trim         |
| 3        | 1,000 L, 3 min   | 150 L, 1.3 min      | about 4 to 5 ppm   | adjustment          |
| 4        | 5,000 L, 17 min  | 750 L, 7 min        | about 20 ppm       | power change        |
| 5        | 25,000 L, 83 min | 3,500 L, 31 min     | about 100 ppm      | startup or shutdown |

On the board this is a reference card: the "?" button on the Boron control subpanel of the reactor page opens it to the left of that subpanel.
