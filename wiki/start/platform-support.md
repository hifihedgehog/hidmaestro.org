# Platform support

*One `HIDMaestro.Core.dll` runs every profile on x64 and ARM64 Windows, and picks the driver that each computer allows.*

## Two drivers

HIDMaestro has two drivers, and the DLL carries both.

The **UMDF2 driver** runs in user mode. The SDK signs it on each computer with a
certificate it creates there. It is the default on x64.

The **USB/IP driver** is the host controller of
[usbip-win2](https://github.com/vadimgrn/usbip-win2). A controller on it is a USB
device that HIDMaestro's own code serves, and Windows' own drivers bind it: HidUsb
for most devices, xusb22 for an Xbox 360 controller, and the GIP drivers for a
wired Xbox One or Series controller.

Windows on x64 allows installing a UMDF2 driver signed that way. Windows on ARM64
and Windows in S mode do not, so every controller there runs on the USB/IP driver.
The profiles with sound and the others that need a whole USB device run on it
everywhere.

| Part | x64 Windows | ARM64 Windows |
|---|---|---|
| SDK | One AnyCPU assembly | The same assembly |
| Controllers | The UMDF2 driver, or the USB/IP driver by choice | The USB/IP driver |
| USB/IP driver | usbip-win2's x64 package | usbip-win2's ARM64 package |
| Test program, example, profile extractor | `win-x64` | `win-arm64` |
| VR controllers | An x64 SteamVR driver | The same, for an x64 SteamVR |
| NativeAOT, trimmed and single-file programs | `win-x64` | `win-arm64` |

Creating a controller takes a 64-bit process with administrator rights. On x64 the
SDK runs on Windows 10 and 11, on ARM64 on Windows 11.

## Choosing a driver

A program does not have to choose. `HMBackend.Auto` is the default of every context
and every create, and it decides before anything on the computer changes. A program
can also name the driver, for a whole context or for one controller:

```csharp
using var ctx = new HMContext();                    // HMBackend.Auto
var pad = ctx.CreateController(profile);            // UMDF2 on x64, USB/IP on ARM64

using var usb = new HMContext(HMBackend.Usbip);     // every controller on USB/IP
var one = ctx.CreateController(profile, null, HMBackend.Usbip);
```

| Member | What it says |
|---|---|
| `HMBackend` | `Auto`, `Umdf2` or `Usbip` |
| `HMContext.MachineBackend` | What `Auto` picks on this computer: `Umdf2` where Windows allows installing it, `Usbip` elsewhere |
| `HMContext.Backend` | The context's default, as it was given |
| `HMContext.ResolveBackend(profile, backend)` | The driver a create would use, without creating anything |
| `HMController.Backend` | The driver a controller runs on, never `Auto` |
| `HMProfile.SupportsBackend(backend)` | Whether the profile can run on that driver |
| `HMProfile.FormOn(backend)` | The profile that driver presents. It is the profile itself, except for the Bluetooth Xbox profiles, on USB/IP for the wired Xbox One, Series, Elite and Adaptive ones, and on UMDF2 for [some copies](../profiles/custom-profiles.md#a-copy-of-an-xbox-controller) of either |

`InstallDriver()` and `IsDriverInstalled` follow the computer: on ARM64 they install
and report the USB/IP driver.

Two exceptions belong to an explicit choice. `HMBackendNotSupportedException` means
the profile cannot run on the driver asked for, such as `Umdf2` for a controller with
sound. `HMDriverSigningException` means a program asked for `Umdf2` by name where
Windows does not allow installing it. Both derive from `InvalidOperationException`,
and both come before the create changes anything.

The environment variable `HIDMAESTRO_BACKEND`, set to `umdf2` or `usbip`, changes what
`Auto` picks for a whole process. It is meant for tests and never overrides a driver a
program names.

### What differs between the two

A game reads the same controller on either driver. These differences remain:

| | UMDF2 driver | USB/IP driver |
|---|---|---|
| Serial number of a profile without the key [`serialNumber`](../profiles/profile-system.md#the-serial-number) | `HM-CTL-` and the controller's index | The one Windows names the USB device by, made from the identity key or the profile's `serialString` |
| Wired Xbox One and Series controllers in `Windows.Gaming.Input`, on a Windows that lacks the setup class of a wired Xbox controller | Product ID 02FF | The model's own product ID |
| Input of an Xbox 360 controller through `Windows.Gaming.Input` while another window is in front | Reaches every program | Reaches the program in front alone, as from a real controller |
| Axes DirectInput counts on `xbox-360-wired`, `xbox-360-type2` and `xbox-360-wireless` | 7. Two of them, one for each trigger alone, are [outside the joystick state](../reference/cross-api-coverage.md#the-triggers-of-an-xbox-controller) a game reads | 5, as on a real controller |
| Pedals of `xbox-360-wheel-v1` in DirectInput | The accelerator on Z and the brake on a slider | Both on Z, as Windows' own driver has them |
| Most controllers at once | No limit | 30 on the whole computer. One more throws `HMResourceInUseException` |

The `NumberOfUsb20Ports` parameter of the `usbip2_ude` service sets another number of ports.

## NativeAOT, trimmed and single-file apps

`HIDMaestro.Core.dll` works in NativeAOT programs and in trimmed, self-contained,
single-file programs, on x64 and ARM64. The profiles load through source-generated
JSON, and every Win32 call goes through `LibraryImport`.

Battery scenarios S74 and S75 run one small program, published both ways. Each loads
the catalog, installs the driver, creates a DualShock 4 on the UMDF2 driver and a
DualSense with sound on USB/IP, sends input, reads it back, writes an output report,
waits for `OutputReceived` and disposes. On ARM64 both controllers run on USB/IP.
[Build and release](../reference/build-and-release.md#nativeaot-trimming-and-single-files)
has the project settings.

## Catalogs and signatures

`InstallDriver()` writes the catalog of each driver package and signs it in its own
process, through functions Windows itself provides. The DLL carries no Windows SDK or
WDK tools. The catalogs equal the ones Microsoft's Inf2Cat writes element for element,
and the signatures equal SignTool's byte for byte. Scenario S61 checks both on computers
that have those tools.

## The USB/IP driver

HIDMaestro uses usbip-win2 0.9.8.1. The SDK's DLL holds the driver package of each
architecture, `usbip2_ude.inf`, `.sys` and `.cat`, unpacked at build time from
usbip-win2's own installers, unmodified and with the signatures they came with. The x64
installer is the
[release's](https://github.com/vadimgrn/usbip-win2/releases/tag/v.0.9.8.1). The ARM64
one is the same tag's build, posted in
[usbip-win2#13](https://github.com/vadimgrn/usbip-win2/issues/13). The build checks each
installer and each unpacked file against a pinned SHA-256, and the SDK checks the files
again before Windows installs them.

Where no host controller exists, the SDK installs one without a window or a prompt. It
never runs usbip-win2's installer, so no USB device disconnects, and it adds no Apps
entry, program folder, scheduled task or shortcut. `HKLM\SOFTWARE\HIDMaestroUsbip`
records the install.

The SDK also runs usbip-win2's hub filter, as a service of its own named
`HIDMaestroUsbipFilter`, on its own host controller's hub and on no other hub. The filter
gives Windows' USB audio driver the bus time it asks for, so a controller's speaker
drains one 10 ms period at a time ([issue #76](https://github.com/hifihedgehog/HIDMaestro/issues/76)),
and since 2.4.4 each packet of a recording has the time it was recorded. A computer with
the setup of an older usbip-win2 gets HIDMaestro's filter as well, from the next start of
that hub.

Three other cases:

- An older one is installed, by HIDMaestro or by another program. The computer moves to
  0.9.8.1 with one driver update, because on that version input and sound keep their pace
  while the processor is fully busy. That comes at the start of a program's first USB/IP
  controller or of `InstallUsbipBackend`, in a Windows session where nothing has used the
  host controller yet, because a used one does not release its driver. The older one also
  stays while a device is attached or saved in it, or another program has it open, as
  usbip-win2's own window does. Services and programs of other users count too. A program
  that an antivirus or a game's protection guards can hide what it has open, and then the
  older one stays for a day at most. Until the move it keeps working, and controllers are
  created on it. An update that fails before Windows begins it, on a full disk for example,
  is tried again at the next program's first USB/IP controller. The driver's request layout
  changed in 0.9.8.0 and again in 0.9.8.1, so a client of the older version, such as its
  `usbip` command, needs its 0.9.8.1 version after the move.
  `HIDMAESTRO_KEEP_TRANSPORT=1` turns the move off.
- Another program installed 0.9.8.1. The SDK uses it as it is.
- Another program ran usbip-win2's installer after HIDMaestro, which adds a second host
  controller. HIDMaestro works with two.

A host controller that is present and does not answer is restarted, never joined by a
second one. [Driver install and signing](../reference/driver-install-and-signing.md#the-usbip-driver)
describes each step.

## Validation

The regression battery runs on four systems, three on x64 and one on ARM64:

| System | Processor | Memory | Graphics | Windows |
|--|--|--|--|--|
| Lenovo Legion Pro 7 16AFR10H, 16-inch laptop | AMD Ryzen 9 9955HX3D, 16 cores, 32 threads | 64 GB DDR5-5600 | NVIDIA GeForce RTX 5080 Laptop GPU | Windows 11 IoT Enterprise LTSC, version 25H2, build 26200 |
| Desktop PC, ASUS ROG Crosshair X870E Extreme motherboard | AMD Ryzen 9 9950X3D, 16 cores, 32 threads | 96 GB DDR5-6000 | NVIDIA GeForce RTX 5080 | Windows 11 IoT Enterprise LTSC, version 25H2, build 26200 |
| MeLE PCG02 GLE, fanless stick PC | Intel Celeron J4125, 4 cores, 4 threads | 8 GB LPDDR4-2133 | Intel UHD Graphics 600 | Windows 10 IoT Enterprise LTSC, version 21H2, build 19044 |
| Microsoft Surface Pro for Business, 12-inch (2nd Edition), tablet | Qualcomm Snapdragon X2 Plus, 6 cores, 6 threads | 24 GB LPDDR5x-9523 | Qualcomm Adreno X2-45 | Windows 11 Pro, version 26H1, build 28000 |

HIDMaestro 2.4.4 passed on two of them. On the Legion Pro 7 all 115 scenarios passed. On
the Surface Pro, where every controller runs on USB/IP, 111 passed and 4 skipped: S61's
signing checks, S70, S73 and the part of S101 that needs Windows Sandbox.

HIDMaestro 2.4.2 passed on all four:

| System | Passed | Skipped | Time |
|--|--|--|--|
| Legion Pro 7 | 115 | 0 | 46 minutes |
| Desktop PC | 110 | 5 | 39 minutes |
| PCG02 GLE | 110 | 5 | 81 minutes |
| Surface Pro | 111 | 4 | 27 minutes |

A scenario skips when the computer lacks what it needs. S54 and S62 need a Steam client,
S70 needs a desktop session's Raw Input devices, and S73 and part of S101 need Windows
Sandbox. The PCG02 GLE and the Surface Pro ran over SSH, outside a desktop session. On
the PCG02 GLE the uninstaller had removed HIDMaestro first, so the first create installed
the driver from nothing.

---

*Last updated for HIDMaestro 2.4.4.*
