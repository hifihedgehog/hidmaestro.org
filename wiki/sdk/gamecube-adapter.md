# Wii U GameCube adapter

*Nintendo's four-port adapter, the one Melee players use, for Dolphin, Slippi and SDL.*

`gamecube-adapter` is Nintendo's Wii U GameCube adapter, WUP-028 (057E:0337). One virtual
device holds up to four GameCube controllers, and each port has its own connection, input
and rumble. Dolphin, Slippi and SDL open it through libusb, as they open a real one.

```csharp
using var adapter = ctx.CreateController(ctx.GetProfile("gamecube-adapter")!);
adapter.BindWinUsb();

adapter.Ports[0].SubmitState(new HMGamepadState
{
    Buttons = HMButton.A | HMButton.LeftTriggerClick,
    Axes = new Dictionary<HMAxis, float>
    {
        [HMAxis.X] = 0.5f, [HMAxis.Y] = 0.0f,     // main stick pushed up
        [HMAxis.Rx] = 0.5f, [HMAxis.Ry] = 0.5f,   // C-stick centered
        [HMAxis.Z] = 1.0f, [HMAxis.Rz] = 0.0f,    // L bottomed out, R released
    },
});
adapter.Ports[2].Connect("wireless");             // a WaveBird on port 3, at rest
adapter.Ports[1].Connect("wired", new HMGamepadState { Buttons = HMButton.A });   // port 2, plugged in holding A
adapter.Ports[3].Disconnect();                    // nothing on port 4
```

---

## Ports

A submit to one port leaves the others as they were, and a port keeps its number when its
controller leaves and returns. `HMController.SubmitState` goes to port 1.

| Call | What happens |
|---|---|
| `Connect(connection)` | A controller appears at rest: sticks centered, triggers and buttons released. On a port that already holds one, it changes the connection and keeps the input |
| `Connect(connection, state)` | A controller appears already holding that input, in one report, as one plugged in with a button held |
| `Disconnect()` | The port is empty, and its data bytes are zero |

Programs take a controller's resting position from its first report. That is why a new
controller reports itself at rest until your first submit.

`Ports.Connections` names the connections a port can have:

- `empty`
- `wired`, the default
- `wireless`, a WaveBird that talks to its receiver (status 0x22)
- `wirelessNotCommunicating`, a WaveBird that does not (status 0x20). Dolphin, SDL and ToadKing's driver read it as a connected WaveBird, and Nintendont as an empty port

`Ports.Flags["rumblePower"]` is the adapter's second USB cable, which powers the motors. It
starts on.

### Buttons and sticks

`HMButton.A`, `B`, `X` and `Y` are the controller's A, B, X and Y, `Start` is Start, and
`RightBumper` is Z. L and R report their travel on the trigger axes and their click as
`LeftTriggerClick` and `RightTriggerClick`, which your program sets when a trigger bottoms
out. The main stick is the left stick, the C-stick the right stick, and the D-pad comes
from `Hat`. `SubmitRaw` takes a port's eight data bytes exactly as the adapter sends them.

### Rumble

Output report `0x11` has one motor command for each port: 0 stops, 1 runs and 2 stops hard.
Each port raises its own `OutputChanged`, and `GetOutput("rumble")` reads the last command.
`OutputDecoded` has them as `port1.rumble` to `port4.rumble`.

SDL sends no rumble to a WaveBird or to a port without rumble power, and sends 2 when its
rumble-brake setting is on. Dolphin sends none to a WaveBird. HIDMaestro reports the command
and leaves the motor to your program.

---

## Dolphin, Slippi and SDL

These programs reach the adapter through libusb, which needs WinUSB on the device. Windows
puts its own HID driver on a WUP-028 instead, and the device stops with Code 10. That is
why owners of a real adapter run Zadig.

`BindWinUsb()` does it for the virtual adapter, and for no other device. Dolphin's and
Slippi's own adapter code, compiled as it is, then reads all four ports, and so does SDL
3.4.18 built with libusb. SDL lists one gamepad for each connected port, with player index
0 to 3 for ports 1 to 4. The official SDL3 build for Windows has no libusb and lists no
adapter, real or virtual.

### If you also own a real adapter

Every WUP-028 has the same serial number, so Windows can take a real one for the virtual
one when they are not plugged in at the same time.

| A real adapter arrives | The driver it gets |
|---|---|
| while the virtual adapter is bound | Windows' own HID driver, on an instance of its own, as without HIDMaestro |
| after the virtual adapter was disposed | Windows' own HID driver |
| after your program was killed, once a HIDMaestro program has cleaned up after it | Windows' own HID driver |
| after your program was killed, before that cleanup | WinUSB, as after Zadig, until it is unplugged |
| while the virtual adapter's connection is down, in the 30 seconds before it returns | WinUSB, while it is present |
| on the instance the virtual adapter left when it came back on another | WinUSB, while it is present |
| on an instance that Zadig bound before | Zadig's driver, which `BindWinUsb` never touches |

A real adapter on WinUSB works in Dolphin and Slippi. It is the state many owners choose
with Zadig.

### What the binding does

The driver package matches one ID that no real device carries, and it ranks below Windows'
own driver for every real device. Before it binds, the call reads the device's driver list
and refuses if no other driver outranks the package. It records the binding, then installs
on that one device. When a dropped connection brings the adapter back as another device,
the binding moves with it.

The binding stays as long as the device is present. Once the device has gone, it is marked
to get Windows' own driver at its next arrival. A HIDMaestro program does this when it
disposes a controller, runs `RemoveAllVirtualControllers`, or starts and finds the
controllers of a program that has ended. The program that bound the adapter also watches
the device for five minutes after it lets go.

---

## Timing

The adapter declares 8 ms, so a program reads it 125 times a second, and it reads its
controllers every 1.2 ms. A submit reaches the program at its first poll after the
adapter's next read, as with a real one.

Melee players overclock the adapter by making Windows poll it every millisecond. The
virtual adapter does the same when you ask for it:

```csharp
adapter.DeviceProtocol!.HostPollInterval = TimeSpan.FromMilliseconds(1);
```

It then delivers about 833 reports a second, because a poll that finds no new read gets
nothing, and about 1000 with controllers in exactly ports 1 and 2. A real overclocked
adapter does the same.

From a submit to the program's read, the middle value and the 95th percentile of 1200
submits:

| Program | Polled every 8 ms | Polled every 1 ms | Reports a second at 1 ms, four ports | Exactly ports 1 and 2 |
|---|---|---|---|---|
| Dolphin | 4.77 ms, 8.84 ms | 1.55 ms, 2.31 ms | 832.0 | 997.5 |
| Slippi | 4.83 ms, 8.93 ms | 1.53 ms, 2.22 ms | 832.4 | 997.5 |
| SDL | 5.06 ms, 8.36 ms | 1.51 ms, 2.33 ms | 832.4 | 998.1 |

These were measured on a Lenovo Legion Pro 7 with Windows 11 while 2.0.0 was in
development. Every release checks bounds instead: each read within the poll period plus
the adapter's read plus 2 ms, and rates near 125, 833 and 1000.

---

## How it works

The descriptors match 57 public dumps of 057E:0337 field for field: USB 2.0, full speed, a
214-byte report descriptor, interrupt IN `0x81` of 37 bytes and interrupt OUT `0x02` of 5
bytes. Two things differ between the dumps, seven units' strings and `bMaxPacketSize0`,
which the virtual adapter reports as 8. The serial number is `15/07/2014`, the one every
source shows.

Like the real adapter, it sends no reports until a program writes `0x13`. From then on each
poll gets report `0x21`: the report ID and nine bytes for each port, which are a status
byte, two button bytes, the sticks and the analog L and R.

| Command | What it does |
|---|---|
| `0x11` | Sets each port's motor |
| `0x12` | Reads each port's resting position from when its controller connected |
| `0x13` | Starts the reports |
| `0x14` | Stops the reports |
| `0x15` | Stops the adapter until the program resets its USB port |

A command that finds another reply still waiting takes effect, and its own reply is
dropped. A `SET_REPORT` is one command: its data without a leading byte that matches the
report ID. `GET_REPORT` answers with the report ID alone. These follow loopj's adapter
firmware, since no capture of a real adapter shows them.

The adapter is data and nothing else. Its four ports, its commands and its WinUSB binding
are the JSON of
[`gamecube-adapter.json`](https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/nintendo/gamecube-adapter.json),
and any profile can use the same parts:

- `extendedReport.ports`: the four port blocks with their status byte, connections, flag and fields
- `extendedOutputReport.ports`: the motor commands
- `protocol`: what each command does, its reply, and the 1.2 ms controller read
- `usbConfiguration.winUsb`: the interface GUID that the binding registers

[Devices with ports and protocols](../profiles/profile-system.md#devices-with-ports-and-protocols)
explains them. The
[design note](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/design/coexistence.md#the-wii-u-gamecube-adapter-persona)
has every source and measurement.

---

## Related profiles

- `gamecube-adapter-hid` has the same descriptor on the UMDF2 driver. Windows' HID parser refuses it, so the device stops with Code 10, as a real adapter does without WinUSB. No program can read it.
- `joypad-gc-adapter` is joypad-os's emulation of the adapter, with the 70-byte descriptor of its firmware.

---

## Limits

- A program that reads the configuration descriptor through Windows sees `bInterval` 7 where a real adapter reports 8. Both mean 8 ms. The virtual host controller presents every device to Windows as high speed, which counts the interval in another unit.
- A program that turns on remote wakeup and then asks for the status sees it off.
- `RemoveAllVirtualControllers(HMCleanupScope.Everything, false)` keeps a WinUSB package that a record of a gone adapter still names. The package ranks below Windows' own driver, `HKLM\SOFTWARE\HIDMaestroPackagesLeft` notes it, and a later program removes it once no record names it.
- What a real adapter does after `0x15`, `0x16` and `0x17` comes from one survey of a real unit. The virtual one stops answering after `0x15` until a port reset, and resumes after a stall on the next `0x13`.

---

## What is tested

- **S79** compares the bytes with the public dumps three ways: as served, as Windows sees them, and as libusb reads them through WinUSB.
- **S80** runs every command through WinUSB: silence before `0x13`, each port alone, a controller that arrives at rest or holding input, stalls, and both poll rates.
- **S81** covers the binding, a second adapter beside it, and a program killed while it holds one.
- **S82** compiles Dolphin's and Slippi's adapter code as it is, and reads all four ports, resting positions, rumble, a WaveBird, and a port that leaves and returns.
- **S83** runs the official SDL3 build, which lists nothing, and SDL built with libusb, which reads every port.

A real WUP-028 has not been run beside it. The probes are
[`test/probes/gc_*`](https://github.com/hifihedgehog/HIDMaestro/tree/master/test/probes).

---

*Last updated for HIDMaestro 2.4.3.*
