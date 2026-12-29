# Testing and verification

*The 116 scenarios every release has to pass, how to run them, and a script that checks one running controller.*

Every release passes the same suite of scenarios on real computers, with the files that go into its
ZIP. Most of them create controllers and read them back the way games do. The others compare the
SDK's bytes with recordings of real devices, or with what SDL, Linux and other projects expect.
[Platform support](../start/platform-support.md#validation) lists the computers and their results.

---

## Running the suite

The suite needs a PowerShell that runs as administrator, and the test program and its helpers built
from the source. `scripts\pre-tag-validate.cmd` builds everything and then runs all of it.

```powershell
# everything
.\test\regression\regression_battery.ps1

# one scenario
.\test\regression\regression_battery.ps1 -Filter 'S08*'

# stop at the first failure, as before a release
.\test\regression\regression_battery.ps1 -StopOnFailure

# every controller on the USB/IP driver
.\test\regression\regression_battery.ps1 -Backend Usbip
```

All 116 take 52 minutes on a Lenovo Legion Pro 7. The exit code is 0 when all of them pass.

A scenario passes when its own checks do and no controller is left in Windows afterward. When one
fails, the suite prints what is left, and `%TEMP%\HIDMaestro\teardown_diag.log` has every step of
every removal.

The suite runs beside other work. It waits for programs that use HIDMaestro themselves, because their
controllers would change what it measures. Steam has to be closed at the start.

A scenario that needs something the computer lacks is skipped and says what it needs. These are a
Steam client, SteamVR, a desktop session, Windows Sandbox and builds of SDL beside the source folder.
On slow computers `HIDMAESTRO_TIMEOUT_SCALE=2` doubles every time limit.

---

## The test program

`HIDMaestroTest.exe` is in every release ZIP. The commands that create or remove devices ask for
administrator rights and end other copies of the program first.

| Command | What it does |
|---|---|
| `emulate <id> …` | Creates one controller or several and moves their sticks and buttons |
| `emulate-file <path>` | Creates a controller from a JSON file for three minutes |
| `list`, `search <text>`, `info <id>` | Shows the catalog, or one profile with the fields of its report |
| `backend <id> …` | Says which driver each profile runs on here |
| `latency <id>` | Measures the time from `SubmitState` until XInput reads a button. An Xbox 360 controller took 82 µs on the Legion Pro 7 |
| `xusb-vibrate <slot>` | Sends rumble to an XInput slot |
| `extract-profile` | Lists the HID devices of the computer. With a vendor and a product ID it writes that device's profile |
| `cleanup` | Removes every HIDMaestro controller, and the driver unless you add `--keep-install` |

While `emulate` runs, it takes commands from the keyboard:

| Typed | Effect |
|---|---|
| `0 dualsense` | Controller 0 becomes a DualSense, and the others stay |
| `remove 1` | Controller 1 leaves |
| `pause`, `resume` | Input stops, and goes on |
| `park 0 0.5 0` | The left stick of controller 0 stays halfway to the right. `park off` ends it |
| `quit` | Removes the controllers and ends the program |

---

## Checking one controller

`scripts\verify.py` reads running controllers through XInput, DirectInput, HIDAPI,
`Windows.Gaming.Input` and a browser. Start some controllers in one terminal and the script in another:

```cmd
HIDMaestroTest.exe emulate xbox-360-wired dualsense
```

```cmd
pip install hidapi winrt-Windows-Gaming-Input winrt-Windows-Foundation
python scripts\verify.py --controllers 2
```

It prints one line for each interface and exits with 0 when all agree:

```text
XInput:      PASS  1/1 slot(s) live (slot0 pkt=361 LX=-30120 LY=-1272)
DirectInput: PASS  2 device(s) (VID=0x045E PID=0x028E Axes=5, VID=0x054C PID=0x0CE6 Axes=6)
HIDAPI/SDL3: PASS  1 IG-filtered (XInput backend), 1 live (PID=0x0CE6 Bus=USB)
HID order:   PASS  2 device(s) in creation order: [0, 1]
```

For the browser part it opens a small Edge or Chrome window and clicks in it, since a browser gives
controllers only to a page someone has used. `--no-browser` leaves that part out.

---

## The scenarios

Scenarios marked *no device* only compute and compare. The others create devices. The number S86 is
not in use. The [description in the repository](https://github.com/hifihedgehog/HIDMaestro/blob/master/test/regression/README.md)
has every check of each scenario.

### Creating, exchanging and removing

| | What it does |
|---|---|
| S01 | Xbox 360, Xbox Series over Bluetooth and Xbox 360 again in one slot |
| S02 | The same with a fourth exchange |
| S03 | Eight exchanges in one slot |
| S04 | The Xbox Series controller first |
| S05 | Five kinds of controller, one after the other in one slot |
| S06 | The same profile twice in one slot |
| S07 | Four kinds at once, left alone and removed |
| S08 | Four controllers, one of them exchanged |
| S09 | Four controllers, each exchanged for another kind |
| S10 | Three controllers, one of them removed |
| S11 | Three kinds that use Windows' own Xbox driver |
| S12 | A program closed by force, then a new start that removes what is left |
| S13 | The same controllers in a second program after the first has ended |
| S14 | Four exchanges without a pause |
| S15 | Six controllers, more than XInput has slots for |
| S16 | Two profiles with the same IDs, one after the other |
| S17 | A program closed by force in the middle of a removal |
| S18 | Three profiles in turn, each of them coming back |
| S19 | Four controllers exchanged right after one another |
| S20 | One of each kind, all removed together |
| S21 | A profile built in code |
| S22 | The same, exchanged for three catalog profiles |
| S23 | Five controllers, one of them built in code |
| S114 | What a create hands back stays as it is while another program reads XInput |

### Input

| | What it does |
|---|---|
| S27 | The d-pad of an Xbox 360 controller in XInput |
| S28 | Hats with 8, 16 and 360 steps, *no device* |
| S33 | The kind of trigger each profile has, *no device* |
| S34 | Each trigger arrives as it was sent |
| S36 | Any axis by its name, *no device* |
| S37 | Every profile's layout agrees with its descriptor |
| S40 | Every control of the Xbox 360 pads, wheels, flight stick and guitars lands where Windows' own driver puts it, *no device* |
| S41 | The triggers in the state XInput reads, *no device* |
| S84 | Sending input allocates no memory |
| S90 | Every raw value of every conversion comes back unchanged, *no device* |
| S91 | Sony, Valve and Nintendo reports equal their recorded bytes, *no device* |
| S112 | What each profile's axes are called, where they rest and which way they count |

### Force feedback and events

| | What it does |
|---|---|
| S24 | The force feedback reports one at a time: the pool, the state, the numbers of new effects and a full pool |
| S25 | The numbers 1 to 40, the 41st effect refused, numbers freed in three ways, a reset, and two controllers with numbers of their own |
| S26 | A constant force from a DirectInput program, every report with its effect's number |
| S35 | The SideWinder Force Feedback 2: its descriptor against the real stick's, its pool and the numbers of its effects |
| S117 | A DirectInput game, 64-bit and 32-bit, on a joystick and a gamepad: every report arrives as it was sent, and the game learns when an effect has ended |
| S85 | An exception in one of your event handlers stops nothing else |

### PlayStation controllers

| | What it does |
|---|---|
| S29 | The DualSense's Bluetooth input report, *no device* |
| S30 | Bluetooth output reports, written and read back, *no device* |
| S31 | The DualShock 4's output reports, *no device* |
| S32 | The checksums and version numbers of the Bluetooth profiles, *no device* |
| S38 | Sticks and triggers in the Bluetooth reports, *no device* |
| S46 | Motion calibration, pairing and firmware answers |
| S49 | Mute button, back paddles and Fn buttons, *no device* |
| S63 | The DualShock 4's reports as SDL and Linux read them |
| S64 | The DualShock 3 with pressure-sensitive buttons |

### Nintendo controllers

| | What it does |
|---|---|
| S47 | The Switch 2 Pro Controller's profile against its two sources, *no device* |
| S48 | The Switch 2 Pro Controller in SDL 3 |
| S65 | The Switch 2 Pro Controller with motion, against a recording of a real one |
| S79 | The GameCube adapter's descriptors against a real adapter |
| S80 | The GameCube adapter's protocol |
| S81 | The GameCube adapter's WinUSB driver |
| S82 | The GameCube adapter in the code of Dolphin and Slippi |
| S83 | The GameCube adapter in SDL |
| S97 | A Joy-Con built from the Switch Pro Controller's parts, *no device* |
| S98 | The Switch Pro Controller's protocol |
| S99 | The Switch Pro Controller before a program greets it |
| S100 | The Switch Pro Controller in SDL 3 |

### Xbox controllers

| | What it does |
|---|---|
| S57 | `Windows.Gaming.Input` lists an Xbox 360 controller once, and no XInput slot comes back after a removal |
| S60 | The battery of an Xbox 360 controller in XInput and SDL |
| S105 | The Xbox 360 profiles as USB devices under Windows' own driver |
| S106 | The wired Xbox One S controller as a USB device under Windows' own driver |
| S109 | All ten Xbox 360 profiles on each driver |
| S110 | The battery behind the wireless receiver |
| S111 | `Windows.Gaming.Input` lists each of the ten once |
| S113 | The five Bluetooth Xbox controllers on both drivers, and copies of Xbox controllers with a descriptor or maps of their own |

### Steam controllers and SInput

| | What it does |
|---|---|
| S51 | The descriptors and answers Steam asks for, *no device* |
| S52 | Input of the Steam Deck and both Steam Controllers |
| S53 | The same in SDL |
| S54 | The Steam client takes each one and knows its model |
| S55 | Three models at once, and two of one |
| S56 | Your own finished reports on the 2026 Steam Controller |
| S62 | Steam's firmware updater finds the 2026 controller up to date |
| S103 | The two SInput profiles against SDL's SInput driver |

### Keyboards, mice, touch, pens and VR

| | What it does |
|---|---|
| S50 | VR controllers in SteamVR |
| S68 | Another SteamVR driver under HIDMaestro's name, *no device* |
| S69 | Keyboard and mouse descriptors and reports, *no device* |
| S70 | Keyboards and mice through Raw Input |
| S116 | Touchscreens, touchpads and pens |

### USB devices and the USB/IP driver

| | What it does |
|---|---|
| S42 | The descriptors of every USB device, *no device* |
| S43 | The USB/IP protocol, *no device* |
| S44 | The packaged driver is the expected one, byte for byte, *no device* |
| S45 | A DualSense with its speakers through Windows' own USB drivers |
| S73 | The USB/IP driver installed, used and removed in Windows Sandbox |
| S107 | One profile on both drivers |

### Identity

| | What it does |
|---|---|
| S58 | How names and numbers come from a key, *no device* |
| S59 | One controller of each kind keeps its identity through five lives |
| S66 | Registry keys shared with real devices go back to what they were |
| S67 | What `Windows.Gaming.Input` reads |
| S108 | Bluetooth profiles read as Bluetooth devices on each driver |
| S115 | All 247 ready profiles are read under the right names, manufacturers and IDs |

### Living with others

| | What it does |
|---|---|
| S39 | Another program's device survives a cleanup |
| S71 | Programs with HIDMaestro side by side |
| S72 | Files that run as administrator lie where only administrators can write |
| S77 | Creates and removals wait for Windows' own notifications, and a `Dispose` removes each device once |
| S101 | Removing HIDMaestro from a computer |
| S102 | The SDK's background loops survive an error, *no device* |
| S104 | Whether Windows allows installing the driver, and which one `Auto` picks |

### Builds, profiles and code

| | What it does |
|---|---|
| S61 | The driver's catalog and signature for x64 and ARM64, *no device* |
| S74 | The SDK in a NativeAOT program |
| S75 | The SDK in a trimmed, single-file program |
| S76 | Every profile reads the same with generated JSON code, *no device* |
| S78 | What a build of the SDK carries |
| S87 | The declarations of the Windows functions the SDK calls |
| S88 | Neither the SDK nor the drivers know any device by name, *no device* |
| S89 | Reports equal those of the version before profiles were data, a D-pad set in any of its four fields gives the same one, and a stick or trigger moves alone, *no device* |
| S92 | A faulty profile is refused with the place of its mistake, *no device* |
| S93 | The driver reads its settings on every way it can start |
| S94 | Report programs computed in three ways, *no device* |
| S95 | The protocol engine and the device clock, *no device* |
| S96 | Catalog data against its sources, and the descriptors the profile extractor rebuilds against Windows' own parser, *no device* |

---

*Last updated for HIDMaestro 2.4.5.*
