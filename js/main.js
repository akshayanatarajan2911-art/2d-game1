import { Game } from "./game.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const fpsCounter = document.getElementById("fps-counter");

const game = new Game(canvas, ctx);

let lastTime = performance.now();
let fpsTimer = 0;
let frameCount = 0;

function gameLoop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  game.update(dt);
  game.render();

  frameCount++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    const fps = Math.round(frameCount / fpsTimer);
    fpsCounter.textContent = `FPS: ${fps}`;
    frameCount = 0;
    fpsTimer = 0;
  }

  requestAnimationFrame(gameLoop);
}

game.init();
requestAnimationFrame(gameLoop);
