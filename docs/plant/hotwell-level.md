# Hotwell level when power changes

Why the hotwell level rises when power goes up, while reject is shut and makeup gives nothing. This is normal: no water is short on its way to the deaerator.

At a higher load the steam generators hold less water: 55 t each without load, 45 t each at full load (A) (ADR 0015). While power rises and their level stays on its program, the feedwater flow is a few kg/s below the steam flow. The water they lose arrives in the hotwell as condensate. When power goes down again, the hotwell level falls by as much.

From the "critical" preset to 24 % power in 20 minutes, then held there:

| Time                 | Steam generators | Hotwell | Deaerator |
| -------------------- | ---------------- | ------- | --------- |
| Start                | 236.0 t          | 50.0 %  | 50.0 %    |
| 20 minutes, at 24 %  | 229.0 t          | 51.2 %  | 50.0 %    |
| 30 minutes           | 228.3 t          | 51.3 %  | 50.0 %    |
| 4 hours              | 228.3 t          | 51.3 %  | 50.0 %    |

The steam generators column is the water and steam of all four together. The figures come from a run of the engine with the feedwater following the load by itself; no test guards them.

## Normal or not

- **Normal:** the hotwell level moves while power changes and stops soon after. The deaerator level stays at about 50 %.
- **Too little condensate to the deaerator:** the deaerator level falls while the hotwell level rises. Check the condensate pumps and the deaerator valve.
- **Too little feedwater:** the steam generator level falls below its program while the hotwell level rises. Compare the feedwater flow with the steam flow.

In automatic, reject starts to open at a hotwell level of 58 % and makeup at 44 %, so a normal change of power to 24 % moves neither.
