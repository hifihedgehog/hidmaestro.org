# Quickstart

*From a copy of the source to a DualSense and an Xbox 360 controller in `joy.cpl`, with input going out and rumble coming back.*

![An Xbox 360 controller, its left half drawn in lines of light and its right half real](/assets/hero/xbox360-half.jpg)

Build HIDMaestro once with `scripts\build_all.cmd` ([Installation](installation.md)).
Then open a terminal as administrator and run the demo:

```cmd
dotnet run --project example\SdkDemo
```

A few seconds later the computer has two more controllers. The demo sends input to
both, prints what games send back, and removes them again. Open `joy.cpl` while it
runs to see them. The rest of this page goes through what it does.

---

## 1. Load the profiles

```csharp
using var ctx = new HMContext();
int loaded = ctx.LoadDefaultProfiles();   // returns 344
```

`HMContext` is where everything starts. A program needs one. Its constructor returns
at once and prepares the driver files and the profiles in the background.

`LoadDefaultProfiles` reads the catalog out of `HIDMaestro.Core.dll`, so your program
ships no profile files. To read profiles from a folder, call
`LoadProfilesFromDirectory(path)`. Afterward `ctx.AllProfiles` holds them, and
`ctx.GetProfile("xbox-360-wired")` returns one.

---

## 2. Install the driver

```csharp
ctx.InstallDriver();
```

On a computer without the driver, this call:

1. removes the controllers of programs that ended without removing theirs. A running program's controllers stay.
2. takes a lock, so two programs never install at once.
3. makes a certificate for this computer, if it has none.
4. writes the driver files to a folder that only administrators and the system can change, and checks each against its SHA-256.
5. signs the driver and its catalogs.
6. adds both packages to Windows' driver store.

When the driver is there already, the call returns after 40 to 60 ms. It keeps a
driver that is newer, and `ctx.LastDriverInstall` says what it did.

The call throws `UnauthorizedAccessException` when it has something to install and the
program does not run as administrator, and `InvalidOperationException` when a step
fails.

---

## 3. Create two controllers

```csharp
var ds = ctx.GetProfile("dualsense") ?? throw new InvalidOperationException();
var x360 = ctx.GetProfile("xbox-360-wired") ?? throw new InvalidOperationException();

using var ctrl0 = ctx.CreateController(ds);
using var ctrl1 = ctx.CreateController(x360);
```

`CreateController` returns once Windows has started the device, and, for an Xbox
controller, once XInput has given it a slot. A DualShock 4 takes about 0.2 seconds and an
Xbox 360 controller about 0.4.

`ctrl0` is the DualSense in slot 0 of your context, and `ctrl1` the Xbox 360
controller in slot 1. XInput counts Xbox controllers alone, so the Xbox 360 controller
is XInput's number 0.

Write `using`. `Dispose` removes the device from Windows. A controller you forget
stays until the context is disposed.

---

## 4. Listen to the game

```csharp
ctrl0.OutputReceived += (sender, packet) =>
{
    Console.WriteLine($"DualSense: {packet.Source}, report 0x{packet.ReportId:X2}, "
        + $"{packet.Data.Length} bytes");
};

ctrl1.OutputReceived += (sender, packet) =>
{
    if (packet.Source == HMOutputSource.XInput)
    {
        // Five bytes: controller, light, low motor, high motor, flags.
        // Flag 0x01 without 0x02 sets the player light and leaves the motors alone.
        var bytes = packet.Data.Span;
        if (bytes.Length >= 5 && (bytes[4] & 0x03) != 0x01)
            Console.WriteLine($"Xbox 360: low {bytes[2]:X2}, high {bytes[3]:X2}");
    }
};
```

What a game sends to the controller arrives here: rumble, lights, trigger effects and
force feedback. Several events in a row are normal. A force feedback game writes an
effect in three packets within 3 ms, and each raises its own event.

The handler runs on the SDK's reader thread, not on your window's thread. Keep it
short. The driver holds the last 64 packets, and a handler that stalls longer than that
loses the oldest. [Output passthrough](../sdk/output-passthrough.md) explains the
packets.

---

## 5. Send input

```csharp
var sw = System.Diagnostics.Stopwatch.StartNew();
while (sw.Elapsed < TimeSpan.FromSeconds(5))
{
    float t = (float)(sw.Elapsed.TotalSeconds % 2.0 / 2.0);
    float angle = t * 2 * MathF.PI;

    ctrl0.SubmitState(new HMGamepadState
    {
        Axes = HMGamepadStateHelpers.StandardAxes(ctrl0.Profile,
            leftStickX: (MathF.Cos(angle) + 1) / 2,    // 0 to 1, with 0.5 in the center
            leftStickY: (MathF.Sin(angle) + 1) / 2),
        Buttons = HMButton.Cross,                      // the same button as HMButton.A
        Hat = HMHat.North,
    });

    ctrl1.SubmitState(new HMGamepadState
    {
        Axes = HMGamepadStateHelpers.StandardAxes(ctrl1.Profile,
            leftTrigger: t,
            rightTrigger: 1 - t),
        Buttons = HMButton.A | HMButton.Start,
    });

    Thread.Sleep(8);   // 125 times a second
}
```

`HMGamepadState` is one moment of a controller. Every stick, trigger, pedal and wheel
has a value from 0 to 1 in `Axes`. A stick rests at 0.5 and a trigger at 0. Buttons are
flags, and the hat is a direction. The SDK writes the state into the reports of the
controller you created, so the same code drives a DualSense, an Xbox 360 controller or
an arcade stick.

`StandardAxes` puts two sticks and two triggers on the axes this profile uses. For a
wheel, a throttle or a pedal, name the axis yourself: `state.Axes[HMAxis.Slider] = 0.7f`.

The state also has the touchpad, motion, battery and the DualShock 3's button pressure.
For anything else, build the bytes yourself and call `SubmitRawReport`.

You decide how often to send. The driver wakes for each state and sleeps between them,
so a high rate costs no more than its own calls. PadForge reads its input 1,000 times a
second and sends each change at once.

---

## 6. Name it in joy.cpl

```csharp
int recovered = HMOemNameOverride.RecoverOrphans();   // once, at the start

HMOemNameOverride.Set(x360.VendorId, x360.HidProductId, "My Custom 360");
// ...
HMOemNameOverride.Clear(x360.VendorId, x360.HidProductId);
```

`joy.cpl` and DirectInput games now show "My Custom 360" for every device with those
IDs until you call `Clear`. `Set` records the old name first. If your program crashes,
`RecoverOrphans` puts it back at the next start. See
[OEM name override](../sdk/oem-name-override.md).

---

## 7. Clean up

The `using` lines remove both controllers at the end of their block. One call can also remove
several and say how long each took:

```csharp
ctx.DisposeControllersInParallel(
    new[] { ctrl0, ctrl1 },
    perControllerCallback: (c, ms) =>
        Console.WriteLine($"{c.Profile.Id} removed in {ms} ms"));
```

Calling `Dispose` on one after another is equally right and takes about as long.

---

## Check every API

`verify.py` asks XInput, DirectInput, HIDAPI, a browser and Windows.Gaming.Input for the
controllers and compares the answers. Run it in a second terminal while the demo runs:

```cmd
python scripts\verify.py --controllers 2
```

It returns 0 when every API sees them.
[Testing and verification](../reference/testing-and-verification.md) says what it checks.

---

## Where to go from here

| You want to | Read |
|---|---|
| Know every method of `HMContext` and `HMController` | [SDK reference](../sdk/sdk-reference.md) |
| Find a device's profile | [Every profile](../profiles/catalog.md) |
| Build a controller the catalog lacks | [Custom profiles](../profiles/custom-profiles.md) |
| Capture a controller you own | [Profile extractor](../profiles/profile-extractor.md) |
| Drive a wheel's force feedback | [Force feedback](../sdk/force-feedback.md) |
| Know how the driver works | [Architecture overview](../reference/architecture-overview.md) |
| Find out why a controller is missing | [Troubleshooting](../troubleshooting.md) |
| Learn C# from its first line, or teach it | [The lessons](https://hidmaestro.org/education/) |

---

*Last updated for HIDMaestro 2.4.5.*
