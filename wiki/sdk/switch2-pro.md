# Switch 2 Pro with motion

*Nintendo's Switch 2 Pro Controller as it appears over USB, with the motion that Steam and SDL read.*

![A Switch 2 Pro Controller, its left half drawn in lines of light and its right half real](/assets/hero/switch2pro-half.jpg)

A real Switch 2 Pro Controller stays silent until a program sends it a start sequence
through its second USB interface. HIDMaestro has two profiles of it, one with that
interface and one without:

| Profile | What a program sees | Use it for |
|---|---|---|
| `switch2-pro-controller-composite` | Both USB interfaces, and reports with motion once a program starts the controller | Steam, and SDL built with libusb |
| `switch2-pro-controller` | One HID interface that reports from the start, without motion | DirectInput, Raw Input, Windows.Gaming.Input, browsers, and SDL once your program registers the profile's `sdlMapping` |

The two do not overlap. A program that never sends the start sequence sees the first one
as a controller that does not report, as it sees the real one on Windows.

---

## Sending input and motion

```csharp
var pro2 = ctx.GetProfile("switch2-pro-controller-composite")!;
using var pad = ctx.CreateController(pro2);

var state = new HMGamepadState
{
    Axes = HMGamepadStateHelpers.StandardAxes(pro2, rightTrigger: 1f),
    Buttons = HMButton.A,
    AccelGY = 1.0f,    // at rest: gravity reads along +Y
    GyroDpsX = 100f,   // turning about X at 100 degrees per second
};
pad.SubmitState(in state);
```

Buttons follow the labels on the controller:

| On the controller | In `HMGamepadState` |
|---|---|
| A, B, X, Y | `HMButton.A`, `B`, `X`, `Y` |
| Plus and Minus | `Start` and `Back` |
| Home, Capture and C | `Guide`, `Share` and `Misc1` |
| L and R | `LeftBumper` and `RightBumper` |
| ZL and ZR | The triggers, pressed above 0 |
| GL and GR | `LeftPaddle` and `RightPaddle` |
| D-pad | `Hat` |

The sticks use the whole 12-bit range with their center at 0x800.

Motion is `AccelGX`, `AccelGY` and `AccelGZ` in g, and `GyroDpsX`, `GyroDpsY` and
`GyroDpsZ` in degrees per second, in SDL's directions. SDL reads each value back on the
axis it was submitted on, with its sign: 1 g as 9.807 m/s², and 100 degrees per second as
1.745 radians per second. The reports carry motion while a program has the controller's
motion sensor switched on, which SDL and Steam do when they start it.

The controller sends a report every 4 ms, however often your program submits. A submit
replaces the state that the next report is built from.

`SubmitRawReport` and `SubmitRawExtendedReport` take the profile's 24-byte state block
(buttons, 12-bit sticks and motion counts) and throw `ArgumentException` for any other
length, because the controller decides which report goes out.

---

## Rumble

Rumble is output report `0x02`, one block for each motor. `OutputDecoded` reports it as
`leftMotor` and `rightMotor`, 0 to 255. `leftMotor` follows SDL's low-frequency value and
`rightMotor` its high-frequency value: `SDL_RumbleGamepad(0x8000, 0x4000)` decodes to 127
and 64, and a stop to 0 and 0. `OutputReceived` carries the whole report.

---

## Steam and SDL

Steam adds it as a Nintendo Switch Pro Controller and gives it the Switch Pro
configurations. It starts the controller with the same commands as SDL, sets the player
light and reads 250 reports a second.

SDL needs the second interface, which on Windows means SDL built with libusb. Windows
gives the interface to WinUSB by itself, from the controller's own Microsoft OS 1.0
descriptors, with no driver to install.

Which report carries the motion depends on the reader. The Steam client of December 21,
2026 and SDL's source since November 17, 2026 read it from report `0x09`, and earlier ones
from report `0x05`. HIDMaestro sends it in both since 2.4.3. SDL reads 100 degrees a second
from report `0x09` as 99.7 to 100, because it divides 800 samples a second by the 3 or 4
samples of a report as whole numbers.

---

## How it works

The profile runs on the USB/IP driver, like the
[controllers with sound](usb-audio-composite.md). Its descriptors are those of a real
controller on firmware 1.1.5, byte for byte, from a capture of a console driving one.
Interface 0 is HID, with the 97-byte report descriptor that `switch2-pro-controller` also
has. Interface 1 is class 0xFF with a bulk OUT and a bulk IN endpoint.

A program sends commands on bulk OUT, an 8-byte header and data, and reads each reply on
bulk IN. The controller answers each one as it arrives: the flash reads with its serial
number and stick calibration, the features it switches on, the report it selects, the
player lights and the firmware version. Nothing goes out on its interrupt endpoint until
the start command. From then on it sends one report every 4 ms from a high-resolution
timer, report `0x09` until a program selects report `0x05`, each built from your newest
state.

In report `0x05` the motion timestamp advances 4000 microseconds with each report, and SDL
passes it on as the time of each sample, so the reports have to be 4 ms apart in real
time. That is why the clock belongs to the controller and not to your submit rate.

Report `0x09` carries motion as a real controller sends it there. Byte 15 holds the length
of the motion block: 30 while the sensor is on and 0 while it is off. The block, bytes 16
to 45, has the number of the newest sensor sample, the samples since the last report, the
accelerometer and an orientation. It has no gyro. A program works the turning rates out
from one report's orientation to the next, so HIDMaestro turns the orientation by the rates
you submit, over 800 samples a second.

All of it is data in the profile
[`switch2-pro-composite.json`](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/switch2-pro-composite.json):
the registers, the flash image, the command rules and the 64-reply queue are its
`protocol`, the two reports are programs in its `inputReports`, and the rumble is a
`decoder`. [Report formats](../profiles/report-formats.md#reports-the-device-builds-itself)
explains them, and `protocol.orientation` is open to any profile that sends its own
reports on a clock.

---

## Limits

- Headset sound, NFC, pairing, firmware updates and the magnetometer are not emulated.
- Read whole 64-byte packets from the second interface. A read of fewer than 64 bytes that a program gives up can still return old bytes.
- Both profiles give HIDMaestro's own serial number, where a real controller gives `00`. PadForge's SDL finds the second interface of a controller by that number, and it could not tell apart two controllers that both give `00`.

---

## What is tested

Battery scenario S65 checks the profile without a driver and then on a live controller:

- Both descriptors against the capture, silence until the start command, every command, the flash image, the 4 ms clock, and the motion in both reports.
- Windows' HID driver on interface 0 and WinUSB on interface 1, and one serial number in the USB string, the HID string and the flash.
- PadForge's SDL3 with libusb: it opens as a Nintendo Switch Pro Controller, reads 1 g and 100 degrees a second back within 1 percent on every axis, reads every button, stick and trigger, and rumbles.
- SDL built from its source of December 24, 2026 with libusb, which reads the motion from report `0x09`.
- Two of these controllers at once, each answering for itself.
- The Steam client, which adds the controller, starts it and reads its motion for eight seconds.

A real Switch 2 Pro Controller has not been run beside it. The probe is
[`test/probes/switch2_composite_check`](https://github.com/hifihedgehog/HIDMaestro/tree/master/test/probes/switch2_composite_check).

---

*Last updated for HIDMaestro 2.4.5.*
