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

The operator opens this as a reference card with a button on the board. Where the button sits and how the card looks is still to be designed.
