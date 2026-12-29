# Lifecycle and teardown

*What happens when a controller is created and when it goes, in which order, and how long it takes.*

## Creating a controller

`CreateController` does these steps in order and returns once other programs can use the controller.

1. The profile's descriptor and layout are checked before anything on the computer changes.
2. Controllers that other programs left behind when they ended are removed, once in each run of your
   program. A running program's controllers are left alone.
3. The controller claims a number and an identity. Each belongs to one controller on the computer at a
   time. While another program is removing old devices of the same identity, this waits for it, up to
   120 s.
4. The shared memory for input and output is made, and the settings that the driver reads as it starts
   are written.
5. The driver is installed if it is missing.
6. The device is registered. The SDK first lets Windows finish other installations, for up to 30 s. It
   then registers the device under a lock that all HIDMaestro programs share, and puts the driver on
   that one device.
7. The SDK waits until the device works, as the next section describes.

### What a create waits for

| Wait | At most | Which controllers |
|---|---|---|
| The HID device exists | 10 s | All |
| Windows has started it | 5 s | All |
| XInput has given it a slot | 0.5 s | Xbox controllers |

These are limits, and on the USB/IP driver the second one is 10 s. On the laptop in the table
[below](#how-long-it-takes) 95% of the creates take less than a quarter of a second.

On HIDMaestro's own driver a create also waits, since 2.4.4, for an install that Windows has still to
finish on the controller's HID devices, for up to 30 s. With Logitech's own driver package on the computer
that takes about four seconds for `logitech-mx-anywhere-3s` and `logitech-mx-master-3s`.

One wait comes before the others. usbip-win2's own setup adds a task to Windows that takes every USB/IP
device off when Windows starts. On a computer that has it, the first USB/IP create of a program waits
until the task has run, at most until Windows has been up for 30 s. HIDMaestro's own install has no such
task.

XInput has four slots. When it gives none, the create still succeeds. The controller works in
DirectInput, HIDAPI, `Windows.Gaming.Input` and browsers, and takes a slot when XInput has one.

When Windows reports that the device cannot start, the wait ends at once and the exception names the
device and Windows' problem code.

A profile that is a whole USB device, such as the DualSense with its speakers or the GameCube adapter,
does not wait. The create returns as soon as the device is plugged in, and Windows sets up its parts
after that, as it does for a cable you plug in.

### When a create fails

Everything the create has made is removed, and the number and identity are free again.

| Exception | Reason |
|---|---|
| `HMProfileException` | The profile has no descriptor, or its layout does not fit |
| `HMResourceInUseException` | Another controller has this identity, an old device under it cannot be removed because a program holds it open, or a program keeps an update of the USB/IP driver from finishing |
| `InvalidOperationException` | The device did not start, its predecessor is still there, another program has held the lock for ten minutes, or Windows has to be restarted once after an update of the USB/IP driver |
| `ObjectDisposedException` | The context was disposed before the create ended (since 2.4.4) |

[When a create is refused](../sdk/programs-side-by-side.md#when-a-create-is-refused) lists the cases one by one.

---

## Removing a controller

`Dispose` ends the controller's output thread, removes its devices, waits until Windows reports them
gone, and frees the shared memory and the number. After it returns, no program sees the controller
anymore.

| Controller | What is removed |
|---|---|
| Most profiles, Xbox One, Series and Elite over Bluetooth among them | The software device with HIDMaestro's driver, and with it the HID device below |
| A touchscreen, a touchpad or a pen | The device with HIDMaestro's driver, and with it the HID device below |
| Xbox One, Series, Elite and Adaptive on a cable | The device with its HID device first, then the XUSB companion, and last the device above the first one |
| Xbox 360 | The device with its HID device first, then the XUSB companion above it |
| On the USB/IP driver | The virtual cable is pulled |

The device with HIDMaestro's driver always goes before the HID device below it. Only one removal runs on the computer at a time, so
removing several controllers takes about the sum of their times.

Windows keeps a record of some removed devices, which Device Manager shows only with hidden devices.
The next create of the same controller uses its record again. The SDK clears old ones in the
background, once in each run of a program.

### A removal no program can refuse

Controllers, keyboards and mice are software devices on HIDMaestro's own driver, and USB devices on the
USB/IP driver. `Dispose` removes them without a question, and no program can refuse.

A touchscreen, a touchpad and a pen on HIDMaestro's own driver are made under `ROOT`
([Two ways to make a device](swdevice-and-pnp.md#two-ways-to-make-a-device)). Windows asks before it removes
such a device, and any program that has it open can say no.

`Dispose` therefore asks first, as Safely Remove Hardware does, and changes nothing yet. Programs that
listen for the question let go of the device. If one refuses, the driver reports that its device has
failed. Windows then removes the device as if a cable had been pulled, and asks no one. A program that
was still reading gets an error, as with a real unplugged controller.

A program that holds the device open and never reads from it costs time. Windows waits about 5 s before
it refuses the question, and `Dispose` returns after about 7.5 s. Windows finishes the removal when
that program closes the device. If you create a device with the same identity before then, the
create can fail. It says so within about 2 s and names the reason, a program that still holds the old
one.

### Several at once

```csharp
ctx.DisposeControllersInParallel(controllers,
    (controller, ms) => Console.WriteLine($"{controller.Profile.Id}: {ms} ms"));
```

This saves the search for leftovers after each controller and does it once at the end. The times it
reports contain the wait for the removals before. When your callback throws, all controllers are still
removed, and the exceptions come out together in one `AggregateException`. `HMContext.Dispose` removes
its controllers the same way.

Calling `Dispose` on one controller after another, in your own order, is equally right. Windows
removes one device at a time either way, so it takes about as long. These are medians of six
removals each with 2.4.4 on a Lenovo Legion Pro 7, until the last device was gone:

| Four controllers | One after another | Together |
|---|---|---|
| `xbox-series-xs-bt`, `dualsense-composite`, `switch-pro`, `logitech-g920` | 412 ms | 392 ms |
| Four times `xbox-series-xs-bt` | 357 ms | 317 ms |

### When a USB/IP controller loses its connection

A controller on the USB/IP driver is a USB device on a virtual cable. When its connection drops, the SDK
plugs it in again at once, 57 ms later on a Lenovo Legion Pro 7 and up to five times a minute. Earlier
releases left it away for 30 s. When the driver refuses the plug-in, the SDK tries again until the device
is back or you dispose the controller, every five seconds once twenty have passed. A button you still hold
is down again when the device returns, and a key you let go of meanwhile goes up.

A controller that somebody takes off by hand with usbip-win2's `usbip detach` comes back the same way
while your program runs, so `Dispose` is what removes one.

Turning a controller with sound off and on in Device Manager, or giving it another driver, restarts it.
The SDK then plugs it out and in again, so that its sound keeps its pace. That happens once the
controller is at least ten seconds old. A program that has it open sees it leave and return.

### Another profile in the same slot

```csharp
controller.Dispose();
controller = ctx.CreateControllerAt(2, ctx.GetProfile("dualsense")!);
```

`Dispose` returns only when the old device is gone, so the new one cannot collide with it. On the
USB/IP driver it returns once the device is unplugged. Windows can still show it for a moment, and
the next create returns when Windows shows the new one. If the driver has not taken the device off after
30 s, `Dispose` writes that to [the log](../troubleshooting.md#the-log) and returns.

Slots do not close up. When slot 1 of three is removed, the others stay 0 and 2, and the next
`CreateController` takes 1.

---

## <a id="force-kill-recovery"></a>When a program ends

A program that ends without `Dispose` has its controllers removed by the SDK as it exits. That waits
at most 10 s for work in progress.

A program that crashes or is closed by force cannot do that. Its controllers stay until the next
program with HIDMaestro starts: the first `InstallDriver` or `CreateController` of any program finds
that their owner is gone and removes them. `HMContext.RemoveAllVirtualControllers()` does the same
when you call it. It never touches the controllers of a running program, your own included.

A program that ends on an unhandled exception can remove its controllers in a handler of its own: dispose
the context there. Do it before the handler waits, for example for a message box, because every controller
keeps its last input until then.

### Cleaning up by hand

```cmd
HIDMaestroTest.exe cleanup
```

This removes every HIDMaestro controller on the computer, running programs' included, and then the
driver. In code it is
`HMContext.RemoveAllVirtualControllers(HMCleanupScope.Everything, preserveInstall: false)`.

Do not remove the driver with `pnputil /delete-driver /uninstall /force` while a controller exists.
Its devices are left asking for a restart. A new version needs no removal at all, because
`InstallDriver` replaces the old one.

---

## How long it takes

Medians of HIDMaestro 2.4.4 on a Lenovo Legion Pro 7 with a Ryzen 9 9955HX3D:

| Controller | Create | Dispose |
|---|---:|---:|
| DualShock 4 | 132 ms | 118 ms |
| Xbox 360 | 191 ms | 140 ms |
| DualSense with its speakers, over USB/IP | 4.8 ms | 73.9 ms |
| GameCube adapter, over USB/IP | 4.1 ms | 74.9 ms |

The first two took about twice as long in 2.4.3, 232 and 208 ms for the DualShock 4 and 381 and 282 ms for
the Xbox 360 controller.

The two USB devices return before Windows has set them up. The measurement removes them at once, and
`Dispose` then waits 60 ms before it plugs the device out. A USB/IP device that Windows has set up is
plugged out once Windows has been quiet for 3 ms.

A program had its first controller 467 ms after it started. The
[performance page](https://hidmaestro.org/performance.html) compares each release with the one before.

---

## What is tested

| Scenario | What it checks |
|---|---|
| `S12_ForceKill_Recovery` | After a program is closed by force, the next one removes its controllers |
| `S17_ForceKill_MidCascade` | The same when it is closed in the middle of a removal |
| `S57_Xusb_Wgi_Single` | In thirty quick cycles no XInput slot comes back after `Dispose` has returned |
| `S71_Coexistence` | Programs side by side, with a sweep that leaves live controllers alone |
| `S77_Pnp_Notify` | Creates and removals wait for Windows' own notifications |
| `S114_Create_Stands` | What a create hands back stays as it is, on each driver |

---

*Last updated for HIDMaestro 2.4.5.*
