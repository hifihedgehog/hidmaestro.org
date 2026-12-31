# VR controllers

*A pair of virtual hands inside SteamVR, moved and pressed by your program.*

![A left VR controller drawn in lines of light and a right one that is solid](/assets/tiles/hands.jpg)

`HMVRController` puts a left and a right VR controller into SteamVR. Your program sets
their buttons, triggers, sticks and position, and receives their haptics. It can also read
where the headset is, so a game without VR can follow a lean of the head.

```csharp
HMVR.EnsureDriverRegistered();          // once, as administrator
using var hands = new HMVRController();

hands.HapticReceived += (_, e) =>
    Console.WriteLine($"{e.Hand}: {e.Amplitude} for {e.DurationSeconds} s");

var state = new HMVRState();
state.Left.StickY = 1f;                 // left stick forward
state.Right.Trigger = 1f;               // right trigger pulled
state.Right.Buttons = HMVRButton.TriggerClick;
hands.SubmitState(in state);            // both hands, once per frame

HMVRHmdPose head = hands.GetHmdPose();
```

`DurationSeconds` is what the game asked for, often a few milliseconds, and 0 for a single pulse. A
rumble motor does not start in that time. Hold each pulse for at least 50 ms when you pass it on to
one.

---

## What it needs

SteamVR, which is free and present on almost every computer that plays PC VR. HIDMaestro
never installs or starts it. On a computer without it `HMVR.IsSteamVRInstalled` is false, and
everything else works.

SteamVR also installs without the Steam client, through Valve's own command-line tool and
without an account:

```
curl -LO https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip
steamcmd +force_install_dir C:\SteamVR +login anonymous +app_update 250820 validate +quit
```

HIDMaestro finds an installation of the Steam client through the registry, and one from
`steamcmd` at `C:\SteamVR` or at the path you give to `HMVR.SetSteamVRPathHint`.

### Which games see the hands

Games for OpenVR, and games for OpenXR that run on SteamVR, which is the default on most
PCs. Games made for Oculus, and OpenXR games that run on Meta's own runtime, do not. Both
are closed to controllers from other makers.

---

## Why this is not an HMController

A VR controller is not a Windows device. It exists only inside a VR runtime, and a game asks
the runtime where the left hand is and what its trigger does. So this part of HIDMaestro is a
driver that SteamVR loads. It is in `HIDMaestro.Core.dll`, registered on first use, and it
creates no Windows device and no profile.

---

## The two classes

```csharp
public static class HMVR
{
    public static bool IsSteamVRInstalled { get; }
    public static bool IsSteamVRRunning { get; }
    public static string? SteamVRPath { get; }
    public static void SetSteamVRPathHint(string steamVrDir);   // administrator
    public static bool EnsureDriverRegistered();                // administrator
    public static void UnregisterDriver();                      // administrator
}

public sealed class HMVRController : IDisposable
{
    public HMVRController();                       // claims the channel to the driver
    public bool DriverConnected { get; }           // attached inside SteamVR
    public bool ControllersLive { get; }           // both hands are registered
    public void SubmitState(in HMVRState state);   // both hands, once per frame
    public event EventHandler<HMVRHapticEventArgs> HapticReceived;
    public HMVRHmdPose GetHmdPose();               // where the real headset is
}
```

`HMVRState` holds for each hand:

- `HMVRButton` flags: System, A and B with their touch forms, and the clicks of trigger, grip and stick
- trigger and grip from 0 to 1, and the stick from -1 to +1
- a position in meters and a rotation as a unit quaternion in SteamVR's standing space, with `PoseValid` set, if you want to place the hand yourself

Without a position the driver holds the hands in front of the headset, so pointing works by
looking. With one, your program places them, which is how a stick or a gyro moves a hand.

Any start order works. The driver looks for your program whenever SteamVR runs, and
`DriverConnected` and `ControllersLive` say how far they are. The hands exist only while a
program holds an `HMVRController`. When it ends, SteamVR shows them as disconnected within
seconds.

---

## Registering the driver

`EnsureDriverRegistered` writes the driver to
`%ProgramData%\HIDMaestro\openvr\hidmaestro` and adds the folder to SteamVR's list. A second
call does nothing. SteamVR reads the list when it starts, so a driver registered while it
runs loads the next time.

- The list belongs to the account your program runs as: the signed-in user after a normal administrator prompt, the administrator's own account when a standard user typed that password, and SYSTEM for a service. `VR_PATHREG_OVERRIDE` names another file when it is set.
- Only administrators and the system can change the driver. Everyone else can read it, since SteamVR runs as the user. A folder that someone else owns is moved aside.
- When the list cannot be updated, for example while SteamVR holds the file or another program holds one of the folders open, the call throws `InvalidOperationException` with the cause inside. The registration is then as it was before.

---

## Which device is which hand

SteamVR keeps two things apart: a device, and the hand it plays. Haptics go to a device.
Games ask for the left or the right hand, and SteamVR decides which device plays it. It
prefers the device with the higher hand priority
(`Prop_ControllerHandSelectionPriority_Int32`), and HIDMaestro sets 1000 for both hands
([issue #51](https://github.com/hifihedgehog/HIDMaestro/issues/51)).

So while your program runs, the virtual hands take the place of real controllers. To let the
real ones keep it, set a negative number in `steamvr.vrsettings`:

```json
"driver_hidmaestro": {
   "hand_selection_priority": -1000
}
```

The driver writes the number it used to `vrserver.txt`, and says whether it came from the
settings.

---

## Older games and background tools

Some programs read controllers through the older call `IVRSystem::GetControllerState`. The
driver serves it too, with the layout that Valve's own controllers use:

| Slot | Control |
| --- | --- |
| Axis 0 | Stick position, and `k_EButton_Axis0` for its click |
| Axis 1 | Trigger, and `k_EButton_Axis1` for its click |
| Axis 2 | Grip, and `k_EButton_Axis2` and `k_EButton_Grip` for its click |
| `k_EButton_A`, `k_EButton_ApplicationMenu` | A and B, with touch |
| `k_EButton_System` | System |

When such a program reads zeros while the hands move, check two things:

- SteamVR gives this state only to the program that has its input focus, which `IVRSystem::IsInputAvailable()` tells. On a computer with no VR game running nobody has the focus, and every reader gets zeros.
- The layout belongs to the left and the right hand, so a device without one reads empty.

---

## How games name them

The controllers call themselves `hidmaestro_controller`, made by HIDMaestro, with the serial
numbers `HMVR-LEFT-0001` and `HMVR-RIGHT-0001`. Games that let you assign controls in SteamVR
work at once. Games that know only certain controllers, such as the Index or the Vive wands,
need a layout from the community or one you make in SteamVR's own settings.

---

## What is tested

Battery scenario S50 runs SteamVR without a headset and checks the whole way: the driver
registered and loaded, both hands connected and in their roles, a haptic pulse from a game
to the right hand's event, your program closed and started again, and the older call, which
followed every axis and button 90 times a second. The probe is `test/probes/vr_controller_smoke`.

Not tested, since it needs a headset: input read back through the control assignments of a
real game, and how the hands feel in one.

---

*Last updated for HIDMaestro 2.4.5.*
