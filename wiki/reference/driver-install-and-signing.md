# Driver install and signing

*What `InstallDriver` puts on a computer: the driver packages, the certificate made there, and the check that skips a finished install.*

## What the DLL carries

`HIDMaestro.Core.dll` holds everything it installs, for x64 and ARM64. It picks the files for the
computer it runs on, also when an x64 program runs under emulation on an ARM64 computer.

| Files | What they are |
|---|---|
| `HIDMaestro.dll`, `hidmaestro.inf` | The HID driver and its package |
| `HMXInput.dll`, `hidmaestro_xusb.inf` | The XUSB companion and its package |
| `hmswd.exe` | The program that makes software devices |
| `usbip2_ude.sys`, `.inf` and `.cat`, `usbip2_filter.sys` | usbip-win2 0.9.8.1's host controller and its hub filter, as that project signed them |
| The `hidmaestro` folder for SteamVR | The driver for [VR controllers](../sdk/vr-controllers.md), x64 |
| 344 profiles | JSON |

The DLL carries no tool from the Windows SDK. It makes the catalogs and signatures itself, through
Windows' own `wintrust.dll` and `mssign32.dll`.

---

## What `InstallDriver` does

1. Compares the installed driver files with its own. If they are the same, it is done, in 40 to 60 ms.
2. Takes a lock, so that two programs do not install at once, and looks again.
3. Makes the certificate if the computer has none yet.
4. Writes the driver files to a folder that only administrators can change, and signs them.
5. Makes and signs a catalog for each package.
6. Adds both packages to Windows with `pnputil`.

`HMContext.LastDriverInstall` says what came of it:

| Installed before | What happens | Result |
|---|---|---|
| Nothing | Installs both packages | `Installed` |
| This version | Nothing | `AlreadyCurrent` |
| This version, with one package missing | Adds the missing one | `Installed` |
| An older version | Installs this one | `Upgraded` |
| A newer version | Keeps it | `KeptNewer` |

A driver is never replaced by an older one. When another program has controllers on an older driver,
the new packages are added beside the old ones. Those controllers go on as they are, and every new
one gets the new driver.

Installing a driver and creating a controller need administrator rights. Reading the profiles does
not.

---

## The certificate

The certificate is `CN=HIDMaestroTestCert`. It is made on each computer, with an RSA key of 2048 bits
for signing code, and is valid for ten years. The key stays in the computer's own certificate store.
The certificate stands in three stores of the computer:

- `My`, with the key
- `Root` and `TrustedPublisher`, so that Windows accepts the packages without a question

HIDMaestro signs only its own packages with it. [Removing HIDMaestro](../start/removing-hidmaestro.md)
takes it out of all three stores.

---

## The staging folder

Everything that runs with administrator rights comes from
`%ProgramFiles%\HIDMaestro\Staging\<version>-<hash>`. No program without those rights can put a file
there. Before each use the SDK checks:

- the owner and the rights of every folder on the way. A folder that someone else could write to is
  moved aside and made again, or the install stops with the reason
- the SHA-256 of every file, while it holds the file open so that nobody can change it

Tools such as `pnputil` get a `TEMP` folder of the same kind. An install deletes the folders of
versions that no running program uses. When the driver is current, nothing is written at all.

The SteamVR driver is the exception. SteamVR loads it from one fixed place,
`%ProgramData%\HIDMaestro\openvr\hidmaestro`, and only SteamVR runs it.

---

## The driver of a new controller

A create installs the driver on its own device and on no other. Windows searches the whole driver
store for the best match, which takes time, so the SDK remembers the choice for each kind of device,
also across starts of your program. When the driver store changes, it searches again.

---

## The USB/IP driver

The USB/IP driver is [usbip-win2](https://github.com/vadimgrn/usbip-win2) 0.9.8.1, unchanged and with
its own signature. HIDMaestro installs its host controller from the package and never runs usbip-win2's
installer. It happens at the first controller that needs it, or when your program calls
`InstallUsbipBackend`.

| On the computer | What HIDMaestro does |
|---|---|
| No host controller | Installs one |
| Another program's usbip-win2 0.9.8.1 | Uses it as it is |
| An older one, whoever installed it | [Moves it to 0.9.8.1](../start/platform-support.md#the-usbip-driver) when nothing has used it since Windows started and no other program has it open |
| One that does not answer | Restarts it |

Another program may run usbip-win2's installer afterward, which adds a second host controller.
HIDMaestro works with two.

The install leaves no entry in Windows' list of apps, no program folder and no scheduled task. It
notes what it did under `HKLM\SOFTWARE\HIDMaestroUsbip`, so that a removal takes away HIDMaestro's
install and leaves another program's.

### The hub filter

A small filter driver on the virtual USB hub lets speaker sound arrive evenly and gives each
packet of a recording its time. Since 2.4.0 HIDMaestro runs usbip-win2's filter as a service of its
own, `HIDMaestroUsbipFilter`, on the hub of its own host controller and on no other. Your real USB
devices are not touched.

The filter loads when that hub starts. If no controller is attached, HIDMaestro restarts the hub for
it, at most once in a Windows session. A program that creates its first controller while another one is
still installing the driver waits for the filter. Since 2.4.4 that includes a computer where the setup of an older
usbip-win2 left a filter of its own. The move from an older usbip-win2 ends with the filter in place, before
a controller is plugged in. A computer with the filter of usbip-win2 0.9.8.1 needs no second one.

---

## WinUSB packages

[`BindWinUsb`](../sdk/gamecube-adapter.md#dolphin-slippi-and-sdl) makes a driver package for one
profile, so that programs with libusb can open the device. The package is signed like the others and
matches only a virtual device: for a real one, Windows' own driver ranks higher. It is installed on
the one device you bind.

When the device goes, the package goes at the next full cleanup, as soon as no device uses it.

---

## Logs

HIDMaestro writes no log by default. Two environment variables turn one on, both in
`%TEMP%\HIDMaestro`:

| Variable | File | Content |
|---|---|---|
| `HIDMAESTRO_DIAG=1` | `teardown_diag.log` | Installs, creates and removals, with the output of each tool |
| `HIDMAESTRO_TIMING=1` | `setup_timing.log` | The time of each step of a create |

---

*Last updated for HIDMaestro 2.4.5.*
