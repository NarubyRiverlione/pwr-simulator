# Browser only, with the engine behind commands and snapshots

The simulator runs entirely in the browser, without a server: there is one operator, the calculation is light, and a static site is enough to host it. The UI only sends commands to the engine and only reads snapshots from it, as if the engine were remote, so it can move to a server later if several people run one plant or it has to keep running with the browser closed.

The board calculates no physics, but it may work with readings it has shown: it divides count rates for the 1/M plot, and a trend subtracts an earlier reading from the present one.
