# What each API sees

*One controller, read by DirectInput, XInput, SDL, browsers and Windows.Gaming.Input: what each of them gets, and where it comes from.*

![A DualSense, one half drawn in lines of light and the other half solid](/assets/hero/dualsense-half.jpg)

A game finds each controller once, whatever it reads it with.

| Read through | PlayStation, Switch, wheels, sticks | Xbox 360 | Xbox One, Series, Elite, Adaptive |
|---|---|---|---|
| XInput | Not visible | A slot, separate triggers, Guide button | The same |
| DirectInput | The axes and buttons of the real descriptor | A gamepad gives a game 5 axes with both triggers on Z, and 10 buttons | 5 axes with both triggers on Z, 16 buttons |
| SDL 3 | SDL's own driver for the model, or DirectInput | Through XInput | Through XInput |
| `Windows.Gaming.Input` | `RawGameController`, and `Gamepad` where Windows has a mapping | `Gamepad` | `Gamepad` |
| Chrome and Edge | Through Raw Input | Standard layout | Standard layout |

---

## XInput

XInput does not read HID. It looks for devices with the XUSB interface and gives the first four of
them a slot, from 0 up.

An Xbox 360 profile gets that interface from [the XUSB companion](xusb-companion.md), and so can any
profile of your own. For the newer Xbox controllers Windows loads its own driver, `xinputhid.sys`,
on top of HIDMaestro's device, as it does for a real one.

---

## DirectInput

DirectInput builds its axes and buttons from the HID descriptor, always in the order X, Y, Z, Rx, Ry,
Rz and two sliders. A catalog profile carries the descriptor of the real device, so a game's own
bindings for that device fit.

### The triggers of an Xbox controller

A real Xbox controller shows DirectInput both triggers on one axis, Z. The left trigger moves it up
from the middle, the right one moves it down, and pressing both cancels out. `Windows.Gaming.Input`
and browsers need two separate values.

HIDMaestro's Xbox profiles have both. On HIDMaestro's own driver the report of `xbox-360-wired`,
`xbox-360-type2` and `xbox-360-wireless` holds each trigger once more besides the combined Z axis, on
the HID axes Vx and Vy. Those are meant for velocities, and the joystick state a game reads through
DirectInput has no place for them. So the game gets the five axes of the real controller, and
**Game Controllers** (`joy.cpl`) shows the same five.

DirectInput does count the two. A program that asks it for the number of axes is told 7, and finds
"X Velocity" and "Y Velocity" in the list of objects. A real controller has 5 there, and so do the
three profiles on the USB/IP driver. SDL's raw input driver reads the two triggers from Vx and Vy.
`Windows.Gaming.Input`, and Chrome and Edge through it, get them from
[the XUSB companion](xusb-companion.md).

### Names

The name in **Game Controllers** (`joy.cpl`) belongs to a vendor and product ID, not to one device.
The SDK sets it while the controller exists and then puts the old one back.
[Name override](../sdk/oem-name-override.md) shows how to choose it.

---

## SDL and HIDAPI

SDL recognizes a controller by its vendor and product ID and by its bus. For 29 profiles it uses its
own driver for the model, with motion, touchpad, lights and rumble. Among them are the DualSense, the
DualShock 4, the Switch Pro Controller, the Joy-Con and the Stadia controller. It reads Xbox
controllers through XInput and the rest through DirectInput.

HIDAPI leaves out every device with `&IG_` in its path. That is the mark of an Xbox controller, which
XInput already serves.

### Bluetooth

A controller often sends other reports over Bluetooth than over USB. HIDAPI and SDL find out which by
looking at the *compatible IDs* of the device above the HID device. A Bluetooth profile has the IDs of
a real one there:

| `bluetoothTransport` | Hardware ID | Compatible ID |
|---|---|---|
| `classic` | `BTHENUM\{00001124-0000-1000-8000-00805f9b34fb}_VID&0002054c_PID&0ce6` | `BTHENUM\{00001124-0000-1000-8000-00805f9b34fb}` |
| `le` | `BTHLEDevice\{00001812-0000-1000-8000-00805f9b34fb}_Dev_VID&02045e_PID&0b13_REV&0523` | `BTHLEDevice\{00001812-0000-1000-8000-00805f9b34fb}` |

The computer needs no Bluetooth radio for this. The catalog has 26 Bluetooth profiles, 18 classic and
8 Low Energy. A USB profile has an ID at that place that says USB, and HIDAPI reads its bus there too.

---

## Browsers

Chrome and Edge choose the way they read a controller by its model. This is how Chromium's source
stood in October 2026:

| Controller | Read through | Vibration from a page arrives as |
|---|---|---|
| Xbox | `Windows.Gaming.Input` | The packet a game sends: source `XInput` for Xbox 360, `HidOutput` for the newer ones |
| DualShock 4 | Raw Input | The controller's own output report |
| Switch Pro Controller, Joy-Con | The browser's Nintendo code | The controller's own rumble report |
| Stadia | Raw Input | Output report `0x05` |
| DualSense and all others | Raw Input | Nothing, because the browser sends them none |

All of it reaches your program through [`OutputReceived`](../sdk/output-passthrough.md). A page sees up
to eight controllers since version 155, and four before that.

The browser gives a page the *standard* layout for controllers it knows, in the order the web standard
prescribes. Others are listed with their axes and buttons as they come.

---

## Windows.Gaming.Input

This interface lists every game controller as a `RawGameController`. It is also a `Gamepad`, with named
sticks and buttons, if it is an Xbox controller or if Windows has a mapping for its IDs. Windows has
one for the first DualShock 4 and for the Switch Pro Controller over Bluetooth. It has none for the
DualSense, real or virtual.

Your own IDs have no mapping either. For a profile built in code with the usual gamepad layout, the SDK
adds one while the controller exists. The layout is two sticks on X, Y, Z and Rz, triggers on Rx and
Ry, a hat and at least ten buttons.

GameInput, Microsoft's newest interface, reads the same devices and the same mappings. It keeps one
entry for each device container, and takes a controller's vendor and product ID from the name of its HID
device. Since 2.4.4 every controller on HIDMaestro's own driver has a container of its own and its IDs in
that name, as a real one has. A game that is already running then sees a new controller, and reads its own
vendor and product ID. Through 2.4.3 such a game did not see a controller without XInput until it was
started again, and a game started later read 0000:0000 from a USB one.
[SwDevice and PnP](swdevice-and-pnp.md#two-ways-to-make-a-device) lists the devices with a container of
their own.

An Xbox 360 controller is one device to GameInput since 2.4.4, an Xbox 360 pad with two motors and the
IDs 045E:028E, `xbox-360-wireless` too. With 2.4.3 GameInput listed an Xbox 360 pad twice, once as an
Xbox One pad with trigger motors. On the USB/IP driver, where Windows' own driver runs it,
`xbox-360-wireless` is two devices there, the receiver as 045E:028E and the pad as 045E:02A1.

A wired Xbox One or Series controller has its own product ID here, such as 0B12 for the Series X|S, where
XInput and HID programs read 02FF. A real one reads the same way. On HIDMaestro's own driver a Windows
whose `Windows.Gaming.Input` lacks the setup class of a wired Xbox controller reads 02FF here too
([XUSB companion](xusb-companion.md#on-a-wired-xbox-one-or-series-controller)). GameInput reads the
controller's own product ID on both drivers. Since 2.4.4 it also reads the version number of the seven
wired profiles, `xbox-series-xs-bt` and `xbox-elite-v2-bt-v2` on HIDMaestro's own driver, where it read 0.
It reads 0 from the three classic Bluetooth ones, since a real one's hardware IDs have no version number.

An Xbox 360 controller gives its input here to the program in front alone when Windows' own driver runs
it, a real one as well as one on the USB/IP driver. On HIDMaestro's own driver a program in the
background gets the input too. A wired Xbox One or Series controller reaches a program in the background
on both drivers.

---

## The same on both drivers

On the USB/IP driver Windows' own drivers run the controller, so every program reads it as it reads the
real one. HIDMaestro's own driver gives the same names, IDs, version numbers and connection, for all 247
profiles that can be created. S115 compares both with a recorded list. [Platform support](../start/platform-support.md#what-differs-between-the-two)
has what is left.

---

## What is tested

| Scenario | What it checks |
|---|---|
| `S115_Identity_Fidelity` | Creates all 247 ready profiles and compares what HIDAPI, XInput, `Windows.Gaming.Input`, SDL and Chrome call them with a recorded list, and what GameInput lists for Xbox controllers and for controllers of other makers, on each driver |
| `S108_Bluetooth_Identity` | The 26 Bluetooth profiles read as Bluetooth on each driver |
| `S67_Wgi_Mapping` | What `Windows.Gaming.Input` reads from an Xbox 360 controller, a DualSense and a profile built in code |
| `S40_Xbox_Combined_Trigger` | Every control of the Xbox 360 pads, wheels, flight stick and guitars, against what Windows' own driver was measured to do |
| `S34_Trigger_Live_Check` | Each trigger arrives as it was sent |

`scripts/verify.py` in the repository reads running controllers through XInput, DirectInput, HIDAPI,
`Windows.Gaming.Input` and a browser, and compares the answers.

---

*Last updated for HIDMaestro 2.4.5.*
