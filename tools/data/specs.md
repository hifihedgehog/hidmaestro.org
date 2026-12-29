# Devices {devices}

## {profiles} real devices
Gamepads, wheels, pedals, flight sticks, arcade sticks, keyboards and mice from {vendors} vendors. Each is a JSON file with the device's vendor and product ID, its name and its HID descriptor. {ready} can be created as they are. The other {waits} carry the names and IDs and wait for a descriptor. [The whole list](/docs/profiles/catalog/) names each one.

## The identity of the real device
Vendor and product ID, product name, descriptor, axes, buttons, trigger behavior and bus come from the profile. SDL finds the pad in its database, Steam and Chrome recognize it, and joy.cpl shows the right name. A Bluetooth controller carries the hardware IDs of a real one, for classic Bluetooth or for Bluetooth LE.

## One device in every API
DirectInput reads the right axes and buttons. XInput reads separate triggers in one slot. SDL3, GameInput and Windows.Gaming.Input each see one controller, Raw Input lists it too, and a browser gets a standard gamepad. [What each API reads](/docs/reference/cross-api-coverage/) is in the documentation.

## Devices are data
Neither the SDK nor the drivers hold code for a single device. Sony's calibration answers, the Switch Pro's handshake and the four ports of the GameCube adapter are profile data, run by mechanisms that any profile can use. A test fails when a device name or an ID is compared anywhere in the code.

## Copy one you own
HMDeviceExtractor reads the descriptor that Windows parsed from a device on your PC and returns a profile you can create at once. The [Profile Extractor](/docs/profiles/profile-extractor/) in the ZIP does the same in a window, without a line of code.

## Build one from nothing
HidDescriptorBuilder and HMProfileBuilder make a stick, a wheel or an arcade panel with the axes, buttons and resolution you name. Or take the DualSense and ship it with a sixteenth button: Windows, Steam and games go on seeing a DualSense. [Custom profiles](/docs/profiles/custom-profiles/) shows both.

## A mistake names its place
An unknown key, a key written twice or a value that cannot be right stops the file it stands in and no other. ProfileLoadIssues gives the path in the JSON and the reason. HIDMaestroProfileCheck in the ZIP prints the same at a prompt.

## The same device every time
A virtual controller keeps its device paths, its container and its serial number when you create it again, restart the program or the PC, or update the driver. A game that stored a binding finds it again. Give the controller a key of your own, or let its index be the key.

## The revision on sale today
A DualSense from 2020 calls itself Wireless Controller, one made today says DualSense Wireless Controller, and both report the same version number. The profile dualsense takes today's name, and dualsense-bt keeps the first one.

## Several at once, changed at any time
There is no fixed limit. Six different controllers at once are part of the tests, each in its right place in every API. XInput itself stops at four. Controllers come, go and change their profile while your program runs, and the PC never restarts.

# Controllers {controllers}

## The questions a game asks first
Before a game with PlayStation support uses a DualSense, it asks for the firmware, the pairing and the calibration of the motion sensors. Zeros make it give up, so a pad can work in Steam and stay invisible to the game. HIDMaestro answers each question with real values, checked against Linux's own PlayStation driver.

## Triggers that report back
A DualSense tells the game which effect runs on each of its adaptive triggers and how far the pull has come in it. The virtual DualSense and DualSense Edge do the same, so a game can read that a trigger's weapon has fired. Your program does nothing for it. [Output](/docs/sdk/output-passthrough/) has the details.

## PlayStation pads with their sound
Three profiles bring the whole USB device: the DualSense and the DualSense Edge with speaker, haptics and microphone, and the DualShock 4 v2 with its headset jack. Windows shows the pad's own speaker and microphone. The haptic track that a game writes reaches your code on channels 3 and 4, as soon as Windows sends it or as the device plays it. [Controller audio](/docs/sdk/usb-audio-composite/) has the details.

## A DualShock 3 that feels pressure
The form in which PCSX2 and RPCS3 read the pad on Windows. The face buttons, the shoulder buttons and the D-pad each take a pressure from 0 to 255, and motion, battery, rumble and the player lights come along. SDL, set up the way PCSX2 does it, reads every axis back. The two emulators themselves have not been tried. See [DualShock 3](/docs/sdk/dualshock-3/).

## Switch Pro Controller
Programs talk to this pad before they read it, and they stall when nobody answers. HIDMaestro answers from the profile: calibration, modes, and motion every 15 ms, like the pad itself. Its descriptor comes from a real pad's Bluetooth record. SDL and Steam take it for a Pro Controller over Bluetooth, with rumble.

## Switch 2 Pro Controller
The pad as it appears over USB, with both interfaces and a real pad's descriptors byte for byte. Steam and SDL start it with the pad's own commands and read its gyro and accelerometer, and rumble comes back decoded. DirectInput and browsers see a pad that never moves, as they do with the real one. A plain profile is there for them. See [Switch 2 Pro](/docs/sdk/switch2-pro/).

## The GameCube adapter
Nintendo's four-port adapter for Dolphin and Slippi, each port with its own connection, input and rumble. BindWinUsb() binds Windows' USB driver to this one virtual adapter, so nobody needs Zadig. The adapter code of both emulators, compiled unmodified, reads all four ports. See [GameCube adapter](/docs/sdk/gamecube-adapter/).

## Steam Deck
The Deck's controller with all five interfaces of a real unit. Steam files it under Valve's own hardware, with gyro, trackpads and the Deck's button pictures. Its reports leave every 4 ms on a clock of their own, whatever rate your program submits at.

## Both Steam Controllers
The wired one from 2015, with every descriptor from a real unit, and the one from 2026. Motion goes in as g and degrees per second, and each virtual unit has a serial number of its own, so Steam keeps separate settings for it. With Steam on the PC the 2026 controller reports the firmware that Steam's updater carries, and no update is offered. See [Steam Deck and Steam Controllers](/docs/sdk/steam-devices/).

## Xbox, from the 360 to the Series
The wired, wireless and Bluetooth pads. Each takes one XInput slot with two separate triggers, and Windows.Gaming.Input reads one gamepad. On the USB/IP driver Windows binds its own Xbox drivers to them, the same ones a real pad gets.

# Keyboards, mice and touch {keyboards-mice-touch}

## {keyboards} keyboards and {mice} mice
From 32 vendors, each with the report descriptor of the real device's keyboard or mouse interface. Raw Input lists each one as its kind, Scroll Lock pressed on a virtual keyboard turns Scroll Lock on, and the mouse moves the pointer. See [Keyboards and mice](/docs/sdk/keyboards-and-mice/).

## Every report arrives
A gamepad reports a state, so the newest one is enough. A mouse reports steps and a keyboard reports presses, and each one has to arrive. The driver confirms every report Windows took before the next goes out, up to 1,000 a second. A burst of 600 steps lost none, and neither did four mice sending at once.

## Clicks while a key is down
A mouse in the PC's own container loses clicks. Measured on Windows 11, its left button was dead for as long as a letter was held. Every virtual mouse has a container of its own, so W and the left button work together.

## Nothing stays held
When a program exits or ends on an unhandled exception with a key, a button or a finger down, HIDMaestro lets go of it. On the UMDF2 driver that holds for a program that is killed too.

## The lights of a keyboard
Num Lock, Caps Lock and Scroll Lock reach your code as an event with each change, and their first state is there when the keyboard is.

## Pointers that jump, buttons past five
An absolute pointer takes a position from 0 to 32767 where a mouse takes a step. A mouse can also carry more than the five buttons that Raw Input knows, in a second collection for the rest.

## Touchscreens
Up to 20 contacts in one report, each with its ID, position, size and pressure, and more contacts in several reports. A real screen's descriptor works the same way. A finger that your program leaves out of a submit is lifted where it was. See [Touch and pen](/docs/sdk/touch-and-pen/).

## Precision touchpads
Windows asks a touchpad for its certification and its capabilities before it turns the gestures of a precision touchpad on. The virtual one answers both.

## Pens
Tip, buttons, pressure and tilt, in the layout of Microsoft's sample pen. On a Surface Pro the pointer stood where the pen was within 16 ms of each submit.

# What comes back {output}

## Rumble, force feedback and lights
What a game writes to a controller reaches your code as an event about 0.15 ms later: rumble, force feedback, trigger effects, lightbar and player lights, as raw bytes and as decoded values. Passing it on to a real controller is your program's part. See [Output](/docs/sdk/output-passthrough/).

## Force feedback wheels
A DirectInput game talks to a wheel in HID PID 1.0, creates its effects there and waits for answers. HIDMaestro gives them, so the game finds a wheel with force feedback. It can hold 40 effects at once, each under its own number, and your program tells it when one has ended. Flight sticks and gamepads can have force feedback too. See [Force feedback](/docs/sdk/force-feedback/).

## Reports while nothing moves
21 profiles repeat their last report at rest, because the real device does: a DualSense over Bluetooth every 1.25 ms, a DualShock 4 every 4 ms. All others cost no measurable processor time while they rest.

## A handler that fails
An exception in one of your event handlers is dropped, and the next handler runs. Set HIDMAESTRO_DIAG=1 and each one goes into a log.

# VR {vr}

## Two hands for SteamVR
A left and a right controller with SteamVR's own hand roles, for OpenVR games and for OpenXR games that run on SteamVR. They are there while your program runs. SteamVR has to be on the PC, and it needs neither the Steam client nor a headset. See [VR controllers](/docs/sdk/vr-controllers/).

## Haptics and the head
Each haptic pulse that a game plays reaches your code with the hand it was meant for. GetHmdPose() tells where the headset is, so a head can be an input too.

# Speed {speed}

## {latency} from your call to the game
The median of 10,000 single presses on a Lenovo Legion Pro 7, from SubmitState until XInput reads the button. It is the middle one of twelve runs, and no press in them took a millisecond. One command measures it on your PC: HIDMaestroTest.exe latency xbox-360-wired. [How it is measured](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/testing/latency.md) is written down.

## Shared memory
On the UMDF2 driver a report goes from your program to the driver through memory that both see, and every submit wakes the driver at once. There is no socket and no fixed interval in the way. The USB/IP driver uses a connection that never leaves the PC. Input and sound keep their pace on it while the processor is fully busy.

## From start to first controller
A program has its first controller about half a second after it starts, when the driver is in place. InstallDriver() sees that in 40 to 60 ms, creating a DualShock 4 takes about 0.2 seconds, and an Xbox 360 controller about 0.4.

## After a crash
When a program is closed by force, its next start removes what it left and has a controller again in about 2.3 seconds, measured with the kind that takes longest to remove.

## Every release, timed
20 paths are timed against the release before, from process start to the last report. [Performance](/performance.html) shows each of them since 1.12.0, the slower steps included.

# On the PC {on-the-pc}

## One DLL
HIDMaestro.Core.dll holds all profiles, both drivers and their helpers for x64 and ARM64, in {dll}. It takes what the PC needs. No second package, no setup program, nothing for your users to find.

## InstallDriver()
One call makes a certificate on the PC, signs the driver with it and installs it. It needs no test mode and no restart. When the driver is current the call does nothing. It replaces an older one and never goes back from a newer one. See [Installation](/docs/start/installation/).

## User mode
HIDMaestro's own code runs in user mode, where a bug cannot crash Windows. For most profiles on x64, no kernel-mode driver is installed at all.

## The USB/IP driver
A device with sound has to be a USB device, and Windows on ARM64 does not install a self-signed user-mode driver. For these, HIDMaestro carries the host controller of [usbip-win2](https://github.com/vadimgrn/usbip-win2) 0.9.8.1, a signed kernel-mode driver, unchanged and checked against its hash. It goes in the first time it is needed, and no other USB device drops.

## Windows on ARM64
Every profile runs there, and your program needs no change. Windows' own drivers bind each device, and SDL still reads a Bluetooth pad as Bluetooth. See [Platform support](/docs/start/platform-support/).

## Programs side by side
Any number of programs can use HIDMaestro at once. Each owns its controllers and leaves the others alone, the newest driver serves them all, and a cleanup removes only what a closed program left. See [Programs side by side](/docs/sdk/programs-side-by-side/).

## Taking it off again
HIDMaestroUninstall.exe, or one call from your own uninstaller, takes the controllers, the drivers, the certificate, the files and the registry keys, and puts shared Windows keys back as they were. --preview lists everything and changes nothing. See [Removing HIDMaestro](/docs/start/removing-hidmaestro/).

## NativeAOT and single files
The SDK runs in NativeAOT, trimmed and single-file programs on x64 and ARM64. A NativeAOT program has the whole catalog loaded 17 ms after it starts.

## What it runs as administrator
Everything of that kind lies in a folder that only administrators and the system can write to, and its SHA-256 is checked before each use.

## What it needs
Windows 10 or 11 on x64, or Windows 11 on ARM64. .NET 10, a 64-bit program, and administrator rights to create a device.

# Tested {tested}

## {scenarios} scenarios
They create, swap and remove controllers, kill programs in the middle, and read each device back through every API above. Version 2.4.5 passed all 116 on a Lenovo Legion Pro 7. On an ARM64 Surface Pro it passed 112 and skipped 4. See [Testing](/docs/reference/testing-and-verification/).

## Judged by the programs people use
The Steam client has to claim each of Valve's controllers, and its firmware updater has to leave them alone. Dolphin's and Slippi's own code reads the GameCube adapter. A stock SDL has to bind each pad with the right one of its drivers.

## Four systems
A Lenovo Legion Pro 7 with a Ryzen 9 9955HX3D, a desktop PC with a Ryzen 9 9950X3D, a Microsoft Surface Pro with a Snapdragon X2 Plus, and a MeLE PCG02 GLE, a stick PC with a Celeron J4125 on Windows 10.

# Limits {limits}

## Windows only
There is no Linux and no macOS build.

## Consoles' own locks
Online play on a PlayStation or a Switch asks the controller for a chip that only real hardware has. HIDMaestro does not imitate it.

## Anti-cheat
Kernel-level anti-cheat can detect a virtual device. HIDMaestro does not hide that a device is virtual.

## One interface of a keyboard or mouse
Its profile carries the interface that types or points. The ones that a vendor's settings program talks to are not there.

## Reports only a vendor knows
A profile answers the feature reports in its table. Any other goes unanswered.

## Programs built on 1.x
One of those removes every HIDMaestro device on the PC when it starts, so it has to move to 2.0 or newer. [Moving from 1.x](/docs/start/migration/) lists every change.
