# Removing HIDMaestro

*One tool, or one call from your program, takes the controllers, the drivers, the certificate and the files off a computer, and says what stays and why.*

`HIDMaestroUninstall.exe` removes HIDMaestro from a prompt or from an installer.
`HMUninstall` does the same from inside a program. Both run the same code and report
the same items.

Every program that embeds HIDMaestro shares one driver, one certificate and one set of
files ([Programs side by side](../sdk/programs-side-by-side.md)), so a removal takes them
from all of them. It does not start while another of these programs runs. A program that
starts later installs the driver again
([Driver install and signing](../reference/driver-install-and-signing.md)).

---

## The tool

`HIDMaestroUninstall.exe` is in the release ZIP, in the folder `HIDMaestroUninstall`,
for x64 and for ARM64. It needs no .NET runtime. Windows asks for administrator rights
when it starts.

```
HIDMaestroUninstall [--preview] [--yes] [--include-usbip] [--json]
```

| Option | What it does |
|---|---|
| none | Lists what goes and what stays, asks, then removes |
| `--preview` | Lists only, and changes nothing |
| `--yes` | Removes without asking |
| `--include-usbip` | Also takes what usbip-win2's own installer left ([usbip-win2](#usbip-win2)) |
| `--json` | Writes the report as JSON. It asks no question, so it needs `--preview` or `--yes` |

| Exit code | Meaning |
|---|---|
| 0 | Removed. For a preview: nothing blocks the removal |
| 3 | Removed, and Windows deletes the last items when it next starts |
| 2 | Blocked by another program that uses HIDMaestro, named in the report |
| 1 | Failed, or did not run: an item could not be removed or read, an unknown option, the question answered with no, or no administrator rights |

With code 2, nothing has changed if the program was running before the removal began. If
it started in the middle, the removal stopped before the step that would have taken
something it uses, and the report says what was done until then.

---

## From a program

```csharp
HMUninstallReport preview = HMUninstall.Preview();     // changes nothing
HMUninstallReport report = HMUninstall.Run();          // needs administrator rights

switch (report.Status)
{
    case HMUninstallStatus.Blocked:
        foreach (var p in report.RunningPrograms)
            Console.WriteLine($"Close {p.ImagePath ?? "process " + p.ProcessId} first.");
        break;
    case HMUninstallStatus.Failed:
        foreach (var e in report.Entries)
            if (e.Outcome == HMUninstallOutcome.Failed)
                Console.WriteLine($"{e.Kind} {e.Location}: {e.Reason}");
        break;
}
```

`Run` returns when it is done. That took 1.3 seconds in Windows Sandbox for four
controllers, and takes longer with more devices. On a thread that owns a window it works
on another thread since 2.4.4, and the window answers what Windows asks it meanwhile. It
throws `UnauthorizedAccessException` when the program does not run as administrator, and
`LockRecursionException` when a window's own code calls it inside a create.
`new HMUninstallOptions { IncludeUsbip = true }` is the tool's `--include-usbip`.

`Preview` runs without administrator rights and then reads less. A HIDMaestro folder it
cannot open comes back as a failed item, and the status is `Failed`. Some items it
cannot read are left out of the list: a driver record, another account's SteamVR
settings, an account in the profile list, and folders set aside in `%ProgramData%`.

A program never blocks its own removal. Its controllers go with the rest. Each
`HMController` object it still holds has no device behind it and should be disposed. The
program can install the driver and create controllers again afterward.

### In your uninstaller

Run `HIDMaestroUninstall.exe --yes --json` as administrator after your program has
exited, and read the exit code. Code 2 means that another program uses HIDMaestro. Leave
it in place, or ask the user to close that program and run the tool again. Code 3 needs no
restart now: the remaining files go at the next one.

### Behind a settings button

Show what `HMUninstall.Preview()` returns, then call `HMUninstall.Run()`. When the status is
`Blocked`, name the programs in the report and ask the user to close them. A program that is
closed needs no warning: it installs the driver again when it next creates a controller.

---

## What a removal does

It reads everything first, removes in this order, reads the computer again, and reports
each item.

| Step | What happens |
|---|---|
| 1. Devices | Every HIDMaestro device goes, plugged in or not: controllers, keyboards, mice, and the forms older releases made. USB/IP devices are unplugged, and the records Windows kept of them go too, as long as `HIDMaestroUsbRecords` shows that HIDMaestro created them. The record of a real device with the same identity stays |
| 2. Interface registrations | XUSB and WinExInput entries leave `DeviceClasses` when they belong to HIDMaestro, or to no device at all |
| 3. Shared settings | The `joy.cpl` names and GameInput tables a controller changed go back to what they were, and so does the `usbflags` entry of a USB/IP controller. A value another program changed since stays as it is |
| 4. Name overrides | Each name that `HMOemNameOverride.Set` wrote goes back to the earlier one |
| 5. DeviceOverrides keys | A `root#VID_xxxx&PID_yyyy` key of a release through 2.4.3 goes when it holds only HIDMaestro's value and no other driver's device uses it. Later releases write none |
| 6. SteamVR | HIDMaestro's driver folder leaves the `openvrpaths.vrpath` file of every account. The file belongs to SteamVR and stays |
| 7. usbip-win2 | Goes when HIDMaestro installed it and nothing else uses it ([usbip-win2](#usbip-win2)) |
| 8. Driver packages | `hidmaestro.inf`, `hidmaestro_xusb.inf`, the `hmwinusb_*.inf` packages, and the XUSB shim packages that releases through 1.1.21 installed go, without forcing. A package that a device still uses is reported as `Failed` |
| 9. Driver host keys | `HIDMaestro`, `HMXInput` and `HMXusbShim` go from `WUDF\Services`. Windows' own entries are never touched |
| 10. The GameInput service | HIDMaestro sets `GameInputSvc` to start automatically when it finds it stopped, and records what was set before. The removal puts that back. The service keeps running |
| 11. Registry keys | HIDMaestro's own keys go. One that still records something that was not put back stays, since it is the only record of it |
| 12. The certificate | `CN=HIDMaestroTestCert` leaves the computer's `My`, `Root` and `TrustedPublisher` stores once no HIDMaestro driver package is left. Its private key goes last |
| 13. Files | `%ProgramFiles%\HIDMaestro` and `%ProgramData%\HIDMaestro` go, and the folders that releases through 1.12.0 left in each account's `%TEMP%` and in `C:\Windows\Temp`, by their exact names |

These are the registry keys it works on, all under `HKEY_LOCAL_MACHINE`:

| Step | Key |
|---|---|
| 2. Interface registrations | `SYSTEM\CurrentControlSet\Control\DeviceClasses` |
| 5. DeviceOverrides keys | `SYSTEM\CurrentControlSet\Control\DeviceOverrides` |
| 9. Driver host keys | `SOFTWARE\Microsoft\Windows NT\CurrentVersion\WUDF\Services` |
| 11. Registry keys | `HIDMaestro`, `HIDMaestroOwners`, `HIDMaestroRegistryLedger`, `HIDMaestroPackagesLeft`, `HIDMaestroOemOverrides`, `HIDMaestroGameInputSvc` and `HIDMaestroUsbRecords` under `SOFTWARE` |

A removal looks for programs that use HIDMaestro four times: before it starts, before the
devices, before the name overrides, and before the driver packages. It stops at the look
that finds one. Steps 8 to 13 hold the lock that a driver install takes, so nothing is
installed between the last look and the last file.

It never restarts the computer and never creates a keyboard or mouse. It ends a driver
host only when that host runs HIDMaestro's driver alone.

### Programs that start in the middle

A program built on 2.0.1 or later waits for the removal to end, then installs the driver
again. The wait comes at the first call that would put HIDMaestro back:

- `InstallDriver`, `InstallUsbipBackend`, every create and every cleanup
- `HMOemNameOverride.Set`, and `Clear` and `RecoverOrphans` when a name is waiting to be put back
- `HMVR.EnsureDriverRegistered` once it has found SteamVR, `HMVR.SetSteamVRPathHint` and `HMVR.UnregisterDriver`

After that call the program counts as running, and it blocks the next removal. While a
program runs `HMUninstall.Run` itself, these calls write nothing: `Set`,
`SetSteamVRPathHint`, `InstallUsbipBackend` and, with SteamVR present,
`EnsureDriverRegistered` throw `InvalidOperationException`, and the others return.

A program on 1.12.0 or 2.0.0 does not wait, and the four looks find it. One built on a
release before 1.12.0 leaves no sign that it runs, so a removal cannot see it.

### Files in use, and links

A file that another program holds open inside `%ProgramFiles%\HIDMaestro` is deleted when
Windows next starts, as long as only administrators can change the folders above it. A
file held open anywhere else, such as the SteamVR driver while SteamVR runs, stays and is
reported as `Failed` with Windows' own error. Close that program and run the removal
again.

The removal opens each folder as itself and never through a link. A link under one of
HIDMaestro's own names is deleted as a link, and what it points to stays.

---

## usbip-win2

USB/IP controllers use usbip-win2's virtual host controller. Other programs install it
too, so a removal is careful with it.

- HIDMaestro's own USB/IP devices are unplugged every time.
- The host controller, its driver package and its service go when HIDMaestro installed them, which `HKLM\SOFTWARE\HIDMaestroUsbip` records, and nothing else uses them.
- With `--include-usbip`, what usbip-win2's own installer left goes as well: its task, `C:\Program Files\USBip`, the Start menu entries, the entry in Apps and its root-hub filter.
- A host controller that has carried a device since Windows started stays, with its package, and so does an older one whose update did not go through. Run the removal again after a restart. The volatile key `HKLM\SOFTWARE\HIDMaestroUsbipSession` remembers both until then.

HIDMaestro through 2.0.0 ran usbip-win2's installer and kept no record of it. A removal
leaves such an install alone unless you ask for `--include-usbip`.

HIDMaestro's own filter service goes with every removal. HIDMaestro runs
usbip-win2's root-hub filter as `HIDMaestroUsbipFilter`, on its own host controller's root
hub alone ([Platform support](platform-support.md#the-usbip-driver)). The removal takes
it out of the hub's record and restarts no hub, so Windows deletes the service and its
file `HIDMaestroUsbipFilter_*.sys` at the next start.

usbip-win2's own filter `usbip2_filter` sits on every USB 3 root hub, and only
`--include-usbip` takes it. Windows then installs each of these hubs again without it,
which disconnects the devices on the hub for a moment. A hub that cannot restart now
finishes at the next start.

---

## What stays

- A shared value, a name or a DeviceOverrides key that another program changed after HIDMaestro did.
- A HIDMaestro folder that also holds files HIDMaestro did not write. The report names them.
- The WinUSB package of a real Wii U GameCube adapter that HIDMaestro bound, with the certificate, while a device record Windows keeps still names it. Every adapter of that model has the same serial number, so HIDMaestro does not remove the record. Remove it in Device Manager with hidden devices shown, then run the removal again.
- The device record of a USB/IP controller made before 2.3.0, which kept no list of the records it made.
- The start type of `GameInputSvc` where a release through 2.2.0 changed it, since those releases did not record the earlier one.
- A name override set before 2.0.1, and the part of an override that belongs to another account, until that account runs the removal.
- Another account's SteamVR entry in a file that its `VR_PATHREG_OVERRIDE` names.
- The records Windows keeps of a controller's speaker and microphone under `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices`.
- The Visual C++ runtime that usbip-win2's installer added. Other programs share it.
- What Windows logs about drivers and devices, such as `C:\Windows\INF\setupapi.dev.log`.

---

## The report

`--json` writes the report in this form:

```json
{
  "schemaVersion": 1,
  "preview": false,
  "status": "Removed",
  "exitCode": 0,
  "runningPrograms": [],
  "entries": [
    {
      "kind": "driver package",
      "location": "oem5.inf (hidmaestro.inf)",
      "outcome": "Removed",
      "reason": null
    }
  ]
}
```

| Field | Value |
|---|---|
| `status` | `Removed`, `RemovedRestartPending`, `Blocked`, `Failed` or `Previewed` |
| `exitCode` | The code the tool exits with |
| `runningPrograms` | Empty unless `status` is `Blocked`, then one object for each program |
| `entries[].outcome` | `WouldRemove`, `Removed`, `RemovedAtRestart`, `Kept` or `Failed` |
| `entries[].reason` | Why the item stays, or how it failed |

A program that blocks the removal is listed like this:

```json
{
  "processId": 4528,
  "imagePath": "C:\\Program Files\\PadForge\\PadForge.exe",
  "sdkVersion": "2.4.3"
}
```

`processId` is 0 when a program is known to run and its process has no name to give.
`imagePath` and `sdkVersion` are null when they are unknown. Later versions of the report
add fields, and `schemaVersion` goes up only when a field that exists changes.

`HMUninstallReport` holds the same things as `Status`, `IsPreview`, `RunningPrograms` (a
list of `HMRunningProgram`) and `Entries` (a list of `HMUninstallEntry` with `Kind`,
`Location`, `Outcome` and `Reason`).

| Kind | What its location holds |
|---|---|
| `devnode` | The device instance ID |
| `interface registration` | The registry path under `HKLM` |
| `shared registry key` | A GameInput table |
| `shared registry value` | A `joy.cpl` name |
| `WinUSB binding` | The adapter's device instance ID |
| `OEM name override` | The override's record under `HKLM\SOFTWARE\HIDMaestroOemOverrides` |
| `DeviceOverrides key` | The registry path under `HKLM` |
| `OpenVR registration` | The `openvrpaths.vrpath` file |
| `driver package` | `oemNN.inf (original name)` |
| `WUDF service key` | The registry path under `HKLM` |
| `registry key` | The registry path under `HKLM` |
| `certificate` | `LocalMachine\<store>\<thumbprint>` |
| `folder` | The path |
| `service setting` | The start type of `GameInputSvc` |
| `removal step` | A step that could not run, with the error |

The usbip-win2 part also reports `service`, `registry value`, `scheduled task`, `file`,
`Apps entry`, `hardware id` and `USB/IP import`.

---

## What is tested

Scenarios S73 and S101 of the [regression battery](../reference/testing-and-verification.md) run the
removal in Windows Sandbox. [`docs/UNINSTALL.md`](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/UNINSTALL.md)
in the repository has every rule of it.

---

*Last updated for HIDMaestro 2.4.5.*
