// Aki the Sister - generated from Anna Netorase 1.3.4 js/data/story/sister.js.
// Everything the story needs from the game is provided locally so this file can
// load as a data: module (no imports allowed).

let API = null;
const emit = (name, payload = {}) => API.emit(name, payload);
const notify = (text, extra = {}) => API.emit('notify', { text, ...extra });

function itemDef(id) { return API ? API.content.get('items', id) : null; }
function count(s, id) {
  const def = itemDef(id);
  if (!def) return 0;
  return def.stat ? (s.stats?.[def.stat] || 0) : (s.items?.[id] || 0);
}
function give(s, id, n = 1) {
  const def = itemDef(id);
  if (!def) throw new Error(`Unknown item "${id}"`);
  const cur = def.stat ? (s.stats?.[def.stat] || 0) : (s.items?.[id] || 0);
  const next = Math.max(0, cur + n);
  if (def.stat) { s.stats ||= {}; s.stats[def.stat] = next; }
  else {
    s.items ||= {};
    if (next) s.items[id] = next; else delete s.items[id];
  }
  return next;
}
// The quiet date is a home date, but the bull is with Aki: no Anna pregnancy roll.
function dateFinished(s) {
  s.rel ||= { compulsion: 0, counters: { dates: 0 } };
  s.rel.counters ||= { dates: 0 };
  s.rel.counters.dates = (s.rel.counters.dates || 0) + 1;
  s.flags.dateDone = true;
  s.flags.nextDateDay = s.day + 1;
  s.flags.talkTopic = 'date';
  s.flags.dateBare = false;
}

// Aki's cycle (Bloom), copied from 1.3.4 cycle.js.
const AKI_CYCLE_LEN = 8;
const AKI_OVULATION_DAYS = [3, 4, 5];
function hasAkiCycleApp(s) { return !!s.flags?.akiBloomUnlocked; }
function akiCycleDay(s) {
  if (!hasAkiCycleApp(s)) return null;
  const anchor = s.flags.akiCycleAnchor ?? s.day;
  return ((s.day - anchor) % AKI_CYCLE_LEN + AKI_CYCLE_LEN) % AKI_CYCLE_LEN;
}
function isAkiOvulating(s) {
  const d = akiCycleDay(s);
  return d != null && AKI_OVULATION_DAYS.includes(d);
}
function installAkiCycleApp(s) {
  s.flags.akiBloomUnlocked = true;
  if (s.flags.akiCycleAnchor == null) s.flags.akiCycleAnchor = s.day;
}

function headPortrait(src, { x, y, h } = { x: 0.5, y: 0.21, h: 0.34 }, aspect = 896 / 1195) {
  const H = 34 / h;
  const W = H * aspect;
  return `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <image href="${src}" x="${(20 - W * x).toFixed(1)}" y="${(20 - H * y).toFixed(1)}" width="${W.toFixed(1)}" height="${H.toFixed(1)}" preserveAspectRatio="none"/>
</svg>`;
}

// Sister: Aki moves to town and starts dropping by the flat from noon, often
// staying the night on the sofa. While she is around the usual bull-date
// invitation is off the table until Anna quietly proposes doing it with Charly
// in the room. Aki notices affair evidence and has to be talked down before the
// part of the day ends, or she leaves for a while. Her phone (left outside the
// bathroom) adds her cycle to Bloom; fertile days change what she does with
// tissues and on the sofa. She also starts a load if laundry is waiting.
//
// All art paths are planned names; missing pictures fall back to neutral.


const akiAtHome = s => !!s.flags.akiVisiting && s.characters.aki?.map === 'home';
const akiFertile = s => !!s.flags.akiBloomUnlocked && isAkiOvulating(s);
// Stable per-day/visit pick so an open dialog does not reshuffle its lines.
const akiChatPick = (s, n) => (((s.day || 0) * 3 + (s.flags.akiVisitCount || 0)) % n);

// Evidence Aki can walk in on. First match wins; `clear` removes the physical
// trace once she accepts the excuse. Tissues are deliberately NOT evidence —
// they only get a reaction out of her on a fertile day (see akiNoticeEvidence).
const EVIDENCE = [
  ['condoms', s => !!(s.flags.usedCondom || s.flags.sofaCondom || s.flags.sofaCondom2 || (s.flags.bedMess || 0) >= 3),
    s => {
      s.flags.usedCondom = false;
      s.flags.sofaCondom = false;
      s.flags.sofaCondom2 = false;
      s.flags.bedMess = 0;
      s.flags.bedMade = true;
    }],
  ['laundry', s => !!(s.flags.clothesOnFloor || s.flags.sofaClothes
      || (s.flags.bedStained && !s.flags.akiNtrCaughtDone)),
    s => {
      s.flags.clothesOnFloor = false;
      s.flags.sofaClothes = false;
      s.flags.bedStained = false;
      s.flags.bedMade = true;
    }],
  ['computer', s => !!(s.flags.pornCaught || s.flags.netoraseOpen)
      && s.day - (s.flags.akiComputerExcused || 0) >= 3,
    s => { s.flags.akiComputerExcused = s.day; }],
];

function evidenceKind(s) {
  const hit = EVIDENCE.find(([, test]) => test(s));
  return hit ? hit[0] : null;
}

function clearEvidence(s, kind) {
  const hit = EVIDENCE.find(([k]) => k === kind);
  if (hit) hit[2](s);
}

// Where the physical trace actually is, so she stands next to it when she
// accuses you instead of always hovering by the sofa.
function evidenceSpot(s, kind = s.flags.akiSuspectKind) {
  if (kind === 'computer') return 'desk';
  if (kind === 'condoms') {
    if (s.flags.usedCondom || (s.flags.bedMess || 0) >= 3) return 'bed';
    return 'sofa';
  }
  if (kind === 'laundry') {
    if (s.flags.clothesOnFloor || s.flags.bedStained) return 'bed';
    return 'sofa';
  }
  return 'sofa';
}

const EVIDENCE_LINES = {
  condoms: 'Aki has gone very still. She is looking at the condom wrapper.',
  laundry: 'Aki is holding up a piece of someone else\'s clothing.',
  computer: 'Aki is at the desk. The browser history is open.',
};

function notice(s, kind) {
  s.flags.akiSuspect = true;
  s.flags.akiSuspectSlot = s.slot;
  s.flags.akiSuspectKind = kind;
  notify(EVIDENCE_LINES[kind] || 'Aki has noticed something.');
}

function sendAkiForBath(s, { mast = false } = {}) {
  s.flags.akiBathing = true;
  s.flags.akiBathMast = mast;
  s.flags.akiBathSlot = s.slot;
  // Mast frames scatter randomly across the drawn mast moments (1..3).
  // aki_bath itself stays the plain bath keyhole; mast gets its own frames.
  s.flags.akiBathMastFrame = mast ? 1 + Math.floor(Math.random() * 3) : 1;
  s.flags.akiCouchMast = false;
  s.flags.akiTowelStay = true;
}

function endAkiBath(s) {
  if (!s.flags.akiBathing) return;
  if (s.keyhole?.id === 'akiBath') s.keyhole = null;
  s.flags.akiBathing = false;
  s.flags.akiBathMast = false;
  if (s.doors) s.doors['home.bathroom'] = true;
}

function akiLeaves(s) {
  s.flags.akiVisiting = false;
  s.flags.akiStayNight = false;
  s.flags.akiCouchMast = false;
  s.flags.akiCouchPeeked = false;
  s.flags.akiCouchPeekRequested = false;
  s.flags.akiSuspect = false;
  s.flags.akiSuspectKind = null;
  s.flags.akiScanToday = false;
  s.flags.akiNtrWatching = false;
  s.flags.akiNtrFrame = 0;
  s.flags.akiNtrFrame2 = false;
  s.flags.akiNtrPeeks = 0;
  s.flags.akiNtrAfterShown = false;
  s.flags.akiNtrDoorScene = false;
  s.flags.akiNtrAgain = false;
  s.flags.akiNtrWankCaught = false;
  s.flags.akiTowelStay = false;
  s.flags.akiBedSleep = false;
  s.flags.akiBedCaught = false;
  s.flags.akiBedSleepWoke = false;
  s.flags.akiBedSleepChoice = null;
  endAkiBath(s);
}

// ---- Bull dares -----------------------------------------------------------
// After the first caught night the bull starts texting Aki little tasks. She
// has to do them near the player while he is busy. These are scenes, not
// objects: every dare is a short dialog with a choice (ignore / notice / stop /
// play along / tell Anna). The level rises on its own, and Anna can walk in on
// the bolder ones.
const AKI_DARES = [
  // ---- level 1 -----------------------------------------------------------
  { id: 's1_pillow', level: 1, on: 'playGames', place: 'sofa', outfit: 'casual',
    open: 'Behind you, on the sofa, a cushion moves. Then a sound, swallowed almost in time.',
    intro: [
      'aki(blush): …don’t turn around. {voice:fHmm}',
      'aki(blush): He says I have to. While you play. Door open. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You really didn’t notice. That’s… fine. That’s fine. {voice:fHonestly}'],
    notice: ['aki(surprised): You heard. I know you heard. {voice:fComeOn}'],
    stop: ['aki(annoyed): Fine. I’ll tell him I failed. {voice:fHonestly}'],
    play: ['aki(blush): You’re not supposed to help. …Don’t stop. {voice:fHmm}'],
  },
  { id: 's1_shower', level: 1, on: 'watchTv', place: 'bathtub', outfit: 'towel', door: 'home.bathroom',
    open: 'The bathroom door is ajar. The water is not running. On the television, someone laughs at nothing.',
    intro: [
      'aki(blush): The TV’s loud. I thought— I thought it would cover it. {voice:fHmm}',
      'aki(annoyed): Don’t come in. I mean it. {voice:fComeOn}',
    ],
    ignore: ['aki(thinking): He didn’t hear. Good. {voice:fHonestly}'],
    notice: ['aki(surprised): The TV wasn’t that loud, was it. {voice:fHmm}'],
    stop: ['aki(annoyed): I’m not doing it in the bathroom. Tell him I said no. {voice:fComeOn}'],
    play: ['aki(blush): …If you come in here, I’ll scream. {voice:fHonestly}'],
  },
  { id: 's1_kitchen', level: 1, on: 'cook', place: 'bed', outfit: 'casual',
    open: 'You are chopping something. From the bedroom, the bed creaks, slow and careful.',
    intro: [
      'aki(blush): I’m just— the mattress is loud. That’s all. {voice:fHmm}',
      'aki(thinking): He said the kitchen smells like me now. I don’t know what that means. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You keep cooking. I can hear you not listening. {voice:fHonestly}'],
    notice: ['aki(surprised): You stopped chopping. {voice:fHmm}'],
    stop: ['aki(annoyed): Great. Now I’m hungry and embarrassed. {voice:fComeOn}'],
    play: ['aki(blush): Keep chopping. Please. {voice:fHmm}'],
  },
  { id: 's1_hall', level: 1, on: 'slot', place: 'kitchen', outfit: 'casual',
    open: 'You get up for water. The bathroom door opens and Aki comes out with her face still pink.',
    intro: [
      'aki(surprised): Oh. You’re— hi. {voice:fHmm}',
      'aki(blush): I was just. Washing my hands. For a long time. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): He bought it. He definitely didn’t buy it. {voice:fHonestly}'],
    notice: ['aki(blush): Stop looking at me like that. {voice:fComeOn}'],
    stop: ['aki(annoyed): Nothing happened. Go back to your game. {voice:fHonestly}'],
    play: ['aki(blush): …Don’t say anything to Anna. {voice:fHmm}'],
  },

  // ---- level 2 -----------------------------------------------------------
  { id: 's2_charger', level: 2, on: 'playGames', place: 'desk', outfit: 'casual',
    open: 'Something moves under your desk. Aki is on the floor by your chair, one hand out of sight.',
    intro: [
      'aki(blush): I’m looking for my charger. {voice:fHmm}',
      'aki(annoyed): Don’t look down. You’ll make it weird. {voice:fComeOn}',
    ],
    ignore: ['aki(thinking): You didn’t look. You’re either blind or polite. {voice:fHonestly}'],
    notice: ['aki(surprised): I said don’t look down. {voice:fHmm}'],
    stop: ['aki(annoyed): Fine. I’ll find it later. {voice:fComeOn}'],
    play: ['aki(blush): You’re supposed to keep playing. …You’re not playing. {voice:fHmm}'],
  },
  { id: 's2_blanket', level: 2, on: 'watchTv', place: 'sofa', outfit: 'casual',
    open: 'The blanket beside you shifts. Aki is under it, very close, and her breathing is not the breathing of someone watching television.',
    intro: [
      'aki(blush): It’s cold. That’s all. {voice:fHmm}',
      'aki(blush): Don’t touch the blanket. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You keep watching. I can be quiet. I can be so quiet. {voice:fHonestly}'],
    notice: ['aki(surprised): You felt that. {voice:fHmm}'],
    stop: ['aki(annoyed): I’m going to my side. This side. {voice:fComeOn}'],
    play: ['aki(blush): …Don’t stop watching. Just don’t look. {voice:fHmm}'],
  },
  { id: 's2_foot', level: 2, on: 'cook', place: 'kitchen', outfit: 'casual',
    open: 'Under the table, something warm finds your knee. Aki is still eating, eyes on her plate.',
    intro: [
      'aki(blush): Sorry. My foot. {voice:fHmm}',
      'aki(thinking): He said to make it obvious. This is obvious, right? {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You didn’t move your leg. {voice:fHonestly}'],
    notice: ['aki(blush): …You’re not moving. {voice:fHmm}'],
    stop: ['aki(annoyed): Fine. I’ll sit on my hands. {voice:fComeOn}'],
    play: ['aki(blush): You’re supposed to pretend you didn’t notice. {voice:fHmm}'],
  },
  { id: 's2_brush', level: 2, on: 'watchTv', place: 'bathtub', outfit: 'towel', door: 'home.bathroom',
    open: 'The bathroom door is open. Aki is at the sink in a towel, toothbrush in her mouth, watching you through the mirror.',
    intro: [
      'aki(blush): I’m brushing my teeth. {voice:fHmm}',
      'aki(blush): The towel’s fine. Don’t look at the towel. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): He’s watching the screen. The screen. {voice:fHonestly}'],
    notice: ['aki(surprised): The mirror works both ways. {voice:fHmm}'],
    stop: ['aki(annoyed): Out. I’m closing the door. {voice:fComeOn}'],
    play: ['aki(blush): …You’re doing it on purpose. {voice:fHmm}'],
  },

  // ---- level 3 -----------------------------------------------------------
  { id: 's3_lap', level: 3, on: 'playGames', place: 'desk', outfit: 'casual',
    open: 'Aki leans on the arm of your chair, then sits on it, then slides down into your lap as if it were the most normal thing in the flat.',
    intro: [
      'aki(blush): Just for a second. My feet hurt. {voice:fHmm}',
      'aki(annoyed): Don’t make it weird. {voice:fComeOn}',
    ],
    ignore: ['aki(thinking): You didn’t push me off. You didn’t do anything. {voice:fHonestly}'],
    notice: ['aki(blush): You’re very still. {voice:fHmm}'],
    stop: ['aki(annoyed): Fine. I’ll stand. {voice:fComeOn}'],
    play: ['aki(blush): He said not to get up until you make me. {voice:fHmm}'],
  },
  { id: 's3_headlap', level: 3, on: 'watchTv', place: 'sofa', outfit: 'casual',
    open: 'Aki puts her head on your thigh. Her hand disappears under the blanket, and the blanket starts to move in small, even waves.',
    intro: [
      'aki(blush): I’m tired. That’s all. {voice:fHmm}',
      'aki(thinking): Keep watching your show. Please. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You didn’t even look down. {voice:fHonestly}'],
    notice: ['aki(surprised): You looked. {voice:fHmm}'],
    stop: ['aki(annoyed): I’ll go to my end of the sofa. {voice:fComeOn}'],
    play: ['aki(blush): …Your hand’s on my hair. That’s not helping. {voice:fHmm}'],
  },
  { id: 's3_water', level: 3, on: 'cook', place: 'kitchen', outfit: 'casual',
    open: 'Aki reaches past you for a glass and knocks it over. Water down her front, her shirt clinging, and she does not go to change.',
    intro: [
      'aki(surprised): Oh no. {voice:fHmm}',
      'aki(blush): It’s fine. I’ll just— it’s fine. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You handed me a towel and looked away. {voice:fHonestly}'],
    notice: ['aki(blush): You’re staring. {voice:fHmm}'],
    stop: ['aki(annoyed): I’m going to change. Don’t follow. {voice:fComeOn}'],
    play: ['aki(blush): It’s cold. That’s why. That’s the only reason. {voice:fHmm}'],
  },
  { id: 's3_phone', level: 3, on: 'watchTv', place: 'sofa', outfit: 'casual',
    open: 'Aki is on the phone beside you, voice low and hurried. “I can’t— he’s right here.” She doesn’t get up.',
    intro: [
      'aki(blush): He says don’t hang up. {voice:fHmm}',
      'aki(annoyed): This is your fault. You’re sitting there. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You turned the volume up. {voice:fHonestly}'],
    notice: ['aki(surprised): You heard that. {voice:fHmm}'],
    stop: ['aki(annoyed): I’m hanging up. {voice:fComeOn}'],
    play: ['aki(blush): He can hear you. He knows you’re listening. {voice:fHmm}'],
  },

  // ---- level 4 -----------------------------------------------------------
  { id: 's4_zip', level: 4, on: 'slot', place: 'bed', outfit: 'casual', door: 'home.bedroom',
    open: 'Aki is in the bedroom doorway with her back to you, one hand between her shoulder blades, tugging at a zip she can’t reach.',
    intro: [
      'aki(blush): Can you— just the zip. {voice:fHmm}',
      'aki(thinking): And don’t step back after. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You did the zip and left the room. {voice:fHonestly}'],
    notice: ['aki(blush): You’re still standing there. {voice:fHmm}'],
    stop: ['aki(annoyed): I’ll do it myself. {voice:fComeOn}'],
    play: ['aki(blush): Lower. The zip goes lower. {voice:fHmm}'],
  },
  { id: 's4_massage', level: 4, on: 'watchTv', place: 'sofa', outfit: 'casual',
    open: 'Aki sits in front of you on the floor, back to the sofa, and pulls her hair over one shoulder. “My shoulders,” she says. “Please.”',
    intro: [
      'aki(blush): Just my shoulders. {voice:fHmm}',
      'aki(blush): He said I have to ask you. That’s all he said. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You rubbed my shoulders for exactly ten seconds. {voice:fHonestly}'],
    notice: ['aki(blush): Your hands stopped. {voice:fHmm}'],
    stop: ['aki(annoyed): Forget it. {voice:fComeOn}'],
    play: ['aki(blush): Lower. Not— not that low. …That low. {voice:fHmm}'],
  },
  { id: 's4_photo', level: 4, on: 'playGames', place: 'bed', outfit: 'casual', door: 'home.bedroom',
    open: 'Your phone buzzes. A photo from Aki, taken in the bedroom, her face half out of frame. When you look up, she is standing in the doorway watching you look.',
    intro: [
      'aki(blush): Did you open it. {voice:fHmm}',
      'aki(annoyed): Don’t answer. Your face already did. {voice:fComeOn}',
    ],
    ignore: ['aki(thinking): You didn’t open it. You just kept playing. {voice:fHonestly}'],
    notice: ['aki(blush): You’re looking at me now. {voice:fHmm}'],
    stop: ['aki(annoyed): Delete it. {voice:fComeOn}'],
    play: ['aki(blush): Keep looking at me. Not the photo. Me. {voice:fHmm}'],
  },
  { id: 's4_hair', level: 4, on: 'cook', place: 'kitchen', outfit: 'casual',
    open: 'Aki comes up behind you at the counter, takes your wrist, and puts your hand in her hair. “Hold it,” she says. “Just hold it.”',
    intro: [
      'aki(blush): I’m not going to explain. {voice:fHmm}',
      'aki(blush): Don’t let go until I say. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You held my hair and looked at the wall. {voice:fHonestly}'],
    notice: ['aki(blush): You’re holding it tighter. {voice:fHmm}'],
    stop: ['aki(annoyed): Let go. {voice:fComeOn}'],
    play: ['aki(blush): …Don’t stop. And don’t look down. {voice:fHmm}'],
  },

  // ---- level 5 -----------------------------------------------------------
  { id: 's5_dinner', level: 5, on: 'cook', place: 'kitchen', outfit: 'casual',
    open: 'Anna is talking about her day. Under the table, Aki’s hand finds your thigh and stays there.',
    intro: [
      'aki(thinking): Don’t react. She’ll see. {voice:fHonestly}',
      'aki(blush): He said while she’s talking. {voice:fHmm}',
    ],
    ignore: ['aki(thinking): You nodded at Anna and didn’t move. {voice:fHonestly}'],
    notice: ['aki(surprised): You jumped. {voice:fHmm}'],
    stop: ['aki(annoyed): I’m going to wash my hands. {voice:fComeOn}'],
    play: ['aki(blush): Anna’s still talking. {voice:fHmm}'],
  },
  { id: 's5_annashower', level: 5, on: 'slot', place: 'kitchen', outfit: 'casual',
    open: 'The shower starts in the bathroom. Aki appears in the kitchen, wearing only a shirt, and leans back against the counter.',
    intro: [
      'aki(blush): She’ll be in there for a while. {voice:fHmm}',
      'aki(blush): He said to do it where you can see. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You kept drying the dishes. {voice:fHonestly}'],
    notice: ['aki(blush): You’re not drying anything anymore. {voice:fHmm}'],
    stop: ['aki(annoyed): Fine. I’ll go wait in my room. {voice:fComeOn}'],
    play: ['aki(blush): If she comes out, this is your fault. {voice:fHmm}'],
  },
  { id: 's5_annadozed', level: 5, on: 'slot', place: 'sofa', outfit: 'pyjamas',
    open: 'Anna has fallen asleep in the armchair with a book on her chest. Aki is on the sofa beside you, close enough that you can feel her breath.',
    intro: [
      'aki(blush): Don’t wake her. {voice:fHmm}',
      'aki(blush): He said right here. Next to you. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You let me. You just let me. {voice:fHonestly}'],
    notice: ['aki(surprised): You’re watching me. {voice:fHmm}'],
    stop: ['aki(annoyed): I’m going to bed. {voice:fComeOn}'],
    play: ['aki(blush): She’s right there. {voice:fHmm}'],
  },
  { id: 's5_bed', level: 5, on: 'playGames', place: 'bed', outfit: 'casual', door: 'home.bedroom',
    open: 'The bedroom door is open. Aki is in your bed, under your blanket, and she has not taken her eyes off the doorway since you sat down at the computer.',
    intro: [
      'aki(blush): You’re supposed to be playing. {voice:fHmm}',
      'aki(annoyed): This is my dare. Not yours. {voice:fHonestly}',
    ],
    ignore: ['aki(thinking): You played for an hour. I listened to the game music. {voice:fHonestly}'],
    notice: ['aki(surprised): You turned around. {voice:fHmm}'],
    stop: ['aki(annoyed): I’m getting out of your bed. {voice:fComeOn}'],
    play: ['aki(blush): You’re not even pretending to play now. {voice:fHmm}'],
  },
];

const DARE_LABELS = {
  ignore: 'Pretend you noticed nothing.',
  notice: 'Look at her. Let her know you saw.',
  stop: 'Tell her to stop.',
  play: 'Play along.',
  tell: 'Tell Anna.',
};

const DARE_ACT = {
  ignore: 'You keep your eyes where they were. The room gets smaller around the sound.',
  notice: 'You turn your head. She freezes with her hand still where it was.',
  stop: 'You stand up. She stops, and the silence is worse than the sound was.',
  play: 'You do not stop her. You make a little more noise of your own, so she knows you are still there.',
};

const DARE_AFTER = {
  ignore: 'aki(thinking): …You didn’t notice. Or you’re being kind. I don’t know which is worse. {voice:fHonestly}',
  notice: 'aki(blush): Don’t say it. Don’t you dare say it. {voice:fHmm}',
  stop: 'aki(annoyed): I’m telling him it’s your fault. {voice:fComeOn}',
  play: 'aki(blush): …I hate that this helps. {voice:fHonestly}',
};

function dareLevel(s) {
  return Math.max(1, Math.min(5, s.flags.akiDareLevel || 1));
}

function dareApply(s, dare, kind) {
  s.flags.akiDareActive = false;
  s.flags.akiDareOutcome = kind;
  s.flags.akiDareLast = dare.id;
  s.flags.akiDareDay = s.day;
  s.flags.akiDareDayCount = (s.flags.akiDareDayCount || 0) + 1;
  s.flags.akiDareSeen = [...(s.flags.akiDareSeen || []).slice(-7), dare.id];
  if (kind === 'tell') {
    s.flags.akiDareBurned = true;
    s.flags.akiDarePauseUntil = s.day + 2;
    s.flags.akiDareTrust = Math.max(-5, (s.flags.akiDareTrust || 0) - 1);
    s.flags.akiDareFail = (s.flags.akiDareFail || 0) + 1;
    s.flags.akiSulk = true;
    s.flags.akiSulkDay = s.day;
    return;
  }
  if (kind === 'stop') {
    s.flags.akiDareFail = (s.flags.akiDareFail || 0) + 1;
    s.flags.akiDareTrust = Math.max(-5, (s.flags.akiDareTrust || 0) - 1);
    s.flags.akiDareLevel = Math.min(5, dareLevel(s) + 1);
    s.flags.akiSulk = true;
    s.flags.akiSulkDay = s.day;
    return;
  }
  s.flags.akiDareTrust = Math.min(8, (s.flags.akiDareTrust || 0) + (kind === 'play' ? 2 : kind === 'notice' ? 1 : 0));
  s.flags.akiDareLevel = Math.min(5, dareLevel(s) + 1);
  s.flags.akiSulk = false;
  // Bolder dares can be walked in on by Anna. The separate talk plays after the
  // dare dialog.
  if (dare.level >= 4 && s.characters.anna?.map === 'home' && Math.random() < 0.45) {
    s.flags.akiDareAnnaCaught = true;
  }
}

function darePool(s, trigger) {
  return AKI_DARES.filter(dare => {
    if (dare.on !== trigger) return false;
    const level = dareLevel(s);
    return dare.level <= level && dare.level >= level - 1;
  });
}

function startDare(s, trigger) {
  if (!s.flags.akiDareUnlocked || !s.flags.akiNtrCaughtDone) return false;
  if (!akiAtHome(s) || s.map !== 'home') return false;
  if (s.flags.akiDareActive || s.flags.akiNtrWatching || s.flags.akiQuietDateActive) return false;
  if (s.flags.dateActive || s.flags.workDateActive || s.flags.akiSuspect || s.flags.akiBathing) return false;
  if (s.flags.annaBathing || s.flags.cleanupWaiting || s.flags.pregnantDate) return false;
  if (s.dialog || s.cutscene || s.phone?.open || s.keyhole) return false;
  if (trigger === 'slot' && s.slot !== 3 && s.slot !== 4) return false;
  if (trigger === 'slot' && s.location === 'bathtub') return false;
  if (s.flags.akiDareDay !== s.day) {
    s.flags.akiDareDay = s.day;
    s.flags.akiDareDayCount = 0;
  }
  if ((s.flags.akiDareDayCount || 0) >= 2) return false;
  if (s.flags.akiDareBurned) {
    if (s.day < (s.flags.akiDarePauseUntil || 0)) return false;
    s.flags.akiDareBurned = false;
    s.flags.akiSulk = false;
  }
  if (s.flags.akiSulk && s.day > (s.flags.akiSulkDay || 0)) s.flags.akiSulk = false;
  const pool = darePool(s, trigger);
  if (!pool.length) return false;
  if (Math.random() > (trigger === 'slot' ? 0.2 : 0.45)) return false;
  const recent = new Set((s.flags.akiDareSeen || []).slice(-5));
  const fresh = pool.filter(d => !recent.has(d.id));
  const list = fresh.length ? fresh : pool;
  const pick = list[Math.floor(Math.random() * list.length)];
  s.flags.akiDareActive = true;
  s.flags.akiDareId = pick.id;
  s.flags.akiDareOutcome = null;
  s.flags.akiDareAnnaCaught = false;
  return true;
}

function dareBranch(dare, kind) {
  const branch = {
    text: dare.labels?.[kind] || DARE_LABELS[kind],
    run: s => dareApply(s, dare, kind),
    then: kind === 'tell'
      ? [
        { text: 'You take out your phone. She sees the screen and goes pale.', speaker: 'you' },
        'aki(surprised): You told her? You— {voice:fHmm}',
      ]
      : [
        { text: DARE_ACT[kind], speaker: 'you' },
        ...(dare[kind] || []),
        DARE_AFTER[kind],
      ],
  };
  if (kind === 'play') branch.if = { fn: s => dareLevel(s) >= 3 && dare.allowPlay !== false };
  if (kind === 'tell') branch.if = { fn: s => s.characters.anna?.map === 'home' && !s.flags.akiNtrWatching };
  return branch;
}

function buildDareDialogs() {
  const out = {};
  for (const dare of AKI_DARES) {
    out['akiDare_' + dare.id] = { with: 'aki', script: [
      { text: dare.open, speaker: 'you' },
      ...dare.intro,
      { choose: [
        dareBranch(dare, 'ignore'),
        dareBranch(dare, 'notice'),
        dareBranch(dare, 'stop'),
        dareBranch(dare, 'play'),
        dareBranch(dare, 'tell'),
      ] },
    ] };
  }
  return out;
}

// One cutscene per trigger; inside it only the chosen dare's placement and
// dialog run. Keeping it per-trigger avoids a pile of identical handlers.
function dareSteps() {
  const steps = ['routines pause'];
  for (const dare of AKI_DARES) {
    steps.push(
      { if: { fn: s => s.flags.akiDareId === dare.id }, character: 'aki', place: { map: 'home', location: dare.place }, outfit: dare.outfit || 'casual' },
    );
    if (dare.door) {
      steps.push({ if: { fn: s => s.flags.akiDareId === dare.id }, door: dare.door, open: true });
    }
  }
  steps.push({ if: { notFlag: 'akiDareFirst' }, dialog: 'akiDareFirst' });
  steps.push({ if: { notFlag: 'akiDareFirst' }, flag: 'akiDareFirst' });
  for (const dare of AKI_DARES) {
    steps.push({ if: { fn: s => s.flags.akiDareId === dare.id }, dialog: 'akiDare_' + dare.id });
  }
  steps.push(
    { if: { fn: s => s.flags.akiDareOutcome === 'tell' }, dialog: 'akiDareToldAnna' },
    { if: { fn: s => !!s.flags.akiDareAnnaCaught }, dialog: 'akiDareAnnaCaught' },
    { if: { fn: s => s.flags.akiDareOutcome === 'tell' }, run: s => { akiLeaves(s); } },
    { if: { fn: s => s.flags.akiDareOutcome === 'tell' }, character: 'aki', place: { map: 'akiFlat', location: 'bed' }, outfit: 'casual' },
    { if: { fn: s => s.flags.akiDareOutcome === 'tell' }, notify: 'Aki takes her phone and leaves without another word.' },
    { if: { fn: s => s.flags.akiDareOutcome === 'tell' }, log: 'Aki is gone. The dares stop, for now.' },
    ...AKI_DARES.filter(d => d.door).map(d => (
      { if: { fn: s => s.flags.akiDareId === d.id }, door: d.door, open: false }
    )),
    { run: s => {
      s.flags.akiDareActive = false;
      s.flags.akiDareId = null;
      s.flags.akiDareOutcome = null;
      s.flags.akiDareAnnaCaught = false;
    } },
    'routines release',
  );
  return steps;
}

function buildDareCutscenes() {
  const out = {};
  const steps = dareSteps();
  for (const trigger of ['playGames', 'watchTv', 'cook', 'cookForAnnaPregnant']) {
    out['akiDare_' + trigger] = {
      on: { event: 'action:performed', when: (ev, s) => ev.id === trigger && startDare(s, trigger) },
      steps,
    };
  }
  out.akiDare_slot = {
    on: { event: 'slot:change', when: (ev, s) => startDare(s, 'slot') },
    steps,
  };
  return out;
}

const CONDITIONS = {
  akiHome: { fn: s => akiAtHome(s) },
  akiSuspect: { flag: 'akiSuspect' },
  akiNotAway: { fn: s => !s.flags.akiAwayUntil || s.day > s.flags.akiAwayUntil },
  akiFertile: { fn: s => akiFertile(s) },
};

const ROUTINES = {
  aki: {
    default: {
      daily: true,
      slots: {
        early: s => (s.flags.akiVisiting && s.flags.akiStayNight
          ? { at: 'home.sofa', outfit: 'pyjamas' }
          : 'akiFlat.bed'),
        morning: 'akiFlat.bed',
        noon: s => (s.flags.akiVisiting ? { at: 'home.sofa', outfit: 'casual' } : 'akiFlat.bed'),
        afternoon: s => (s.flags.akiBathing
          ? { at: 'home.bathtub', outfit: 'towel' }
          : s.flags.akiVisiting ? { at: 'home.sofa', outfit: s.flags.akiTowelStay ? 'towel' : 'casual' } : 'akiFlat.bed'),
        evening: s => (s.flags.akiBathing
          ? { at: 'home.bathtub', outfit: 'towel' }
          : s.flags.akiVisiting ? { at: 'home.sofa', outfit: s.flags.akiTowelStay ? 'towel' : 'casual' } : 'akiFlat.bed'),
        night: s => (s.flags.akiVisiting && s.flags.akiStayNight
          ? { at: s.flags.akiBedSleep ? 'home.bed' : 'home.sofa', outfit: 'pyjamas' }
          : 'akiFlat.bed'),
      },
    },
  },
};

const MINISCENES = {};

const CHATS = {
  // Anna sends these while the act goes on in the bedroom. `force` lets them
  // land even if the player is peeking through the keyhole at the time.
  akiNtrPhotos: { thread: 'anna', force: true, script: [
    { image: 'mod:sister.aki/img/chat-images/aki_sex_1.png', text: 'He got this one before he started. Look how red she is.', pause: 3500 },
    { image: 'mod:sister.aki/img/chat-images/aki_sex_2.png', text: 'She wanted to try this. Don’t tell her I showed you.', pause: 3500 },
    { image: 'mod:sister.aki/img/chat-images/aki_sex_3.png', text: 'He finished inside her. She’s still shaking.', pause: 3500 },
    { image: 'mod:sister.aki/img/chat-images/aki_sex_4.png', text: 'She asked me to send this one. She wants you to see what he did.', pause: 3500 },
  ]},
  // Aki, after the bull: now and then she sends one photo from her phone.
  // The picture is picked at random (caption1-9) and the text stays vague on
  // purpose. Nine single-photo chats so one send = one picture.
  akiBullPhoto1: { thread: 'aki', force: true, script: [{ image: 'mod:sister.aki/img/chat-images/caption1.png', text: 'Don’t show anyone.', pause: 2500 }] },
  akiBullPhoto2: { thread: 'aki', force: true, script: [{ image: 'mod:sister.aki/img/chat-images/caption2.png', text: 'I shouldn’t have sent that.', pause: 2500 }] },
  akiBullPhoto3: { thread: 'aki', force: true, script: [{ image: 'mod:sister.aki/img/chat-images/caption3.png', text: 'Delete it after.', pause: 2500 }] },
  akiBullPhoto4: { thread: 'aki', force: true, script: [{ image: 'mod:sister.aki/img/chat-images/caption4.png', text: 'Guess where I am.', pause: 2500 }] },
  akiBullPhoto5: { thread: 'aki', force: true, script: [{ image: 'mod:sister.aki/img/chat-images/caption5.png', text: 'He took it. Not me.', pause: 2500 }] },
  akiBullPhoto6: { thread: 'aki', force: true, script: [{ image: 'mod:sister.aki/img/chat-images/caption6.png', text: 'You were home. I checked.', pause: 2500 }] },
  akiBullPhoto7: { thread: 'aki', force: true, script: [{ image: 'mod:sister.aki/img/chat-images/caption7.png', text: 'This one is worse.', pause: 2500 }] },
  akiBullPhoto8: { thread: 'aki', force: true, script: [{ image: 'mod:sister.aki/img/chat-images/caption8.png', text: 'Answer me and I’ll send another.', pause: 2500 }] },
  akiBullPhoto9: { thread: 'aki', force: true, script: [{ image: 'mod:sister.aki/img/chat-images/caption9.png', text: 'Last one. For now.', pause: 2500 }] },
};

const MACROSCENES = {
  akiCouch0: { image: 'mod:sister.aki/img/macroscenes/aki_couch_1.png', aspect: 1552 / 1160 },
  akiCouch1: { image: 'mod:sister.aki/img/macroscenes/aki_couch_2.png', aspect: 1552 / 1160 },
  akiCouch2: { image: 'mod:sister.aki/img/macroscenes/aki_couch_3.png', aspect: 1552 / 1160 },
  // Aki NTR act: cowgirl, viewed from below, face lost in lust — she breaks
  // through the pleasure and resists being watched while the bull keeps at it.
  akiNtrMacro: { image: 'mod:sister.aki/img/macroscenes/aki_ntr_macro.png', aspect: 1552 / 1160 },
};

// ---- Coffee, ice cream and Aki's flat -------------------------------------
const akiAtFlat = s => s.characters.aki?.map === 'akiFlat';
const coffeeCupsLeft = s => {
  const level = s.flags.coffeeMachine || 0;
  const used = s.flags.coffeeMachineDay === s.day ? (s.flags.coffeeMachineUsed || 0) : 0;
  return Math.max(0, level - used);
};
const useCoffeeCup = s => {
  if (coffeeCupsLeft(s) <= 0) return false;
  s.flags.coffeeMachineDay = s.day;
  s.flags.coffeeMachineUsed = (s.flags.coffeeMachineUsed || 0) + 1;
  return true;
};

const ACTIONS = {
  // Coffee for someone else, from the home machine.
  brewForAnna: {
    name: 'Make coffee for Anna',
    desc: s => (coffeeCupsLeft(s) > 0
      ? 'A cup for her. You can leave it plain, or make it interesting.'
      : 'The machine is empty until tomorrow.'),
    cost: 0,
    available: { at: 'home', notFlag: 'annaBathing', fn: s => (s.flags.coffeeMachine || 0) >= 1 && s.characters.anna?.map === 'home' && coffeeCupsLeft(s) > 0 },
    vfx: 'coffee',
    dialog: 'coffeeAnna',
    run: s => {
      useCoffeeCup(s);
      return 'You make Anna a cup.';
    },
  },
  brewForAki: {
    name: 'Make coffee for Aki',
    desc: s => (coffeeCupsLeft(s) > 0
      ? 'She drinks it too sweet. You can still add something.'
      : 'The machine is empty until tomorrow.'),
    cost: 0,
    available: { at: 'home', notFlag: 'akiBathing', fn: s => (s.flags.coffeeMachine || 0) >= 1 && akiAtHome(s) && coffeeCupsLeft(s) > 0 },
    vfx: 'coffee',
    dialog: 'coffeeAki',
    run: s => {
      useCoffeeCup(s);
      return 'You make Aki a cup.';
    },
  },
  buyAphrodisiac: {
    name: 'Buy an aphrodisiac',
    desc: 'A small tin of powder. The label does not say what is in it.',
    cost: 0,
    money: 60,
    run: s => {
      give(s, 'aphrodisiac', 2);
      return `Two doses, in a paper bag. (${count(s, 'aphrodisiac')} now.)`;
    },
  },
  buyTubIceCream: {
    name: 'Buy ice cream',
    desc: 'A tub of the cheap vanilla. Aki will not say no.',
    cost: 0,
    money: 10,
    run: s => {
      give(s, 'iceCream', 1);
      return `A tub, cold against your side. (${count(s, 'iceCream')} now.)`;
    },
  },
  collectSperm: {
    name: 'Collect a sample',
    desc: 'The door is shut and nobody is in here. Fill a small jar for later.',
    cost: 0,
    available: { at: 'home.bathtub', fn: s => !s.flags.annaBathing && !s.flags.akiBathing
      && !Object.entries(s.characters || {}).some(([id, c]) => id !== 'you' && c?.map === 'home' && c?.location === 'bathtub') },
    vfx: 'stroke',
    run: s => {
      give(s, 'spermOwn', 1);
      return 'You take your time and put the result in a small jar.';
    },
  },
  collectBullSperm: {
    name: 'Scrape the condom',
    desc: 'It is still there. He left it. You can use it.',
    cost: 0,
    available: { at: 'home.bed', fn: s => !!(s.flags.usedCondom || s.flags.bedStained) },
    vfx: 'trash',
    run: s => {
      s.flags.usedCondom = false;
      s.flags.bedStained = false;
      s.flags.bedMade = true;
      give(s, 'spermBull', 1);
      return 'You scrape what is left into a jar and strip the bed.';
    },
  },

  // Her flat.
  giveIceCream: {
    name: 'Give Aki the ice cream',
    desc: 'She is on the bed with her phone. The tub is still cold.',
    cost: 0,
    available: { fn: s => akiAtFlat(s) && count(s, 'iceCream') > 0 },
    dialog: 'iceCreamAki',
    run: s => {
      give(s, 'iceCream', -1);
      return 'You hand her the tub and a spoon.';
    },
  },
  akiPcHistory: {
    name: 'Open her browser history',
    desc: 'Her laptop is open on the desk. The screen is still warm.',
    cost: 0,
    available: { fn: s => s.flags.akiMovedIn && s.flags.akiPcDay !== s.day },
    dialog: 'akiPcHistory',
  },
  akiUnderwear: {
    name: 'Look through her underwear',
    desc: 'The wardrobe drawer is not locked.',
    cost: 0,
    available: { fn: s => s.flags.akiMovedIn && s.flags.akiUnderwearDay !== s.day },
    dialog: 'akiUnderwear',
  },

  // Through the bathroom door while Aki showers.
  lookKeyholeAkiBath: {
    name: 'Look through the keyhole',
    desc: 'Steam, water, and your little sister on the other side of a locked door.',
    cost: 0,
    story: 'akiNtr',
    available: { flag: 'akiBathing' },
    run: () => {
      queueMicrotask(() => emit('keyhole:open', { id: 'akiBath' }));
      return 'You put your eye to the bathroom keyhole.';
    },
  },
  // Bedroom keyhole during the Aki NTR act. She thinks the shut door is enough.
  lookKeyholeAkiNtr: {
    name: 'Look through the keyhole',
    desc: 'They think the door is enough to keep you out.',
    cost: 0,
    story: 'akiNtr',
    available: { flag: 'akiNtrWatching' },
    run: () => {
      queueMicrotask(() => emit('keyhole:open', { id: 'akiNtrBedroom' }));
      return 'You put your eye to the bedroom keyhole.';
    },
  },
  // Her phone, left by the bathroom door while she showers.
  takeAkiPhone: {
    name: 'Pick up her phone',
    desc: 'She left it outside. One look, and Bloom learns a new cycle.',
    cost: 0,
    story: 'akiNtr',
    available: { flag: 'akiBathing', notFlag: 'akiBloomUnlocked' },
    dialog: 'akiPhoneFound',
    run: s => {
      s.flags.akiBloomUnlocked = true;
      installAkiCycleApp(s);
      return 'You add Aki to Bloom. The app quietly starts counting her days.';
    },
  },
  // Fertile night, she stayed over: the sofa is not as quiet as she thinks.
  peekAkiCouch: {
    name: 'Watch her from the dark',
    desc: 'She thinks everyone is asleep.',
    cost: 0,
    story: 'akiNtr',
    available: { flag: 'akiCouchMast', notFlag: 'akiCouchPeeked' },
    run: s => { s.flags.akiCouchPeekRequested = true; return null; },
  },
};

const DIALOGS = {
  ...buildDareDialogs(),

  // ---- Coffee from the home machine --------------------------------------
  coffeeAnna: { with: 'anna', script: [
    { if: { flag: 'annaCoffeeAdmitted' }, then: ['anna(winking): Is this one going to taste like you again? {voice:annaComeOn}'] },
    { if: { flag: 'annaCoffeeDenied' }, then: ['anna(thinking): I still remember that cup. {voice:annaReally}'] },
    { if: { flag: 'annaCoffeeClose' }, then: ['anna(blush): You have been awfully close since that afternoon. {voice:annaHi}'] },
    { if: { flag: 'annaCoffeeWatched' }, then: ['anna(winking): Going to watch me again? {voice:annaComeOn}'] },
    // Long-term: the more you stir into her cups, the more she stops asking.
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 3 }, then: ['anna(thinking): This cup tastes like the last one. And the one before. {voice:annaReally}'] },
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 6 }, then: ['anna(blush): You could just tell me you want something, you know. {voice:annaComeOn}'] },
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 10 }, then: ['anna(winking): The usual. Don’t make me ask twice. {voice:annaComeOn}'] },
    { text: 'You set the cup down in front of Anna. Steam curls between you.', speaker: 'you' },
    'anna(blush): Thank you. You didn’t have to. {voice:annaHi}',
    { choose: [
      [{ text: 'Hand it to her plain.', run: s => { s.flags.coffeeSpikedAnna = false; } },
        'anna(thinking): It’s good. Stronger than yours. {voice:annaHonestly}',
        'anna(blush): Sit with me while I drink it. {voice:annaHi}'],
      [{ text: 'Stir in an aphrodisiac.', if: { item: 'aphrodisiac' }, run: s => { give(s, 'aphrodisiac', -1); s.flags.coffeeAphrodisiacAnna = true; s.flags.coffeeSpikeCount = (s.flags.coffeeSpikeCount || 0) + 1; } },
        { text: 'The powder dissolves in three turns of the spoon. She does not ask.', speaker: 'you' },
        'anna(blush): …this is different. {voice:annaComeOn}',
        'anna(winking): Did you put something in my coffee, Charly? {voice:annaComeOn}',
        'anna(blush): Drink your own. This one’s mine. {voice:annaHonestly}'],
      [{ text: 'Add your own.', if: { item: 'spermOwn' }, run: s => { give(s, 'spermOwn', -1); s.flags.coffeeOwnSpiked = true; s.flags.coffeeSpikeCount = (s.flags.coffeeSpikeCount || 0) + 1; } },
        { text: 'You wait until the cup is between her hands, then turn the spoon one last time.', speaker: 'you' },
        'anna(thinking): Hm. Saltier today. {voice:annaReally}',
        'anna(blush): You’re staring. What did you do? {voice:annaHonestly}',
        { text: 'She drinks it anyway. You watch her throat move and say nothing.', speaker: 'you' }],
      [{ text: 'Add the bull’s.', if: { item: 'spermBull' }, run: s => { give(s, 'spermBull', -1); s.flags.coffeeBullSpiked = true; s.flags.coffeeSpikeCount = (s.flags.coffeeSpikeCount || 0) + 1; } },
        { text: 'You stir it in until the coffee looks like coffee again.', speaker: 'you' },
        'anna(thinking): That’s his. I can taste him in it. {voice:annaHonestly}',
        'anna(winking): You’re worse than I thought. {voice:annaComeOn}',
        'anna(blush): Don’t tell Aki what you put in my cup. {voice:annaReally}'],
    ]},
    // Milestones: fires once each, right after the cup that crosses the count.
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 5 && !s.flags.coffeeMs5Anna }, then: [
      { run: s => { s.flags.coffeeMs5Anna = true; } },
      { text: 'She licks the rim of the cup before she puts it down. Slowly. Watching you.', speaker: 'you' },
      'anna(blush): I don’t know what you keep putting in this. I stopped wanting to know. {voice:annaHonestly}',
      'anna(winking): Keep making it. {voice:annaComeOn}',
    ]},
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 10 && !s.flags.coffeeMs10Anna }, then: [
      { run: s => { s.flags.coffeeMs10Anna = true; s.flags.coffeeAddictedAnna = true; } },
      'anna(thinking): I dream about the taste now. That is your fault. {voice:annaReally}',
      'anna(blush): Next cup, I want to watch you make it. {voice:annaComeOn}',
    ]},
  ]},

  coffeeAki: { with: 'aki', script: [
    { if: { flag: 'akiCoffeeAdmitted' }, then: ['aki(blush): You owe me a normal cup next time. {voice:fHmm}'] },
    { if: { flag: 'akiCoffeeDenied' }, then: ['aki(thinking): I still think about that coffee. {voice:fHmm}'] },
    { if: { flag: 'akiCoffeeTeased' }, then: ['aki(annoyed): Don’t look at me like that. {voice:fComeOn}'] },
    // Long-term: the more you stir into her cups, the more she knows the taste.
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 3 }, then: ['aki(thinking): Why does your coffee always taste stronger than mine. {voice:fHmm}'] },
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 6 }, then: ['aki(blush): You are not even trying to hide it anymore. {voice:fComeOn}'] },
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 10 }, then: ['aki(thinking): Make mine like you make hers. You know what I mean. {voice:fHonestly}'] },
    { text: 'You put the cup down beside Aki. She wraps both hands around it like it might get away.', speaker: 'you' },
    'aki(blush): For me? {voice:fHmm}',
    { choose: [
      [{ text: 'Hand it to her plain.', run: s => { s.flags.coffeeSpikedAki = false; } },
        'aki(laughing): Too much sugar. You remembered. {voice:fLaugh}',
        'aki(laughing): Don’t look so pleased with yourself. {voice:fComeOn}'],
      [{ text: 'Stir in an aphrodisiac.', if: { item: 'aphrodisiac' }, run: s => { give(s, 'aphrodisiac', -1); s.flags.coffeeAphrodisiacAki = true; s.flags.coffeeSpikeCount = (s.flags.coffeeSpikeCount || 0) + 1; } },
        { text: 'The spoon makes one more turn than it needs to.', speaker: 'you' },
        'aki(blush): Why are you watching me drink it? {voice:fHmm}',
        'aki(surprised): …oh. {voice:fHonestly}',
        'aki(blush): You’re a pervert. I’m finishing it anyway. {voice:fComeOn}'],
      [{ text: 'Add your own.', if: { item: 'spermOwn' }, run: s => { give(s, 'spermOwn', -1); s.flags.coffeeOwnSpiked = true; s.flags.coffeeSpikeCount = (s.flags.coffeeSpikeCount || 0) + 1; } },
        { text: 'You stir it in and hand it over without meeting her eyes.', speaker: 'you' },
        'aki(thinking): It tastes weird. Like you’ve been… {voice:fHmm}',
        'aki(blush): Never mind. Don’t explain. {voice:fHonestly}'],
      [{ text: 'Add the bull’s.', if: { item: 'spermBull' }, run: s => { give(s, 'spermBull', -1); s.flags.coffeeBullSpiked = true; s.flags.coffeeAkiBull = true; s.flags.coffeeSpikeCount = (s.flags.coffeeSpikeCount || 0) + 1; } },
        { text: 'You stir it in slowly. She watches the cup, not your face.', speaker: 'you' },
        'aki(surprised): This is his. {voice:fHonestly}',
        'aki(blush): You’re disgusting. …Why does it taste like him? {voice:fHmm}',
        { text: 'She drinks the whole cup. Neither of you says anything after that.', speaker: 'you' }],
    ]},
    // Milestones: fires once each, right after the cup that crosses the count.
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 5 && !s.flags.coffeeMs5Aki }, then: [
      { run: s => { s.flags.coffeeMs5Aki = true; } },
      { text: 'She holds the cup with both hands and does not let go of it, even after the last sip.', speaker: 'you' },
      'aki(blush): I hate that I know the taste now. {voice:fHonestly}',
      'aki(thinking): Make it again tomorrow. {voice:fHmm}',
    ]},
    { if: { fn: s => (s.flags.coffeeSpikeCount || 0) >= 10 && !s.flags.coffeeMs10Aki }, then: [
      { run: s => { s.flags.coffeeMs10Aki = true; s.flags.coffeeAddictedAki = true; } },
      'aki(annoyed): You have ruined normal coffee for me. {voice:fComeOn}',
      'aki(blush): So you have to keep making it. That is the rule now. {voice:fHmm}',
    ]},
  ]},

  // If the player has ever fed the bull’s semen to one of the girls, there is
  // a small chance his own coffee comes back tasting wrong.
  coffeeSecretAnna: { with: 'anna', script: [
    { text: 'You take a mouthful of your coffee and stop. It is not the coffee you made.', speaker: 'you' },
    'anna(blush): Something wrong? {voice:annaHi}',
    'anna(winking): Drink it. You made mine, after all. {voice:annaComeOn}',
    'anna(thinking): We’re even now. {voice:annaHonestly}',
  ]},
  coffeeSecretAki: { with: 'aki', script: [
    { text: 'The coffee is cold at the edge and wrong in the middle. Aki is watching you over the rim of her own cup.', speaker: 'you' },
    'aki(blush): Something wrong, brother? {voice:fHmm}',
    'aki(laughing): You’ve been adding things to my drinks. I thought I’d try. {voice:fComeOn}',
    'aki(blush): Don’t spit it out. That’s rude. {voice:fHonestly}',
  ]},

  // ---- Coffee: what the additives lead to --------------------------------
  // Right after the cup the consequences play out. Choices leave lasting
  // flags (admitted / denied / close / watched / teased) that colour later cups.
  coffeeAnnaAfter: { with: 'anna', script: [
    { if: { flag: 'coffeeAphrodisiacAnna' }, then: [
      { text: 'She does not put the cup down. Her fingers are still around it when she looks at you over the rim.', speaker: 'you' },
      'anna(blush): You did that on purpose. {voice:annaComeOn}',
      { choose: [
        [{ text: 'Pull her close.', run: s => { s.flags.annaCoffeeClose = true; s.flags.coffeeAphrodisiacAnna = false; } },
          'anna(blush): In the middle of the day. Fine. {voice:annaLaugh}',
          { text: 'She kisses you like she is still tasting the coffee. You do not get much else done that afternoon.', speaker: 'you' }],
        [{ text: 'Watch her finish it.', run: s => { s.flags.annaCoffeeWatched = true; s.flags.coffeeAphrodisiacAnna = false; } },
          'anna(winking): You are going to sit there and watch? {voice:annaComeOn}',
          'anna(blush): Then don’t complain when I can’t sit still after. {voice:annaHonestly}'],
      ]},
    ]},
    { if: { flag: 'coffeeOwnSpiked' }, then: [
      { text: 'She stops at the second sip. Holds it in her mouth. Swallows anyway.', speaker: 'you' },
      'anna(thinking): This coffee tastes like you. {voice:annaReally}',
      { choose: [
        [{ text: 'Admit it.', run: s => { s.flags.annaCoffeeAdmitted = true; s.flags.coffeeOwnSpiked = false; } },
          'anna(blush): Of course you did. {voice:annaHonestly}',
          'anna(winking): Next time ask first. Or don’t. {voice:annaComeOn}'],
        [{ text: 'Say nothing.', run: s => { s.flags.annaCoffeeDenied = true; s.flags.coffeeOwnSpiked = false; } },
          'anna(thinking): Hm. {voice:annaReally}',
          { text: 'She finishes the cup without another word. She watches you the whole time.', speaker: 'you' }],
      ]},
    ]},
  ]},
  coffeeAkiAfter: { with: 'aki', script: [
    { if: { flag: 'coffeeAphrodisiacAki' }, then: [
      { text: 'She presses the cold cup against her cheek and does not seem to notice she is doing it.', speaker: 'you' },
      'aki(blush): I don’t feel right. In a good way. That’s worse. {voice:fHonestly}',
      { choose: [
        [{ text: 'Tease her.', run: s => { s.flags.akiCoffeeTeased = true; s.flags.coffeeAphrodisiacAki = false; } },
          'aki(annoyed): You’re enjoying this. {voice:fComeOn}',
          'aki(blush): …I hate that you’re right. {voice:fHmm}'],
        [{ text: 'Leave her be.', run: s => { s.flags.akiCoffeeLeft = true; s.flags.coffeeAphrodisiacAki = false; } },
          'aki(thinking): Thank you. For not saying anything. {voice:fHonestly}'],
      ]},
    ]},
    { if: { flag: 'coffeeOwnSpiked' }, then: [
      { text: 'She sets the cup down. Looks at it. Looks at you.', speaker: 'you' },
      'aki(thinking): Brother. What was in this. {voice:fHmm}',
      { choose: [
        [{ text: 'Admit it.', run: s => { s.flags.akiCoffeeAdmitted = true; s.flags.coffeeOwnSpiked = false; } },
          'aki(blush): You’re unbelievable. {voice:fHonestly}',
          'aki(thinking): …Don’t do it again without asking. {voice:fHmm}'],
        [{ text: 'Say nothing.', run: s => { s.flags.akiCoffeeDenied = true; s.flags.coffeeOwnSpiked = false; } },
          'aki(annoyed): Fine. Keep your secrets. {voice:fComeOn}'],
      ]},
    ]},
  ]},

  // ---- Ice cream at her flat ---------------------------------------------
  iceCreamAki: { with: 'aki', script: [
    { text: 'Aki looks at the tub, then at you, then back at the tub.', speaker: 'you' },
    { if: { fn: s => s.day <= (s.flags.akiAwayUntil || 0) }, then: [
      'aki(annoyed): I’m still angry with you. {voice:fHonestly}',
    ]},
    // Long-term: the tub never tastes normal again.
    { if: { fn: s => (s.flags.iceCreamSpikeCount || 0) >= 2 }, then: ['aki(thinking): Why does the vanilla taste like you now. {voice:fHmm}'] },
    { if: { fn: s => (s.flags.iceCreamSpikeCount || 0) >= 4 }, then: ['aki(blush): You are doing it on purpose. The tub never tastes normal. {voice:fComeOn}'] },
    { choose: [
      [{ text: 'Just ice cream.',
        run: s => {
          if (s.flags.akiAwayUntil && s.day <= s.flags.akiAwayUntil) {
            s.flags.akiAwayUntil = 0;
            s.flags.akiForgivenByIceCream = true;
            s.flags.akiVisitDay = 0;
          }
        } },
        { if: { flag: 'akiForgivenByIceCream' }, then: [
          { text: 'She eats one spoon, then another. The angry line between her brows softens.', speaker: 'you' },
          'aki(blush): This doesn’t mean I forgive you. {voice:fHmm}',
          'aki(laughing): …Fine. It means I forgive you. Bring a bigger tub next time. {voice:fLaugh}',
        ]},
        { if: { notFlag: 'akiForgivenByIceCream' }, then: [
          'aki(laughing): You’re bribing me with vanilla. {voice:fLaugh}',
          'aki(laughing): It’s working. {voice:fComeOn}',
        ]}],
      [{ text: 'Add your own.', if: { item: 'spermOwn' }, run: s => { give(s, 'spermOwn', -1); s.flags.akiAteOwn = true; s.flags.iceCreamSpikeCount = (s.flags.iceCreamSpikeCount || 0) + 1; } },
        { text: 'You stir it through the soft middle where she will not notice.', speaker: 'you' },
        'aki(thinking): This tastes… thicker. {voice:fHmm}',
        'aki(blush): Did you do something to it? {voice:fHonestly}',
        { text: 'She keeps eating. She does not ask again.', speaker: 'you' }],
      [{ text: 'Add the bull’s.', if: { item: 'spermBull' }, run: s => { give(s, 'spermBull', -1); s.flags.akiAteBull = true; s.flags.coffeeBullSpiked = true; s.flags.iceCreamSpikeCount = (s.flags.iceCreamSpikeCount || 0) + 1; } },
        { text: 'You fold it in at the bottom of the tub, where the spoon never reaches.', speaker: 'you' },
        'aki(blush): Why are you standing there watching me eat? {voice:fHmm}',
        'aki(surprised): …oh. Oh, you’re disgusting. {voice:fHonestly}',
        'aki(blush): He’s going to hear about this. {voice:fComeOn}',
        { text: 'She scrapes the tub clean anyway.', speaker: 'you' }],
      [{ text: 'Put it back in the freezer.', run: s => { s.flags.akiIceCreamRefused = true; } },
        'aki(annoyed): You brought it all the way here to put it back? {voice:fComeOn}'],
    ]},
    // Milestones: fires once each, after the tub that crosses the count.
    { if: { fn: s => (s.flags.iceCreamSpikeCount || 0) >= 3 && !s.flags.iceCreamMs3 }, then: [
      { run: s => { s.flags.iceCreamMs3 = true; } },
      { text: 'She scrapes the bottom of the tub without looking at it. She knows it is there.', speaker: 'you' },
      'aki(blush): Next time just bring two. {voice:fHmm}',
    ]},
    { if: { fn: s => (s.flags.iceCreamSpikeCount || 0) >= 7 && !s.flags.iceCreamMs7 }, then: [
      { run: s => { s.flags.iceCreamMs7 = true; s.flags.iceCreamAddicted = true; } },
      'aki(thinking): I want the one you make. Not the shop one. {voice:fHonestly}',
    ]},
  ]},

  // The player asked Aki to come over tonight. She comes the way she always
  // does on a visit night; the beat that watches dialog:end turns it into one.
  akiComeOver: { with: 'aki', script: [
    { text: 'You picked tonight. Of all the nights. Of all the nights.', speaker: 'you' },
    'aki(blush): You did. {voice:fHmm}',
    { text: 'She laughs, short and real, and for a second she looks like the flat is not a flat.', speaker: 'you' },
    'aki(surprised): …You’re asking me. To your place. Tonight. {voice:fHonestly}',
    { text: 'She looks at the door, then at you, then at the door again.', speaker: 'you' },
    'aki(annoyed): Fine. But you walk me there and we knock. {voice:fComeOn}',
    { run: s => { s.flags.akiComeOver = true; } },
    { end: true },
  ]},

  // ---- Her laptop history -------------------------------------------------
  // Same stages either way, but if Aki is out nobody interrupts: the narration
  // changes instead of her catching you.
  akiPcHistory: { with: 'you', script: [
    { text: 'You sit on the edge of her chair and wake the laptop. The browser opens on the last page she left.', speaker: 'you',
      run: s => {
        s.flags.akiPcDay = s.day;
        s.flags.akiPcStage = Math.min(5, (s.flags.akiPcStage || 0) + 1);
        // Some days her history has porn of her own (more likely once the bull
        // is in the picture). Rolled once per day so one visit is consistent.
        if (s.flags.akiPornDay !== s.day) {
          s.flags.akiPornDay = s.day;
          s.flags.akiPornInHistory = Math.random() < (s.flags.akiNtrCaughtDone ? 0.6 : 0.25);
        }
      } },
    { if: { fn: s => (s.flags.akiPcStage || 0) <= 1 }, then: [
      { text: '“how to make friends in a new town”. “cheap curtains”. “is it normal to miss your brother”.', speaker: 'you' },
      { if: { fn: s => akiAtFlat(s) }, then: [
        'aki(thinking): …you’re reading my searches. {voice:fHonestly}',
        { text: 'She is standing in the bathroom doorway with a toothbrush in her mouth.', speaker: 'you' },
        'aki(annoyed): Close it. {voice:fComeOn}',
      ]},
      { if: { fn: s => !akiAtFlat(s) }, then: [
        { text: 'The flat is empty. You read it twice before you close the tab.', speaker: 'you' },
      ]},
    ]},
    { if: { fn: s => (s.flags.akiPcStage || 0) === 2 }, then: [
      { text: '“how much does an apartment cost”. “dating apps for people who hate dating apps”. “what to wear on a first date”.', speaker: 'you' },
      { text: 'A profile is half-finished. No photo, no name. One message from a man with no picture: *you’re cute when you’re nervous*.', speaker: 'you' },
      { if: { fn: s => akiAtFlat(s) }, then: ['aki(blush): That’s private. {voice:fHmm}'] },
      { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'You scroll past it. The flat does not judge you. Nobody does.', speaker: 'you' }] },
    ]},
    { if: { fn: s => (s.flags.akiPcStage || 0) === 3 }, then: [
      { text: '“how to be quiet during sex”. “does it hurt the first time”. “older man keeps texting me”.', speaker: 'you' },
      { text: 'The search bar autofills a name you have seen on Anna’s phone. You close the tab before you read the rest.', speaker: 'you' },
      { if: { fn: s => akiAtFlat(s) }, then: ['aki(surprised): Get away from my laptop! {voice:fComeOn}'] },
      { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'You close the tab yourself. It feels worse when nobody catches you.', speaker: 'you' }] },
    ]},
    { if: { fn: s => (s.flags.akiPcStage || 0) === 4 }, then: [
      { text: 'The history is thin now. Most of it deleted. What is left is worse: “how to tell your brother”, “does he know”, “why do I like being watched”.', speaker: 'you' },
      { text: 'In the recent files there is a photo of your bedroom door, taken from the hallway. You do not remember her taking it.', speaker: 'you' },
      { if: { fn: s => akiAtFlat(s) }, then: ['aki(blush): …you weren’t supposed to see that one. {voice:fHmm}'] },
      { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'You stand there a while. The hallway photo is still open on the screen.', speaker: 'you' }] },
    ]},
    { if: { fn: s => (s.flags.akiPcStage || 0) >= 5 }, then: [
      { text: 'There is nothing left to find. She clears it every night now. The only thing on the screen is a folder named with your name.', speaker: 'you' },
      { text: 'Inside: screenshots. Messages. Three photos of you asleep. You close the laptop very slowly.', speaker: 'you' },
    ]},
    { if: { flag: 'akiPornInHistory' }, then: [
      { text: 'The history is not empty. There is a folder at the top she never names, and the newest entry is a video.', speaker: 'you' },
      { text: 'You open it. The frame loads. It is the same room every time and it never repeats itself.', speaker: 'you' },
    ]},
  ]},

  // ---- Her underwear drawer ----------------------------------------------
  // Long-running: seven stages, one visit a day. She never finds out - she only
  // suspects, more each time something goes missing. Everything taken is kept.
  akiUnderwear: { with: 'you', script: [
    { text: 'The drawer slides out an inch at a time. Folded cotton, one lace pair at the bottom, and something black still in a bag.', speaker: 'you',
      run: s => { s.flags.akiUnderwearDay = s.day; s.flags.akiUnderwearStage = Math.min(7, (s.flags.akiUnderwearStage || 0) + 1); } },

    // Suspicion grows with the collection. She never catches you.
    { if: { fn: s => (s.flags.akiUnderwearSuspect || 0) >= 2 }, then: ['aki(thinking): I could swear I had more of these. {voice:fHmm}'] },
    { if: { fn: s => (s.flags.akiUnderwearSuspect || 0) >= 4 }, then: ['aki(annoyed): If someone is taking them, they could at least leave the boring ones. {voice:fComeOn}'] },
    { if: { fn: s => (s.flags.akiUnderwearSuspect || 0) >= 6 }, then: [{ text: 'She has started folding the nice ones to the bottom. It does not help. She is running out of places.', speaker: 'you' }] },
    { if: { fn: s => (s.flags.akiUnderwearSuspect || 0) >= 8 }, then: ['aki(blush): If I find out who… I don’t know what I’d do. I think I’d want to know first. {voice:fHonestly}'] },

    { if: { fn: s => (s.flags.akiUnderwearStage || 0) <= 1 }, then: [
      { if: { fn: s => akiAtFlat(s) }, then: [
        'aki(surprised): What are you doing in my drawer? {voice:fComeOn}',
        { text: 'She snatches the lace pair out of your hand and holds it behind her back.', speaker: 'you' },
        'aki(blush): They were a gift. From someone. Not from you. {voice:fHonestly}',
      ]},
      { if: { fn: s => !akiAtFlat(s) }, then: [
        { text: 'Nobody is home. The top row is cotton, worn soft. The bottom row is not cotton at all.', speaker: 'you' },
      ]},
    ]},

    { if: { fn: s => (s.flags.akiUnderwearStage || 0) === 2 }, then: [
      { text: 'The lace is new. The black bag under it is not: a set still wrapped, price tag cut off, a note in a man’s handwriting.', speaker: 'you' },
      { text: '“Wear these next time. Don’t wash them.” You put the note back exactly where it was.', speaker: 'you' },
      { if: { fn: s => akiAtFlat(s) }, then: ['aki(thinking): You saw the note. {voice:fHmm}'] },
      { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'You read it again. Then you put it back and shut the drawer quietly, like someone might hear.', speaker: 'you' }] },
    ]},

    { if: { fn: s => (s.flags.akiUnderwearStage || 0) === 3 }, then: [
      { text: 'There is a pair missing from the row. The same lace as the gift. The drawer smells faintly of the bull’s cologne.', speaker: 'you' },
      { if: { flag: 'akiNtrCaughtDone' }, then: [
        { text: 'You know where they are. You saw them on the bedroom floor that night.', speaker: 'you' },
      ]},
      { if: { fn: s => akiAtFlat(s) }, then: ['aki(annoyed): Are you going to stand there sniffing my underwear? {voice:fComeOn}'] },
      { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'You put the drawer back before the smell can follow you out.', speaker: 'you' }] },
    ]},

    { if: { fn: s => (s.flags.akiUnderwearStage || 0) === 4 }, then: [
      { text: 'The black set is gone. In its place, a pair of yours, folded neatly. You do not remember losing them.', speaker: 'you' },
      { if: { fn: s => akiAtFlat(s) }, then: ['aki(blush): I was cold. It’s not a big deal. {voice:fHmm}'] },
      { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'You take them out, look at them, and put them back exactly where she left them.', speaker: 'you' }] },
    ]},

    { if: { fn: s => (s.flags.akiUnderwearStage || 0) === 5 }, then: [
      { text: 'A receipt from the boutique, folded small. Lace, black, and a size you would not have guessed. Under it, a second note: “good girl.”', speaker: 'you' },
      { if: { flag: 'akiNtrCaughtDone' }, then: [
        { text: 'The handwriting is the same as the first note. The bull buys her things and she keeps the receipts.', speaker: 'you' },
      ]},
      { if: { fn: s => akiAtFlat(s) }, then: ['aki(surprised): Give me that! {voice:fHonestly}'] },
      { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'You fold the receipt back along its own creases. It fits perfectly.', speaker: 'you' }] },
    ]},

    { if: { fn: s => (s.flags.akiUnderwearStage || 0) === 6 }, then: [
      { text: 'The black bag is empty. The set is on top of the row now, where anyone opening the drawer would see it first.', speaker: 'you' },
      { if: { fn: s => akiAtFlat(s) }, then: [
        'aki(thinking): Did I leave that out? I did not leave that out. {voice:fHmm}',
        { text: 'She looks at the drawer, then at you, then back at the drawer.', speaker: 'you' },
      ]},
      { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'You stand there with the drawer open, feeling watched by a flat that is empty.', speaker: 'you' }] },
    ]},

    { if: { fn: s => (s.flags.akiUnderwearStage || 0) >= 7 }, then: [
      { text: 'There is a note on top of the row, in her handwriting this time: “Since you keep looking. Ask first.”', speaker: 'you' },
      { if: { fn: s => akiAtFlat(s) }, then: ['aki(blush): If you are in there again, just… say something. {voice:fHonestly}'] },
      { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'The flat is empty, so there is nobody to ask. You close the drawer anyway.', speaker: 'you' }] },
    ]},

    { choose: [
      [{ text: 'Close the drawer.', run: s => { s.flags.akiUnderwearKept = false; } },
        { if: { fn: s => akiAtFlat(s) }, then: ['aki(thinking): …thanks. {voice:fHonestly}'] },
        { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'The drawer slides shut. Quiet, obedient, exactly as it was.', speaker: 'you' }] }],
      [{ text: 'Take the lace pair.', if: { fn: s => !s.flags.akiPantiesLace },
        run: s => { s.flags.akiPantiesLace = true; s.flags.akiUnderwearKept = true; s.flags.akiPantiesTaken = true; s.flags.akiPantiesCount = (s.flags.akiPantiesCount || 0) + 1; s.flags.akiUnderwearSuspect = (s.flags.akiUnderwearSuspect || 0) + 1; } },
        { text: 'You fold them into your pocket. The drawer closes with a soft click.', speaker: 'you' },
        { if: { fn: s => akiAtFlat(s) }, then: [
          'aki(blush): Those are mine. Give them back. {voice:fHmm}',
          'aki(annoyed): …Later. {voice:fComeOn}',
        ]},
        { if: { fn: s => !akiAtFlat(s) }, then: [{ text: 'You are out of the flat before you think about it. The pocket is warm.', speaker: 'you' }] }],
      [{ text: 'Take the black set.', if: { fn: s => !s.flags.akiPantiesBlack && (s.flags.akiUnderwearStage || 0) >= 4 },
        run: s => { s.flags.akiPantiesBlack = true; s.flags.akiUnderwearKept = true; s.flags.akiPantiesTaken = true; s.flags.akiPantiesCount = (s.flags.akiPantiesCount || 0) + 1; s.flags.akiUnderwearSuspect = (s.flags.akiUnderwearSuspect || 0) + 1; } },
        { text: 'The set is heavier than it looks. You take it anyway.', speaker: 'you' },
        { text: 'On the way out you leave the drawer open a finger’s width. Let her wonder.', speaker: 'you' }],
      [{ text: 'Take the wrapped gift set.', if: { fn: s => !s.flags.akiPantiesGift && (s.flags.akiUnderwearStage || 0) >= 5 },
        run: s => { s.flags.akiPantiesGift = true; s.flags.akiUnderwearKept = true; s.flags.akiPantiesTaken = true; s.flags.akiPantiesCount = (s.flags.akiPantiesCount || 0) + 1; s.flags.akiUnderwearSuspect = (s.flags.akiUnderwearSuspect || 0) + 2; } },
        { text: 'The bag rustles. You take it with the note still inside.', speaker: 'you' },
        { text: 'Something his. Something she never wore for you.', speaker: 'you' }],
      [{ text: 'Take a plain cotton pair.', if: { fn: s => !s.flags.akiPantiesCotton && (s.flags.akiUnderwearStage || 0) >= 6 },
        run: s => { s.flags.akiPantiesCotton = true; s.flags.akiUnderwearKept = true; s.flags.akiPantiesTaken = true; s.flags.akiPantiesCount = (s.flags.akiPantiesCount || 0) + 1; s.flags.akiUnderwearSuspect = (s.flags.akiUnderwearSuspect || 0) + 1; } },
        { text: 'Something boring, so she will not miss it. You take the most boring one.', speaker: 'you' }],
    ]},
  ]},

  akiFlatChat: { with: 'aki', script: [
    { if: { fn: s => s.day <= (s.flags.akiAwayUntil || 0) }, then: [
      'aki(annoyed): You shouldn’t be here. I’m still not talking to you. {voice:fHonestly}',
      'aki(thinking): …The door was unlocked. That’s not an invitation. {voice:fHmm}',
    ]},
    { if: { fn: s => s.day > (s.flags.akiAwayUntil || 0) }, then: [
      'aki(blush): You found the place. It’s small. Don’t say anything. {voice:fHmm}',
      'aki(laughing): The kettle works. The neighbours are loud. That’s the tour. {voice:fLaugh}',
    ]},
    { choose: [
      ['It suits you.', 'aki(laughing): It’s a box with a bed. But… thanks. {voice:fLaugh}'],
      ['Do you need anything?', 'aki(blush): Ice cream. The cheap vanilla. You asked. {voice:fComeOn}'],
      ['About the other night…', { if: { flag: 'akiNtrCaughtDone' }, then: [
        'aki(annoyed): Not here. Not in my flat. {voice:fHonestly}',
      ]}, { if: { notFlag: 'akiNtrCaughtDone' }, then: [
        'aki(thinking): I don’t know what you mean. {voice:fHmm}',
      ]}],
      [{
        text: 'Come to my place tonight.',
        run: s => { s.flags.akiComeOver = true; },
        then: [
          { text: 'You picked tonight. Of all the nights. Of all the nights.', speaker: 'you' },
          'aki(blush): You did. {voice:fHmm}',
          { text: 'She looks at you like she already knew.', speaker: 'you' },
          'aki(surprised): …You’re asking me. To your place. Tonight. {voice:fHonestly}',
          'aki(annoyed): Fine. But you walk me there and we knock. {voice:fComeOn}',
          { end: true },
        ],
      }],
    ]},
  ]},

  akiChat: { with: 'aki', script: [
    { if: { flag: 'akiBathing' }, then: [
      'aki(annoyed): Give me a minute! I\'m not dressed.',
      { end: true },
    ]},
    { if: { notFlag: 'akiBathing', flag: 'akiStayNight' }, then: [
      'aki(sleepy): Mm. I claimed the sofa. You can have the floor. {voice:fHmm}',
    ]},
    { if: { notFlag: ['akiBathing', 'akiStayNight'], fn: s => !s.flags.akiMovedIn }, then: [
      'aki(laughing): Surprise. I live here now. Well — in town. Close enough. {voice:fLaugh}',
      'aki(laughing): Anna said I could drop by. She didn\'t say I had to knock. {voice:fComeOn}',
    ]},
    { if: { notFlag: ['akiBathing', 'akiStayNight'], fn: s => !!s.flags.akiMovedIn }, then: [
      { if: { flag: 'akiTowelStay' }, then: [
        'aki(blush): Don’t look at me. I’m still damp. {voice:fHmm}',
        'aki(annoyed): The towel is fine. It’s warm in here.',
      ]},
      { if: { notFlag: 'akiTowelStay', fn: s => akiFertile(s) }, then: [
        { if: { fn: s => akiChatPick(s, 3) === 0 }, then: ['aki(blush): It’s warm today. Don’t look at me like that. {voice:fHmm}'] },
        { if: { fn: s => akiChatPick(s, 3) === 1 }, then: ['aki(blush): Stop staring. I can feel it. {voice:fHonestly}'] },
        { if: { fn: s => akiChatPick(s, 3) === 2 }, then: ['aki(blush): …I’m going to sit down. Don’t follow me. {voice:fHmm}'] },
      ]},
      { if: { notFlag: 'akiTowelStay', fn: s => !akiFertile(s) }, then: [
        { if: { fn: s => akiChatPick(s, 4) === 0 }, then: ['aki(laughing): Hey. Brought snacks. Mostly for me. {voice:fLaugh}'] },
        { if: { fn: s => akiChatPick(s, 4) === 1 }, then: ['aki(thinking): Your neighbours are loud. I heard them through the wall. {voice:fHonestly}'] },
        { if: { fn: s => akiChatPick(s, 4) === 2 }, then: ['aki(laughing): I moved the sofa cushions. You’re welcome. {voice:fComeOn}'] },
        { if: { fn: s => akiChatPick(s, 4) === 3 }, then: ['aki(thinking): Anna’s nice. Weird, but nice. {voice:fHmm}'] },
      ]},
    ]},
    { if: { notFlag: 'akiBathing', flag: 'akiSulk' }, then: [
      'aki(annoyed): Don’t talk to me. You told Anna. {voice:fHonestly}',
    ]},
    { if: { notFlag: ['akiBathing', 'akiSulk'], flag: 'akiDareUnlocked' }, then: [
      'aki(blush): He keeps texting. I keep doing it. Don’t make me say it out loud. {voice:fHmm}',
    ]},
    { choose: [
      ['How\'s the new place?',
        'aki(thinking): Small. Loud neighbours. My own key. I like it. {voice:fHonestly}'],
      ['Does Anna know you\'re here?',
        'aki(laughing): She gave me a key. That\'s permission, right? {voice:fComeOn}'],
      ['Stay out of the study, okay?',
        'aki(thinking): Why? What\'s in the study? {voice:fHmm}',
        'aki(winking): Kidding. I\'ll stay out. Probably.'],
      ['You okay on the sofa?',
        'aki(laughing): It\'s lumpy. I like it. {voice:fLaugh}'],
      ['Want something to eat?',
        'aki(thinking): Only if you\'re cooking. I\'m not doing it. {voice:fComeOn}'],
      ['You and Anna talk about me?',
        'aki(blush): Sometimes. She says you\'re sweet. She lies. {voice:fLaugh}'],
    ]},
  ]},

  // She found something. The player has to talk her down before the slot ends.
  akiExcuse: { with: 'aki', script: [
    { if: { fn: s => s.flags.akiSuspectKind === 'condoms' }, then: [
      'aki(surprised): Why is there a condom in the living room? {voice:fHmm}',
      'aki(annoyed): Are you and Anna… here? While I\'m on the sofa?',
    ]},
    { if: { fn: s => s.flags.akiSuspectKind === 'laundry' }, then: [
      'aki(thinking): This isn\'t Anna\'s. Or yours. {voice:fHmm}',
      'aki(annoyed): Someone else was here. In your bed.',
    ]},
    { if: { fn: s => s.flags.akiSuspectKind === 'computer' }, then: [
      'aki(surprised): I wasn\'t snooping. The screen was just… open. {voice:fHmm}',
      'aki(annoyed): Why are you looking at that? Why is Anna okay with it?',
    ]},
    { choose: [
      [{ text: 'It\'s not what it looks like. I\'ll explain.',
        run: s => {
          s.flags.akiSuspect = false;
          s.flags.akiExcusedKind = s.flags.akiSuspectKind;
          clearEvidence(s, s.flags.akiSuspectKind);
          s.flags.akiSuspectKind = null;
        } },
        'aki(thinking): …Fine. I don\'t want to know. Just — clean up after yourself. {voice:fHonestly}',
        'aki(annoyed): And don\'t make me look at it again.'],
      [{ text: 'It\'s Anna\'s. Ask her.',
        run: s => {
          s.flags.akiSuspect = false;
          s.flags.akiExcusedKind = s.flags.akiSuspectKind;
          clearEvidence(s, s.flags.akiSuspectKind);
          s.flags.akiSuspectKind = null;
        } },
        'aki(annoyed): I\'m not asking my brother\'s girlfriend about that. {voice:fHonestly}',
        'aki(thinking): Forget it. I\'m going to sit outside for a bit.'],
      [{ text: 'You\'re imagining things.',
        run: s => {
          s.flags.akiSuspect = false;
          s.flags.akiExcusedKind = s.flags.akiSuspectKind;
          s.flags.akiSuspectKind = null;
        } },
        'aki(annoyed): I\'m not blind. {voice:fHonestly}',
        'aki(thinking): Don\'t talk to me for a while.'],
    ]},
  ]},

  akiPhoneFound: { with: 'aki', script: [
    { text: 'Her phone lights up in your hand. You should put it down.', speaker: 'you' },
    { text: 'Instead you open Bloom and add her. The cycle starts counting.', speaker: 'you' },
  ]},

  // Anna pulls him aside once Aki has settled in.
  akiAnnaQuietTalk: { with: 'anna', script: [
    'anna(thinking): Can we talk? Quietly. Aki\'s on the sofa.',
    'anna(annoyed): You know what I mean. The dates. I can\'t just send you to the study with her in the flat. {voice:annaHonestly}',
    'anna(winking): So we do it differently. You stay in the room. No noise. No staying over. She doesn\'t need to know. {voice:annaComeOn}',
    { choose: [
      ['You want me to watch. In the room.',
        'anna(laughing): I want you to be quiet and look at me. That\'s all. {voice:annaLaugh}'],
      ['And if she wakes up?',
        'anna(thinking): Then you say you couldn\'t sleep. Sit in the chair. Don\'t make it weird. {voice:annaHonestly}'],
      ['Not while she\'s here.',
        'anna(annoyed): Then it waits. But don\'t ask me for the usual either. {voice:annaReally}',
        { end: true }],
    ]},
    { run: s => { s.flags.akiQuietUnlocked = true; } },
    'anna(winking): Good. When she\'s here, ask me. Quietly. {voice:annaComeOn}',
  ]},

  // askDate reroutes here while Aki is home and the quiet rule is unlocked.
  akiAskQuietDate: { with: 'anna', script: [
    { text: 'Aki\'s on the sofa. Can we still…?' , speaker: 'you' },
    { if: { fn: s => !(s.flags.akiQuietUnlocked) }, then: [
      'anna(annoyed): No. Not with her here. Not yet. {voice:annaHonestly}',
      { end: true },
    ]},
    { if: { flag: 'akiQuietUnlocked', fn: s => !s.flags.akiVisiting }, then: [
      'anna(thinking): She\'s not here now. Ask me the normal way. {voice:annaHonestly}',
      { end: true },
    ]},
    'anna(winking): Quietly. You stay in the room. No sound. {voice:annaComeOn}',
    { choose: [
      [{ text: 'Quietly, then.',
        run: s => { s.flags.akiQuietDate = true; } },
        'anna(thinking): Go sit in the bedroom. I\'ll bring him in. {voice:annaHonestly}'],
      // Once the first Aki night has happened, the repeat can be asked for here
      // instead of the quiet date: same scene as "About last night", triggered
      // through akiNtrAgain (akiNtrRepeat listens for both dialogs).
      [{ text: 'Can Aki have him instead?', if: { flag: 'akiNtrCaughtDone' },
        run: s => { s.flags.akiNtrAgain = true; } },
        'anna(winking): Again? Fine. But you sit in the study and you keep your mouth shut. {voice:annaComeOn}'],
      ['Not tonight.',
        'anna(thinking): Then go to sleep. I\'ll be in soon. {voice:annaHonestly}'],
    ]},
  ]},

  // Not ovulating: Aki sleeps through it. No spying, no involvement.
  akiQuietDateWatch: { with: 'anna', script: [
    { text: 'The flat is dark. Aki is curled up on the sofa with her back to the bedroom.', speaker: 'you' },
    'aki(sleepy): …mm. Anna?',
    'anna(thinking): Shh. Go back to sleep, Aki. {voice:annaHonestly}',
    'aki(sleepy): Okay. G\'night.',
    { text: 'She turns over. Anna looks at you across the dark room.', speaker: 'you' },
    'anna(winking): See? Quiet. {voice:annaComeOn}',
    'anna(thinking): Stay right there. Don\'t make a sound. {voice:annaHonestly}',
    { text: 'You sit in the chair by the wall and watch. Neither of you says another word.', speaker: 'you' },
    'anna(thinking): …',
  ]},

  // Ovulating, first spy: she looks, and nobody notices. Deliberately low-key.
  akiQuietDateSpyFirst: { with: 'you', script: [
    { text: 'The bedroom door is a little open. A shadow moves in the gap, then goes still.', speaker: 'you' },
    { text: 'You do not turn your head. You keep your eyes on Anna. The shadow stays for a while, and then it is gone.', speaker: 'you' },
    { text: 'On the sofa, Aki pulls the blanket up to her chin and pretends to be asleep.', speaker: 'you' },
  ]},

  akiQuietDateAfter: { with: 'anna', script: [
    'aki(sleepy): Did you two talk all night?',
    'anna(winking): Something like that. {voice:annaLaugh}',
    'aki(thinking): You\'re both weird. I\'m going back to sleep. {voice:fHmm}',
  ]},

  akiCouchPeek: { with: 'you', script: [
    { text: 'The flat is dark. The sofa is not quiet.', speaker: 'you' },
    { text: 'Aki is curled under the blanket, one hand moving, face turned into the cushion.', speaker: 'you' },
    { text: 'She says your name. Or maybe not yours. You can\'t tell from here.', speaker: 'you' },
    { choose: [
      ['Keep watching.',
        { text: 'You don\'t move. The blanket shifts. She bites the cushion and goes still.', speaker: 'you' }],
      ['Go back to bed.',
        { text: 'You back away. The floor creaks. She freezes — then pretends to be asleep.', speaker: 'you' }],
    ]},
  ]},

  akiCouchPeek2: { with: 'you', script: [
    { text: 'Later, she is asleep for real. The blanket is on the floor.', speaker: 'you' },
  ]},

  // First visit: she introduces herself and the visiting ritual.
  akiIntro: { with: 'aki', script: [
    'aki(laughing): Surprise. I live here now. Well — in town. Close enough. {voice:fLaugh}',
    'aki(laughing): Anna said I could drop by. She didn’t say I had to knock. {voice:fComeOn}',
    'aki(thinking): And I said I would. So. Here I am. {voice:fHonestly}',
    { end: true },
  ]},

  // She finds the evidence, refuses to be talked down to gently, and decides.
  // If the player never talks, she comes herself and leaves.
  akiAccuse: { with: 'aki', script: [
    { text: 'You knew. And you let me find out.', speaker: 'you' },
    'aki(surprised): You knew. And you didn’t stop me. {voice:fHmm}',
    'aki(annoyed): My brother is a pervert. A cuckold. That’s what you are. {voice:fHonestly}',
    { end: true },
  ]},

  // Bath mast: she got the tissues and knows what they are for. Blush.
  akiMastBath: { with: 'aki', script: [
    { text: 'The water stops. You watch through the keyhole. She does not come out.', speaker: 'you' },
    'aki(blush): …Oh. I know what these are. {voice:fHmm}',
    'aki(blush): I took them from the desk. I’m sorry. {voice:fHonestly}',
    { end: true },
  ]},

  // Couch mast: fertile night, sofa, blanket. Blush.
  akiMastCouch: { with: 'aki', script: [
    { text: 'The blanket is moving. She thinks you are asleep.', speaker: 'you' },
    'aki(blush): …it’s fine. Just me. {voice:fHmm}',
    'aki(blush): I’m sorry. I shouldn’t have. {voice:fHonestly}',
  ]},

  // ---- Caught watching porn (watchPorn at the home desk) ------------------
  // Whoever is home may walk in. Anna's own arc catches run first; these are
  // for Aki (and for both at once), with different lines before/after NTR.
  pornCaughtAnna: { with: 'anna', script: [
    { text: 'The study door opens. Anna stands there with a laundry basket on her hip.', speaker: 'you' },
    'anna(annoyed): The door was shut. That is not the same as locked. {voice:annaReally}',
    { text: 'She looks at the screen. She looks at you. She does not look away.', speaker: 'you' },
    'anna(thinking): At least close the tab before you lie to me. {voice:annaHonestly}',
    { choose: [
      [{ text: 'Sorry. I will stop.', run: s => { s.flags.pornCaughtStopped = true; } },
        'anna(thinking): You will finish in the bathroom, with the door locked. {voice:annaHonestly}'],
      [{ text: 'Do not stop me.', run: s => { s.flags.pornCaughtDefiant = true; } },
        'anna(laughing): Unbelievable. {voice:annaLaugh}',
        'anna(winking): Then at least look at me while you do it. {voice:annaComeOn}'],
    ]},
  ]},
  pornCaughtAki: { with: 'aki', script: [
    { text: 'The study door clicks. Aki has a glass of water in her hand and nowhere to look.', speaker: 'you' },
    'aki(surprised): Oh my god. {voice:fComeOn}',
    { if: { notFlag: 'akiNtrCaughtDone' }, then: [
      { text: 'The screen is still playing. She sees exactly what is on it.', speaker: 'you' },
      'aki(blush): I did not see anything. I am going back to the sofa. {voice:fHonestly}',
      { text: 'She backs out and pulls the door shut. It does not click all the way.', speaker: 'you' },
    ]},
    { if: { flag: 'akiNtrCaughtDone' }, then: [
      'aki(annoyed): Really? At the computer? {voice:fHonestly}',
      { text: 'She does not leave. She leans on the doorframe with her arms crossed.', speaker: 'you' },
      'aki(blush): …You are lucky Anna is not the one who caught you. {voice:fHmm}',
      'aki(thinking): Finish. I will not tell her. This time. {voice:fHonestly}',
    ]},
  ]},
  pornCaughtBoth: { with: 'anna', script: [
    { text: 'Anna opens the door with Aki right behind her, mid-sentence.', speaker: 'you' },
    'anna(annoyed): And this is why we knock. {voice:annaReally}',
    'aki(surprised): Oh no. No no no. {voice:fComeOn}',
    { text: 'Aki covers her eyes with one hand. She leaves the other one open.', speaker: 'you' },
    'anna(winking): Finish quickly. She is not going to look away. {voice:annaComeOn}',
  ]},

  // Aki spies on them during a quiet night and this time she is noticed.
  // Anna is too turned on to be embarrassed about it.
  akiNtrCaught: { with: 'anna', script: [
    { text: 'The bedroom door is ajar. Aki is standing in it, frozen, still holding the laundry basket you left out.', speaker: 'you' },
    'aki(surprised): I wasn’t— I just heard something. {voice:fHmm}',
    'anna(winking): She’s been there a while. Haven’t you, Aki? {voice:annaComeOn}',
    'aki(blush): …maybe. {voice:fHonestly}',
    { text: 'Anna does not stop. If anything she moves harder, and she looks at Aki while she does it.', speaker: 'you' },
    'anna(laughing): You’re ovulating. I can smell it on you. Don’t pretend. {voice:annaLaugh}',
    'aki(blush): That’s not— you can’t just say that. {voice:fComeOn}',
    'anna(thinking): Come here. Watch properly, or join. But stop hovering in my door. {voice:annaHonestly}',
    'aki(blush): I can’t. I’m still a virgin. I mean— I’ve never. Not properly. {voice:fHmm}',
    { text: 'The man on the bed turns his head. Aki looks at him, and whatever she was going to say dies in her mouth.', speaker: 'you' },
    'aki(blush): …oh. {voice:fHmm}',
    { end: true },
  ]},

  // She gives in. One condition: her brother must not see her.
  akiNtrJoin: { with: 'aki', script: [
    'aki(blush): …okay. {voice:fHonestly}',
    'aki(blush): But only one condition. {voice:fHmm}',
    'aki(blush): He can’t see me. Please. Not my brother. {voice:fHonestly}',
    'anna(winking): Hear that? Out. {voice:annaComeOn}',
    { run: s => { s.flags.akiNtrWatching = true; } },
    { text: 'Anna walks you to the bedroom door and shuts it in your face. The act does not stop on the other side.', speaker: 'you' },
    'anna(muffled): And no keyhole, brother. I mean it. {voice:annaReally}',
    { end: true },
  ]},

  // Anna parks him in the study after the first caught night.
  akiNtrStudyTalk: { with: 'anna', script: [
    { text: 'Anna points at the study chair. Through the bedroom wall, Aki makes a sound and cuts it off.', speaker: 'you' },
    'anna(winking): Sit. Phone on. I’ll send you something. {voice:annaComeOn}',
    'anna(thinking): And don’t open that door unless you want to explain yourself. {voice:annaHonestly}',
  ]},

  // Asking Aki for another round.
  akiAskAgain: { with: 'aki', script: [
    { text: 'Aki is very interested in the floor.', speaker: 'you' },
    'aki(blush): …what. {voice:fHmm}',
    { choose: [
      ['About last night. Do it again?',
        'aki(blush): You want me to… with him? While you… {voice:fComeOn}',
        'aki(blush): …okay. But this time you wait outside. {voice:fHonestly}',
        { run: s => { s.flags.akiNtrAgain = true; } }],
      ['Never mind.', 'aki(thinking): Good. {voice:fHmm}'],
    ]},
  ]},

  // Repeat scene: opens with him already kicked out.
  akiNtrRepeatStart: { with: 'anna', script: [
    { text: 'Anna has you by the wrist. Aki will not look at you. The man on the bed does not bother to get up.', speaker: 'you' },
    'anna(winking): You asked. She said yes. That’s all you get. {voice:annaComeOn}',
    'aki(blush): Brother. Don’t stand there. Please. {voice:fHonestly}',
    'anna(annoyed): Out. Study. Now. {voice:annaReally}',
    { text: 'She walks you to the study door and points at the chair.', speaker: 'you' },
    'anna(winking): And keep the door shut. Or don’t. I’m busy. {voice:annaComeOn}',
  ]},

  // Opening the bedroom door mid-act.
  akiNtrDoorOpen: { with: 'aki', script: [
    { text: 'The door swings open. Aki is on top, her hair stuck to her face, and she turns her head like she does not know where she is.', speaker: 'you' },
    'aki(surprised): …brother? Don’t look. Don’t— {voice:fHmm}',
    { text: 'The man under her does not slow down. Her sentence comes apart in the middle.', speaker: 'you' },
    'aki(blush): I can’t— please, I can’t think when he— {voice:fComeOn}',
    'aki(blush): Don’t watch me. Please. Not you. {voice:fHonestly}',
    'anna(annoyed): I told you to stay in the study. {voice:annaReally}',
    'anna(winking): But since you’re here… look at her. She’s doing so well. {voice:annaComeOn}',
    'aki(blush): Anna, don’t say that— {voice:fHmm}',
    { text: 'Anna takes you by the shoulder and turns you around. The door closes behind you.', speaker: 'you' },
    'anna(annoyed): Back to the study. I’ll send you pictures. {voice:annaHonestly}',
  ]},

  // Evidence while the arc is already running: she gets jealous instead of leaving.
  akiJealousEvidence: { with: 'aki', script: [
    { text: 'Aki has the condom wrapper pinched between two fingers. She is not looking at you. She is looking at the bedroom door.', speaker: 'you' },
    'aki(annoyed): So that’s what she does with him. {voice:fHonestly}',
    'aki(blush): …and what, I just go home? Like a good little sister? {voice:fHmm}',
    'aki(annoyed): No. If she gets to have him, so do I. {voice:fComeOn}',
  ]},

  // The act is over and she comes out. If he jerked off in the study, she sees it.
  akiAfterWank: { with: 'aki', script: [
    { text: 'Aki comes out of the bedroom in a towel, her hair a mess. She stops in the study doorway.', speaker: 'you' },
    { text: 'Her eyes go from your face to your hand to the tissues on the desk.', speaker: 'you' },
    'aki(blush): …brother. What is that. {voice:fHmm}',
    'aki(annoyed): You were listening. And you were doing that. {voice:fHonestly}',
    'aki(blush): While he was inside me. You were in here. Doing that. {voice:fHmm}',
    'aki(annoyed): You’re disgusting. You know that? You’re the worst person in this flat. {voice:fComeOn}',
    'aki(blush): …and you didn’t even lock the door. {voice:fHonestly}',
    'aki(annoyed): Clean it up. And don’t look at me while you do it. {voice:fComeOn}',
  ]},

  akiAfterAct: { with: 'aki', script: [
    { text: 'Aki comes out of the bedroom in a towel, her hair a mess. She leans in the study doorway.', speaker: 'you' },
    'aki(blush): …you didn’t. You know. Do anything? {voice:fHmm}',
    'aki(thinking): Good. One of us has some shame. {voice:fHonestly}',
    'aki(annoyed): Now sit there and be quiet. I need a shower. {voice:fComeOn}',
  ]},

  // First dare: her phone buzzes and she explains the new arrangement badly.
  akiDareFirst: { with: 'aki', script: [
    { text: 'Her phone buzzes on the cushion. She reads it, and her face goes red from the neck up.', speaker: 'you' },
    'aki(blush): He… he sends me things to do. {voice:fHmm}',
    'aki(annoyed): Not that. Not yet. Tasks. Stupid little tasks. {voice:fComeOn}',
    'aki(blush): And I have to do them where you can see. That’s the point. {voice:fHonestly}',
    'aki(thinking): Don’t ask me why I’m doing them. {voice:fHmm}',
  ]},

  // Player handed her to Anna. Content stops for a couple of days.
  akiDareToldAnna: { with: 'anna', script: [
    { text: 'You find Anna and say it plainly. Her face does something complicated.', speaker: 'you' },
    'anna(thinking): She’s doing his chores. In my flat. With you sitting right there. {voice:annaHonestly}',
    'anna(annoyed): Aki. Come here. {voice:annaReally}',
    'aki(surprised): He— he told you? {voice:fHmm}',
    'anna(thinking): Two days. No phone, no dares, no sofa. You go home and think about it. {voice:annaHonestly}',
    'aki(annoyed): Fine. {voice:fComeOn}',
    'aki(blush): …You’re both enjoying this. {voice:fHonestly}',
  ]},

  // Anna walks in on a level 4–5 dare.
  akiDareAnnaCaught: { with: 'anna', script: [
    'anna(annoyed): What are you two doing? {voice:annaReally}',
    'aki(surprised): Nothing! We weren’t— he was— {voice:fHmm}',
    'anna(thinking): I can see what you were doing, Aki. {voice:annaHonestly}',
    { if: { fn: s => s.flags.akiDareOutcome === 'play' }, then: [
      'anna(annoyed): And you. Helping her. In my kitchen. {voice:annaReally}',
      'aki(blush): He started it. {voice:fComeOn}',
    ]},
    'anna(thinking): His dares stay in this flat. They do not become a family activity. {voice:annaHonestly}',
    'aki(blush): …yes, Anna. {voice:fHonestly}',
    'anna(winking): And next time, close the door. {voice:annaComeOn}',
  ]},

  // Quiet in-room date: the macro frame shows the bull on top while the player
  // sits in the chair. Anna tries to keep quiet, the player begs her to be
  // quieter, and Aki stirs on the sofa.
  akiQuietDateSex: { with: 'anna', script: [
    { text: 'The room is dark except for the streetlight. You sit in the chair by the wall with your hands on your knees.', speaker: 'you' },
    { text: 'Anna is on her elbows, face turned into the pillow. The man behind her does not care that you are in the room.', speaker: 'you' },
    'anna(muffled): …don’t— don’t look at me. {voice:annaHonestly}',
    { text: 'She bites the pillow. It is not enough. A low sound gets out before she can stop it.', speaker: 'you' },
    { text: 'You lean forward. “Quiet,” you whisper. “Anna. Please. She’s right outside.”', speaker: 'you' },
    'anna(annoyed): I’m trying— {voice:annaReally}',
    { text: 'The bed creaks. She presses her face down harder. Another sound, higher this time, and she chokes it off.', speaker: 'you' },
    { text: '“Quieter,” you whisper again, and hate how much you mean it. “If she wakes up—”', speaker: 'you' },
    'anna(winking): Then come here and keep me quiet yourself. {voice:annaComeOn}',
    { text: 'She says it into the pillow, half a laugh, and the man behind her moves faster. You do not move from the chair.', speaker: 'you' },
    'anna(muffled): …I hate you. {voice:annaHonestly}',
    { text: 'On the sofa, Aki turns over. You both freeze. After a long moment, the blanket goes still again.', speaker: 'you' },
  ]},

  // Shared bed, only before the first Aki–bull night. Anna will not exile her
  // to the lumpy sofa, so she sleeps on the far edge of your bed. Nothing
  // happens on its own here, only what the player chooses.
  akiBedSleep: { with: 'you', script: [
    { text: 'Anna is already asleep in the middle of the bed. Aki lies on the far edge, on her back, staring at the ceiling.', speaker: 'you' },
    { if: { fn: s => (s.flags.akiBedSleepCount || 0) <= 1 }, then: [
      { text: 'She is stiff as a board. Her pyjama sleeve is pulled over her hand.', speaker: 'you' },
      'aki(sleepy): …I can sleep on the sofa. Really. {voice:fHmm}',
      'anna(sleepy): Stay. The sofa is lumpy and you are not a guest. {voice:annaHonestly}',
      'aki(blush): Okay. {voice:fHonestly}',
    ]},
    { if: { fn: s => (s.flags.akiBedSleepCount || 0) >= 2 }, then: [
      { text: 'She is less stiff this time. Her hair is on your pillow, and she has stopped pretending to be asleep.', speaker: 'you' },
      'aki(sleepy): You’re warm. Don’t tell Anna. {voice:fHmm}',
    ]},
    { text: 'The flat settles. Anna’s breathing goes slow and even. Aki shifts, and her knee touches your leg through the blanket.', speaker: 'you' },
    { choose: [
      [{ text: 'Lie still and let her sleep.', run: s => { s.flags.akiBedSleepChoice = 'still'; } },
        { text: 'You don’t move. Her knee stays where it is. You listen to two people breathe and pretend one of them is not your sister.', speaker: 'you' }],
      [{ text: 'Move to the edge of the bed.', run: s => { s.flags.akiBedSleepChoice = 'away'; } },
        'aki(sleepy): …sorry. {voice:fHmm}',
        { text: 'She turns her back to you. The gap between you is very small and very loud.', speaker: 'you' }],
      [{ text: 'Reach across Anna and touch her hair.', run: s => { s.flags.akiBedSleepChoice = 'touch'; } },
        { if: { fn: s => (s.flags.akiBedSleepCount || 0) <= 1 }, then: [
          { text: 'Your fingers barely brush her hair. She goes rigid, then turns her face into the pillow.', speaker: 'you' },
          'aki(sleepy): …don’t. {voice:fHmm}',
        ]},
        { if: { fn: s => (s.flags.akiBedSleepCount || 0) >= 2 }, then: [
          { text: 'She does not pull away. After a moment she turns her head, just enough that your fingers find her cheek.', speaker: 'you' },
          'aki(sleepy): …you’re going to wake her. {voice:fHonestly}',
        ]}],
      [{ text: 'Wake her.', run: s => { s.flags.akiBedSleepChoice = 'wake'; s.flags.akiBedSleepWoke = true; } },
        { text: 'You say her name. Her eyes open wide and she sits up so fast the blanket slips.', speaker: 'you' },
        'aki(surprised): I— I was asleep. I didn’t mean to— {voice:fHmm}',
        'anna(sleepy): Aki? What’s wrong? {voice:annaHonestly}',
        'aki(blush): Nothing. I’m going to the sofa. Sorry. {voice:fComeOn}'],
      [{ text: 'Wake Anna.', run: s => { s.flags.akiBedSleepChoice = 'anna'; s.flags.akiBedCaught = true; s.flags.akiBedSleepWoke = true; } },
        { text: 'You touch Anna’s shoulder. She surfaces slowly, then sees Aki on the far edge of the bed and goes very still.', speaker: 'you' },
        'anna(thinking): …Aki. {voice:annaHonestly}'],
    ]},
  ]},

  akiBedCaught: { with: 'anna', script: [
    { text: 'Anna props herself on one elbow. Aki has not moved.', speaker: 'you' },
    { if: { fn: s => s.flags.akiBedSleepChoice === 'touch' }, then: [
      'anna(annoyed): Why is your hand in her hair? {voice:annaReally}',
      'aki(blush): He was— I asked him to. I couldn’t sleep. {voice:fHmm}',
      'anna(thinking): You asked your brother to stroke your hair in my bed. {voice:annaHonestly}',
      'aki(blush): …yes. {voice:fHonestly}',
      'anna(annoyed): Sofa. Now. {voice:annaReally}',
    ]},
    { if: { fn: s => s.flags.akiBedSleepChoice !== 'touch' }, then: [
      'anna(thinking): She had a nightmare. She’s on the sofa now. {voice:annaHonestly}',
      'aki(blush): …nightmare. Yes. {voice:fHmm}',
      'anna(sleepy): Go back to sleep, both of you. {voice:annaHonestly}',
    ]},
    { text: 'Aki gets up without looking at either of you. The blanket on the sofa is folded before you hear her lie down.', speaker: 'you' },
  ]},
};

const CUTSCENES = {
  ...buildDareCutscenes(),

  // Quiet in-room date. Reuses the home-date staging but keeps Charly in the
  // room, drops the bull's stay-over, and gives Aki the sofa.
  akiQuietDateStart: {
    on: { event: 'dialog:end', when: (ev, s) => ev.dialog === 'akiAskQuietDate' && !!s.flags.akiQuietDate },
    steps: [
      'flag akiQuietDate=false',
      { transition: { tone: 'night', title: 'Quietly' } },
      'routines pause',
      'time evening',
      'flag dateActive',
      'flag akiQuietDateActive',
      'flag peeked=false',
      'flag dateWanked=false',
      'flag sneaking=false',
      'flag comeLooking=false',
      'flag cameLooking=false',
      'flag bedSexOverlay=false',
      'outfit anna casual',
      { player: { map: 'home', location: null, x: 300, y: 200 } },
      { character: 'aki', place: { map: 'home', location: 'sofa' }, outfit: 'pyjamas' },
      { character: 'aki', say: 'I\'m right here if you need me.', duration: 3000 },
      'wait 500',
      'door home.bedroom close',
      'wait 400',
      'door home.front open',
      'sfx knock',
      'wait 500',
      'guest -> home.bed',
      'door home.front close',
      'anna -> home.bed',
      'door home.bedroom close',
      'wait 400',
      'anna => home.bed',
      { run: s => { s.flags.bedSexOverlay = 'doggy'; } },
      'wait 400',
      // The player is in the room: show the act as a macro frame, with Anna
      // fighting to stay quiet and the player begging her to be quieter.
      { macroscene: 'nightoverLooking' },
      { dialog: 'akiQuietDateSex' },
      'wait 500',
      { vfx: 'muffle', at: 'bed' },
      'wait 700',
      { macroscene: null },
      // Aki only stirs while ovulating. First time she peeks and is not
      // noticed; the next time she is caught and Anna pulls her in.
      { run: s => {
        s.flags.akiQuietSpy = 0;
        if (akiFertile(s) && !s.flags.akiNtrCaughtDone) {
          s.flags.akiSpyCount = (s.flags.akiSpyCount || 0) + 1;
          s.flags.akiQuietSpy = s.flags.akiSpyCount;
        }
      } },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) === 0 }, dialog: 'akiQuietDateWatch' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) === 1 }, dialog: 'akiQuietDateSpyFirst' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, door: 'home.bedroom', open: true },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, character: 'aki', place: { map: 'home', location: 'bed' }, outfit: 'pyjamas' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, character: 'anna', outfit: 'underwear' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, run: s => {
        s.flags.akiNtrCaughtDone = true;
        s.flags.akiNtrActive = true;
        s.flags.akiNtrWatching = true;
        s.flags.akiNtrFrame = 1;
        s.flags.akiNtrFrame2 = false;
        s.flags.akiNtrPeeks = 0;
        s.flags.akiNtrAfterShown = false;
        s.flags.akiNtrDoorScene = false;
      } },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, macroscene: 'akiCaughtSpying' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, dialog: 'akiNtrCaught' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, macroscene: 'akiNtrMacro' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, dialog: 'akiNtrJoin' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, macroscene: null },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, door: 'home.bedroom', open: false },
      // He is walked out to the study; the act goes on in the bedroom.
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, player: { map: 'home', location: null, x: 200, y: 340 } },
      'wait 500',
      { vfx: 'muffle', at: 'bed' },
      'wait 600',
      { vfx: 'moan', at: 'bed' },
      'wait 700',
      { vfx: 'wet', at: 'bed' },
      'wait 500',
      { vfx: 'moanHi', at: 'bed' },
      'wait 600',
      { sfx: 'moan' },
      'wait 700',
      { vfx: 'rhythm', at: 'bed' },
      'wait 500',
      { vfx: 'moan', at: 'bed' },
      'wait 600',
      { sfx: 'moanHi' },
      'wait 500',
      { vfx: 'muffle', at: 'bed' },
      'wait 600',
      { vfx: 'moanHi', at: 'bed' },
      'wait 500',
      { sfx: 'moan' },
      'wait 800',
      { vfx: 'gasp', at: 'bed' },
      'wait 500',
      { sfx: 'moanHi' },
      'wait 1100',
      { run: s => {
        s.flags.bedSexOverlay = false;
        s.flags.akiQuietDateActive = false;
        s.flags.dateActive = false;
        s.flags.lastDateKind = 'home';
        s.flags.akiQuietDates = (s.flags.akiQuietDates || 0) + 1;
        s.flags.bedStained = true;
        s.flags.bedMade = false;
        s.flags.bedMess = 1;
        s.flags.usedCondom = false;
        dateFinished(s);
      } },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) < 2 }, door: 'home.bedroom', open: true },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) < 2 }, character: 'anna', walkTo: { map: 'home', location: 'sofa' } },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) < 2 }, character: 'guest', place: { map: null, location: null } },
      'wait 400',
      { if: { fn: s => (s.flags.akiQuietSpy || 0) < 2 }, door: 'home.front', open: false },
      'wait 500',
      { if: { fn: s => (s.flags.akiQuietSpy || 0) < 2 }, dialog: 'akiQuietDateAfter' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) < 2 }, log: 'The flat goes quiet again. Aki never woke up properly.' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, dialog: 'akiNtrStudyTalk' },
      // Caught: routines stay frozen through the offscreen act and are released
      // when the photos are done (akiNtrActEnd). Otherwise the slot change can
      // walk Anna/Aki back to their normal places mid-scene.
      { if: { fn: s => (s.flags.akiQuietSpy || 0) < 2 }, routines: 'release' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, emit: 'akiNtrSendPhotos' },
      { if: { fn: s => (s.flags.akiQuietSpy || 0) >= 2 }, notify: 'Anna shuts the bedroom door. Your phone buzzes.' },
    ],
  },

  // Repeat night: asked Aki again (or she got jealous over evidence). She and
  // Anna already have the bull; it opens with him being walked out.
  akiNtrRepeat: {
    on: { event: 'dialog:end', when: (ev, s) => (ev.dialog === 'akiAskAgain' || ev.dialog === 'akiAskQuietDate') && !!s.flags.akiNtrAgain },
    steps: [
      'flag akiNtrAgain=false',
      'flag dateWanked=false',
      'routines pause',
      { player: { map: 'home', location: null, x: 300, y: 200 } },
      { character: 'aki', place: { map: 'home', location: 'bed' }, outfit: 'pyjamas' },
      { character: 'anna', place: { map: 'home', location: 'bed' }, outfit: 'underwear' },
      { character: 'guest', place: { map: 'home', location: 'bed' } },
      { door: 'home.bedroom', open: true },
      { run: s => {
        s.flags.akiNtrActive = true;
        s.flags.akiNtrWatching = true;
        s.flags.akiNtrFrame = 1;
        s.flags.akiNtrFrame2 = false;
        s.flags.akiNtrPeeks = 0;
        s.flags.akiNtrAfterShown = false;
        s.flags.akiNtrDoorScene = false;
      } },
      { macroscene: 'akiCaughtSpying' },
      { dialog: 'akiNtrRepeatStart' },
      { macroscene: 'akiNtrMacro' },
      { vfx: 'moan', at: 'bed' },
      'wait 700',
      { vfx: 'moanHi', at: 'bed' },
      'wait 600',
      { sfx: 'moan' },
      'wait 800',
      { vfx: 'muffle', at: 'bed' },
      'wait 500',
      { vfx: 'moanHi', at: 'bed' },
      'wait 600',
      { sfx: 'moan' },
      'wait 500',
      { macroscene: null },
      { door: 'home.bedroom', open: false },
      { player: { map: 'home', location: null, x: 200, y: 340 } },
      'wait 300',
      { emit: 'akiNtrSendPhotos' },
      { notify: 'Anna shuts the bedroom door. Your phone buzzes.' },
    ],
  },

  // Watching her on the sofa on a fertile night.
  akiCouchPeek: {
    on: { event: 'action:performed', when: ev => ev.id === 'peekAkiCouch' },
    steps: [
      { run: s => { s.flags.akiCouchPeekRequested = false; s.flags.akiCouchPeeked = true; } },
      'routines pause',
      { room: { id: 'living', dark: true } },
      { macroscene: 'akiCouch0' },
      'wait 500',
      { dialog: 'akiCouchPeek' },
      { if: { flag: 'akiCouchMastFrame', fn: s => (s.flags.akiCouchMastFrame || 1) >= 2 }, macroscene: 'akiCouch1' },
      { if: { flag: 'akiCouchMastFrame', fn: s => (s.flags.akiCouchMastFrame || 1) >= 3 }, macroscene: 'akiCouch2' },
      'wait 700',
      { dialog: 'akiCouchPeek2' },
      { run: s => { s.flags.akiCouchMast = false; } },
      { macroscene: null },
      { room: { id: 'living', dark: false } },
      'routines release',
    ],
  },


};

const BEATS = {
  // Aki lets herself in from the morning on (the very first visit is still the
  // evening welcome). Rolled once per day, only while she is not being
  // punished with an absence. The first visit is the welcome: Anna is on the
  // sofa, the player brought the tub of ice cream, and the greeting is
  // mandatory (the beat drives the dialog — no player choice in the way).
  akiVisitNoon: {
    when: [{ event: 'slot:change' }, { event: 'game:loaded' }],
    if: {
      notFlag: ['akiVisiting', 'akiKnowsNTR', 'dateActive', 'workDateActive', 'cleanupWaiting', 'akiNtrWatching'],
      fn: s => (s.slot === 4
          || ([1, 2, 3].includes(s.slot) && (s.flags.akiVisitCount || 0) >= 1))
        && s.day >= 3
        && (!s.flags.akiAwayUntil || s.day > s.flags.akiAwayUntil)
        && s.flags.akiVisitDay !== s.day
        && Math.random() < 0.45,
    },
    do: [
      { run: s => {
        s.flags.akiVisiting = true;
        s.flags.akiVisitDay = s.day;
        s.flags.akiVisitCount = (s.flags.akiVisitCount || 0) + 1;
        // First visit of the arc: she stays over, the way a welcome does.
        s.flags.akiStayNight = (s.flags.akiVisitCount || 0) <= 1 || Math.random() < 0.3;
        s.flags.akiCouchMast = false;
        s.flags.akiCouchPeeked = false;
        s.flags.akiMovedIn = true;
        s.flags.akiScanToday = true;
      } },
      { character: 'aki', place: { map: 'home', location: 'sofa' }, outfit: 'casual' },
      { run: s => {
        // First visit: the tub the player brought is the welcome surprise. Later
        // visits do not hand anything over — this is only the arrival scene.
        if ((s.flags.akiVisitCount || 0) <= 1 && count(s, 'iceCream') > 0) {
          give(s, 'iceCream', -1);
          s.flags.akiWelcomeGift = true;
        }
      } },
      { if: { fn: s => (s.flags.akiVisitCount || 0) <= 1 }, dialog: 'akiIntro' },
      { notify: 'Aki lets herself in and drops onto the sofa. Anna is already there.' },
      { log: 'Aki came by.' },
    ],
  },

  // The player asked Aki to come over tonight. She comes the way she always
  // does on a visit night: sofa, pyjamas, same rules.
  akiComeOverBeat: {
    when: [{ event: 'dialog:end' }],
    if: { flag: 'akiComeOver', notFlag: ['akiBathing', 'dateActive', 'akiNtrWatching', 'akiQuietDateActive'] },
    do: [
      { run: s => {
        s.flags.akiComeOver = false;
        s.flags.akiVisiting = true;
        s.flags.akiStayNight = true;
        s.flags.akiVisitDay = 0;
        s.flags.akiScanToday = true;
        s.flags.akiCouchMast = false;
        s.flags.akiCouchPeeked = false;
      } },
      { character: 'aki', place: { map: 'home', location: 'sofa' }, outfit: 'casual' },
      { notify: 'She grabs her jacket. The door is still open.' },
      { log: 'Aki came over on your request.' },
    ],
  },

  // Watching porn on the computer: a random porn frame (porn1-4) over the dark
  // stage, for as long as the "watch" holds. Dismissed right after (only if the
  // frame still is the porn one - a catch cutscene in between must not be
  // cleared).
  pornWatch: {
    when: { event: 'action:performed', id: 'watchPorn' },
    if: { at: 'home', fn: s => !s.cutscene && !s.dialog },
    do: [
      s => ({ macroscene: 'porn' + (1 + Math.floor(Math.random() * 4)) }),
      { wait: 2500 },
      { if: { fn: s => !!s.macroscene && /^porn/.test(s.macroscene.id || '') }, macroscene: null },
    ],
  },

  // Opening the porn from her browser history: same frames, same rule — a random
  // one per viewing. The macro is a dialog backdrop, so the open akiPcHistory
  // dialog is fine; only a cutscene blocks it.
  pornHistoryOpen: {
    when: { event: 'action:performed', id: 'akiPcHistory' },
    if: { flag: 'akiPornInHistory', map: 'akiFlat', fn: s => !s.cutscene },
    do: [
      s => ({ macroscene: 'porn' + (1 + Math.floor(Math.random() * 4)) }),
      { wait: 2500 },
      { if: { fn: s => !!s.macroscene && /^porn/.test(s.macroscene.id || '') }, macroscene: null },
    ],
  },

  // She takes a shower when Anna is not using the bathroom.
  akiBathChance: {
    when: { event: 'slot:change' },
    if: {
      slot: ['afternoon', 'evening'],
      flag: 'akiVisiting',
      notFlag: ['akiBathing', 'annaBathing', 'dateActive', 'akiKnowsNTR', 'akiCouchMast', 'akiNtrWatching'],
      fn: s => Math.random() < 0.28,
    },
    do: [
      { run: s => { sendAkiForBath(s); } },
      { character: 'aki', place: { map: 'home', location: 'bathtub' }, outfit: 'towel' },
      { door: 'home.bathroom', open: false },
      { if: { map: 'home' }, notify: 'Aki slips into the bathroom. Water starts running.' },
      { log: 'Aki took a shower.' },
    ],
  },
  akiBathEnd: {
    when: { event: 'slot:change' },
    if: { flag: 'akiBathing', fn: s => s.slot !== s.flags.akiBathSlot },
    do: [
      { run: s => { endAkiBath(s); } },
      { character: 'aki', place: { map: 'home', location: 'sofa' }, outfit: 'towel' },
      { if: { map: 'home' }, notify: 'The bathroom door opens. Aki comes out with wet hair.' },
    ],
  },
  // Caught at the bathroom door. keyhole.js counts it as a generic catch; undo
  // that so Anna's talk topics do not pick it up, then close the bath out.
  akiBathCaught: {
    when: { event: 'keyhole:caught', id: 'akiBath' },
    do: [
      { run: s => {
        s.flags.caughtPeeking = Math.max(0, (s.flags.caughtPeeking || 1) - 1);
        s.flags.caughtPeekId = null;
        s.flags.akiCaughtPeeking = true;
        endAkiBath(s);
      } },
      { character: 'aki', place: { map: 'home', location: 'sofa' }, outfit: 'towel' },
      { notify: 'The door jerks open. Aki stares at you over the towel.' },
      { log: 'Aki caught you at the bathroom door.' },
    ],
  },

  // Staying over: pyjamas on the sofa. Fertile nights get the couch scene.
  akiNightStay: {
    when: { event: 'slot:change' },
    if: { slot: 'night', flag: 'akiVisiting', notFlag: ['dateActive', 'akiQuietDateActive', 'akiNtrWatching'] },
    do: [
      // The towel only lasts the evening it was taken in.
      { run: s => { s.flags.akiTowelStay = false; } },
      { if: { notFlag: 'akiStayNight' }, run: s => { akiLeaves(s); } },
      { if: { notFlag: 'akiStayNight' }, character: 'aki', place: { map: 'akiFlat', location: 'bed' }, outfit: 'casual' },
      { if: { notFlag: 'akiStayNight' }, notify: 'Aki heads home before it gets too late.' },
      // Before the first caught night Anna will not exile her to the sofa: Aki
      // shares the big bed with both of them. Only when the player is home.
      { if: { flag: 'akiStayNight', map: 'home', notFlag: 'akiNtrCaughtDone' }, run: s => {
        s.flags.akiBedSleep = true;
        s.flags.akiBedSleepCount = (s.flags.akiBedSleepCount || 0) + 1;
        s.flags.akiCouchMast = false;
        s.flags.akiCouchPeeked = false;
      } },
      { if: { flag: ['akiStayNight', 'akiBedSleep'] }, character: 'aki', place: { map: 'home', location: 'bed' }, outfit: 'pyjamas' },
      { if: { flag: ['akiStayNight', 'akiBedSleep'] }, notify: 'Anna pulls Aki into the big bed. “You are not sleeping on that sofa.”' },
      // Once the act has happened she takes the sofa, as before.
      { if: { flag: 'akiStayNight', notFlag: 'akiBedSleep' }, character: 'aki', place: { map: 'home', location: 'sofa' }, outfit: 'pyjamas' },
      { if: { flag: 'akiStayNight', notFlag: 'akiBedSleep' }, run: s => {
        const mast = akiFertile(s);
        s.flags.akiCouchMast = mast;
        s.flags.akiCouchPeeked = false;
        // Couch mast frames scatter randomly across the drawn sofa scenes (1..3).
        s.flags.akiCouchMastFrame = mast ? 1 + Math.floor(Math.random() * 3) : 1;
      } },
      { if: { flag: ['akiStayNight', 'akiBedSleep'] }, wait: 900 },
      { if: { flag: ['akiStayNight', 'akiBedSleep'], map: 'home', fn: s => !s.dialog }, dialog: 'akiBedSleep' },
      { if: { flag: ['akiStayNight', 'akiBedSleepWoke'], map: 'home' }, run: s => {
        s.flags.akiBedSleep = false;
        s.flags.akiBedSleepWoke = false;
        s.characters.aki = { ...s.characters.aki, map: 'home', location: 'sofa', outfit: 'pyjamas' };
        delete s.characters.aki.pos;
      } },
      { if: { flag: ['akiStayNight', 'akiBedCaught'], map: 'home', fn: s => !s.dialog }, dialog: 'akiBedCaught' },
      { if: { flag: ['akiStayNight', 'akiBedCaught'], map: 'home' }, run: s => {
        s.flags.akiBedSleep = false;
        s.flags.akiBedCaught = false;
        s.characters.aki = { ...s.characters.aki, map: 'home', location: 'sofa', outfit: 'pyjamas' };
        delete s.characters.aki.pos;
      } },
      { if: { flag: 'akiStayNight', notFlag: 'akiBedSleep' }, notify: 'Aki is staying over. The sofa is hers.' },
      { if: { flag: ['akiStayNight', 'akiCouchMast'], map: 'home' }, notify: 'Later, the living room is not as quiet as it should be.' },
      { if: { flag: 'akiCouchMast', map: 'home' }, dialog: 'akiMastCouch' },
    ],
  },
  // Watching the act: first peek is him on top, the next one is her on all fours.
  // The photos arrive separately in the phone chat.
  akiNtrKeyholeNext: {
    when: { event: 'keyhole:end', id: 'akiNtrBedroom' },
    if: { flag: 'akiNtrWatching' },
    do: [
      { run: s => {
        s.flags.akiNtrPeeks = (s.flags.akiNtrPeeks || 0) + 1;
        if (s.flags.akiNtrPeeks === 1) {
          s.flags.akiNtrFrame = 2;
          s.flags.akiNtrFrame2 = true;
        }
      } },
      { if: { fn: s => (s.flags.akiNtrPeeks || 0) === 1 }, notify: 'You look again. She has moved.' },
      { sfx: 'moan' },
      'wait 400',
      { sfx: 'moanHi' },
    ],
  },
  // Opened the bedroom door mid-act: macro view, Aki protests, Anna sends him out.
  akiNtrDoorOpen: {
    when: { event: 'door:opened', door: 'home.bedroom' },
    if: { flag: 'akiNtrWatching', notFlag: 'akiNtrDoorScene' },
    do: [
      { run: s => { s.flags.akiNtrDoorScene = true; } },
      { macroscene: 'akiNtrMacro' },
      { dialog: 'akiNtrDoorOpen' },
      { sfx: 'moanHi' },
      'wait 300',
      { sfx: 'moan' },
      { macroscene: null },
      { door: 'home.bedroom', open: false },
    ],
  },
  // Photos arrive after the cutscene has released the player, one by one.
  akiNtrChatStart: {
    when: { event: 'akiNtrSendPhotos' },
    do: [
      { wait: 1200 },
      { chat: 'akiNtrPhotos' },
    ],
  },
  // All photos sent and the bedroom has gone quiet: the scene ends.
  akiNtrActEnd: {
    when: { event: 'chat:ended', script: 'akiNtrPhotos' },
    if: { flag: 'akiNtrWatching' },
    do: [
      // Let the last sounds die down before anyone comes out.
      { wait: 1600 },
      { run: s => {
        if (s.keyhole?.id === 'akiNtrBedroom') s.keyhole = null;
        s.flags.akiNtrWatching = false;
        s.flags.akiNtrDoorScene = false;
        s.flags.akiNtrWankCaught = !!s.flags.dateWanked;
        s.flags.dateWanked = false;
        s.flags.akiBedSleep = false;
        s.flags.akiBedCaught = false;
        s.flags.akiBedSleepWoke = false;
        s.flags.bedStained = true;
        s.flags.bedMade = false;
        s.flags.bedMess = Math.max(s.flags.bedMess || 0, 1);
        // The arrangement is real now: the bull starts texting her dares.
        s.flags.akiDareUnlocked = true;
        s.flags.akiDareLevel = s.flags.akiDareLevel || 1;
      } },
      { character: 'guest', place: { map: null, location: null } },
      { character: 'anna', place: { map: 'home', location: 'sofa' }, outfit: 'casual' },
      { character: 'aki', place: { map: 'home', location: 'desk' }, outfit: 'towel' },
      { door: 'home.bedroom', open: true },
      { notify: 'The sounds from the bedroom stop.' },
      { notify: 'Aki’s phone buzzes. She reads it and goes very still.' },
      // Only play the aftermath if he is actually in the flat and not already
      // in a conversation (a talking scene would be clobbered otherwise).
      { if: { flag: 'akiNtrWankCaught', map: 'home', fn: s => !s.dialog }, dialog: 'akiAfterWank' },
      { if: { notFlag: 'akiNtrWankCaught', map: 'home', fn: s => !s.dialog }, dialog: 'akiAfterAct' },
      // Release routines now the offscreen act is done; the next slot change
      // moves whoever needs moving.
      'routines release',
    ],
  },

  // Old saves that already finished the first act have akiNtrCaughtDone but no
  // dare flag. Unlock it on the next beat instead of waiting for a replay.
  akiDareUnlock: {
    when: [{ event: 'slot:change' }, { event: 'game:loaded' }],
    if: { flag: 'akiNtrCaughtDone', notFlag: ['akiDareUnlocked', 'akiNtrWatching'] },
    do: [
      { run: s => {
        s.flags.akiDareUnlocked = true;
        s.flags.akiDareLevel = s.flags.akiDareLevel || 1;
      } },
    ],
  },

  // After the first act, Aki sometimes sends one lewd photo from her phone.
  // Not every evening: the roll is once per day, but generous enough that it
  // shows up regularly. (0.4 - lower it if it starts feeling spammy.)
  akiBullPhoto: {
    when: [{ event: 'slot:change' }, { event: 'game:loaded' }],
    if: {
      slot: 'evening',
      flag: 'akiNtrCaughtDone',
      notFlag: ['akiNtrWatching', 'dateActive', 'akiQuietDateActive', 'akiBathing'],
      fn: s => (!s.flags.akiBullPhotoDay || s.day > s.flags.akiBullPhotoDay)
        && !s.dialog && !s.cutscene && !s.phone?.open
        && Math.random() < 0.4,
    },
    do: [
      { run: s => {
        s.flags.akiBullPhotoDay = s.day;
        s.flags.akiBullPhotoIndex = 1 + Math.floor(Math.random() * 9);
      } },
      { notify: 'Your phone buzzes. A photo from Aki.' },
      s => ({ chat: 'akiBullPhoto' + (s.flags.akiBullPhotoIndex || 1) }),
    ],
  },

  // Caught watching porn: whoever is home may walk in. Half the time, once a
  // day, never during a scene. Anna's own arc catches (hotwife beats, earlier
  // in the list) take priority - they set the scene first and this one skips.
  pornCaughtHome: {
    when: { event: 'action:performed', id: 'watchPorn' },
    if: {
      at: 'home',
      notFlag: ['dateActive', 'akiQuietDateActive', 'akiNtrWatching', 'akiBathing'],
      fn: s => !s.dialog && !s.cutscene && s.flags.pornCaughtHomeDay !== s.day
        && (s.characters.anna?.map === 'home' || s.characters.aki?.map === 'home')
        && Math.random() < 0.5,
    },
    do: [
      { run: s => { s.flags.pornCaughtHomeDay = s.day; } },
      { if: { fn: s => s.characters.anna?.map === 'home' && s.characters.aki?.map === 'home' }, dialog: 'pornCaughtBoth' },
      { if: { fn: s => s.characters.anna?.map === 'home' && s.characters.aki?.map !== 'home' }, dialog: 'pornCaughtAnna' },
      { if: { fn: s => s.characters.aki?.map === 'home' && s.characters.anna?.map !== 'home' }, dialog: 'pornCaughtAki' },
    ],
  },

  // Coffee follow-up: the additive's consequences, right after the cup.
  coffeeAfterAnna: {
    when: { event: 'dialog:end', dialog: 'coffeeAnna' },
    if: { fn: s => !s.dialog && !s.cutscene && (s.flags.coffeeAphrodisiacAnna || s.flags.coffeeOwnSpiked) },
    do: [{ wait: 400 }, { dialog: 'coffeeAnnaAfter' }],
  },
  coffeeAfterAki: {
    when: { event: 'dialog:end', dialog: 'coffeeAki' },
    if: { fn: s => !s.dialog && !s.cutscene && (s.flags.coffeeAphrodisiacAki || s.flags.coffeeOwnSpiked) },
    do: [{ wait: 400 }, { dialog: 'coffeeAkiAfter' }],
  },

  // Secret coffee: once the bull's semen has gone into someone's cup, your own
  // coffee occasionally comes back tasting wrong. Small chance, home only.
  coffeeSecret: {
    when: [{ event: 'action:performed', id: 'brewCoffee' }],
    if: {
      map: 'home',
      flag: 'coffeeBullSpiked',
      notFlag: ['dateActive', 'akiQuietDateActive', 'akiNtrWatching', 'akiBathing'],
      fn: s => !s.dialog && !s.cutscene && Math.random() < 0.2
        && (s.characters.anna?.map === 'home' || s.characters.aki?.map === 'home'),
    },
    do: [
      { run: s => {
        s.flags.coffeeSecretSeen = true;
        s.flags.coffeeSpikedYou = true;
        s.flags.akiSuspect = false;
      } },
      { if: { fn: s => s.characters.aki?.map !== 'home' }, dialog: 'coffeeSecretAnna' },
      { if: { fn: s => s.characters.aki?.map === 'home' }, dialog: 'coffeeSecretAki' },
    ],
  },

  akiMorningLeave: {
    when: { event: 'slot:change' },
    if: { slot: 'early', flag: 'akiVisiting' },
    do: [
      { run: s => { akiLeaves(s); } },
      { character: 'aki', place: { map: 'akiFlat', location: 'bed' }, outfit: 'casual' },
      { notify: 'Aki is gone before breakfast. The blanket is folded on the sofa.' },
    ],
  },

  // Evidence scan. Fertile + Bloom + tissues is a different reaction entirely.
  akiNoticeEvidence: {
    when: [{ event: 'slot:change' }, { event: 'game:loaded' }],
    if: {
      flag: 'akiVisiting',
      map: 'home',
      notFlag: ['akiSuspect', 'akiKnowsNTR', 'akiBathing', 'akiCouchMast', 'dateActive', 'cleanupWaiting', 'akiNtrWatching'],
      // The arrival scan is guaranteed but one-shot: consume akiScanToday even
      // when nothing turns up, so it does not force every later slot too.
      fn: s => s.flags.akiScanToday || (Math.random() < 0.34
        && ((!!s.flags.tissuesOnDesk && akiFertile(s)) || !!evidenceKind(s))),
    },
    do: [
      { run: s => {
        s.flags.akiScanToday = false;
        if (s.flags.tissuesOnDesk && akiFertile(s)) {
          s.flags.tissuesOnDesk = false;
          s.flags.akiFertileTissuesDay = s.day;
          sendAkiForBath(s, { mast: true });
          notify('Aki\'s face goes scarlet. She mutters something and locks herself in the bathroom.');
          return;
        }
        const kind = evidenceKind(s);
        if (!kind) return;
        notice(s, kind);
      } },
      { if: { flag: 'akiBathMast' }, character: 'aki', place: { map: 'home', location: 'bathtub' }, outfit: 'towel' },
      { if: { flag: 'akiBathMast' }, door: 'home.bathroom', open: false },
      { if: { flag: 'akiBathMast' }, dialog: 'akiMastBath' },
      { if: { flag: 'akiSuspect', fn: s => evidenceSpot(s) === 'sofa' }, character: 'aki', place: { map: 'home', location: 'sofa' }, outfit: 'casual' },
      { if: { flag: 'akiSuspect', fn: s => evidenceSpot(s) === 'bed' }, character: 'aki', place: { map: 'home', location: 'bed' }, outfit: 'casual' },
      { if: { flag: 'akiSuspect', fn: s => evidenceSpot(s) === 'desk' }, character: 'aki', place: { map: 'home', location: 'desk' }, outfit: 'casual' },
      { if: { flag: 'akiSuspect' }, character: 'aki', say: 'What is this?', duration: 3000 },
    ],
  },

  // Not excused before the part of the day ends. Early in the arc she learns
  // about NTR and leaves for 4–7 days; once the caught nights have happened she
  // gets jealous of the bull instead and starts the same scene herself.
  akiSuspectExpire: {
    when: { event: 'slot:change' },
    if: { flag: 'akiSuspect', fn: s => s.slot !== s.flags.akiSuspectSlot },
    do: [
      // Caught-arc jealousy: only play it when he is actually in the flat.
      // Otherwise keep the suspicion and retry on the next slot change.
      { if: { flag: 'akiNtrCaughtDone', map: 'home' }, run: s => {
        // Remove the physical trace too, or the same condom/clothes get
        // noticed again every slot and start the repeat forever.
        clearEvidence(s, s.flags.akiSuspectKind);
        s.flags.akiSuspect = false;
        s.flags.akiSuspectKind = null;
      } },
      { if: { flag: 'akiNtrCaughtDone', map: 'home' }, dialog: 'akiJealousEvidence' },
      { if: { flag: 'akiNtrCaughtDone', map: 'home' }, cutscene: 'akiNtrRepeat' },
      { if: { notFlag: 'akiNtrCaughtDone' }, run: s => {
        s.flags.akiKnowsNTR = true;
        s.flags.akiAwayUntil = s.day + 4 + Math.floor(Math.random() * 4);
        akiLeaves(s);
      } },
      { if: { notFlag: 'akiNtrCaughtDone' }, dialog: 'akiAccuse' },
      { if: { notFlag: 'akiNtrCaughtDone' }, character: 'aki', place: { map: 'akiFlat', location: 'bed' }, outfit: 'casual' },
      { if: { notFlag: 'akiNtrCaughtDone' }, notify: 'Aki takes her bag and leaves without saying goodbye.' },
      { if: { notFlag: 'akiNtrCaughtDone' }, log: 'Aki knows. She is gone for a while.' },
    ],
  },
  akiReturn: {
    when: [{ event: 'day:new' }, { event: 'game:loaded' }],
    if: { flag: 'akiKnowsNTR', fn: s => !!s.flags.akiAwayUntil && s.day > s.flags.akiAwayUntil },
    do: [
      { run: s => {
        s.flags.akiKnowsNTR = false;
        s.flags.akiAwayUntil = 0;
        s.flags.akiVisitDay = 0;
        s.flags.akiMovedIn = true;
      } },
      { notify: 'Aki texts: "Back in town. See you soon."' },
      { log: 'Aki is back. She doesn\'t mention the last visit.' },
    ],
  },

  // Quiet-date rule: Anna brings it up after Aki has visited at least once.
  akiQuietTalk: {
    when: [{ event: 'slot:change' }, { event: 'game:loaded' }],
    if: {
      flag: 'akiVisiting',
      map: 'home',
      is: 'datesOpen',
      notFlag: ['akiQuietUnlocked', 'dateActive', 'akiSuspect', 'akiBathing', 'akiNtrWatching'],
      slot: ['afternoon', 'evening'],
      fn: s => (s.flags.akiVisitCount || 0) >= 2 && s.flags.akiQuietTalkDay !== s.day,
    },
    queue: true,
    do: [
      { run: s => { s.flags.akiQuietTalkDay = s.day; } },
      { dialog: 'akiAnnaQuietTalk' },
    ],
  },

  // Bonus: she starts a load if the pile is waiting.
  akiLaundryHelp: {
    when: { event: 'slot:change' },
    if: {
      flag: ['akiVisiting', 'laundryPile'],
      notFlag: ['akiBathing', 'dateActive', 'akiNtrWatching'],
      fn: s => s.flags.akiLaundryDay !== s.day && Math.random() < 0.5,
    },
    do: [
      { run: s => {
        s.flags.laundryPile = false;
        s.flags.laundryPlayerJob = false;
        s.flags.laundryAskDone = false;
        s.flags.laundryMissed = false;
        s.flags.akiLaundryDay = s.day;
        s.flags.akiLaundryCount = (s.flags.akiLaundryCount || 0) + 1;
      } },
      { notify: 'The washing machine starts humming. Aki found the pile.' },
      { log: 'Aki started a load of laundry.' },
    ],
  },
};

// Aki arc: strictly sequential stages — arrival → quiet rule → joining the NTR.
const STORYLINES = {
  akiNtr: {
    title: 'Aki',
    start: 'akiArrive',
    priority: 3,
    stages: {
      akiArrive: {
        title: 'She moved in',
        log: 'Aki moved to town and started visiting the flat.',
        next: [{ if: { flag: 'akiQuietUnlocked' }, stage: 'akiQuiet' }],
      },
      akiQuiet: {
        title: 'The quiet rule',
        log: '{anna} drew the line: no dates while Aki is home.',
        next: [{ if: { flag: 'akiNtrActive' }, stage: 'akiNtr' }],
      },
      akiNtr: {
        title: 'She joins',
        log: 'Aki was caught watching, and agreed to join on one condition: you must never see her.',
        next: [
          { if: { flag: 'akiNtrCaughtDone' }, stage: 'akiArrangement' },
          { if: { flag: 'akiKnowsNTR' }, stage: 'akiGone' },
        ],
      },
      akiArrangement: {
        title: 'The arrangement',
        log: '{anna} and Aki share him now, as long as Aki never sees you watch.',
        next: [
          { if: { flag: 'akiDareUnlocked' }, stage: 'akiDares' },
          { if: { flag: 'akiKnowsNTR' }, stage: 'akiGone' },
        ],
      },
      akiDares: {
        title: 'His little tasks',
        log: 'The bull started sending Aki dares. She has to do them near you, where you can catch her.',
        next: [{ if: { flag: 'akiKnowsNTR' }, stage: 'akiGone' }],
      },
      akiGone: {
        title: 'Gone',
        log: 'Aki knows. She is gone for a while.',
        end: true,
      },
    },
  },
};

const TALK = {
  aki: [
    { if: { map: 'akiFlat' }, dialog: 'akiFlatChat', desc: 'At home, with her guard down.' },
    { if: { not: [{ flag: 'akiVisiting' }, { flag: 'akiBathing' }, { flag: 'dateActive' }, { flag: 'akiNtrWatching' }, { flag: 'akiQuietDateActive' }, { flag: 'akiSulk' }], notFlag: ['akiComeOver', 'akiAwayUntil'] },
      name: 'Come to my place tonight',
      desc: 'She looks at you like she already knew.',
      dialog: 'akiComeOver' },
    { if: { flag: 'akiSuspect' }, dialog: 'akiExcuse', desc: 'She is waiting for an answer.',
      name: 'Explain yourself to Aki' },
    { dialog: 'akiChat', desc: 'Your little sister, making herself at home.' },
  ],
};

const ALSO = {
  aki: [],
};

// ---------------------------------------------------------------------------
// Static content that is registered at activate time (it contains functions).
// ---------------------------------------------------------------------------

const BUY_COFFEE_PODS = {
  name: 'Buy coffee pods',
  desc: 'A box of pods. One more cup a day from the home machine.',
  cost: 0,
  money: 15,
  available: { fn: s => (s.flags.coffeeMachine || 0) >= 1 && (s.flags.coffeeMachine || 0) < 5 },
  run: s => {
    s.flags.coffeeMachine = Math.min(5, (s.flags.coffeeMachine || 0) + 1);
    return 'A box of pods. The machine will keep up with the flat now.';
  },
};

const PORN_MACROS = {
  porn1: { image: 'mod:sister.aki/img/macroscenes/porn1.png' },
  porn2: { image: 'mod:sister.aki/img/macroscenes/porn2.png' },
  porn3: { image: 'mod:sister.aki/img/macroscenes/porn3.png' },
  porn4: { image: 'mod:sister.aki/img/macroscenes/porn4.png' },
};

const AKI_SHOTS = {
  akiBathKeyhole: {
    name: 'Bathroom keyhole',
    hint: 'She left the door unlocked for a second. You took it.',
    image: 'mod:sister.aki/img/keyholes/aki_bath.png',
    caption: 'Aki in the shower. Through the keyhole.',
    available: { flag: 'akiBathing', notFlag: 'akiBathMast', at: 'home.bathDoor' },
  },
  akiBathMastKeyhole: {
    name: 'Bathroom keyhole',
    hint: 'The water stopped. She didn\'t come out.',
    image: 'mod:sister.aki/img/keyholes/aki_bath_mast.png',
    caption: 'Aki in the bathroom. She thinks the door is locked.',
    available: { flag: ['akiBathing', 'akiBathMast'], fn: s => (s.flags.akiBathMastFrame || 1) === 1, at: 'home.bathDoor' },
  },
  akiBathMastKeyhole2: {
    name: 'Bathroom keyhole',
    hint: 'The water stopped. She didn\'t come out.',
    image: 'mod:sister.aki/img/keyholes/aki_bath_mast_2.png',
    caption: 'Aki in the bathroom. She thinks the door is locked.',
    available: { flag: ['akiBathing', 'akiBathMast'], fn: s => (s.flags.akiBathMastFrame || 1) === 2, at: 'home.bathDoor' },
  },
  akiBathMastKeyhole3: {
    name: 'Bathroom keyhole',
    hint: 'The water stopped. She didn\'t come out.',
    image: 'mod:sister.aki/img/keyholes/aki_bath_mast_3.png',
    caption: 'Aki in the bathroom. She thinks the door is locked.',
    available: { flag: ['akiBathing', 'akiBathMast'], fn: s => (s.flags.akiBathMastFrame || 1) === 3, at: 'home.bathDoor' },
  },
  akiNtrKeyhole1: {
    name: 'Bedroom keyhole',
    hint: 'The door is shut. The keyhole is not.',
    image: 'mod:sister.aki/img/keyholes/aki_ntr_keyhole_1.png',
    caption: 'Aki and the bull. Through the bedroom keyhole.',
    available: { flag: 'akiNtrWatching', at: 'home.bedroomDoor' },
  },
  akiNtrKeyhole2: {
    name: 'Bedroom keyhole',
    hint: 'She changed position. Don\'t blink.',
    image: 'mod:sister.aki/img/keyholes/aki_ntr_keyhole_2.png',
    caption: 'Aki on all fours for him. Through the bedroom keyhole.',
    available: { flag: ['akiNtrWatching', 'akiNtrFrame2'], at: 'home.bedroomDoor' },
  },
};

const AKI_MAST_FRAMES = [
  { image: 'mod:sister.aki/img/keyholes/aki_bath_mast.png', shot: 'akiBathMastKeyhole' },
  { image: 'mod:sister.aki/img/keyholes/aki_bath_mast_2.png', shot: 'akiBathMastKeyhole2' },
  { image: 'mod:sister.aki/img/keyholes/aki_bath_mast_3.png', shot: 'akiBathMastKeyhole3' },
];
const akiMastFrame = s => AKI_MAST_FRAMES[Math.min(2, Math.max(0, (s.flags.akiBathMastFrame || 1) - 1))];

const AKI_KEYHOLES = {
  akiBath: {
    name: 'The bathroom door',
    hint: 'Steam under the door. She has no idea you are there.',
    image: s => (s.flags.akiBathMast ? akiMastFrame(s).image : 'mod:sister.aki/img/keyholes/aki_bath.png'),
    shot: s => (s.flags.akiBathMast ? akiMastFrame(s).shot : 'akiBathKeyhole'),
    catchable: true,
    riskPerSec: 0.05,
    photoRisk: 0.4,
    catchAt: 0.5,
  },
  akiNtrBedroom: {
    name: 'The bedroom door',
    hint: 'You were told to leave. The keyhole is still there.',
    image: s => ((s.flags.akiNtrFrame || 1) >= 2
      ? 'mod:sister.aki/img/keyholes/aki_ntr_keyhole_2.png'
      : 'mod:sister.aki/img/keyholes/aki_ntr_keyhole_1.png'),
    shot: s => ((s.flags.akiNtrFrame || 1) >= 2 ? 'akiNtrKeyhole2' : 'akiNtrKeyhole1'),
    catchable: false,
  },
};

// ---------------------------------------------------------------------------
// Base-game patches (live registries; shallow patch keeps the base fields).
// ---------------------------------------------------------------------------

function patchHome(api) {
  const home = api.content.get('maps', 'home');
  const L = home.locations;

  // A used condom can be scraped for a sample.
  const bedActions = L.bed.actions;
  L.bed.actions = s => {
    const list = bedActions(s);
    if ((s.flags.bedStained || s.flags.usedCondom) && !list.includes('collectBullSperm')) {
      const i = list.indexOf('cleanBedroom');
      list.splice(i >= 0 ? i + 1 : list.length, 0, 'collectBullSperm');
    }
    return list;
  };

  // Coffee from the home machine: a cup for Anna, or for Aki while she visits.
  const kitchenActions = L.kitchen.actions;
  L.kitchen.actions = s => {
    const list = kitchenActions(s);
    if ((s.flags.coffeeMachine || 0) >= 1) {
      const add = ['brewForAnna', ...(s.flags.akiVisiting ? ['brewForAki'] : [])]
        .filter(id => !list.includes(id));
      if (add.length) list.splice(Math.max(0, list.indexOf('brewCoffee') + 1), 0, ...add);
    }
    return list;
  };

  // Aki asleep on the sofa, or not quite asleep.
  const sofaDesc = L.sofa.desc;
  L.sofa.desc = s => {
    const base = sofaDesc ? sofaDesc(s) : undefined;
    const bits = [];
    if (s.flags.akiVisiting && s.flags.akiStayNight) bits.push('Aki is asleep under a blanket, one arm off the cushion.');
    if (s.flags.akiCouchMast) bits.push('Aki is under the blanket. The blanket is moving.');
    return [base, ...bits].filter(Boolean).join(' ') || undefined;
  };
  const sofaActions = L.sofa.actions;
  L.sofa.actions = s => {
    const list = sofaActions(s);
    if (s.flags.akiCouchMast && !s.flags.akiCouchPeeked && !list.includes('peekAkiCouch')) {
      const at = Math.max(0, list.indexOf('propose') + 1);
      list.splice(at, 0, 'peekAkiCouch');
    }
    return list;
  };

  // The study wall: visible during dates and while Aki is being had. No
  // "Jerk off" button there any more - the caught night hangs on watchPorn.
  L.keyhole.visible = s => !!((s.flags.dateActive && !s.flags.sneaking) || s.flags.akiNtrWatching);
  L.keyhole.actions = s => (s.flags.akiNtrWatching ? ['peek'] : ['peek', 'wankAtWall']);

  L.bedroomDoor.desc = s => (s.flags.akiNtrWatching
    ? 'Shut in your face. The keyhole is right there. She told you not to.'
    : 'Closed. A keyhole. Light moves on the other side.');
  L.bedroomDoor.visible = s => !!((s.flags.dateActive && s.flags.sneaking && !s.flags.beachDate) || s.flags.akiNtrWatching);
  L.bedroomDoor.actions = s => (s.flags.akiNtrWatching ? ['lookKeyholeAkiNtr'] : ['lookKeyholeDate']);

  L.bathDoor.desc = s => (s.flags.akiBathing
    ? 'Locked from the inside. Water running. A keyhole at eye height.'
    : 'Locked. Water running. A keyhole at eye height.');
  L.bathDoor.visible = s => !!((s.flags.annaBathing && (s.flags.eagerDates || 0) >= 2) || s.flags.akiBathing);
  L.bathDoor.actions = s => (s.flags.akiBathing ? ['lookKeyholeAkiBath'] : ['lookKeyholeBath']);

  // Her phone, left outside the bathroom while she showers.
  L.akiPhone = {
    name: 'A phone',
    desc: 'Aki\'s phone, face down on the floor. She left it outside the bathroom.',
    x: 520, y: 308, w: 24, h: 14,
    visible: s => !!s.flags.akiBathing && !s.flags.akiBloomUnlocked,
    svg: () => '<g class="phone"><rect class="screen" x="520" y="308" width="24" height="14" rx="3"/><circle cx="532" cy="315" r="1.4"/></g>',
    actions: ['takeAkiPhone'],
  };

  L.bathtub.desc = s => (s.flags.akiBathing
    ? 'Occupied. The door is locked from the inside.'
    : s.flags.annaBathing ? 'Occupied. The door is locked.' : undefined);
  L.bathtub.closed = s => !!(s.flags.annaBathing || s.flags.akiBathing);
  const tubActions = [].concat(L.bathtub.actions || []);
  L.bathtub.actions = tubActions.includes('collectSperm')
    ? tubActions : [...tubActions, 'collectSperm'];
}

function patchTown(api) {
  const town = api.content.get('maps', 'town');
  const house = '<rect class="stucco" x="430" y="40" width="90" height="60" rx="4"/>';
  town.locations.akiHome = {
    name: 'Aki\'s place',
    icon: 'home',
    desc: 'A rented flat above the shops. The door is never quite locked.',
    x: 430, y: 40, w: 90, h: 60,
    svg: house,
    map: 'akiFlat',
    visible: s => !!s.flags.akiMovedIn,
  };
  const shop = town.locations.shop;
  for (const id of ['buyCoffeePods', 'buyTubIceCream']) {
    if (!shop.actions.includes(id)) shop.actions.push(id);
  }
  const drugstore = town.locations.drugstore;
  if (drugstore && !drugstore.actions.includes('buyAphrodisiac')) drugstore.actions.push('buyAphrodisiac');
}

function patchBaseActions(api) {
  // Bathing is blocked while Aki is in the bathroom too.
  const bathe = api.content.get('actions', 'bathe');
  if (bathe) bathe.available = { notFlag: ['annaBathing', 'akiBathing'] };

  // Asking Anna out waits while Aki is home, unless the quiet rule is unlocked.
  const ask = api.content.get('actions', 'askDate');
  if (ask) {
    const baseAvail = ask.available || {};
    const baseFn = baseAvail.fn || (() => true);
    ask.available = {
      ...baseAvail,
      fn: s => baseFn(s) && !(s.flags.akiVisiting
        && (s.flags.akiBathing || s.flags.akiSuspect || s.flags.akiNtrWatching || !s.flags.akiQuietUnlocked)),
    };
    const baseDialog = ask.dialog;
    ask.dialog = s => (s.flags.akiVisiting && s.flags.akiQuietUnlocked
      ? 'akiAskQuietDate'
      : (typeof baseDialog === 'function' ? baseDialog(s) : baseDialog));
  }

  // Porn is always available (1.3.4 behaviour); watching it during the Aki act
  // marks that the player finished in the study (bonus humiliation).
  const porn = api.content.get('actions', 'watchPorn');
  if (porn) {
    delete porn.available;
    const baseRun = porn.run;
    porn.run = s => {
      if (s.flags.akiNtrWatching) s.flags.dateWanked = true;
      return baseRun(s);
    };
  }
}

// Anna's date asks stay quiet while Aki's act is running (1.3.4 gates).
function patchAkiGuards(api) {
  for (const id of ['girlFantasyOpen', 'maraDateOpen', 'homeDateAskOpen', 'restockAskOpen']) {
    const c = api.content.get('conditions', id);
    if (!c) continue;
    const list = [].concat(c.notFlag || []);
    if (!list.includes('akiNtrWatching')) c.notFlag = [...list, 'akiNtrWatching'];
  }
}

function installAkiSaveCleanup(api) {
  api.on('game:loaded', () => {
    const s = api.state;
    if (!s?.flags) return;
    for (const key of ['akiQuietDate', 'akiQuietDateActive', 'akiCouchPeekRequested']) {
      s.flags[key] = false;
    }
    const wasAkiDare = !!s.flags.akiDareActive;
    s.flags.akiDareActive = false;
    s.flags.akiDareAnnaCaught = false;
    s.flags.akiDareId = null;
    s.flags.akiDareOutcome = null;
    if (wasAkiDare && s.flags.akiVisiting && s.characters?.aki?.map === 'home') {
      Object.assign(s.characters.aki, { map: 'home', location: 'sofa', outfit: s.flags.akiTowelStay ? 'towel' : 'casual' });
      delete s.characters.aki.pos;
      delete s.characters.aki.walking;
      delete s.characters.aki.to;
    }
    const wasAkiAct = !!s.flags.akiNtrWatching;
    for (const key of ['akiNtrWatching', 'akiNtrWankCaught', 'akiNtrAgain', 'akiNtrDoorScene']) {
      s.flags[key] = false;
    }
    s.flags.akiNtrFrame = 0;
    s.flags.akiNtrFrame2 = false;
    s.flags.akiNtrPeeks = 0;
    if (wasAkiAct) {
      if (s.characters?.anna) {
        Object.assign(s.characters.anna, { map: 'home', location: 'sofa', outfit: 'casual' });
        delete s.characters.anna.pos;
        delete s.characters.anna.walking;
        delete s.characters.anna.to;
      }
      if (s.characters?.aki) {
        if (s.flags.akiVisiting) Object.assign(s.characters.aki, { map: 'home', location: 'desk', outfit: 'towel' });
        else Object.assign(s.characters.aki, { map: 'town', location: 'akiHome', outfit: 'casual' });
        delete s.characters.aki.pos;
        delete s.characters.aki.walking;
        delete s.characters.aki.to;
      }
    }
    s.routinesPaused = false;
    if (!s.flags.akiVisiting) {
      s.flags.akiCouchMast = false;
      if (s.flags.akiSuspect) {
        s.flags.akiSuspect = false;
        s.flags.akiSuspectKind = null;
      }
      if (s.characters?.aki && s.characters.aki.map === 'home') {
        Object.assign(s.characters.aki, { map: 'town', location: 'akiHome', outfit: 'casual' });
        delete s.characters.aki.pos;
      }
    }
  });
}

// ---- Bloom shows Aki's cycle ----------------------------------------------
// 1.4.3's Bloom only tracks Anna and phone apps are not content, so the mod
// rewrites the rendered Bloom screen (and adds the app icon when only Aki is
// tracked) directly. Markup mirrors 1.3.4 ui/phone.js renderCycle.

const BLOOM_CYCLE_LEN = 7;
const BLOOM_OVULATION = [3, 4];
const escBloom = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function annaBloomDay(s) {
  if (!s.flags?.ovulationApp) return null;
  const anchor = s.flags.cycleAnchor ?? s.day;
  return ((s.day - anchor) % BLOOM_CYCLE_LEN + BLOOM_CYCLE_LEN) % BLOOM_CYCLE_LEN;
}
function annaBloomOvulating(s) {
  if (s.flags?.pregnantShowing || s.flags?.hasBaby) return false;
  if (s.flags?.pregnant && s.flags?.pregnantTold) return false;
  const d = annaBloomDay(s);
  return d != null && BLOOM_OVULATION.includes(d);
}
function bloomStrip(len, ovDays, today) {
  return `<div class="cycle-strip" role="list" style="grid-template-columns:repeat(${len},1fr)">${Array.from({ length: len }, (_, i) => `
      <div class="cycle-day${ovDays.includes(i) ? ' ovulation' : ''}${i === today ? ' today' : ''}" role="listitem"
        title="${ovDays.includes(i) ? 'Fertile' : 'Day'} ${i + 1}${i === today ? ' · today' : ''}">
        <span class="num">${i + 1}</span>
        <span class="petal" aria-hidden="true"></span>
      </div>`).join('')}</div>
    <p class="cycle-legend"><span class="petal" aria-hidden="true"></span> Fertile days · ring is today</p>`;
}
function annaBloomName(s) {
  const n = s.profile?.anna;
  return (typeof n === 'string' && n.trim()) ? n.trim() : 'Anna';
}
function annaBloomHtml(s, day) {
  const who = escBloom(annaBloomName(s));
  if (s.flags.pregnant && s.flags.pregnantTold) {
    return `<div class="cycle-hero">
        <p class="cycle-kicker">${who}'s cycle</p>
        <p class="cycle-phase fertile">Expecting</p>
        <p class="cycle-note">Paused for now. Bloom can wait.</p>
      </div>`;
  }
  if (s.flags.hasBaby) {
    return `<div class="cycle-hero">
        <p class="cycle-kicker">${who}'s cycle</p>
        <p class="cycle-phase quiet">Postpartum</p>
        <p class="cycle-note">The app still opens. The days will come back.</p>
      </div>`;
  }
  const fertile = annaBloomOvulating(s);
  const phase = fertile
    ? { cls: 'fertile', label: 'Fertile days', note: 'Soft & warm. High chance.' }
    : day < 3
      ? { cls: 'rising', label: 'Easing in', note: 'Building toward her fertile days.' }
      : { cls: 'quiet', label: 'Winding down', note: 'Quieter days this cycle.' };
  return `<div class="cycle-hero">
      <p class="cycle-kicker">${who}'s cycle</p>
      <p class="cycle-day-num">Day <b>${day + 1}</b><span> / ${BLOOM_CYCLE_LEN}</span></p>
      <p class="cycle-phase ${phase.cls}">${phase.label}</p>
      <p class="cycle-note">${phase.note}</p>
    </div>
    ${bloomStrip(BLOOM_CYCLE_LEN, BLOOM_OVULATION, day)}`;
}
function akiBloomHtml(s, day) {
  const fertile = isAkiOvulating(s);
  const phase = fertile
    ? { cls: 'fertile', label: 'Fertile days', note: 'Flushed and restless. She thinks no one notices.' }
    : day < 3
      ? { cls: 'rising', label: 'Easing in', note: 'A little quieter than usual.' }
      : { cls: 'quiet', label: 'Winding down', note: 'Calmer days. For now.' };
  return `<div class="cycle-hero">
      <p class="cycle-kicker">Aki's cycle</p>
      <p class="cycle-day-num">Day <b>${day + 1}</b><span> / ${AKI_CYCLE_LEN}</span></p>
      <p class="cycle-phase ${phase.cls}">${phase.label}</p>
      <p class="cycle-note">${phase.note}</p>
    </div>
    ${bloomStrip(AKI_CYCLE_LEN, AKI_OVULATION_DAYS, day)}`;
}

const CYCLE_ICON_SVG = '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" /><path d="M12 2c2 2.5 2 5.5 0 8-2-2.5-2-5.5 0-8Z" /><path d="M12 14c2 2.5 2 5.5 0 8-2-2.5-2-5.5 0-8Z" /><path d="M2 12c2.5-2 5.5-2 8 0-2.5 2-5.5 2-8 0Z" /><path d="M14 12c2.5-2 5.5-2 8 0-2.5 2-5.5 2-8 0Z" /></svg>';
const CYCLE_SPLIT_CSS = '.cycle-split{flex-shrink:0;height:1px;margin:18px 20px 6px;background:linear-gradient(90deg,transparent 0%,color-mix(in srgb,var(--bloom) 40%,transparent) 22%,color-mix(in srgb,var(--bloom) 40%,transparent) 78%,transparent 100%);position:relative}.cycle-split::after{content:"";position:absolute;top:50%;left:50%;width:7px;height:7px;margin:-3.5px 0 0 -3.5px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--bloom);box-shadow:0 0 0 3px var(--bloom-wash)}.cycle-split + .cycle-hero{padding-top:12px}';

// The game's own phone.js, imported by URL so we get the same module instance
// the page uses — openPhone() then goes through the real set()/render path.
let phoneModule = null;
function openAkiBloomPhone() {
  if (typeof location === 'undefined' || !location.origin || location.origin === 'null') {
    return Promise.reject(new Error('no origin'));
  }
  if (!phoneModule) phoneModule = import(location.origin + '/js/phone.js');
  return phoneModule.then(m => m.openPhone('cycle'));
}

function installAkiBloomUi(api) {
  let lastSig = null;
  const signature = s => [
    s.day, s.flags?.ovulationApp, s.flags?.cycleAnchor, s.flags?.akiBloomUnlocked,
    s.flags?.akiCycleAnchor, s.flags?.pregnant, s.flags?.pregnantTold,
    s.flags?.pregnantShowing, s.flags?.hasBaby,
  ].join('|');

  const patch = () => {
    if (typeof document === 'undefined') return;
    const layer = document.querySelector('#phone-layer');
    if (!layer || layer.classList.contains('hidden')) { lastSig = null; return; }
    const s = api.state;
    if (!s?.flags) return;

    // Home screen: offer Bloom once Aki is tracked, even without Anna's app.
    const apps = layer.querySelector('.apps');
    if (apps && !apps.querySelector('[data-app="cycle"]') && hasAkiCycleApp(s)) {
      const btn = document.createElement('button');
      btn.className = 'app bloom';
      btn.dataset.app = 'cycle';
      btn.dataset.akiBloomIcon = '1';
      btn.innerHTML = `${CYCLE_ICON_SVG}<span>Bloom</span>`;
      if (isAkiOvulating(s) || annaBloomOvulating(s)) btn.insertAdjacentHTML('beforeend', '<b class="badge">1</b>');
      btn.addEventListener('click', () => { openAkiBloomPhone().catch(() => {}); });
      apps.appendChild(btn);
    }

    // Bloom screen: rewrite with both cycles (1.4.3 renders Anna only).
    if (s.phone?.open && s.phone.app === 'cycle') {
      const screen = layer.querySelector('.phone-screen');
      const sig = signature(s);
      if (screen && !(sig === lastSig && screen.querySelector('.aki-bloom-mark'))) {
        const parts = [];
        const ad = annaBloomDay(s);
        if (ad != null) parts.push(annaBloomHtml(s, ad));
        const kd = akiCycleDay(s);
        if (kd != null) parts.push(`<div class="cycle-split" aria-hidden="true"></div>${akiBloomHtml(s, kd)}`);
        screen.innerHTML = '<div class="aki-bloom-mark" hidden></div>'
          + (parts.length
            ? `<div class="cycle-app">${parts.join('')}</div>`
            : '<p class="empty">Nothing to track yet.</p>');
        lastSig = sig;
      }
    } else {
      lastSig = null;
    }
  };

  if (typeof document !== 'undefined' && !document.getElementById('aki-bloom-style')) {
    const style = document.createElement('style');
    style.id = 'aki-bloom-style';
    style.textContent = CYCLE_SPLIT_CSS;
    document.head.appendChild(style);
  }
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(patch).observe(document.documentElement, { childList: true, subtree: true });
  }
}

export function activate(api) {
  API = api;

  const reg = (kind, obj) => {
    for (const [id, def] of Object.entries(obj)) api.content.register(kind, id, def);
  };

  reg('conditions', CONDITIONS);
  reg('routines', ROUTINES);
  reg('chats', CHATS);
  reg('macroscenes', MACROSCENES);
  reg('actions', ACTIONS);
  reg('actions', { buyCoffeePods: BUY_COFFEE_PODS });
  reg('dialogs', DIALOGS);
  reg('cutscenes', CUTSCENES);
  reg('beats', BEATS);
  reg('storylines', STORYLINES);
  reg('talk', TALK);
  reg('also', ALSO);
  reg('macroscenes', PORN_MACROS);
  reg('macroscenes', {
    akiCaughtSpying: { image: 'mod:sister.aki/img/macroscenes/caught_spying.png', aspect: 562 / 800 },
  });
  reg('shots', AKI_SHOTS);
  reg('keyholes', AKI_KEYHOLES);

  // Aki's pin portrait needs a live blob URL for her avatar.
  api.content.patch('characters', 'aki', {
    portrait: () => headPortrait(
      api.assets.url('img/characters/aki/aki_avatar.png'),
      { x: 0.5, y: 0.25, h: 0.3 }, 1160 / 1552),
  });

  // The arc starts once she has moved to town (1.3.4 never auto-started it).
  STORYLINES.akiNtr.on = [
    { event: 'game:loaded', if: { flag: 'akiMovedIn' } },
    { event: 'slot:change', if: { flag: 'akiMovedIn' } },
  ];

  patchHome(api);
  patchTown(api);
  patchBaseActions(api);
  patchAkiGuards(api);
  installAkiSaveCleanup(api);
  installAkiBloomUi(api);
}
