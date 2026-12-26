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
| `HMXInput.dll` | In another `WUDFHost.exe`, for Xbox 360 profiles | The [XInput slot](xusb-companion.md) |
| `hmswd.exe` | For a moment at each create and removal | Makes software devices |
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

An Xbox 360 profile gets a second device whose driver, `HMXInput.dll`, holds the XInput slot. It
reads the same shared memory and answers the requests of `xinput1_4.dll`. Xbox One and newer profiles
have no use for it, because Windows' own `xinputhid.sys` gives them their slot.

### `hmswd.exe`

A small program in C that calls `SwDeviceCreate`. The SDK starts it for three kinds of device: the
Xbox One family, the companion, and mice. It prints each step it reaches, so the SDK can tell a slow
create from a stuck one. [SwDevice and PnP](swdevice-and-pnp.md) says why these devices are software
devices.

### The profiles

A profile is data. It can describe [reports, commands and whole USB devices](../profiles/report-formats.md),
and the SDK has no code for a single device.

---

## Processes and rights

| Process | Runs as | Notes |
|---|---|---|
| Your program | Administrator. Without those rights a program can only read the profiles | `SubmitState` can be called from any thread |
| `WUDFHost.exe` for the HID driver | LocalService | One for each controller |
| `WUDFHost.exe` for the companion | LocalService | One more for each Xbox 360 profile |
| `hmswd.exe` | Administrator, like your program | Ends by itself |

Each controller has a host process of its own on purpose. In one shared host, six controllers and
the programs that read them waited for each other: that process used nine minutes of processor time
where separate ones used about two seconds. The
[measurements](https://github.com/hifihedgehog/HIDMaestro/tree/master/docs/investigations/issue3-dual-xinputhid-saturation-2026-04)
are in the repository.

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

```text
SubmitState(state)                      your thread
  HidReportBuilder                      sticks, triggers and buttons become the report
  Global\HIDMaestroInput<N>             the report, a copy for XInput, and a sequence number
  Global\HIDMaestroInputEvent<N>        signaled when the driver is waiting
Worker thread                           in the driver
  Sequence number                       read again after the copy, so no half-written frame passes
  IOCTL_HID_READ_REPORT                 completed with the report
HidClass.sys                            Windows
  DirectInput
  HIDAPI and SDL
  Raw Input and browsers
  Windows.Gaming.Input
```

For an Xbox 360 profile the companion reads the copy for XInput at the same moment and answers
`XInputGetState` with it.

## Output, step by step

```text
XInputSetState, DirectInput, HIDAPI     the game
  Driver or companion                   takes the report as it came
  Global\HIDMaestroOutput<N>            a ring of 64 packets
  Global\HIDMaestroOutputEvent<N>       signaled for each packet
Output thread                           in the SDK
  OutputReceived                        the bytes
  OutputDecoded                         the same report as named values, if the profile describes it
```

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

*Last updated for HIDMaestro 2.4.3.*
