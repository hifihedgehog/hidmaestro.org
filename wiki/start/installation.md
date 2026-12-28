# Installation

*Add one DLL to your project and call `HMContext.InstallDriver()`. Both drivers and every profile are inside it.*

## Requirements

| Requirement | Details |
|---|---|
| Windows | Windows 10 or 11 on x64, or Windows 11 on ARM64 |
| Your program | A 64-bit .NET 10 process |
| Rights | Administrator, to install the driver and to create controllers |

A program can read the profiles without administrator rights. A 32-bit program is
not supported. [Platform support](platform-support.md) says which driver runs
where, and what was measured on each test computer.

## Get the DLL

Download the release ZIP for your computer from the
[latest release](https://github.com/hifihedgehog/HIDMaestro/releases/latest) and
take `HIDMaestro.Core.dll` out of it. The DLL is the same file in both ZIPs and
runs on x64 and ARM64. The tools beside it are built for one of the two.

Reference the DLL in your project:

```xml
<PropertyGroup>
  <TargetFramework>net10.0-windows10.0.26100.0</TargetFramework>
  <RuntimeIdentifier>win-x64</RuntimeIdentifier>
</PropertyGroup>
<ItemGroup>
  <Reference Include="HIDMaestro.Core">
    <HintPath>path\to\HIDMaestro.Core.dll</HintPath>
  </Reference>
</ItemGroup>
```

For an ARM64 program, write `win-arm64`. The driver follows the computer, not the
program: an x64 program that Windows on ARM64 emulates gets the ARM64 driver.

NativeAOT, trimmed and single-file programs work too, and need no setting of
their own ([Platform support](platform-support.md#nativeaot-trimmed-and-single-file-apps)).

## Create a controller

```csharp
using HIDMaestro;

using var ctx = new HMContext();
ctx.LoadDefaultProfiles();
ctx.InstallDriver();
using var controller = ctx.CreateController(ctx.GetProfile("xbox-360-wired")!);
controller.SubmitState(new HMGamepadState { Buttons = HMButton.A });
```

Dispose the controller to remove it. Dispose the context to release every
controller it still has. The [Quickstart](quickstart.md) goes on from here, with
more input and with the rumble a game sends back.

## Several programs on one computer

Two or more programs that embed HIDMaestro can run at the same time. Each calls
`InstallDriver()` itself. One program installs at a time, an older driver is
replaced, and a newer one is kept. `HMContext.LastDriverInstall` says which of
these happened. See [Programs side by side](../sdk/programs-side-by-side.md).

A program built on HIDMaestro 1.x still removes every HIDMaestro device on the
computer when it starts, so programs built on 1.x must move to 2.0.0 or later
([Moving from 1.x](migration.md)).

## The USB/IP driver

Some controllers need the USB/IP driver: the ones with sound, for example, and
every controller on ARM64. The SDK installs it the first time one is created.
Nothing is downloaded, no window appears, and no USB device disconnects.
`HKLM\SOFTWARE\HIDMaestroUsbip` records the install, so a
[removal](removing-hidmaestro.md#usbip-win2) can tell it from another program's.

A computer with an older usbip-win2 moves to 0.9.8.1 by itself, whichever program
installed it. That happens at the first controller that needs the driver, in a
Windows session where nothing has used it yet and no other program has it open.
Until then the older one keeps working. A program of your own that talks to the older version, usbip-win2's `usbip`
command among them, needs its 0.9.8.1 version afterward. Set
`HIDMAESTRO_KEEP_TRANSPORT=1` to turn the move off.
[Platform support](platform-support.md#the-usbip-driver) has the details.

## Build from source

You need the .NET 10 SDK, the Windows SDK and WDK 10.0.26100.0, and Visual Studio's
C++ tools for x64 and ARM64. One script builds everything:

```powershell
scripts\build_all.cmd
```

It builds the drivers for x64 and ARM64 first and the SDK after them. A build can
leave out the ARM64 driver or the USB/IP driver, and can take the Windows SDK and
WDK from other places. [Build and release](../reference/build-and-release.md) lists
each setting.

---

*Last updated for HIDMaestro 2.4.4.*
