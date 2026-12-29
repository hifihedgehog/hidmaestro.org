# Glossary

*The terms these pages use, most of them from Windows internals and the HID specification, with what they mean in HIDMaestro.*

---

## How games read controllers

| Term | Meaning |
|---|---|
| **XInput** | Windows' interface for Xbox controllers. It has four slots, and most PC games of the last fifteen years use it |
| **DirectInput** | The older Windows interface. It reads any joystick, wheel or gamepad and plays force feedback |
| **Raw Input** | The part of Windows that hands a program the reports of a device as they are. Mice and keyboards in games usually come this way |
| **Windows.Gaming.Input** | Also WGI. The interface for Store apps and newer games, and one of the ways a browser reads a controller |
| **GameInput** | Microsoft's newest interface, which covers every kind of input device |
| **SDL** | A library many games and emulators use to read controllers. HIDMaestro is tested with version 3 |
| **HIDAPI** | A small library that opens HID devices directly. SDL uses it for controllers it knows by name |
| **Standard gamepad** | The button layout a browser gives a controller it recognizes, so that a web game knows which button is which |
| **`joy.cpl`** | The Game Controllers window of Windows, where a controller can be tested |

---

## HID

| Term | Meaning |
|---|---|
| **HID** | Human Interface Device, the standard that keyboards, mice, gamepads and wheels follow over USB and Bluetooth |
| **Report** | One packet between a device and the computer. An input report carries buttons and sticks, an output report rumble and lights, and a feature report settings that go both ways |
| **Report ID** | The first byte of a report, on devices that have several kinds |
| **Report descriptor** | The description a device gives of its reports: which value sits at which bit, and its range |
| **Usage** | The number that says what a value is, such as "X axis" or "brake". Usages are grouped in pages |
| **Collection** | A group inside a descriptor. Windows lists each top-level one as a device of its own |
| **HID PID** | Physical Interface Device, the part of HID that covers force feedback |
| **Effect block index** | The number a force feedback device gives an effect that a game makes, from 1 to 40 on a HIDMaestro controller. Every report about the effect starts with it |
| **Preparsed data** | The table Windows makes of a descriptor, with its collections and fields in their order. The [profile extractor](../profiles/profile-extractor.md) rebuilds the descriptor from it |
| **Vx, Vy** | Two axes on which three Xbox 360 gamepads on HIDMaestro's own driver report each trigger alone. DirectInput counts them, but the joystick state a game reads has no place for them, so the game gets the one trigger axis of a real Xbox controller. SDL's raw input driver reads the triggers there |

---

## Xbox controllers on Windows

| Term | Meaning |
|---|---|
| **XUSB** | The protocol of the Xbox 360 controller, and the device interface XInput looks for |
| **XUSB companion** | A second small driver of HIDMaestro's that gives an Xbox 360 profile its XInput slot, and `Windows.Gaming.Input` the product ID of a wired Xbox One or Series one ([XUSB companion](../reference/xusb-companion.md)) |
| **GIP** | Gaming Input Protocol, which Xbox One and Xbox Series controllers speak over USB |
| **`xinputhid`** | Windows' own driver that connects a HID device to XInput. The Xbox One, Series, Elite and Adaptive profiles use it |
| **`&IG_`** | Letters in the path of an Xbox controller's HID device. Programs that read XInput skip a device that has them, so the controller does not appear twice |
| **Guide** | The Xbox button, the PS button or Home |

---

## HIDMaestro

| Term | Meaning |
|---|---|
| **Profile** | A JSON file that describes one device: its IDs, names, descriptor and habits. The DLL carries 344 ([Every profile](../profiles/catalog.md)) |
| **Virtual controller** | A device your program creates from a profile. Windows and games treat it as the real one |
| **HIDMaestro's own driver** | The UMDF2 driver that most profiles run on. It is a user-mode driver, so an error in it cannot crash Windows |
| **USB/IP driver** | The driver for controllers with sound and for Windows on ARM64. A controller on it is a USB device plugged into a virtual port |
| **Composite** | A USB device with several functions, such as a gamepad with a speaker and a microphone |
| **Device model** | The part of a profile that says how the device answers a game's questions, such as its firmware version or calibration |
| **Layout** | The part of a profile that describes the real device: how many sticks, pedals or paddles it has |
| **Slot** | The number of a controller in your program, from 0 |
| **Transport index** | Its number on the whole computer, which names its shared memory. The same as the slot when one program runs |
| **Identity key** | A name you give a controller so that it comes back as the same device ([Identity keys](../sdk/sdk-reference.md#identity-keys)) |
| **Claim** | How a program marks what it uses, so that no other takes it. Windows drops a claim when its program ends |
| **Sweep** | The cleanup that removes devices of programs that have closed |
| **Persona** | Another word for profile, found in older notes and in the source |

---

## Devices in Windows

| Term | Meaning |
|---|---|
| **PnP** | Plug and Play, the part of Windows that adds and removes devices |
| **Devnode** | One device in Windows' device tree. A controller usually has several |
| **Instance ID** | The path of a devnode, such as `SWD\VID_054C&PID_0CE6\HM_0000` |
| **Container ID** | A value that groups the devnodes of one real device, so that Settings shows it once |
| **ParentIdPrefix** | A value in the path of a child device that comes from its parent. HIDMaestro sets it, which keeps the path the same every time |
| **Software device** | A device that a program creates with `SwDeviceCreate`. Its path starts with `SWD\` |
| **Phantom** | The record Windows keeps of a device that is gone. It has no effect on games |
| **Driver store** | The folder where Windows keeps driver packages. `pnputil` adds and removes them |
| **UMDF2** | Microsoft's framework for drivers that run as ordinary processes |
| **`WUDFHost.exe`** | The process that runs such a driver. Each controller has its own |

---

## Building HIDMaestro

| Term | Meaning |
|---|---|
| **INF** | The text file that tells Windows how to install a driver |
| **Catalog file** | The signed list of a driver package's files |
| **Trusted publisher** | A list in Windows of signers whose drivers install without a question. HIDMaestro adds a certificate that it makes on each computer ([Driver install and signing](../reference/driver-install-and-signing.md)) |
| **NativeAOT** | A way to publish a .NET program as a single native file. HIDMaestro works in one |
| **Seqlock** | A counter that lets one side write shared memory while another reads it, without waiting for each other |
| **Battery** | The 116 test scenarios that every release has to pass ([Testing and verification](../reference/testing-and-verification.md)) |

---

*Last updated for HIDMaestro 2.4.5.*
