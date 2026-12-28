# Programs side by side

*Two or more programs that embed HIDMaestro run on one computer, and each keeps its own controllers.*

Someone may run your program and another one built on HIDMaestro at the same time. Since
2.0.0 the two share the driver and leave each other's controllers alone. Most of that happens
without any code of yours. This page says what you can rely on and the few things to handle.

---

## What you can rely on

- Your controllers stay yours. While your program runs, no other one removes them, replaces them or writes to them.
- Two programs that create a controller at the same moment both get one. Each controller claims its own number on the computer.
- An [identity key](sdk-reference.md#identity-keys) belongs to one controller at a time, in whichever program holds it.
- Cleanups take only what closed programs left. That goes for `InstallDriver`, for the cleanup before a program's first controller and for `RemoveAllVirtualControllers()`.
- The newest driver serves every program. `InstallDriver` upgrades an older driver and keeps a newer one, and it never downgrades.
- Files that run with administrator rights stay in a folder that only administrators can change, and each is checked before it runs.

One call reaches across programs. `RemoveAllVirtualControllers(HMCleanupScope.Everything, ...)`
removes every HIDMaestro controller on the computer. It is there for uninstallers and support
tools.

---

## What to do in your program

### Keep a path the same

Give the controller an identity key. Without one its identity follows its number on the computer, and that number can differ when another program
runs.

### An identity that is taken

The create throws before it changes anything:

```csharp
try
{
    using var controller = ctx.CreateController(profile, identityKey: "myprogram:slot-1");
}
catch (HMResourceInUseException e)
{
    string owner = e.OwnerImagePath ?? "another program";
    Console.WriteLine($"{e.Resource} is in use by {owner}.");
}
```

`OwnerProcessId`, `OwnerImagePath` and `OwnerSdkVersion` name the other program when it is
known.

### Creates that wait

Creating and removing controllers take turns, in your program and between programs. A create or a dispose
waits while another program is at it. After ten minutes it throws
`InvalidOperationException`.

### Dispose your controllers

When a program ends without that, the SDK removes them as the
process exits, within 10 seconds. When a program is killed, the next program that starts
removes them.

### Names of the shared memory

A helper of your own that opens the shared memory reads the
names from `HMController.SectionNames`, because they carry the controller's number on the
computer ([Shared memory protocol](../reference/shared-memory-protocol.md)).

### Telling virtual controllers from real ones

A program that lists the computer's controllers sees the virtual ones too, its own among them.
Look at the controller's device and at the four nodes above it in the device tree, and ignore
upper and lower case:

| The controller runs on | What marks it |
|---|---|
| HIDMaestro's own driver | A hardware ID that contains `HIDMaestro`, other than `ROOT\HIDMAESTRO_UDE` |
| The USB/IP driver | A USB device whose instance ID ends in `HM` and twelve hex digits, such as `USB\VID_054C&PID_0CE6\HM0123456789AB` |

`ROOT\HIDMAESTRO_UDE` is the hardware ID of the USB/IP driver's virtual host controller. A real
controller that another computer shares over USB/IP can hang below it as well, so it marks no controller
by itself. `gamecube-adapter` and `steam-deck-composite` have a serial number in the real device's own
form. For these two look for the host controller together with their vendor and product ID.

---

## When a create is refused

| What happened | Exception |
|---|---|
| A running controller holds the identity key | `HMResourceInUseException` |
| A closed program left a device under the key, and it cannot be removed | `HMResourceInUseException` with the name of the device |
| Another program is still busy with devices after ten minutes | `InvalidOperationException` |
| Windows still holds the last device under this path, because a program has it open | `InvalidOperationException` |
| One of the parts a controller needs was not made | `InvalidOperationException` with the name of the part |
| Another program keeps an update of the USB/IP driver from finishing | `HMResourceInUseException` with the name of the program |
| Windows has to be restarted once after an update of the USB/IP driver | `InvalidOperationException` that says so |
| Another program's driver package takes a USB/IP device over, and its HID part does not start | `InvalidOperationException` with the name of the package |
| Your program has no administrator rights | `UnauthorizedAccessException` |

A refused create removes what it had made and gives its key back.

---

## Beside programs built on 1.x

Programs built on HIDMaestro 1.x do not know these rules. When one installs its driver or
creates its first controller, it removes every HIDMaestro device on the computer, yours
included. It may also put its older driver in place.

Your program works around that as far as it can. It installs its own driver over an older one
and leaves a running 1.12.0 program's controllers alone. It also numbers its own controllers
from 64 while one of those programs runs.

The remedy is to move every program to 2.0.0 or later. [Moving from 1.x](../start/migration.md)
lists what changes. Versions 1.8.0 and 1.8.1 must not run beside a later one at all, because a
controller created with an `index:N` key there can keep the computer from starting.

---

## What is tested

Scenario S71 runs programs side by side as separate processes. It creates controllers at the
same time, asks for an identity that is taken, kills programs, and runs peers built on 1.11.0
and 1.12.0 beside this release. S72 covers the folders and files that run with administrator
rights, and S77 the order of creates and removals.

[How programs share a computer](../reference/coexistence.md) describes the claims, the
numbers, the cleanup rules and the locks behind this page.

---

*Last updated for HIDMaestro 2.4.4.*
