# Shared memory protocol

*The memory sections and events between the SDK and the drivers, byte by byte.*

Your program and the drivers run in different processes. For each controller, seven sections of
shared memory connect them, with an event for each thing one side waits for. All of it is in RAM. A
program that uses the SDK never sees this layer. The page is for native code that writes reports
itself, and for work on the drivers.

---

## Section names

`<N>` is `HMController.TransportIndex`. It can differ from the controller's slot when several programs
use HIDMaestro, so take the names from `HMController.SectionNames` or build them from
`TransportIndex` ([Programs side by side](../sdk/programs-side-by-side.md)).

| Section | Size in bytes | Written by | Content |
|---|---|---|---|
| `Global\HIDMaestroInput<N>` | 362 | SDK | The newest input report |
| `Global\HIDMaestroOutput<N>` | 16,904 | Drivers | The last 64 output reports |
| `Global\HIDMaestroPidState<N>` | 108 | Both | Force feedback state. Made with a controller whose descriptor has a block load or pool report, or by the first `PublishPidPool` |
| `Global\HIDMaestroInputAck<N>` | 688 | Both | What Windows has read, and the reports that let go of held keys |
| `Global\HIDMaestroWideFrames<N>` | 33,936 | SDK | Reports longer than 80 bytes |
| `Global\HIDMaestroVersion<N>` | 64 | Both | Versions, protocols and the controller's identity |
| `Global\HIDMaestroSignal<N>` | 256 | Both | Who is waiting, so that nobody signals for nothing |

| Event or pipe | Signaled by | Meaning |
|---|---|---|
| `Global\HIDMaestroInputEvent<N>` | SDK | A new input report, while the driver's worker waits for one, or a new force feedback state |
| `Global\HIDMaestroCompanionInputEvent<N>` | SDK | The same for the XUSB companion |
| `Global\HIDMaestroOutputEvent<N>` | Drivers | A new output report |
| `Global\HIDMaestroInputAckEvent<N>` | Driver | Windows has read a report, when something in the SDK waits for it |
| `Global\HIDMaestroRemoveEvent<N>` | SDK | The driver is to give up its device, because a program refuses its removal |
| `Global\HIDMaestroRemovedEvent<N>` | Driver | It has done so |
| `Global\HIDMaestroStopEvent<N>` | Driver | Ends its worker thread |
| `\\.\pipe\HIDMaestroOwner<N>` | Held by the SDK | Closes when your program ends. The driver then releases held keys and buttons |

### Who makes them, and who may open them

The SDK makes the sections, its events and the pipe before the device exists. The drivers run as
LocalService, which may not make sections under `Global\`, so they only open them. The driver makes
the stop event, and the driver or the companion the output event.

The security descriptor of everything the SDK makes is
`O:BAD:P(A;;GA;;;SY)(A;;GA;;;BA)(A;;GA;;;LS)(A;;GR;;;WD)`: administrators own it, SYSTEM,
administrators and LocalService have full access, and everyone else can read. The pipe has no access
for everyone else.

A name can already be taken when a create begins. The SDK opens each name of a number first and skips
the number if one belongs to somebody else.

When a program ends, Windows removes its sections with the last handle. The drivers open the names
again from time to time, so that they find the sections of the next program.

---

## Input section

`HIDMAESTRO_SHARED_INPUT` in `driver/driver.h`, packed.

| Offset | Field | Content |
|---|---|---|
| 0 | `SeqNo` | Goes up by two with each report. Odd while the SDK writes |
| 4 | `DataSize` | Length of `Data`, without the report ID |
| 8 | `Data[256]` | The report as the descriptor has it, without its report ID |
| 264 | `GipData[14]` | The same input for XInput. Zeros for a profile without the companion |
| 278 | `ExtendedReportSize` | 0, or the length of a whole report that is sent instead of `Data` |
| 282 | `ExtendedReportData[80]` | That report with its report ID, if it is 80 bytes or shorter. A longer one is in the wide frames section |

`GipData` has this layout, all values little-endian:

| Offset | Content |
|---|---|
| 0, 2, 4, 6 | Left stick X and Y, right stick X and Y, 0 to 65535 |
| 8, 10 | Left and right trigger, 0 to 1023 |
| 12 | A 0x01, B 0x02, X 0x04, Y 0x08, LB 0x10, RB 0x20, left stick 0x40, right stick 0x80 |
| 13 | Back 0x01, Start 0x02, the hat in bits 2 to 5, Guide 0x40, and since 2.4.4 Share 0x80 on a wired Series controller |

### Writing a report

One thread writes at a time.

```csharp
Volatile.Write(ref view->SeqNo, seq + 1);   // odd: being written
Volatile.WriteBarrier();
// DataSize, Data, GipData, ExtendedReportSize, ExtendedReportData
Volatile.Write(ref view->SeqNo, seq + 2);   // even: complete
SetEvent(inputEvent);                       // can be left out, see the signal section
```

Calling `SetEvent` every time is correct. While the driver is busy, it is a system call that nobody
needs.

### Reading a report

A reader copies the fields between two reads of `SeqNo`. If the two differ or are odd, it tries again,
up to four times, and otherwise waits for the next event. The driver's worker and the companion read
at the same time and do not disturb each other.

The section holds only the newest report. That is enough for a gamepad, since each report has its
whole state. Keyboards, mice and touch devices need every report, so for them the SDK waits until the
driver has acknowledged one before it writes the next.

---

## Output section

A ring of 64 slots, `HIDMAESTRO_SHARED_OUTPUT`. It begins with `Head`, the number of reports ever
written, and `ReaderNext`, the number of the report the reader takes next, 0 for no reader. Each slot
has 264 bytes:

| Offset | Field | Content |
|---|---|---|
| 0 | `SeqNo` | The value of `Head` for this report |
| 4 | `Source` | Where it came from |
| 5 | `ReportId` | The report's first byte |
| 6 | `DataSize` | Length of `Data` |
| 8 | `Data[256]` | The rest of the report |

| `Source` | `HMOutputSource` | What the game did |
|---|---|---|
| 0 | `HidOutput` | Wrote an output report |
| 1 | `HidFeature` | Wrote a feature report |
| 2 | `XInput` | Called `XInputSetState`. `Data` has the 5 bytes of the XUSB packet |
| 3 | `HidFeatureRead` | Read a feature report. `Data` is empty |

The driver and the companion both write to the ring, from two processes. Each takes its number with
`InterlockedIncrement` on `Head`, fills slot `(number - 1) % 64`, and writes `SeqNo` last. The reader
checks `SeqNo` before and after its copy, so it never sees a half-written report. The SDK's reader
thread wakes with each report and then writes the number of the next one into `ReaderNext`.

A handler that blocks for more than 64 reports loses the oldest. On a device with DirectInput force
feedback none is lost, because the driver keeps the game's next report waiting while all 64 are unread.
It waits for 500 ms at most when the reader takes nothing. SDKs before 2.4.5 leave `ReaderNext` at 0,
and for them the driver does not wait.

The drivers do not interpret the bytes. [Output passthrough](../sdk/output-passthrough.md) shows how
your program receives them.

---

## Force feedback section

`HIDMAESTRO_SHARED_PID_STATE`, for wheels and sticks with force feedback. The SDK writes the pool and
the state, the driver writes the effect blocks. [Force feedback](../sdk/force-feedback.md) has the
methods in your program.

| Offset | Field | Content |
|---|---|---|
| 0 | `SeqNo` | Odd while someone writes |
| 4 | `PidEnabled` | 1 once there is a pool, which a controller with force feedback has from its creation |
| 8 | `BL_EffectBlockIndex`, `BL_LoadStatus`, `BL_RAMPoolAvailable` | The answer to the game's last new effect: its number, 1 for success, 2 for full, 3 for an error, and the memory left |
| 12 | `Pool_RAMPoolSize`, `Pool_MaxSimultaneousEffects`, `Pool_MemoryManagement` | At first the pool of the [profile](../profiles/report-formats.md#the-pool-of-a-force-feedback-device), or 32767, 40 and both flags. Then what `PublishPidPool` was given, with a size of 32767 at most |
| 16 | `State_EffectBlockIndex`, `State_Flags` | No effect, motors on and with power at first, then what `PublishPidState` was given |
| 20 | `EbiAllocBitmap` | One bit for each effect in use, the numbers 1 to 32 |
| 24 | `EbiAllocatedCount` | How many are in use |
| 28 | Six report IDs | Pool, state, block load, new effect, block free and device control, from the profile's descriptor. 0 is the usual number |
| 34 | `BlockLoadIndexMax` | The highest effect number the block load report can carry. 0 when the descriptor has no such report |
| 35 | `StateReportAtReset` | 1 when the descriptor has a state input report that can go out without an effect's number. The driver then sends the state after a reset |
| 36 | `EbiAllocBitmapHigh` | The effects 33 to 40, as at offset 20 |
| 40 | `StateReportCount` | Goes up with each state the SDK leaves for the driver to send |
| 44 | `StateWaiting[8]` | 256 bits, one for each effect number: this effect's state waits for a read. Bit 0 is the state of the device alone |
| 76 | `StatePlaying[8]` | 256 bits in the same order: this effect is playing |

The section had 40 bytes through 2.4.4. The fields from offset 34 on are new in 2.4.5.

While `PidEnabled` is 0, the driver answers a game's question for the pool with
`STATUS_NO_SUCH_DEVICE`. DirectInput then lists the controller without force feedback.

The driver chooses the effect's number itself. A game creates an effect with one call and asks for its
number with the next, too soon for a round trip to your program. A Block Free report or a device reset
frees numbers in whichever way it arrives, by `WriteFile`, as DirectInput sends it, by
`HidD_SetOutputReport` or by `HidD_SetFeature`. When no number is free, the answer is 2 with the number
after the last one, which no effect has.

### How a state reaches the game

`PublishPidState` writes the two fields at offset 16, sets or clears the effect's bit in
`StatePlaying`, sets its bit in `StateWaiting` and raises `StateReportCount`, all between the odd and
the even `SeqNo`. Then it signals the input event.

For each state it sends, the driver clears the bit in `StateWaiting` first and then reads the newest
flags. It makes the state input report from the effect's number, its bit in `StatePlaying` and the
flags of the device. So one state waits for each effect while nothing reads the controller, and it is
the newest one. When a state and an input report both wait, they take turns. After each state the
search goes on behind its number, so no effect holds up another.

A device reset clears `StatePlaying` and takes back every state that waits. With `StateReportAtReset`
the driver then sets bit 0 of `StateWaiting`, and the state after the reset goes out.

On the USB/IP driver the SDK is the device itself. It keeps the states that wait in its own memory and
does not read the last three fields.

---

## Acknowledgement and wide frames

`Global\HIDMaestroInputAck<N>` tells the SDK what Windows has read:

| Offset | Field | Content |
|---|---|---|
| 0 | `DeliveredSeqNo` | `SeqNo` of the last input report Windows has taken |
| 4 | `Capabilities` | What the driver supports: acknowledgement 0x1, release reports 0x2, wide frames 0x4 |
| 8 | `ReleaseSeq` | Odd while the SDK writes the release reports |
| 12 | `ReleaseCount` | How many there are, up to 8 |
| 16 | Eight slots of 84 bytes | A length and up to 80 bytes each |

Release reports let go of everything: keys and buttons up, no motion, every finger lifted. The SDK
keeps them current for each keyboard, mouse and touch device. If your program ends with a key held,
the driver sends them, so the key does not repeat until the device is gone.

`Global\HIDMaestroWideFrames<N>` holds the same two things for long reports, since 2.4.0. Its first
1,024 bytes are one input report, which belongs to the `SeqNo` of the input section. The release
reports have their own counters at 1,024 and 32 slots from offset 1,040, each with a length and up to
1,024 bytes.

---

## Version section

`HIDMAESTRO_VERSION_INFO` in `driver/hm_contract.h`. The SDK writes its half before the device exists.

| Offset | Content | Written by |
|---|---|---|
| 0 | Layout version, 1 | SDK |
| 4, 8 | The oldest driver protocol the SDK works with, and its own: 4 and 4 | SDK |
| 12 | SDK version, four 16-bit numbers | SDK |
| 20 | Driver protocol: 5, and 0 until the driver has started | Driver |
| 24 | Driver version, four 16-bit numbers | Driver |
| 32 | Driver capabilities, as in the acknowledgement: 0x7 | Driver |
| 36 | The oldest SDK protocol the driver serves: 4 | Driver |
| 40, 44 | The companion's protocol and the oldest it serves | Companion |
| 48 | Identity tag: the 64-bit FNV-1a hash of the controller's [token](swdevice-and-pnp.md#stable-device-identity) in UTF-16LE. `HM_0000` gives `0x1FD048916B8D461F` | SDK |
| 56, 60 | What the driver or the companion could not read before it refused to start | Driver, companion |

The tag keeps a driver from reading another controller's settings. A device whose token does not match
the section of its number refuses to start.

| Protocol | Added |
|---|---|
| 1 | Input, output, force feedback and their events |
| 2, since 1.12.0 | The acknowledgement and the owner pipe |
| 4, since 2.0.0 | This section and the identity tag |
| 5, since 2.0.0 | The remove and removed events |

A create checks the numbers once its device has started. If the two sides do not fit, it removes the
device and throws `HMDriverVersionException`. `HMController.DriverVersion` is the driver's version, and
null on the USB/IP driver.

---

## Signal section

`HIDMAESTRO_SIGNAL` in `driver/hm_contract.h`, since 2.1.0. Signaling an event costs a system call, so
the SDK does it only when the other side waits.

| Offset | Field | Content |
|---|---|---|
| 0 | `LayoutVersion` | 1 |
| 4 | `DriverCaps` | 0x1: the driver counts its waiting workers |
| 8 | `CompanionCaps` | 0x1: the companion counts its waiting requests |
| 64 | `InputWaiters` | Workers of the driver that wait for the input event |
| 68 | `InputHandoff` | A report handed to a busy worker without a signal: its `SeqNo`, odd while not final, or 0 |
| 128 | `CompanionParked` | XInput requests the companion holds until something changes |

Before it waits, the worker counts itself in and then takes `InputHandoff`. If a report is there, it
reads the input section at once. After a report, the SDK signals if a worker is counted. Otherwise it
puts the report's number into `InputHandoff` and looks at the count once more. Both sides use full
memory fences, so one of them always sees the other, and no report is left lying.

The [design note](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/design/signal-gate.md)
has the proof and the measurements.

---

## Settings in the registry

What does not change with each report is in the registry, under `HKLM\SOFTWARE\HIDMaestro`. The SDK
writes it before the device exists.

| Key | Content |
|---|---|
| `Controller<N>` | The descriptor, vendor and product ID, names, the first input report's ID, and the table of [answers to feature requests](../profiles/report-formats.md#answers-to-feature-requests) |
| `Identity\<token>` | The number of the controller with this token |

Native code that writes reports for an SDK controller needs none of it. The SDK has written it by the
time `CreateController` returns.

---

*Last updated for HIDMaestro 2.4.5.*
