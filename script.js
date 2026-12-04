const canvas = document.querySelector("#gameCanvas");
const context = canvas.getContext("2d");

canvas.width = 960;
canvas.height = 540;

const yellowHealthBar = document.querySelector("#yellowHealth");
const redHealthBar = document.querySelector("#redHealth");

const player = {
  x: 250,
  y: 430,
  facing: 1,
  speed: 260,
  velocityY: 0,
  onGround: true,
  rage: 100,
  ultimateCharging: false,
  ultimateCharge: 0,
  bobY: 0,
  action: "idle",
  actionTime: 0,
  guarding: false,
  health: 100,
  attack: null,
  hitStun: 0,
  blockStun: 0,
  knockback: 0,
  hitFlash: 0,
  poseTime: 0,
  walkAmount: 0,
  lean: 0,
  torsoY: 0,
  headTilt: 0,
  impactSquash: 0,
  landTime: 0,
  moving: false,
  knockdownTimer: 0,
  getupTimer: 0,
  comboStep: 0,
  comboTimer: 0,
  comboMeter: 0,
  bufferedAttack: null,
  pose: {
  torso: 0,
  head: 0,

  upperArmFront: 0,
  lowerArmFront: 0,

  upperArmBack: 0,
  lowerArmBack: 0,

  upperLegFront: 0,
  lowerLegFront: 0,

  upperLegBack: 0,
  lowerLegBack: 0
},

targetPose: {}
};

const cpu = {
  x: 720,
  y: 430,
  facing: -1,
  bobY: 0,
  health: 100,
  guarding: false,
  action: "idle",
  actionTime: 0,
  decisionTime: 0.8,
  guardTime: 0,
  attack: null,
  hitStun: 0,
  blockStun: 0,
  knockback: 0,
  hitFlash: 0,
  poseTime: 0,
  walkAmount: 0,
  lean: 0,
  torsoY: 0,
  headTilt: 0,
  impactSquash: 0,
  landTime: 0,
  moving: false,
  knockdownTimer: 0,
  getupTimer: 0,
  comboStep: 0,
  comboTimer: 0,
  comboMeter: 0,
  bufferedAttack: null,
  pose: {
  torso: 0,
  head: 0,

  upperArmFront: 0,
  lowerArmFront: 0,

  upperArmBack: 0,
  lowerArmBack: 0,

  upperLegFront: 0,
  lowerLegFront: 0,

  upperLegBack: 0,
  lowerLegBack: 0
},

targetPose: {}

};

const match = {
  round: 1,
  playerWins: 0,
  cpuWins: 0,
  timer: 60,
  phase: "intro",
  phaseTimer: 3,
  winner: "",
  message: ""
};

const matchStats = {
  playerHits: 0,
  cpuHits: 0,
  playerDamage: 0,
  cpuDamage: 0,
  bestPlayerCombo: 0,
  bestCpuCombo: 0
};

let hitStopTimer = 0;
let screenShake = 0;
let screenShakeStrength = 0;
let arenaFlash = 0;
let paused = false;
let soundMuted = false;
let highContrast = false;
let audioContext = null;
let lastCountdownCue = null;

const SETTINGS_KEY = "fightingArenaSettings";

try {
  const savedSettings = JSON.parse(
    localStorage.getItem(SETTINGS_KEY) || "{}"
  );

  soundMuted = savedSettings.soundMuted === true;
  highContrast = savedSettings.highContrast === true;
} catch (error) {
  // Invalid or unavailable storage uses defaults.
}

function saveSettings() {
  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ soundMuted, highContrast })
    );
  } catch (error) {
    // Storage is optional.
  }
}

function setSoundMuted(muted) {
  soundMuted = muted;
  saveSettings();
}

function setHighContrast(enabled) {
  highContrast = enabled;
  saveSettings();
}

const effects = [];

const combo = {
  owner: "",
  hits: 0,
  timer: 0,
  message: "",
  messageTimer: 0
};

const movementStick = document.querySelector("#movementStick");
const stickKnob = document.querySelector("#stickKnob");
const guardButton = document.querySelector("#guardButton");
const kickButton = document.querySelector("#kickButton");
const punchButton = document.querySelector("#punchButton");

const joystick = {
  pointerId: null,
  startX: 0,
  startY: 0,
  heldSince: null,
  x: 0,
  y: 0
};

const keysPressed = {};

const attackData = {
  punch: {
    windup: 0.09,
    active: 0.09,
    recovery: 0.22,
    range: 88,
    damage: 6,
    stun: 0.24,
    knockback: 105
  },
  kick: {
    windup: 0.18,
    active: 0.12,
    recovery: 0.34,
    range: 126,
    damage: 10,
    stun: 0.34,
    knockback: 155
  }
};

function unlockAudio() {
  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      return null;
    }

    if (!audioContext) {
      audioContext = new AudioContextClass();
    }

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    return audioContext;
  } catch (error) {
    return null;
  }
}

function playTone(frequency, duration, type, volume, slide) {
  if (soundMuted) {
    return;
  }

  const audio = unlockAudio();

  if (!audio) {
    return;
  }

  try {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, frequency + slide),
      now + duration
    );

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  } catch (error) {
    // Audio is optional.
  }
}

function playGameSound(name) {
  if (name === "hit") {
    playTone(150, 0.09, "triangle", 0.07, -80);
  } else if (name === "block") {
    playTone(420, 0.08, "square", 0.035, -150);
  } else if (name === "countdown") {
    playTone(520, 0.1, "sine", 0.045, 80);
  } else if (name === "fight") {
    playTone(660, 0.22, "triangle", 0.06, 220);
  } else if (name === "ko") {
    playTone(180, 0.45, "sawtooth", 0.07, -130);
  } else if (name === "victory") {
    playTone(440, 0.16, "triangle", 0.05, 180);

    window.setTimeout(function () {
      playTone(660, 0.22, "triangle", 0.05, 220);
    }, 140);
  }
}

function vibrate(pattern) {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

function togglePause() {
  if (match.phase === "results" || match.phase === "ko") {
    return;
  }

  paused = !paused;
  unlockAudio();
}

window.addEventListener("keydown", function (event) {
  if (
    event.key === "ArrowLeft" ||
    event.key === "ArrowRight" ||
    event.key === "ArrowUp" ||
    event.key === "ArrowDown" ||
    event.code === "Space"
  ) {
    event.preventDefault();
  }

  keysPressed[event.key] = true;

  if (event.repeat) {
    return;
  }

  unlockAudio();

  const key = event.key.toLowerCase();

  if (key === "escape" || event.code === "Space") {
    togglePause();
    return;
  }

  if (key === "r") {
    startMatch();
    paused = false;
    return;
  }

  if (key === "m") {
    setSoundMuted(!soundMuted);
    return;
  }

  if (key === "c") {
    setHighContrast(!highContrast);
    return;
  }

  if (key === "z" || key === "j") {
    startAttack(player, "punch");
  } else if (key === "x" || key === "k") {
    startAttack(player, "kick");
  }
});

window.addEventListener("keyup", function (event) {
  keysPressed[event.key] = false;
});

function pauseForFocusLoss() {
  keysPressed.ArrowLeft = false;
  keysPressed.ArrowRight = false;
  keysPressed.ArrowUp = false;
  keysPressed.ArrowDown = false;
  keysPressed[" "] = false;

  if (typeof resetJoystick === "function") {
    resetJoystick();
  }

  if (typeof stopPlayerGuard === "function") {
    stopPlayerGuard();
  }

  if (match.phase !== "results" && match.phase !== "ko") {
    paused = true;
  }
}

window.addEventListener("blur", pauseForFocusLoss);

document.addEventListener("visibilitychange", function () {
  if (document.hidden) {
    pauseForFocusLoss();
  }
});

function resetJoystick() {
  joystick.pointerId = null;
  joystick.heldSince = null;
  joystick.x = 0;
  joystick.y = 0;
  player.ultimateCharging = false;

  stickKnob.style.transform =
    "translate(-50%, -50%)";
  stickKnob.style.background =
    "#596477";
}

movementStick.addEventListener("pointerdown", function (event) {
  unlockAudio();
  movementStick.setPointerCapture(event.pointerId);

  joystick.pointerId = event.pointerId;
  joystick.startX = event.clientX;
  joystick.startY = event.clientY;
  joystick.heldSince = performance.now();

  stickKnob.style.background =
    "#7b899d";
});

movementStick.addEventListener("pointermove", function (event) {
  if (event.pointerId !== joystick.pointerId) {
    return;
  }

  const dx =
    event.clientX -
    joystick.startX;
  const dy =
    event.clientY -
    joystick.startY;

  const distance =
    Math.sqrt(dx * dx + dy * dy);
  const limit = 24;
  const scale =
    distance > limit
      ? limit / distance
      : 1;

  const knobX = dx * scale;
  const knobY = dy * scale;

  joystick.x = knobX / limit;
  joystick.y = knobY / limit;

  stickKnob.style.transform =
    "translate(calc(-50% + " +
    knobX +
    "px), calc(-50% + " +
    knobY +
    "px))";

  if (distance > 8) {
    player.ultimateCharging = false;
  }
});

movementStick.addEventListener("pointerup", resetJoystick);
movementStick.addEventListener("pointercancel", resetJoystick);

for (const element of [
  movementStick,
  guardButton,
  punchButton,
  kickButton,
  canvas
]) {
  element.addEventListener("contextmenu", function (event) {
    event.preventDefault();
  });
}

function updateFightUI() {
  yellowHealthBar.value =
    player.health;
  redHealthBar.value =
    cpu.health;
}

function createHitEffects(
  attacker,
  defender,
  blocked,
  critical,
  damage,
  finisher
) {
  const hitX =
    defender.x -
    attacker.facing * 18;
  const hitY =
    defender.y - 82;

  const sparkCount =
    blocked
      ? 4
      : finisher
        ? 18
        : critical
          ? 12
          : 7;

  for (let i = 0; i < sparkCount; i++) {
    const angle =
      Math.random() *
      Math.PI *
      2;

    const speed =
      35 +
      Math.random() *
        (
          finisher
            ? 145
            : critical
              ? 110
              : 65
        );

    effects.push({
      type: "spark",
      x: hitX,
      y: hitY,
      velocityX:
        Math.cos(angle) *
        speed,
      velocityY:
        Math.sin(angle) *
        speed,
      life:
        0.18 +
        Math.random() *
          0.12,
      maxLife: 0.3,
      size:
        finisher
          ? 5
          : critical
            ? 4
            : 3,
      color:
        blocked
          ? "#bcecff"
          : finisher ||
            critical
            ? "#fff2a1"
            : "#ffe7a3"
    });
  }

  effects.push({
    type: "damage",
    x: hitX,
    y: hitY - 20,
    velocityX:
      attacker.facing * 12,
    velocityY: -38,
    life: 0.75,
    maxLife: 0.75,
    text:
      blocked
        ? "BLOCK -" + damage
        : finisher
          ? "FINISHER -" + damage
          : "-" + damage,
    color:
      blocked
        ? "#bcecff"
        : finisher ||
          critical
          ? "#ffe27a"
          : "#ffffff",
    critical:
      critical ||
      finisher
  });

  screenShake =
    Math.max(
      screenShake,
      finisher
        ? 0.22
        : critical
          ? 0.18
          : blocked
            ? 0.07
            : 0.12
    );

  screenShakeStrength =
    Math.max(
      screenShakeStrength,
      finisher
        ? 13
        : critical
          ? 10
          : blocked
            ? 3
            : 6
    );

  arenaFlash =
    Math.max(
      arenaFlash,
      finisher
        ? 0.16
        : critical
          ? 0.12
          : blocked
            ? 0.035
            : 0.06
    );
}

function updateEffects(deltaTime) {
  for (
    let i =
      effects.length - 1;
    i >= 0;
    i--
  ) {
    const effect =
      effects[i];

    effect.life -=
      deltaTime;

    if (effect.life <= 0) {
      effects.splice(i, 1);
      continue;
    }

    effect.x +=
      effect.velocityX *
      deltaTime;
    effect.y +=
      effect.velocityY *
      deltaTime;

    if (
      effect.type ===
      "spark"
    ) {
      effect.velocityY +=
        140 *
        deltaTime;
      effect.velocityX *=
        0.97;
    }
  }

  screenShake =
    Math.max(
      0,
      screenShake -
        deltaTime
    );

  arenaFlash =
    Math.max(
      0,
      arenaFlash -
        deltaTime
    );

  if (
    screenShake === 0
  ) {
    screenShakeStrength =
      0;
  }

  if (combo.timer > 0) {
    combo.timer =
      Math.max(
        0,
        combo.timer -
          deltaTime
      );

    if (combo.timer === 0) {
      combo.hits = 0;
      combo.owner = "";
    }
  }

  if (
    combo.messageTimer > 0
  ) {
    combo.messageTimer =
      Math.max(
        0,
        combo.messageTimer -
          deltaTime
      );
  }
}

function drawEffects() {
  for (
    const effect
    of effects
  ) {
    const alpha =
      Math.max(
        0,
        effect.life /
          effect.maxLife
      );

    context.globalAlpha =
      alpha;

    if (
      effect.type ===
      "spark"
    ) {
      context.fillStyle =
        effect.color;
      context.beginPath();
      context.arc(
        effect.x,
        effect.y,
        effect.size,
        0,
        Math.PI * 2
      );
      context.fill();
    } else {
      context.textAlign =
        "center";
      context.font =
        effect.critical
          ? "bold 23px sans-serif"
          : "bold 18px sans-serif";
      context.lineWidth = 3;
      context.strokeStyle =
        "rgba(0, 0, 0, 0.8)";
      context.fillStyle =
        effect.color;
      context.strokeText(
        effect.text,
        effect.x,
        effect.y
      );
      context.fillText(
        effect.text,
        effect.x,
        effect.y
      );
    }
  }

  context.globalAlpha =
    1;

  if (arenaFlash > 0) {
    context.fillStyle =
      "rgba(255, 255, 255, " +
      Math.min(
        0.35,
        arenaFlash * 2
      ) +
      ")";

    context.fillRect(
      -20,
      -20,
      canvas.width + 40,
      canvas.height + 40
    );
  }
}

const poses = {
  idle: {
    torso: 0,
    head: 0,

    upperArmFront: 15,
    lowerArmFront: 20,

    upperArmBack: -15,
    lowerArmBack: -20,

    upperLegFront: 10,
    lowerLegFront: -10,

    upperLegBack: -10,
    lowerLegBack: 10
  },

  guard: {
    torso: 8,
    head: -4,

    upperArmFront: -75,
    lowerArmFront: -40,

    upperArmBack: -60,
    lowerArmBack: -25,

    upperLegFront: 5,
    lowerLegFront: 0,

    upperLegBack: -5,
    lowerLegBack: 0
  },

  hit: {
    torso: -12,
    head: -10,

    upperArmFront: -35,
    lowerArmFront: 15,

    upperArmBack: 15,
    lowerArmBack: 10,

    upperLegFront: -5,
    lowerLegFront: 10,

    upperLegBack: 10,
    lowerLegBack: 0
  }
};

function drawFighter(fighter, color) {
  const action =
    fighter.action ||
    "idle";

  let progress = 0;

  if (fighter.attack) {
    progress =
      fighter.attack.elapsed /
      fighter.attack.duration;
  }

  let attackMotion = 0;

if (progress < 0.35) {

  attackMotion =
   -(progress / 0.35);

} else {

  attackMotion =
   (progress - 0.35) / 0.65;
}

  const breathing =
    Math.sin(
      fighter.poseTime *
        2.4
    ) * 2;

  const weightShift =
    Math.sin(
      fighter.poseTime *
        1.7
    ) * 5;

    const shoulderBounce =

 Math.sin(

 fighter.poseTime *

 2.2

 ) * 2;



  const drawColor =
    fighter.hitFlash > 0
      ? "#ffffff"
      : color;

  let walkAmount = 0;

if (
 fighter.moving &&
 fighter.onGround !== false
) {

 walkAmount =
  Math.sin(
   fighter.poseTime * 8
  );

 fighter.targetPose.upperLegFront =
  walkAmount * 32;

 fighter.targetPose.upperLegBack =
  -walkAmount * 32;

 fighter.targetPose.upperArmFront =
  -walkAmount * 22;

 fighter.targetPose.upperArmBack =
  walkAmount * 22;
}

const hipRotation =

 walkAmount * 0.08;

  let frontFootX = 28;
  let frontFootY = -2;

  context.save();
  context.translate(

 fighter.x,

 fighter.y +

 fighter.bobY +

 fighter.torsoY +

 weightShift * 0.15

 );

  context.scale(
    fighter.facing,
    1
  );

  context.lineCap =
    "round";
  context.lineJoin =
    "round";

  if (
    action ===
    "knockdown"
  ) {
    context.rotate(-0.9);
  } else if (
    action ===
    "getup"
  ) {
    const getupProgress =
      1 -
      fighter.getupTimer /
        0.45;

    context.rotate(
      -0.9 *
        (
          1 -
          getupProgress
        )
    );
  } else if (
    action ===
    "victory"
  ) {
    context.rotate(
      Math.sin(
        fighter.poseTime *
          2
      ) *
        0.035
    );
  }

  let torsoRotate =
 (weightShift * 0.04) +
 (fighter.pose.torso * Math.PI / 180);

if (

 action ===

 "punch"

) {

 if (progress < 0.35) {

  torsoRotate -= 0.25;

 } else {

  torsoRotate +=
  attackMotion * 0.28;

 }

} else if (

 action ===

 "kick"

) {

 torsoRotate -=
 attackMotion * 0.08;

} else if (

 action ===

 "hit"

) {

 torsoRotate -=
 0.16;

} else if (

 action ===

 "block"

) {

 torsoRotate +=
 0.05;

} else if (

 action ===

 "victory"

) {

 torsoRotate =
 -0.07;

}

context.rotate(

 torsoRotate + hipRotation

);

  // Back leg
  let backKneeX =
-20 +
fighter.pose.upperLegBack * 0.35;

  let backFootX = -27;

  if (walkAmount) {
    backKneeX =
      -24 -
      walkAmount *
        7;
    backFootX =
      -30 -
      walkAmount *
        13;
  }

  context.strokeStyle =
    drawColor;
  context.lineWidth =
    16;

  context.beginPath();
  context.moveTo(
    -7,
    -43
  );
  context.lineTo(
    backKneeX,
    -23
  );
  context.lineTo(
    backFootX,
    -2
  );
  context.stroke();

  // Front leg
  const frontKneeX =

 (

  walkAmount

  ? 20 +

  walkAmount * 7

  : 18

 )

 +

 fighter.pose.upperLegFront * 0.35;

  if (walkAmount) {
    frontFootX =
      31 +
      walkAmount *
        13;
  }

  context.beginPath();
  context.moveTo(
    7,
    -43
  );

  if (
    action ===
    "kick"
  ) {
    context.lineTo(
      20 +
        attackMotion *
          14,
      -31 -
        attackMotion *
          10
    );

    context.lineTo(
      42 +
        attackMotion *
          34,
      -21 -
        attackMotion *
          11
    );

    frontFootX =
      48 +
      attackMotion *
        34;

    frontFootY =
      -21 -
      attackMotion *
        11;
  } else if (
    action ===
      "guard" ||
    action ===
      "block"
  ) {
    const guardLift =
      8 +
      Math.sin(
        fighter.poseTime *
          2
      ) * 2;

    context.lineTo(
      22,
      -29
    );
    context.lineTo(
      15,
      -guardLift
    );

    frontFootX =
      18;
    frontFootY =
      -guardLift;
  } else if (
    walkAmount
  ) {
    context.lineTo(
      frontKneeX,
      -23
    );
    context.lineTo(
      frontFootX,
      -2
    );
  } else {
    context.lineTo(
      frontKneeX,
      -23 -
        weightShift
    );
    context.lineTo(
      frontFootX,
      -2
    );
  }

  context.stroke();

  // Feet
  context.fillStyle =
    drawColor;

  context.beginPath();
  context.ellipse(
    backFootX,
    -2,
    12,
    5,
    0,
    0,
    Math.PI * 2
  );
  context.fill();

  context.beginPath();
  context.ellipse(
    frontFootX,
    frontFootY,
    12,
    5,
    0,
    0,
    Math.PI * 2
  );
  context.fill();

  // Torso
  context.fillStyle =
    drawColor;

  context.beginPath();
  context.moveTo(

 -15,

 -82 - breathing * 0.6

);
  context.quadraticCurveTo(
    -17,
    -61,
    -13,
    -42
  );
  context.lineTo(
    20,
    -44
  );
  context.quadraticCurveTo(

 16,

 -65,

 10,

 -86 - breathing * 0.6

);
  context.closePath();
  context.fill();

  // Head
  context.save();
  context.translate(
    4,
    -98
  );

  context.rotate(

 (weightShift * 0.025) +

 fighter.headTilt +

 (fighter.pose.head * Math.PI / 180)

);

  context.fillStyle =
    fighter.hitFlash >
    0
      ? "#ffffff"
      : "#e8b48e";

  context.fillRect(
    -5,
    11,
    10,
    9
  );

  context.beginPath();
  context.ellipse(
    0,
    0,
    14,
    17,
    0,
    0,
    Math.PI * 2
  );
  context.fill();

  context.beginPath();
  context.moveTo(
    11,
    -3
  );
  context.lineTo(
    19,
    2
  );
  context.lineTo(
    11,
    5
  );
  context.closePath();
  context.fill();

  context.fillStyle =
    drawColor;

  context.beginPath();
  context.moveTo(
    -14,
    -6
  );
  context.quadraticCurveTo(
    -3,
    -20,
    11,
    -8
  );
  context.lineTo(
    13,
    -5
  );
  context.lineTo(
    -13,
    -5
  );
  context.closePath();
  context.fill();

  const blink =
    Math.sin(
      fighter.poseTime *
        0.55
    ) >
    0.985;

  context.strokeStyle =
    "#20242d";
  context.lineWidth =
    blink
      ? 2
      : 1;
  context.beginPath();

  if (blink) {
    context.moveTo(
      7,
      0
    );
    context.lineTo(
      12,
      0
    );
  } else {
    context.arc(
      9,
      -1,
      1.5,
      0,
      Math.PI *
        2
    );
  }

  context.stroke();
  context.restore();

  // Back arm
  context.strokeStyle =
    drawColor;
  context.lineWidth =
    13;
  context.beginPath();
  context.moveTo(

 -8,

 -70 + shoulderBounce

);

  if (
    action ===
    "victory"
  ) {
    context.lineTo(
      -20,
      -86
    );
    context.lineTo(
      -25,
      -108
    );
  } else {

 context.lineTo(
  -21 + fighter.pose.upperArmBack * 0.15,
  -78 + breathing - fighter.pose.upperArmBack * 0.08
 );

 context.lineTo(
  -16 + fighter.pose.upperArmBack * 0.22,
  -91 - fighter.pose.upperArmBack * 0.12
 );

}

  context.stroke();

  context.fillStyle =
    drawColor;
  context.beginPath();

  context.ellipse(
    action ===
    "victory"
      ? -25
      : -16,
    action ===
    "victory"
      ? -111
      : -94,
    8,
    7,
    0,
    0,
    Math.PI *
      2
  );

  context.fill();

  // Front arm
  context.strokeStyle =
    drawColor;
  context.lineWidth =
    13;
  context.beginPath();
  context.moveTo(

 8,

 -71 + shoulderBounce

);


  let fistX =
16 +
fighter.pose.upperArmFront * 0.18;

let fistY =
-94 -
fighter.pose.upperArmFront * 0.08;

  if (

 action ===

 "punch"

 ) {

 if (progress < 0.35) {

  fistX = 10;

  fistY = -96;

  context.quadraticCurveTo(

   5,

   -88,

   fistX,

   fistY

  );

 } else {

  fistX =
   30 +
   attackMotion * 48;

  fistY = -76;

  context.quadraticCurveTo(

   30,

   -86,

   fistX,

   fistY

  );

 }

 } else if (

 action ===

 "guard" ||

 action ===

 "block"

 ) {

 fistX = 10;

 fistY = -103;

 context.quadraticCurveTo(

  20,

  -98,

  fistX,

  fistY

 );

    context.quadraticCurveTo(
      20,
      -98,
      fistX,
      fistY
    );
  } else if (
    action ===
      "hit" ||
    action ===
      "knockdown"
  ) {
    fistX = 4;
    fistY = -82;

    context.quadraticCurveTo(
      7,
      -72,
      fistX,
      fistY
    );
  } else if (
    action ===
    "victory"
  ) {
    fistX = 23;
    fistY =
      -120 +
      Math.sin(
        fighter.poseTime *
          3
      ) *
        3;

    context.quadraticCurveTo(
      28,
      -94,
      fistX,
      fistY
    );
  } else {
    fistY =
      -94 +
      breathing;

    context.quadraticCurveTo(
      22,
      -82 +
        breathing,
      fistX,
      fistY
    );
  }

  context.stroke();

  context.fillStyle =
    fighter.hitFlash >
    0
      ? "#ffffff"
      : "#f1bc9b";

  context.beginPath();
  context.ellipse(
    fistX,
    fistY,
    10,
    9,
    0,
    0,
    Math.PI *
      2
  );
  context.fill();

  context.fillStyle =
    drawColor;

  context.beginPath();
  context.ellipse(
    fistX - 1,
    fistY - 1,
    7,
    6,
    0,
    0,
    Math.PI *
      2
  );
  context.fill();

  context.restore();
}

function drawComboMeter(
  x,
  y,
  label,
  amount,
  color
) {
  const width = 170;
  const height = 10;

  context.save();
  context.textAlign =
    "left";
  context.font =
    "bold 12px sans-serif";
  context.fillStyle =
    "#ffffff";
  context.fillText(
    label,
    x,
    y - 5
  );

  context.fillStyle =
    "rgba(0, 0, 0, 0.65)";
  context.fillRect(
    x,
    y,
    width,
    height
  );

  context.fillStyle =
    color;
  context.fillRect(
    x,
    y,
    width *
      (
        amount /
        100
      ),
    height
  );

  context.strokeStyle =
    "rgba(255, 255, 255, 0.7)";
  context.lineWidth =
    1;
  context.strokeRect(
    x,
    y,
    width,
    height
  );

  context.restore();
}

function drawControlButtons() {
  const buttons = [
    {
      id: "pause",
      x: 596,
      width: 68,
      label:
        paused
          ? "RESUME"
          : "PAUSE"
    },
    {
      id: "sound",
      x: 670,
      width: 68,
      label:
        soundMuted
          ? "SOUND OFF"
          : "SOUND ON"
    },
    {
      id: "contrast",
      x: 744,
      width: 78,
      label:
        highContrast
          ? "CONTRAST+"
          : "CONTRAST"
    },
    {
      id: "restart",
      x: 828,
      width: 76,
      label:
        "RESTART"
    }
  ];

  context.save();
  context.textAlign =
    "center";
  context.font =
    "bold 10px sans-serif";

  for (
    const button
    of buttons
  ) {
    context.fillStyle =
      "rgba(0, 0, 0, 0.72)";
    context.fillRect(
      button.x,
      14,
      button.width,
      26
    );

    context.strokeStyle =
      "#aeb7c2";
    context.lineWidth =
      1;

    context.strokeRect(
      button.x,
      14,
      button.width,
      26
    );

    context.fillStyle =
      "#ffffff";

    context.fillText(
      button.label,
      button.x +
        button.width /
          2,
      31
    );
  }

  context.restore();
}

function drawControlLegend() {
  context.save();
  context.textAlign =
    "center";
  context.font =
    "12px sans-serif";
  context.fillStyle =
    highContrast
      ? "#ffffff"
      : "#d7dbe0";

  context.fillText(
    "Move: ← →   Jump: ↑   Punch: J / Z   Kick: K / X   " +
      "Pause: Esc / Space   Restart: R   Sound: M   Contrast: C",
    canvas.width /
      2,
    canvas.height -
      12
  );

  context.restore();
}

function drawPauseOverlay() {
  if (!paused) {
    return;
  }

  context.save();
  context.fillStyle =
    "rgba(0, 0, 0, 0.78)";
  context.fillRect(
    0,
    0,
    canvas.width,
    canvas.height
  );

  context.textAlign =
    "center";
  context.fillStyle =
    "#ffffff";
  context.font =
    "bold 48px sans-serif";

  context.fillText(
    "PAUSED",
    canvas.width /
      2,
    canvas.height /
      2 -
      18
  );

  context.font =
    "20px sans-serif";

  context.fillText(
    "Press Esc / Space or tap RESUME",
    canvas.width /
      2,
    canvas.height /
      2 +
      22
  );

  context.fillText(
    "Press R or tap RESTART",
    canvas.width /
      2,
    canvas.height /
      2 +
      54
  );

  context.restore();
}

function drawResultsPanel() {
  context.save();

  context.fillStyle =
    "rgba(0, 0, 0, 0.78)";
  context.fillRect(
    0,
    0,
    canvas.width,
    canvas.height
  );

  context.fillStyle =
    "#20242d";
  context.fillRect(
    250,
    95,
    460,
    350
  );

  context.strokeStyle =
    "#ffe27a";
  context.lineWidth =
    3;
  context.strokeRect(
    250,
    95,
    460,
    350
  );

  context.textAlign =
    "center";
  context.fillStyle =
    "#ffe27a";
  context.font =
    "bold 36px sans-serif";

  context.fillText(
    match.message,
    canvas.width /
      2,
    150
  );

  context.fillStyle =
    "#ffffff";
  context.font =
    "bold 20px sans-serif";

  context.fillText(
    "Final score: " +
      match.playerWins +
      " - " +
      match.cpuWins,
    canvas.width /
      2,
    198
  );

  context.font =
    "17px sans-serif";

  context.fillText(
    "Player hits: " +
      matchStats.playerHits +
      "     CPU hits: " +
      matchStats.cpuHits,
    canvas.width /
      2,
    244
  );

  context.fillText(
    "Damage dealt: " +
      matchStats.playerDamage +
      "     Damage taken: " +
      matchStats.cpuDamage,
    canvas.width /
      2,
    278
  );

  context.fillText(
    "Best combo: " +
      matchStats.bestPlayerCombo +
      "     CPU best: " +
      matchStats.bestCpuCombo,
    canvas.width /
      2,
    312
  );

  context.fillStyle =
    "#bfc5ce";
  context.font =
    "16px sans-serif";

  context.fillText(
    "Tap the arena to rematch",
    canvas.width /
      2,
    385
  );

  context.restore();
}

function drawMatchHUD() {
  context.save();

  context.textAlign =
    "center";
  context.fillStyle =
    "#ffffff";
  context.strokeStyle =
    "rgba(0, 0, 0, 0.8)";
  context.lineWidth =
    4;

  const timerText =
    Math.ceil(
      match.timer
    ).toString();

  context.font =
    "bold 28px sans-serif";

  context.strokeText(
    timerText,
    canvas.width /
      2,
    42
  );

  context.fillText(
    timerText,
    canvas.width /
      2,
    42
  );

  context.font =
    "bold 14px sans-serif";

  const roundsText =
    "ROUND " +
    match.round +
    "  ·  " +
    match.playerWins +
    " - " +
    match.cpuWins;

  context.strokeText(
    roundsText,
    canvas.width /
      2,
    64
  );

  context.fillText(
    roundsText,
    canvas.width /
      2,
    64
  );

  drawComboMeter(
    45,
    88,
    "PLAYER COMBO",
    player.comboMeter,
    "#2ba99f"
  );

  drawComboMeter(
    canvas.width -
      215,
    88,
    "CPU COMBO",
    cpu.comboMeter,
    "#af3636"
  );

  drawControlButtons();

  if (
    combo.hits >=
      2 &&
    combo.timer >
      0
  ) {
    context.font =
      "bold 24px sans-serif";

    const comboText =
      combo.hits +
      " HIT COMBO";

    context.strokeText(
      comboText,
      canvas.width /
        2,
      128
    );

    context.fillStyle =
      "#ffe27a";

    context.fillText(
      comboText,
      canvas.width /
        2,
      128
    );
  }

  if (
    combo.messageTimer >
      0 &&
    combo.message
  ) {
    context.font =
      "bold 20px sans-serif";

    context.strokeText(
      combo.message,
      canvas.width /
        2,
      154
    );

    context.fillStyle =
      "#fff2a1";

    context.fillText(
      combo.message,
      canvas.width /
        2,
      154
    );
  }

  if (
    match.phase ===
    "intro"
  ) {
    const count =
      Math.max(
        1,
        Math.ceil(
          match.phaseTimer
        )
      );

    const text =
      count > 1
        ? String(count)
        : "FIGHT!";

    context.font =
      "bold 54px sans-serif";

    context.strokeText(
      text,
      canvas.width /
        2,
      canvas.height /
        2
    );

    context.fillText(
      text,
      canvas.width /
        2,
      canvas.height /
        2
    );
  } else if (
    match.phase ===
    "ko"
  ) {
    context.font =
      "bold 58px sans-serif";
    context.strokeStyle =
      "rgba(0, 0, 0, 0.85)";
    context.lineWidth =
      7;

    context.strokeText(
      "K.O.!",
      canvas.width /
        2,
      canvas.height /
        2
    );

    context.fillStyle =
      "#ffe27a";

    context.fillText(
      "K.O.!",
      canvas.width /
        2,
      canvas.height /
        2
    );
  } else if (
    match.phase ===
    "roundEnd"
  ) {
    context.font =
      "bold 38px sans-serif";

    context.strokeText(
      match.message,
      canvas.width /
        2,
      canvas.height /
        2
    );

    context.fillText(
      match.message,
      canvas.width /
        2,
      canvas.height /
        2
    );
  } else if (
    match.phase ===
    "results"
  ) {
    drawResultsPanel();
  }

  context.restore();
}

function drawArena() {
  let shakeX = 0;
  let shakeY = 0;

  if (
    screenShake >
    0
  ) {
    const shakeFade =
      Math.min(
        1,
        screenShake /
          0.22
      );

    shakeX =
      (
        Math.random() -
        0.5
      ) *
      screenShakeStrength *
      2 *
      shakeFade;

    shakeY =
      (
        Math.random() -
        0.5
      ) *
      screenShakeStrength *
      shakeFade;
  }

  context.save();

  context.translate(
    shakeX,
    shakeY
  );

  if (
    highContrast
  ) {
    context.filter =
      "contrast(1.25) saturate(1.15)";
  }

  context.clearRect(
    -20,
    -20,
    canvas.width +
      40,
    canvas.height +
      40
  );

  // Night sky
  const sky =
    context.createLinearGradient(
      0,
      0,
      0,
      430
    );

  sky.addColorStop(
    0,
    "#111827"
  );
  sky.addColorStop(
    0.55,
    "#26364b"
  );
  sky.addColorStop(
    1,
    "#586274"
  );

  context.fillStyle =
    sky;

  context.fillRect(
    -20,
    -20,
    canvas.width +
      40,
    450
  );

  // Skyline
  context.fillStyle =
    "#1a2433";

  const buildings = [
    [0, 218, 74, 212],
    [64, 176, 88, 254],
    [140, 205, 62, 225],
    [195, 146, 104, 284],
    [288, 193, 72, 237],
    [352, 166, 96, 264],
    [438, 215, 72, 215],
    [503, 153, 94, 277],
    [590, 190, 80, 240],
    [662, 132, 98, 298],
    [752, 184, 70, 246],
    [814, 150, 88, 280],
    [894, 206, 66, 224]
  ];

  for (
    const [
      buildingX,
      buildingY,
      buildingWidth,
      buildingHeight
    ]
    of buildings
  ) {
    context.fillRect(
      buildingX,
      buildingY,
      buildingWidth,
      buildingHeight
    );

    context.fillStyle =
      "rgba(255, 215, 130, 0.28)";

    for (
      let windowX =
        buildingX +
        12;
      windowX <
        buildingX +
        buildingWidth -
        8;
      windowX +=
        22
    ) {
      for (
        let windowY =
          buildingY +
          18;
        windowY <
          410;
        windowY +=
          28
      ) {
        if (
          (
            windowX +
            windowY
          ) %
          3 !==
          0
        ) {
          context.fillRect(
            windowX,
            windowY,
            6,
            9
          );
        }
      }
    }

    context.fillStyle =
      "#1a2433";
  }

  // Stadium structure
  context.fillStyle =
    "#303a49";
  context.fillRect(
    0,
    274,
    canvas.width,
    156
  );

  context.fillStyle =
    "#455164";
  context.fillRect(
    0,
    274,
    canvas.width,
    13
  );

  context.fillStyle =
    "#222b38";
  context.fillRect(
    0,
    287,
    canvas.width,
    8
  );

  // Stadium light beams
  context.save();
  context.globalAlpha =
    0.13;
  context.fillStyle =
    "#d8efff";

  context.beginPath();
  context.moveTo(
    130,
    92
  );
  context.lineTo(
    25,
    430
  );
  context.lineTo(
    340,
    430
  );
  context.closePath();
  context.fill();

  context.beginPath();
  context.moveTo(
    830,
    92
  );
  context.lineTo(
    620,
    430
  );
  context.lineTo(
    940,
    430
  );
  context.closePath();
  context.fill();

  context.restore();

  // Floodlights
  for (
    const lightX
    of [
      130,
      830
    ]
  ) {
    context.fillStyle =
      "#111923";

    context.fillRect(
      lightX -
        40,
      75,
      80,
      15
    );

    context.fillStyle =
      "#e7f5ff";

    for (
      let i =
        0;
      i <
        5;
      i++
    ) {
      context.beginPath();
      context.arc(
        lightX -
          28 +
          i *
            14,
        83,
        4,
        0,
        Math.PI *
          2
      );
      context.fill();
    }
  }

  // Crowd silhouettes
  context.fillStyle =
    "#171f2b";

  for (
    let crowdX =
      0;
    crowdX <
      canvas.width;
    crowdX +=
      16
  ) {
    const headY =
      326 +
      Math.sin(
        crowdX *
          0.08
      ) *
        5;

    context.beginPath();
    context.arc(
      crowdX +
        7,
      headY,
      6,
      0,
      Math.PI *
        2
    );
    context.fill();

    context.fillRect(
      crowdX +
        1,
      headY +
        5,
      12,
      24
    );
  }

  // Arena wall
  context.fillStyle =
    "#111923";
  context.fillRect(
    0,
    354,
    canvas.width,
    76
  );

  context.fillStyle =
    "#697586";
  context.fillRect(
    0,
    354,
    canvas.width,
    5
  );

  context.fillStyle =
    "#d6a64b";
  context.fillRect(
    0,
    359,
    canvas.width,
    3
  );

  // Floor
  const floorY =
    430;

  const floorGradient =
    context.createLinearGradient(
      0,
      floorY,
      0,
      canvas.height
    );

  floorGradient.addColorStop(
    0,
    "#737b87"
  );
  floorGradient.addColorStop(
    1,
    "#353b45"
  );

  context.fillStyle =
    floorGradient;

  context.fillRect(
    0,
    floorY,
    canvas.width,
    canvas.height -
      floorY
  );

  context.fillStyle =
    "#c1c8d1";
  context.fillRect(
    0,
    floorY,
    canvas.width,
    7
  );

  context.strokeStyle =
    "rgba(20, 25, 32, 0.38)";
  context.lineWidth =
    2;

  for (
    let floorX =
      -300;
    floorX <
      canvas.width +
        300;
    floorX +=
      120
  ) {
    context.beginPath();
    context.moveTo(
      canvas.width /
        2,
      floorY +
        7
    );
    context.lineTo(
      floorX,
      canvas.height
    );
    context.stroke();
  }

  for (
    let floorLineY =
      floorY +
      38;
    floorLineY <
      canvas.height;
    floorLineY +=
      34
  ) {
    context.beginPath();
    context.moveTo(
      0,
      floorLineY
    );
    context.lineTo(
      canvas.width,
      floorLineY
    );
    context.stroke();
  }

  drawFighter(
    player,
    "#2ba99f"
  );
  drawFighter(
    cpu,
    "#af3636"
  );
  drawEffects();
  drawMatchHUD();
  drawControlLegend();
  drawPauseOverlay();

  context.restore();
}

function canAct(fighter) {
  return (
    match.phase ===
      "fighting" &&
    !paused &&
    !fighter.attack &&
    fighter.hitStun <=
      0 &&
    fighter.blockStun <=
      0 &&
    fighter.knockdownTimer <=
      0 &&
    fighter.getupTimer <=
      0
  );
}

function startAttack(
  fighter,
  action
) {
  if (
    match.phase !==
      "fighting" ||
    paused
  ) {
    return;
  }

  if (
    fighter.attack
  ) {
    const currentAttack =
      fighter.attack;

    const recoveryStart =
      currentAttack.profile.windup +
      currentAttack.profile.active;

    if (
      currentAttack.elapsed >=
        recoveryStart &&
      currentAttack.elapsed <
        currentAttack.duration
    ) {
      fighter.bufferedAttack =
        action;
    }

    return;
  }

  if (
    !canAct(
      fighter
    )
  ) {
    return;
  }

  if (
    fighter.comboTimer <=
    0
  ) {
    fighter.comboStep =
      0;
  }

  fighter.comboStep =
    (
      fighter.comboStep %
      3
    ) + 1;

  fighter.comboTimer =
    1.15;

  const profile =
    {
      ...attackData[
        action
      ]
    };

  const finisher =
    fighter.comboStep ===
      3 &&
    fighter.comboMeter >=
      25;

  if (
    finisher
  ) {
    fighter.comboMeter -=
      25;
    profile.damage =
      Math.round(
        profile.damage *
          1.65
      );
    profile.stun +=
      0.18;
    profile.knockback *=
      1.35;
    profile.range +=
      8;
    profile.recovery +=
      0.08;

    combo.message =
      "FINISHER!";
    combo.messageTimer =
      0.75;
  }

  fighter.guarding =
    false;
  fighter.action =
    action;
  fighter.bufferedAttack =
    null;

  fighter.attack =
    {
      action,
      profile,
      finisher,
      elapsed:
        0,
      duration:
        profile.windup +
        profile.active +
        profile.recovery,
      hitApplied:
        false
    };

  fighter.actionTime =
    fighter.attack.duration;
}

function resetFighter(
  fighter,
  x,
  facing
) {
  fighter.x =
    x;
  fighter.y =
    430;
  fighter.facing =
    facing;
  fighter.velocityY =
    0;
  fighter.onGround =
    true;
  fighter.health =
    100;
  fighter.action =
    "idle";
  fighter.actionTime =
    0;
  fighter.guarding =
    false;
  fighter.attack =
    null;
  fighter.hitStun =
    0;
  fighter.blockStun =
    0;
  fighter.knockback =
    0;
  fighter.hitFlash =
    0;
  fighter.poseTime =
    0;
  fighter.torsoY =
    0;
  fighter.headTilt =
    0;
  fighter.impactSquash =
    0;
  fighter.landTime =
    0;
  fighter.moving =
    false;
  fighter.knockdownTimer =
    0;
  fighter.getupTimer =
    0;
  fighter.comboStep =
    0;
  fighter.comboTimer =
    0;
  fighter.comboMeter =
    0;
  fighter.bufferedAttack =
    null;
  fighter.bobY =
    0;
}

function startRound() {
  resetFighter(
    player,
    250,
    1
  );
  resetFighter(
    cpu,
    720,
    -1
  );

  cpu.guardTime =
    0;
  cpu.decisionTime =
    0.8;

  match.timer =
    60;
  match.phase =
    "intro";
  match.phaseTimer =
    3;
  match.winner =
    "";
  match.message =
    "";
  lastCountdownCue =
    null;

  hitStopTimer =
    0;
  screenShake =
    0;
  screenShakeStrength =
    0;
  arenaFlash =
    0;
  effects.length =
    0;

  combo.owner =
    "";
  combo.hits =
    0;
  combo.timer =
    0;
  combo.message =
    "";
  combo.messageTimer =
    0;

  updateFightUI();
}

function startMatch() {
  match.round =
    1;
  match.playerWins =
    0;
  match.cpuWins =
    0;

  matchStats.playerHits =
    0;
  matchStats.cpuHits =
    0;
  matchStats.playerDamage =
    0;
  matchStats.cpuDamage =
    0;
  matchStats.bestPlayerCombo =
    0;
  matchStats.bestCpuCombo =
    0;

  paused =
    false;
  startRound();
}

function setVictoryPoses(
  roundWinner
) {
  if (
    roundWinner ===
    "PLAYER"
  ) {
    player.action =
      "victory";
    cpu.action =
      "knockdown";
  } else if (
    roundWinner ===
    "CPU"
  ) {
    cpu.action =
      "victory";
    player.action =
      "knockdown";
  } else {
    player.action =
      "idle";
    cpu.action =
      "idle";
  }

  player.attack =
    null;
  cpu.attack =
    null;
  player.bufferedAttack =
    null;
  cpu.bufferedAttack =
    null;
  player.guarding =
    false;
  cpu.guarding =
    false;
}

function finishMatch() {
  if (
    match.playerWins >
    match.cpuWins
  ) {
    match.winner =
      "PLAYER";
    match.message =
      "PLAYER WINS THE MATCH!";
  } else if (
    match.cpuWins >
    match.playerWins
  ) {
    match.winner =
      "CPU";
    match.message =
      "CPU WINS THE MATCH!";
  } else if (
    matchStats.playerDamage >
    matchStats.cpuDamage
  ) {
    match.winner =
      "PLAYER";
    match.message =
      "PLAYER WINS ON DAMAGE!";
  } else if (
    matchStats.cpuDamage >
    matchStats.playerDamage
  ) {
    match.winner =
      "CPU";
    match.message =
      "CPU WINS ON DAMAGE!";
  } else {
    match.winner =
      "DRAW";
    match.message =
      "MATCH DRAW!";
  }

  setVictoryPoses(
    match.winner
  );

  match.phase =
    "results";
  match.phaseTimer =
    0;

  playGameSound(
    "victory"
  );
}

function endRound(
  roundWinner,
  reason
) {
  if (
    match.phase !==
      "fighting" &&
    match.phase !==
      "intro"
  ) {
    return;
  }

  match.winner =
    roundWinner;

  if (
    roundWinner ===
    "PLAYER"
  ) {
    match.playerWins++;
  } else if (
    roundWinner ===
    "CPU"
  ) {
    match.cpuWins++;
  }

  setVictoryPoses(
    roundWinner
  );

  const winnerText =
    roundWinner ===
    "DRAW"
      ? "ROUND DRAW"
      : roundWinner +
        " WINS ROUND " +
        match.round;

  match.message =
    winnerText +
    (
      reason
        ? " · " +
          reason
        : ""
    );

  if (
    reason ===
    "K.O."
  ) {
    match.phase =
      "ko";
    match.phaseTimer =
      1.25;

    hitStopTimer =
      Math.max(
        hitStopTimer,
        0.35
      );

    screenShake =
      Math.max(
        screenShake,
        0.24
      );

    screenShakeStrength =
      Math.max(
        screenShakeStrength,
        13
      );

    arenaFlash =
      Math.max(
        arenaFlash,
        0.18
      );

    playGameSound(
      "ko"
    );

    vibrate(
      [
        80,
        40,
        120
      ]
    );
  } else {
    match.phase =
      "roundEnd";
    match.phaseTimer =
      2;
  }
}

function finishRoundIfNeeded() {
  if (
    player.health <=
    0
  ) {
    player.health =
      0;
    endRound(
      "CPU",
      "K.O."
    );
  } else if (
    cpu.health <=
    0
  ) {
    cpu.health =
      0;
    endRound(
      "PLAYER",
      "K.O."
    );
  }

  updateFightUI();
}

function attackConnects(
  attacker,
  defender,
  attack
) {
  const distanceForward =
    (
      defender.x -
      attacker.x
    ) *
    attacker.facing;

  const verticalDistance =
    Math.abs(
      defender.y -
      attacker.y
    );

  return (
    distanceForward >=
      12 &&
    distanceForward <=
      attack.profile.range +
        22 &&
    verticalDistance <=
      76
  );
}

function registerCombo(
  attacker
) {
  const owner =
    attacker ===
    player
      ? "PLAYER"
      : "CPU";

  if (
    combo.owner ===
      owner &&
    combo.timer >
      0
  ) {
    combo.hits++;
  } else {
    combo.owner =
      owner;
    combo.hits =
      1;
  }

  combo.timer =
    1.5;

  if (
    owner ===
    "PLAYER"
  ) {
    matchStats.bestPlayerCombo =
      Math.max(
        matchStats.bestPlayerCombo,
        combo.hits
      );
  } else {
    matchStats.bestCpuCombo =
      Math.max(
        matchStats.bestCpuCombo,
        combo.hits
      );
  }
}

function applyAttackHit(
  attacker,
  defender,
  attack
) {
  const data =
    attack.profile;

  const isFacingAttacker =
    defender.facing ===
    -attacker.facing;

  const blocked =
    defender.guarding &&
    isFacingAttacker;

  const critical =
    !blocked &&
    Math.random() <
      0.12;

  let damage =
    data.damage;
  let wasCounter =
    false;

  if (
    blocked
  ) {
    damage =
      Math.max(
        1,
        Math.round(
          damage *
            0.2
        )
      );

    defender.guarding =
      false;
    defender.blockStun =
      0.16;
    defender.action =
      "block";
    defender.headTilt =
      attacker.facing *
      0.08;
    defender.knockback =
      attacker.facing *
      38;
    defender.attack =
      null;
    defender.bufferedAttack =
      null;

    hitStopTimer =
      Math.max(
        hitStopTimer,
        0.045
      );

    combo.message =
      "BLOCKED";
    combo.messageTimer =
      0.65;

    playGameSound(
      "block"
    );

    vibrate(
      20
    );
  } else {
    const opponentAttack =
      defender.attack;

    wasCounter =
      opponentAttack !==
        null &&
      opponentAttack.elapsed >=
        opponentAttack.profile.windup &&
      opponentAttack.elapsed <=
        opponentAttack.profile.windup +
        opponentAttack.profile.active;

    if (
      wasCounter
    ) {
      damage =
        Math.ceil(
          damage *
            1.2
        );

      combo.message =
        "COUNTER!";
      combo.messageTimer =
        0.8;
    }

    if (
      critical
    ) {
      damage =
        Math.round(
          damage *
            1.5
        );

      hitStopTimer =
        Math.max(
          hitStopTimer,
          0.16
        );

      combo.message =
        "CRITICAL!";
      combo.messageTimer =
        0.8;
    } else {
      hitStopTimer =
        Math.max(
          hitStopTimer,
          0.075
        );
    }

    defender.hitStun =
      data.stun +
      (
        critical
          ? 0.12
          : 0
      );

    defender.action =
      "hit";
    defender.guarding =
      false;

    defender.headTilt =
      attacker.facing *
      (
        critical
          ? 0.22
          : 0.14
      );

    defender.knockback =
      attacker.facing *
      (
        data.knockback +
        (
          critical
            ? 65
            : 0
        )
      );

    defender.attack =
      null;
    defender.bufferedAttack =
      null;

    const causesKnockdown =
      attack.action ===
        "kick" &&
      (
        critical ||
        defender.health -
          damage <=
          25
      );

    if (
      causesKnockdown
    ) {
      defender.knockdownTimer =
        1.05;
      defender.getupTimer =
        0;
      defender.guarding =
        false;
      defender.action =
        "knockdown";
      defender.hitStun =
        0;
      defender.knockback =
        attacker.facing *
        230;

      combo.message =
        "KNOCKDOWN!";
      combo.messageTimer =
        0.9;

      hitStopTimer =
        Math.max(
          hitStopTimer,
          0.12
        );
    }

    defender.hitFlash =
      critical ||
      attack.finisher
        ? 0.22
        : 0.12;

    attacker.comboMeter =
      Math.min(
        100,
        attacker.comboMeter +
          (
            attack.action ===
            "kick"
              ? 40
              : 30
          )
      );

    registerCombo(
      attacker
    );

    if (
      attacker ===
      player
    ) {
      matchStats.playerHits++;
      matchStats.playerDamage +=
        damage;
    } else {
      matchStats.cpuHits++;
      matchStats.cpuDamage +=
        damage;
    }

    if (
      attack.finisher
    ) {
      combo.message =
        "FINISHER!";
      combo.messageTimer =
        0.9;

      hitStopTimer =
        Math.max(
          hitStopTimer,
          0.13
        );

      screenShake =
        Math.max(
          screenShake,
          0.2
        );

      screenShakeStrength =
        Math.max(
          screenShakeStrength,
          11
        );
    } else if (
      critical
    ) {
      combo.message =
        "CRITICAL!";
      combo.messageTimer =
        0.8;
    } else if (
      wasCounter
    ) {
      combo.message =
        "COUNTER!";
      combo.messageTimer =
        0.8;
    }

    playGameSound(
      critical ||
      attack.finisher
        ? "ko"
        : "hit"
    );

    vibrate(
      critical ||
      attack.finisher
        ? [
            35,
            25,
            55
          ]
        : 25
    );
  }

  defender.health =
    Math.max(
      0,
      defender.health -
        damage
    );

  createHitEffects(
    attacker,
    defender,
    blocked,
    critical,
    damage,
    attack.finisher &&
      !blocked
  );

  finishRoundIfNeeded();
}

function updateAttack(
  fighter,
  defender,
  deltaTime
) {
  if (
    !fighter.attack ||
    fighter.knockdownTimer >
      0
  ) {
    return;
  }

  const attack =
    fighter.attack;
  const data =
    attack.profile;

  attack.elapsed +=
    deltaTime;

  fighter.actionTime =
    Math.max(
      0,
      attack.duration -
        attack.elapsed
    );

  const activeStart =
    data.windup;

  const activeEnd =
    data.windup +
    data.active;

  const isActive =
    attack.elapsed >=
      activeStart &&
    attack.elapsed <=
      activeEnd;

  if (
    isActive &&
    !attack.hitApplied &&
    attackConnects(
      fighter,
      defender,
      attack
    )
  ) {
    attack.hitApplied =
      true;

    applyAttackHit(
      fighter,
      defender,
      attack
    );
  }

  if (
    fighter.attack ===
      attack &&
    attack.elapsed >=
      attack.duration
  ) {
    const nextAttack =
      fighter.bufferedAttack;

    fighter.attack =
      null;
    fighter.bufferedAttack =
      null;
    fighter.actionTime =
      0;

    if (
      !fighter.guarding &&
      fighter.hitStun <=
        0 &&
      fighter.blockStun <=
        0
    ) {
      fighter.action =
        "idle";
    }

    if (
      nextAttack &&
      canAct(
        fighter
      )
    ) {
      startAttack(
        fighter,
        nextAttack
      );
    }
  }
}

function blendPose(fighter, deltaTime) {

  const speed = 10;

  for (const key in fighter.pose) {

    fighter.pose[key] +=
      (fighter.targetPose[key] - fighter.pose[key]) *
      speed *
      deltaTime;
  }
}

function updateFighterStatus(
  fighter,
  deltaTime
) {
  fighter.poseTime +=
    deltaTime;

    if (fighter.action === "idle") {
  fighter.targetPose = poses.idle;
}

if (fighter.action === "guard") {
  fighter.targetPose = poses.guard;
}

if (fighter.action === "hit") {
  fighter.targetPose = poses.hit;
}

blendPose(fighter, deltaTime);

  if (
    fighter.comboTimer >
    0
  ) {
    fighter.comboTimer =
      Math.max(
        0,
        fighter.comboTimer -
          deltaTime
      );

    if (
      fighter.comboTimer ===
      0
    ) {
      fighter.comboStep =
        0;
      fighter.bufferedAttack =
        null;
    }
  }

  if (
    fighter.knockdownTimer >
    0
  ) {
    fighter.knockdownTimer =
      Math.max(
        0,
        fighter.knockdownTimer -
          deltaTime
      );

    if (
      fighter.knockdownTimer ===
        0 &&
      match.phase ===
        "fighting"
    ) {
      fighter.action =
        "getup";
      fighter.getupTimer =
        0.45;
    }
  } else if (
    fighter.getupTimer >
    0
  ) {
    fighter.getupTimer =
      Math.max(
        0,
        fighter.getupTimer -
          deltaTime
      );

    if (
      fighter.getupTimer ===
        0 &&
      match.phase ===
        "fighting"
    ) {
      fighter.action =
        "idle";
    }
  }

  if (
    fighter.hitStun >
    0
  ) {
    fighter.hitStun =
      Math.max(
        0,
        fighter.hitStun -
          deltaTime
      );

    if (
      fighter.hitStun ===
        0 &&
      fighter.action ===
        "hit"
    ) {
      fighter.action =
        "idle";
    }
  }

  if (
    fighter.blockStun >
    0
  ) {
    fighter.blockStun =
      Math.max(
        0,
        fighter.blockStun -
          deltaTime
      );

    if (
      fighter.blockStun ===
        0 &&
      fighter.action ===
        "block"
    ) {
      fighter.action =
        "idle";
    }
  }

  if (
    fighter.hitFlash >
    0
  ) {
    fighter.hitFlash =
      Math.max(
        0,
        fighter.hitFlash -
          deltaTime
      );
  }

  if (
    fighter.headTilt !==
    0
  ) {
    fighter.headTilt *=
      Math.pow(
        0.03,
        deltaTime
      );

    if (
      Math.abs(
        fighter.headTilt
      ) <
      0.01
    ) {
      fighter.headTilt =
        0;
    }
  }

  if (
    fighter.knockback !==
    0
  ) {
    fighter.x +=
      fighter.knockback *
      deltaTime;

    fighter.knockback *=
      Math.pow(
        0.02,
        deltaTime
      );

    if (
      Math.abs(
        fighter.knockback
      ) <
      5
    ) {
      fighter.knockback =
        0;
    }

    fighter.x =
      Math.max(
        35,
        Math.min(
          canvas.width -
            35,
          fighter.x
        )
      );
  }

  if (
    fighter.landTime >
    0
  ) {
    fighter.landTime =
      Math.max(
        0,
        fighter.landTime -
          deltaTime
      );

    fighter.impactSquash *=
      0.82;
    fighter.torsoY =
      4 *
      fighter.impactSquash;
  } else {
    fighter.impactSquash =
      0;
    fighter.torsoY =
      0;
  }
}

function updateCpu(
  deltaTime
) {
  cpu.moving =
    false;

  if (
    match.phase !==
      "fighting" ||
    cpu.attack ||
    cpu.hitStun >
      0 ||
    cpu.blockStun >
      0 ||
    cpu.knockdownTimer >
      0 ||
    cpu.getupTimer >
      0
  ) {
    return;
  }

  if (
    cpu.guarding
  ) {
    cpu.guardTime -=
      deltaTime;

    if (
      cpu.guardTime <=
      0
    ) {
      cpu.guarding =
        false;
      cpu.action =
        "idle";
      cpu.decisionTime =
        0.4;
    } else {
      return;
    }
  }

  const distance =
    player.x -
    cpu.x;

  const absoluteDistance =
    Math.abs(
      distance
    );

  if (
    absoluteDistance >
    130
  ) {
    const direction =
      distance >
      0
        ? 1
        : -1;

    cpu.x +=
      direction *
      120 *
      deltaTime;

    cpu.x =
      Math.max(
        35,
        Math.min(
          canvas.width -
            35,
          cpu.x
        )
      );

    cpu.moving =
      true;
    cpu.action =
      "idle";
    return;
  }

  cpu.decisionTime -=
    deltaTime;

  if (
    cpu.decisionTime >
    0
  ) {
    return;
  }

  cpu.decisionTime =
    0.7 +
    Math.random() *
      0.8;

  const choice =
    Math.floor(
      Math.random() *
        4
    );

  if (
    choice ===
    0
  ) {
    startAttack(
      cpu,
      "punch"
    );
  } else if (
    choice ===
      1 ||
    choice ===
      2
  ) {
    startAttack(
      cpu,
      "kick"
    );
  } else {
    cpu.guarding =
      true;
    cpu.guardTime =
      0.5 +
      Math.random() *
        0.7;
    cpu.action =
      "guard";
  }
}

function stopPlayerGuard() {
  player.guarding =
    false;

  if (
    player.action ===
    "guard"
  ) {
    player.action =
      "idle";
  }

  guardButton.classList.remove(
    "is-active"
  );
}

guardButton.addEventListener(
  "pointerdown",
  function () {
    unlockAudio();

    guardButton.classList.add(
      "is-active"
    );

    if (
      !canAct(
        player
      )
    ) {
      return;
    }

    player.guarding =
      true;
    player.action =
      "guard";
  }
);

guardButton.addEventListener(
  "pointerup",
  stopPlayerGuard
);
guardButton.addEventListener(
  "pointerleave",
  stopPlayerGuard
);
guardButton.addEventListener(
  "pointercancel",
  stopPlayerGuard
);

punchButton.addEventListener(
  "pointerdown",
  function () {
    unlockAudio();

    punchButton.classList.add(
      "is-active"
    );

    startAttack(
      player,
      "punch"
    );
  }
);

for (
  const eventName
  of [
    "pointerup",
    "pointerleave",
    "pointercancel"
  ]
) {
  punchButton.addEventListener(
    eventName,
    function () {
      punchButton.classList.remove(
        "is-active"
      );
    }
  );
}

kickButton.addEventListener(
  "pointerdown",
  function () {
    unlockAudio();

    kickButton.classList.add(
      "is-active"
    );

    startAttack(
      player,
      "kick"
    );
  }
);

for (
  const eventName
  of [
    "pointerup",
    "pointerleave",
    "pointercancel"
  ]
) {
  kickButton.addEventListener(
    eventName,
    function () {
      kickButton.classList.remove(
        "is-active"
      );
    }
  );
}

function updateGame(
  deltaTime,
  time
) {
  updateFighterStatus(
    player,
    deltaTime
  );

  updateFighterStatus(
    cpu,
    deltaTime
  );

  if (
    match.phase !==
    "fighting"
  ) {
    return;
  }

  match.timer =
    Math.max(
      0,
      match.timer -
        deltaTime
    );

  if (
    match.timer ===
    0
  ) {
    if (
      player.health >
      cpu.health
    ) {
      endRound(
        "PLAYER",
        "TIME"
      );
    } else if (
      cpu.health >
      player.health
    ) {
      endRound(
        "CPU",
        "TIME"
      );
    } else {
      endRound(
        "DRAW",
        "TIME"
      );
    }

    return;
  }

  player.moving =
    false;

  const wasOnGround =
    player.onGround;

  if (
    canAct(
      player
    ) &&
    !player.guarding &&
    player.action !==
      "block" &&
    player.action !==
      "hit"
  ) {
    let moveX =
      joystick.x;

    if (
      keysPressed.ArrowLeft ||
      keysPressed.ArrowRight
    ) {
      moveX =
        0;

      if (
        keysPressed.ArrowLeft &&
        !keysPressed.ArrowRight
      ) {
        moveX =
          -1;
      }

      if (
        keysPressed.ArrowRight &&
        !keysPressed.ArrowLeft
      ) {
        moveX =
          1;
      }
    }

    if (
      Math.abs(
        moveX
      ) >
      0.15
    ) {
      player.x +=
        moveX *
        player.speed *
        deltaTime;

      player.x =
        Math.max(
          35,
          Math.min(
            canvas.width -
              35,
            player.x
          )
        );

      player.moving =
        true;
      player.action =
        "idle";
    }
  }

  if (
    canAct(
      player
    ) &&
    (
      joystick.y <
        -0.6 ||
      keysPressed.ArrowUp
    ) &&
    player.onGround
  ) {
    player.velocityY =
      -520;
    player.onGround =
      false;
  }

  if (
    !player.onGround
  ) {
    player.y +=
      player.velocityY *
      deltaTime;

    player.velocityY +=
      1400 *
      deltaTime;

    if (
      player.y >=
      430
    ) {
      player.y =
        430;
      player.velocityY =
        0;
      player.onGround =
        true;

      if (
        !wasOnGround
      ) {
        player.landTime =
          0.18;
        player.impactSquash =
          1;
      }
    }
  }

  updateCpu(
    deltaTime
  );

  const spacing =
    48;

  const horizontalDistance =
    cpu.x -
    player.x;

  if (
    Math.abs(
      horizontalDistance
    ) <
    spacing
  ) {
    const direction =
      horizontalDistance >=
      0
        ? 1
        : -1;

    const midpoint =
      (
        player.x +
        cpu.x
      ) /
      2;

    player.x =
      midpoint -
      direction *
        spacing /
        2;

    cpu.x =
      midpoint +
      direction *
        spacing /
        2;
  }

  player.x =
    Math.max(
      35,
      Math.min(
        canvas.width -
          35,
        player.x
      )
    );

  cpu.x =
    Math.max(
      35,
      Math.min(
        canvas.width -
          35,
        cpu.x
      )
    );

  if (
    player.x <
    cpu.x
  ) {
    player.facing =
      1;
    cpu.facing =
      -1;
  } else {
    player.facing =
      -1;
    cpu.facing =
      1;
  }

  updateAttack(
    player,
    cpu,
    deltaTime
  );

  updateAttack(
    cpu,
    player,
    deltaTime
  );

  if (
    player.onGround &&
    player.action ===
      "idle"
  ) {
    player.bobY =
      Math.sin(
        time *
          0.006
      ) *
      2;
  } else {
    player.bobY =
      0;
  }

  if (
    cpu.action ===
    "idle"
  ) {
    cpu.bobY =
      Math.sin(
        time *
          0.006 +
          1
      ) *
      2;
  } else {
    cpu.bobY =
      0;
  }
}

function advanceRound() {
  if (
    match.playerWins >=
      2 ||
    match.cpuWins >=
      2
  ) {
    finishMatch();
    return;
  }

  if (
    match.round >=
    3
  ) {
    finishMatch();
    return;
  }

  match.round++;
  startRound();
}

function updateMatch(
  realDeltaTime
) {
  if (
    match.phase ===
    "intro"
  ) {
    const countdownNumber =
      Math.max(
        1,
        Math.ceil(
          match.phaseTimer
        )
      );

    if (
      countdownNumber !==
      lastCountdownCue
    ) {
      lastCountdownCue =
        countdownNumber;
      playGameSound(
        "countdown"
      );
    }

    match.phaseTimer -=
      realDeltaTime;

    if (
      match.phaseTimer <=
      0
    ) {
      match.phase =
        "fighting";
      match.phaseTimer =
        0;
      playGameSound(
        "fight"
      );
    }
  } else if (
    match.phase ===
    "ko"
  ) {
    match.phaseTimer -=
      realDeltaTime;

    if (
      match.phaseTimer <=
      0
    ) {
      if (
        match.playerWins >=
          2 ||
        match.cpuWins >=
          2
      ) {
        finishMatch();
      } else {
        match.phase =
          "roundEnd";
        match.phaseTimer =
          1.4;
      }
    }
  } else if (
    match.phase ===
    "roundEnd"
  ) {
    match.phaseTimer -=
      realDeltaTime;

    if (
      match.phaseTimer <=
      0
    ) {
      advanceRound();
    }
  }
}

function handleCanvasPointer(
  event
) {
  unlockAudio();

  const rect =
    canvas.getBoundingClientRect();

  const scaleX =
    canvas.width /
    rect.width;
  const scaleY =
    canvas.height /
    rect.height;

  const x =
    (
      event.clientX -
      rect.left
    ) *
    scaleX;

  const y =
    (
      event.clientY -
      rect.top
    ) *
    scaleY;

  if (
    match.phase ===
    "results"
  ) {
    startMatch();
    return;
  }

  if (
    y >=
      14 &&
    y <=
      40
  ) {
    if (
      x >=
        596 &&
      x <=
        664
    ) {
      togglePause();
      return;
    }

    if (
      x >=
        670 &&
      x <=
        738
    ) {
      setSoundMuted(
        !soundMuted
      );
      return;
    }

    if (
      x >=
        744 &&
      x <=
        822
    ) {
      setHighContrast(
        !highContrast
      );
      return;
    }

    if (
      x >=
        828 &&
      x <=
        904
    ) {
      startMatch();
      paused =
        false;
    }
  }
}

canvas.addEventListener(
  "pointerdown",
  handleCanvasPointer
);

let previousTime =
  0;

function gameLoop(
  time
) {
  const realDeltaTime =
    Math.min(
      (
        time -
        previousTime
      ) /
        1000,
      0.033
    );

  previousTime =
    time;

  if (
    !paused
  ) {
    if (
      hitStopTimer >
      0
    ) {
      hitStopTimer =
        Math.max(
          0,
          hitStopTimer -
            realDeltaTime
        );
    } else {
      updateMatch(
        realDeltaTime
      );

      const simulationScale =
        match.phase ===
        "ko"
          ? 0.22
          : 1;

      const deltaTime =
        realDeltaTime *
        simulationScale;

      if (
        match.phase ===
        "fighting"
      ) {
        updateGame(
          deltaTime,
          time
        );
      } else if (
        match.phase ===
        "ko"
      ) {
        updateFighterStatus(
          player,
          deltaTime
        );

        updateFighterStatus(
          cpu,
          deltaTime
        );
      } else if (
        match.phase ===
        "roundEnd"
      ) {
        updateFighterStatus(
          player,
          realDeltaTime
        );

        updateFighterStatus(
          cpu,
          realDeltaTime
        );
      }

      updateEffects(
        deltaTime
      );
    }
  }

  updateFightUI();
  drawArena();

  requestAnimationFrame(
    gameLoop
  );
}

updateFightUI();
requestAnimationFrame(
  gameLoop
);
