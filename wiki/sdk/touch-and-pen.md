# Touchscreens, touchpads and pens

*A profile can be a touchscreen, a precision touchpad or a pen, and Windows reads each as it reads the hardware.*

![A tablet, half drawn in light and half solid, with rings where fingers touch it](/assets/tiles/touch.jpg)

Build one in code, create it, and send contacts:

```csharp
var screen = new HMProfileBuilder()
    .Id("example-touchscreen").Name("Example Touchscreen").Vendor("Example")
    .Vid(0x1209).Pid(0x0001)
    .ProductString("Example Touchscreen").ManufacturerString("Example")
    .Type("touchscreen").Connection("usb")
    .FromDescriptorBuilder(new HidDescriptorBuilder().Touchscreen(contacts: 10))
    .Build();
using var touch = ctx.CreateController(screen);
HMTouchLayout t = screen.Touch!;
touch.SubmitTouch(new[]
{
    new HMTouchContact { Id = 0, X = t.X.Maximum / 2, Y = t.Y.Maximum / 2 },
});
touch.SubmitTouch(ReadOnlySpan<HMTouchContact>.Empty);   // lifts the finger where it was

var penProfile = new HMProfileBuilder()
    .Id("example-pen").Name("Example Pen").Vendor("Example")
    .Vid(0x1209).Pid(0x0002).ProductString("Example Pen").ManufacturerString("Example")
    .Type("pen").Connection("usb")
    .FromDescriptorBuilder(new HidDescriptorBuilder().Pen())
    .Build();
using var pen = ctx.CreateController(penProfile);
HMPenLayout p = penProfile.Pen!;
int x = p.X.Maximum / 2, y = p.Y.Maximum / 2;
pen.SubmitPen(new HMPenState { InRange = true, X = x, Y = y });
pen.SubmitPen(new HMPenState { Tip = true, X = x, Y = y, Pressure = 128 });
pen.SubmitPen(new HMPenState());   // out of range
```

---

## Three starting points

`HidDescriptorBuilder` has one for each kind of device, and
`HMProfileBuilder.FromDescriptorBuilder` adds the answers Windows asks for: how many
contacts there are, and a touchpad's capabilities and certification.

| Call | What it builds |
|---|---|
| `Touchscreen(contacts, reportId)` | A touchscreen for 1 to 20 contacts, with position and size from 0 to 32767. Each contact can also hover, or be marked as a palm. Ten contacts make a 104-byte report |
| `Touchpad(contacts, widthMm, heightMm, reportId)` | A precision touchpad for 1 to 5 contacts, in the layout that [mac-precision-touchpad](https://github.com/imbushuo/mac-precision-touchpad) gives an Apple trackpad: positions from 0 to 4095 over the size in millimeters, a click, and Microsoft's sample certification |
| `Pen(reportId)` | Microsoft's sample pen: tip, barrel button, eraser, hover, X from 0 to 21240 and Y from 0 to 15980, pressure from 0 to 255, and tilt from -127 to 127 |

A profile with a descriptor of its own works the same way, whether you captured it from a
device or wrote it. The SDK finds the touchscreen, touchpad or pen in it. A contact has to
have what Windows requires: a tip switch, an identifier, X and Y, and a contact count in the
report.

`HMProfile.Touch` and `HMProfile.Pen` say what the descriptor has:

| Member | Meaning |
|---|---|
| `HMTouchLayout.IsTouchpad` | A touchpad, not a touchscreen |
| `ContactsPerReport`, `MaxContacts` | The contacts in one report, and the most in one submit |
| `MaxContactId` | The largest contact identifier |
| `X`, `Y`, `Width`, `Height`, `Pressure`, `Azimuth` | Each field's range, or null without the field |
| `Buttons` | A touchpad's buttons, the click first |
| `HasInRange` | Whether a contact, or the pen, can hover |
| `HMPenLayout.X`, `Y`, `Pressure`, `TiltX`, `TiltY`, `Twist`, `Buttons` | The pen's ranges, and its buttons and modes |

---

## Sending contacts

| Member | What it does |
|---|---|
| `SubmitTouch(ReadOnlySpan<HMTouchContact>, HMMouseButtons)` | Reports every contact that is down or hovering now, and a touchpad's buttons. A contact that the last submit had and this one lacks is lifted where it was. An empty list lifts them all |
| `SubmitPen(in HMPenState)` | Reports the pen: in range or not, the tip, buttons, position, pressure, tilt and twist |
| `TouchDeviceMode` | The mode Windows last set, or null before it sets one |

An `HMTouchContact` has `Id`, `X`, `Y`, `Hover`, `Palm`, `Width`, `Height`, `Pressure` and
`Azimuth`. An `HMPenState` has `InRange`, `Tip`, `Buttons` (`Barrel`, `Eraser`, `Invert`,
`SecondaryBarrel`), `X`, `Y`, `Pressure`, `TiltX`, `TiltY` and `Twist`. Positions are in the
descriptor's own range. A pen with its tip down is in range.

`SubmitTouch` throws `InvalidOperationException` on a profile without a touchscreen or
touchpad, and `ArgumentException` for more contacts than `MaxContacts`, the same identifier
twice, or one above `MaxContactId`. Nothing is sent in that case. `SubmitPen` throws
`InvalidOperationException` on a profile without a pen.

---

## How Windows reads them

Windows sets a touchscreen to Device Mode 2, and a touchpad to Input Mode 3 once its
capabilities and certification pass. That second step is what makes it a precision
touchpad. Both writes come as the device starts, and `TouchDeviceMode` keeps the value.

- More contacts than one report holds go out in several, the first with the whole count and all with one scan time, as Windows' hybrid mode expects.
- A contact can hover only when the descriptor has In Range. On one without it, such as the screen of the Dell XPS 13 9360, a hovering contact reads as lifted.
- On a Surface Pro, Windows listed a virtual pen and touchscreen as pointer devices. The pen moved the cursor within 16 ms of each submit, and a tap on the desktop moved it to the point of the tap.

---

## Every report arrives, and nothing stays down

Touch and pen reports are delivered as those of keyboards and mice are. The driver confirms
each one, and the SDK sends the next after that, at most one each millisecond.

If your program exits or ends on an unhandled exception with fingers down, HIDMaestro lifts each one
and lets go of a held touchpad button. On its own driver that holds when your program is killed too.
`Dispose` sends the same first. On the USB/IP driver it leaves the
device plugged in until 100 ms after the last report you sent, so Windows reads it.

An input report can have up to 1024 bytes, and so can the answer to a feature request. The
touchscreen of the Dell XPS 13 9360 sends 116, and a precision touchpad answers with a
257-byte certification. A driver from before 2.4.0 carries 80 bytes, so with one the SDK
refuses a longer report with `NotSupportedException` and sends nothing.

---

## What is tested

Battery scenario S116 packs the descriptors of real touchscreens, touchpads and pens, then
creates each kind on both drivers, reads the reports back through Windows, checks the modes
Windows sets, and ends a program with fingers down. On a computer someone is using it sends
hovering contacts only, with no tap and no click. The probe is
[`test/probes/digitizer_check`](https://github.com/hifihedgehog/HIDMaestro/tree/master/test/probes/digitizer_check).

---

*Last updated for HIDMaestro 2.4.5.*
