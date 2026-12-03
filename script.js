const canvas = document.querySelector("#gameCanvas");
const context = canvas.getContext("2d");

canvas.width = 960;
canvas.height = 540;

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
  health: 100
};

const cpu = {
  x: 720,
  y: 430,
  facing: -1,
  bobY: 0,
  health: 100,
  guarding: false,
  action: "idle",
  actionTime: 0
};

const movementStick = document.querySelector("#movementStick");
const stickKnob = document.querySelector("#stickKnob");

const joystick = {
  pointerId: null,
  startX: 0,
  startY: 0,
  heldSince: null,
  x: 0,
  y: 0
};

const keysPressed = {};

window.addEventListener("keydown", function (event) {
  if (
    event.key === "ArrowLeft" ||
    event.key === "ArrowRight" ||
    event.key === "ArrowUp" ||
    event.key === "ArrowDown"
  ) {
    event.preventDefault();
  }

  keysPressed[event.key] = true;
});

window.addEventListener("keyup", function (event) {
  keysPressed[event.key] = false;
});

window.addEventListener("blur", function () {
  keysPressed.ArrowLeft = false;
  keysPressed.ArrowRight = false;
  keysPressed.ArrowUp = false;
  keysPressed.ArrowDown = false;
});

function resetJoystick() {
  joystick.pointerId = null;
  joystick.heldSince = null;
  joystick.x = 0;
  joystick.y = 0;
  player.ultimateCharging = false;
  stickKnob.style.transform = "translate(-50%, -50%)";
}

movementStick.addEventListener("pointerdown", function (event) {
  movementStick.setPointerCapture(event.pointerId);

  joystick.pointerId = event.pointerId;
  joystick.startX = event.clientX;
  joystick.startY = event.clientY;
  joystick.heldSince = performance.now();
});

movementStick.addEventListener("pointermove", function (event) {
  if (event.pointerId !== joystick.pointerId) {
    return;
  }

  const dx = event.clientX - joystick.startX;
  const dy = event.clientY - joystick.startY;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const limit = 24;
  let scale = 1;

  if (distance > limit) {
    scale = limit / distance;
  }

  const knobX = dx * scale;
  const knobY = dy * scale;

  joystick.x = knobX / limit;
  joystick.y = knobY / limit;

  stickKnob.style.transform =
    "translate(calc(-50% + " + knobX + "px), calc(-50% + " + knobY + "px))";

  if (distance > 8) {
    player.ultimateCharging = false;
  }
});

movementStick.addEventListener("pointerup", function (event) {
  if (event.pointerId !== joystick.pointerId) {
    return;
  }

  if (player.ultimateCharging) {
    console.log("Player ultimate activated!");
  }

  resetJoystick();
});

movementStick.addEventListener("pointercancel", function () {
  resetJoystick();
});

function drawReactor(x, y) {
  const glow = context.createRadialGradient(x, y, 10, x, y, 100);
  glow.addColorStop(0, "rgba(66, 217, 208, 0.35)");
  glow.addColorStop(1, "rgba(66, 217, 208, 0)");

  context.fillStyle = glow;
  context.fillRect(x - 100, y - 100, 200, 200);

  context.fillStyle = "#353d48";
  context.fillRect(x - 35, y - 75, 70, 150);

  context.fillStyle = "#42d9d0";
  context.fillRect(x - 10, y - 55, 20, 110);

  context.fillStyle = "#788391";
  context.fillRect(x - 50, y - 85, 100, 10);
  context.fillRect(x - 50, y + 75, 100, 10);
}

function drawFighter(fighter, color) {
  let action = fighter.action;

  if (!action) {
    action = "idle";
  }

  let actionTime = fighter.actionTime;

  if (typeof actionTime !== "number") {
    actionTime = 0;
  }

  let progress = (0.25 - actionTime) / 0.25;

  if (progress < 0) {
    progress = 0;
  }

  if (progress > 1) {
    progress = 1;
  }

  let attackExtension = Math.sin(progress * Math.PI);
  let idleMotion = Math.sin(performance.now() * 0.004 + fighter.x) * 2;
  let frontFootX = 28;
  let frontFootY = -2;

  context.save();
  context.translate(fighter.x, fighter.y + fighter.bobY);
  context.scale(fighter.facing, 1);

  context.lineCap = "round";
  context.lineJoin = "round";

  // Back leg
  context.strokeStyle = color;
  context.lineWidth = 15;
  context.beginPath();
  context.moveTo(-7, -43);
  context.lineTo(-20, -23 + idleMotion);
  context.lineTo(-27, -2);
  context.stroke();

  // Front leg
  context.beginPath();
  context.moveTo(7, -43);

  if (action === "kick") {
    context.lineTo(20 + attackExtension * 14, -31 - attackExtension * 10);
    context.lineTo(42 + attackExtension * 34, -21 - attackExtension * 11);

    frontFootX = 48 + attackExtension * 34;
    frontFootY = -21 - attackExtension * 11;
  } else if (action === "guard") {
    let guardLift = Math.sin(performance.now() * 0.006) * 2;

    context.lineTo(22, -29 - guardLift);
    context.lineTo(15, -12 - guardLift);

    frontFootX = 18;
    frontFootY = -10 - guardLift;
  } else {
    context.lineTo(18, -23 - idleMotion);
    context.lineTo(28, -2);
  }

  context.stroke();

  // Feet
  context.fillStyle = color;

  context.beginPath();
  context.ellipse(-27, 0, 11, 5, 0, 0, Math.PI * 2);
  context.fill();

  context.beginPath();
  context.ellipse(frontFootX, frontFootY, 11, 5, 0, 0, Math.PI * 2);
  context.fill();

  // Torso
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(-13, -82);
  context.lineTo(10, -86);
  context.lineTo(20, -44);
  context.lineTo(-13, -42);
  context.closePath();
  context.fill();

  // Head
  context.fillStyle = "#e8b48e";
  context.beginPath();
  context.ellipse(4, -98, 14, 17, 0, 0, Math.PI * 2);
  context.fill();

  // Nose
  context.beginPath();
  context.moveTo(15, -101);
  context.lineTo(23, -96);
  context.lineTo(15, -93);
  context.closePath();
  context.fill();

  // Hair
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(-10, -104);
  context.quadraticCurveTo(1, -118, 13, -106);
  context.lineTo(16, -103);
  context.lineTo(-12, -103);
  context.closePath();
  context.fill();

  // Eye
  context.fillStyle = "#20242d";
  context.beginPath();
  context.arc(11, -99, 2, 0, Math.PI * 2);
  context.fill();

  // Back arm
  context.strokeStyle = color;
  context.lineWidth = 12;
  context.beginPath();
  context.moveTo(-8, -70);
  context.lineTo(-20, -79 + idleMotion);
  context.lineTo(-16, -91);
  context.stroke();

  // Back boxing glove
  context.fillStyle = "#f1bc9b";
  context.beginPath();
  context.ellipse(-16, -94, 9, 8, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = color;
  context.beginPath();
  context.ellipse(-17, -95, 7, 6, 0, 0, Math.PI * 2);
  context.fill();

  // Front arm
  context.strokeStyle = color;
  context.lineWidth = 12;
  context.beginPath();
  context.moveTo(8, -71);

  let fistX = 16;
  let fistY = -94;

  if (action === "punch") {
    fistX = 32 + attackExtension * 36;
    fistY = -76;

    context.lineTo(23 + attackExtension * 12, -78);
    context.lineTo(fistX, fistY);
  } else if (action === "guard") {
    fistX = 10;
    fistY = -103 + idleMotion;

    context.lineTo(17, -92);
    context.lineTo(fistX, fistY);
  } else {
    context.lineTo(20, -82 + idleMotion);
    context.lineTo(16, -94);

    fistX = 16;
    fistY = -94 + idleMotion;
  }

  context.stroke();

  // Front boxing glove
  context.fillStyle = "#f1bc9b";
  context.beginPath();
  context.ellipse(fistX, fistY, 10, 9, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = color;
  context.beginPath();
  context.ellipse(fistX - 1, fistY - 1, 7, 6, 0, 0, Math.PI * 2);
  context.fill();

  context.restore();
}

function drawArena() {
  context.clearRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#20242d";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const floorY = 430;

  context.fillStyle = "#4d535c";
  context.fillRect(0, floorY, canvas.width, canvas.height - floorY);

  context.fillStyle = "#737b87";
  context.fillRect(0, floorY, canvas.width, 8);

  context.strokeStyle = "#383d46";
  context.lineWidth = 3;

  for (let x = 0; x < canvas.width; x += 120) {
    context.beginPath();
    context.moveTo(x, floorY + 8);
    context.lineTo(x, canvas.height);
    context.stroke();
  }

  drawFighter(player, "#2ba99f");
  drawFighter(cpu, "#af3636");
}

const guardButton = document.querySelector("#guardButton");
const kickButton = document.querySelector("#kickButton");
const punchButton = document.querySelector("#punchButton");

guardButton.addEventListener("pointerdown", function () {
  player.guarding = true;
  player.action = "guard";
});

guardButton.addEventListener("pointerup", function () {
  player.guarding = false;
  player.action = "idle";
});

guardButton.addEventListener("pointerleave", function () {
  player.guarding = false;
  player.action = "idle";
});

guardButton.addEventListener("pointercancel", function () {
  player.guarding = false;
  player.action = "idle";
});

punchButton.addEventListener("pointerdown", function () {
  startPlayerAttack("punch");
});

kickButton.addEventListener("pointerdown", function () {
  startPlayerAttack("kick");
});

function startPlayerAttack(action) {
  if (player.action === "punch" || player.action === "kick") {
    return;
  }

  player.action = action;
  player.actionTime = 0.25;
  resolveAttack(action);
}

function resolveAttack(action) {
  const distance = Math.abs(cpu.x - player.x);
  let range = 100;
  let damage = 6;

  if (action === "kick") {
    range = 125;
    damage = 10;
  }

  if (distance <= range) {
    if (cpu.guarding) {
      damage = damage * 0.25;
    }

    cpu.health = cpu.health - damage;

    if (cpu.health < 0) {
      cpu.health = 0;
    }

    console.log(action + " hit. CPU health: " + cpu.health);
  }
}

let previousTime = 0;

function gameLoop(time) {
  const deltaTime = Math.min((time - previousTime) / 1000, 0.033);
  previousTime = time;

  let moveX = joystick.x;

  if (keysPressed.ArrowLeft || keysPressed.ArrowRight) {
    moveX = 0;

    if (keysPressed.ArrowLeft) {
      moveX = -1;
    }

    if (keysPressed.ArrowRight) {
      moveX = 1;
    }

    if (keysPressed.ArrowLeft && keysPressed.ArrowRight) {
      moveX = 0;
    }
  }

  player.x += moveX * player.speed * deltaTime;
  player.x = Math.max(35, Math.min(canvas.width - 35, player.x));

  if (
    (joystick.y < -0.6 || keysPressed.ArrowUp) &&
    player.onGround
  ) {
    player.velocityY = -520;
    player.onGround = false;
  }

  if (!player.onGround) {
    player.y += player.velocityY * deltaTime;
    player.velocityY += 1400 * deltaTime;

    if (player.y >= 430) {
      player.y = 430;
      player.velocityY = 0;
      player.onGround = true;
    }
  }

  if (player.x < cpu.x) {
    player.facing = 1;
    cpu.facing = -1;
  } else {
    player.facing = -1;
    cpu.facing = 1;
  }

  if (player.onGround) {
    player.bobY = Math.sin(time * 0.006) * 2;
  } else {
    player.bobY = 0;
  }

  cpu.bobY = Math.sin(time * 0.006 + 1) * 2;

  if (player.actionTime > 0) {
    player.actionTime = player.actionTime - deltaTime;

    if (player.actionTime <= 0) {
      player.action = "idle";
      player.actionTime = 0;
    }
  }

  drawArena();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
