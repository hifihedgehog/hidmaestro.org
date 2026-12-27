# Controllers with sound

*Three PlayStation profiles are the whole USB device, so Windows shows the controller's speaker and microphone as sound devices, and games can send a DualSense its haptics.*

![Rings of light spread from the speaker of a white DualSense](/assets/tiles/audio.jpg)

A real DualSense on a USB cable has four interfaces: a speaker and haptics output, a
microphone, and the controller itself. The profile `dualsense` is the controller alone.
Three other profiles are the whole device:

| Profile | Sound out | Sound in | Haptics |
|---|---|---|---|
| `dualsense-composite` | 4 channels, 16-bit, 48 kHz: speaker on 1 and 2, the haptic motors on 3 and 4 | Microphone, 2 channels, 48 kHz | Yes |
| `dualsense-edge-composite` | The same, with the Edge's 1 ms USB input polling | Microphone, 2 channels, 48 kHz | Yes |
| `dualshock-4-v2-composite` | 2 channels, 16-bit, 32 kHz, for the headset | Microphone, 1 channel, 16 kHz | No. The hardware has none |

Windows shows **Speakers (Wireless Controller)** and **Headset Microphone (Wireless
Controller)**, as it does for the real controller. Channels 3 and 4 of a DualSense drive
its haptic motors, and this stream is the only way a game on Windows can send a controller
the haptics its designers recorded. Your program receives them as sound and sends them to
real hardware.

The catalog marks these profiles **Full**, the mark for the most complete profile of a
device. The first DualShock 4 (054C:05C4) has no sound profile, because the real one has
no sound over USB. That came with the second model.

---

## Creating one

```csharp
using var ctx = new HMContext();
ctx.LoadDefaultProfiles();
ctx.InstallDriver();

using var ctrl = ctx.CreateController(ctx.GetProfile("dualsense-composite")!);
```

There is nothing else to install or set up. These profiles run on the USB/IP driver, which
the SDK installs at the first create that needs it, without a window and without
disconnecting a USB device ([Platform support](../start/platform-support.md#the-usbip-driver)).
To do that earlier, on a welcome screen or behind a setting, call it yourself:

```csharp
// Is it there already?
bool ready = HMContext.IsUsbipBackendAvailable;

// Install it now. A second call does nothing.
HMContext.InstallUsbipBackend(status => Console.WriteLine(status));
```

`HMProfile.RequiresUsbipBackend` says which profiles need it, which helps a picker label
the controllers that have sound. `SubmitState`, `SubmitRawReport`, `OutputReceived` and
`OutputDecoded` work as they do for `dualsense`, and the controller interface has the same
bytes.

---

## Sound and haptics

`HMController.UsbAudio` holds the sound side of the controller. It is null on a controller
without one.

```csharp
var audio = controller.UsbAudio!;

// From the game: speaker and haptics, at the rate the device plays them.
audio.Output.FramesReceived += (output, pcm) =>
{
    // Interleaved 16-bit little-endian samples. output.ChannelRoles names the
    // channels: ["speakerLeft", "speakerRight", "hapticLeft", "hapticRight"].
    // The memory is valid only during this call, so copy what you keep.
};
audio.Output.StreamingChanged += (_, open) => { /* the stream opened or closed */ };

// To the game: the microphone. It is silent when you send nothing.
int accepted = audio.Microphone.Submit(pcmBytes);
if (accepted < pcmBytes.Length) { /* the buffer is full, and the rest was dropped */ }

// Volume and mute, as Windows sets them:
audio.ControlChanged += (_, e) =>
{
    string value = e.IsMute ? $"mute={e.MuteValue}" : $"{e.VolumeDb:F1} dB";
    Console.WriteLine($"{e.Function}: {value}");
};
```

`FramesReceived` runs on the thread that keeps the device's clock and brings a few
milliseconds of sound each time, when the device has played them. Copy the data and
return. `StreamingChanged` and `ControlChanged` run on a thread of their own, in the order Windows made the changes, so a slow handler delays the
events after it and no sound. While a handler runs, a newer volume replaces one that still
waits, and openings and closings are never merged. A change made just before `Dispose` is
still raised.

### Sound as it arrives

`FramesSubmitted` hands over the same bytes when Windows sends them, about 20 ms earlier
under Windows' own audio driver. It is there for a program that plays the stream on another
device, such as the haptics of a real controller:

```csharp
audio.Output.FramesSubmitted += (output, pcm) =>
    realPad.Queue(pcm.ToArray());   // a copy: the memory is valid only during this call
```

It comes once for each transfer, in order, and always before `FramesReceived` has the same
bytes. Windows sends ahead and in its own rhythm, so the calls are not evenly spaced. If Windows
takes a transfer back, `FramesReceived` leaves it out, and `FramesSubmitted` has already
handed it over. Both events run on the same thread. The event is new in 2.4.4.

### Microphone and streams

`Submit` returns the number of bytes it took. The microphone buffer holds about a quarter
of a second. A program that sends faster than the device plays fills it, and the rest is
dropped on a whole sample, so a full buffer costs a click and never shifts the channels.
Pieces of any length are fine.

A stream counts as open from its first data, and `StreamingChanged` reports the close
within about half a second of the last. `IsStreaming` also reads false while a stream is
paused.

---

## Telling your own controller from a real one

A composite controller is byte for byte a real Sony device, down to every ID a program can
look at, so it carries no HIDMaestro mark of its own. A program that lists controllers sees
its own virtual one among them.

The mark is on the virtual host controller above it:

```
ROOT\USB\0000   HardwareIds = ROOT\USBIP_WIN2\UDE
                              ROOT\HIDMAESTRO_UDE
```

Walk up the device tree and look for `HIDMAESTRO` in the hardware IDs. From the
controller's HID interface the node is four parents up, so a search of five levels finds
it. A test for the service `usbip2_ude` would also match another program's USB/IP devices.

---

## What Windows remembers

Windows keeps the on or off state of a sound device by its identity, and this controller has
the real one's identity. If the real controller's speaker was ever turned off in the Sound
settings, the virtual one arrives turned off as well. Turn it on there once.

---

## How it works

The SDK runs a USB/IP server inside your program, on this computer only, and the virtual
host controller connects to it. The server hands out the descriptors, exchanges input and
output with the driver's own shared memory, and answers the sound transfers from a
high-priority thread every millisecond, as the device does. With the driver installed and
no device attached, an Atom Z8350 measured no cost: 0.35% of the processor against 0.24%.

| The server | How it behaves |
|---|---|
| Ports | 18509 to 18524, then 28509 to 28524 when those are taken, then a port Windows assigns |
| Who may connect | Only the host controller, whose connection belongs to Windows' System process. Any other process gets an error before the server looks at the device. The list of devices is open to all, so another program's cleanup can see what is served |
| Limits on connections | A connection has 5 seconds to finish its handshake. Past 16 connections in their handshake, a new one from an ordinary process is closed |
| Input on request | A program that asks for an input report gets the latest one with that ID, or the ID and zeros before the first. An ID the descriptor does not declare is refused |
| Cleanup | `RemoveAllVirtualControllers` unplugs these controllers from the host controller, then removes the rest. By default it takes only those of programs that have ended ([Programs side by side](programs-side-by-side.md)) |

Every descriptor byte comes from a real controller, and the volume range is the one the real
device reports.

The fields that describe a whole USB device in a profile (`backend`, `usbConfiguration`,
`microsoftOs`, `featureStubs`) are explained in
[Report formats](../profiles/report-formats.md#whole-usb-devices).

---

*Last updated for HIDMaestro 2.4.4.*
