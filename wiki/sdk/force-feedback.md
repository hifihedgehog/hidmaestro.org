# Force feedback

*HID PID 1.0 force feedback for DirectInput games, from the descriptor to the effect packets your program receives.*

A racing or flight game asks Windows for a wheel or stick with force feedback, loads its
effects into the device, and starts and stops them. A HIDMaestro controller can be that
device. The game sees force feedback in DirectInput, and your program receives every
effect as the game sent it, to play on real hardware or to turn into something else.

```csharp
var descriptor = new HidDescriptorBuilder()
    .Joystick()                          // or .Gamepad()
    .AddStick("Left", 16)
    .AddTrigger("Left", 8).AddTrigger("Right", 8)
    .AddButtons(12).AddHat()
    .AddPidFfbBlock();                   // the force feedback reports

var profile = new HMProfileBuilder()
    .Id("my-stick").Name("My Stick").Vendor("Example")
    .Vid(0x1209).Pid(0x0003).ProductString("My Stick")
    .FromDescriptorBuilder(descriptor)
    .Build();

using var stick = ctx.CreateController(profile);   // games see force feedback from here on

stick.OutputReceived += (sender, packet) => { /* the game's effects */ };
```

Rumble of a gamepad is a different and simpler thing. See
[Output passthrough](output-passthrough.md).

---

## What a game sends

A game can hold many effects at once, two springs for example, and change one of them
while the other plays. So every effect has a number from 1 to 40, and the first byte of each
of its reports is that number. The driver hands the numbers out. Keep your effects by them.
Through 2.4.4 the reports with a force's strength carried 0 there.

When a game starts an effect, DirectInput sends three packets within about 3 ms: how strong
it is, what it is, and the start. Each raises its own `OutputReceived`, in order.

```csharp
stick.OutputReceived += (sender, packet) =>
{
    var data = packet.Data.Span;
    switch (packet.Source, packet.ReportId)
    {
        // data[0] is the effect's number in each of these.
        case (HMOutputSource.HidOutput, 0x15): SetConstantForce(data[0], data); break;
        case (HMOutputSource.HidOutput, 0x14): SetPeriodic(data[0], data); break;
        case (HMOutputSource.HidOutput, 0x11): SetEffect(data[0], data); break;
        case (HMOutputSource.HidOutput, 0x1A): StartOrStop(data[0], data); break;
        case (HMOutputSource.HidOutput, 0x1B): Forget(data[0]); break;

        // These two are about the whole device.
        case (HMOutputSource.HidOutput, 0x1C):
            if (data[0] == 4) ForgetAll();          // the game reset the device
            else DeviceControl(data[0]);
            break;
        case (HMOutputSource.HidOutput, 0x1D): SetGain(data[0]); break;
    }
};
```

Start a new effect at the first report with a number you hold none for. The game's next
effect gets a number again once it is free.

| Report | What it says |
|---|---|
| Feature `0x11` | A new effect, by its type |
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
[HID PID 1.0 specification](https://www.usb.org/documents). PadForge's
[decoder](https://github.com/hifihedgehog/PadForge) is a complete example in C#.

Keep the handler short. A game that makes 40 effects at once sends 164 packets within 6 ms, and the
driver holds 64. While all of them wait for your handler, the game's next write waits too, as it does
for a real device. A handler that takes no packet for 500 ms loses the oldest ones, and the strength of
an effect with them.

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

Each writes to memory that the driver shares, and the driver answers the game from it without
waiting for your program. `PublishPidState` also sends the game an input report.

A game plays its effects without any of the four. Call `PublishPidState` all the same. Without it
a game cannot learn that an effect has ended.

### PublishPidPool says how many effects the device holds

A new controller holds 40 effects at once, the most there is. Call this when your hardware
plays fewer, and again to change the number. When a game makes one more, its `CreateEffect`
returns `DIERR_DEVICEFULL`. Through 2.4.4 the number reached no game, and a game could crash
when it made its 26th effect.

A profile can bring the pool of its device, as `sidewinder-force-feedback-2` does with 15
effects ([Answers to feature requests](../profiles/report-formats.md#answers-to-feature-requests)).

A size above 32767 is reported as 32767, because games read that field as a signed 16-bit
number.

### GetCurrentPidBlockLoad reads the last answer to a game

When a game makes an effect, the driver picks the lowest free number, stores it and answers
the game, all before your handler runs. This call returns that last answer: the number,
whether there was room, and the memory left. It returns zeros until a game makes its first
effect. A game that makes two effects in a row can be at the second one before your handler
reads the first, so go by the number in each report.

The driver frees a number when the game frees the effect (`0x1B`), and all of them when it
resets the device (`0x1C` with the value 4). Your handler gets both packets and forgets its
own copy.

### PublishPidState tells the game that an effect has ended

```csharp
// Effect 3 starts.
stick.PublishPidState(3, PidStateFlags.ActuatorsEnabled
                       | PidStateFlags.ActuatorPower
                       | PidStateFlags.EffectPlaying);

// Its time has run out, or the game has stopped it.
stick.PublishPidState(3, PidStateFlags.ActuatorsEnabled
                       | PidStateFlags.ActuatorPower);
```

Each call sends the controller's state report, input report `0x14`. Windows marks an effect as
playing when the game starts it, and takes the mark back when this report says so. Only your
program knows when the time of an effect has run out. Call it:

- when an effect starts, with `EffectPlaying`
- when an effect is stopped or its time has run out, without `EffectPlaying`
- when the game pauses or continues the device, or turns the motors on or off, with the number 0

A game reads the result with `GetEffectStatus` and `GetForceFeedbackState` in DirectInput, and in
the `State` of an effect in `Windows.Gaming.Input`. Both come from the report the controller has
sent. Through 2.4.4 it sent none, and an effect whose time had run out went on "playing" for the
game.

Until your first call the state says that the motors are on and have power. When the game resets
the device, the library sends the new state itself: no effect plays, a pause has ended, the motors
are on, and the power and both switches stay as you published them. On the USB/IP driver it also
sends the state when a new connection begins.

While nothing reads the controller, one state waits for each effect number. The next state of an
effect replaces the one that waits, and each goes out with the newest flags of the device. When a
state and your input both wait, they take turns. A reset takes back every state published before
it.

A program that reads the controller's reports itself, through HIDAPI for example, gets this one
among them and tells it apart by its first byte. The report has 3 bytes: the ID, the effect's
number and the flags.

| Flag | Meaning |
|---|---|
| `DeviceIsPaused` | Paused. Effects wait and are not freed |
| `ActuatorsEnabled` | The motors are on |
| `SafetySwitch` | The safety switch is on, and nothing may move |
| `ActuatorOverrideSwitch` | The override switch is on |
| `ActuatorPower` | The motors have power |
| `EffectPlaying` | The effect with this number is playing |

### PublishPidBlockLoad replaces the last answer

It overwrites the answer to the last new effect until a game makes the next one. The driver
numbers the effects itself, so a program has no need for this call. From inside
`OutputReceived` it comes too late, because the game has read its number by then.

---

## What to do with the effects

Send them on to a real wheel or stick that understands HID PID as well:

```csharp
stick.OutputReceived += (_, packet) =>
{
    if (packet.Source == HMOutputSource.HidOutput)
        realDevice.Write(packet.ReportId, packet.Data.Span);
};
```

A real device gives out numbers of its own. Create each effect on it first, and put its number into
the first byte of every report about that effect.

Or turn them into something else, such as the rumble of a gamepad. That means keeping the
list of running effects, working out the force of each at every moment, adding them up and
splitting the result between two motors. HIDMaestro hands over the packets, and your
program does the mixing.

---

## The descriptor

`AddPidFfbBlock` writes the force feedback reports into the descriptor, with these rules:

- The collection is a Joystick or a Gamepad. DirectInput plays effects on both.
- The force feedback reports have IDs, so the input report needs one too. The call adds ID `0x01` when the descriptor has none yet.
- Three feature reports go with it: a new effect `0x11`, the answer with its number `0x12` and the pool `0x13`. The driver answers them.
- The state is input report `0x14`. When an input report of your own has that ID, the state gets the first free one from `0x1F` up.
- The stick on X and Y gets an entry of its own for each axis, so that DirectInput lists X first. A game that steers with the first axis that takes a force then turns the wheel. Through 2.4.4 Y came first.
- The call can stand before the sticks and buttons or after them. Through 2.4.4 a control added after it never moved. [Raw bytes](hid-descriptor-builder.md#raw-bytes) stand with the controls, unless they begin a report of their own.

`FromDescriptorBuilder` sets the descriptor and the length of the input report together. If
you set them yourself, the length includes the report ID:
`.Descriptor(d.Build()).InputReportSize(d.InputReportByteSize + 1)`.

### A descriptor you write by hand

It has to name the PID usage page, or `PublishPidPool` and `PublishPidState` reach no report. It
declares the block load report as a feature report, so that every effect gets its number, and the
state as an input report of its own. A state that shares its report with the sticks does not go out
by itself. Let the effect numbers in the state count from 1. The number 0 then stands for the device
alone. The library reads the report IDs from the descriptor, so yours can differ from the ones above.

### A descriptor from 2.4.4 or older

A descriptor that you saved with an earlier release, or read from such a controller, lacks the block
load, the pool and the state. The library adds them when it loads or builds the profile, and gives X
and Y an entry each. The reports it had keep their IDs, their lengths and their fields, so you do not
have to build the controller again. One case needs that: a control that was added after
`AddPidFfbBlock` never moved in those releases, and in the saved descriptor it still does not.

### The SideWinder in the catalog

`sidewinder-force-feedback-2` has the real stick's own descriptor of 1,343 bytes, its ranges and its
pool of 15 effects. Its force feedback reports have the IDs in the table above, where the real stick
has `0x01` to `0x0E`. Its state is input report 2.

---

## Limits

- Settings of the maker's own, such as those of Logitech G HUB or a direct-drive base, are not part of HID PID. A game that writes them sends reports your program can receive and decode.
- A DualSense's trigger effects and lights are not force feedback either. They arrive as ordinary output ([Output passthrough](output-passthrough.md)).
- Consoles check a chip inside licensed controllers. HIDMaestro has no such chip and makes no controller for a console.

---

## What is tested

Five battery scenarios cover it:

- S24 goes through the reports one at a time: the pool, the state, the numbers of new effects and the answer when the pool is full.
- S25 gives out the numbers 1 to 40, refuses the 41st effect, frees numbers in the three ways a program can send a report, and resets the device. Two controllers each keep a pool and numbers of their own.
- S26 runs a DirectInput program that makes and starts a constant force, and checks that every report names its effect.
- S35 compares the SideWinder's descriptor with the real stick's and reads its pool and the numbers of its effects.
- S117 plays as a game does, as a 64-bit and as a 32-bit program, on a joystick and on a gamepad, on both drivers. It compares every report, holds 40 effects at once, resets the controller, closes the game and kills it, and checks that the game learns when an effect has ended. A `Windows.Gaming.Input` program also holds 40 effects and learns when one has ended.

[UMDF2 driver internals](../reference/umdf2-driver-internals.md) describes the driver's side,
and [Shared memory protocol](../reference/shared-memory-protocol.md) the memory behind the four
calls.

---

*Last updated for HIDMaestro 2.4.5.*
