import { AppScene } from './scene';
import { VehicleMarker } from './vehicle';
import { TelemetryClient } from './telemetry';
import { HudManager } from './hud';
import { AbsolutePositionTracker } from './positionTracker';
import { TrajectoryRenderer } from './trajectory';
import { DebugInspector } from './debugInspector';

function initApp(): void {
  // 1. Initialize 3D Scene
  const appScene = new AppScene('webgl-canvas');

  // 2. Initialize Vehicle Marker at Origin
  const vehicle = new VehicleMarker('triangle');
  vehicle.addToScene(appScene.scene);

  // 3. Initialize Absolute Position Tracker & Trajectory Renderer
  const positionTracker = new AbsolutePositionTracker();
  const trajectory = new TrajectoryRenderer(appScene.scene);

  // Initialize Debug Packet Inspector (Full 90 Fields Viewer)
  const debugInspector = new DebugInspector();

  // Handle window resize for Trajectory LineMaterial resolution
  appScene.onResize((width, height) => {
    trajectory.onWindowResize(width, height);
  });

  // 4. Initialize Telemetry WebSocket Client
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsHost = window.location.hostname || 'localhost';
  const telemetryClient = new TelemetryClient(`${wsProtocol}//${wsHost}:8080`);

  // 5. Initialize HUD Manager
  const hud = new HudManager(telemetryClient, vehicle);

  // Bind HUD Camera Mode switcher
  hud.onCameraModeChange((mode) => {
    appScene.setCameraMode(mode);
  });

  // Bind Trajectory Retention change
  hud.onRetentionChange((points) => {
    trajectory.setMaxRetentionPoints(points);
  });

  // Bind Dynamic Grid Mode change
  hud.onGridModeChange((mode) => {
    appScene.gridManager.setGridMode(mode);
  });

  // Bind Height Guide toggle change
  hud.onHeightGuideChange((show) => {
    appScene.gridManager.setShowHeightGuide(show);
  });

  // Bind Clear Trajectory button
  hud.onClearTrajectory(() => {
    trajectory.clear();
    positionTracker.reset();
    vehicle.setPosition(0, 0, 0);
    appScene.gridManager.reset();
    appScene.resetCamera(vehicle.group.position);
  });

  // 6. Reset Camera View Button
  const resetBtn = document.getElementById('reset-cam-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      appScene.resetCamera(vehicle.group.position);
    });
  }

  // 7. Handle Telemetry Packets (60Hz)
  telemetryClient.onTelemetry((packet, deltaT) => {
    // Update Debug Telemetry Packet Inspector
    debugInspector.update(packet);

    // 1) Absolute Position Tracking (World position calculation)
    const integrated = positionTracker.update(packet);

    // 2) Update Telemetry & Calculated HUD (Always update HUD even when paused)
    hud.updateTelemetry(packet, deltaT);
    hud.updateCalculated(integrated, positionTracker.getTotalDistance());

    // Skip 3D trajectory updates & marker movement when paused
    if (!packet.isRaceOn || integrated.state === 'Paused') {
      return;
    }

    // 3) Handle Warp (Fast Travel / Teleport detection >520m)
    if (integrated.state === 'Warp') {
      console.log(`[main.ts] Warp detected! Jump distance: ${integrated.deltaDistance.toFixed(2)}m. Resetting trajectory and session origin.`);
      trajectory.clear();
      appScene.gridManager.reset();
    }

    // 3) Update Vehicle Marker position & posture rotation
    vehicle.setPosition(integrated.position.x, integrated.position.y, integrated.position.z);
    vehicle.setRotation(packet.yaw, packet.pitch, packet.roll);

    // 3) Update Vector Arrows (Velocity & Acceleration)
    vehicle.updateVectors(
      packet.velocityX, packet.velocityY, packet.velocityZ,
      packet.accelerationX, packet.accelerationY, packet.accelerationZ
    );

    // 4) Add Point to 3D Trajectory Heatmap Line
    trajectory.addPoint(integrated);

    // 5) Update Dynamic Grid position & elevation reference
    appScene.updateGrid(integrated.position);

    // 6) Update Follow/Chase Camera position
    appScene.updateCamera(integrated.position, packet.yaw);

    // 7) Update Telemetry & Calculated HUD
    hud.updateTelemetry(packet, deltaT);
    hud.updateCalculated(integrated, positionTracker.getTotalDistance());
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

  // 8. Render Loop
  appScene.startAnimationLoop();

  console.log('[Phase 3] Absolute Position Tracker & Trajectory Visualizer initialized successfully.');
}

window.addEventListener('DOMContentLoaded', () => {
  initApp();
});
