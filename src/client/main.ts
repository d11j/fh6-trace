import { AppScene } from './scene';
import { VehicleMarker } from './vehicle';
import { TelemetryClient } from './telemetry';
import { HudManager } from './hud';

function initApp(): void {
  // 1. Initialize 3D Scene
  const appScene = new AppScene('webgl-canvas');

  // 2. Initialize Vehicle Marker at Origin
  const vehicle = new VehicleMarker('triangle');
  vehicle.addToScene(appScene.scene);

  // 3. Initialize Telemetry WebSocket Client
  const telemetryClient = new TelemetryClient('ws://localhost:8080');

  // 4. Initialize HUD Manager
  const hud = new HudManager(telemetryClient, vehicle);

  // 5. Reset Camera Button
  const resetBtn = document.getElementById('reset-cam-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      appScene.resetCamera();
    });
  }

  // 6. Handle Telemetry Packets
  telemetryClient.onTelemetry((packet, deltaT) => {
    // Phase 2 requirement: Position remains fixed at origin (0,0,0)
    // Update posture rotation (Yaw, Pitch, Roll)
    vehicle.setRotation(packet.yaw, packet.pitch, packet.roll);

    // Update Velocity and Acceleration vector arrows
    vehicle.updateVectors(
      packet.velocityX, packet.velocityY, packet.velocityZ,
      packet.accelerationX, packet.accelerationY, packet.accelerationZ
    );

    // Update HUD
    hud.updateTelemetry(packet, deltaT);
  });

  // Handle Connection Status Updates
  telemetryClient.onStatus((status) => {
    hud.updateStatus(status);
  });

  telemetryClient.onConnectionChange((connected) => {
    if (!connected) {
      hud.setDisconnected();
    }
  });

  // Connect WebSocket
  telemetryClient.connect();

  // 7. Render Loop
  appScene.startAnimationLoop();

  console.log('[Phase 2] Telemetry Visualizer initialized successfully.');
}

window.addEventListener('DOMContentLoaded', () => {
  initApp();
});
