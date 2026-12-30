/* Everything the code lab can do, in the order of the menu. */
import { lock } from "./missions/lock.js";
import { beat } from "./missions/beat.js";
import { draw } from "./missions/draw.js";
import { swing } from "./missions/swing.js";
import { data } from "./missions/data.js";
import { talk } from "./missions/talk.js";
import { loop } from "./missions/loop.js";
import { flip } from "./missions/switch.js";
import { road } from "./missions/road.js";
import { free } from "./missions/free.js";
export const MISSIONS = [lock, beat, draw, swing, data, talk, loop, flip, road, free];
