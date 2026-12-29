# 1/M plot

How operators predict where a core goes critical. Below critical the source range count rate settles higher the closer the core is to critical. 1/M is the count rate of the first point divided by the count rate now: it starts at 1 and is 0 at critical. The line through the last two points reaches 0 at the predicted critical position.

## In the simulator

Measured from Hot standby at 825 ppm, shutdown banks fully out, with a point after every 100 control bank steps and a settled count rate. The core went critical at about 500 steps.

| Point at  | Predicted critical |
| --------- | ------------------ |
| 100 steps | 919 steps          |
| 200 steps | 664 steps          |
| 300 steps | 599 steps          |
| 400 steps | 468 steps          |

- The first predictions are much too high.
- The count rate settles within about 1 minute far from critical and takes about 5 minutes close to it. A count taken too early predicts critical too high.
- A point is placed by the control bank steps only, so the shutdown banks are out before the first point.

The prediction against boron has not been measured.

On the board this is a reference card: the "?" button on the 1/M plot of the reactor page opens it left of the plot.
