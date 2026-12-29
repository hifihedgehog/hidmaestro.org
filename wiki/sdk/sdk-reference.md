# SDK reference

*Every public type in `HIDMaestro.Core.dll`: what each call does, which threads may call it and what it throws.*

Everything is in the namespace `HIDMaestro`. A program needs four types: `HMContext` starts
things, `HMProfile` describes a device, `HMController` is a live device, and `HMGamepadState`
is one frame of input. The [Quickstart](../start/quickstart.md) uses them in order.

Some parts have a page of their own:

| Part | Page |
|---|---|
| `HidDescriptorBuilder` | [HID descriptor builder](hid-descriptor-builder.md) |
| `OutputReceived`, `OutputDecoded`, `HMOutputEncoder` | [Output passthrough](output-passthrough.md) |
| `PublishPidPool` and the other force feedback calls | [Force feedback](force-feedback.md) |
| `HMOemNameOverride` | [OEM name override](oem-name-override.md) |
| `HMUsbAudio` | [Controllers with sound](usb-audio-composite.md) |
| `SubmitMouse`, `SubmitKeyboard`, `SubmitConsumer` | [Keyboards and mice](keyboards-and-mice.md) |
| `SubmitTouch`, `SubmitPen` | [Touchscreens, touchpads and pens](touch-and-pen.md) |
| `HMVR`, `HMVRController` | [VR controllers](vr-controllers.md) |
| `HMUninstall` | [Removing HIDMaestro](../start/removing-hidmaestro.md) |

---

## HMContext

One per program. It installs the driver, holds the loaded profiles and owns every controller
it creates.

```csharp
public sealed class HMContext : IDisposable
{
    public HMContext();
    public HMContext(HMBackend backend);
    public void Dispose();
}
```

The constructor returns at once and prepares the first calls in the background: it reads the
catalog and stages the driver files when an install is coming. Create the context early, and
the first controller comes sooner. `Dispose` removes every controller the context owns.

### Driver

```csharp
public bool IsDriverInstalled { get; }
public void InstallDriver();
public HMDriverInstallOutcome? LastDriverInstall { get; }
```

`IsDriverInstalled` says whether a HIDMaestro driver is on the computer, of any version. It
needs no administrator rights.

`InstallDriver` removes controllers that closed programs left and installs the driver when it is
missing or older than this SDK's. When it is current, the call returns in 40 to 60 ms. Call it
at every start. It needs administrator rights, except where the driver is current already. A
failed step throws `InvalidOperationException` with the reason.
[Driver install and signing](../reference/driver-install-and-signing.md) has the steps.

`LastDriverInstall` says what the last call did:

| `HMDriverInstallOutcome` | Meaning |
|---|---|
| `AlreadyCurrent` | This SDK's driver was there. Nothing changed |
| `Installed` | There was none, or a part was missing. It is there now |
| `Upgraded` | An older one was replaced. Controllers of another running program keep the old one until they are created again |
| `KeptNewer` | A newer one is there, and this SDK runs on it |

### Which driver a controller runs on

```csharp
public HMBackend Backend { get; }
public static HMBackend MachineBackend { get; }
public HMBackend ResolveBackend(HMProfile profile, HMBackend backend = HMBackend.Auto);
public static bool IsUsbipBackendAvailable { get; }
public static void InstallUsbipBackend(Action<string>? progress = null);
```

HIDMaestro has two drivers, and `HMBackend.Auto` picks the right one. Leave it there unless you
have a reason ([Choosing a driver](../start/platform-support.md#choosing-a-driver)).

| `HMBackend` | Meaning |
|---|---|
| `Auto` | What the profile and the computer call for |
| `Umdf2` | HIDMaestro's own driver |
| `Usbip` | The USB/IP driver: controllers with sound, and Windows on ARM64 |

`MachineBackend` is what `Auto` picks on this computer for a profile that runs on both.
`ResolveBackend` answers for one profile and throws what a create would throw, without
changing anything.

The USB/IP driver installs itself with the first controller that needs it, which takes a few
seconds, once. `InstallUsbipBackend` does it at a moment you choose, and
`IsUsbipBackendAvailable` says whether it is done. An older usbip-win2
[moves to 0.9.8.1](../start/platform-support.md#the-usbip-driver) at the same two moments. On a thread
that owns a window, the window answers Windows during the move, and `progress` gets the move's messages
once it has ended.

### Profiles

```csharp
public int LoadDefaultProfiles();
public int LoadProfilesFromDirectory(string profilesDir);
public IReadOnlyList<HMProfile> AllProfiles { get; }
public HMProfile? GetProfile(string id);
public IReadOnlyList<HMProfileLoadIssue> ProfileLoadIssues { get; }
```

`LoadDefaultProfiles` loads the 344 profiles inside the DLL. `LoadProfilesFromDirectory` loads
your own from a folder and its subfolders, in the format of the
[profile system](../profiles/profile-system.md). Both return how many were added. A folder
named `models` at the top holds shared device models.

`GetProfile` finds one by its ID, such as `"xbox-360-wired"` or `"dualsense"`, and returns null when
it is not loaded. Upper and lower case do not matter.

Loading never throws for what a file contains. A file with a mistake is left out, and
`ProfileLoadIssues` says which and why. Read it when a profile is missing.

```csharp
foreach (var issue in ctx.ProfileLoadIssues)
    Console.WriteLine($"{issue.File} {issue.JsonPath}: {issue.Reason}");
```

| `HMProfileLoadIssueKind` | Meaning |
|---|---|
| `Refused` | The file does not follow the format, or its ID is loaded already |
| `NotAProfile` | The file has no `id` |
| `ModelProblem` | The profile loaded, and its device model has a problem. Since 2.4.4 also an `extendedReport` that no program can receive |

### Creating controllers

```csharp
public HMController CreateController(HMProfile profile);
public HMController CreateController(HMProfile profile, string? identityKey);
public HMController CreateController(
    HMProfile profile, string? identityKey, HMBackend backend);

public HMController CreateControllerAt(int index, HMProfile profile);
public HMController CreateControllerAt(
    int index, HMProfile profile, string? identityKey);
public HMController CreateControllerAt(
    int index, HMProfile profile, string? identityKey, HMBackend backend);

public IReadOnlyCollection<HMController> ActiveControllers { get; }
public void FinalizeNames();
```

`CreateController` makes the device and returns when Windows has it ready for input. An Xbox
controller has its XInput slot by then. It needs administrator rights and an
[install of the driver](#driver), which it does itself when `InstallDriver` was not called.

`CreateControllerAt` does the same for a slot number you choose, for programs that replace the
controller in slot 2 with another kind and want it to stay slot 2. The number must be free in this
context.

Call `FinalizeNames` once after you have created several controllers, and again after each one you
add later. Windows can give the first one another's name while it is still setting them up, and this
call writes the names again when it is done.

A create waits up to 30 seconds while Windows is busy installing other devices. A Windows
service must not call it from its start or control handler.
[Exceptions](#exceptions) lists what it throws.

### Identity keys

A controller created with the same key comes back as the same device. Its paths, its
container ID and its USB serial number stay the same after a dispose, a restart of the
program or the computer, and a driver update. Games, SDL, Steam and GameInput keep their
settings for it.

```csharp
using var pad = ctx.CreateController(profile, "myprogram:slot0:" + profile.Id);
```

- Begin the key with your program's name, because a key counts for the whole computer. Then name the controller the way your program thinks of it, such as a slot and a profile. Spaces around the key are dropped, and upper and lower case count.
- One key belongs to one live controller on the whole computer. A second create with it throws `HMResourceInUseException` and leaves the first controller alone.
- Another profile under the same key keeps the identity and becomes the new device.
- Devices that a closed program left under the key are removed first.
- Without a key, the identity follows the controller's number on the computer, which can change when other programs run. A key of the form `index:<N>` names that default identity.
- DirectInput's instance GUID is DirectInput's own count of equal controllers, and no key fixes it.

Three updates gave some devices on HIDMaestro's own driver a new path once: 2.4.2 the Bluetooth
profiles, 2.4.3 the USB mice and the USB keyboards with a mouse part, and 2.4.4 every other USB
profile, the Xbox 360 ones among them, and four Bluetooth Xbox profiles, all but
`xbox-series-xs-bt`. 2.4.3 also gave every mouse a new container ID, and 2.4.4 every other
controller and keyboard but the Xbox One, Series, Elite and Adaptive ones. The ID that SDL gives
a controller has the manufacturer's name and the version number in it, and 2.4.4 changed that ID
once for most profiles. [SwDevice and PnP](../reference/swdevice-and-pnp.md#stable-device-identity)
explains how the paths are made.

### Removing controllers

```csharp
public void DisposeControllersInParallel(
    IEnumerable<HMController> controllers,
    Action<HMController, long>? perControllerCallback = null);

public static void RemoveAllVirtualControllers();
public static void RemoveAllVirtualControllers(bool preserveInstall);
public static void RemoveAllVirtualControllers(
    HMCleanupScope scope, bool preserveInstall);
```

Dispose a controller to remove it, or the context to remove them all.
`DisposeControllersInParallel` removes a list and reports the milliseconds each took. Windows
removes one device at a time, so the total is the sum of all, and disposing them one after another
takes about as long.

`RemoveAllVirtualControllers` cleans up after programs that closed without removing their
controllers. Running programs keep theirs, yours included. `InstallDriver` does the same sweep, so
few programs need the call. It does nothing without administrator rights.

| Argument | Effect |
|---|---|
| `preserveInstall: true` | The driver stays, which keeps the next `InstallDriver` quick. Use this from a program |
| `preserveInstall: false` | The driver goes too, when no HIDMaestro device is left and no other program that uses it runs |
| `HMCleanupScope.Orphaned` | Only what closed programs left. The default |
| `HMCleanupScope.Everything` | Every HIDMaestro controller on the computer, those of running programs included. For uninstallers and support tools |

After `Everything`, a controller your program still holds has no device. Its submits do
nothing, `DriverVersion` is null, and you dispose it as usual. To take HIDMaestro off a computer
completely, use [`HMUninstall`](../start/removing-hidmaestro.md).

A program that ends without disposing has its controllers removed as it exits, within
10 seconds. When a program is killed, the next one that starts removes them
([How programs share a computer](../reference/coexistence.md#when-a-program-ends)).

---

## HMController

A live device. It takes input from your program and hands back what games send.

```csharp
public sealed class HMController : IDisposable
{
    public HMProfile Profile { get; }
    public string IdentityKey { get; }
    public HMBackend Backend { get; }
    public Version? DriverVersion { get; }
    public int TransportIndex { get; }
    public IReadOnlyList<string> SectionNames { get; }
    public void Dispose();
}
```

`Backend` is the driver it runs on, and `IdentityKey` the key in effect. `DriverVersion` is the
version of the running HIDMaestro driver, and null on the USB/IP one.

`TransportIndex` is the controller's number on the whole computer. It equals the slot when your
program is the only one, and is the lowest free number otherwise. The shared memory carries it in
its names, which `SectionNames` lists for helpers that open them
([Shared memory protocol](../reference/shared-memory-protocol.md)).

`Dispose` removes the device and may be called more than once. Another program that is creating or
removing a device at that moment makes it wait.

### Input

```csharp
public void SubmitState(in HMGamepadState state);
public void SubmitRawReport(ReadOnlySpan<byte> report);
public void SubmitRawExtendedReport(ReadOnlySpan<byte> report);
public Action<long>? OnSubmitLatencyMicros { get; set; }
```

`SubmitState` writes one frame in the profile's own format. Every API sees it: XInput,
DirectInput, Raw Input, SDL, browsers and Windows.Gaming.Input. You decide how often. Many
programs submit 250 to 1,000 times a second. Submitting only when something changes works too,
because the device stays at its last report.

`SubmitRawReport` sends the bytes of a report you built, without the report ID. The driver adds
it. Use it for data that `HMGamepadState` has no field for.
[The report a data frame fills](../profiles/profile-system.md#the-report-a-data-frame-fills) says
which report that is. The limit is 256 bytes.

On an Xbox controller XInput, Windows.Gaming.Input and GameInput read what the fields of such a
frame say. On HIDMaestro's own driver this is so for the Xbox 360 profiles since 2.4.4. Their report
there has no Guide button, so Guide reads released after a raw frame.

Some Xbox controllers have a device with another format than their profile's. A raw frame has the
device's format, which [`FormOn`](#hmprofile) gives. On HIDMaestro's own driver these controllers also
take a frame in the profile's own format, since 2.4.4, and tell the two apart by length. On the USB/IP
driver a frame of that length throws `ArgumentException`.

`SubmitRawExtendedReport` sends a complete report with its ID in front, up to 1,024 bytes,
exactly as given. One part can be left to HIDMaestro: a DualSense frame over USB with its
[trigger feedback](output-passthrough.md#a-dualsenses-trigger-feedback) at 0 gets it filled in,
from this method and from `SubmitRawReport`.

Sixteen profiles build their reports themselves (`HMProfile.BuildsItsOwnReports`): `switch-pro`
and `switch-pro-usb`, the Joy-Con, SNES, N64 and Genesis ones on both connections,
`joycon-charging-grip` since 2.4.4, `switch2-pro-controller-composite`, `dualshock-3-full` and
`xbox-one-s-full`. For them a raw frame is the state block the profile describes, and the
exception for a wrong length names the right one.

Wrong lengths throw `ArgumentException`. A frame of more than 80 bytes on a driver older than
2.4.0 throws `NotSupportedException`.

`OnSubmitLatencyMicros` is a measuring aid. It is called after each `SubmitState` with the
microseconds the call took.

### Keyboards, mice, touch and pens

```csharp
public void SubmitMouse(in HMMouseState state);
public void SubmitKeyboard(HMKeyModifiers modifiers, ReadOnlySpan<HMKey> keys);
public void SubmitConsumer(ReadOnlySpan<ushort> usages);
public void SubmitTouch(
    ReadOnlySpan<HMTouchContact> contacts, HMMouseButtons buttons = HMMouseButtons.None);
public void SubmitPen(in HMPenState state);

public bool DeliversEveryReport { get; }
public bool ReleasesOnConsumerExit { get; }
public HMKeyboardLeds? KeyboardLeds { get; }
public event Action<HMController, HMKeyboardLeds>? KeyboardLedsChanged;
public int? TouchDeviceMode { get; }
```

Each call throws `InvalidOperationException` when the profile has no such device. They deliver
every report in order (`DeliversEveryReport`), at most one per millisecond, and wait for the one
before. Held keys, buttons and fingers are let go when your program exits without disposing, or ends on
an unhandled exception. `ReleasesOnConsumerExit` says whether they are when your program is killed: true
on HIDMaestro's own driver, false on the USB/IP driver. [Keyboards and mice](keyboards-and-mice.md) and
[Touchscreens, touchpads and pens](touch-and-pen.md) have the details.

### Output

```csharp
public event Action<HMController, HMOutputPacket>? OutputReceived;
public event EventHandler<HMOutputDecodedEventArgs>? OutputDecoded;
public byte[] EncodeOutput(IReadOnlyDictionary<string, object> fields);

public void PublishPidPool(ushort ramPoolSize, byte simultaneousEffectsMax,
                           bool deviceManagedPool, bool sharedParameterBlocks);
public HMPidBlockLoad GetCurrentPidBlockLoad();
public void PublishPidState(byte effectBlockIndex, PidStateFlags flags);
public void PublishPidBlockLoad(byte effectBlockIndex, PidLoadStatus loadStatus,
                                ushort ramPoolAvailable);
```

`OutputReceived` hands over every packet a game or Windows sends to the device: rumble, lights,
trigger effects and force feedback. `OutputDecoded` adds named values for profiles that describe
their output, and `EncodeOutput` goes the other way. See
[Output passthrough](output-passthrough.md). The four force feedback calls are in
[Force feedback](force-feedback.md).

### Sound, ports and WinUSB

```csharp
public HMUsbAudio? UsbAudio { get; }
public HMPortSet Ports { get; }
public HMDeviceProtocol? DeviceProtocol { get; }
public HMWinUsbBinding BindWinUsb();
```

`UsbAudio` is the speaker, headset and microphone side of a
[controller with sound](usb-audio-composite.md), and null for the others. Its `Output` raises
`FramesReceived` when the device has played a piece of sound and, since 2.4.4, `FramesSubmitted` as
soon as Windows sends it, about 20 ms earlier. `Ports` holds the ports
of a device that carries several controllers ([below](#hmportset-and-hmport)), and `DeviceProtocol`
the state of a device that answers its host ([below](#hmdeviceprotocol)).

`BindWinUsb` lets programs that use libusb, such as Dolphin, open this one virtual device. It
works for profiles that allow it (`usbConfiguration.winUsb`) and needs administrator rights:

| `HMWinUsbBinding` | Meaning |
|---|---|
| `Bound` | The device is on WinUSB now |
| `AlreadyBound` | It was already on WinUSB or another driver that libusb opens |
| `OtherDriver` | It has a driver from somewhere else, which stays |

The change belongs to this device alone, and Windows returns to its own choice when the
device is gone. `BindWinUsb` throws `InvalidOperationException` when the profile does not allow it,
the device does not appear within 10 seconds, or another program holds the lock for this step for
minutes. It throws `HMResourceInUseException` when the USB/IP driver does not take the device off
within 30 seconds, and `ObjectDisposedException` when the controller is disposed.
[Wii U GameCube adapter](gamecube-adapter.md) shows it in use.

---

## HMGamepadState

One frame of input. Set what changed, leave the rest.

```csharp
public struct HMGamepadState
{
    public Dictionary<HMAxis, float>? Axes;   // sticks, triggers, pedals: 0 to 1
    public HMButton Buttons;
    public ulong HighButtons;                 // buttons 33 to 96
    public HMHat Hat;                         // eight directions

    public float?  HatDegrees;                // 0 is up, clockwise
    public int?    HatHundredths;             // 0 to 35999
    public ushort? HatRaw;                    // the descriptor's own value

    // Touch, motion, pressure and battery: see below
}
```

### Axes

Every axis goes from 0 to 1. A stick, a steering wheel and a rudder rest at 0.5, a trigger, a pedal
and a throttle at 0. Axes you leave out are at rest, and axes the device does not have are ignored.

0 is released and 1 is pressed on every pedal, trigger and throttle. Many real wheels, the Logitech G29
among them, report a released pedal at the high end of its axis. For those the SDK turns the value around
in the report, and `HMProfile.AxesThatCountDown` lists the axes it does that for.

```csharp
state.Axes = new Dictionary<HMAxis, float>
{
    [HMAxis.X]        = 0.55f,
    [HMAxis.Y]        = 0.35f,
    [HMAxis.Slider]   = 0.75f,
    [HMAxis.Rudder]   = 0.25f,
    [HMAxis.Throttle] = 1.00f,
};
```

Which axis is the right stick differs between controllers. Two ways save you from knowing.
`HMGamepadStateHelpers.StandardAxes` takes sticks and triggers by role:

```csharp
Axes = HMGamepadStateHelpers.StandardAxes(controller.Profile,
    leftStickX: 0.5f, leftStickY: 0.5f,
    rightStickX: 1.0f, rightStickY: 0.5f,
    leftTrigger: 0.0f, rightTrigger: 0.8f)
```

It makes a new dictionary each time, which is fine for tests. In a loop, make one dictionary and set
its entries by the axes that `HMProfile.Sticks` and `HMProfile.Triggers` name.

`HMAxis` holds the HID usage of each axis: the Generic Desktop page (`X`, `Y`, `Z`, `Rx`, `Ry`,
`Rz`, `Slider`, `Dial`, `Wheel`, `Vx` and the like), the Simulation Controls page (`Steering`,
`Accelerator`, `Brake`, `Clutch`, `Throttle`, `Rudder`, `Aileron` and more) and the Game Controls page
(`MoveRightLeft`, `MoveUpDown`). The value is the usage page times 256 plus the usage.

### Buttons

| `HMButton` | On real controllers |
|---|---|
| `A`, `B`, `X`, `Y` | The four face buttons. `Cross`, `Circle`, `Square` and `Triangle` are the same bits |
| `LeftBumper`, `RightBumper` | L1 and R1 |
| `Back`, `Start` | View and Menu, Select and Start, Create and Options |
| `LeftStick`, `RightStick` | A press on the stick |
| `Guide` | Xbox, PS or Home |
| `Touchpad`, `LeftTouchpad` | The click of the touchpad, or of the left trackpad |
| `RightTouchpad` | The click of the right trackpad: Steam Deck and Steam Controllers |
| `Share` | Share on an Xbox Series controller |
| `RightPaddle`, `LeftPaddle` | Rear buttons: GR and GL, the Edge's paddles, R4 and L4 |
| `RightPaddle2`, `LeftPaddle2` | The second pair: the Edge's Fn buttons, R5 and L5 |
| `Misc1` | C on Switch 2 controllers, the microphone button of a DualSense |
| `LeftStickTouch`, `RightStickTouch` | A finger on the stick: Steam Deck and Steam Controller (2026) |
| `LeftGripTouch`, `RightGripTouch` | A hand on the grip: Steam Controller (2026) |
| `LeftTriggerClick`, `RightTriggerClick` | The click at the end of a trigger's travel, as on a GameCube controller |

Each profile puts these where its device has them. A button the device lacks is left out. Paddles are
named by side because makers number them differently, and SDL names them the same way.

### The directional pad

`HMHat` is `None`, `North`, `NorthEast` and on around to `NorthWest`. For a hat with more
directions, set `HatDegrees`, `HatHundredths` or `HatRaw`. The first one set wins, in that order, and
`Hat` comes last. On a device with eight directions all four work, since 2.4.4 on every profile.
`HatDegrees` and `HatHundredths` snap to the nearest direction the device has, and NaN or an infinite
angle is no direction. `HatRaw` counts from the profile's `HatLogicalMin` to its `HatLogicalMax`, or from 0 to 7
when it has neither.

### Touch, motion, pressure and battery

| Fields | Unit | Devices |
|---|---|---|
| `TouchpadFinger0Active`, `…X`, `…Y`, `…Id`, and the same for finger 1 | The pad's own | DualShock 4, DualSense, Steam Deck, Steam Controllers |
| `TouchpadFinger0Pressure`, `TouchpadFinger1Pressure` | 0 to 1. A touching finger left at 0 is sent at full pressure | Steam Deck, Steam Controller (2026) |
| `GyroPitch`, `GyroYaw`, `GyroRoll` | 16 counts per degree per second | DualShock 4, DualSense |
| `AccelX`, `AccelY`, `AccelZ` | 8,192 counts per g | DualShock 4, DualSense |
| `GyroDpsX`, `GyroDpsY`, `GyroDpsZ` | Degrees per second, in SDL's axes | Switch Pro, Switch 2 Pro, Steam Deck, Steam Controllers |
| `AccelGX`, `AccelGY`, `AccelGZ` | g, in SDL's axes | The same |
| `SensorTimestamp` | A third of a microsecond | DualShock 4, DualSense |
| `PressureA` and nine more | 0 to 255. A pressed button left at 0 is sent as 255 | [DualShock 3](dualshock-3.md) |
| `BatteryLevel` | 0 to 10. A pad reads as fully charged until a state has a level above 0, `BatteryCharging` or `BatteryFull` (since 2.4.4) | DualShock 4, DualSense |
| `TouchpadPacketCounter` | A count | DualShock 4 |

A program that reads motion from SDL passes it on as it is through the `Dps` and `G` fields.

---

## HMProfile

One device from the catalog, or one you built. It never changes. To alter one, build a new one with
[`HMProfileBuilder`](#hmprofilebuilder).

```csharp
public sealed class HMProfile
{
    // Who it is
    public string Id { get; }
    public string Name { get; }
    public string DisplayName { get; }
    public string Vendor { get; }
    public string Type { get; }                 // "gamepad", "wheel", "mouse" and so on
    public ushort VendorId { get; }
    public ushort ProductId { get; }
    public ushort HidProductId { get; }         // what its HID device reports
    public string ProductString { get; }
    public string ManufacturerString { get; }
    public string Connection { get; }           // "usb", "bluetooth", "wireless-adapter"
    public string? Notes { get; }

    // Can it be created, and on which driver
    public bool IsDeployable { get; }
    public string Backend { get; }              // "umdf2" or "usbip"
    public bool RequiresUsbipBackend { get; }
    public bool SupportsBackend(HMBackend backend);
    public HMProfile FormOn(HMBackend backend);

    // What it has
    public int ButtonCount { get; }
    public int AxisCount { get; }
    public IReadOnlyList<HMAxis> AvailableAxes { get; }
    public IReadOnlyList<HMSimpleStick> Sticks { get; }
    public IReadOnlyList<HMSimpleTrigger> Triggers { get; }
    public IReadOnlyList<HMAxis> AxesThatCountDown { get; }
    public int StickCount { get; }
    public int TriggerCount { get; }
    public int StickBits { get; }
    public int TriggerBits { get; }
    public bool HasHat { get; }
    public int? HatLogicalMin { get; }
    public int? HatLogicalMax { get; }
    public HMTouchLayout? Touch { get; }
    public HMPenLayout? Pen { get; }
    public HMLayout? Layout { get; }            // and AsWheel(), AsHotas(), ...

    // Its reports
    public int InputReportSize { get; }
    public byte[]? GetDescriptorBytes();
    public string? DescriptorHex { get; }
    public bool BuildsItsOwnReports { get; }
    public ExtendedReportSpec? ExtendedReport { get; }
    public ExtendedReportSpec? ExtendedOutputReport { get; }
    public bool HasExtendedInput { get; }
    public bool HasExtendedOutput { get; }

    // How values are placed
    public int[]? ButtonMap { get; }
    public Dictionary<string, string>? AxisMap { get; }
    public string? TriggerMode { get; }         // "combined", "separate" or null
    public string? DriverMode { get; }
    public XInputSpec? XInput { get; }
    public string? SdlMapping { get; }

    // How it answers a game's questions
    public bool HasDeviceModel { get; }
    public IReadOnlyDictionary<string, string> DeviceModelSource { get; }
    public string? DeviceModelProblem { get; }
}
```

`IsDeployable` is true for 247 of the 344 profiles in the catalog. The other 97 have names and
IDs and wait for a descriptor from a real device. Creating one of those throws
`HMProfileException`.

`RequiresUsbipBackend` marks the profiles that run on the USB/IP driver everywhere, such as the
controllers with sound. `FormOn` gives the descriptor and reports a profile has on a driver. For most
it returns the same profile. A Bluetooth Xbox controller has the reports of the real one over the air,
on both drivers, and a wired Xbox One or newer controller is a USB device of its own on USB/IP. On
HIDMaestro's own driver a copy of either whose descriptor Windows' Xbox driver cannot read
[has the reports of the original](../profiles/custom-profiles.md#a-copy-of-an-xbox-controller).

`HidProductId` equals `ProductId` for all but the eight wired Xbox One and Xbox Series profiles.

`Sticks` and `Triggers` list what a mapping window needs, each with the axis to set:

| Device | Sticks | Triggers |
|---|---|---|
| Gamepad | 2 | 2 |
| Wheel with three pedals | 1: steering, and the clutch on its second axis | 2: accelerator and brake |
| Wheel with two pedals | 1: steering, with `HMAxis.None` as its second axis | 2: accelerator and brake |
| Wheel with both pedals on one axis | 1: steering | 0: write the axis itself, Y on seven Logitech wheels |
| Pedals alone | 0 | 2, with a third pedal in `AsPedals()` |
| Joystick | 1 | 2: throttle and rudder, where it has them |

The Xbox 360 profiles list the controls XInput has: the left trigger first, which is the brake of the
two racing wheels and the rudder of the flight stick.

A clutch in `Sticks` is a pedal and rests at 0. A rudder in `Triggers` rests at 0.5. The one of
`xbox-360-flight-stick` is XInput's left trigger and rests at 0. The layout names their axes: the pedal
with the role `Clutch` in `AsWheel()`, `Rudder` in `AsJoystick()` and `AsFlightStick()`, `StickRudder`
in `AsHotas()`, and the pedal with the role `Rudder` in `AsPedals()`.

`Layout` describes the real device where it is known, as in 113 profiles. Its type says what
kind it is: `HMGamepadLayout`, `HMWheelLayout`, `HMHotasLayout`, `HMPedalsLayout`,
`HMArcadeStickLayout` and eleven more.

```csharp
switch (profile.Layout)
{
    case HMWheelLayout wheel:
        ShowWheel(wheel.Wheel?.RotationDegrees, wheel.Pedals);
        break;
    case HMHotasLayout hotas:
        ShowFlightStick(hotas.Stick, hotas.ThrottlePrimary);
        break;
    default:
        ShowGamepad();
        break;
}
```

`ButtonMap` and `AxisMap` say where the abstract buttons and axes go, as the
[profile system](../profiles/profile-system.md) describes. A `-1` in `ButtonMap` means the device has
no such button.

`SdlMapping` is for the few controllers that an SDL program would list without knowing their
buttons. When it is not null, put the device's GUID and a name in front and give it to SDL:

```csharp
if (profile.SdlMapping != null)
    SDL_AddGamepadMapping($"{guid},{profile.Name},{profile.SdlMapping}");
```

`DeviceModelSource` says where each group of answers comes from: the profile itself, a shared model
or the device's identity. `DeviceModelProblem` explains a model that did not load.

---

## HMProfileBuilder

Builds a profile in code: from nothing, or as a changed copy of another.
[Custom profiles](../profiles/custom-profiles.md) shows both.

```csharp
var custom = new HMProfileBuilder()
    .FromProfile(ctx.GetProfile("dualsense")!)
    .Id("dualsense-custom")
    .Pid(0x1234)
    .Build();
```

| Methods | Sets |
|---|---|
| `Id`, `Name`, `Vendor`, `Type`, `Connection`, `Notes` | How it is listed |
| `Vid`, `Pid`, `ProductString`, `ManufacturerString` | What the device reports |
| `HidPid`, `HidVersionNumber`, `HidProductString` | What its HID device reports, where that differs |
| `DeviceDescription`, `HidDeviceDescription`, `JoystickName`, `ReplacesJoystickNames` | The names Windows shows |
| `FromDescriptorBuilder` | The descriptor and the length of the report, from a [`HidDescriptorBuilder`](hid-descriptor-builder.md) |
| `Descriptor`, `DescriptorHex`, `InputReportSize` | The same by hand. The length includes the report ID |
| `ButtonMap`, `TriggerButtons`, `AxisMap`, `TriggerMode` | Where buttons and axes go |
| `XInput`, `DriverMode` | How the device reaches XInput |
| `BluetoothTransport`, `BluetoothVendorIdSource` | Details of a Bluetooth device |
| `DeviceModelFrom`, `DeviceModel`, `DriverPid`, `FeatureAnswers`, `ClearDeviceModel` | How the device answers a game's questions |
| `FromProfile` | Everything, from another profile |

`Build` returns the profile and throws `HMProfileException` for a mistake, such as a missing vendor
or product ID.

A copy takes everything over. Give it another descriptor, and it drops the tables that fit the old one:
`ButtonMap`, `TriggerButtons`, `AxisMap` and `TriggerMode`. Give it other IDs, and it drops the three
`Hid` values unless you set one of them.

---

## HMDeviceExtractor

Reads the descriptor of a real device that is plugged in and makes a profile of it. The
[Profile extractor](../profiles/profile-extractor.md) is a window around the same calls. No
administrator rights are needed.

```csharp
public static class HMDeviceExtractor
{
    public static IReadOnlyList<HMHidDeviceInfo> ListDevices();
    public static HMProfile Extract(HMHidDeviceInfo device);
    public static HMProfile ExtractByVidPid(ushort vid, ushort pid);
    public static HMProfile ResolveDeviceModel(HMProfile profile);
    public static string ToJson(HMProfile profile);
}

public sealed class HMHidDeviceInfo
{
    public ushort  VendorId { get; }
    public ushort  ProductId { get; }
    public ushort  VersionNumber { get; }
    public string? ProductString { get; }
    public string? ManufacturerString { get; }
    public string? SerialNumberString { get; }
    public ushort  TopLevelUsagePage { get; }
    public ushort  TopLevelUsage { get; }          // 4 is a joystick, 5 a gamepad
    public ushort  InputReportByteLength { get; }
    public string  DevicePath { get; }
}
```

`ListDevices` returns one entry per HID interface, so a device with several shows up several times.
Pick by `TopLevelUsage`.

`Extract` rebuilds the descriptor from the table Windows keeps of it. The result has the same reports,
fields, ranges and collections as the original, and the bytes themselves can differ. Profiles read with
2.4.4 or older can have wrong ranges, so read those devices again
([How it reads the descriptor](../profiles/profile-extractor.md#how-it-reads-the-descriptor)). The profile also has the
device's IDs, its names and, since 2.4.4, its version number. Since 2.4.5 the profile of a force
feedback device has the number of effects the device holds and its memory for them. `Extract` throws
`InvalidOperationException` when the device was unplugged or cannot be read. `ExtractByVidPid` takes the
first device with the given IDs.

`ToJson` writes the profile in the catalog's format, ready for a file that
`LoadProfilesFromDirectory` reads. `ResolveDeviceModel` writes down the device model that a
profile's identity gives it.

---

## HMPortSet and HMPort

Some devices carry several controllers in one report, such as the
[Wii U GameCube adapter](gamecube-adapter.md) with its four. `HMController.Ports` holds them.

```csharp
public sealed class HMPortSet : IReadOnlyList<HMPort>
{
    public HMController Controller { get; }
    public int Count { get; }
    public HMPort this[int index] { get; }         // Ports[0] is port 1
    public HMPortFlags Flags { get; }
    public IReadOnlyList<string> Connections { get; }
    public IReadOnlyList<string> OutputNames { get; }
}

public sealed class HMPort
{
    public int Number { get; }                     // from 1
    public HMPortSet Ports { get; }
    public string Connection { get; }
    public bool IsConnected { get; }
    public void Connect(string? connection = null);
    public void Connect(string? connection, in HMGamepadState state);
    public void Disconnect();
    public void SubmitState(in HMGamepadState state);
    public void SubmitRaw(ReadOnlySpan<byte> data);
    public int GetOutput(string name);
    public event EventHandler<HMPortOutputEventArgs>? OutputChanged;
}
```

Each port has its own connection, input and output, and a submit to one leaves the others as they
were. `HMController.SubmitState` goes to port 1.

`Connections` lists what can be plugged in. The first entry is the empty port, and `Connect`
without an argument takes the second. A newly connected controller is at rest until you submit, or
starts with the state you pass. `SubmitState` on an empty port connects it first.

`SubmitRaw` sets a port's bytes in the device's own format and throws `ArgumentException` for a wrong
length. `Flags` are switches for the whole device, such as the adapter's second USB plug that
powers rumble.

`OutputNames` are what a game sets per port, such as a motor. `OutputChanged` reports a change on the
SDK's output thread, and `GetOutput` returns the last value, zero until there was one. Unknown names
throw `ArgumentException`.

---

## HMDeviceProtocol

Some devices keep a conversation with the computer: they count, remember commands and answer. For
those on USB/IP, `HMController.DeviceProtocol` shows where they stand.

```csharp
public sealed class HMDeviceProtocol
{
    public IReadOnlyList<string> StateNames { get; }
    public bool GetState(string name);
    public uint GetRegister(string name);
    public IReadOnlyList<string> CounterNames { get; }
    public uint GetCounter(string name);
    public TimeSpan DescriptorPollInterval { get; }
    public TimeSpan HostPollInterval { get; set; }
}
```

`GetState` says whether a named state is on, such as the GameCube adapter's `polling`. `GetRegister`
and `GetCounter` read a stored value and a count, such as the reports sent. An unknown name throws
`ArgumentException`.

`DescriptorPollInterval` is how often the device asks to be read. Set `HostPollInterval` to have
it read more often, as players of Melee do with an overclocked adapter. A value that Windows has no
schedule for throws `ArgumentOutOfRangeException`. A device that reports on its own clock throws
`InvalidOperationException`.

---

## HMBuildInfo

What this copy of the DLL carries. A release has everything. A build of your own can leave parts out
([Build and release](../reference/build-and-release.md)).

```csharp
public static class HMBuildInfo
{
    public static IReadOnlyList<Architecture> DriverArchitectures { get; }
    public static IReadOnlyList<Architecture> UsbipArchitectures { get; }
    public static bool HasOpenVrDriver { get; }
    public static bool IsComplete { get; }
}
```

A call that needs a missing part throws `HMPayloadMissingException` before it changes anything.

---

## Exceptions

All of them derive from `InvalidOperationException`, so code that catches that one keeps working.

| Exception | Thrown when | Its properties |
|---|---|---|
| `HMResourceInUseException` | A running controller holds the [identity key](#identity-keys). A closed program's device under the key cannot be removed. No number is free. Another program keeps an update of the USB/IP driver from finishing, or keeps that driver busy for 30 seconds | `Resource`, `OwnerProcessId`, `OwnerImagePath`, `OwnerSdkVersion` |
| `HMProfileException` | The profile has a mistake or no descriptor | `ProfileId`, `File`, `JsonPath`, `Reason` |
| `HMBackendNotSupportedException` | The profile cannot run on the driver you asked for | `ProfileId`, `Backend` |
| `HMDriverSigningException` | You asked for `HMBackend.Umdf2` on a computer that does not take it, such as one with an ARM64 processor. `Auto` works there | |
| `HMDriverVersionException` | The installed driver is newer and no longer serves this SDK. A program on an older release set its own driver up during the create. The driver could not read its settings | `Problem`, `InstalledVersion`, `MinimumVersion`, `Blockers` |
| `HMPayloadMissingException` | This build of the DLL left out what the call needs | `Payload`, `Architecture` |

A create also throws a plain `InvalidOperationException` when the driver does not install, when the
device does not start, and when another program is busy with devices for ten minutes. On the USB/IP
driver that also happens when another program's driver package takes the device over, which the message
names, and when Windows has to be restarted once after an update of the driver.

It throws `UnauthorizedAccessException` without administrator rights, `Win32Exception` with
Windows' error number when the USB/IP driver refuses the device, and `ObjectDisposedException` when the
context is disposed before the create ends. After any of them, whatever the create had made is gone, for
a disposed context since 2.4.4.

---

## Threads

| Call or event | Thread |
|---|---|
| `InstallDriver`, `CreateController`, `Dispose` | Any. They wait for Windows, so keep them off a user interface thread |
| `SubmitState` and the other submits | Any. The call takes less than a microsecond for a gamepad. Some submits can wait, as described below the table |
| `HMPort` calls | Any, also several at once |
| `PublishPidPool` and the other force feedback calls | Any |
| `HMDeviceExtractor` | Any |
| `OutputReceived`, `OutputDecoded`, `KeyboardLedsChanged`, `HMPort.OutputChanged` | Raised on the SDK's output thread. Keep handlers short: it holds the last 64 packets |

Some submits can wait until Windows has read what was sent before. One wait lasts 200 ms at most:

- Those to a controller whose `DeliversEveryReport` is true, such as a keyboard or a mouse.
- On HIDMaestro's own driver, those to a controller that answers a game's commands, such as `switch-pro`. Its profile's `DeviceModelSource["protocol"]` is not `none`.
- On HIDMaestro's own driver, those that press, hold or release the Guide button of `xbox-one-s-bt` or `xbox-one-s-bt-full`, which send it in a report of its own. These wait 100 ms at most.

When three waits in a row have run out, the controller stops waiting until Windows reads it again. A
program that drives several controllers from one loop submits to these on a thread of their own, so a
wait holds up no other controller.

On a thread that owns a window, `InstallDriver`, `Dispose` and the cleanups do their work on another
thread, since 2.4.4. The window answers what Windows and other programs ask it meanwhile. Its input and
painting wait until the call returns.

So the window's own code can run inside such a call, and inside a create too. A `Dispose` or
`DisposeControllersInParallel` it calls there can return before the controllers are gone. They are gone,
and each callback has run, when the call it interrupted returns. Inside a create `HMUninstall.Run` and
`RemoveAllVirtualControllers` with `HMCleanupScope.Everything` throw `LockRecursionException`, and so do
`InstallDriver` and `InstallUsbipBackend` when they have something to install while the create registers
its device.

An exception in a handler is caught. The other handlers still run, and with the environment variable
`HIDMAESTRO_DIAG=1` it goes to the log.

A handler may dispose its own controller. The call returns at once, and the thread ends when the
handler is done.

---

*Last updated for HIDMaestro 2.4.5.*
