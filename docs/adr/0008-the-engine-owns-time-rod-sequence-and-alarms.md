# The engine owns time, the rod sequence and the alarms

Behind the boundary of ADR 0001, the engine is a plain function that advances one 0.1 s step (ADR 0005), wrapped in a clock that applies the playback speed. The board never steps it: playback speed, pause included, is a command, and headless scenarios call the step directly. It runs on the main thread behind an interface that would also work from a web worker or a server, and plant time stands still while the browser tab is hidden. A session and every loaded preset start at 1×, not paused: on a paused plant a scram latches but no rod drops, which looks like a fault.

The operator picks the control bank sequence, one bank or one group and holds a lever to in or out; the engine sets the speed. Each bank has two groups, except shutdown banks SC, SD and SE, which have one. Selecting a single group is a deliberate departure from the real plant, whose bank selector has no such position. The sequence applies bank order and overlap to wherever the rods are: withdrawing moves the first control bank that is not fully out, and the next joins once it passes the overlap point; inserting works in reverse. A kept sequence position would have to refuse or jump after single groups had been moved.

Alarm states and a time-stamped event log are in the engine, not the board, so headless tests see them and the end of a session is explained from the log. A snapshot is a complete read-only copy in display units, about ten a second, with the reason anything is blocked, so the board calculates no physics. A refused command changes nothing.

The board presents the sequence as the preferred way to withdraw the rods and shows positions in percent withdrawn; single groups stay free to use (`docs/plant/rod-withdrawal.md`).
