# Architecture overview

*Each part of HIDMaestro, what it owns, and the way of one input from `SubmitState` to the game.*

The 30,000-foot view of HIDMaestro: every component, what it owns, and how data flows from a consumer's `SubmitState` call to a game seeing input. Use this page as the starting point for the architecture chapter; the deep-dive subpages cover one component each.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Consumer process (PadForge, your app, ...)                               │
│  Your code: SubmitState, OutputReceived                                  │
│  HIDMaestro.Core.dll: HMContext, HMController, output reader thread      │
└──────────────────────────────────────────────────────────────────────────┘
      ↓ input   ↑ output                              ↓ create, remove
┌────────────────────────────────────────────┐  ┌──────────────────────────┐
│ Shared memory, one set per controller      │  │ hmswd.exe                │
│  Global\HIDMaestroInput<N>, 362 bytes      │  │  SwDeviceCreate for an   │
│  Global\HIDMaestroOutput<N>, ~16.5 KB ring │  │  xinputhid pad, an XUSB  │
│  Global\HIDMaestroPidState<N>, HID PID 1.0 │  │  companion or a mouse    │
└────────────────────────────────────────────┘  └──────────────────────────┘
      ↓ input   ↑ output                     ↓ input   ↑ output
┌───────────────────────────────────┐  ┌───────────────────────────────────┐
│ WUDFHost.exe: main HID            │  │ WUDFHost.exe: XUSB companion      │
│  HIDMaestro.dll                   │  │  HMXInput.dll                     │
│  UMDF2 lower filter               │  │  UMDF2 function driver            │
│  Event-driven worker thread       │  │  Xbox 360 family only             │
└───────────────────────────────────┘  └───────────────────────────────────┘
      ↓ input   ↑ output                     ↓ input   ↑ output
┌───────────────────────────────────┐  ┌───────────────────────────────────┐
│ Kernel HID stack                  │  │ Kernel                            │
│  WUDFRd.sys, mshidumdf.sys        │  │  WUDFRd.sys                       │
│  HidClass.sys                     │  │  XUSB device interface            │
│  xinputhid.sys, for Xbox One,     │  │                                   │
│  Series, Elite and Adaptive pads  │  │                                   │
└───────────────────────────────────┘  └───────────────────────────────────┘
      ↓ input   ↑ output                     ↓ input   ↑ output
┌───────────────────────────────────┐  ┌───────────────────────────────────┐
│ DirectInput, SDL3 / HIDAPI,       │  │ XInput                            │
│ browsers, GameInput / WGI,        │  │ GameInput / WGI                   │
│ XInput through xinputhid.sys      │  │                                   │
└───────────────────────────────────┘  └───────────────────────────────────┘
```

This is a controller on the UMDF2 driver. On the USB/IP driver the SDK serves the device itself, from the same shared memory and through usbip-win2's host controller, and neither `HIDMaestro.dll` nor `HMXInput.dll` runs.

---

## The five components

### 1. `HIDMaestro.Core.dll`: the SDK

Lives in the consumer process. Exposes `HMContext`, `HMController`, `HMProfile`, etc. (see [SDK Reference](../sdk/sdk-reference.md)).

Responsibilities:

- Embed the driver payload (driver DLLs, INFs, signing toolchain, `hmswd.exe`) and stage it, as of v2.0.0, under `%ProgramFiles%\HIDMaestro\Staging` in directories only Administrators and SYSTEM can write, checking each file's SHA-256 before it runs.
- Generate a self-signed certificate, sign the binaries, run `pnputil /add-driver`. Deploys take the machine-wide deploy lock, `HIDMaestro.Admin\Deploy`, a mutex in a namespace only elevated programs can open. They never downgrade an installed driver. They install the 2.0.0 driver over any older one, a full deploy with nothing on it or this build's packages added beside it when another program's devices hold it.
- Claim ownership machine-wide (v2.0.0): the process, each controller's transport index and each identity are named pipes created with `FILE_FLAG_FIRST_PIPE_INSTANCE` under the pipe prefix `ProtectedPrefix\Administrators\`, where only an elevated program can create one, and a record under `HKLM\SOFTWARE\HIDMaestroOwners` names the process and its controllers. Sweeps remove only what exited programs left.
- Allocate per-context slots and machine-wide transport indices, and orchestrate `SetupController` (registry write &rarr; `SwDeviceCreate` or `SetupDiCreateDeviceInfoW` &rarr; PnP wait &rarr; XInput slot-claim wait).
- Compile a profile's device model at create (v2.0.0): ports, the USB/IP device protocol and the WinUSB binding are JSON, and the SDK refuses a profile that declares them wrongly before it takes anything machine-wide.
- Provide the abstract `HMGamepadState` &rarr; HID descriptor encoding.
- Run the per-controller output-reader background thread, which the driver wakes for each packet in the shared output ring.
- Manage HID PID 1.0 force-feedback shared state.
- Manage `joy.cpl` OEM-name overrides with crash-safe restore.
- Embed and load the 344-profile catalog, through source-generated JSON, so the SDK also runs in NativeAOT and trimmed single-file apps (v2.0.0).

The public surface includes `HMContext`, `HMController`, `HidDescriptorBuilder`, `HMProfileBuilder`, `HMDeviceExtractor`, `HMOemNameOverride` and value types. `Internal/` includes `DeviceOrchestrator`, `DeviceManager`, `SwdDeviceFactory`, `DriverBuilder`, `HidDescriptorReconstructor`, `HidReportBuilder`, `SharedMemoryIO`, `OemNameOverrideStore` and `PnputilHelper`.

### 2. `HIDMaestro.dll`: the UMDF2 driver

Lives in a per-controller `WUDFHost.exe` instance. Compiled from `driver/driver.c`. Acts as a UMDF2 lower filter under `mshidumdf.sys`: the standard pattern from Microsoft's [`vhidmini2` sample](https://github.com/microsoft/Windows-driver-samples/tree/main/hid/vhidmini2). The HID class stack sees a real HID device; HIDMaestro is the user-mode component that:

- Synthesizes the descriptor from the per-controller registry key written by the SDK at create time.
- Owns a worker thread (`WorkerThread`) that opens the per-controller shared input section and signals on `Global\HIDMaestroInputEvent<N>` to wake on each new frame.
- Handles `IOCTL_HID_READ_REPORT` synchronously when there's new data (seqno gate); otherwise pends in `ManualQueue` and completes from the worker thread.
- Handles `IOCTL_UMDF_HID_GET_FEATURE` / `_SET_FEATURE` / `_SET_OUTPUT_REPORT` for HID PID 1.0 and for vendor output reports. Output IOCTLs publish into the shared output ring with `OutputLock` serialization.
- Handles HID string queries (`HID_STRING_ID_IPRODUCT` / `IMANUFACTURER` / `ISERIALNUMBER`) from per-instance fields.
- Writes its half of `Global\HIDMaestroVersion<N>` each time it opens the input section (v2.0.0), so the SDK can read the driver's version and protocol.

INF: `hidmaestro.inf`. Class GUID: `{745a17a0-74d3-11d0-b6fe-00a0c90f57da}` (HIDClass). `LowerFilters = WUDFRd`. `UmdfHostProcessSharing = ProcessSharingDisabled` so each instance gets its own host process.

Detail: [UMDF2 Driver Internals](umdf2-driver-internals.md).

### 3. `HMXInput.dll`: the XUSB companion

Lives in a separate per-controller `WUDFHost.exe`. Compiled from `driver/companion.c`. Acts as a UMDF2 function driver under the System setup class. Created **only for non-xinputhid Xbox profiles** (Xbox 360 Wired family). Responsibilities:

- Register the XUSB device interface (`{EC87F1E3-...}`) for `xinput1_4.dll` discovery.
- Hold each `IOCTL_XUSB_WAIT_FOR_INPUT` request and complete it with the 29-byte XUSB state when a frame changes the pad's state. Required for WGI's async input pump (`XusbDevice::QueueInputBuffer`).
- Translate the 14-byte GIP-format buffer the SDK packs in shared memory into XINPUT_GAMEPAD wire format on `IOCTL_XUSB_GET_STATE`.
- Capture `IOCTL_XUSB_SET_STATE` 5-byte vibration packets and publish them into the output ring as `HMOutputSource.XInput`.
- Answer `IOCTL_XUSB_GET_BATTERY_INFO` and `IOCTL_XUSB_GET_LED_STATE`. Both replies carry a two-byte version word before the payload, and the battery reply is `00 00 01 03`, wired and full.
- Carry a registry-string `UpperFilters = "xinputhid"`. This does **not** load the kernel filter, because the System class is not a filter target. It passes WGI's `IsDeviceOrAncestorFilteredBy` `wcsncmp` check, which admits the device to WGI's XUSB dispatch path.

INF: `hidmaestro_xusb.inf`. Class GUID: `{4D36E97D-...}` (System). Created via `SwDeviceCreate` with the controller's own ContainerID. The main HID device stays in the computer's container.

Detail: [XUSB Companion](xusb-companion.md).

### 4. `hmswd.exe`: the SwDevice helper

Standalone native executable, written in C. Created **only because** `.NET 10`'s P/Invoke to `cfgmgr32!SwDeviceCreate` returns `0x8007007E ERROR_MOD_NOT_FOUND` on Win11 26200, while the identical C call succeeds. Neither `CoInitializeEx`, preloaded DLLs, `UnmanagedCallersOnly` function pointers, nor explicit function-ptr marshaling fix it. Rather than ship a broken managed migration path, the SDK invokes this small helper via `Process.Start`.

Args: `create | remove <enumerator> <suffix> <container-guid> <hw-ids> <compat-ids> <description>`. Returns the resulting instance ID on stdout for the SDK to record.

Lifetime: `SWDeviceLifetimeParentPresent` so the device persists past process exit. `remove` reconnects to the previously-created device by re-`SwDeviceCreate`-ing with identical args (the docs guarantee this returns a fresh handle to the existing device), downgrades lifetime to `Handle`, then `SwDeviceClose`.

Detail: [SwDevice and PnP](swdevice-and-pnp.md).

### 5. The 344-profile catalog

Embedded as a JSON resource inside `HIDMaestro.Core.dll`. 74 vendors across 60 folders, 1 to 46 profiles each, 103 of the profiles keyboards and mice. See [Profile System](../profiles/profile-system.md) for the schema and runtime classification.

A profile can describe more than a report. As of v2.0.0 `extendedReport.ports` describes a report that carries several controllers, the top-level `protocol` describes the commands a USB/IP device answers and when it sends input, `stateBlock` and `inputReports` describe a device that builds its reports from its own state, and `usbConfiguration.winUsb` names the interface GUID a WinUSB binding registers. The SDK checks them when a file loads and compiles them once at create. The Wii U GameCube adapter and the Switch 2 Pro composite use them, and no SDK code names either device. A profile takes the feature answers, protocol and presentation it does not carry itself from a model it names with `deviceModelFrom`, or from the identity defaults. See [Device models](../profiles/profile-system.md#device-models). See [Wii U GameCube Adapter](../sdk/gamecube-adapter.md) and [Profile System](../profiles/profile-system.md#devices-with-ports-and-protocols).

---

## Process / privilege model

| Process | Privilege | Purpose |
|---------|-----------|---------|
| Consumer process | Admin (or non-admin for read-only operations) | Hosts `HIDMaestro.Core.dll`. Drives `SubmitState` from any thread. Several consumer processes can run on one computer (2.0.0). |
| `WUDFHost.exe` (main HID, per-controller) | LocalService | Hosts `HIDMaestro.dll`. Spawned by `WUDFRd.sys` per device instance. |
| `WUDFHost.exe` (XUSB companion, per-controller) | LocalService | Hosts `HMXInput.dll`. Only spawned for non-xinputhid Xbox profiles. |
| `hmswd.exe` (helper, transient) | Inherits caller's privilege (admin) | Calls `SwDeviceCreate`, returns instance ID, exits. Lifetime <1 s per invocation. |

`UmdfHostProcessSharing = ProcessSharingDisabled` in both INFs ensures per-controller hosts. With 6 controllers running you'll see 6-12 `WUDFHost.exe` instances depending on which profiles are active. ~8 MB RSS, ~10 threads each.

This was a deliberate fix. Default (`ProcessSharingEnabled`, the WDF directive defined in INF `[...NT.Wdf]` sections) funnels every instance into one shared `WUDFHost`; at 6 controllers that host accumulates 9+ minutes of CPU time vs ~2 seconds per per-instance host. The contention is between writer threads and concurrent `XInputGetState` reader threads when 2+ virtuals coexist with a real xinputhid device in the same host. See [`docs/investigations/issue3-dual-xinputhid-saturation-2026-04/`](https://github.com/hifihedgehog/HIDMaestro/tree/master/docs/investigations/issue3-dual-xinputhid-saturation-2026-04) for the full investigation.

---

## Several programs on one machine

Windows sees devices, so two programs that embed HIDMaestro share one driver, one XInput slot table and one set of machine-wide object names. As of v2.0.0 each program keeps its own part of that: an owner claim, a transport index and an identity per controller, and a record naming them. A sweep removes a device only when its program's claim is gone. The driver is deployed by one program at a time, never downgraded, and installed over any older driver whatever runs on it. A program built on v1.12.0 is judged live by its owner pipe. While such a program runs, transport indices start at 64, out of its way. It still removes every HIDMaestro device on the machine at its `InstallDriver` and its first create, so programs built on HIDMaestro 1.x must move to 2.0.0. See [Programs Side by Side](../sdk/programs-side-by-side.md).

---

## Data flow: input

A consumer's `HMController.SubmitState(state)` call arrives at every downstream API in this order:

```
Consumer thread
  ↓ HMController.SubmitState(state)
SDK encodes state → HID native bytes via HidReportBuilder
  ↓
Writes Data[] + GipData[] + SeqNo to Global\HIDMaestroInput<N>
  ↓ SetEvent on Global\HIDMaestroInputEvent<N> (2.1.0: while the worker waits)
─────── shared memory boundary ────────
Driver worker thread wakes (WaitForMultipleObjects on Stop+Input events)
  ↓ ProcessSharedInput
Reads SeqNo, Data[], DataSize
  ↓ WdfRequestComplete on pended IOCTL_HID_READ_REPORT (if pending)
HidClass.sys delivers to:
  ├─ DirectInput consumers (dinput8.dll)
  ├─ HIDAPI consumers (Chromium RawInput, SDL3 HIDAPI fallback)
  └─ WGI (Windows.Gaming.Input.dll)
        └─ Browser Gamepad

For profiles with an XUSB companion, in parallel:
GIP buffer is read by the XUSB companion on IOCTL_XUSB_GET_STATE
  ↓ companion translates 14-byte GIP → XINPUT_GAMEPAD wire format
XInput consumers (xinput1_4.dll → XInputGetState)
  └─ via XUSB device interface {EC87F1E3-...}
WGI also reads from the XUSB path (admitted via xinputhid UpperFilter tripwire)
```

End-to-end latency from `SubmitState` to a DirectInput `GetDeviceState` poll seeing the new bytes: typically <2 ms. The shared-memory write is ~250 ns, the event signal is ~5 µs, the worker wake is ~50 µs, the IOCTL completion is ~100 µs, the consumer's poll cycle is whatever rate they run at.

---

## Data flow: output

```
Game / DInput PID FFB / Browser put_Vibration / XInputSetState
  ↓ IOCTL_UMDF_HID_SET_OUTPUT_REPORT (or IOCTL_XUSB_SET_STATE on XUSB companion)
Driver / companion captures bytes
  ↓ takes OutputLock
  ↓ increments Head, writes Slots[(Head-1) % 64]
  ↓ signals Global\HIDMaestroOutputEvent<N>
─────── shared memory boundary ────────
SDK output reader thread wakes on the event
  ↓ TryReadOutputFrame: Head moved, drain new slots in seqlock-safe order
Raises HMController.OutputReceived(packet) on that thread
  ↓ Consumer handler decodes per (Source, ReportId)
```

Multiple `OutputReceived` invocations per wake are normal: PID FFB writes Set Effect &rarr; Set Constant Force &rarr; Effect Operation Start within 1-3 ms, and the reader drains every new slot before it waits again.

---

## The three architecture groups (recap)

| Group | Profiles | Device tree | Notes |
|-------|----------|-------------|-------|
| **Plain HID** | 311: DualSense, Logitech wheels, Thrustmaster HOTAS, and everything outside the Xbox families | `ROOT\HIDClass\<token>`, `ROOT\<Bluetooth name>\<token>` over Bluetooth (2.4.2), or for a mouse `SWD\VID_vvvv&PID_pppp\<token>` or `SWD\<Bluetooth name>\<token>` (2.4.3) | Lightest stack. No companion. |
| **Non-xinputhid Xbox** | 10: the Xbox 360 family | `ROOT\VID_045E&PID_*&IG_00\<token>` + `SWD\HIDMAESTRO\<token>` | Two device trees. XUSB companion. |
| **xinputhid Xbox** | 12: Xbox One, Series, Elite and Adaptive, wired and Bluetooth | `SWD\HIDMAESTRO_VID_045E_PID_*&IG_00\<token>`, or over Bluetooth `SWD\<Bluetooth name>&IG_00\<token>` (2.4.2) | xinputhid kernel filter binds upstream. SwD-enumerated parent. |

`<token>` is the controller's identity token, the same on every life of that controller: see [SwDevice and PnP](swdevice-and-pnp.md#stable-device-identity). `<Bluetooth name>` is what a real Bluetooth device has there: see [What moved to SWD](swdevice-and-pnp.md#what-moved-to-swd-vs-what-stayed). The other 11 profiles run on the USB/IP driver and are in none of the three groups.

See [Profile System](../profiles/profile-system.md) for the runtime classification and [Lifecycle and Teardown](lifecycle-and-teardown.md) for per-group create/dispose latencies.

---

## File / source layout

```
HIDMaestro/
├── driver/                        ; native UMDF2 sources
│   ├── driver.c                   ; main HID driver
│   ├── driver.h                   ; device context, IOCTL constants, shared-section types
│   ├── companion.c                ; XUSB companion
│   ├── hidmaestro.inf             ; main HID INF
│   ├── hidmaestro_xusb.inf        ; XUSB companion INF
│   └── hmswd/hmswd.c              ; SwDevice helper
│
├── sdk/HIDMaestro.Core/           ; the C# SDK
│   ├── HMContext.cs               ; entry point, profile catalog, controller alloc
│   ├── HMController.cs            ; live virtual, SubmitState, OutputReceived, PID FFB
│   ├── HMProfile.cs               ; immutable profile handle
│   ├── HMProfileBuilder.cs        ; fluent profile builder
│   ├── HMGamepadState.cs          ; abstract input frame
│   ├── HidDescriptorBuilder.cs    ; fluent HID descriptor builder
│   ├── HMDeviceExtractor.cs       ; extract from physical HID
│   ├── HMOemNameOverride.cs       ; joy.cpl label override
│   ├── HMOutputPacket.cs          ; output packet types
│   ├── HMPidState.cs              ; PID FFB enums + structs
│   ├── HMHidDeviceInfo.cs         ; HID device info from extractor
│   ├── Internal/
│   │   ├── DeviceOrchestrator.cs  ; SetupController / TeardownController
│   │   ├── DeviceManager.cs       ; PnP device tree management
│   │   ├── SwdDeviceFactory.cs    ; hmswd.exe wrapping
│   │   ├── DriverBuilder.cs       ; embedded payload extract + sign
│   │   ├── HidReportBuilder.cs    ; HID descriptor parse + report encode
│   │   ├── HidDescriptorReconstructor.cs  ; preparsed → descriptor
│   │   ├── SharedMemoryIO.cs      ; shared section wire format
│   │   ├── OemNameOverrideStore.cs ; crash-safe OEM name registry writes
│   │   ├── PnputilHelper.cs       ; pnputil + devcon shell-out helpers
│   │   ├── ControllerProfile.cs   ; internal profile model
│   │   ├── HidDeviceEnumerator.cs ; SetupDi enumerate connected HIDs
│   │   ├── HidPreparsedData.cs    ; HidD_GetPreparsedData wrapper
│   │   ├── DeviceProperties.cs    ; DEVPKEY_* read/write
│   │   ├── DeviceNodeCreator.cs   ; SetupDiCreateDeviceInfoW path
│   │   ├── EmbeddedManifest.cs    ; SHA-256 of embedded payload
│   │   └── TimeoutScale.cs        ; HIDMAESTRO_TIMEOUT_SCALE env var
│   └── Resources/                 ; embedded driver payload
│       ├── HIDMaestro.dll          ; main driver
│       ├── HMXInput.dll            ; companion driver
│       ├── hmswd.exe               ; SwDevice helper
│       ├── hidmaestro.inf          ; main INF (stamped at build time)
│       ├── hidmaestro_xusb.inf     ; companion INF (stamped at build time)
│       ├── signtool.exe            ; signing
│       ├── Inf2Cat.exe             ; catalog generation
│       └── Microsoft.UniversalStore.HardwareWorkflow.*.dll  ; Inf2Cat dependencies
│
├── tools/HIDMaestroProfileExtractor/  ; standalone WPF extractor GUI
├── example/SdkDemo/                ; minimal SDK consumer
├── test/                           ; HIDMaestroTest CLI + regression battery + probes
├── profiles/                       ; 344 profile JSONs
├── scripts/                        ; build, signing, verification, multi-pad-check
├── build/                          ; build outputs (driver DLLs, hmswd.exe, stamped INFs)
└── docs/                           ; README screenshots, investigation notes
```

---

## What HIDMaestro is **not**

For symmetry with PadForge's wiki, here's what's deliberately out of scope:

- **A polling engine.** No internal pump thread for input. Consumers drive cadence.
- **A controller mapper.** No deadzones, sensitivity curves, button remapping at runtime: that's the consumer's job. PadForge handles the mapping; HIDMaestro just creates the virtuals.
- **A standalone app.** No UI, no settings, no config files of its own. The catalog is JSON in a DLL; the SDK is an API.
- **A kernel driver.** Everything is user-mode. UMDF2 + self-signed cert + TrustedPublisher. No EV cert, no `bcdedit /set testsigning`, no reboot.
- **A bus driver.** UMDF2 cannot publish PDOs. The XUSB companion is a peer device under the System class, not a child PDO of the main HID.
- **An anti-cheat bypass.** Virtual devices are detectable. HIDMaestro doesn't try to hide.
- **A force-feedback synthesizer.** The SDK delivers raw decoded packets. Effect mixing and condition synthesis are the consumer's job.

---

## Where to go next

| Direction | Read |
|-----------|------|
| **The driver code** | [UMDF2 Driver Internals](umdf2-driver-internals.md) |
| **The XUSB companion** | [XUSB Companion](xusb-companion.md) |
| **The PnP / SwDevice machinery** | [SwDevice and PnP](swdevice-and-pnp.md) |
| **The shared-memory wire format** | [Shared Memory Protocol](shared-memory-protocol.md) |
| **How each downstream API sees the device** | [Cross-API Coverage](cross-api-coverage.md) |
| **Multi-controller** | [Multi-Controller](multi-controller.md) |
| **Several programs on one computer** | [Programs Side by Side](../sdk/programs-side-by-side.md) |
| **Create / dispose** | [Lifecycle and Teardown](lifecycle-and-teardown.md) |
| **Driver install + signing** | [Driver Install and Signing](driver-install-and-signing.md) |
| **Build + release** | [Build and Release](build-and-release.md) |

## References

- Microsoft Learn topics on UMDF2 framework, HID Architecture, and the WUDFRd reflector. Search by topic name on [learn.microsoft.com](https://learn.microsoft.com/).
- [Microsoft `vhidmini2` sample](https://github.com/microsoft/Windows-driver-samples/tree/main/hid/vhidmini2): the proven UMDF2 HID minidriver pattern.
- [DsHidMini](https://github.com/nefarius/DsHidMini): Nefarius's UMDF2 + xinputhid project; the architectural ancestor.
- [References](references.md): full source bibliography for every claim in these pages.

---

*Last updated for HIDMaestro 2.4.3.*
