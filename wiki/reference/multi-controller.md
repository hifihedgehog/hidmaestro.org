# Several controllers

*How many controllers can run at once, which numbers they get, and what each of them costs.*

HIDMaestro's own driver sets no limit. The [USB/IP driver](../start/platform-support.md#what-differs-between-the-two)
has 30 ports for the whole computer. The programs and interfaces that read the controllers have limits of
their own:

| Read through | At most | Order |
|---|---|---|
| XInput | 4, Xbox controllers only | The order in which you created them |
| Chrome and Edge | 8 since version 155, 4 before | The order in which the browser finds them |
| DirectInput, Raw Input, HIDAPI, SDL, `Windows.Gaming.Input` | No limit | The order in which Windows lists them |

XInput's four slots belong to all Xbox controllers on the computer together, real ones and other
programs' included. A fifth one works everywhere except in XInput, and takes the first slot that
becomes free. Controllers of other kinds use no slot, so four Xbox controllers and any number of
DualSense controllers go together.

---

## Numbers

`CreateController` takes the lowest free slot of your context, starting at 0. `CreateControllerAt(5,
profile)` takes a certain one. The number is yours alone: XInput's slots and the numbers in Windows'
**Game Controllers** window are given by Windows.

`HMController.TransportIndex` is the controller's number on the whole computer. It is the same as the
slot unless another program with HIDMaestro uses that number already. The shared memory and the
settings of a controller carry it in their names ([How programs share a
computer](coexistence.md#transport-index)).

A controller that should be recognized again the next time gets a key of its own:

```csharp
var pad = ctx.CreateController(profile, "myprogram:player-1");
```

Without a key its identity comes from the transport index, which can change when another program is
running. [Stable device identity](swdevice-and-pnp.md#stable-device-identity) shows what depends on it.

---

## Creating them in order

```csharp
var controllers = new List<HMController>();
foreach (var id in new[] { "xbox-360-wired", "xbox-360-wired", "dualsense" })
    controllers.Add(ctx.CreateController(ctx.GetProfile(id)!));

ctx.FinalizeNames();
```

Create one controller after the other. Windows and XInput number them as they appear, so creating
them from parallel tasks gives another order at every start. It saves no time either, because only one
device can be registered at a time.

`FinalizeNames` writes the names of all controllers once more. While Windows sets up the second
controller it can give the first one a general name such as "Game Controller", and this puts the right
one back. Call it again after each controller you add later.

For removing several at once see [Lifecycle and teardown](lifecycle-and-teardown.md#several-at-once).

---

## What each one costs

On HIDMaestro's own driver every device has a process of its own, `WUDFHost.exe`. An Xbox 360
controller is two devices and has two. A driver process that is busy or ends has no effect on the
other controllers.

These figures are from HIDMaestro 2.4.3 on a Lenovo Legion Pro 7 with a Ryzen 9 9955HX3D. Six
controllers ran at once: two Xbox Series controllers over Bluetooth, two Xbox 360 controllers and two
DualSense controllers.

| | |
|---|---:|
| Creating all six | 2.6 s |
| Removing all six | 1.6 s |
| Driver processes | 8 |
| Private memory of each process | 2 MB |
| Processor time of all eight, at 250 inputs a second | 18% of one core |
| Processor time of all eight, with no new input | 6% of one core |

The load with no new input comes mostly from the DualSense profiles, which go on sending reports as
the real controller does.

---

## What is tested

| Scenario | Controllers |
|---|---|
| `S07_Multi_CreateAll_Idle` | Four different ones, created, left alone and removed |
| `S08_Multi_SwapOneSlot` | Four Xbox 360 controllers, one of them exchanged |
| `S09_Multi_SwapAllSlots` | The same, each exchanged for another kind |
| `S10_Multi_RemoveOne` | Three, one of them removed |
| `S11_Multi_MultipleXinputhid` | Three kinds that use Windows' own Xbox driver |
| `S15_Multi_SixControllers` | Six, more than XInput has slots for |
| `S19_Multi_RapidMultiSlotSwap` | Four, exchanged one right after the other |
| `S20_Multi_HeterogeneousCascade` | One of each kind, all removed together |
| `S23_Multi_CustomInMix` | Five, one of them built in code |
| `S71_Coexistence` | Controllers of several programs side by side |

---

*Last updated for HIDMaestro 2.4.5.*
