# Custom profiles

*Three ways to build a controller the catalog lacks: change a copy, start from nothing, or take another device's identity.*

![A DualShock 4, its left half drawn in lines of light and its right half real](/assets/hero/dualshock4-half.jpg)

A profile you make works like one of the 344 that come with HIDMaestro. You build it in code
with `HMProfileBuilder` or write it as a JSON file, and `CreateController` takes either.

| You want | Start here |
|---|---|
| A controller from the catalog with a name of its own | [Change a copy](#change-a-copy) |
| Controls no real device has | [Start from nothing](#start-from-nothing) |
| A device that exists but is not in the catalog | [Take a device's identity](#take-a-devices-identity) |

---

## Change a copy

`FromProfile` copies a whole profile. What you set afterward replaces the original's value,
and everything else stays, down to the answers the device gives and the format of its rumble.

```csharp
var mine = new HMProfileBuilder()
    .FromProfile(ctx.GetProfile("dualshock-4-v2")!)
    .Id("my-dualshock-4")
    .ProductString("My Controller")
    .Build();

using var controller = ctx.CreateController(mine);
```

The IDs are still the DualShock 4's, so games treat it as one. `joy.cpl`, Device Manager and
the device's own product string show the new name. Some profiles name these places one by one.
For those, call `DeviceDescription` and `JoystickName` as well. To rename a controller
without a profile of your own, use the [OEM name override](../sdk/oem-name-override.md).

### Change the controls

A new descriptor is a new report format:

```csharp
var wide = new HMProfileBuilder()
    .FromProfile(ctx.GetProfile("dualshock-4-v2")!)
    .Id("my-wide-pad").Name("My Wide Pad")
    .Vid(0x1234).Pid(0x5678).ProductString("My Wide Pad")
    .DeviceModel("none")
    .FromDescriptorBuilder(new HidDescriptorBuilder()
        .Gamepad()
        .AddStick("Left", 16).AddStick("Right", 16)
        .AddTrigger("Left", 16).AddTrigger("Right", 16)
        .AddButtons(24).AddHat())
    .Build();
```

The copy drops what belonged to the old format, such as the button map and the extra reports.
`DeviceModel("none")` drops the DualShock 4's own answers too. Give the copy IDs of its own at the
same time. Steam and SDL read a DualShock 4 by its IDs and expect the real report behind them.

### A copy of an Xbox controller

Windows' own driver for Xbox One and newer controllers reads one layout alone:

| Control | What it reads |
|---|---|
| Sticks | 16 bits from 0 on X, Y, Rx and Ry |
| Triggers | 0 to 1023 on Z and Rz |
| D-pad | A hat from 1 to 8 |
| Buttons | At least ten, in the original's order |

A descriptor from `HidDescriptorBuilder` has another one. Its hat counts from 0, for example. So a copy
of an Xbox One or Series controller, on a cable or over Bluetooth, keeps the original's report format on
HIDMaestro's own driver when you give it such a descriptor. You fill your own format, with `SubmitState`
or as raw frames, and the SDK carries it over. XInput reads the copy like the original, and a Bluetooth
one stays wireless (since 2.4.4).

HID programs are shown the 16-byte report format of Windows' driver on such a copy, whatever your
descriptor says. With every other controller, an Xbox 360 one among them, they read your descriptor.

Your own format counts there when it has that one layout: a button map or an axis map of your own on the
original's descriptor, or another controller's descriptor that has it. A copy of a Bluetooth controller
then reads as wired. `Build` writes this into the copy. A file you write by hand with both a
`bluetoothHid` block and such a descriptor needs `"backend": "usbip"` in the block
([XInput](profile-system.md#xinput)). On the USB/IP driver every copy is the original's USB or Bluetooth
device.

---

## Start from nothing

### A gamepad

```csharp
var pad = new HMProfileBuilder()
    .Id("my-pad").Name("My Pad").Vendor("Example")
    .Vid(0x1234).Pid(0x5678).ProductString("My Pad")
    .Type("gamepad").Connection("usb")
    .FromDescriptorBuilder(new HidDescriptorBuilder()
        .Gamepad()
        .AddStick("Left", 16).AddStick("Right", 16)
        .AddTrigger("Left", 8).AddTrigger("Right", 8)
        .AddButtons(10).AddHat())
    .XInput("""{ "via": "xusbCompanion" }""")
    .Build();
```

DirectInput, SDL and browsers find a gamepad by its descriptor. The last call gives it an
XInput slot as well, so games that know only XInput find it too, and their rumble arrives in
`OutputReceived`. Leave the call out, and a controller with IDs of your own has no XInput.

The same block sets the kind of controller XInput reports, such as `"subType": "wheel"`, and the
state of its battery. [Profile system](profile-system.md#xinput) lists its fields.

A profile with Microsoft's vendor ID and the word "xbox" in its ID, name or product string gets
XInput without the call. `XInput("{}")` turns it off.

### Flight gear and pedals

`AddAxis` adds an axis for each control, by what it is:

```csharp
var quadrant = new HMProfileBuilder()
    .Id("my-quadrant").Name("My Throttle Quadrant").Vendor("Example")
    .Vid(0x1234).Pid(0x5679).ProductString("Throttle Quadrant")
    .Type("hotas").Connection("usb")
    .FromDescriptorBuilder(new HidDescriptorBuilder()
        .Joystick()
        .AddStick("Left", 16)
        .AddAxis(HMAxis.Slider,   bits: 8)
        .AddAxis(HMAxis.Throttle, bits: 8)
        .AddAxis(HMAxis.Rudder,   bits: 8)
        .AddAxis(HMAxis.Brake,    bits: 8)
        .AddButtons(20)
        .AddHat(positions: 16))
    .Build();
```

You set them by the same names, each from 0 to 1. Make the dictionary once and use it again for
every frame:

```csharp
var axes = new Dictionary<HMAxis, float>
{
    [HMAxis.X]        = 0.55f,     // a little right of center
    [HMAxis.Y]        = 0.50f,
    [HMAxis.Throttle] = 1.00f,
    [HMAxis.Rudder]   = 0.25f,
};
controller.SubmitState(new HMGamepadState { Axes = axes, HatDegrees = 22.5f });
```

An axis the profile does not have is ignored, so one mapping window can serve every device.
`profile.AvailableAxes` lists the ones it has.

### Force feedback

Add `AddPidFfbBlock()` to a joystick or gamepad descriptor, before or after its sticks and buttons.
DirectInput games then send their effects to your program, each with its number, and your program
tells the game with `PublishPidState` when one has ended.
[Force feedback](../sdk/force-feedback.md) has a complete stick to copy.

A profile saved with 2.4.4 or older needs no change. The library adds the reports its descriptor
lacks when it loads the file.

---

## Take a device's identity

Games, Steam and SDL look a controller up by its vendor and product ID. A profile with the
right IDs gets the layout, the icons and the settings they keep for that device.

### From a device that is plugged in

```csharp
var device = HMDeviceExtractor.ListDevices()
    .First(d => d.VendorId == 0x046D && d.ProductId == 0xC216);

HMProfile copy = HMDeviceExtractor.Extract(device);
using var controller = ctx.CreateController(copy);
```

The copy has the device's IDs, its names, its report format and, since 2.4.4, its version
number. The [profile extractor](profile-extractor.md) does the same in a window and saves the
profile as a file. Read a device again when its profile comes from 2.4.4 or older, because the
report format could differ from the device's in those releases.

### From a descriptor on file

```csharp
var wheel = new HMProfileBuilder()
    .Id("my-wheel").Name("The wheel's name").Vendor("Its maker")
    .Vid(vid).Pid(pid)
    .ProductString("The string the wheel reports")
    .Type("wheel").Connection("usb")
    .Descriptor(File.ReadAllBytes(@"C:\descriptors\my-wheel.bin"))
    .Build();
```

The SDK works out the length of the report from the descriptor. When you set `InputReportSize`
yourself, count the report ID in. Some devices declare several input reports and send their
state in one the SDK would not choose. A profile file names that report with `dataReportId`
([The report a data frame fills](profile-system.md#the-report-a-data-frame-fills)).

### What stays with the real device

A profile carries what a device says about itself. Three things lie outside it:

- A console checks a chip inside its controllers. A profile has no such chip.
- A maker's own software talks to its devices in private reports. A profile answers those its
  JSON describes.
- Windows' Bluetooth driver for Xbox controllers takes only the IDs in its own list. For that
  driver, use the Bluetooth Xbox profiles from the catalog.

Anti-cheat software can tell a virtual controller from a real one. HIDMaestro does nothing to
hide it.

---

## Check a profile

`HIDMaestroProfileCheck` in the release ZIP loads a file the way the SDK does and prints every
problem with its place in the JSON:

```cmd
HIDMaestroProfileCheck.exe C:\my-profiles\my-pad.json
```

`load: no issue` and exit code 0 mean the file is right. Then create the controller and look at
it in `joy.cpl`, from a terminal that runs as administrator:

```cmd
HIDMaestroTest.exe emulate --profile-dir C:\my-profiles my-pad
```

`HIDMaestroTest.exe make-custom-profile C:\my-profiles my-pad` writes a sample file to start
from. With a copy of the source, `python scripts\verify.py --controllers 1` compares what the
APIs see while the controller runs.

A profile that is wrong stops at one of these places:

| Problem | What you see |
|---|---|
| No vendor or product ID | `Build` throws `HMProfileException` |
| A value the format does not take | `Build` throws `HMProfileException` with the path of the value. For a file, the entry is in `HMContext.ProfileLoadIssues` |
| No descriptor | `CreateController` throws `HMProfileException` |
| A descriptor Windows does not accept | `CreateController` throws `InvalidOperationException` |

Three scenarios of the test battery run on a profile built this way: S21 creates it, S22
swaps it with catalog profiles, and S23 runs it beside four others.

To send in the profile of a device you own, see [Contributing profiles](contributing-profiles.md).

---

*Last updated for HIDMaestro 2.4.5.*
