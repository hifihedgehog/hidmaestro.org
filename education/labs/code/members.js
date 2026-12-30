/* What can stand behind a point, for the list in the editor. The names come from the lab's own C#, the short words from here. */

import { library } from "../../code/lab.mjs";

const SAY = {
    Pad: { Tap: "presses a button and lets go", Press: "holds a button down", Release: "lets go of a button", Stick: "moves the left stick, each number from -1 to 1", RightStick: "moves the right stick", Triggers: "pulls L2 and R2, from 0 to 1", Wait: "waits so many milliseconds", WaitUntil: "waits until a time since the start", Time: "seconds since the start", Shaken: "runs when a game shakes the controller", Dispose: "takes the controller away" },
    Switch: { Pressed: "waits for the big switch" },
    Console: { WriteLine: "prints a line", Write: "prints without a new line", ReadLine: "waits for a typed line", ReadKey: "waits for a key", Clear: "empties the output", KeyAvailable: "is a key waiting?" },
    HMContext: { LoadDefaultProfiles: "loads the 344 devices", InstallDriver: "puts the driver on this PC", CreateController: "makes the controller", GetProfile: "finds a device by its name", AllProfiles: "every device it knows" },
    HMController: { SubmitState: "sends sticks and buttons", SubmitRawReport: "sends your own bytes", OutputReceived: "runs when a message arrives", Profile: "what it is" },
    HMProfile: { ButtonCount: "how many buttons", Name: "its name", Vendor: "who made it", Type: "gamepad, wheel, mouse ...", StickBits: "how finely a stick is measured", IsDeployable: "is its description known?" },
};
const FIRST = { Pad: ["Tap", "Press", "Release", "Wait", "WaitUntil", "Stick", "Time"], Math: ["PI", "Cos", "Sin", "Clamp", "Sqrt", "Abs", "Round"] };
const LATER = new Set(["Equals", "GetHashCode", "GetType"]);

/* Which type a name stands for. Good enough for the programs of the lessons: `var pad = new Pad();`, `foreach (var c in hm.AllProfiles)`. */
function typeOf(name, text) {
    const T = library().types; let m;
    if ((m = new RegExp(`\\b${name}\\s*=\\s*new\\s+(\\w+)`).exec(text)) || (m = new RegExp(`\\b([A-Z]\\w*)\\??\\s+${name}\\s*[=;,)]`).exec(text)) && T.has(m[1])) return T.has(m[1]) ? [m[1], "items"] : null;
    if (new RegExp(`\\b${name}\\s+in\\s+\\w+\\.AllProfiles|\\b${name}\\s*=\\s*\\w+\\.GetProfile|\\(${name}\\s*=>`).test(text)) return ["HMProfile", "items"];
    if (new RegExp(`\\b${name}\\s*=\\s*\\w+\\.CreateController`).test(text)) return ["HMController", "items"];
    if (new RegExp(`\\bstring\\s+${name}\\b`).test(text)) return ["string", "items"];
    return T.has(name) ? [name, "statics"] : null;
}

export function members(name, text) {
    const found = typeOf(name, text); if (!found) return []; const [type, part] = found, def = library().types.get(type); if (!def) return [];
    const say = SAY[type] || {}, first = FIRST[type] || [], out = [];
    for (const [n, m] of def[part]) {
        if (LATER.has(n) || /^[a-z]/.test(n)) continue;
        const call = m.kind === "method", p = call ? m.list[0].params.map(q => q.name).join(", ") : "";
        out.push({ name: n, call, sign: call ? `(${p})` : "", note: say[n] || "" });
    }
    if (def.type?.k === "enum") return out;
    const rank = x => (i => i < 0 ? x.note ? 50 : 99 : i)(first.indexOf(x.name));
    return out.sort((a, b) => rank(a) - rank(b) || (a.name < b.name ? -1 : 1));
}
