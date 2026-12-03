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
  actionTime: 0,
  decisionTime: 0.8,
  guardTime: 0,
  attacking: false
};

let roundOver = false;
let winner = "";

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

function drawHealthBar(x, y, health, color, label) {
  const safeHealth = Math.max(0, Math.min(100, health));

  context.fillStyle = "rgba(0, 0, 0, 0.55)";
  context.fillRect(x - 2, y - 2, 204, 18);

  context.fillStyle = "#1f242c";
  context.fillRect(x, y, 200, 14);

  context.fillStyle = color;
  context.fillRect(x, y, 200 * safeHealth / 100, 14);

  context.fillStyle = "#ffffff";
  context.font = "12px sans-serif";
  context.textAlign = "left";
  context.fillText(label, x, y - 6);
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

  const attackExtension = Math.sin(progress * Math.PI);
  const idleMotion = Math.sin(performance.now() * 0.004 + fighter.x) * 2;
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

  // Front leg: kicks forward or lifts during guard.
  context.beginPath();
  context.moveTo(7, -43);

  if (action === "kick") {
    context.lineTo(20 + attackExtension * 14, -31 - attackExtension * 10);
    context.lineTo(42 + attackExtension * 34, -21 - attackExtension * 11);

    frontFootX = 48 + attackExtension * 34;
    frontFootY = -21 - attackExtension * 11;
  } else if (action === "guard") {
    const guardLift = Math.sin(performance.now() * 0.006) * 2;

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

  // Nose points toward the opponent
  context.beginPath();
  context.moveTo(15, -101);
  context.lineTo(23, -96);
  context.lineTo(15, -93);
  context.closePath();
  context.fill();

  // Hair in the fighter's team color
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

  // Draw health bars every frame, after clearing the canvas.
  drawHealthBar(20, 28, player.health, "#42d9d0", "PLAYER");
  drawHealthBar(canvas.width - 220, 28, cpu.health, "#af3636", "CPU");

  drawFighter(player, "#2ba99f");
  drawFighter(cpu, "#af3636");

  if (roundOver) {
    context.fillStyle = "rgba(0, 0, 0, 0.65)";
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.fillStyle = "#ffffff";
    context.textAlign = "center";
    context.font = "bold 42px sans-serif";
    context.fillText(winner + " WINS!", canvas.width / 2, canvas.height / 2 - 10);

    context.font = "20px sans-serif";
    context.fillText("Tap the arena to restart", canvas.width / 2, canvas.height / 2 + 32);
  }
}

const guardButton = document.querySelector("#guardButton");
const kickButton = document.querySelector("#kickButton");
const punchButton = document.querySelector("#punchButton");

guardButton.addEventListener("pointerdown", function () {
  if (roundOver) {
    return;
  }

  player.guarding = true;
  player.action = "guard";
});

function stopPlayerGuard() {
  player.guarding = false;

  if (player.action === "guard") {
    player.action = "idle";
  }
}

guardButton.addEventListener("pointerup", stopPlayerGuard);
guardButton.addEventListener("pointerleave", stopPlayerGuard);
guardButton.addEventListener("pointercancel", stopPlayerGuard);

punchButton.addEventListener("pointerdown", function () {
  startPlayerAttack("punch");
});

kickButton.addEventListener("pointerdown", function () {
  startPlayerAttack("kick");
});

function startPlayerAttack(action) {
  if (roundOver) {
    return;
  }

  if (player.action === "punch" || player.action === "kick") {
    return;
  }

  player.guarding = false;
  player.action = action;
  player.actionTime = 0.25;

  resolveAttack(action);
}

function finishRoundIfNeeded() {
  if (player.health <= 0) {
    player.health = 0;
    winner = "CPU";
    roundOver = true;
  } else if (cpu.health <= 0) {
    cpu.health = 0;
    winner = "PLAYER";
    roundOver = true;
  }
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

    cpu.health = Math.max(0, cpu.health - damage);
    console.log(action + " hit. CPU health: " + cpu.health);
    finishRoundIfNeeded();
  }
}

function startCpuAttack(action) {
  if (roundOver || cpu.attacking) {
    return;
  }

  cpu.attacking = true;
  cpu.guarding = false;
  cpu.action = action;
  cpu.actionTime = 0.25;

  resolveCpuAttack(action);
}

function resolveCpuAttack(action) {
  const distance = Math.abs(player.x - cpu.x);
  let range = 100;
  let damage = 6;

  if (action === "kick") {
    range = 125;
    damage = 10;
  }

  if (distance <= range) {
    if (player.guarding) {
      damage = damage * 0.25;
    }

    player.health = Math.max(0, player.health - damage);
    console.log(action + " hit the player. Health: " + player.health);
    finishRoundIfNeeded();
  }
}

function updateCpu(deltaTime) {
  if (roundOver) {
    return;
  }

  const distance = player.x - cpu.x;
  const absoluteDistance = Math.abs(distance);

  if (cpu.actionTime > 0) {
    cpu.actionTime = cpu.actionTime - deltaTime;

    if (cpu.actionTime <= 0) {
      cpu.actionTime = 0;
      cpu.attacking = false;

      if (!cpu.guarding) {
        cpu.action = "idle";
      }
    }
  }

  if (cpu.guarding) {
    cpu.guardTime = cpu.guardTime - deltaTime;

    if (cpu.guardTime <= 0) {
      cpu.guarding = false;
      cpu.action = "idle";
      cpu.decisionTime = 0.4;
    }
  }

  if (cpu.attacking || cpu.guarding) {
    return;
  }

  // Move toward the player until close enough to attack.
  if (absoluteDistance > 125) {
    const direction = distance > 0 ? 1 : -1;
    cpu.x = cpu.x + direction * 120 * deltaTime;
    cpu.x = Math.max(35, Math.min(canvas.width - 35, cpu.x));
    return;
  }

  cpu.decisionTime = cpu.decisionTime - deltaTime;

  if (cpu.decisionTime > 0) {
    return;
  }

  cpu.decisionTime = 0.7 + Math.random() * 0.8;

  const choice = Math.floor(Math.random() * 3);

  if (choice === 0) {
    startCpuAttack("punch");
  } else if (choice === 1) {
    startCpuAttack("kick");
  } else {
    cpu.guarding = true;
    cpu.guardTime = 0.5 + Math.random() * 0.7;
    cpu.action = "guard";
  }
}

function restartRound() {
  player.x = 250;
  player.y = 430;
  player.facing = 1;
  player.velocityY = 0;
  player.onGround = true;
  player.health = 100;
  player.action = "idle";
  player.actionTime = 0;
  player.guarding = false;
  player.bobY = 0;

  cpu.x = 720;
  cpu.y = 430;
  cpu.facing = -1;
  cpu.health = 100;
  cpu.action = "idle";
  cpu.actionTime = 0;
  cpu.guarding = false;
  cpu.guardTime = 0;
  cpu.decisionTime = 0.8;
  cpu.attacking = false;
  cpu.bobY = 0;

  roundOver = false;
  winner = "";
}

canvas.addEventListener("pointerdown", function () {
  if (roundOver) {
    restartRound();
  }
});

let previousTime = 0;

function gameLoop(time) {
  const deltaTime = Math.min((time - previousTime) / 1000, 0.033);
  previousTime = time;

  if (!roundOver) {
    let moveX = joystick.x;

    if (keysPressed.ArrowLeft || keysPressed.ArrowRight) {
      moveX = 0;

      if (keysPressed.ArrowLeft && !keysPressed.ArrowRight) {
        moveX = -1;
      }

      if (keysPressed.ArrowRight && !keysPressed.ArrowLeft) {
        moveX = 1;
      }
    }

    player.x = player.x + moveX * player.speed * deltaTime;
    player.x = Math.max(35, Math.min(canvas.width - 35, player.x));

    if (
      (joystick.y < -0.6 || keysPressed.ArrowUp) &&
      player.onGround
    ) {
      player.velocityY = -520;
      player.onGround = false;
    }

    if (!player.onGround) {
      player.y = player.y + player.velocityY * deltaTime;
      player.velocityY = player.velocityY + 1400 * deltaTime;

      if (player.y >= 430) {
        player.y = 430;
        player.velocityY = 0;
        player.onGround = true;
      }
    }

    updateCpu(deltaTime);

    // Keep fighters from passing through each other.
    const spacing = 48;
    const horizontalDistance = cpu.x - player.x;

    if (Math.abs(horizontalDistance) < spacing) {
      if (horizontalDistance >= 0) {
        cpu.x = player.x + spacing;
      } else {
        cpu.x = player.x - spacing;
      }

      cpu.x = Math.max(35, Math.min(canvas.width - 35, cpu.x));
    }

    // Face each other, including after they switch sides.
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
        player.actionTime = 0;

        if (player.guarding) {
          player.action = "guard";
        } else {
          player.action = "idle";
        }
      }
    }
  }

  drawArena();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
