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
  bobY: 0
};

const cpu = {
  x: 720,
  y: 430,
  facing: -1,
  bobY: 0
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
  context.save();
  context.translate(fighter.x, fighter.y + fighter.bobY);
  context.scale(fighter.facing, 1);

  // Head
  context.fillStyle = "#e8b48e";
  context.beginPath();
  context.arc(0, -98, 15, 0, Math.PI * 2);
  context.fill();

  // Torso
  context.fillStyle = color;
  context.fillRect(-17, -80, 34, 45);

  // Arms held up in a fighting guard
  context.strokeStyle = color;
  context.lineWidth = 10;
  context.lineCap = "round";

  context.beginPath();
  context.moveTo(-10, -70);
  context.lineTo(-25, -57);
  context.lineTo(-28, -43);
  context.stroke();

  context.beginPath();
  context.moveTo(10, -70);
  context.lineTo(23, -83);
  context.lineTo(32, -78);
  context.stroke();

  // Legs in a slightly bent stance
  context.lineWidth = 12;

  context.beginPath();
  context.moveTo(-9, -38);
  context.lineTo(-17, -19);
  context.lineTo(-24, 0);
  context.stroke();

  context.beginPath();
  context.moveTo(9, -38);
  context.lineTo(17, -20);
  context.lineTo(25, 0);
  context.stroke();

  context.restore();
}

function drawArena() {
  context.clearRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#20242d";
  context.fillRect(0, 0, canvas.width, canvas.height);

  // Removed drawReactor(160, 300) so the arena stays clear.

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

let previousTime = 0;

function gameLoop(time) {
  const deltaTime = Math.min((time - previousTime) / 1000, 0.033);
  previousTime = time;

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

  if (cpu.x >= player.x) {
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

  drawArena();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
