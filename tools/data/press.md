The press page, press/fact-sheet.txt and the captions in the picture files.
tools/build_press.py writes all three. At a release, change the date, the
second half of the news, the first rows of Releases and the row "Tested with".

# Top
date: 2026-12-28
title: HIDMaestro 2.4
lede: The free SDK for controllers that do not exist and that Windows takes for real. This page has the texts, pictures and facts for your story.

# News

## Virtual controllers. | Real identity.
picture: dualsense-half
HIDMaestro is a free C# SDK. A Windows program creates game controllers with it that have the name, the IDs, the layout and the habits of a real device, and Windows, games, Steam and browsers take each one for that device. {profiles} devices come with it: gamepads, wheels, flight sticks, keyboards and mice from {vendors} vendors. Each is a file that anybody can read, copy and change. What a game sends back, from rumble to the sound for a DualSense's speaker, reaches the program as an event. HIDMaestro is open source under the MIT license, and commercial products may ship it.
[Specifications](/specs.html) [Quick start](/docs/start/quickstart/)

## Fingers, gestures | and a pen.
picture: touch
Version 2.4 brings touchscreens, precision touchpads and pens to HIDMaestro. A virtual touchpad answers what Windows asks before it turns gestures on, a touchscreen takes up to 20 fingers in one report, and a pen has its pressure, its tilt and its buttons. It came out on November 25, 2026. HIDMaestro has since learned every form in which a game writes to a DualSense over Bluetooth, and Xbox controllers carry the names that Windows gives the real ones. Since December 24, 2026 a virtual mouse delivers its clicks while somebody types. The newest build is 2.4.5 of December 28.
[Release notes](https://github.com/hifihedgehog/HIDMaestro/releases) [Touch and pen in the documentation](/docs/sdk/touch-and-pen/)

# Pictures
The devices are renderings. The names, the numbers and the seats in the chart are those of HIDMaestro 2.4.5.

- hidmaestro-dualsense | Half drawn, half real | A DualSense at the moment its profile becomes a device. | A DualSense whose left half is drawn in thin lines of light and whose right half is solid, with a glowing seam between them
=
- hidmaestro-what-programs-read | What each program reads | One virtual DualSense, and what HID, SDL3, Chrome, Windows.Gaming.Input and DirectInput say about it. | A DualSense beside a list of five programming interfaces, each with the name, the ID or the layout it reads
- hidmaestro-344-profiles | The orchestra | One seat for each of the 344 profiles. The 247 filled ones can be created as they are. | A half circle of 344 dots like the seats of an orchestra, with a conductor who holds a gamepad in front
=
- hidmaestro-xbox-series | Xbox Series controller | It takes one XInput slot, with two separate triggers. | An Xbox Series controller, the left half drawn in light, the right half solid
- hidmaestro-switch-2-pro | Switch 2 Pro Controller | Steam and SDL start it with its own commands and read its motion. | A Switch 2 Pro Controller, the left half drawn in light, the right half solid
- hidmaestro-dualshock-4 | DualShock 4 | Its reports leave every 4 ms at rest, as the real one's do. | A DualShock 4, the left half drawn in light, the right half solid
=
- hidmaestro-rumble | Rumble | What a game writes to the controller reaches the program that made it. | A white Xbox Series controller that shakes, with blue outlines at both sides
- hidmaestro-controller-sound | Sound from the controller | A virtual DualSense has the speaker, the haptics and the microphone of the real one. | A dark DualSense with rings of light that spread from its speaker
=
- hidmaestro-keyboard-and-mouse | Keyboards and mice | 51 keyboards and 52 mice, each with the report descriptor of the real one. | A keyboard and a mouse, their left halves drawn in light, their right halves solid
- hidmaestro-touch-and-pen | Touchscreens, touchpads and pens | New in 2.4: up to 20 fingers in one report, and a pen with pressure and tilt. | A tablet with five touch points on the drawn half and a pen line on the solid half
=
- hidmaestro-how-it-works | How it works | Input goes one way, and what a game sends back comes the other way. | A diagram: your program on the left, HIDMaestro in the middle and the programs that read the controller on the right
- hidmaestro-vr-controllers | VR controllers | A left and a right hand for SteamVR. | Two VR controllers, one drawn in light, one solid
=
- hidmaestro-latency | 82 µs in a frame | One input beside one frame at 240 frames a second. | The words 82 µs from your call to the game, over a bar in which the 82 µs are a thin glowing line
- hidmaestro-performance | Every release beside the one before | 20 timed paths from 1.12.0 to 2.4.5, with 1.12.0 as 100%. | A chart with 20 lines over eleven releases, most of them falling below 100 percent

# Facts

## HIDMaestro {version}
| Version | {version} | December 28, 2026 |
| Price | Free | No paid version, no account, no telemetry |
| License | MIT | Commercial products may ship it |
| Runs on | Windows 10 and 11 on x64, Windows 11 on ARM64 | |
| For | Programs on .NET 10 | In C# or any language that reaches a .NET assembly. NativeAOT works too |
| Creates | Gamepads, wheels, flight sticks, keyboards, mice, touchscreens, touchpads, pens and VR controllers | |
| Profiles | {profiles}, from {vendors} vendors | {ready} can be created as they are. {waits} carry names and IDs and wait for a descriptor |
| Programs read | The name, the IDs, the layout and the bus of the real device | In DirectInput, XInput, SDL3, Raw Input, GameInput, Windows.Gaming.Input, Steam and browsers |
| Comes back | Rumble, force feedback, trigger effects, lights and sound | As events, about 0.15 ms after the game writes |
| Latency | {latency} | The median of 10,000 button presses on a Lenovo Legion Pro 7, from the program's call until XInput reads the button |
| At once | No fixed limit | XInput itself reads four |
| Drivers | Two | HIDMaestro's own runs in user mode. Controllers with sound, and every device on ARM64, use the host controller of usbip-win2, a signed kernel-mode driver that HIDMaestro carries |
| Users install | Nothing | The drivers come out of the program. Creating a device takes administrator rights |
| Download | {size} | A ZIP for x64 and one for ARM64. The DLL alone has {dll} |

## The 2.4 releases
| 2.4.5 | December 28, 2026 | In a DirectInput game each force on a virtual controller has its own number, a game can hold 40 of them at once and learns when one has ended, and gamepads take force feedback as well as joysticks |
| 2.4.4 | December 27, 2026 | The pedals of 16 wheels and the throttles of five flight sticks read as on the real devices, controls are on the real devices' axes, the triggers of the Xbox 360 pads move their shared DirectInput axis as Windows' own driver does, and every profile reads under the same names and IDs on both drivers |
| 2.4.3 | December 24, 2026 | Virtual mice keep their clicks while somebody types. The virtual Switch 2 Pro sends its motion in the report that Steam's client of December 21 reads |
| 2.4.2 | November 30, 2026 | Every form in which a game writes to a DualSense over Bluetooth reaches the program decoded |
| 2.4.1 | November 27, 2026 | Every button of the DualShock 3 stands where the real one sends it, and 23 Xbox profiles have the names Windows gives the real controllers |
| 2.4.0 | November 25, 2026 | Touchscreens, precision touchpads and pens |

## Behind it
| On GitHub | Since April 2026 | [github.com/hifihedgehog/HIDMaestro](https://github.com/hifihedgehog/HIDMaestro) |
| Used by | {projects} public projects | PadForge, foundation-sunshine, Vibepollo, Sunshine Control Panel, Kitsune Input, HHL Gamepad WLAN and JoystickGremlinEx are among them. [The whole list](/specs.html#adopters) |
| Teaches | C# in twelve lessons and two projects | Free, for grades 6 to 12 and first college courses, with four labs in the browser. [The lessons](/education/) |
| Tested with | {scenarios} scenarios | 2.4.5 passed all 116 on a Lenovo Legion Pro 7 with a Ryzen 9 9955HX3D. On a Microsoft Surface Pro with a Snapdragon X2 Plus it passed 112 and skipped 4 |
| Timed | 20 paths, release by release | 17 of them take less time in 2.4.5 than in 1.12.0. The other three take 1%, 3% and 9% more. [Performance](/performance.html) |

## What it does not do
There is no Linux and no macOS build. Online play on a PlayStation or a Switch asks the controller for a chip that only real hardware has, and HIDMaestro does not imitate it. Kernel-level anti-cheat can detect a virtual device, and HIDMaestro does not hide one.

# Try it
It takes two minutes and the [.NET 10 runtime](https://dotnet.microsoft.com/download/dotnet/10.0).
1. Unpack the ZIP from the [latest release](https://github.com/hifihedgehog/HIDMaestro/releases/latest).
2. Open a terminal as administrator in the folder HIDMaestroTest and start `HIDMaestroTest emulate dualsense`.
3. Open joy.cpl, Steam or a gamepad page in a browser. The DualSense is there, and its stick draws circles.
4. Type `quit` to end it. HIDMaestroUninstall.exe takes everything off the PC again.

# Marks
The conductor comes in two versions. Both have a transparent background.
- hidmaestro-logo-dark | logo.png | For light backgrounds
- hidmaestro-logo-light | logo-light.png | For dark backgrounds

# About
HIDMaestro is a free, open-source SDK for virtual game controllers, keyboards, mice, touchscreens, touchpads and pens on Windows. A program picks one of {profiles} device profiles or brings one of its own, and Windows, games, Steam and browsers see the name, the IDs and the layout of the real device. Rumble, force feedback, lights and sound come back to the program. One DLL holds the drivers for x64 and ARM64, so nobody has to install anything else. PadForge, foundation-sunshine, Vibepollo and dozens of other public projects use it, ship it or build on it.

# Sentence
HIDMaestro lets a Windows program create a controller that games, Steam and browsers take for the real one.

# Credit
The pictures are free to use in stories about HIDMaestro, in print, online and on video. The credit is HIDMaestro.

# Questions
Ask on [Discord](https://discord.gg/qawTZHVhNH). The [documentation](/docs/) has the details.
