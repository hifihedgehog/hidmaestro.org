# UMDF2 driver internals

*How `HIDMaestro.dll` answers Windows' requests for a controller, and how it takes input from your program.*

## Its place in Windows

`HIDMaestro.dll` runs in user mode, in a `WUDFHost.exe` of its own for each controller. It is built like
Microsoft's
[`vhidmini2` sample](https://github.com/microsoft/Windows-driver-samples/tree/main/hid/vhidmini2). From
the game down, a request passes these layers:

| Layer | What it does |
|---|---|
| `HidClass.sys` | Windows' HID class driver. It gives DirectInput, HIDAPI, Raw Input and browsers their HID device |
| `xinputhid.sys` | Only for Xbox One and newer controllers. Windows' driver for their XInput slot |
| `mshidumdf.sys` | Windows' driver for HID devices whose own driver runs in user mode |
| `WUDFRd.sys` | Carries the requests into user mode |
| `HIDMaestro.dll` | Answers them |

To Windows the result is an ordinary HID device. The source is
[`driver/driver.c`](https://github.com/hifihedgehog/HIDMaestro/blob/master/driver/driver.c).

---

## Starting

When Windows starts the device, the driver

1. reads its own instance ID, takes the controller's
   [token](swdevice-and-pnp.md#stable-device-identity) from it, and finds the controller's number under
   that token in the registry
2. compares the token with the tag in the [version section](shared-memory-protocol.md#version-section)
3. reads the descriptor, the IDs, the names and the feature answers of that number
4. makes its request queues and its events
5. writes its version into the version section and starts its worker thread

A device without settings, or with the settings of another controller, refuses to start with
`STATUS_DEVICE_CONFIGURATION_ERROR`. There is no default controller.

---

## The requests

| Request | Answer |
|---|---|
| `IOCTL_HID_GET_DEVICE_DESCRIPTOR`, `IOCTL_HID_GET_REPORT_DESCRIPTOR` | The profile's descriptor |
| `IOCTL_HID_GET_DEVICE_ATTRIBUTES` | Vendor ID, product ID and version |
| `IOCTL_HID_GET_STRING`, `IOCTL_HID_GET_INDEXED_STRING` | The manufacturer's name, the product name or the serial number. One that the real device does not have fails, as it does there. A profile without the key [`serialNumber`](../profiles/profile-system.md#the-serial-number) gives `HM-CTL-` and the controller's index |
| `IOCTL_HID_READ_REPORT` | The next input report |
| `IOCTL_UMDF_HID_GET_INPUT_REPORT` | The latest report with the ID asked for, in its full length. `STATUS_NOT_SUPPORTED` if none was sent yet |
| `IOCTL_HID_WRITE_REPORT`, `IOCTL_UMDF_HID_SET_OUTPUT_REPORT` | Goes to your program |
| `IOCTL_UMDF_HID_SET_FEATURE` | Goes to your program |
| `IOCTL_UMDF_HID_GET_FEATURE` | From the profile's table of answers, or for force feedback the pool and the number of the last new effect |

---

## Input reports

Windows keeps several reads open at a time. The worker thread waits for the SDK's event, copies the new
report from the [input section](shared-memory-protocol.md#input-section), and completes one of the open
reads with it. The others wait for the next report, so a game gets each report once.

A report that arrives while no read is open is kept for the next one. When there is nothing new, the
read stays open. Nothing polls, so a controller at rest takes next to no processor time.

A report can come in three forms:

- the profile's first input report, with its values where the descriptor puts them
- a whole report of up to 80 bytes that the SDK has built, for profiles that
  [describe one](../profiles/report-formats.md)
- a whole report of up to 1,024 bytes, from the wide frames section

For keyboards, mice and touch devices every report counts. Windows sends its next read once it has
taken the last report, so the driver acknowledges a report when that next read arrives. The SDK writes
the next one after that.

The worker wakes at least every half second to see whether the device is going away. After four seconds
without input it opens its events and sections again.

### The force feedback state

On a controller with force feedback the driver sends a second kind of input report: the state that
`PublishPidState` left in the [force feedback section](shared-memory-protocol.md#how-a-state-reaches-the-game).
The game learns from it that an effect has ended. The report has the layout the descriptor gives it. It
takes turns with your input when both wait, so neither holds up the other. The driver also sends it by
itself after the game has reset the device. `HidD_GetInputReport` gets the latest state at any time.

### When your program ends

The SDK holds one end of a pipe for each controller, and the driver the other. When your program ends in
any way, the pipe closes. The driver then sends the reports that let go of held keys, buttons and
fingers.

---

## Output reports

What a game writes goes into the [output ring](shared-memory-protocol.md#output-section) as it came. The
driver looks into three kinds of force feedback report only: a new effect gets its number in the same
call, freeing an effect gives the number back, and a reset of the device gives all of them back and
sends the new state ([Force feedback](../sdk/force-feedback.md)). On a device with force feedback a
report waits while the ring is full, as it does for a real device.

---

## Feature answers

A game or a driver asks a controller for calibration, a serial number or a firmware version with a
feature request, and expects the answer at once. The answers are part of the profile
([Answers to feature requests](../profiles/report-formats.md#answers-to-feature-requests)). The SDK
compiles them into a table that the driver reads when it starts. A report without an answer gets
`STATUS_NOT_SUPPORTED`.

The values have to be right, because programs calculate with them. SDL and Linux divide by the
calibration of a DualSense, so zeros would turn its motion off. Games with native PlayStation support
read the firmware report and do not go on without a plausible one. The Sony models therefore hold a real
controller's firmware report and a calibration of exactly 16 counts for one degree a second and 8,192
for one g. The DualShock 3 and the PlayStation Move answer with their own reports since 2.4.4, and the
Move hands out the next of its three calibration blocks at each read. The Bluetooth address in these answers is made up for each controller, from a range that no
manufacturer uses.

---

## When the device goes away

As soon as Windows reports the removal, the driver closes its sections, events and the pipe. A program
that still holds the old device open does not keep the controller's number busy.

### Failing the device on request

Before Windows removes a device made under `ROOT`, it asks every program with an open handle, and one of
them can refuse. When that happens in a `Dispose`, the SDK signals the remove event. The driver then calls
`WdfDeviceSetFailed`, and Windows removes the device as if it had been unplugged, without asking.
[Lifecycle and teardown](lifecycle-and-teardown.md#a-removal-no-program-can-refuse) has the SDK's side.

---

## The package

`hidmaestro.inf` matches the hardware ID `root\HIDMaestro` in the class `HIDClass`, and a second ID for
Bluetooth Xbox controllers, which puts `xinputhid.sys` on the device as Windows does for a real one. Two
of its settings matter for speed:

- `UmdfHostProcessSharing = ProcessSharingDisabled` gives each controller its own host process. In one
  shared process, several controllers and the programs that read them waited for each other
- `UmdfHostPriority = PriorityHigh` keeps input going while other programs use every processor core. At
  normal priority a report waited 4 to 533 ms for a core

The driver uses no C runtime library, so nothing else has to be installed for it.

---

## What is tested

S89 runs the driver's own code in a test harness and compares its answers with recorded ones. S46 reads
the Sony answers from the live driver and calculates with them as SDL and Linux do. S70 and S116 check
that no report of a keyboard, mouse or touch device is lost or swapped, S88 that neither the driver nor
the SDK has code for a single device, and S93 that a driver and an SDK that do not fit refuse each other
([Testing and verification](testing-and-verification.md)).

---

*Last updated for HIDMaestro 2.4.5.*
