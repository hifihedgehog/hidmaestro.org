# How programs share a computer

*The claims, numbers, cleanup rules and locks that keep programs built on HIDMaestro out of each other's way.*

[Programs side by side](../sdk/programs-side-by-side.md) says what a program can rely on. This page
shows how that is done, for work on HIDMaestro itself and for support. Every step with its measurements
and sources is in the
[design note](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/design/coexistence.md) and in
[INTERNALS.md](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/INTERNALS.md#programs-side-by-side).

The rules hold between programs on 2.0.0 or later. [Programs built on 1.x](#programs-built-on-1x) do not
know them.

---

## Claims

A program claims its place before its first change to the computer. Each of its controllers then claims a
number and an identity. A claim is a named pipe that allows one instance, so Windows itself refuses the
second program that wants it. Windows also deletes the pipe when the process ends, however it ends. A
program that was killed holds nothing.

| Claim | Pipe | Held |
|---|---|---|
| The program | `HIDMaestro.Owner.<id>` | Until the program ends |
| A controller's number | `HIDMaestro.Index.<N>` | As long as the controller exists |
| A controller's identity | `HIDMaestro.Identity.<token>` | As long as the controller exists |

All three are under `\\.\pipe\ProtectedPrefix\Administrators\`, where only a program with administrator
rights can create a pipe. No other program can take a claim first and pass for its owner.

Beside its claim a program keeps a record under `HKLM\SOFTWARE\HIDMaestroOwners\<id>`: its process, path,
start time and SDK version, and one entry for each controller. An entry is written before the first
device is made and deleted after the last one is gone. A record without its claim belongs to a program
that has ended.

A program without administrator rights takes no claim. Its cleanups do nothing, `InstallDriver` returns
`AlreadyCurrent` when this build's driver is there, and everything else throws
`UnauthorizedAccessException`.

---

## Transport index

`HMController.TransportIndex` is a controller's number on the computer. It equals the slot in your
context when nobody else uses that number, and otherwise it is the lowest free one. These follow it:

- the names of the shared memory and its events, which `HMController.SectionNames` returns
- on the UMDF2 driver the serial number of a profile without the key [`serialNumber`](../profiles/profile-system.md#the-serial-number), such as `HM-CTL-0003`
- one byte of the Bluetooth address that a DualSense or Switch Pro Controller answers with. Over Bluetooth that address is its serial number too
- the bus ID of a controller on the USB/IP driver, such as `1-4` for index 3
- the identity of a controller without a key, such as `HM_0003`, and with it the device path

A controller with an identity key keeps its path, its container and its USB serial number on any index.

While a program built on 1.12.0 runs, numbers start at 64. That program takes low numbers without
looking at others, so a newer one stays clear of them.

---

## Identity

A create that asks for an identity in use is refused with `HMResourceInUseException`, whichever program
holds it. A cleanup also holds an identity while it removes the devices a closed program left under it.
A create that meets one waits up to 120 seconds for it.

Before it makes anything, a create removes what a closed program left under its key, whatever kind of
controller that was. When such a device cannot be removed, the create is refused with the device's name
and gives the key back. The usual cause is a program that has the device open.

A context that nobody disposed keeps its controllers and their keys until the process ends.

---

## Cleanups

A cleanup removes a device only on proof that its program is gone.

| The device | Its program | What happens |
|---|---|---|
| In a record whose claim is held | Runs | Stays |
| In a record whose claim is gone | Has ended | Removed, with everything the record lists |
| In no record, its number or identity claimed | Runs | Stays |
| In no record, the pipe of a 1.12.0 program held | Runs | Stays |
| In no record, that pipe gone, the program's memory section there | Has ended | Removed |
| In no record, no pipe and no section | Is older than 1.12.0 and leaves no sign | Stays |

The cleanup takes the claims of what it removes and holds them until the devices are out of the device
tree, so no create lands among them. What it cannot confirm gone stays on record for the next cleanup. A
device on the USB/IP driver belongs to the program whose record names its server port, and is unplugged
when nothing listens there anymore.

`RemoveAllVirtualControllers(HMCleanupScope.Everything, ...)` skips the proof and removes every
HIDMaestro device on the computer.

---

## When a program ends

A program that exits without disposing its controllers has them removed by the SDK's own exit handler.
The handler waits up to 10 seconds in all for a create under way, for the background cleanup and for
another program's turn, then removes the devices. Whatever it cannot finish, and whatever a killed
program leaves, goes with the next cleanup of any program on the computer.

Windows keeps records of devices that are gone. A cleanup on a background thread removes HIDMaestro's
once in each run of a program. The first of `InstallDriver`, the first create and
`RemoveAllVirtualControllers()` starts it without waiting for it, and a create waits while it runs.

---

## Installing the driver

Two programs that call `InstallDriver` at the same moment take turns, and the second finds the work done.
The installed version is the newest one in Windows' driver store.

| Installed | What `InstallDriver` does | `LastDriverInstall` |
|---|---|---|
| Nothing | Installs its own | `Installed` |
| Its own | Nothing | `AlreadyCurrent` |
| Its own, with one package missing | Adds the missing package | `Installed` |
| A newer one | Keeps it and runs on it | `KeptNewer` |
| An older one that nobody uses | Replaces it | `Upgraded` |
| An older one that another program uses | Adds its own beside it and changes no present device | `Upgraded` |

After the last case the other program's controllers keep the driver they run on, and every new
controller gets the newest one. A create installs the driver on its own device and no other.

---

## Machine-wide locks

The locks are mutexes in a private namespace that only SYSTEM and administrators can open. Each name
starts with `HIDMaestro.Admin\`.

| Lock | Held for | Longest wait |
|---|---|---|
| `Deploy` | Adding and removing driver packages, and the check before a create on the default driver | 10 minutes |
| `Transport` | Installing, updating and repairing the host controller of the USB/IP driver | 10 minutes |
| `Pnp` | One device registration or one removal | 10 minutes |
| `WinUsb` | The driver change for a real GameCube adapter | 2 minutes |
| `WinUsbFollowUp.<entry>` | An adapter that left before its driver was put back | None, it is skipped |
| `Staging` | The folder that holds HIDMaestro's tools | 2 minutes |
| `Ledger` | Registry values that real devices share with virtual ones | None set, 30 seconds for `WinUsb` work |

A program always takes them in the same order: `Deploy`, `WinUsb`, `Ledger`. `Pnp` comes after `Deploy`
and before `Staging`. `Transport` is taken on a thread that holds no other lock.

A program built on 1.12.0 writes the same registry values under a mutex of its own,
`Global\HIDMaestro-OEM-Recovery`, so `Ledger` takes that one too. When it belongs to neither SYSTEM nor
the administrators, `Ledger` goes on without it after five seconds.

---

## Registrations and removals

The `Pnp` lock covers every device a program registers or removes, one at a time, so none is registered
while another is being removed. Most take a fraction of a second. When programs hold a device open, one can
take close to four minutes before it gives up.

### Before a registration

A create first removes what stands in its way: an earlier device with its ID, and
any device whose children would get the same path as its own. Then it waits up to 30 seconds for installs
that Windows still has to finish, takes the lock and looks once more. Windows does not allow that wait
in a callback that has to return quickly, so a service must not create a controller in its start or
control handler
([Microsoft's page on the call](https://learn.microsoft.com/windows/win32/api/cfgmgr32/nf-cfgmgr32-cm_waitnopendinginstallevents)).

### After a removal

The device has to be out of the device tree. One that was uninstalled also has to be
gone from Windows' records. Windows' own notice of the removal has to arrive within two seconds more.

| Result | When | What follows |
|---|---|---|
| `Removed` | All of that happened | Nothing |
| `GoneWithoutRemoved` | The device is gone and the notice did not come | A line in the log |
| `NotGone` | The device or its record is still there | The next registration under its ID is refused |

[When a create is refused](../sdk/programs-side-by-side.md#when-a-create-is-refused) lists what your
program sees.

---

## Programs built on 1.x

A program on 2.0.0 or later puts its driver in place of an older one, whatever runs on it, and leaves a
running 1.12.0 program's controllers alone. It knows them by the pipe that program holds, by what the
driver noted about it, and by the registry entries its creates write.

A 1.x program gives nothing back:

- Its `InstallDriver` and its first create each remove every HIDMaestro device on the computer.
- It replaces the installed driver with its own when the two differ.
- It takes the lowest number free among its own controllers. When it has none at the moment, nothing
  shows that it runs, and a newer program can take the number it wants next.

On the newer driver its controllers keep input and output and lose the answers to feature requests. A
PlayStation controller then has no calibration, pairing or firmware data, and over Bluetooth a DualSense
or DualShock 4 sends no extended report.

Older programs also write into Windows' records of devices. A program on 2.4.4 keeps two such changes off
its own controllers:

- 1.12.0 points Windows' driver service at its own driver with every create. When a newer program then
  created a controller the computer had seen before, the create could fail with
  `HMDriverVersionException`. Windows now installs the newest driver on such a record.
- A program on 1.3.16 to 2.4.3 that makes an Xbox 360 controller writes the name `xinputhid` into the
  records of other controllers too. A program that starts later then does not find those through
  `Windows.Gaming.Input`. The program they belong to takes the name off again as it appears.

The remedy is to move every program to 2.0.0 or later. [Moving from 1.x](../start/migration.md) lists
what changes.

---

## What is tested

- S71 runs programs side by side as separate processes, with peers built on 1.11.0 and 1.12.0 among
  them: creates at the same time, an identity that is taken, killed programs, two installs at once, and
  input that has to reach only its own program's devices.
- S72 checks that the folder with HIDMaestro's tools can be changed by administrators only, and that a
  changed file is put back before it runs.
- S77 checks registrations and removals: the lock, the test after a removal, and that no device is
  changed anywhere outside the lock except in the places the design allows.

The probe [`coexist_check`](https://github.com/hifihedgehog/HIDMaestro/tree/master/test/probes/coexist_check)
behind S71 can also be run by itself.

---

*Last updated for HIDMaestro 2.4.4.*
