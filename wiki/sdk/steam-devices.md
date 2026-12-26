# Steam Deck and Steam Controllers

*Valve's own hardware as Steam knows it: the Steam Deck's controls, the Steam Controller of 2015 and the one of 2026.*

![A Steam Deck, its left half drawn in light and its right half solid](/assets/tiles/deck.jpg)

Steam gives Valve's hardware its gyro, trackpads, HD haptics and button prompts. It does so
for the device it recognizes, not for the ID alone: it reads the whole USB configuration,
asks the device questions, and checks the answers. These three profiles pass:

| Profile | Device | What Windows sees |
|---|---|---|
| `steam-deck-composite` | The controls of a Steam Deck, 28DE:1205 | Five interfaces: mouse, keyboard, controller and a serial pair |
| `steam-controller-composite` | The wired Steam Controller of 2015, 28DE:1102 | Three interfaces: keyboard, mouse and controller |
| `steam-controller-2` | The Steam Controller of 2026, 28DE:1302 | One interface for everything |

`steam-deck` and `steam-controller` have the same IDs on a single interface. Steam lists the
first as a generic controller, and SDL passes over the second.

---

## Creating one

```csharp
using var deck = ctx.CreateController(ctx.GetProfile("steam-deck-composite")!);

deck.SubmitState(new HMGamepadState
{
    Axes = HMGamepadStateHelpers.StandardAxes(deck.Profile, leftStickX: 1f),
    Buttons = HMButton.A,
});
```

`SubmitState` fills the device's own report: sticks, buttons, triggers, trackpads and
motion. `SubmitRawReport` takes the whole report as Valve lays it out. Steam's rumble and
haptic commands arrive on `OutputReceived`.

Each device reports on its own clock, as the hardware does: every 4 ms for the Deck and the
2026 controller, and every 9 ms for the one of 2015. While your program sends nothing, the
device repeats your last report.

They run on the USB/IP driver, which the SDK installs at the first create that needs it.

---

## Without Steam

These controllers speak Valve's own protocol. DirectInput, XInput and `joy.cpl` do not read
it, and they do not read the real hardware either. SDL does. A game built on SDL sees them
with Steam closed.

A real Steam Controller acts as a mouse and keyboard until a program turns that off. The
virtual ones never send mouse or keyboard input, so nothing has to be turned off.

---

## The Steam Deck

The profile is a real unit's USB configuration: product name `Steam Controller`, a serial
number, device version 3.00 and 150 bytes of configuration for its five interfaces. The
controller is interface 2, with 64-byte input and feature reports. The serial pair carries
no controller data.

Steam does not only read input from a Deck. It writes a question to the device and reads
the answer. `ID_GET_ATTRIBUTES_VALUES` (`0x83`) asks for the product ID, the date of the
firmware, the board revision and the time between reports. The profile's `featureStubs` hold
the answers of a real Deck, with the time between reports set to the 4 ms this device keeps.
The answers follow the question that was written last (`match: "lastMessage"`), because the
Deck's protocol has no report IDs.

The input report is the 64-byte `ID_CONTROLLER_DECK_STATE`. Its descriptor declares no axes
that Windows could name, so the profile describes the fields itself under `extendedReport`,
and `alwaysArmed` tells the SDK to use them from the first report.

Steam's rumble is `0xEB`, its haptics `0xEA` and its pulses `0x8F`.

---

## The Steam Controller of 2015

SDL accepts this controller only on interface 2, so the profile carries the real unit's
whole configuration: keyboard on interface 0, mouse on interface 1, and the controller on
interface 2. Every descriptor comes from a real unit.

- **One stick, no field for it.** The report sends the stick in the place of the left trackpad while no finger touches that pad. The SDK writes it there.
- **Triggers.** SDL reads the 8-bit trigger values and takes 26000 as fully pressed. The SDK writes those.
- **Answers.** The device gives its product ID, a zero for its capabilities, as two real Valve devices do, and 9000 microseconds between reports, from which SDL works out the rate of the gyro.

A real unit also answers with the dates of its firmware and its boot program and with a
board revision. No public capture of a 2015 unit shows them, so the profile leaves them
out. SDL ignores all three.

---

## The Steam Controller of 2026

SDL calls this one Triton. One interface carries everything, told apart by report ID:

| Report | What it carries |
|---|---|
| `0x42` | The controller's state, 53 bytes |
| `0x40`, `0x41` | Mouse and keyboard |
| `0x43`, `0x45`, `0x79` | Battery, Bluetooth state, wireless state |
| `0x80` to `0x89` | Rumble and haptics, from the computer |
| Feature 1 and 2 | Questions and answers, 63 bytes |

The 372-byte descriptor is that of [OpenPuck](https://github.com/safijari/openpuck), an
emulation of this controller that Steam accepts, and its report IDs match SDL's. The answers
come from two independent readings of real hardware that agree, OpenPuck's and
[sc2-research](https://github.com/CouchTurtle/sc2-research)'s.

**The firmware date stays current.** Steam offers an update to every unit whose firmware
differs from the one it ships. With Steam installed, the virtual controller answers with the
build that Steam's `hardwareupdater.cfg` names, read at each request, so Steam finds nothing
to update. Without Steam it answers with the build of the captured unit.

**Text answers.** The question `0xAE` asks for a string by number. The profile answers the
three that a real unit has, among them its serial number, and says "not set" to every other
one as a real unit does.

**Time.** The report's timestamp counts microseconds and stands still while Steam has the
motion sensor switched off.

---

## What is tested

Battery scenario S52 creates each device, drives it with `SubmitState`, reads the report
back from Windows and decodes it with SDL's own arithmetic: both ends of each stick, and a
trigger pulled and let go. It also measures each device's clock. S62 runs Steam's firmware
updater against the 2026 controller and requires that it finds no update.

`ValveWireCheck.exe --monitor <profile>` does the same by hand and prints what a game built
on SDL would read.

---

*Last updated for HIDMaestro 2.4.3.*
