# Boron concentration replaces the fixed excess

The fixed core value of ADR 0004 becomes a function of the boron concentration in the coolant: +1800 pcm at 825 ppm, with a worth of 12 pcm per ppm at 292 °C at every concentration. The moderator coefficient follows the concentration, so at other temperatures a ppm is worth more or less. A fixed worth at 292 °C keeps the presets and scenarios valid and is easy for an operator to learn; the reference data gives 11 to 14 pcm per ppm, and the changing moderator coefficient is the effect the operator can notice.

The first part is in place: each preset holds a concentration, which balances it with its rods on whole steps and lasts until another preset is loaded. Borating and diluting, the readout and controls, mixing, the moderator coefficient following the concentration and the alarms are still to come (#11).

No interlock limits dilution and a scram does not borate, so the core can be diluted until it is critical with all rods in, or until a scram can no longer shut it down. The operator gets an alarm instead, but only while all rods are fully in: withdrawing the shutdown banks alone more than doubles the count rate, so a wider alarm would ring at every startup. The mistake stays possible, and is not announced once any rod is out.
