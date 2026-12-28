# DualShock 3 and pressure

*A DualShock 3 with pressure-sensitive buttons, in the form PCSX2 and RPCS3 read.*

![A DualShock 3, its left half drawn in lines of light and its right half real](/assets/hero/ds3-half.jpg)

Every face button, bumper and D-pad direction of a DualShock 3 knows how hard it is
pressed. HIDMaestro has two profiles of the controller, and both carry that pressure:

| Profile | What a program sees | Use it for |
|---|---|---|
| `dualshock-3-full` | The form that Sony's sixaxis.sys and DsHidMini's SXS mode present on Windows: a 12-byte joystick report, and the controller's own 49-byte report as feature report 0 | PS3 emulators. PCSX2 and RPCS3 read pressure this way |
| `dualshock-3` | The controller's own USB descriptor and its own 49-byte report `0x01` | Programs that read the native report |

Both also carry motion, the battery, rumble and the player lights.

---

## Pressing a button halfway

```csharp
var ds3 = ctx.GetProfile("dualshock-3-full")!;
using var pad = ctx.CreateController(ds3);

var state = new HMGamepadState
{
    Axes = HMGamepadStateHelpers.StandardAxes(ds3, leftTrigger: 0.5f),
    Buttons = HMButton.A,      // Cross, pressed
    PressureA = 180,           // how hard Cross is pressed
    PressureDpadUp = 90,       // pressure on a button that is not pressed yet
};
pad.SubmitState(in state);
```

Ten fields carry pressure from 0 to 255:

- `PressureA` (Cross), `PressureB` (Circle), `PressureX` (Square) and `PressureY` (Triangle)
- `PressureLeftBumper` (L1) and `PressureRightBumper` (R1)
- `PressureDpadUp`, `PressureDpadRight`, `PressureDpadDown` and `PressureDpadLeft`

L2 and R2 take their pressure from the triggers.

A pressed button whose pressure is 0 is sent as 255, so a program that knows only pressed
and released presses every button fully. A pressure above 0 is sent as given, whether or
not the button is pressed.

### Motion and battery

Motion comes from `AccelX`, `AccelY` and `AccelZ` at 8192 counts per g, and from `GyroYaw`
at 16 counts per degree per second, the units the DualShock 4 and DualSense profiles use.
The profile converts them to the DualShock 3's own sensors, 113 counts per g and 123 for
90 degrees per second, as Linux's `hid-sony.c` and RPCS3 do. A DualShock 3 has one gyro
axis, so `GyroPitch` and `GyroRoll` are not sent.

The battery byte reads 0xEE, charging, at every level, and 0xEF with `BatteryFull`, as a
DualShock 3 on a cable reports.

---

## Rumble and lights

Rumble and light writes arrive on `OutputDecoded` as report `0x01`, on both profiles:

| Field | Meaning |
|---|---|
| `rightMotorOn` | The small motor, 0 for off or 1 for on |
| `rightMotorDuration` | How long the small motor runs, 0xFF forever |
| `leftMotorForce` | The large motor, 0 to 255 |
| `leftMotorDuration` | How long the large motor runs, 0xFF forever |
| `ledBitmap` | The player lights: light 1 is 0x02, light 2 is 0x04, light 3 is 0x08 and light 4 is 0x10 |

`dualshock-3` decodes the report that a program writes with `WriteFile` or
`HidD_SetOutputReport`. `dualshock-3-full` also takes the commands of sixaxis.sys.

---

## In PCSX2 and RPCS3

PCSX2 reads controllers through SDL. On Windows it turns on SDL's sixaxis driver
(`SDL_HINT_JOYSTICK_HIDAPI_PS3_SIXAXIS_DRIVER`) and treats a controller as
pressure-sensitive when SDL reports a PS3 controller with 16 axes and 11 buttons. Its
automatic mapping then puts the ten pressure axes on Cross, Circle, Square, Triangle, L1,
R1 and the D-pad. SDL with those settings opens `dualshock-3-full` as exactly that
controller.

RPCS3 has a DualShock 3 handler in its pad settings. On Windows it looks for
054C:0268 and polls feature report 0xF2 for buttons, sticks, the twelve pressure bytes,
motion and the battery. Its rumble and light writes come back on `OutputDecoded`.

SDL's own PS3 driver does not open `dualshock-3` on Windows. It first reads feature
reports 0xF2 and 0xF5, which the controller's own descriptor does not declare, so Windows
refuses both.

---

## The native report, byte by byte

`dualshock-3` sends all 49 bytes of report `0x01` from the first frame. The native report
inside `dualshock-3-full` is the same for the same state. Byte 0 is the report ID.

| Bytes | What `SubmitState` puts there |
|---|---|
| 2 | Select (`Back`), L3 (`LeftStick`), R3 (`RightStick`) and Start in bits 0 to 3, and the D-pad's up, right, down and left from `Hat` in bits 4 to 7 |
| 3 | L2, R2, L1 (`LeftBumper`), R1 (`RightBumper`), Triangle (`Y`), Circle (`B`), Cross (`A`) and Square (`X`) in bits 0 to 7. L2 and R2 are set while their trigger byte is above 0 |
| 4 | PS (`Guide`) in bit 0 |
| 6 to 9 | The left stick's X and Y, then the right stick's, 0x80 at rest |
| 14 to 17 | The D-pad's pressure: up, right, down, left |
| 18, 19 | L2 and R2, the trigger values |
| 20 to 25 | The pressure of L1, R1, Triangle, Circle, Cross and Square |
| 30 | The battery |
| 41 to 48 | Accelerometer X, Z and Y, then the yaw rate, each 10 bits and big-endian, 0x0200 at rest |

The other `HMButton` bits set nothing. The trigger values come from the axes that the
profile's `axisMap` names, Rx and Ry. `HMGamepadStateHelpers.StandardAxes` puts them there,
and the right stick keeps Z and Rz. `SubmitRawReport` takes the whole 49-byte report with
its ID, or the 48 bytes after it.

Before 2.4.1 the profile sent buttons by their number, so `A` pressed Select, and bytes 10
to 48 stayed 0.

Since 2.4.4 `dualshock-3` also answers feature reports as the real controller does. Report
`0x01` identifies it. A write to `0xEF` selects one of its sixteen memory pages, and the next
read of `0xEF` returns that page. Page `0xA0` has the calibration of the motion sensors. Earlier
releases answered report `0x02`, which this controller does not have, and a read of it fails now.

---

## How it works

The profiles hold all of this as data, and the driver has no DualShock 3 code. The
`stateBlock` of `dualshock-3-full` is the native report, which `SubmitState` fills, and a
raw submit is that state block. The SDK then builds two things from it, as DsHidMini's SXS
mode does:

- an input report of 12 bytes: the buttons, the hat, the sticks and four inverted pressure bytes.
- a feature reply, the native report with its first two bytes set to 0x00 and 0x3F, the motion words turned little-endian, and accelerometer X mirrored.

The descriptor declares no report IDs, so Windows hands every feature read to the driver
as report 0, whatever ID the program asked for. A read of 0xF2 therefore returns the same
report, as it does on DsHidMini.

Output arrives as report 0 with a sixaxis.sys command in its first byte. Command 2 sets the
motors, and what follows its three-byte header is the body of the native output report.
Command 1 sets the four player lights. Both come out of `OutputDecoded` as report `0x01`.

The profile is
[`profiles/sony/dualshock-3-full.json`](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualshock-3-full.json).

---

## What is tested

Battery scenario S64 compares the native report with the offsets that SDL, Linux and RPCS3
read, every pressure byte included, and the joystick report and feature reply with
DsHidMini's conversions. On a live controller it runs RPCS3's read sequence, rumble and
light writes in SDL's form and in RPCS3's, and SDL with PCSX2's settings: a PS3 controller
with 16 axes and 11 buttons, and every pressure axis at the value submitted. The probe is
[`test/probes/ds3_sixaxis_check`](https://github.com/hifihedgehog/HIDMaestro/tree/master/test/probes/ds3_sixaxis_check).

PCSX2 and RPCS3 themselves have not been run with it.

The motion words of the feature reply are little-endian, as DsHidMini sends them and RPCS3
reads them. SDL's sixaxis driver expects them big-endian, so motion does not come through
right there. PCSX2 uses no motion.

---

*Last updated for HIDMaestro 2.4.4.*
