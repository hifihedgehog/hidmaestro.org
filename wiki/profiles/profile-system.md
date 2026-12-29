# Profile system

*Every device HIDMaestro can be is a JSON file. This page explains each field, how a file is checked, and how it becomes a device.*

## A profile, line by line

This is the wired Xbox 360 controller, with its descriptor cut short:

```json
{
  "id": "xbox-360-wired",
  "name": "Xbox 360 Controller (Wired)",
  "vendor": "Microsoft",
  "vid": "0x045E",
  "pid": "0x028E",
  "productString": "Controller (XBOX 360 For Windows)",
  "manufacturerString": "©Microsoft Corporation",
  "type": "gamepad",
  "connection": "usb",
  "xinput": { "via": "xusbCompanion" },
  "descriptor": "05010905a101a10009300931150026ffff350046ffff9502...",
  "inputReportSize": 18,
  "deviceDescription": "Xbox 360 Controller for Windows",
  "joystickName": "Controller (XBOX 360 For Windows)",
  "triggerMode": "combined"
}
```

- `vid`, `pid` and `productString` are the identity. Games, Steam and SDL recognize the
  controller by them.
- `descriptor` is the list of its controls: two sticks, one axis for both triggers together,
  one axis for each trigger alone, ten buttons and a hat. A game that reads DirectInput gets the
  two triggers on one axis, as it does with the real controller.
  [What each API sees](../reference/cross-api-coverage.md#the-triggers-of-an-xbox-controller) says
  who reads the other two.
- `xinput` gives it an XInput slot.
- `inputReportSize` is the length of its report, 18 bytes. There is no report ID, so none is
  counted.
- `deviceDescription` and `joystickName` are its names in Device Manager and in `joy.cpl`.

A field that is missing takes its default. There is no `buttonMap` here, so `HMButton.A` is the
descriptor's first button, B its second, and so on.

---

## Fields every profile has

| Field | Meaning |
|---|---|
| `id` | The name you pass to `GetProfile`, such as `xbox-360-wired`. Upper and lower case are the same |
| `name` | The name for people, for a list in your program |
| `vendor` | The maker |
| `vid`, `pid` | The USB vendor and product ID, as `"0x045E"` |
| `productString` | The name the device gives itself. Copy the real one exactly |
| `type` | `gamepad`, `wheel`, `pedals`, `joystick`, `flightstick`, `hotas`, `arcadestick`, `keyboard`, `mouse` or `other` |
| `connection` | `usb`, `bluetooth` or `wireless-adapter` |

A `keyboard` or `mouse` profile delivers every report in order, where a controller sends its
latest state. It has [its own calls](../sdk/keyboards-and-mice.md) and no entry in `joy.cpl`.

---

## Optional fields

### Names

| Field | Meaning | Without it |
|---|---|---|
| `manufacturerString` | The maker's name as the device gives it | `vendor` |
| `deviceDescription` | The name in Device Manager | `productString` |
| `joystickName` | The name in `joy.cpl` and in DirectInput games. The SDK writes it while the controller lives and puts the old one back afterward | `deviceDescription` |
| `hidDeviceDescription` | The name of the HID device in Device Manager, which `Windows.Gaming.Input` reports on the UMDF2 driver | Windows' own name for it, "HID-compliant game controller" for a game pad |
| `replacesJoystickNames` | Names that earlier HIDMaestro versions left in Windows for these IDs. A create clears exactly these | Nothing is cleared |

### Controls

| Field | Meaning |
|---|---|
| `descriptor` | The HID report descriptor as hex. A profile without one carries a device's names and IDs and cannot be created |
| `nativeDescriptor` | The real device's descriptor, kept as a record where the profile's differs. Nothing reads it |
| `buttonMap` | For each `HMButton` in order, the number of the descriptor's button. -1 leaves the button out. Sony's profiles use it to put A on Cross |
| `axisMap` | Which stick or trigger an axis is, where the SDK's reading of the descriptor is wrong: `{ "0x32": "rightStickX" }`. A key up to `0xFF` is a usage of the Generic Desktop page, and since 2.4.4 a longer one carries its page: `0x02BB` is the Simulation page's Throttle |
| `triggerButtons` | The numbers of the two buttons that go down when a trigger moves, as on a DualShock 4 |
| `triggerMode` | `combined` when both triggers move one axis, as on an Xbox 360 controller. It rests at its center. The trigger whose axis it is moves it up, the left one unless `axisMap` says otherwise, and the other moves it down. `separate` when each has its own |
| `layout` | What the device looks like: its sticks, triggers, buttons, pedals and haptics by role, for a mapping window. `HMProfile.Layout` reads it |
| `sdlMapping` | A mapping line for SDL, for a gamepad SDL has no entry for |

### Reports

| Field | Meaning |
|---|---|
| `inputReportSize` | The length of the input report in bytes, with the report ID. Leave it out and the SDK takes it from the descriptor |
| `dataReportId` | The input report your data goes out in, where the SDK would pick the wrong one ([below](#the-report-a-data-frame-fills)) |
| `axisCenters` | The value an axis has at rest, where that is not the middle of its range: `{ "X": 127 }` |
| `axesThatCountDown` | The pedals and throttles whose real device sends the high end while they are released: `["Z", "Rz", "Y"]`. A program writes 0 for released all the same (since 2.4.4) |
| `vendorBytes` | Bytes the descriptor leaves to the vendor, each a constant, `{ "byte": 8, "value": 128 }`, or the value of an axis, `{ "byte": 45, "bits": 16, "axis": "Rx", "values": [65535, 0] }`, given at 0 and at 1. The report ID counts as byte 0 (since 2.4.4) |
| `inputDefaults` | Bytes that are the same in every report, each with its place and value |
| `extendedReport`, `extendedOutputReport` | The layout of a report the descriptor does not explain ([Report formats](report-formats.md)) |
| `stateBlock`, `inputReports`, `liveFeatureReports` | Reports a device builds from its own state ([Report formats](report-formats.md#reports-the-device-builds-itself)) |
| `stream` | How often the device repeats its last report at rest ([Report formats](report-formats.md#repeating-at-rest)) |

### XInput

| Field | Meaning |
|---|---|
| `xinput` | How the controller reaches XInput, and what it says about itself there |
| `driverMode` | `"xinputhid"` is a second way to write `"xinput": { "via": "xinputhid" }` |
| `driverPid` | The product ID Windows' Xbox driver binds to, where it differs from the controller's |
| `gip` | What a wired Xbox controller is on the USB/IP driver |
| `bluetoothHid` | The HID device that a Bluetooth Xbox controller is, with the descriptor it has over the air. With `"backend": "usbip"` in the block it counts on the USB/IP driver alone. HIDMaestro's own driver then uses the profile's own `descriptor` and maps, and XInput reads the controller through them, as a wired one, when they have [the layout it reads](custom-profiles.md#a-copy-of-an-xbox-controller) (since 2.4.4) |

The `xinput` block takes these keys:

| Key | Values |
|---|---|
| `via` | `"xusbCompanion"`, the way of the Xbox 360 controller, for any profile. `"xinputhid"`, Windows' driver for Xbox One and newer, for the IDs that driver knows. That driver reads [one report layout](custom-profiles.md#a-copy-of-an-xbox-controller). Without `via` there is no XInput |
| `subType` | `gamepad`, `wheel`, `arcadeStick`, `flightStick`, `dancePad`, `guitar`, `guitarAlternate`, `guitarBass`, `drumKit`, `arcadePad`, `unknown` or a number |
| `flags` | A list of `ffb`, `wireless`, `voice`, `pmd` and `noNavigation` |
| `battery` | `type` is `wired`, `alkaline`, `nimh`, `disconnected` or `unknown`. `level` is `empty`, `low`, `medium` or `full` |
| `information`, `capabilities` | Other IDs in the two XInput answers that carry them, as with the Xbox 360 wireless receiver. `capabilities` also takes `flags` of its own |
| `capabilities.revision` | The device revision that XInput reports, `0x0114` without the key, as on a real wired Xbox 360 controller. `xbox-360-wireless` has `0x0005`. The USB/IP driver gives Windows the number too, as the version of a wired controller's USB device. Of a wireless controller's only the low byte counts there. SDL puts it into the controller's ID (since 2.4.4) |

A key you leave out answers as a wired gamepad does.

### Bluetooth

| Field | Meaning |
|---|---|
| `bluetoothTransport` | `"classic"`, the default, or `"le"` for Bluetooth Low Energy. The device gets the hardware IDs of that kind |
| `bluetoothVendorIdSource` | `"usb"`, the default, or `"bluetooth"`: who gave out the vendor ID |

### IDs

| Field | Meaning |
|---|---|
| `versionNumber` | The version number the device reports, as a decimal number: `35072` on a Logitech G29, which is 0x8900, version 89.00. Without the key it is `256`, version 1.00 |
| `hidPid`, `hidVersionNumber`, `hidProductString` | What the HID device reports where it differs from the controller. Windows gives every wired Xbox One and Series controller a HID device with the product ID 02FF and a name of its own, and every Xbox 360 controller one with version 0 |
| `serialString` | The serial number that Windows names a USB device by |
| `serialNumber` | The serial number a program reads from the HID device ([below](#the-serial-number), since 2.4.4) |

### Behavior

| Field | Meaning |
|---|---|
| `deviceModelFrom` | The model whose answers and commands this profile takes, such as `"sony-dualsense"` ([Device models](report-formats.md#device-models)) |
| `deviceModel` | `"none"` takes no model at all |
| `featureStubs`, `valueSources` | The answers the device gives to feature requests, and where their changing parts come from. On a force feedback device, an entry for the PID Pool report gives the pool it starts with ([Report formats](report-formats.md#answers-to-feature-requests)) |
| `protocol` | The commands the device understands and its replies ([Report formats](report-formats.md#commands-and-replies)) |
| `sixaxisCompatible` | `true` for a DualShock 3 in the form that PCSX2 and RPCS3 read |

### USB device

| Field | Meaning |
|---|---|
| `backend` | `"usbip"` runs the profile on the USB/IP driver on every computer |
| `usbConfiguration` | The whole USB device: descriptors, interfaces, sound formats and speed ([Report formats](report-formats.md#whole-usb-devices)) |

`notes` is free text for the next reader. The schema of every field is
[`profiles/schema.json`](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/schema.json).

---

## The serial number

`serialNumber` holds what a real device of the kind gives a program that asks for its serial number with
`HidD_GetSerialNumberString`. A Switch Pro Controller over Bluetooth gives its address:

```json
"serialNumber": {
  "value": "98b6e9484d30",
  "addressByte": 5,
  "source": "BetterJoy, Program.cs CheckForNewControllers"
}
```

| Key | Meaning |
|---|---|
| `value` | The serial number of one device, up to 62 characters. An empty one makes the request fail, as on a real device that has none |
| `shared` | `true` when every device of the kind gives the same one. Without it the digits at its end count up from controller to controller |
| `addressByte` | Set when `value` is a Bluetooth address, which a Bluetooth Classic device gives as twelve lowercase hex digits: the byte that counts up from controller to controller, 0 for the first of the six and 5 for the last |
| `source` | Where the real device's was read. Every `serialNumber` needs one |

A profile without the key gives HIDMaestro's own: `HM-CTL-` and the controller's index on the UMDF2
driver, and on USB/IP the one Windows names the device by. That name comes from the
[identity key](../reference/swdevice-and-pnp.md#stable-device-identity) or from `serialString` and
does not depend on `serialNumber`, so the device's path stays the same with the key and without it.

The HID device of an Xbox 360 controller and of a wired Xbox One or Series controller never has one,
since Windows' own drivers make it. A Bluetooth Low Energy device has none either, and its profiles have
an empty `value`. hidapi reads an address and a maker from the device above such a HID device instead,
and so does SDL for all but the two Xbox profiles. HIDMaestro writes both there on either driver:
`02484d` with the controller's index in six hex digits, and the profile's `manufacturerString`.

---

## The report a data frame fills

A descriptor can declare several input reports. `SubmitState` and `SubmitRawReport` fill one of
them: the first with gamepad controls, or on a keyboard or mouse the first one.

A few devices send their data in another report than that. `dataReportId` names it. The
Microsoft Designer Keyboard is an example. Its descriptor starts with a report of
Microsoft's own, and its keys go out in report `0x01`:

```json
"dataReportId": "0x01"
```

The report has to be one the descriptor declares. `inputReportSize`, when you set it, is the
length of that report.

---

## <a id="when-hardware-revisions-disagree"></a>When two revisions disagree

Makers change a device during its life. A DualSense from 2020 calls itself
"Wireless Controller", and one made today "DualSense Wireless Controller", with the same IDs and
the same version number. A profile can only be one of them.

The catalog follows the newer one. The older string stays available where a second profile of
the same device has it: `dualsense` and `dualsense-bt-full` have the new name, `dualsense-bt` the
old one. When you make such a choice in a profile, say so in `notes`.

---

## Loading profiles

```csharp
ctx.LoadDefaultProfiles();                             // the catalog, 344 profiles
ctx.LoadProfilesFromDirectory(@"C:\my-profiles");      // your own

foreach (var issue in ctx.ProfileLoadIssues)
    Console.WriteLine(issue);                          // file, place in the JSON, reason

HMProfile? profile = ctx.GetProfile("xbox-360-wired");
```

Call only the second line to offer a selection of your own instead of the whole catalog.

A load is strict. It refuses a file with an unknown key, a key written twice, a value out of its
range, or an ID another profile already has. It never throws. Every refusal is in
`ProfileLoadIssues` with these parts:

| Part | Content |
|---|---|
| `File`, `ProfileId` | Which profile it is |
| `JsonPath` | The place in the file, such as `$.protocol.rules[3].reply[1].length` |
| `Reason` | What is wrong, and often what to write instead |
| `Kind` | `Refused`, `NotAProfile` for a file without an `id`, or `ModelProblem` for a profile that loaded without the [model](report-formats.md#device-models) it names. Since 2.4.4 that is also the kind of a profile whose [`extendedReport`](report-formats.md#a-report-byte-by-byte) no program can receive |

A folder can hold a `models` folder of its own, with models your profiles refer to.

---

## Checking a profile before you ship it

`HIDMaestroProfileCheck` in the release ZIP loads a file or a folder as the SDK does:

```cmd
HIDMaestroProfileCheck.exe C:\my-profiles
```

It prints each problem with its place in the JSON, and for each profile that loaded, where its
behavior comes from. The exit code is 0 when all is well, 1 when a file has a problem, and 2
when it could not use the command line.

For a profile that builds its own reports, `--cost` also measures how long each one takes:

```cmd
HIDMaestroProfileCheck.exe --cost C:\my-profiles\my-pad.json
```

---

## The device a profile becomes

What Windows sees depends on how the profile reaches XInput:

| Kind | Profiles | What Windows gets |
|---|---|---|
| No XInput | 311 | One HID device on HIDMaestro's own driver. The DualSense, wheels, flight gear, keyboards and mice are here |
| Xbox 360 family | 10 | The HID device, and a second device above it that holds the XInput slot |
| Xbox One, Series, Elite and Adaptive | 12 | The HID device with Windows' own `xinputhid` driver above it, which holds the slot |
| Whole USB devices | 11 | A USB device with all its interfaces, on the USB/IP driver: controllers with sound, the Steam controllers, the GameCube adapter and others |

On a computer that runs everything on the USB/IP driver, such as one with an ARM64 processor,
every profile is a USB device. [Platform support](../start/platform-support.md#choosing-a-driver)
says when that is so, and [SwDevice and PnP](../reference/swdevice-and-pnp.md) has the device
trees.

---

## The catalog

The profiles are in the repository under
[`profiles/`](https://github.com/hifihedgehog/HIDMaestro/tree/master/profiles), one folder for
each maker and one file for each device, and inside `HIDMaestro.Core.dll`.

```text
profiles/
  schema.json            the format of a profile
  models/                behavior that several profiles share
  sony/
    dualsense.json
    dualsense-bt.json
  logitech/
    g29.json
  misc/                  devices of makers without a folder of their own
```

The largest folders are Logitech with 46 profiles, Microsoft with 32, Razer with 22,
Thrustmaster with 20, Nintendo with 19 and Sony with 17. Of all 344, 26 are Bluetooth devices
and 4 connect through a wireless receiver. [Every profile](catalog.md) lists them.

---

*Last updated for HIDMaestro 2.4.5.*
