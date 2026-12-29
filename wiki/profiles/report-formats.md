# Report formats

*Some devices need more than a list of controls: bytes the descriptor leaves open, several report formats, or commands to answer. This page explains how a profile describes them.*

## Which devices need this

For most devices the descriptor says where each stick and button sits in the report, and the SDK
places your values by it. Such a profile needs nothing from this page.

| A device that | has in its profile |
|---|---|
| sends bytes its descriptor calls vendor data, such as motion or touch | [`extendedReport`](#a-report-byte-by-byte) |
| takes rumble, lights or trigger effects in a format of its own | [`extendedOutputReport`](#output-reports) |
| puts several controllers in one report | [`ports`](#several-controllers-in-one-report) |
| keeps sending while nothing moves | [`stream`](#repeating-at-rest) |
| has more than one report format, or counters and timers in its reports | [`stateBlock` and `inputReports`](#reports-the-device-builds-itself) |
| waits for commands and replies to them | [`protocol`](#commands-and-replies) |
| answers when a program reads a feature report | [`featureStubs`](#answers-to-feature-requests) |
| has several USB interfaces or sound | [`usbConfiguration`](#whole-usb-devices) |

All of it is data. The SDK has no code for a single device, so a profile of your own can use
everything the catalog uses. [Check the file](profile-system.md#checking-a-profile-before-you-ship-it)
as you go: a mistake is refused with its place in the JSON.

---

## A report byte by byte

`extendedReport` lists the fields of an input report. Over Bluetooth, a DualSense sends 78 bytes
that its descriptor calls vendor data. This is part of its profile:

```json
"extendedReport": {
  "reportId": "0x31",
  "size": 78,
  "armOn": [ { "type": "featureRead", "reportId": "0x05" } ],
  "fields": [
    { "byte": 1, "type": "uint8-rolling", "semantic": "btSeqTag", "initial": 0 },
    { "byte": 2, "type": "uint8-axis", "semantic": "leftStickX", "center": 128 },
    { "byte": 3, "type": "uint8-axis", "semantic": "leftStickY", "center": 128 },
    { "byte": 6, "type": "uint8-trigger", "semantic": "leftTrigger" },
    { "byte": 9, "bits": "0-3", "type": "hat-octant", "semantic": "hat",
      "neutralValue": 8 },
    { "byte": 9, "bits": "4-7", "type": "button-mask",
      "buttons": ["X", "A", "B", "Y"] },
    { "byte": 17, "type": "int16-le", "semantic": "gyroPitch" },
    { "bytes": "74-77", "type": "crc32-le",
      "scope": { "prefix": [161, 49], "from": 1, "to": 73 } }
  ]
}
```

- `size` counts the whole report, and byte 0 is the report ID.
- `byte` is the place of a field, `bytes` a range such as `"74-77"`, and `bits` a range inside one
  byte. Bit 0 is the lowest.
- `semantic` is the value of `HMGamepadState` that goes there.
- Bytes that no field covers are zero.

The descriptor has to declare an input report with this ID and this length, byte 0 included.
Windows hands a program only the reports the descriptor declares. A controller whose report has
another ID, or one byte more or less, appears and never moves. Since 2.4.4 the load lists such a
profile in [`ProfileLoadIssues`](profile-system.md#loading-profiles), with the place in the file.

### What a field holds

| Value | `type` | `semantic` |
|---|---|---|
| A stick axis | `uint8-axis`, `int16-axis` | `leftStickX`, `leftStickY`, `rightStickX`, `rightStickY` |
| Both axes of a stick, 12 bits each, in three bytes | `stick12-pair` | `leftStick`, `rightStick` |
| A trigger | `uint8-trigger`, `uint16-trigger` | `leftTrigger`, `rightTrigger` |
| Buttons, one bit each | `button-mask` | None. `buttons` names the button of each bit |
| The d-pad as a hat | `hat-octant` | `hat` |
| How hard a button is pressed | `uint8-pressure` | `pressureA`, `pressureDpadUp`, `pressureLeftBumper` and so on |
| Motion in g and degrees a second | `int16-le` with `scale` | `accelGX` to `accelGZ`, `gyroDpsX` to `gyroDpsZ` |
| Motion as the raw number your program sends | `int16-le`, `uint10-be` | `accelX` to `accelZ`, `gyroPitch`, `gyroYaw`, `gyroRoll` |
| A finger on a touchpad, in Sony's four bytes | `touchpad-finger` | `touchpadFinger0`, `touchpadFinger1` |
| A finger on a Steam trackpad | `int16-pad`, `int16-pad-or-stick` | `leftPadX`, `leftPadY`, `rightPadX`, `rightPadY` |
| Its pressure | `uint16-pressure` | `leftPadPressure`, `rightPadPressure` |
| Battery level | `uint8-battery`, `uint8-level-map` | `batteryLevel` |
| Status bits | `bitfield` | None. `buttons` names them: `batteryCharging`, `batteryFull`, `micMuted`, `headphonesConnected`, `cableConnected` |
| The time of the motion sample | `uint16-le`, `uint32-le` | `sensorTimestamp` |
| A counter that goes up with every report | `uint8-rolling`, `uint32-rolling` | Any name. Two fields with one name share a counter |
| What the effect a game put on a trigger does at the present pull, in four bits | `trigger-effect` | `leftTriggerStatus`, `rightTriggerStatus`, `leftTriggerEffect`, `rightTriggerEffect`. It takes them from the output report's [`triggerEffects`](#output-reports) |
| A byte that never changes | `uint8` with `initial` | None |
| A checksum | `crc32-le` | None |

In a `button-mask`, the names are those of `HMButton`, or `"#5"` for its bit 5. `"_"` leaves a bit
out. `DPAD_UP`, `DPAD_DOWN`, `DPAD_LEFT` and `DPAD_RIGHT` are the d-pad, `LT_DIGITAL` and
`RT_DIGITAL` the buttons that go down with a trigger, and `LEFTPAD_TOUCH` and `RIGHTPAD_TOUCH` a
finger on a trackpad.

### How a value becomes a number

| Key | For | Meaning |
|---|---|---|
| `min`, `max` | Sticks, triggers, pressure | The numbers at both ends. Without them a field uses its whole range |
| `center` | `uint8-axis`, `int16-le`, `uint10-be` | The number at rest |
| `invert` | Sticks and triggers | The number grows the other way. The SDK's sticks run from left to right and from top to bottom |
| `scale` | `int16-le` | Counts for one g or one degree a second, as a number or a fraction such as `[13371, 936]` |
| `negate`, `repeat` | With `scale` | The other direction, and `[count, distance]` for a report with several samples |
| `dpad: "resolved"` | `button-mask`, `hat-octant` | Reads the d-pad from every form your program can send it in |
| `triggerThreshold` | `button-mask` | How far a trigger moves before its button goes down: `{ "max": 32767, "at": 29490 }` |
| `levels`, `chargingValue`, `fullValue` | `uint8-level-map` | The byte for each of the eleven battery levels, while charging, and when full |
| `clock: "accumulate"`, `divisor`, `holdWhile` | `sensorTimestamp` | A device clock that goes on by itself, its unit, and when it stands still |

A `uint16-trigger` and a `uint16-pressure` need their `max`, and an `int16-axis` for a Y axis needs
its `invert`. Real devices differ there, so the profile has to say.

The SDK rounds to the nearest number, and a value halfway goes to the even one. A program that
read 200 from a real controller and passes on 200 / 255 gets 200 in the report again. A value that
is not a number becomes the field's rest position.

### Checksums

`crc32-le` is the CRC-32 that Sony's controllers use over Bluetooth. `scope` gives the bytes it
covers. `prefix` holds bytes that count without being in the report. For Sony that is `0xA1` for an
input report, `0xA2` for an output report and `0x53` for a feature report, and then the report ID.

### When the layout starts

With `"alwaysArmed": true` the device sends this report from its first frame. Most profiles do.

A Sony controller on Bluetooth starts with a short report and changes to the long one after a
program has read one of its feature reports. `armOn` lists what makes the change: `featureRead`,
`featureWrite` or `outputWrite`, each with a report ID. Until then the SDK fills the first report of
the descriptor. After the change the long report stays for the life of the controller.

A profile needs one of the two keys. Without them the layout is never used.

### When a report goes out

A report goes out when your program sends a state. That is `"send": "submit"`, the default.

Some devices report on a clock of their own. With `"send": "clock"` and `idleFrameIntervalMs`, one
report goes out in each period and carries your latest state. The Steam Deck and the Steam
Controller of 2026 do this every 4 ms, the Steam Controller of 2015 every 9 ms.

---

## Output reports

`extendedOutputReport` has the same form for what a game sends. Each field turns up in
[`OutputDecoded`](../sdk/output-passthrough.md#named-values) under its `semantic`, which can be any
name you like, and `HMOutputEncoder` builds such a report from the same names. This is part of the
DualSense's report over USB:

```json
"extendedOutputReport": {
  "reportId": "0x02",
  "size": 48,
  "fields": [
    { "byte": 3, "type": "uint8", "semantic": "rightMotor" },
    { "byte": 4, "type": "uint8", "semantic": "leftMotor" },
    { "bytes": "11-21", "type": "bytes-passthrough", "semantic": "rightTriggerEffect" },
    { "bytes": "45-47", "type": "rgb24", "semantic": "lightbar" }
  ]
}
```

An output field can be `uint8`, `uint8-rolling`, `uint8-axis`, `uint8-trigger`, `hat-octant`,
`button-mask`, `rgb24`, `bytes-passthrough` or `packed-uint`, which gathers bits from several places
into one number. The report can end with a `crc32-le`.

Programs do not always write a report in the same form. SDL 2 and SDL 3 place the DualSense's
Bluetooth output one byte apart. `framings` describes the second form by a rule on a byte that
tells them apart, and `packets` describes reports that carry this one as a part. Both are in
[`dualsense-bt.json`](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense-bt.json).

`triggerEffects` describes the effects a game can put on the triggers, for a controller that reports
back what they do. `left` and `right` name the field with the trigger's block and the bit that makes it
count, `zonesAt` and `zoneStarts` say which part of the pull each zone covers, and `modes` lists each
effect with the number the controller reports for it.
[`dualsense.json`](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense.json)
has one.

---

## Several controllers in one report

An adapter with several sockets sends all its controllers in one report, one block of bytes for
each. `extendedReport.ports` describes the block once. This is the Wii U GameCube adapter:

```json
"extendedReport": {
  "reportId": "0x21", "size": 37, "alwaysArmed": true, "fields": [],
  "ports": {
    "count": 4, "offset": 1, "stride": 9,
    "status": {
      "byte": 0,
      "connections": [
        { "name": "empty", "value": "0x00" },
        { "name": "wired", "value": "0x10" },
        { "name": "wireless", "value": "0x22" }
      ],
      "flags": [ { "name": "rumblePower", "value": "0x04", "default": true } ]
    },
    "data": "1-8",
    "snapshots": [ { "name": "origin", "on": "connect" } ],
    "fields": [
      { "byte": 1, "type": "button-mask", "buttons": ["A", "B", "X", "Y"] },
      { "byte": 3, "type": "uint8-axis", "semantic": "leftStickX" },
      { "byte": 4, "type": "uint8-axis", "semantic": "leftStickY", "invert": true }
    ]
  }
}
```

| Key | Meaning |
|---|---|
| `count`, `offset`, `stride` | How many blocks there are, where the first starts, and how far apart they are |
| `status` | The byte that says what is plugged in. The first of the `connections` is the empty port, the second the default. `flags` are bits that every port shows |
| `data` | The bytes of a block that are zero while its port is empty |
| `snapshots` | A copy of the block from the moment something is plugged in, for a reply to a command |
| `fields` | The fields of one block, counted from its start |

`extendedOutputReport.ports` describes an output report in the same way. Your program works with
[`controller.Ports`](../sdk/gamecube-adapter.md#ports).

---

## Repeating at rest

A real DualSense sends a report every few milliseconds while it lies on the table. `stream` does the
same: when your program has sent nothing for one period, the last state goes out again.

```json
"stream": { "periodMs": 1.25, "timestamps": "advance" }
```

| Key | Meaning |
|---|---|
| `periodMs` | The period, with fractions |
| `timestamps` | `"hold"`, the default, repeats the last sensor timestamp. `"advance"` moves it on by the time that has passed, as Sony's controllers do |
| `periodRegister` | A register of the [protocol](#commands-and-replies) through which the host sets the period |
| `while` | The [condition](#conditions) under which the device repeats |

| Profiles | Period |
|---|---|
| DualSense Edge on USB | 1 ms |
| DualSense family on Bluetooth | 1.25 ms |
| DualSense and DualShock 4 on USB, Steam Deck | 4 ms |
| OpenFFBoard | 101 ms |
| Five Thrustmaster wheels | 250 ms |

---

## Reports the device builds itself

Some devices have several report formats and change between them on a command, or number their
reports with a timer. Such a profile splits the work in two. `stateBlock` lists where your state is
kept, with the same fields as `extendedReport`. `inputReports` says how each report is built from it.

This is the main report of the Switch Pro Controller:

```json
"inputReports": [
  { "name": "full", "reportId": "0x30", "size": 49,
    "while": "protocolSeen && inputMode in 30,31",
    "send": "clock",
    "program": [
      { "const": { "0": "30", "2": "91", "12": "B0" } },
      { "counter": "timer", "at": 1, "width": 8 },
      { "copy": "2-10", "to": 3 },
      { "when": "imu", "ops": [ { "copy": "12-47", "to": 13 } ] }
    ] }
]
```

Byte 0 is the report ID, and byte 1 comes from a timer. Buttons and sticks are copied from the state
block, and motion only after a game has turned the sensor on.

`send` is `"clock"`, the default, for the device's own period, `"change"` for a report that goes out
when its bytes change, or `"submit"` for one with each state you send.

| Step | Effect |
|---|---|
| `const` | Fixed bytes, each at its place |
| `copy`, `swap16` | A range of bytes, as it is or with the two bytes of each word swapped |
| `bits` | Single bits, each from its place to its place |
| `field` | A number, moved and scaled into another range |
| `pack12` | Two 16-bit numbers as 12-bit numbers in three bytes |
| `lookup` | A group of bits through a table, such as four d-pad bits to a hat |
| `hat8` | A stick as a hat with eight directions |
| `xor` | Bytes with chosen bits flipped |
| `counter` | A counter of the protocol |
| `when` | The steps inside it, only while a condition holds |

`liveFeatureReports` builds a feature report from the current state with the same steps.

`SubmitState` works as with any other profile. `SubmitRawReport` takes the state block itself on such
a device, at its exact size. `HMProfile.BuildsItsOwnReports` tells you which kind a profile is.

The SDK is built with a compiled function for each program of the catalog. Yours runs on an
interpreter that gives the same bytes, in under 30 nanoseconds a report on a Lenovo Legion Pro 7.
The [design note](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/design/data-driven-devices.md)
has the exact rules of every step.

---

## Commands and replies

A Switch Pro Controller sends its full report only after the console has asked for it. `protocol`
holds what such a device remembers, which commands it knows, and what it replies. This rule answers
a read of its memory, where the stick calibration is:

```json
"protocol": {
  "state": [
    { "name": "protocolSeen" },
    { "name": "inputMode", "bits": 8, "initial": "0x30" }
  ],
  "counters": [ { "name": "timer", "bits": 8, "on": "frame" } ],
  "memory": [
    { "name": "spi", "size": "0x100000000", "fill": "FF",
      "segments": [
        { "at": "0x603D", "hex": "000660000880000660000880000660000660" }
      ] }
  ],
  "input": { "clock": { "periodMs": 15, "origin": "attach" } },
  "commands": {
    "source": "outputReport",
    "replyPrefix": [ { "hex": "21" }, { "counter": "timer" }, { "hex": "91" },
                     { "input": "full", "bytes": "3-11" }, { "hex": "B0" } ],
    "rules": [
      { "match": "01 .. .. .. .. .. .. .. .. .. 10", "minLength": 16,
        "set": { "protocolSeen": 1 },
        "reply": [
          { "hex": "90" }, { "echo": "10" }, { "echo": "11-15" },
          { "memory": "spi", "address": { "le32": 11 },
            "length": { "byte": 15, "max": 29 } }
        ],
        "replyLength": 49 }
    ]
  },
  "replies": { "channel": "input", "pending": 4, "overflow": "dropOldest" }
}
```

The device tries the rules in order, and the first that matches applies. `..` in `match` stands for
any byte. A command that no rule matches is ignored.

| Key | Meaning |
|---|---|
| `state` | The registers: what the device remembers, 1 to 32 bits each |
| `counters` | Numbers that go up with a report, a frame, a read or the time |
| `memory` | Memory that a reply reads from and a rule can write to |
| `input` | The clock on which reports go out, and the condition for it |
| `commands` | Where commands arrive, a common start for all replies, and the rules |
| `replies` | How replies go out, how many can wait, and which is dropped when more come |
| `decoders` | Commands that arrive as named values in `OutputDecoded`, such as rumble |
| `orientation` | A rotation the device works out from its motion sensor, for the Switch 2 Pro |
| `log` | How many commands the device keeps for `controller.DeviceProtocol` to read |

A rule can set registers (`set`), store a byte of the command (`store`), write into memory (`write`)
and queue a `reply`. A reply is made of parts: fixed bytes (`hex`), bytes of the command (`echo`), a
register, a counter, memory, or part of a report (`input`).

### Conditions

A condition tests registers. `imu` is true when the register is not 0, and `!imu` when it is.
`inputMode==3F` compares, `inputMode in 30,31` allows several values, and `features&0x04` tests bits.
`&&` and `||` join tests, without parentheses. `["polling", "!stalled"]` means that both must hold.

### On the USB/IP driver

The same protocol runs on both drivers. A USB device can do more, so these keys work on the USB/IP
driver alone:

| Key | Meaning |
|---|---|
| `endpoint` | The endpoint for reports, commands or replies |
| `setReport` | Takes a `SET_REPORT` request as a command too |
| `halt` | The condition under which the device stops answering, until its port is reset |
| `setProtocol`, `getStatus`, `getReport` | How it answers these USB requests |

Reports and replies go out in the rhythm in which a real host asks for them. That rhythm comes from
the interval in the endpoint's descriptor: at full speed 1, 2, 4, 8, 16 or 32 ms.
`controller.DeviceProtocol.HostPollInterval` plays a host that asks more often.

---

## Answers to feature requests

`featureStubs` holds what the device answers when a program reads a feature report. Steam asks a
Steam Controller for its data this way before it accepts it: it writes a message, then reads the
answer.

```json
"featureStubs": {
  "reports": [
    { "id": "0x01",
      "message": { "onReport": "0x01", "at": 1, "value": "AE" },
      "param": { "at": 3, "value": "01" },
      "size": 64,
      "data": "01ae140146584139393630323030303031",
      "patch": [
        { "at": 4, "length": 13, "encoding": "ascii", "source": "instanceSerial" }
      ],
      "replyHead": "requestReportId" }
  ]
}
```

| Key | Meaning |
|---|---|
| `id`, `size`, `data` | The report that is read, its length and its bytes. The rest is zero |
| `message`, `param` | Answers only after a write with these bytes |
| `patch` | Bytes that differ for each controller, such as a serial number |
| `replyHead` | `"requestReportId"` puts the report ID in front |
| `echo` | Answers with the bytes that were written |
| `pages` | Several answers, one for each read. After a `message` the last one repeats. Without one the first follows the last, as on a PlayStation Move |
| `sizes`, `minLength` | The lengths the answer comes in, and the shortest request it accepts |
| `crc32` | Ends the answer with a checksum |
| `notify` | Tells your program about the read, through `OutputReceived` |

A `patch` takes its value from `index`, `serial`, `instanceSerial` or an entry in `valueSources`. An
entry there names a file and a key, such as the firmware date that Steam keeps for the Steam
Controller of 2026. Only the USB/IP driver can read such a file.

A profile can have 64 answers of up to 64 bytes. A report without an answer fails, as it does on a
real device.

### The pool of a force feedback device

An entry for the PID Pool report says how many [force feedback](../sdk/force-feedback.md) effects the
device holds, since 2.4.5. HIDMaestro publishes it as the pool when it creates the controller, and
`PublishPidPool` can replace it later. `sidewinder-force-feedback-2` has the answer of the real stick:

```json
"featureStubs": {
  "reports": [
    { "id": "0x13", "size": 5, "data": "1346050F03" }
  ]
}
```

The 5 bytes are the report ID, the RAM size with its low byte first, here 1,350, the number of effects,
here 15, and two flags: 1 when the device manages the pool, and 2 when effects can share their
parameters. The RAM size is 32,767 at most. The number of effects is 40 at most, and no more than the
descriptor's block load report can count. The entry takes `id`, `size`, `data` and `comment` alone.
Without one, the pool has 40 effects in 32,767 bytes. The other force feedback reports take no entry,
because the driver answers them.

---

## Whole USB devices

`usbConfiguration` describes the USB device itself. The USB/IP driver works without it: it builds one
HID interface from the profile's descriptor and IDs. Use the block in two cases.

When a value of the real device matters, name only that value:

```json
"usbConfiguration": {
  "busSpeed": "full",
  "maxPowerMilliamps": 500,
  "inEndpoint": { "address": "0x81", "maxPacketSize": 64, "interval": 4 },
  "outEndpoint": null
}
```

When the device has more than one interface, give all of it, as read from the real one, and add
`"backend": "usbip"`:

| Key | Meaning |
|---|---|
| `deviceDescriptor`, `configurationDescriptor` | The real descriptors as hex, sent byte for byte |
| `otherSpeedConfigurationDescriptor` | The second configuration of a device that knows two speeds |
| `busSpeed` | `"low"`, `"full"` or `"high"`, the default |
| `interfaces` | Every interface with its settings and endpoints. `function` says what it is: `hid`, `audioControl`, `audioStreamingOut`, `audioStreamingIn`, `vendor`, `xusb` or `gip` |
| `audioControls` | The range of each volume control, as the real device reports it |
| `microsoftOs` | The answers by which Windows gives an interface its WinUSB driver without an installer |
| `winUsb` | The interface ID for a WinUSB binding on request, as [Dolphin](../sdk/gamecube-adapter.md#dolphin-slippi-and-sdl) needs it |
| `sharedSerial` | `true` when every unit of the device has the same serial number |

The first interface with the function `hid` uses the profile's `descriptor`. A second one has a
`reportDescriptor` of its own. A device with the function `xusb` or `gip` has no HID interface and
no `descriptor`, because it speaks Microsoft's own format for Xbox controllers. The SDK compares `interfaces` with the descriptors and refuses a
profile in which they differ.
[`dualsense-composite.json`](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/sony/dualsense-composite.json)
is an example with four interfaces and sound.

---

## Device models

Many profiles behave alike: every DualSense answers the same requests. Such behavior is a device
model, and a profile takes it by name:

```json
"deviceModelFrom": "sony-dualsense"
```

A model has three parts, and a profile can bring its own for each:

| Part | Keys |
|---|---|
| Answers | `featureStubs`, `valueSources` |
| Protocol | `protocol`, `stateBlock`, `inputReports`, `liveFeatureReports` |
| XInput | `xinput`, `driverMode`, `driverPid` |

For each part the SDK looks in this order and takes the first it finds, whole:

1. The profile's own keys.
2. The model in `deviceModelFrom`. That is a file in `profiles/models`, a model in the `models`
   folder beside your own profiles, or another profile.
3. The model that belongs to the profile's IDs.
4. No model.

The third step is for a profile you extract or build yourself. A Sony vendor ID gets Sony's answers
by product and connection. `057E:2009` gets the Switch Pro's protocol, a profile with
`sixaxisCompatible` that of the DualShock 3, and a Microsoft vendor ID with "xbox" in the name an
XInput slot. The list is
[`identity-defaults.json`](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/models/identity-defaults.json).
`"deviceModel": "none"` turns it off.

```csharp
foreach (var (part, source) in profile.DeviceModelSource)
    Console.WriteLine($"{part}: {source}");            // answers: named:sony-dualsense
```

The parts are called `answers`, `protocol` and `presentation` there, and a source is `own`,
`named:`, `identity:` or `none`. When a model does not fit the profile,
`profile.DeviceModelProblem` says why.

A `models` folder beside your profiles can hold models and an `identity-defaults.json` of your own.
They need no build of the SDK.

---

*Last updated for HIDMaestro 2.4.5.*
