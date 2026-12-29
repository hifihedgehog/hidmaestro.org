# Profile extractor

*A small Windows tool that reads any HID device plugged into the computer and writes its HIDMaestro profile.*

You own a controller that is not in the catalog. Plug it in, let the extractor read it, and
HIDMaestro can create it from then on, on this computer and on any other. It takes a few
seconds, it only reads, and it needs no administrator rights.

---

## Read a device

1. Download the latest ZIP from [GitHub](https://github.com/hifihedgehog/HIDMaestro/releases/latest)
   and unpack it. The tool is `HIDMaestroProfileExtractor.exe` in the folder of the same name.
   It needs Microsoft's [.NET 10 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/10.0).
2. Plug the controller in, or pair it, and start the tool. `Refresh` looks again if you were
   late.
3. Pick your controller from the list. Each line has its IDs, its kind, its name and its maker.
   The tool starts on the first gamepad or joystick it finds.
4. Press `Extract profile`, then `Save as…` or `Copy JSON`.

![The profile extractor with a Logitech gamepad selected and its profile on the first tab](/assets/shots/extractor.jpg "The extractor after reading a Logitech Dual Action.")

A controller can be in the list more than once, with a line for each device it contains. Take
the line that says "(Gamepad)" for a gamepad and "(Joystick)" for a wheel or a flight stick.

---

## What you get

The first tab is the profile, in the format of the catalog. The other two help you check it.
`Descriptor layout` counts the buttons, axes and hats, and the numbers should match the
controller in your hand. `Raw descriptor (hex)` shows the descriptor's bytes.

`inputReportSize` is empty on purpose, because the SDK works the length out from the
descriptor. When the catalog knows how a device of this kind answers, as it does for a
DualSense, the profile also has `deviceModelFrom` with the name of that model.

`versionNumber` is the version number the device reports: 256 is version 1.00, and a controller
on Bluetooth Classic has 0. Through 2.4.3 the extractor left it out, and the controller made from
such a profile reports 1.00. Read the device again, or add the key to the file.

`featureStubs` in the profile of a force feedback device says how many effects the device holds
at once and how much memory it has for them, as the device itself answered. The key is absent
when the device has the limits every virtual controller starts with. Through 2.4.4 the extractor
did not ask.

---

## Use the profile

Put the file in a folder of its own and load the folder:

```csharp
ctx.LoadDefaultProfiles();
ctx.LoadProfilesFromDirectory(@"C:\my-profiles");

using var controller = ctx.CreateController(ctx.GetProfile("logitech-dual-action")!);
```

Two profiles cannot share an ID. When yours is taken, change `id` in the file.
[Checking a profile](profile-system.md#checking-a-profile-before-you-ship-it) finds that and
every other problem before your program does.

To let everyone have the device, [contribute the profile](contributing-profiles.md).

---

## In your own program

The tool is a window around one class, `HMDeviceExtractor`, and your program can call it too:

```csharp
foreach (var d in HMDeviceExtractor.ListDevices())
    Console.WriteLine($"{d.VendorId:X4}:{d.ProductId:X4}  {d.ProductString}");

HMProfile profile = HMDeviceExtractor.ExtractByVidPid(0x046D, 0xC216);
string json = HMDeviceExtractor.ToJson(profile);
```

PadForge offers this on its Devices page. In a script, the test program does the same:

```cmd
HIDMaestroTest.exe extract-profile
HIDMaestroTest.exe extract-profile 046D C216 > my-controller.json
```

The first line lists the devices, the second writes one profile. Neither needs administrator
rights. The members of the class are in the
[SDK reference](../sdk/sdk-reference.md#hmdeviceextractor).

---

## How it reads the descriptor

Windows reads a device's report descriptor when the device arrives and keeps only a table of
it, the preparsed data. The table has the collections and the fields of the descriptor in their
order. The extractor asks for that table and writes a descriptor in the same order.

The result has the same report IDs, reports, fields, ranges, units and collections as the
original. Windows makes the same table of it, so every program that asks Windows sees the same
controller. The bytes can differ, because one layout can be written in more than one way.

One thing is not in the table. Of the input reports Windows keeps the length of the longest
alone, and the same goes for output and feature reports. A shorter report that ends in unused
bytes gets them from the catalog when the catalog has the device. For any other device it comes
without them.

Through 2.4.4 the extractor worked from the bit positions of the fields. Some ranges came out
wrong, two triggers side by side could become a stick, and unused bits were lost. Read a device
again when its profile comes from one of those releases
([Migration](../start/migration.md#245) has the list).

The type of connection comes from the device's parent in Windows. A controller on Bluetooth
gives a Bluetooth profile, and it says whether that is Bluetooth Classic or Bluetooth Low
Energy.

---

## When a device cannot be read

When Windows' table gives no descriptor, the tool says:

```text
Extract failed: The report descriptor of this device cannot be rebuilt from what Windows
keeps of it. A capture of the descriptor is needed (Wireshark and USBPcap on Windows, or
hidraw on Linux).
```

Read the descriptor from the bus instead. On Linux it is one command:

```bash
xxd -p -c 256 /sys/class/hidraw/hidraw0/device/report_descriptor
```

On Windows, record the moment you plug the device in with
[Wireshark](https://www.wireshark.org/) and [USBPcap](https://desowin.org/usbpcap/), and look for
the HID report descriptor. Put the bytes in the `descriptor` field of a profile, as hex
([Custom profiles](custom-profiles.md#from-a-descriptor-on-file)).

---

*Last updated for HIDMaestro 2.4.5.*
