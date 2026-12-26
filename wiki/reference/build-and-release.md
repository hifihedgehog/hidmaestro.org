# Build and release

*From the source to the release ZIPs, for x64 and ARM64.*

## What you need

- the .NET 10 SDK. `global.json` names the version
- Visual Studio 2022 or newer with the C++ build tools for x64 and for ARM64, which is a component of
  its own
- the Windows SDK and WDK 10.0.26100.0

---

## Building

```cmd
scripts\build_all.cmd
```

This builds the driver, the companion and `hmswd.exe` for both architectures, the SteamVR driver, and
then the SDK with all of them inside. The first build also downloads usbip-win2's installers, checks
their SHA-256, and takes the driver files out of them. A different hash stops the build.

`dotnet build` builds the rest:

| Folder | Program |
|---|---|
| `test` | `HIDMaestroTest`, the test program |
| `example\SdkDemo` | A small program with one controller |
| `tools\HIDMaestroProfileExtractor` | The [profile extractor](../profiles/profile-extractor.md) |
| `tools\HIDMaestroProfileCheck` | The check for [profile files](../profiles/profile-system.md#checking-a-profile-before-you-ship-it) |
| `tools\HIDMaestroUninstall` | The [complete removal](../start/removing-hidmaestro.md) |

They build for the computer's architecture. `-p:HMTargetArchitecture=arm64` or `x64` chooses the
other one. There is only a Release configuration, and `-c Debug` stops with an error.

The results are in these folders:

| Folder | Content |
|---|---|
| `build\`, `build\arm64\` | The native files and their INFs |
| `build\openvr\hidmaestro\` | The SteamVR driver |
| `sdk\HIDMaestro.Core\bin\Release\net10.0-windows10.0.26100.0\` | `HIDMaestro.Core.dll`, one file for both architectures |

---

## Settings

Each setting is an environment variable. The first two also work as `-p:` on a `dotnet build` of the
SDK.

| Setting | Effect | Without it |
|---|---|---|
| `HMSkipArm64=true` | Leaves out everything for ARM64 | Both architectures |
| `HMSkipUsbip=true` | Leaves out the USB/IP driver and downloads nothing for it | The driver is included |
| `HM_SDK_ROOT` | The Windows SDK | `%ProgramFiles(x86)%\Windows Kits\10` |
| `HM_WDK_ROOT` | The WDK | `HM_SDK_ROOT` |
| `HM_WDK_ROOT_ARM64` | The WDK for the ARM64 build | `HM_WDK_ROOT` |
| `HM_WDK_VERSION` | The version folder of both | `10.0.26100.0` |
| `HM_STAMP_TIME` | The time in the driver's version, as `2026-12-24T18:30` | The time the build starts |

In a build prompt of Visual Studio or of the EWDK, the scripts take the folders from that prompt.

The WDK can come from NuGet: `HM_WDK_ROOT` is then the `c` folder of `Microsoft.Windows.WDK.x64` and
`HM_WDK_ROOT_ARM64` that of `Microsoft.Windows.WDK.ARM64`. The Windows SDK still has to be an
installed one. A folder that lacks what the build reads stops it with the name of the setting.

The native code compiles at warning level 4 (`hmswd.exe` at 3) without a warning. The driver and the
companion use `/Ox /Os`, the WDK's own setting for a release, the SteamVR driver `/O2` and
`hmswd.exe` `/O1`.

### What a build carries

`HMBuildInfo` reads it from the DLL itself: `DriverArchitectures`, `UsbipArchitectures`,
`HasOpenVrDriver` and `IsComplete`. A controller that needs a part the build does not have throws
`HMPayloadMissingException` before anything is changed on the computer.

---

## NativeAOT, trimming and single files

The SDK works in all three. Profiles load through JSON code that is generated at build time, every
Windows call goes through `LibraryImport`, and a Release build treats each warning of the trim,
single-file and AOT analyzers as an error. The test program `aot_smoke` is published four ways,
NativeAOT and trimmed single-file for each architecture, and creates a controller in each.

A NativeAOT program has the catalog loaded 17 ms after its start. The same program takes 168 ms with
the JIT and 346 ms as a trimmed single file, because trimming removes the framework's precompiled
code. These are medians of 30 starts on a Lenovo Legion Pro 7, measured during the work on 2.0.0.

---

## Versions

`Directory.Build.props` has the version of every program and of the native files. The driver's INF
files have the version of the driver, which moves only when the driver changes. The build adds the date
and, as a fourth number, the minute.

So every native build is a new driver to Windows, and the first `InstallDriver` of a new release
installs it. `InstallDriver` compares the files themselves, so a rebuilt SDK with the same driver
files installs nothing.

---

## Releasing

1. Commit everything and set the tag. The version inside the DLL names the commit.
2. Run `scripts\pre-tag-validate.cmd` as administrator. It builds everything from the tag, builds the
   native parts once more from each kind of WDK folder, and runs
   [all 115 scenarios](testing-and-verification.md).
3. Run the scenarios on the other test computers with the same files.
4. Pack the files that were tested.

A release has one ZIP for x64, `HIDMaestro-v2.4.3.zip`, and one for ARM64,
`HIDMaestro-v2.4.3-arm64.zip`. Both have the same layout:

```text
HIDMaestro-v2.4.3/
  HIDMaestro.Core.dll           the SDK, the same file in both ZIPs
  HIDMaestroTest/
  HIDMaestroProfileExtractor/
  HIDMaestroProfileCheck/
  HIDMaestroUninstall/          runs without .NET
  README.md
  LICENSE
  THIRD-PARTY-NOTICES.txt
```

To run part of the scenarios while you work on something:

```powershell
test\regression\regression_battery.ps1 -Filter 'S08*'
```

---

*Last updated for HIDMaestro 2.4.3.*
