# Output passthrough

*How rumble, lights, trigger effects and force feedback travel from the game to your program, byte for byte.*

![A controller that shakes, with its outline drawn in light on both sides of it](/assets/tiles/rumble.jpg)

Everything a game sends to a virtual controller arrives in your program about 0.15 ms
later, on two events:

| Event | What it brings | Raised for |
|---|---|---|
| `OutputDecoded` | Named values, such as `leftMotor` or `lightbar` | Controllers whose profile describes their output |
| `OutputReceived` | The bytes as the game wrote them | Every controller |

Both run for a report that the profile describes. Use whichever suits you, or both.

---

## Named values

```csharp
controller.OutputDecoded += (sender, e) =>       // a DualShock 4
{
    // The flags say what the game set.
    if (!e.Fields.TryGetValue("validFlag0", out var value) || value is not byte flags)
        return;

    if ((flags & 0x01) != 0)
        Console.WriteLine($"rumble: low {e.Fields["leftMotor"]}, high {e.Fields["rightMotor"]}");
    if ((flags & 0x02) != 0 && e.Fields["lightbar"] is byte[] c)
        Console.WriteLine($"lightbar: #{c[0]:X2}{c[1]:X2}{c[2]:X2}");
};
```

| Controllers | Values |
|---|---|
| DualSense and DualSense Edge | `leftMotor`, `rightMotor`, `leftTriggerEffect`, `rightTriggerEffect`, `lightbar`, `playerIndicator`, `muteLed`, `ledBrightness`, the volumes, and the flags that say which of them the game set |
| DualShock 4 | `leftMotor`, `rightMotor`, `lightbar`, `flashOn`, `flashOff`, the volumes, and the flags |
| DualShock 3 | The two motors with their durations, and `ledBitmap` ([DualShock 3](dualshock-3.md#rumble-and-lights)) |
| Switch Pro, Switch 2 Pro and the Joy-Con charging grip | `leftMotor` and `rightMotor`, worked out from Nintendo's own vibration data |
| Joy-Con and the N64 controller | The one motor each has: `leftMotor` on a Joy-Con (L) and the N64 controller, `rightMotor` on a Joy-Con (R) |
| GameCube adapter | `port1.rumble` to `port4.rumble` |

`Fields` holds every value of the report, also the ones the game did not set. On the Sony
controllers the flags tell them apart. A report for the light bar alone has zeros for the
motors, so read each value only when its flag is there:

| Controllers | The motors are set | The light bar is set |
|---|---|---|
| DualSense and DualSense Edge | `validFlag0` has 0x01 or 0x02, or `validFlag2` has 0x04 | `validFlag1` has 0x04 |
| DualShock 4 | `validFlag0` has 0x01 | `validFlag0` has 0x02 |

On a DualSense, a report with none of the motor flags stops the rumble.

A value's type follows the type its profile declares:

| In the profile | In `Fields` |
|---|---|
| `uint8`, `uint8-rolling`, `packed-uint` | A whole number |
| `uint8-axis`, `uint8-trigger` | `float` |
| `rgb24` | `byte[3]`: red, green, blue |
| `bytes-passthrough` | `byte[]` |
| `button-mask` | `List<string>`, the names of the bits that are set |

`RawBytes` holds the whole report with its ID. `CrcValid` is false when the report has a
checksum that does not match, as Bluetooth reports of Sony controllers do when they are
damaged, and `CrcChecked` says whether there was one to compare.

A profile of your own gets the same event: describe the report under
`extendedOutputReport` ([Report formats](../profiles/report-formats.md#output-reports)).

---

## The bytes

```csharp
controller.OutputReceived += (sender, packet) =>
{
    var bytes = packet.Data.Span;
    switch (packet.Source, packet.ReportId)
    {
        case (HMOutputSource.XInput, 0) when (bytes[4] & 0x03) != 0x01:   // not the light alone
            HandleRumble(low: bytes[2], high: bytes[3]);
            break;
        case (HMOutputSource.HidOutput, 0x02):       // DualSense
            HandleDualSense(bytes);
            break;
    }
};
```

`Source` says how the game sent the packet:

| Source | Sent with | What `Data` holds |
|---|---|---|
| `XInput` | `XInputSetState`, and XInput's own call for the player light | Five bytes: controller, light, low motor, high motor, flags. Flag 0x02 sets the motors and 0x01 the light. With 0x01 alone the motors go on as they are, and their bytes are 0 |
| `HidOutput` | `HidD_SetOutputReport`, `WriteFile`, DirectInput's force feedback | The report after its ID, which is in `ReportId` |
| `HidFeature` | `HidD_SetFeature` | The same. DirectInput creates a force feedback effect this way |
| `HidFeatureRead` | `HidD_GetFeature` | Nothing. A game asked for the report in `ReportId`, and the profile answered it |

When a descriptor has no report IDs, `ReportId` is the report's first byte and `Data` the
rest.

### Which way rumble comes

| The game uses | Xbox 360 profiles | Other Xbox profiles | Everything else |
|---|---|---|---|
| XInput | `XInput` | `HidOutput` | |
| A browser, or Windows.Gaming.Input | `XInput` | `HidOutput` | `HidOutput` |
| DirectInput's force feedback | | | `HidOutput`, and `HidFeature` for a new effect ([Force feedback](force-feedback.md)) |

On the other Xbox profiles Windows' own driver takes the XInput call and turns it into a HID
report. Reports of the maker's own, such as a DualSense's lights or a wheel's rotation
range, arrive as `HidOutput` with their report ID.

---

## In your handler

Handlers run on the SDK's reader thread for that controller, not on your window's thread. The thread
runs at `ThreadPriority.Highest`, so that it gets its turn while a game keeps every processor busy.
Several events in a row are normal: the reader wakes for each packet and takes all that are
there.

`packet.Data` points into a buffer that the next packet reuses. Call `packet.Data.ToArray()`
before you hand it to another thread.

Return quickly. The driver holds the last 64 packets of up to 256 bytes, and a handler that
stalls while a game sends more loses the oldest. With DirectInput force feedback the game waits
for the handler instead, for 500 ms at most. Put the packet in a queue and do the slow part
elsewhere:

```csharp
controller.OutputReceived += (sender, packet) =>
{
    _queue.Enqueue((packet.Source, packet.ReportId, packet.Data.ToArray()));
    _signal.Set();
};
```

`packet.SeqNo` goes up by one with each packet, so a gap is a lost one:

```csharp
uint last = 0;
controller.OutputReceived += (sender, packet) =>
{
    if (last > 0 && packet.SeqNo > last + 1)
        Log($"{packet.SeqNo - last - 1} packets lost");
    last = packet.SeqNo;
};
```

An exception in a handler does not reach the reader. The SDK drops it, and the next handler
runs. Set `HIDMAESTRO_DIAG=1` to see it in the log.

---

## Passing it on to a real controller

`HMOutputEncoder.Encode` does the opposite of `OutputDecoded`. It takes named values and
returns the report a real controller of that profile expects, checksum included:

```csharp
var fields = new Dictionary<string, object>
{
    { "btTag",       (byte)0x02 },
    { "validFlag0",  (byte)0xFF },
    { "validFlag1",  (byte)0xF7 },
    { "rightMotor",  (byte)200 },
    { "leftMotor",   (byte)64 },
    { "lightbar",    new byte[] { 0xFF, 0x00, 0x80 } },
};
byte[] report = HMOutputEncoder.Encode(profile, fields);
// Write it to the real device.
```

A program that maps a DualSense over USB to one over Bluetooth can decode with one profile
and encode with the other. `HMController.EncodeOutput` does the same for a stream of
reports and advances the counter that Bluetooth reports carry. Both throw
`InvalidOperationException` for a profile that does not describe its output.

### A DualSense's trigger feedback

A DualSense reports how its triggers stand against their effects, in bytes 41, 42 and 47 of
its USB input report, counted from 0 after the report ID. Some games read them to learn that a
trigger is held against its effect, or that its weapon has fired. Since 2.4.4 the virtual
DualSense and DualSense Edge report this by themselves, over USB and over Bluetooth: HIDMaestro
keeps the last effect the game set on each trigger and works out where the pull of your state
stands in it. Your program does nothing for it. No source says where each of the ten zones of a
trigger begins, so HIDMaestro takes ten equal parts of the pull.

A program that builds the USB report itself and leaves these three bytes at 0 gets them filled in
the same way. To pass on what a real DualSense says instead, copy bytes 40 to 47 of its report into
yours and send that whole, sticks and buttons included, with `SubmitRawReport`. Bytes that are not 0
go out as you wrote them.

### What HIDMaestro leaves to you

It hands over what the game sent and stops there. Sending it to a real controller, mixing
several force feedback effects into one force, and turning a wheel's force into the rumble
of a gamepad are your program's part.
[PadForge](https://github.com/hifihedgehog/PadForge) does all three, and its source is open.

---

## Where this happens

The driver writes each packet to a ring of 64 places in shared memory and signals an event,
which wakes the SDK's reader. [Shared memory protocol](../reference/shared-memory-protocol.md)
has the layout, [UMDF2 driver internals](../reference/umdf2-driver-internals.md) and
[XUSB companion](../reference/xusb-companion.md) the requests that fill it, and
[What each API sees](../reference/cross-api-coverage.md#browsers) the way of a browser's vibration.

---

*Last updated for HIDMaestro 2.4.5.*
