# Keyboards and mice

*51 keyboards and 52 mice copied from real devices. Every report arrives, and nothing stays pressed when a program lets go.*

![A keyboard and a mouse on a dark desk, their left halves drawn in lines of light and their right halves solid](/assets/tiles/desk.jpg)

A profile can be a keyboard or a mouse. The catalog has 51 keyboards and 52 mice from 32
makers, each with the report descriptor of a real device, taken from public dumps. Windows
opens them with its own keyboard and mouse drivers, and Raw Input lists each one as its
kind. Scroll Lock pressed on a virtual keyboard turns Scroll Lock on, and a virtual mouse
moves the cursor.

```csharp
var g502 = ctx.GetProfile("logitech-g502-hero")!;
using var mouse = ctx.CreateController(g502, "myprogram:mouse-1");
mouse.SubmitMouse(new HMMouseState { X = 25, Y = -10, Buttons = HMMouseButtons.Left });
mouse.SubmitMouse(new HMMouseState());

using var keyboard = ctx.CreateController(ctx.GetProfile("keychron-q6")!);
keyboard.SubmitKeyboard(HMKeyModifiers.LeftShift, new[] { HMKey.A });
keyboard.SubmitKeyboard(HMKeyModifiers.None, ReadOnlySpan<HMKey>.Empty);
```

---

## Sending keys and movement

| Method | What it sends |
|---|---|
| `SubmitMouse(in HMMouseState)` | `Buttons`, the movement `X` and `Y`, `Wheel` and `Pan`. A movement larger than one report can hold goes out in as many as it takes |
| `SubmitKeyboard(HMKeyModifiers, ReadOnlySpan<HMKey>)` | The modifiers and every key that is down. A key the next call leaves out is released. More keys than the report holds send ErrorRollOver, as a real keyboard does |
| `SubmitConsumer(ReadOnlySpan<ushort>)` | Volume, media and other consumer keys, on a profile that has them |

Each method packs its input the way the profile's descriptor asks, with or without report
IDs, so a mouse that sends buttons and movement in separate reports gets both. A method
throws `InvalidOperationException` when the descriptor has no such part.

Create a keyboard or a mouse once and keep it for as long as your program needs one. A program
that makes one for each key press plugs a new device into Windows every time, and other
programs on the computer see each of them come and go.

---

## Every report arrives

A gamepad reports a state, so only the newest report matters. A mouse reports movement,
which adds up, and a keyboard reports presses and releases, which must all arrive. For these
devices the driver confirms each report once Windows has taken it, and the SDK sends the
next only after that, at most one each millisecond, the rate of a full-speed USB device.

A burst of 600 small movements lost nothing, and neither did four mice driven from four
threads at 250 reports a second each. With every processor core busy, four mice sending as
fast as the SDK allows delivered every report, in order, in 800 runs.

The wait for a confirmation ends after 200 ms. After three misses in a row the controller
stops waiting until one arrives again, so a device that Windows no longer reads does not
hold up your program. `DeliversEveryReport` says whether a controller works this way.

Windows merges mouse movements that follow one another into one `WM_INPUT` message, so a
program that counts messages sees fewer than you sent. The movement adds up to the same.

---

## Nothing stays pressed

If your program disposes a keyboard or a mouse, exits, or ends on an unhandled exception with a key
or a button down, HIDMaestro lets go of it first. Keys and buttons go up, movement stops, and an
absolute pointer stays where it was. This works on both drivers, and there is nothing to call for it.

On an unhandled exception HIDMaestro does this in a handler of its own, which it adds at your program's
first `InstallDriver` or create. A handler you added before that runs first. While it waits, for example
for a message box, a held key stays down and every controller keeps its last input. Dispose the context in
it before it waits, or submit a state with nothing pressed.

On the USB/IP driver `Dispose` leaves the device plugged in until 100 ms after the last input you
sent, so Windows reads the release before the device goes. A device at rest that long goes at once.
When the device's connection drops there, a key you let go of meanwhile goes up once the device is back.
If you dispose the controller before that, `Dispose` waits up to two seconds for the device.

When your program is killed, no code in it runs any more. HIDMaestro's own driver runs outside your
program and lets go of the keys all the same. A keyboard on the USB/IP driver lives in your program and
goes with it, like a real keyboard whose cable is pulled: the key stops repeating, and Windows counts it
as down until it is pressed and released again. `ReleasesOnConsumerExit` is true on HIDMaestro's own
driver and false on the USB/IP driver.

HIDMaestro keeps no process beside your program on either driver.

What a killed program leaves behind is removed by the next HIDMaestro program that starts, or by
`RemoveAllVirtualControllers`.

---

## Buttons, pointers and lights

### More than five buttons

Raw Input's `RAWMOUSE` has five buttons. A mouse built with
`HidDescriptorBuilder.VendorButtons` gets a second collection, and `SubmitMouse` sends
buttons six and up there. Raw Input lists it as a HID device of its own.

### Absolute pointers

`HidDescriptorBuilder.Mouse(absolute: true)` builds a pointer that
takes positions from 0 to 32767. Raw Input marks it `MOUSE_MOVE_ABSOLUTE` and scales it to
65535.

### Keyboard lights

`KeyboardLedsChanged` raises the state of Num Lock, Caps Lock, Scroll
Lock, Compose and Kana each time Windows sends it, and `KeyboardLeds` holds the latest.
Windows sends the first one while `CreateController` still runs, before you can attach a
handler, so attach the handler and then read the property.

---

## What Windows sees

Every keyboard and mouse sits in a device container of its own, as a separate USB one does.
Windows then does not take a mouse for a built-in one
([issue #81](https://github.com/hifihedgehog/HIDMaestro/issues/81)). Mice and keyboards with a
mouse part have had their own container since 2.4.3, the other keyboards since 2.4.4.

The path of a USB keyboard or mouse starts with `HID\VID_vvvv&PID_pppp`, as a real one's does.
Four mice with the same IDs are four Raw Input devices, and an identity key brings each one back
at the same path. Before that the path started with `HID\HIDCLASS`, so a program that stored it
sees a new device once.

A profile has one interface of the real device. The others, among them those that the maker's
setup program talks to, are not emulated. Keyboards and mice get no `joy.cpl` name.

---

## Building one in code

`HidDescriptorBuilder` has a starting point for each kind:

| Call | Builds |
|---|---|
| `Mouse(buttons = 5, absolute = false, wheel = true, pan = true, reportId = 0)` | A 16-bit mouse, or an absolute pointer |
| `Keyboard(keys = 6, leds = true, reportId = 0)` | The boot keyboard layout |
| `KeyboardNkro(leds = true, reportId = 0)` | A keyboard with a bit for every key |
| `ConsumerControl(slots = 1, reportId = 0)` | Volume and media keys |
| `VendorButtons(count, reportId)` | The second collection, for buttons six and up |

---

## What is tested

Battery scenario S69 needs no device. It checks each starting point, compares the packed
reports with bytes worked out by hand, and packs and reads back every keyboard and mouse of
the catalog.

S70 runs through Raw Input. Every keyboard and mouse of the catalog starts, arrives as its
kind and confirms its reports. Four mice with the same IDs keep their paths. A program that
exits or ends on an exception with a key held leaves nothing pressed, and neither does one killed on
HIDMaestro's own driver. A left click sent
100 ms after a typed K or Space, or while K is held, arrives. The probes are
[`kbm_offline_check`](https://github.com/hifihedgehog/HIDMaestro/tree/master/test/probes/kbm_offline_check)
and [`kbm_live_check`](https://github.com/hifihedgehog/HIDMaestro/tree/master/test/probes/kbm_live_check).

---

*Last updated for HIDMaestro 2.4.4.*
