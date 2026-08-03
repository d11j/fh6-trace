import { AppScene } from './scene';
import { VehicleMarker } from './vehicle';

function initApp(): void {
  // Initialize 3D Scene
  const appScene = new AppScene('webgl-canvas');

  // Initialize Vehicle Marker at Origin
  const vehicle = new VehicleMarker();
  vehicle.addToScene(appScene.scene);

  // HUD Elements
  const fpsEl = document.getElementById('hud-fps');
  const camPosEl = document.getElementById('hud-cam-pos');
  const resetBtn = document.getElementById('reset-cam-btn');

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      appScene.resetCamera();
    });
  }

  // Animation & HUD Update Loop
  appScene.startAnimationLoop((fps) => {
    if (fpsEl) {
      fpsEl.textContent = `${fps}`;
    }

    if (camPosEl) {
      const pos = appScene.camera.position;
      camPosEl.textContent = `X:${pos.x.toFixed(1)}, Y:${pos.y.toFixed(1)}, Z:${pos.z.toFixed(1)}`;
    }
  });

  console.log('[Phase 1] 3D Visualizer initialized successfully.');
}

window.addEventListener('DOMContentLoaded', () => {
  initApp();
});
