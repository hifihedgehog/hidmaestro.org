# Architecture overview

*The parts of HIDMaestro, what each one does, and the way of one input from your program to the game.*

## From your program to the game

<div class="pf-flow" markdown>

1. Your program calls `SubmitState` with sticks, triggers, buttons and motion.
2. `HIDMaestro.Core.dll` writes the report that the controller's descriptor describes into shared memory.
3. HIDMaestro's driver wakes, takes the report and hands it to Windows.
4. Windows gives it to DirectInput, HIDAPI, browsers and `Windows.Gaming.Input`. An Xbox controller reaches XInput as well.

</div>

On a Lenovo Legion Pro 7 this takes 82 µs until XInput reads a button. That is the middle of
twelve runs ([Performance](https://hidmaestro.org/performance.html)).

Rumble, lights and force feedback come back the same way. The driver puts the game's report into a
ring in shared memory, and a thread of the SDK raises `OutputReceived` in your program.

This is the UMDF2 driver, which most controllers use on an x64 computer. On the
[USB/IP driver](../start/platform-support.md#two-drivers) the SDK is the device: it answers Windows as
a USB controller on a virtual host controller, from the same shared memory, and neither of
HIDMaestro's own drivers runs.

---

## The parts

| Part | Where it runs | What it does |
|---|---|---|
| `HIDMaestro.Core.dll` | In your program | The SDK. It carries everything below |
| `HIDMaestro.dll` | In a `WUDFHost.exe` for each controller | The UMDF2 driver behind the HID device |
| `HMXInput.dll` | In another `WUDFHost.exe`, for Xbox 360 profiles and wired Xbox One and Series ones | The [XInput slot](xusb-companion.md) of the first, and what `Windows.Gaming.Input` reads from the others |
| `hmswd.exe` | For a moment at each create and removal. On the USB/IP driver, by default, also beside a program that has a keyboard, a mouse, a touch device or a pen | Makes software devices, and lets go of held keys when such a program ends |
| `usbip2_ude.sys` | In the kernel, on the USB/IP driver | usbip-win2's virtual USB host controller |
| 344 profiles | In the DLL, as JSON | What each device is |

### The SDK

`HMContext` loads the profiles, installs the driver and creates controllers. For each one it

1. claims a number and an identity, so that no other program takes them
2. checks the profile, before anything is written on the computer
3. writes the descriptor, the names and the answers to feature requests where the driver reads them
4. creates the device and waits until Windows has started it, and for an Xbox controller until it
   has its XInput slot
5. starts a thread that waits for output

[Lifecycle and teardown](lifecycle-and-teardown.md) has every step and its time.

`InstallDriver` signs the driver package on your computer and adds it to Windows
([Driver install and signing](driver-install-and-signing.md)). It works from a folder that only
administrators can write to, and checks each file before it runs.

The DLL also has a [descriptor builder](../sdk/hid-descriptor-builder.md), an
[extractor](../profiles/profile-extractor.md) for real devices, and the names in
[`joy.cpl`](../sdk/oem-name-override.md). All of it runs in NativeAOT and trimmed apps.

### The HID driver

`HIDMaestro.dll` is a UMDF2 driver under Windows' own `mshidumdf.sys`, the arrangement of
Microsoft's [`vhidmini2` sample](https://github.com/microsoft/Windows-driver-samples/tree/main/hid/vhidmini2).
It gives Windows the descriptor the SDK wrote. A thread waits for frames and completes the reads that
Windows has open. Output, feature requests and names go through it as well.
[UMDF2 driver internals](umdf2-driver-internals.md) describes it.

### The XUSB companion

An Xbox 360 profile gets a second device whose driver, `HMXInput.dll`, holds the XInput slot. The HID
device stands below it, as a real one's stands below Windows' own driver. The companion
reads the same shared memory and answers the requests of `xinput1_4.dll`. Xbox One and newer profiles
get their slot from Windows' own `xinputhid.sys`. The seven wired ones have a companion too, which gives
`Windows.Gaming.Input` the controller's own product ID.

### `hmswd.exe`

A small program in C that calls `SwDeviceCreate`. The SDK starts it for every device on its own driver
but a touchscreen, a touchpad or a pen. It prints each step it reaches, so the SDK can tell a slow create
from a stuck one.
[SwDevice and PnP](swdevice-and-pnp.md) says why these devices are software devices.

It has a second task on the USB/IP driver, where a keyboard or a mouse lives in your program. One
`hmswd.exe` stays beside the program and holds the connection of each such device open. When the
program ends, it sends the reports that let go of held keys, buttons and fingers, waits until Windows
has taken them, and closes the connection. A program that wants no process beside it sets
`HMContext.AllowReleaseHelper` to false before its first create
([Nothing stays pressed](../sdk/keyboards-and-mice.md#nothing-stays-pressed)).

### The profiles

A profile is data. It can describe [reports, commands and whole USB devices](../profiles/report-formats.md),
and the SDK has no code for a single device.

---

## Processes and rights

| Process | Runs as | Notes |
|---|---|---|
| Your program | Administrator. Without those rights a program can only read the profiles | `SubmitState` can be called from any thread |
| `WUDFHost.exe` for the HID driver | LocalService | One for each controller |
| `WUDFHost.exe` for the companion | LocalService | One more for each Xbox 360 controller and each wired Xbox One or Series one |
| `hmswd.exe` | Administrator, like your program | Ends by itself, at the latest a few seconds after your program |

Each controller has a host process of its own on purpose. In one shared host, six controllers and
the programs that read them waited for each other. That process used more than nine minutes of
processor time in about five minutes, where separate ones used about two seconds each.
[Issue 3](https://github.com/hifihedgehog/HIDMaestro/issues/3) tells how the problem was found.

---

## Several programs on one computer

Two programs with HIDMaestro share one driver and one set of XInput slots. Each program holds a
claim for itself, for every controller's number and for every identity. The claims end with the
process. A cleanup removes a device only when the claim on it is gone, so no program takes another
one's controllers away. One program installs the driver at a time, and none replaces it with an
older one.

[Programs side by side](../sdk/programs-side-by-side.md) says what that means for your program, and
[How programs share a computer](coexistence.md) how it works.

---

## Input, step by step

<div class="pf-flow" markdown>

1. `SubmitState` runs on your thread and builds the report that the descriptor describes.
2. The report goes into `Global\HIDMaestroInput<N>`, with a copy for XInput and a sequence number.
3. `Global\HIDMaestroInputEvent<N>` wakes the driver when it is waiting.
4. The driver's worker thread copies the report and reads the sequence number again, so no half-written frame gets through.
5. It completes the `IOCTL_HID_READ_REPORT` that Windows holds open.
6. `HidClass.sys` hands the report to DirectInput, HIDAPI, SDL, Raw Input, browsers and `Windows.Gaming.Input`.

</div>

For an Xbox 360 profile the companion reads the copy for XInput at the same moment and answers
`XInputGetState` with it.

## Output, step by step

<div class="pf-flow" markdown>

1. A game calls `XInputSetState`, DirectInput or HIDAPI.
2. The driver or the companion puts the report as it came into `Global\HIDMaestroOutput<N>`, a ring of 64 packets.
3. `Global\HIDMaestroOutputEvent<N>` is signaled for each packet.
4. A thread of the SDK raises `OutputReceived` with the bytes.
5. When the profile describes the report, `OutputDecoded` brings the same report as named values.

</div>

One wake can bring several packets. A force feedback effect arrives as three reports within a few
milliseconds, and the thread reads all that are there before it waits again.
[Shared memory protocol](shared-memory-protocol.md) has every section byte by byte.

---

## Where it is in the source

```text
HIDMaestro/
  driver/                       the native parts, in C
    driver.c                    the HID driver
    companion.c                 the XUSB companion
    hidmaestro.inf              its package, and hidmaestro_xusb.inf the companion's
    hmswd/                      the program that makes software devices
    openvr/                     the SteamVR driver for VR controllers
  sdk/
    HIDMaestro.Core/            the SDK: its public types
      Internal/                 creation, removal, installing, reports
        Usbip/                  the USB/IP driver's device side
        Uninstall/              the complete removal
      ProgramForm/              the steps of report programs
    HIDMaestro.KernelGen/       compiles the catalog's report programs at build time
  profiles/                     344 profiles, their schema and the shared models
  tools/
    HIDMaestroProfileExtractor/
    HIDMaestroProfileCheck/
    HIDMaestroUninstall/
  test/                         the test program, 115 scenarios and their probes
  example/SdkDemo/              a small program with one controller
  scripts/                      building and checking
  docs/                         design notes and investigations
```

[Build and release](build-and-release.md) goes from here to a release ZIP.

---

*Last updated for HIDMaestro 2.4.4.*
