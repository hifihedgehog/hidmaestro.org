# XUSB companion

*`HMXInput.dll`, the second driver of an Xbox 360 controller, gives it the interface that XInput reads.*

## Which controllers have one

The ten Xbox 360 profiles have it, and so does any profile of your own with
`"xinput": { "via": "xusbCompanion" }`, whatever its vendor ID is
([the `xinput` block](../profiles/profile-system.md#xinput)). Xbox One and newer controllers get their
slot from Windows' own `xinputhid.sys`. The seven wired ones have a companion for `Windows.Gaming.Input`
alone ([below](#on-a-wired-xbox-one-or-series-controller)). On the USB/IP driver there is no companion. The controller is
an Xbox 360 USB device there, and Windows' `xusb22.sys` serves it.

A real Xbox 360 controller is one device for XInput and HID, because its driver is a bus driver in the
kernel. A user-mode driver cannot create child devices, and `mshidumdf.sys` keeps XUSB requests away
from a user-mode HID driver. So the companion is a second device, `SWD\HIDMAESTRO\<token>`. It has
the controller's [identity](swdevice-and-pnp.md#stable-device-identity) and reads its
[shared memory](shared-memory-protocol.md). Since 2.4.4 the controller's HID device stands below it, as a
real one's stands below the device of `xusb22.sys`, and both are in the controller's own container.

---

## How programs find it

XInput looks for devices with the interface `{EC87F1E3-C13B-4100-B5F7-8B84D54260CB}`. The
companion registers it when it starts.

`Windows.Gaming.Input` lists a device if its class is on a fixed list, or if the name `xinputhid`
stands in the `UpperFilters` of the device or of one above it. Since 2.4.4 the companion has the class
that Windows gives a real Xbox 360 controller, `XnaComposite`, `{D61CA365-5AF4-4486-998B-9DB4734C6CA3}`.
It is on the list, and Device Manager shows the companion under "Xbox 360 Peripherals".
`Windows.Gaming.Input` counts the HID device below the companion to the same controller. So a game finds
the controller once, with input and rumble.

GameInput keeps one entry for each container. It lists the controller once, as an Xbox 360 pad with two
motors. In 2.4.3 the HID device was beside the companion and in another container, and GameInput listed
an Xbox 360 pad twice, once as an Xbox One pad with trigger motors.

---

## On a wired Xbox One or Series controller

Windows gives a real one two devices. `Windows.Gaming.Input` reads the first, with the controller's own
product ID, such as 0B12 for the Series X|S. XInput and HID programs read the HID device below it, with
02FF. `Windows.Gaming.Input` leaves that HID device out, because a device above it has the setup class
`XboxComposite`, `{05f5cfe2-4733-4950-a6bb-07aad01a3a84}`.

Since 2.4.4 the seven wired profiles have the same arrangement. A software device of that class without a
driver, `SWD\HIDMAESTRO_GIP\<token>`, is above the controller's own device, and a companion beside it
gives `Windows.Gaming.Input` the product ID. The companion refuses the kind of handle XInput opens, so
the controller keeps the one XInput slot of its HID device. Rumble that reaches the companion comes to
your program as the output report `xinputhid.sys` writes for the same request.

This companion also has the name `xinputhid` in its `UpperFilters`. GameInput takes the controller for an
Xbox One pad by it, with a motor in each trigger. The filter driver itself attaches only to HID devices.

The SDK looks for the class in the computer's `Windows.Gaming.Input.dll`. A Windows whose library lacks
it would list the controller twice. The controller has no companion there, and `Windows.Gaming.Input`
reads 02FF.

---

## The requests

| Request | Code | Answer |
|---|---|---|
| `GET_INFORMATION` | `0x80006000` | 12 bytes: one controller, and its IDs |
| `GET_INFORMATION_EX` | `0x8000E3FC` | The same in up to 64 bytes |
| `GET_CAPABILITIES` | `0x8000E004` | 24 bytes, or 36 with IDs and flags for a larger buffer |
| `GET_BATTERY_INFORMATION` | `0x8000E018` | Four bytes: a version, the battery's type and its level |
| `GET_LED_STATE` | `0x8000E008` | `00 00 06` |
| `GET_STATE` | `0x8000E00C` | The 29 bytes below |
| `WAIT_FOR_INPUT` | `0x8000E3AC` | The same 29 bytes, as soon as something changes |
| `SET_STATE` | `0x8000A010` | None. The five bytes go to your program |
| `WAIT_GUIDE` | `0x8000E014` | Refused. XInput then reads the Guide button from the state |
| `POWER_INFO` | `0x80006380` | Accepted without an effect |

Microsoft has not published these requests. The codes and layouts were read from `xinput1_4.dll` and
`xusb22.sys` and compared with real controllers.

The first four answers come from the profile. The model
[`profiles/models/xusb-companion.json`](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/models/xusb-companion.json)
holds a wired gamepad's bytes and the places where a profile's own subtype, flags, battery, IDs and
revision go.
So `xbox-360-wheel-v1` says it is a wheel and `xbox-360-wireless` that it is wireless.

---

## Input

The SDK writes each input twice, as the profile's own report and in a 14-byte form for the companion.
Since 2.4.4 it makes that form of a frame from `SubmitRawReport` too, from the frame's own fields.
The companion turns it into the state:

| Offset | Content |
|---|---|
| 0 | Version, `03 01` |
| 2 | 1 |
| 4 | `FF`, no headset |
| 5 | Packet number, 32 bits. It goes up by one when the state changes |
| 10 | Length of what follows, `14` |
| 11 | Buttons, as in XInput's `wButtons`. Guide is `0x0400` |
| 13, 14 | Left and right trigger, 0 to 255 |
| 15, 17, 19, 21 | Left stick X and Y, right stick X and Y, signed 16 bits |
| 23 | Zeros |
| 28 | 1 while the Share button of a wired Series controller is down, otherwise 0 (since 2.4.4) |

`GET_STATE` answers at once. `WAIT_FOR_INPUT` stays open until the state changes. The SDK wakes the
companion for a new input only while such a request is open, and the companion then answers every open
one with the same state. Each program gets every state it has not seen yet, also one that came between
two of its requests.

`Windows.Gaming.Input` first sends a `WAIT_FOR_INPUT` whose fourth byte is 2. Its answer comes at once,
with 3 at offset 2, and tells it that input may begin.

---

## Rumble

`XInputSetState` arrives as `SET_STATE`. The companion puts the bytes into the output ring as they are,
and your program receives them as `HMOutputSource.XInput`
([Output passthrough](../sdk/output-passthrough.md)). It checks at most twice a second that its number
still belongs to a profile with a companion, so one that Windows has not removed yet sends no rumble
to the next controller.

---

## Its process

Each companion runs in a `WUDFHost.exe` of its own, at high priority, for the reason the HID driver has
one ([Architecture overview](architecture-overview.md#processes-and-rights)). An Xbox 360 controller
therefore has two such processes, and so has a wired Xbox One or Series controller.

---

## What is tested

S60 checks the battery and light answers byte by byte and through XInput and SDL. S109 creates all ten
profiles on both drivers and compares their capabilities, one input, one rumble packet and their
names. S105 compares the USB form of the ten with dumps of real devices, and 20,000 states with the
companion's ([Testing and verification](testing-and-verification.md)).

The source is
[`driver/companion.c`](https://github.com/hifihedgehog/HIDMaestro/blob/master/driver/companion.c), and
the package
[`driver/hidmaestro_xusb.inf`](https://github.com/hifihedgehog/HIDMaestro/blob/master/driver/hidmaestro_xusb.inf).

---

*Last updated for HIDMaestro 2.4.5.*
