# Look: turn switches on a painted steel desk

A prototype of 2 January 2027, on the page "Steam generation" only. Nothing here is decided for the plant on `dev`; this records the look so that it can be picked up again after trying something else.

**The question:** does the board read and work better with turn switches and red and green indicators than with push buttons and one yellow light?

**Where it stands:** the owner likes the selectors (AUTO / MANUAL), prefers the pistol grips with a round plate, and of four panel looks the painted steel desk is the one that connects.

![The steel desk at 1920 px](images/steel-1920.png)

## The idea

The page is **one object**, not a set of cards: a sheet of painted steel in which the switches and gauges are mounted, as in a control room of the 1970s. The light says what the plant does, and the position of a handle says what the operator chose.

## Colours of the light

On `dev`, yellow means three things: running, selected and warning. Here each has its own colour.

| Light | Meaning |
|---|---|
| Red | Live: running, open |
| Green | At rest: stopped, shut |
| Grey | The equipment does not do what was last asked |
| Amber | Standby, or the bypass valve shut off or limited |
| White | The selected mode |

Red is not danger: at full power a healthy board is mostly red. Danger is an alarm window with text, in the header.

While the isolation valves travel, their red and green lamps are both lit.

## Switches

**Selector**, for a choice that stands: AUTO / MANUAL, PRESSURE / TEMPERATURE, NORMAL / OVERRIDE and OFF / STANDBY / ON. A light metal knob with a black bar that stays where it is put. Mode selectors have a white lamp at each position.

**Pistol grip**, for a command: STOP / START and SHUT / OPEN. A black bar on a round black plate that turns 45° and springs back to the middle.

**Knob** LOWER / HOLD / RAISE, for a value: as on `dev`.

Selectors and grips turn by a click on a side of the handle, a click on a label or the arrow keys. A selector also turns by a drag sideways.

### The indicator of the feed pumps

The feed pumps are the worked example. They have no lamps: one window above the grip, between STOP and START, is the only readout.

| Last command | Pump | Window |
|---|---|---|
| Start | Running | Red |
| Stop | Stopped | Green |
| Start | Stopped: tripped, or the start was refused | Grey |

Turning the handle to STOP accepts a trip, and the window goes green.

Pump 1 tripped, and pump 2 running:

![Feed pump 1 grey, feed pump 2 red](images/feed-pumps-tripped.png)

Pump 2 while its handle is held at STOP:

![The handle of feed pump 2 turned to STOP](images/feed-pumps-turned.png)

## The steel desk

- **Surface:** one sheet in sea green, `#a3b8ab` running to `#8ea598`, down to the bottom of the window.
- **Sections:** parted by cream lines of 3 px, `#e9e6d2`. No boxes, gaps or shadows between them.
- **Titles:** engraved name plates in black, `#17191a`, with white capitals and a screw at each end.
- **Readouts:** the green LCD and its scale, unchanged.

## Looks that were not chosen

**Black bolted modules:** lamps and LCDs stand out best, but the black switches sink into the background.

![Black bolted modules at 1280 px](images/modules-1280.png)

**A colour per system,** with the title on a band at the side: brown for steam, blue for feedwater. The most practical one, and by far the lowest. The idea of a colour per system could still be added to the name plates of the steel desk.

![A colour per system at 1280 px](images/zones-1280.png)

## Screen sizes

All looks fit at 1920 x 1080. At 1280 x 720 each of them scrolls:

| Look | Scrolls by |
|---|---|
| Painted steel desk | 128 px |
| Black bolted modules | 117 px |
| Colour per system | 39 px |

Part of this comes from the plate "Feed pumps", which is on the page "Secondary loop" on `dev` and was added here as the example.

![The steel desk at 1280 px](images/steel-1280.png)

## Still open

- **Refused or tripped:** both show grey. The owner suggested a barred window for a refused command.
- **Colour blindness:** in the window, red and green differ by colour only. A small ON or OFF in it would solve that.
- **Grey may be too quiet** for a pump that trips at full power. A slow blink until the handle is turned is untried.
- **The other switches:** the isolation valves and the start-up feed pump still have separate lamps.
- **The header** is still light grey and does not belong to the desk.
- **Empty steel** at the bottom at 1920 px: the sections could spread over the full height, with the same kind of switch in one row.
- **The overview diagrams** show running and open in green (ADR 0015), the opposite of this page.
- **Green** also marks the safe band on the scales.

## To see it

Run `pnpm dev` and open `/prototypes/turn-switches/`. It starts at 100 % power on the page "Steam generation", with the steel desk.

The purple bar switches to the push buttons of `dev` and to the other looks, trips feed pump 1, or refuses its start.

The code is in `prototypes/turn-switches/`, with a page of its own and a copy of `Board.tsx`. It is not built into the published site. It is throwaway: it has no tests, and lint and the type check leave it out. Build it anew in `src/`, do not move it there.

The other alternative is [the computer console](computer-console.md).
