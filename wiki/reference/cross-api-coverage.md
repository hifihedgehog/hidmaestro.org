# What each API sees

*One controller, read by DirectInput, XInput, SDL, browsers and Windows.Gaming.Input: what each of them gets, and where it comes from.*

![A DualSense, one half drawn in lines of light and the other half solid](/assets/hero/dualsense-half.jpg)

A game finds each controller once, whatever it reads it with.

| Read through | PlayStation, Switch, wheels, sticks | Xbox 360 | Xbox One, Series, Elite, Adaptive |
|---|---|---|---|
| XInput | Not visible | A slot, separate triggers, Guide button | The same |
| DirectInput | The axes and buttons of the real descriptor | 5 axes with both triggers on Z, 10 buttons | 5 axes with both triggers on Z, 16 buttons |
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

HIDMaestro's Xbox profiles have both. Besides the combined Z axis, the report holds each trigger once
more, on the HID axes Vx and Vy. Those are meant for velocities, and DirectInput does not list them.
So a game that reads DirectInput sees the five axes of the real controller, and everything else gets
two triggers.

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
8 Low Energy.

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

GameInput, Microsoft's newest interface, reads the same devices and the same mappings.

---

## Where the default driver differs from a real device

On the USB/IP driver Windows' own drivers run the controller, so every program reads it as it reads the
real one. On HIDMaestro's own driver these readings differ:

| What a program reads | Difference | Profiles |
|---|---|---:|
| The bus in HIDAPI | "Unknown" in place of USB. SDL still says USB | 199 |
| The name in `Windows.Gaming.Input` | The name of the controller, where Windows calls a real one "HID-compliant game controller" | 92 |
| The DirectInput name in SDL | Without the manufacturer | 55 |
| Version numbers of an Xbox 360 controller | HID version 0100 and XInput revision 0110, for 0000 and the controller's own | 10 |
| The product ID of a wired Xbox One or newer controller in `Windows.Gaming.Input` | `02FF`, the ID of its HID device | 7 |
| How a Bluetooth Xbox controller is connected, in XInput and `Windows.Gaming.Input` | Wired | 5 |

A program that needs the reading of the real device asks for the other driver:

```csharp
var profile = ctx.GetProfile("xbox-series-xs-bt")!;
var pad = ctx.CreateController(profile, null, HMBackend.Usbip);
```

---

## What is tested

| Scenario | What it checks |
|---|---|
| `S115_Identity_Fidelity` | Creates all 247 ready profiles and compares what HIDAPI, XInput, `Windows.Gaming.Input`, SDL and Chrome call them with a recorded list, on each driver |
| `S108_Bluetooth_Identity` | The 26 Bluetooth profiles read as Bluetooth on each driver |
| `S67_Wgi_Mapping` | What `Windows.Gaming.Input` reads from an Xbox 360 controller, a DualSense and a profile built in code |
| `S40_Xbox_Combined_Trigger` | Every control of the Xbox 360 pads, wheels, flight stick and guitars, against what Windows' own driver was measured to do |
| `S34_Trigger_Live_Check` | Each trigger arrives as it was sent |

`scripts/verify.py` in the repository reads running controllers through XInput, DirectInput, HIDAPI,
GameInput and a browser, and compares the answers.

---

*Last updated for HIDMaestro 2.4.4.*
