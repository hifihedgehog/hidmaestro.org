# Technical reference

*How HIDMaestro works inside: the drivers, the shared memory between them and your program, and the tests every release has to pass. Nothing here is required to use the SDK.*

<div class="pf-index" markdown>

## How it is built

- **[Architecture overview](architecture-overview.md)**
  Each part, what it owns, and the way of one input from your call to the game.
- **[UMDF2 driver internals](umdf2-driver-internals.md)**
  The HID driver: its requests, its worker thread and its device context.
- **[XUSB companion](xusb-companion.md)**
  The second driver, which gives an Xbox 360 profile its XInput slot.
- **[Shared memory protocol](shared-memory-protocol.md)**
  The sections and events between the SDK and the drivers, byte by byte.
- **[SwDevice and PnP](swdevice-and-pnp.md)**
  How a device comes to exist in Windows, and why it keeps its identity.
- **[Lifecycle and teardown](lifecycle-and-teardown.md)**
  The order in which a controller is created and removed, and how long each step takes.
- **[How programs share a computer](coexistence.md)**
  The claims, numbers, cleanup rules and locks between programs.
- **[Driver install and signing](driver-install-and-signing.md)**
  The packages, the certificate made on each computer, and the check that skips a finished install.

</div>

<div class="pf-index" markdown>

## What programs see

- **[What each API sees](cross-api-coverage.md)**
  XInput, DirectInput, SDL, browsers and Windows.Gaming.Input on the same controller.
- **[Several controllers](multi-controller.md)**
  Slots, order and limits when more than one controller runs.

</div>

<div class="pf-index" markdown>

## Working on HIDMaestro

- **[Build and release](build-and-release.md)**
  From the source to the release ZIP, for x64 and ARM64.
- **[Testing and verification](testing-and-verification.md)**
  The 116 scenarios, and how to run them.
- **[References](references.md)**
  The specifications, documents and projects that the facts in these pages come from.

</div>

---

*Last updated for HIDMaestro 2.4.5.*
