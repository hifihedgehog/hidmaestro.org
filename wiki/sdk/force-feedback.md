# Force feedback

*HID PID 1.0 force feedback for DirectInput games, from the descriptor to the effect packets your program receives.*

A racing or flight game asks Windows for a wheel or stick with force feedback, loads its
effects into the device, and starts and stops them. A HIDMaestro controller can be that
device. The game sees force feedback in DirectInput, and your program receives every
effect as the game sent it, to play on real hardware or to turn into something else.

```csharp
var descriptor = new HidDescriptorBuilder()
    .Joystick()                          // DirectInput's force feedback needs a joystick
    .AddStick("Left", 16)
    .AddTrigger("Left", 8).AddTrigger("Right", 8)
    .AddButtons(12).AddHat()
    .AddPidFfbBlock();                   // the force feedback reports

var profile = new HMProfileBuilder()
    .Id("my-stick").Name("My Stick").Vendor("Example")
    .Vid(0x1209).Pid(0x0003).ProductString("My Stick")
    .FromDescriptorBuilder(descriptor)
    .Build();

using var stick = ctx.CreateController(profile);

stick.PublishPidPool(                    // from here on, games see force feedback
    ramPoolSize: 0x0400,
    simultaneousEffectsMax: 16,
    deviceManagedPool: false,
    sharedParameterBlocks: false);

stick.OutputReceived += (sender, packet) => { /* the game's effects */ };
```

Rumble of a gamepad is a different and simpler thing. See
[Output passthrough](output-passthrough.md).

---

## What a game sends

When a game starts an effect, DirectInput sends three packets within about 3 ms: what the
effect is, how strong it is, and the start. Each raises its own `OutputReceived`, in order.

```csharp
stick.OutputReceived += (sender, packet) =>
{
    switch (packet.Source, packet.ReportId)
    {
        // The game made a new effect. The driver has given it a number.
        case (HMOutputSource.HidFeature, 0x11):
            RememberEffect(stick.GetCurrentPidBlockLoad().EffectBlockIndex);
            break;

        case (HMOutputSource.HidOutput, 0x11): SetEffect(packet.Data.Span); break;
        case (HMOutputSource.HidOutput, 0x15): SetConstantForce(packet.Data.Span); break;
        case (HMOutputSource.HidOutput, 0x14): SetPeriodic(packet.Data.Span); break;
        case (HMOutputSource.HidOutput, 0x1A): StartOrStop(packet.Data.Span); break;
        case (HMOutputSource.HidOutput, 0x1B): FreeEffect(packet.Data.Span); break;
        case (HMOutputSource.HidOutput, 0x1C): DeviceControl(packet.Data.Span); break;
        case (HMOutputSource.HidOutput, 0x1D): SetGain(packet.Data.Span[0]); break;
    }
};
```

| Report | What it says |
|---|---|
| Feature `0x11` | A new effect. The driver has picked its number |
| `0x11` | The effect's type, duration, gain and direction |
| `0x12` | Its envelope: attack and fade |
| `0x13` | A condition: spring, damper, friction or inertia |
| `0x14` | A periodic force: strength, offset, phase and period |
| `0x15` | A constant force: strength |
| `0x16` | A ramp: start and end strength |
| `0x17`, `0x18`, `0x1E` | A custom force and its samples |
| `0x1A` | Start, start alone, or stop |
| `0x1B` | The game no longer needs the effect |
| `0x1C` | Motors on or off, stop all, reset, pause, continue |
| `0x1D` | The strength of everything |

The bytes follow section 5 of the
[HID PID 1.0 specification](https://www.usb.org/document-library). PadForge's
[decoder](https://github.com/hifihedgehog/PadForge) is a complete example in C#.

Keep the handler short. The driver holds the last 64 packets, and the strength of an effect
is lost if a slow handler lets them run over.

---

## Four calls

```csharp
public void PublishPidPool(ushort ramPoolSize, byte simultaneousEffectsMax,
                           bool deviceManagedPool, bool sharedParameterBlocks);
public HMPidBlockLoad GetCurrentPidBlockLoad();
public void PublishPidState(byte effectBlockIndex, PidStateFlags flags);
public void PublishPidBlockLoad(byte effectBlockIndex, PidLoadStatus loadStatus,
                                ushort ramPoolAvailable);
```

Each writes to memory that the driver shares, so a call costs almost nothing, and the driver
answers the game from it without waiting for your program.

### PublishPidPool turns force feedback on

Until the first call the driver tells games that the device has none. Give the number of
effects your hardware can play at once. The driver itself holds at most 32. Call it again to
change the numbers.

### GetCurrentPidBlockLoad reads the number of a new effect

When a game makes an effect, the driver picks the lowest free number, stores it and answers
the game, all before your handler runs. Read it when feature report `0x11` arrives. With no
number free the driver answers "full", and DirectInput tells the game.

The driver frees a number when the game frees the effect or resets the device. Your handler
gets both packets and forgets its own copy. A `0x1B` that a program sends with `WriteFile`
reaches your handler and leaves the driver's list as it was.

Before `PublishPidPool` the call returns zeros.

### PublishPidState says what the device is doing

```csharp
stick.PublishPidState(
    effectBlockIndex: 1,
    flags: PidStateFlags.ActuatorsEnabled
         | PidStateFlags.ActuatorPower
         | PidStateFlags.EffectPlaying);
```

Games read this. Call it when an effect starts or stops, and when the game resets, pauses or
continues the device.

| Flag | Meaning |
|---|---|
| `DeviceIsPaused` | Paused. Effects wait and are not freed |
| `ActuatorsEnabled` | The motors are on |
| `SafetySwitch` | The safety switch is on, and nothing may move |
| `ActuatorOverrideSwitch` | The override switch is on |
| `ActuatorPower` | The motors have power |
| `EffectPlaying` | The effect named last is playing |

### PublishPidBlockLoad is optional

It overrides the number the driver picked. A call from inside `OutputReceived` comes too
late for the game's next question, because the driver has answered by then. Use it only if
your program hands out numbers itself.

---

## What to do with the effects

**Send them to a real wheel or stick** that understands HID PID as well:

```csharp
stick.OutputReceived += (_, packet) =>
{
    if (packet.Source == HMOutputSource.HidOutput)
        realDevice.Write(packet.ReportId, packet.Data.Span);
};
```

**Turn them into something else**, such as the rumble of a gamepad. That means keeping the
list of running effects, working out the force of each at every moment, adding them up and
splitting the result between two motors. HIDMaestro hands over the packets, and your
program does the mixing.

---

## The descriptor

`AddPidFfbBlock` writes the force feedback reports into the descriptor, with these rules:

- **A joystick, not a gamepad.** DirectInput's force feedback works with a Joystick collection only, so the call throws on a Gamepad one.
- **Report IDs throughout.** The force feedback reports have IDs, so the input report needs one too. The call adds ID `0x01` when the descriptor has none yet.
- **One feature report.** The descriptor declares feature report `0x11` alone. The other three (block load, pool and state) are answered by the driver without being declared, the arrangement that DirectInput accepts on Windows 11 ([issue #16](https://github.com/hifihedgehog/HIDMaestro/issues/16)).

`FromDescriptorBuilder` sets the descriptor and the length of the input report together. If
you set them yourself, the length includes the report ID:
`.Descriptor(d.Build()).InputReportSize(d.InputReportByteSize + 1)`.

A descriptor you write by hand has to name the PID usage page. Without it
`PublishPidPool` and `PublishPidState` reach no report. The driver reads the report IDs from
the descriptor, so yours can differ from the ones above.

In the catalog, `sidewinder-force-feedback-2` is a complete force feedback stick, with the
descriptor of the real one.

---

## Limits

- Settings of the maker's own, such as those of Logitech G HUB or a direct-drive base, are not part of HID PID. A game that writes them sends reports your program can receive and decode.
- A DualSense's trigger effects and lights are not force feedback either. They arrive as ordinary output ([Output passthrough](output-passthrough.md)).
- Consoles check a chip inside licensed controllers. HIDMaestro has no such chip and makes no controller for a console.

---

## What is tested

Three battery scenarios cover it. S24 publishes the pool and the state and reads them back
as a game does. S25 makes and frees effects on two controllers at once until none are left.
S26 runs a DirectInput 8 program that finds the device, makes effects and starts them.

[UMDF2 driver internals](../reference/umdf2-driver-internals.md) describes the driver's side,
and [Shared memory protocol](../reference/shared-memory-protocol.md) the memory behind the four
calls.

---

*Last updated for HIDMaestro 2.4.3.*
