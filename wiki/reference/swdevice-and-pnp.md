# SwDevice and PnP

*How a virtual controller comes to exist in Windows, and what gives it the same identity every time.*

## The devices of a controller

On HIDMaestro's UMDF2 driver a controller is one device, an Xbox 360 controller is two, and a wired Xbox
One or Series controller is three. Below it is the HID device that programs open. These are the devices
of controller number 0 for six profiles:

| Profile | Device | What it is |
|---|---|---|
| `dualsense` | `SWD\VID_054C&PID_0CE6\HM_0000` | HIDMaestro's driver on a software device |
| | `HID\VID_054C&PID_0CE6\1&74102611&0&0000` | The HID device |
| `dualsense-bt` | `SWD\{00001124-0000-1000-8000-00805f9b34fb}_VID&0002054c_PID&0ce6\HM_0000` | HIDMaestro's driver on a software device, under a Bluetooth name |
| `logitech-g502-hero` | `SWD\VID_046D&PID_C08B\HM_0000` | HIDMaestro's driver on a software device |
| | `HID\VID_046D&PID_C08B\1&74102611&0&0000` | The HID device |
| `xbox-360-wired` | `SWD\HIDMAESTRO\HM_0000` | The [XUSB companion](xusb-companion.md), a software device of the class Windows gives a real Xbox 360 controller |
| | `SWD\VID_045E&PID_028E&REV_0114&IG_00\HM_0000` | Below it, HIDMaestro's driver on a software device |
| | `HID\VID_045E&PID_028E&REV_0114&IG_00\1&74102611&0&0000` | The HID device |
| `xbox-series-xs` | `SWD\HIDMAESTRO_GIP\HM_0000` | A software device without a driver, of the class Windows gives a wired Xbox controller |
| | `SWD\HIDMAESTRO_VID&045E_PID&0B12_VID_045E_PID_02FF&IG_00\HM_0000` | Below it, HIDMaestro's driver on a software device |
| | `HID\HIDMAESTRO_VID&045E_PID&0B12_VID_045E_PID_02FF&IG_00\1&74102611&0&0000` | The HID device, with Windows' own `xinputhid.sys` |
| | `SWD\HIDMAESTRO\HM_0000` | The XUSB companion, [for `Windows.Gaming.Input`](xusb-companion.md#on-a-wired-xbox-one-or-series-controller) |
| `xbox-series-xs-bt` | `SWD\{00001812-0000-1000-8000-00805f9b34fb}_Dev_VID&02045e_PID&0b13_REV&0523_000000000000\HM_0000` | HIDMaestro's driver on a software device, with Windows' own `xinputhid.sys` |
| | `HID\{00001812-0000-1000-8000-00805f9b34fb}&Dev&VID_045e&PID_0b13&REV_0523&000000000000&IG_00\1&74102611&0&0000` | The HID device |

A descriptor with several top-level collections gives several HID devices, each with `&ColNN` after
the name.

On the USB/IP driver the controller is a USB device under the virtual host controller, such as
`USB\VID_054C&PID_0CE6\<serial number>`. Windows builds everything below it, as for a real one. The number
in this name is HIDMaestro's or the profile's `serialString`. A program that asks the HID device gets the
one a real device gives, where the profile [names it](../profiles/profile-system.md#the-serial-number).

---

## Two ways to make a device

Windows has two functions for a device without hardware. `SetupDiCreateDeviceInfoW` makes one under
`ROOT`. `SwDeviceCreate` makes a *software device* under `SWD`, and only this one takes a
*container ID*, the value that says which devices belong to one piece of hardware. A device under
`ROOT` is always in the computer's own container, like the keyboard built into a laptop.

These devices need a container of their own and are therefore software devices:

| Device | What its own container changes |
|---|---|
| Xbox One, Series, Elite and Adaptive | XInput numbers a controller in the computer's container from the second slot on. With its own container the first controller gets slot 0, and four fill all four slots |
| Xbox 360 | The same in XInput. GameInput makes one controller of its two devices, because they share the container |
| Every other gamepad, wheel and stick, and every keyboard | GameInput keeps one entry for each container. A game that is already running does not see a controller in the computer's container until it is started again |
| A mouse, or a keyboard with a mouse part | On a laptop with a touchpad, Windows 11 ignores left clicks of a mouse in the computer's container for about 0.7 s after a typed letter. A mouse with its own container keeps them |

A touchscreen, a touchpad or a pen that a program builds is made under `ROOT`.

The two devices of an Xbox 360 controller are in one container, and so are the three of a wired Xbox One
or Series controller. Games find one controller. Only the companion of an Xbox 360 controller holds an
XInput slot, and `Windows.Gaming.Input` counts the HID device below it to the same controller
([XUSB companion](xusb-companion.md)). Through 2.4.3 the device with HIDMaestro's driver was under `ROOT`,
beside the companion and in the computer's container.

### What the names do

`&IG_00` marks an Xbox controller. HIDAPI, SDL and Chrome skip a HID device with it in its path, because
they read that controller through XInput. Without it they would list the controller twice.

In `VID_045E_PID_02FF&IG_00` an underscore stands where hardware IDs have `&`. Windows registers a
software device named `VID_…&PID_…&IG_…` and never starts it. With a version number between, it
starts one. An Xbox 360 controller has such a name, `VID_045E&PID_028E&REV_0114&IG_00`.

GameInput takes a controller's vendor and product ID from the name of its HID device. The HID device of a
real USB controller with one interface is named `VID_vvvv&PID_pppp`, and a USB profile's has the same name
since 2.4.4. A wired Xbox One or Series controller has its own IDs first in its name for that reason. The
version number comes from the first hardware ID of the device above, `root\VID_vvvv&PID_pppp&REV_rrrr`
for a USB profile. Through 2.4.3 a USB profile's name was `HIDCLASS`, and GameInput read 0000:0000 and
version 0. For an Xbox 360 controller GameInput takes the version number from the companion's first
hardware ID. The seven wired Xbox One and Series profiles, `xbox-series-xs-bt` and `xbox-elite-v2-bt-v2`
have one in theirs since 2.4.4. The three classic Bluetooth Xbox profiles have none, like a real one.

A Bluetooth profile has the name that a real Bluetooth device has at that place, so programs that read
the path find the right IDs:

| Bluetooth | Name | Parts |
|---|---|---|
| Classic | `{00001124-0000-1000-8000-00805f9b34fb}_VID&ssssvvvv_PID&pppp` | `ssss` is `0002` for a vendor ID of the USB-IF and `0001` for one of the Bluetooth SIG |
| Low Energy | `{00001812-0000-1000-8000-00805f9b34fb}&Dev&VID_vvvv&PID_pppp&REV_rrrr&000000000000` | The profile's version number, and zeros for the address |

A Bluetooth Low Energy Xbox controller has the name of a real one's Bluetooth node there,
`{00001812-…}_Dev_VID&ssvvvv_PID&pppp_REV&rrrr_000000000000`. On every Bluetooth Xbox controller
`xinputhid.sys` makes the HID device's name from the name of the device above it, with `&IG_00` at the end.

---

## Stable device identity

A controller has a key: the one your program passes to `CreateController`, or its number on the
computer. Everything by which a program recognizes a controller is computed from the key with SHA-256
and stored nowhere. So it is the same after a dispose, a restart, a driver update and even on a new
Windows.

| Value | Without a key, number 0 | With the key `player-1` |
|---|---|---|
| Name of the device | `HM_0000` | `HM_F050423602F0064A` |
| Start of the HID device's name | `1&74102611&0` | `1&f0504236&0` |
| Container ID | `{48494430-4D41-4553-5452-4F0000000000}` | `{48494430-4D41-4553-F050-423602F0064A}` |
| USB serial number, if the profile has none | `HM2611F7204B0F` | `HM423602F0064A` |

The first bytes of the container ID spell `HID0MAES`. A profile with a `serialString` keeps that number,
with its last digits changed for each controller.

| What recognizes a controller | By |
|---|---|
| SDL, Raw Input and HIDAPI | The path of the HID device |
| `Windows.Gaming.Input` and GameInput | The container ID and the path |
| Steam, for a controller on the USB/IP driver | The serial number of the HID device, or the USB serial number where it has none |
| DirectInput | An instance GUID, which counts the present devices with the same IDs. No key fixes it |
| XInput | The slot alone |

### How the path stays the same

Windows builds the HID device's name from a value in the record of the device above it,
`ParentIdPrefix`. If the record has none when the HID device appears, Windows makes up a new one, and
the path changes. So the SDK writes the value first:

- for a device under `ROOT`, before the device is registered
- for a software device, right after `SwDeviceCreate` returns, 30 to 70 ms before Windows starts it.
  When the HID device was faster, the SDK removes the software device and makes it again. The record
  has the right value by then

Windows keeps the record of a removed device, and the next controller with the same key takes it over.

### When a path changes

An update that gives a device another parent changes its path once. On HIDMaestro's own driver that was
2.4.2 for Bluetooth profiles and 2.4.3 for USB mice and USB keyboards with a mouse part. 2.4.4 did it for
every other USB profile, the Xbox 360 ones among them, and for four Bluetooth Xbox profiles, all but
`xbox-series-xs-bt`.

A device that moves into a container of its own gets a new container ID with it. 2.4.3 gave every mouse
one, and 2.4.4 every other controller and keyboard but the Xbox One, Series, Elite and Adaptive ones,
which had theirs before.

A version before 2.0.0 could leave a record behind on which no HID device starts. The controller then
takes the next free path, `1&74102611&1` to `1&74102611&3`.

---

## How a software device is made and removed

The SDK carries a small program in C, `hmswd.exe`, that calls `SwDeviceCreate`. It runs for each create
and each removal of a software device.

| Command | What it does |
|---|---|
| `create` | Makes the device, waits until Windows has enumerated it, and sets its lifetime to `SWDeviceLifetimeParentPresent`, so that it stays when `hmswd.exe` ends |
| `remove` | Calls `SwDeviceCreate` with the same values, which gives a handle to the existing device, sets its lifetime to `SWDeviceLifetimeHandle` and closes the handle |

It prints each step it reaches. The SDK waits up to 90 seconds for a create or a removal on a busy
computer, and 8 seconds for the close at its end.

On the USB/IP driver `hmswd.exe` also [lets go of held keys](architecture-overview.md#hmswdexe) when a
program ends.

The software device goes first, and its HID devices go with it. A software device that stands below
another one goes before that one. The SDK then waits until Windows has
taken the device out of its tree. [Lifecycle and teardown](lifecycle-and-teardown.md) has the order
and the times.

---

## Which devices a cleanup may take

Names that begin with `SWD\HIDMAESTRO` are HIDMaestro's alone. The others, such as
`SWD\VID_054C&PID_0CE6`, `ROOT\HIDClass` or the Bluetooth names, can hold devices of other programs.
There a cleanup takes a device only when its hardware IDs name HIDMaestro. In both cases it first checks
that no running program holds the controller ([How programs share a computer](coexistence.md)).

---

## What is tested

Four of the [115 scenarios](testing-and-verification.md) check the identity. S58 checks the values that
come from a key. S59 takes one controller of each kind through five lives and compares its paths,
container ID, DirectInput GUID, SDL path and serial number. S108 reads every Bluetooth profile as
hidapi and SDL do. S115 compares what five readers call each profile on each driver, and checks that
GameInput lists a controller once, under its own IDs, in a game that already runs and in one that
starts later.

The [measurements](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/INTERNALS.md#stable-device-identity-across-lives)
behind this page are in the repository.

---

*Last updated for HIDMaestro 2.4.4.*
