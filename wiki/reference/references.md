# References

*The specifications, documents and projects that the facts in these pages come from.*

Every profile and every protocol answer is copied from something that can be checked: a specification,
a dump of a real device, or the source of a program that already talks to that device. This page lists
those sources by topic. Where nothing public covers a point, it was read from Windows itself or
measured, and [HIDMaestro's own notes](#hidmaestros-own-notes) hold the result.

## HID and USB

| Source | What comes from it |
|---|---|
| [HID 1.11](https://www.usb.org/document-library/device-class-definition-hid-111) | Report descriptors and the coding of their items, input, output and feature reports |
| [HID Usage Tables](https://www.usb.org/document-library/hid-usage-tables-17) | The number of every axis, button, key, contact and pen field |
| [Physical Interface Devices 1.0](https://www.usb.org/document-library/device-class-definition-pid-10) | The [force feedback](../sdk/force-feedback.md) reports, effect types and pool |
| [USB 2.0](https://www.usb.org/document-library/usb-20-specification) and [Audio Devices 1.0](https://www.usb.org/document-library/audio-device-document-10) | The configuration, endpoints and audio streams of the [whole USB devices](../sdk/usb-audio-composite.md) |
| [USB/IP protocol](https://docs.kernel.org/usb/usbip_protocol.html) | The messages between HIDMaestro's device server and the USB/IP driver |

## Xbox controllers

| Source | What comes from it |
|---|---|
| [\[MS-XUSBI\]](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-xusbi/c79474e7-3968-43d1-8d2f-175d47bef43e) | The Xbox 360 controller and its wireless receiver on USB: reports, rumble, light and battery |
| [\[MS-GIPUSB\]](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-gipusb/e7c90904-5e21-426e-b9ad-d82adeee0dbc) | The Xbox One and Series controllers on USB: the greeting, metadata, input and vibration messages |
| [XInput](https://learn.microsoft.com/windows/win32/xinput/xinput-game-controller-apis-portal) | The four slots, the state layout and the packet number |
| `C:\Windows\INF\xinputhid.inf` | Which Bluetooth Xbox controllers Windows gives its own XInput filter |

The requests between `xinput1_4.dll` and an XInput device have no public document. They were read from
that DLL and from `xusb22.sys`, and the [XInput companion](xusb-companion.md) page lists them.

## Windows drivers and devices

| Source | What comes from it |
|---|---|
| [UMDF version 2](https://learn.microsoft.com/windows-hardware/drivers/wdf/getting-started-with-umdf-version-2) and the [vhidmini2 sample](https://github.com/microsoft/Windows-driver-samples/tree/main/hid/vhidmini2) | The shape of the [default driver](umdf2-driver-internals.md) |
| [WDF directives in INF files](https://learn.microsoft.com/windows-hardware/drivers/wdf/specifying-wdf-directives-in-inf-files) | The host process that each controller has to itself |
| [HID architecture](https://learn.microsoft.com/windows-hardware/drivers/hid/hid-architecture) | The stack between a program and a HID device |
| [SwDeviceCreate](https://learn.microsoft.com/windows/win32/api/swdevice/nf-swdevice-swdevicecreate), [SetupDiCreateDeviceInfo](https://learn.microsoft.com/windows/win32/api/setupapi/nf-setupapi-setupdicreatedeviceinfow) | The two ways to [create a device](swdevice-and-pnp.md) |
| [Container IDs](https://learn.microsoft.com/windows-hardware/drivers/install/overview-of-container-ids) | How Windows groups the parts of one controller |
| [CM_NOTIFY_ACTION](https://learn.microsoft.com/windows/win32/api/cfgmgr32/ne-cfgmgr32-cm_notify_action), [CM_Unregister_Notification](https://learn.microsoft.com/windows/win32/api/cfgmgr32/nf-cfgmgr32-cm_unregister_notification) | How a [removal](lifecycle-and-teardown.md) is known to be finished |
| [PnPUtil](https://learn.microsoft.com/windows-hardware/drivers/devtest/pnputil-command-syntax), [DiInstallDevice](https://learn.microsoft.com/windows/win32/api/newdev/nf-newdev-diinstalldevice) | [Installing a package](driver-install-and-signing.md) and binding it to one device |
| [Determining whether a device is plugged in](https://learn.microsoft.com/windows-hardware/drivers/install/determining-whether-a-device-is-plugged-in) | The driver change for a [GameCube adapter](../sdk/gamecube-adapter.md) that is not connected at the time |
| [CreateNamedPipe](https://learn.microsoft.com/windows/win32/api/namedpipeapi/nf-namedpipeapi-createnamedpipew), [WaitNamedPipe](https://learn.microsoft.com/windows/win32/api/namedpipeapi/nf-namedpipeapi-waitnamedpipew), [object namespaces](https://learn.microsoft.com/windows/win32/sync/object-namespaces) | The claims and locks of [programs that share a computer](coexistence.md) |
| [Installing the WDK with NuGet](https://learn.microsoft.com/windows-hardware/drivers/install-the-wdk-using-nuget) | The build settings for a [driver built from source](build-and-release.md) |

## Input on the program's side

| Source | What comes from it |
|---|---|
| [GameInput](https://learn.microsoft.com/gaming/gdk/docs/features/common/input/overviews/input-overview), [Windows.Gaming.Input](https://learn.microsoft.com/uwp/api/windows.gaming.input), [DirectInput](https://learn.microsoft.com/previous-versions/windows/desktop/ee416842(v=vs.85)) | What [each API](cross-api-coverage.md) reads from a controller |
| [RAWMOUSE](https://learn.microsoft.com/windows/win32/api/winuser/ns-winuser-rawmouse) | Five buttons, absolute pointers and merged moves of a [virtual mouse](../sdk/keyboards-and-mice.md) |
| [HIDAPI](https://github.com/libusb/hidapi) | How it tells USB from Bluetooth, and how a descriptor is rebuilt from Windows' parsed form, which the [profile extractor](../profiles/profile-extractor.md) does the same way |
| [SDL](https://github.com/libsdl-org/SDL) and its [controller database](https://github.com/mdqinc/SDL_GameControllerDB) | Start sequences, reports and sensor scales that a virtual controller has to answer, and the order of buttons |
| [Chromium's gamepad code](https://chromium.googlesource.com/chromium/src/+/main/device/gamepad/), the [Gamepad API](https://www.w3.org/TR/gamepad/) and [WebHID](https://wicg.github.io/webhid/) | What a web page sees |
| [libusb](https://github.com/libusb/libusb) | How a program opens a device on WinUSB |
| The [Linux HID drivers](https://git.kernel.org/pub/scm/linux/kernel/git/hid/hid.git/) and [hid-tools](https://gitlab.freedesktop.org/libevdev/hid-tools) | How descriptors are read, and the reports of the DualSense, DualShock 4 and DualShock 3 |

## Particular devices

| Device | Sources |
|---|---|
| Keyboards and mice | Each profile copies the report descriptor of one interface from a public dump: usbhid-dump output in project issues, libinput recordings, or the Linux kernel's HID tests |
| [DualShock 3](../sdk/dualshock-3.md) | [DsHidMini](https://github.com/nefarius/DsHidMini) for its SXS mode, [RPCS3](https://github.com/RPCS3/rpcs3) and [PCSX2](https://github.com/PCSX2/pcsx2) for what a game expects |
| DualShock 4 | [DS4Windows](https://github.com/schmaldeo/DS4Windows) for the calibration over USB and Bluetooth |
| [Switch 2 Pro Controller](../sdk/switch2-pro.md) | [switch2_controller_research](https://github.com/ndeadly/switch2_controller_research), [switch2-controllers](https://github.com/Nadeflore/switch2-controllers), [Switch2Connect](https://github.com/TommyWabg/Switch2Connect), [XinHeLianSheng-Pro2-Bridge](https://github.com/LeonChrome/XinHeLianSheng-Pro2-Bridge) and SDL's driver |
| [Wii U GameCube adapter](../sdk/gamecube-adapter.md) | 57 dumps of real adapters on [linux-hardware.org](https://linux-hardware.org/), the hosts [Dolphin](https://github.com/dolphin-emu/dolphin), [Slippi](https://github.com/project-slippi/dolphin), SDL, eden, RMG, gcfeeder and Nintendont, and the firmwares of [loopj](https://github.com/loopj/usb-gamecube-controller-adapter), [pico-rectangle](https://github.com/JulienBernard3383279/pico-rectangle) and HOJA |
| SInput controllers | Hand Held Legend's [SINPUT-LIB-HID](https://github.com/HandHeldLegend/SINPUT-LIB-HID), [joypad-os](https://github.com/joypad-ai/joypad-os) and [OpenPuck](https://github.com/safijari/OpenPuck) |

## Projects HIDMaestro builds on

[DsHidMini](https://github.com/nefarius/DsHidMini) showed that a UMDF2 driver under Windows' own HID
driver can present a controller, with `xinputhid` on top for XInput. HIDMaestro's default driver
follows that design.

[usbip-win2](https://github.com/vadimgrn/usbip-win2) is the host controller under the USB/IP driver.
Its files come with HIDMaestro unchanged.

[ViGEmBus](https://github.com/nefarius/ViGEmBus) unplugs a program's devices when that program ends.
HIDMaestro keeps the same promise. [vJoy](https://github.com/njz3/vJoy) is the reference for a force
feedback descriptor that DirectInput accepts.

## HIDMaestro's own notes

The repository keeps the evidence behind these pages.

- [INTERNALS.md](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/INTERNALS.md) describes
  every mechanism with its measurements.
- The [design notes](https://github.com/hifihedgehog/HIDMaestro/tree/master/docs/design) cover programs
  side by side, devices as data and the output signal.
- The [investigations](https://github.com/hifihedgehog/HIDMaestro/tree/master/docs/investigations) hold
  traces, registry dumps and disassembly.
- The [test suite](https://github.com/hifihedgehog/HIDMaestro/tree/master/test/regression) repeats the
  checks on a live computer. [Testing and verification](testing-and-verification.md) says how to run it.

If a statement here does not match what you see, open an
[issue](https://github.com/hifihedgehog/HIDMaestro/issues) with the profile, the program and the Windows
version.

---

*Last updated for HIDMaestro 2.4.3.*
