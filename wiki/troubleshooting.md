# Troubleshooting

*What you see, what causes it and what to do, from the driver install to the last controller removed.*

The first part is for people who use a program built on HIDMaestro. The rest is for the
people who write one.

---

## Start here

1. Update the program. Each release fixes problems of the ones before, and the program brings its own copy of HIDMaestro. Developers find theirs under [Releases](https://github.com/hifihedgehog/HIDMaestro/releases/latest).
2. Start it again. A program built on HIDMaestro removes what a crashed one left when it starts.
3. Take HIDMaestro off the computer and start over. Close every program that uses HIDMaestro and run `HIDMaestroUninstall.exe` from the [release ZIP](https://github.com/hifihedgehog/HIDMaestro/releases/latest). It takes the drivers and every controller off the computer. The program installs them again when it starts ([Removing HIDMaestro](start/removing-hidmaestro.md)).

To see whether HIDMaestro itself works, run this from the ZIP and open the Game Controllers window
(`joy.cpl`):

```cmd
HIDMaestroTest.exe emulate xbox-360-wired
```

"Controller (XBOX 360 For Windows)" appears in the list, and its sticks and buttons move.

---

## Using a program built on HIDMaestro

### A controller stays in Windows after the program has closed

The program was ended before it could remove its controllers. Start it again, or any other program
built on HIDMaestro, and they go. The `Everything` cleanup does the same by hand:

```cmd
HIDMaestroTest.exe cleanup
```

It removes every HIDMaestro controller on the computer, those of running programs too, and the
driver with them.

### A game sees no controller, or two

An XInput game has four slots, and it often reads the first one only. Unplug other controllers or
close other programs that create them. When the game sees both your real controller and the virtual
one, hide the real one in the program that made the virtual one, if it offers that.

A game that was running before the controller appeared may need a restart.

The setup of another controller program can change the driver of a virtual wired Xbox One or Series pad
that is running. Its buttons then stop. Create the pad again in the program that made it.

### A controller shows an old name

Games and `joy.cpl` read a name once. Close the window or the game and open it again.

### A browser lists controllers that are gone, or in another order

A browser keeps its own list for as long as it runs, in an order of its own. Restart the browser.

### In Windows Sandbox or over Remote Desktop, a browser sees no controller

Windows passes no Raw Input of a game controller to a remote session, and a browser reads a
DualShock 4 and most other controllers that way. Choose an Xbox 360 controller there. The browser
reads it through XInput, which works in such a session.

### Your controllers vanish when another program starts

The other program is built on HIDMaestro 1.x, which removes every HIDMaestro controller when it
starts. It has to be updated ([Beside programs built on 1.x](sdk/programs-side-by-side.md#beside-programs-built-on-1x)).

---

## Installing the driver

### `UnauthorizedAccessException`

Your program needs administrator rights to install the driver and to create controllers. Ask for them in
its manifest, or start it from an elevated prompt.

### `InvalidOperationException`

A step of the install failed, and the message says which. The usual cause is a virus scanner that holds a
file open in `%ProgramFiles%\HIDMaestro\Staging`. Call `InstallDriver` again, and exclude that folder if
it happens again. The install needs no network connection.

### `HMDriverSigningException`

Your program asks for `HMBackend.Umdf2` on a computer that does not take it, such as one with an ARM64
processor. Leave the choice to `HMBackend.Auto`.

### `HMPayloadMissingException`

This build of `HIDMaestro.Core.dll` left a part out. Use the DLL of a release, or change the settings of
your own build ([Build and release](reference/build-and-release.md)).

---

## Creating a controller

### A profile is missing

`GetProfile` returns null, or your own profile does not show up. Its file has a mistake, or its ID is loaded
already. Loading does not throw, so ask for the reasons:

```csharp
foreach (var issue in ctx.ProfileLoadIssues)
    Console.WriteLine($"{issue.File} {issue.JsonPath}: {issue.Reason}");
```

Give an edited copy of a catalog profile an ID of its own. [Moving from 1.x](start/migration.md#profile-files)
helps with profiles written for 1.x, and `HIDMaestroProfileCheck.exe` in the release ZIP checks files
without a program.

### `HMProfileException`

The profile has no descriptor, or a part of it does not fit. `JsonPath` and `Reason` say where. The 97
catalog profiles without a descriptor have `IsDeployable` false.

### `HMResourceInUseException`

| Message | What to do |
|---|---|
| Names a running program | Another controller has this identity key. Dispose it, or use another key |
| Says that a dropped context holds the key | Dispose a context before you let go of it |
| Names a device that could not be removed | A program has the device open. Close it, or use another key |
| Says that no number is free | Other programs hold HIDMaestro's names. The message names one |
| Names a program that holds the older USB/IP driver open | Close that program and create the controller again |

### `HMDriverVersionException`

The driver on the computer is newer than your SDK and no longer serves it. Update the SDK.

When the message names a program built on an older release, that program set its own driver up while your
controller was being created. Create the controller again, and Windows installs your SDK's driver for it.

### Any other `InvalidOperationException`

The message says what Windows did not do. These are the most common ones:

| The message says | What to do |
|---|---|
| The device did not start | Another device install may be stuck. Restart the computer and try again |
| Windows has the old device marked for removal | A program still has the last controller open. Close it |
| Another program was busy for ten minutes | Programs take turns when they add or remove devices. Try again later |
| A driver package of another program runs the device | Update or uninstall the program that installed it, then create the controller again |
| Restart Windows once | Choose Restart, not Shut down, and create the controller again |

Turn on [the log](#the-log) for the details.

---

## Input

### Nothing arrives

- Open `joy.cpl`. When the controller is not there, the device did not start: see [Creating a controller](#creating-a-controller).
- When it is there and does not move, compare what you send with what the device has:

```csharp
Console.WriteLine($"{profile.ButtonCount} buttons");
Console.WriteLine(string.Join(", ", profile.AvailableAxes));
```

Axes and buttons that a device lacks are left out without an error.

In Windows Sandbox and over Remote Desktop, a program that reads Raw Input gets nothing from a
controller. Test there with `xbox-360-wired` and a program that reads XInput.

### The right stick moves the triggers

Controllers place their sticks on different axes. Set them through `HMGamepadStateHelpers.StandardAxes`, or
through the axes that `HMProfile.Sticks` and `HMProfile.Triggers` name.

### The sticks of an extracted profile stay in a corner

The profile was read with 2.4.4 or older, which could write the range of a stick wrong. Read the device
again with the [profile extractor](profiles/profile-extractor.md).

### A control of a force feedback stick never moves

It was added after `AddPidFfbBlock` with 2.4.4 or older. Build the descriptor again. Since 2.4.5 the
order of the calls does not matter.

### A hat has only eight directions

`Hat` knows eight. Set `HatDegrees`, `HatHundredths` or `HatRaw` for more
([Hats](sdk/hid-descriptor-builder.md#hats)).

### A browser shows an extra axis

A descriptor of your own has fields that do not fill whole bytes. Use trigger and axis sizes that are
multiples of 8. [`HidDescriptorBuilder`](sdk/hid-descriptor-builder.md) sees to that.

---

## Output

### `OutputReceived` is never raised

Subscribe before the game starts, and check that the game sends something: `HIDMaestroTest.exe xusb-vibrate 0`
sends rumble to the first XInput slot.

Rumble comes from different sources. An Xbox 360 profile gets it as `HMOutputSource.XInput`, and the others as
`HidOutput`, also from a browser. Handle both ([Output passthrough](sdk/output-passthrough.md)).

### A handler seems to do nothing

An exception in a handler is caught, so that it cannot stop the others. Turn on [the log](#the-log) and look for
`handler threw`.

### Force feedback effects do not play

- The profile has no force feedback reports. `AddPidFfbBlock` writes them, and of the catalog's profiles `sidewinder-force-feedback-2` has them.
- A descriptor of your own names no PID usage page, or leaves out the block load report. Windows then numbers the effects itself, and the reports with their strengths carry the number 0.
- The game makes more effects than the pool holds. That is 40, or 15 on `sidewinder-force-feedback-2`, or the number your program gave `PublishPidPool`.
- Your program gives a report to the effect made last. Go by the first byte of the report, which is the effect's number.

[Force feedback](sdk/force-feedback.md) shows a complete one.

### A game thinks an effect still plays

Your program has to say when an effect has ended. Call `PublishPidState` with the effect's number and
without `EffectPlaying`, when the game stops the effect and when its time has run out
([Force feedback](sdk/force-feedback.md#publishpidstate-tells-the-game-that-an-effect-has-ended)).

---

## Several controllers

### Every controller has the same name

Call `HMContext.FinalizeNames()` once after you have created them all, and again after each one you add
later.

### Removing many takes long

Windows removes one device at a time, in your program and across programs, so the total is the sum of all
([Several controllers](reference/multi-controller.md)).

---

## Do not end `WUDFHost.exe`

Windows runs many drivers in processes of that name, those of real Bluetooth controllers among them. Ending one
takes its devices down. Use `HIDMaestroTest.exe cleanup` instead.

---

## The log

Set an environment variable before the program starts:

| Variable | Effect |
|---|---|
| `HIDMAESTRO_DIAG=1` | Writes each step of creating and removing a controller to `%TEMP%\HIDMaestro\teardown_diag.log` |
| `HIDMAESTRO_TIMING=1` | Writes how long each step of a create took to `%TEMP%\HIDMaestro\setup_timing.log` |
| `HIDMAESTRO_TIMEOUT_SCALE=2` | Doubles every waiting time, for slow computers |

---

## Report a problem

[Open an issue](https://github.com/hifihedgehog/HIDMaestro/issues/new) with:

1. The version of HIDMaestro, from the properties of `HIDMaestro.Core.dll`.
2. The version of Windows, from `winver`.
3. What you did, what you expected and what happened, with the whole text of the exception.
4. `teardown_diag.log`, when a controller does not appear or does not go.
5. The devices, when Windows shows something odd: `Get-PnpDevice | Where-Object InstanceId -match 'HM_' | Format-List *`

A profile that is missing or wrong has
[a form of its own](https://github.com/hifihedgehog/HIDMaestro/issues/new?template=profile-contribution.yml).

---

*Last updated for HIDMaestro 2.4.5.*
