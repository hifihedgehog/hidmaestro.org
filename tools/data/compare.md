The comparison on the specifications page, and the rows of it that the home
page shows. The README has the same words, cell by cell: change both.
A dash means that the project's documentation does not list the feature.
A row that starts with a star is on the home page too.

| | HIDMaestro | libvirtualhid | VIIPER | ViGEmBus | vJoy | WinUHid |
|:---|:---|:---|:---|:---|:---|:---|
| * Devices | {profiles} real devices by name, {ready} of them ready to create | 7 gamepads, a keyboard, a mouse | Xbox 360, DualShock 4, DualSense and Edge, Switch 2 Pro, a keyboard, a mouse | Xbox 360, DualShock 4 | Joysticks named vJoy | Xbox One, DualShock 4, DualSense, a mouse |
| * Adding a device | A JSON file, or a copy of one you own | C++ and its descriptor | Go code | - | - | C and its descriptor |
| * Bluetooth pads | As Bluetooth devices on x64 | A PlayStation pad as USB, whatever its profile says | As USB devices | - | - | - |
| Steam Deck and Steam Controllers | With every interface of the real device | - | - | - | - | - |
| * DualSense speaker, haptics and microphone | Yes | - | Yes | - | - | - |
| Touchscreens, touchpads and pens | All three, as HID devices | Touch and pen through Windows' pointer injection | - | - | - | With a descriptor you write |
| VR controllers | Two hands in SteamVR | - | - | - | - | - |
| * What your users install | Nothing. The drivers come out of your program | An MSI | usbip-win2, through its own installer | An installer | An installer | An MSI you build |
| * Windows on ARM64 | Every profile | - | Yes | Yes | - | Yes |
| * Price | Free | A paid license for each PC that uses its driver | Free | Free | Free | Free |
| License | MIT | MIT library, source-available driver | GPL-3.0, clients MIT | BSD-3-Clause | MIT | MIT |
| * Status | Active | Active | Active | Retired in 2023 | Last release in 2023 | Last change in May 2025 |

Each was read on December 26, 2026, in its own documentation and source: [libvirtualhid](https://github.com/LizardByte/libvirtualhid), [VIIPER](https://github.com/Alia5/VIIPER) at 0.10.3, [ViGEmBus](https://github.com/nefarius/ViGEmBus) at 1.22.0, [vJoy](https://github.com/BrunnerInnovation/vJoy) at 2.2.2.0 and [WinUHid](https://github.com/cgutman/WinUHid).
