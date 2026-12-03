const canvas = document.querySelector("#gameCanvas");
const context = canvas.getContext("2d");

canvas.width = 960;
canvas.height = 540;

const player = {
  rage: 100,
  ultimateCharging: false,
  ultimateCharge: 0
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

function resetJoystick() {
  joystick.pointerId = null;
  joystick.heldSince = null;
  joystick.x = 0;
  joystick.y = 0;
  player.ultimateCharging = false;
  stickKnob.style.transform = "translate(0px, 0px)";
}

movementStick.addEventListener("pointerdown", (event) => {
  movementStick.setPointerCapture(event.pointerId);
  joystick.pointerId = event.pointerId;
  joystick.startX = event.clientX;
  joystick.startY = event.clientY;
  joystick.heldSince = performance.now();
});

movementStick.addEventListener("pointermove", (event) => {
  if (event.pointerId !== joystick.pointerId) return;

  const dx = event.clientX - joystick.startX;
  const dy = event.clientY - joystick.startY;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const limit = 28;
  const scale = distance > limit ? limit / distance : 1;
  const knobX = dx * scale;
  const knobY = dy * scale;

  joystick.x = knobX / limit;
  joystick.y = knobY / limit;

  stickKnob.style.transform =
    `translate(${knobX}px, ${knobY}px)`;

  if (distance > 8) {
    player.ultimateCharging = false;
  }
});

movementStick.addEventListener("pointerup", (event) => {
  if (event.pointerId !== joystick.pointerId) return;

  if (player.ultimateCharging) {
    console.log("Player ultimate activated!");
  }

  resetJoystick();
});

movementStick.addEventListener("pointercancel", resetJoystick);

function drawReactor(x, y) {
  // Soft glow behind the reactor
  const glow = context.createRadialGradient(x, y, 10, x, y, 100);
  glow.addColorStop(0, "rgba(66, 217, 208, 0.35)");
  glow.addColorStop(1, "rgba(66, 217, 208, 0)");

  context.fillStyle = glow;
  context.fillRect(x - 100, y - 100, 200, 200);

  // Reactor body
  context.fillStyle = "#353d48";
  context.fillRect(x - 35, y - 75, 70, 150);

  // Glowing center
  context.fillStyle = "#42d9d0";
  context.fillRect(x - 10, y - 55, 20, 110);

  // Reactor supports
  context.fillStyle = "#788391";
  context.fillRect(x - 50, y - 85, 100, 10);
  context.fillRect(x - 50, y + 75, 100, 10);
}

function drawArena() {
  context.clearRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#20242d";
  context.fillRect(0, 0, canvas.width, canvas.height);

  drawReactor(160, 300);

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
}
drawArena();
