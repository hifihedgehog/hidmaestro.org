# Contributing profiles

*Send in the profile of a controller you own, and everyone who uses HIDMaestro can create it.*

The catalog knows 97 devices by name and ID only. Their report format is missing, because it
takes the real device to read it. [Every profile](catalog.md) marks them "no descriptor". If you
own one of them, or a controller the catalog lacks, you can fill the gap in a few minutes.
All you need is the device, a Windows PC and a GitHub account.

1. Read your controller with the [profile extractor](profile-extractor.md) and press `Copy JSON`.
2. Open the
   [contribution form](https://github.com/hifihedgehog/HIDMaestro/issues/new?template=profile-contribution.yml)
   on GitHub.
3. Paste the profile, fill in the other fields, and send it.

---

## What the form asks

| Field | What to write |
|---|---|
| Device | The name its maker uses, and the mode if it has several, such as "8BitDo SN30 Pro (USB mode)" |
| Vendor and product ID | The IDs from the extractor's list, such as `VID_046D:PID_C262` |
| Connection | How the controller was connected when you read it. A receiver that came with it is a wireless adapter |
| Windows build | What `winver` shows |
| Profile JSON | The whole text as the extractor wrote it, or the saved file as an attachment |
| Notes | Anything unusual, such as a mode switch, a second device in the list, or the firmware version |

Three boxes come last. They say that you own the device and read it yourself, that the JSON is
the extractor's unchanged output, and that the profile may be passed on under HIDMaestro's MIT
license. There is no agreement to sign.

---

## Before you send it

### Read every mode

Many controllers have other IDs and another report over Bluetooth than over USB, and again for
each position of a mode switch. Read each one and send a form for each. The catalog has a
DualSense twice for this reason, as `dualsense` and `dualsense-bt`.

### Try the copy

Unplug the controller and create it from the file, in a terminal that runs as administrator:

```cmd
HIDMaestroTest.exe emulate-file C:\my-profiles\my-controller.json
```

The test program is in the same ZIP. For three minutes `joy.cpl` shows a controller with the name
of yours, and its sticks move by themselves. When the name or the number of buttons is wrong,
read the device again and take another line of the extractor's list.

---

## What happens to it

Each profile is checked before it goes into the catalog:

- It loads without a finding, as with [HIDMaestroProfileCheck](profile-system.md#checking-a-profile-before-you-ship-it).
- Its IDs are new, or they belong to another mode of a device that is there.
- Its buttons, axes and hats fit the device.
- It gets an ID in the style of the catalog, with maker, model and mode, and a place in its
  maker's folder.

After that it is part of `HIDMaestro.Core.dll`, and every program built on that version can
create your controller.

---

## When the extractor cannot read it

Open a [plain issue](https://github.com/hifihedgehog/HIDMaestro/issues/new/choose) with the
name and the IDs, and attach a capture of the report descriptor.
[When a device cannot be read](profile-extractor.md#when-a-device-cannot-be-read) says how to
make one.

The catalog holds real devices only. For a controller of your own design, ship the profile with
your program ([Custom profiles](custom-profiles.md)).

---

*Last updated for HIDMaestro 2.4.4.*
