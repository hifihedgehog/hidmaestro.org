# SDK

*Everything a program can call in `HIDMaestro.Core.dll`, and a page for each kind of device that does more than buttons and sticks.*

<div class="pf-cards pf-cards--large" markdown>

- ![](/assets/tiles/rumble.jpg)

    **[Rumble, lights and trigger effects](output-passthrough.md)**

    Everything a game sends to the controller, as events in your program.

- ![](/assets/tiles/audio.jpg)

    **[Controllers with sound](usb-audio-composite.md)**

    Speaker, haptics and microphone of the DualSense, the DualSense Edge and the DualShock 4.

- ![](/assets/tiles/deck.jpg)

    **[Steam Deck and Steam Controllers](steam-devices.md)**

    Valve's own hardware, with every interface and answer Steam asks for.

- ![](/assets/tiles/desk.jpg)

    **[Keyboards and mice](keyboards-and-mice.md)**

    Every key press and every count of movement arrives, and nothing stays held.

- ![](/assets/tiles/touch.jpg)

    **[Touchscreens, touchpads and pens](touch-and-pen.md)**

    Contacts, pressure and tilt, on both drivers.

- ![](/assets/tiles/hands.jpg)

    **[VR controllers](vr-controllers.md)**

    A pair of hands inside SteamVR, with every button, stick and pose under your control.

- ![](/assets/hero/ds3-half.jpg)

    **[DualShock 3 and pressure](dualshock-3.md)**

    Pressure-sensitive buttons in the form PCSX2 and RPCS3 read.

- ![](/assets/hero/switch2pro-half.jpg)

    **[Switch 2 Pro with motion](switch2-pro.md)**

    The pad as Steam and SDL see it over USB, gyro included.

</div>

<div class="pf-index" markdown>

## The API

- **[SDK reference](sdk-reference.md)**
  Every class and method, with its threads, its exceptions and an example.
- **[Output passthrough](output-passthrough.md)**
  Rumble, lights and trigger effects, from the game's write to your event.
- **[Force feedback](force-feedback.md)**
  Effects for wheels and flight sticks over HID PID, as DirectInput games send them.
- **[HID descriptor builder](hid-descriptor-builder.md)**
  Sticks, buttons, triggers and force feedback as method calls, checked before Windows sees them.
- **[OEM name override](oem-name-override.md)**
  The name a controller has in `joy.cpl` and DirectInput, set and put back safely.
- **[Programs side by side](programs-side-by-side.md)**
  Several programs with HIDMaestro on one computer, each with its own controllers.

</div>

<div class="pf-index" markdown>

## More devices

- **[Wii U GameCube adapter](gamecube-adapter.md)**
  Nintendo's four-port adapter for Dolphin, Slippi and SDL.
- **[Every profile](../profiles/catalog.md)**
  All 344 devices by kind and maker.

</div>

A program built on HIDMaestro 1.x has to move to 2.0.0 or later.
[Moving from 1.x](../start/migration.md) lists each change it meets.

---

*Last updated for HIDMaestro 2.4.5.*
