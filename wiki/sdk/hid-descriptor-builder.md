# HID descriptor builder

*Describe a controller in sticks, buttons and triggers, and `HidDescriptorBuilder` writes the report descriptor.*

A report descriptor is how a USB or Bluetooth input device tells Windows what it has and
where each value sits in its report. `HidDescriptorBuilder` writes one from a plain list of
parts, so you never count bytes or align fields yourself.

```csharp
var descriptor = new HidDescriptorBuilder()
    .Gamepad()
    .AddStick("Left", 16).AddStick("Right", 16)
    .AddTrigger("Left", 8).AddTrigger("Right", 8)
    .AddButtons(10).AddHat();

var profile = new HMProfileBuilder()
    .Id("my-pad").Name("My Pad").Vendor("Example")
    .Vid(0x1234).Pid(0x5678).ProductString("My Pad")
    .FromDescriptorBuilder(descriptor)
    .Build();
```

`FromDescriptorBuilder` takes the descriptor and works out the length of the input report,
with the report ID when there is one.

---

## Start with the kind of device

A controller begins with one of two calls:

| Call | Use it for |
|---|---|
| `Gamepad()` | Anything held like a gamepad |
| `Joystick()` | Wheels, flight sticks and pedals |

Games and browsers treat the two differently. DirectInput lists them as different kinds of
device, and a browser gives its standard button layout to a gamepad only. Both can have
[force feedback](force-feedback.md).

Other devices are complete in one call. Each writes its whole collection, and one builder can
hold several of them with a report ID each:

| Call | Device | Page |
|---|---|---|
| `Mouse(buttons, absolute, wheel, pan, reportId)` | A mouse with 1 to 16 buttons, relative or absolute | [Keyboards and mice](keyboards-and-mice.md) |
| `Keyboard(keys, leds, reportId)` | A keyboard that reports up to 32 keys at once, 6 by default | [Keyboards and mice](keyboards-and-mice.md) |
| `KeyboardNkro(leds, reportId)` | A keyboard that reports every key at once | [Keyboards and mice](keyboards-and-mice.md) |
| `ConsumerControl(slots, reportId)` | Volume, media and browser keys | [Keyboards and mice](keyboards-and-mice.md) |
| `VendorButtons(count, reportId)` | Up to 32 plain buttons, for a mouse with more than five | [Keyboards and mice](keyboards-and-mice.md) |
| `Touchscreen(contacts, reportId)` | A touchscreen for 1 to 20 fingers | [Touch and pen](touch-and-pen.md) |
| `Touchpad(contacts, widthMm, heightMm, reportId)` | A Windows precision touchpad | [Touch and pen](touch-and-pen.md) |
| `Pen(reportId)` | A pen with pressure, tilt and an eraser | [Touch and pen](touch-and-pen.md) |

The rest of this page is about controllers.

---

## Sticks

```csharp
.AddStick("Left", 16)      // 0 to 65535 on both axes
.AddStick("Right", 8)      // 0 to 255
```

`"Left"` takes X and Y. Any other name takes Z and Rz, where older DirectInput games look for
the right stick. A pair is used once, and further sticks take what is left:

| Order | Axes |
|---|---|
| Left | X, Y |
| Right | Z, Rz |
| Third | Rx, Ry |
| Fourth | Slider, Dial |

A fifth stick throws, because DirectInput has no axes left for it. Use 8 or 16 bits, which
keep the report in whole bytes.

---

## Triggers

```csharp
.AddTrigger("Left", 8)
.AddTrigger("Right", 8)
```

`"Left"` takes Rx and any other name takes Ry. When a third stick holds those, triggers go to
Slider and then Dial. With all four taken the call throws.

The size has to be a multiple of 8. Any other size needs filler bits, and a browser shows
those as an axis of their own.

---

## Pedals, wheels, rudders and throttles

`AddAxis` adds one axis by its HID usage. The `HMAxis` list covers the Generic Desktop axes
and the Simulation Controls page, from `Steering` and `Clutch` to `Rudder` and `ToeBrake`.

```csharp
// A flight stick
.Joystick()
.AddStick("Left", 16)
.AddAxis(HMAxis.Rudder,   bits: 8)
.AddAxis(HMAxis.Throttle, bits: 8)
.AddButtons(12).AddHat()

// A wheel with three pedals
.Joystick()
.AddAxis(HMAxis.Wheel, bits: 16, logicalMin: -32768, logicalMax: 32767)
.AddAxis(HMAxis.Accelerator, bits: 8)
.AddAxis(HMAxis.Brake,       bits: 8)
.AddAxis(HMAxis.Clutch,      bits: 8)
.AddButtons(20)
```

An axis runs from 0 to its largest value unless you give it a range. Give a centered axis,
such as a steering wheel, a range on both sides of zero. The size has to be a multiple of 8
here too.

At run time you set any of them by name:

```csharp
state.Axes[HMAxis.Clutch] = 0.4f;     // 0 to 1 across the axis's range
```

`HMProfile.AvailableAxes` lists the axes a profile has, so a mapping window can show the
right ones without knowing the device.

---

## Buttons

```csharp
.AddButtons(10)     // declares 16
```

The count is rounded up until the report ends on a whole byte. Your program sets the ones it
asked for, and the others stay up. A touchpad click needs at least 12 buttons and Share at
least 13. A button the descriptor does not have is left out without an error.

---

## Hats

```csharp
.AddHat()                  // eight directions
.AddHat(positions: 16)     // every 22.5 degrees
.AddHat(positions: 360)    // every degree
```

| Positions | Step | Where it is found |
|---|---|---|
| 8 | 45° | The directional pad of a gamepad |
| 16 | 22.5° | Flight stick hats |
| 360 | 1° | Continuous hats |
| 36000 | 0.01° | The finest that `HatHundredths` can set |

Four positions is the least. A hat takes one byte up to 256 positions and two above that. A
value outside its range means "not pressed".

Set it with `Hat` for eight directions, or with `HatDegrees`, `HatHundredths` or `HatRaw` for
more.

---

## Force feedback

```csharp
.Joystick()                 // or .Gamepad()
// sticks, buttons and hats
.AddPidFfbBlock()
```

This adds the reports of HID PID 1.0, and games see force feedback as soon as the controller
exists. When the descriptor has no report ID yet, the call gives the input report ID `0x01`.
It also gives X and Y an entry each, so that DirectInput lists X first. The input report itself
stays the same.

The call can stand anywhere after `Joystick()` or `Gamepad()`, and the descriptor is the same byte
for byte. The builder keeps these reports behind every stick, button and hat, also behind those you
add later. Through 2.4.4 a control added after the call never moved. A second call changes nothing.

[Force feedback](force-feedback.md) lists the reports and the calls that go with them.

`HidDescriptorBuilder.MinimumViablePidFfbBlock` holds the same bytes, for tests that compare.

---

## Raw bytes

`AddRaw(byte[])` adds descriptor bytes as you give them, for vendor pages and for copying part
of a real device. The builder does not check them, and it does not count them into the length
of the report, so set `InputReportSize` yourself when they add input.

It does follow the usage page through them. A stick added after raw bytes lands on the right
page, whatever page the raw bytes ended on.

With `AddPidFfbBlock` three more rules hold:

- Raw bytes that you add after the block stand in front of its reports, as a stick or a button does. Bytes that have a report ID, or that end the controller's collection, stand behind it. They have to state their own sizes, counts and ranges, since the block's last ones are in effect there.
- When raw bytes behind the block begin a report of their own, the controls you add later belong to that report.
- When your raw bytes hold a block load or a pool report, or another feature report `0x12` or `0x13`, the block leaves out its own block load, pool and state.

---

## The finished descriptor

```csharp
public byte[] Build();
public int    TotalInputBits { get; }
public int    InputReportByteSize { get; }
public bool   DescriptorContainsReportId();
```

`Build` closes the collection and returns the bytes. `InputReportByteSize` is the length of
the input report without its report ID. With several collections it is the length of the first
one's report. `FromDescriptorBuilder` calls all of this for you.

---

## A complete flight stick

```csharp
using var ctx = new HMContext();
ctx.LoadDefaultProfiles();
ctx.InstallDriver();

var descriptor = new HidDescriptorBuilder()
    .Joystick()
    .AddStick("Left", 16)
    .AddAxis(HMAxis.Rudder,   bits: 8)
    .AddAxis(HMAxis.Throttle, bits: 8)
    .AddButtons(20)
    .AddHat(positions: 16)
    .AddPidFfbBlock();

var profile = new HMProfileBuilder()
    .Id("custom-stick").Name("Custom Stick").Vendor("Example")
    .Vid(0x1234).Pid(0x5679).ProductString("Custom Stick")
    .Type("joystick").Connection("usb")
    .FromDescriptorBuilder(descriptor)
    .Build();

using var stick = ctx.CreateController(profile);

stick.OutputReceived += (_, packet) => SendToHardware(packet);

stick.SubmitState(new HMGamepadState { HatDegrees = 22.5f });
```

---

## What each call refuses

| Call | Refuses |
|---|---|
| `Gamepad`, `Joystick` | A builder that already holds a keyboard, mouse or touch device |
| `AddStick` | A fifth stick |
| `AddTrigger` | Sizes that are not a multiple of 8, and a trigger with no axis left |
| `AddAxis` | Sizes that are not a multiple of 8 |
| `AddHat` | Fewer than 4 positions |
| `AddPidFfbBlock` | A call before `Gamepad` or `Joystick` |
| `Mouse`, `Keyboard` and the other complete devices | Counts out of range, a report ID used twice, and a second device without a report ID |

The formats come from three documents of the
[USB Implementers Forum](https://www.usb.org/documents): the HID 1.11 specification, the
HID Usage Tables and HID PID 1.0. More patterns are in
[Custom profiles](../profiles/custom-profiles.md).

---

*Last updated for HIDMaestro 2.4.5.*
