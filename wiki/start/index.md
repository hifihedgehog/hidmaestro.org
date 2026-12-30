# Start here

*Three steps lead from an empty project to a controller that Windows and its games can see.*

<div class="pf-cards pf-cards--large pf-cards--steps" markdown>

1.  ![](/assets/hero/robot-light.jpg)

    **[Install HIDMaestro](installation.md)**

    One DLL in your project carries the SDK, both drivers and every profile.

2.  ![](/assets/hero/robot-half.jpg)

    **[Create a controller](quickstart.md)**

    Load the profiles, install the driver, create a controller and send it input.

3.  ![](/assets/hero/robot-real.jpg)

    **[Pick the device you need](../profiles/catalog.md)**

    344 profiles, each with the names and IDs of a real device.

</div>

## How it fits together

HIDMaestro is a library for programs. Your program calls it from C#, picks a
**profile**, and gets a **controller** back. A profile is a JSON file that
describes one real device: its names, its IDs, its report descriptor and what it
answers. The controller is that device as Windows sees it. You send its buttons,
sticks and motion, and you receive the rumble, lights and sound that games send
to it.

Two drivers do the work, and both come inside `HIDMaestro.Core.dll`. The UMDF2
driver runs in user mode on x64. The USB/IP driver connects a virtual USB device.
It serves Windows on ARM64, and the controllers that need more than one USB
interface. `HMBackend.Auto` picks the right one for each controller
([Platform support](platform-support.md)).

HIDMaestro has no window of its own. To play with a virtual controller without
writing a program, install [PadForge](https://padforge.org/), which is built on
HIDMaestro.

New to C#, or teaching it? The [lessons](https://hidmaestro.org/education/) begin
with a program of three lines and run in the browser.

<div class="pf-index" markdown>

## Before you ship

- **[Platform support](platform-support.md)**
  Windows on x64 and ARM64, NativeAOT and single-file apps, and what was measured on each.
- **[Removing HIDMaestro](removing-hidmaestro.md)**
  One tool or one call takes the controllers, the drivers and the certificate off a computer.
- **[Moving from 1.x](migration.md)**
  What a program built on HIDMaestro 1.x has to change, and what changes by itself.
- **[Glossary](glossary.md)**
  XUSB, ContainerID, GIP and the other terms these pages use.

</div>

HIDMaestro is free and open source under the MIT license. The code, the issues
and the releases are at
[github.com/hifihedgehog/HIDMaestro](https://github.com/hifihedgehog/HIDMaestro).

---

*Last updated for HIDMaestro 2.4.5.*
