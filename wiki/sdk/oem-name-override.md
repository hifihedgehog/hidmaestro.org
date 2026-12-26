# OEM name override

*Give a virtual controller the name you want in `joy.cpl` and in DirectInput games, and get the old name back afterward.*

Windows keeps the names of game controllers by vendor and product ID, not by device. The
Game Controllers window (`joy.cpl`) and older games read them from there. `HMOemNameOverride`
puts your name in all the places they look and remembers what was there before.

```csharp
HMOemNameOverride.RecoverOrphans();                 // once, at startup

HMOemNameOverride.Set(profile.VendorId, profile.HidProductId, "Player 1");
using var controller = ctx.CreateController(profile);

// ...

controller.Dispose();
HMOemNameOverride.Clear(profile.VendorId, profile.HidProductId);
```

You need this only for a name of your own. Every controller already gets the name its profile
gives.

---

## The four calls

```csharp
public static class HMOemNameOverride
{
    public static void Set(ushort vid, ushort pid, string label);
    public static void Clear(ushort vid, ushort pid);
    public static int  RecoverOrphans();
    public static IReadOnlyList<HMOemNameOverrideEntry> ListActive();
}
```

**`Set`** saves the present names and writes yours. Call it again to change the name, and the
saved originals stay as they were. It needs administrator rights and throws
`UnauthorizedAccessException` without them.

**`Clear`** puts the saved names back. What was not there before is deleted. When you never
set a name for these IDs, it does nothing.

**`RecoverOrphans`** puts back every name on record and returns how many there were. Call it
when your program starts, in case it ended without `Clear` the last time. With nothing on
record it returns 0 at once and needs no special rights.

**`ListActive`** lists the names on record, for a support page or a log. Each entry has the IDs
(`VidPid`), the old name (`OriginalOemName`) and whether Windows knew the IDs at all
(`OriginalKeyExisted`).

Pass `HMProfile.HidProductId`, the product ID that `joy.cpl` and games read. It equals
`ProductId` for almost every profile. The eight wired Xbox One and Xbox Series profiles are the
exception, because Windows gives the real controllers' HID device an ID of its own.

---

## What to know before you use it

- **The name belongs to the IDs.** A real controller with the same vendor and product ID shows your name too while it is set.
- **Set the name first.** Games and `joy.cpl` read a name once. A window that was already open shows the old name until it is opened again.
- **One of the three places is per user.** On a computer with several accounts, `joy.cpl` shows your name to the account that set it.
- **`RecoverOrphans` takes back every name on record**, also one that another running program has set. That program's controllers show the old name until it calls `Set` again.

---

## Where Windows keeps the names

| Place | Value | Read by |
|---|---|---|
| `HKLM\...\DirectInput\VID_####&PID_####\OEM` | `OEM Name`, with a space | DirectInput games |
| `HKLM\...\Joystick\OEM\VID_####&PID_####` | `OEMName` | `joy.cpl` |
| `HKCU\...\Joystick\OEM\VID_####&PID_####` | `OEMName` | `joy.cpl`, before the one above |

All three sit under `SYSTEM\CurrentControlSet\Control\MediaProperties\PrivateProperties`.
Windows comes with names for many common IDs, such as "PC TWIN SHOCK Gamepad" for
`VID_0079&PID_0006`. Those stand in the last place, which `joy.cpl` reads first, so writing
one of the others alone changes nothing there. `Set` writes all three.

The old names are saved under `HKLM\SOFTWARE\HIDMaestroOemOverrides` before anything is
changed. If your program is killed at any point, `RecoverOrphans` finds the record and
restores the names.

---

## The name a profile gives

A controller you create without `Set` gets its name from the profile: `joystickName`, else
`deviceDescription`, else `productString`. HIDMaestro writes it to the second place only,
remembers what was there, and puts that back when the last controller with these IDs is gone.

Windows copies such a name to the user's own list the first time it meets the device. When the
controller goes, HIDMaestro deletes that copy, so a real controller with the same IDs does not
keep the virtual one's name. A name that was there before, or that someone changed, stays.

For IDs that Windows has a name for in the user's list, that name shows until you call `Set`.

[The design note](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/oem-name-override.md)
in the repository has the full registry paths and the record's layout.

---

*Last updated for HIDMaestro 2.4.3.*
