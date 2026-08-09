import { ForzaTelemetryPacket } from '../shared/types.js';
import * as fs from 'fs';
import * as path from 'path';

export class MockTelemetryGenerator {
  private time = 0;
  private timestampMS = 10000;
  private intervalId: NodeJS.Timeout | null = null;
  private onPacketCallback: ((packet: ForzaTelemetryPacket) => void) | null = null;

  // Absolute world position state (meters)
  private positionX = 1200.0;
  private positionY = 45.0;
  private positionZ = -800.0;

  constructor() {}

  public start(onPacket: (packet: ForzaTelemetryPacket) => void, hertz = 60): void {
    this.stop();
    this.onPacketCallback = onPacket;
    const intervalMs = Math.floor(1000 / hertz);

    this.intervalId = setInterval(() => {
      const packet = this.generateNextPacket(intervalMs);
      if (this.onPacketCallback) {
        this.onPacketCallback(packet);
      }
    }, intervalMs);

    console.log(`[MockGenerator] Started mock telemetry stream at ${hertz}Hz`);
  }

  public stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private generateNextPacket(deltaMs: number): ForzaTelemetryPacket {
    this.timestampMS += deltaMs;
    this.time += deltaMs / 1000;

    const t = this.time;

    // Simulate circular & slalom circuit driving
    // Speed fluctuates between 40 km/h (11 m/s) and 180 km/h (50 m/s)
    const speedKmh = 90 + 50 * Math.sin(t * 0.1) + 20 * Math.cos(t * 0.3);
    const speedMs = speedKmh / 3.6;

    // Yaw rotation rate (rad/s) creating a circuit loop shape
    const yawRate = 0.3 * Math.sin(t * 0.2) + 0.15 * Math.cos(t * 0.5);
    const yaw = (t * 0.25 + 0.5 * Math.sin(t * 0.1)) % (2 * Math.PI);

    // Pitch and Roll based on acceleration and turning
    const pitch = -0.05 * Math.cos(t * 0.3); // Nose dips on brake, rises on acceleration
    const roll = 0.08 * Math.sin(t * 0.2);   // Lean into corners

    // Local velocity vector (+Z is forward in Forza local frame)
    const velocityZ = speedMs * 0.98;
    const velocityX = speedMs * 0.15 * Math.sin(t * 0.4);
    const velocityY = 0.1 * Math.sin(t * 0.5);

    // Acceleration vector (m/s^2, +Z is forward in Forza local frame)
    const accelZ = 2.0 * Math.cos(t * 0.3);
    const accelX = 4.0 * Math.sin(t * 0.2);
    const accelY = 0.5 * Math.sin(t * 0.5);

    // Integrate absolute world position (m)
    const dt = deltaMs / 1000;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const worldVx = velocityZ * sinYaw + velocityX * cosYaw;
    const worldVz = velocityZ * cosYaw - velocityX * sinYaw;
    const worldVy = velocityY;

    this.positionX += worldVx * dt;
    this.positionY += worldVy * dt;
    this.positionZ += worldVz * dt;

    return {
      isRaceOn: true,
      timestampMS: this.timestampMS,
      engineMaxRpm: 8500,
      engineIdleRpm: 900,
      currentEngineRpm: 3000 + 4000 * Math.abs(Math.sin(t * 0.4)),
      accelerationX: accelX,
      accelerationY: accelY,
      accelerationZ: accelZ,
      velocityX: velocityX,
      velocityY: velocityY,
      velocityZ: velocityZ,
      angularVelocityX: 0.02 * Math.sin(t),
      angularVelocityY: yawRate,
      angularVelocityZ: 0.01 * Math.cos(t),
      yaw,
      pitch,
      roll,
      normalizedSuspensionTravelFrontLeft: 0.5,
      normalizedSuspensionTravelFrontRight: 0.5,
      normalizedSuspensionTravelRearLeft: 0.5,
      normalizedSuspensionTravelRearRight: 0.5,
      tireSlipRatioFrontLeft: 0.0,
      tireSlipRatioFrontRight: 0.0,
      tireSlipRatioRearLeft: 0.01,
      tireSlipRatioRearRight: 0.01,
      wheelRotationSpeedFrontLeft: speedMs / 0.33,
      wheelRotationSpeedFrontRight: speedMs / 0.33,
      wheelRotationSpeedRearLeft: speedMs / 0.33,
      wheelRotationSpeedRearRight: speedMs / 0.33,
      wheelOnRumbleStripFrontLeft: false,
      wheelOnRumbleStripFrontRight: false,
      wheelOnRumbleStripRearLeft: false,
      wheelOnRumbleStripRearRight: false,
      wheelInPuddleFrontLeft: false,
      wheelInPuddleFrontRight: false,
      wheelInPuddleRearLeft: false,
      wheelInPuddleRearRight: false,
      surfaceRumbleFrontLeft: 0,
      surfaceRumbleFrontRight: 0,
      surfaceRumbleRearLeft: 0,
      surfaceRumbleRearRight: 0,
      tireSlipAngleFrontLeft: 0,
      tireSlipAngleFrontRight: 0,
      tireSlipAngleRearLeft: 0,
      tireSlipAngleRearRight: 0,
      tireCombinedSlipFrontLeft: 0,
      tireCombinedSlipFrontRight: 0,
      tireCombinedSlipRearLeft: 0,
      tireCombinedSlipRearRight: 0,
      suspensionTravelMetersFrontLeft: 0.15,
      suspensionTravelMetersFrontRight: 0.15,
      suspensionTravelMetersRearLeft: 0.15,
      suspensionTravelMetersRearRight: 0.15,
      carOrdinal: 1001,
      carClass: 3,
      carPerformanceIndex: 750,
      drivetrainType: 2,
      numCylinders: 6,
      carGroup: 0,
      smashableVelDiff: 0,
      smashableMass: 0,
      positionX: this.positionX,
      positionY: this.positionY,
      positionZ: this.positionZ,
      speed: speedMs,
      power: Math.max(0, accelZ * 50000 + 250000),
      torque: Math.max(0, accelZ * 100 + 400),
      tireTempFrontLeft: 85 + 2 * Math.sin(t * 0.1),
      tireTempFrontRight: 85 + 2 * Math.sin(t * 0.1),
      tireTempRearLeft: 87 + 2 * Math.sin(t * 0.1),
      tireTempRearRight: 87 + 2 * Math.sin(t * 0.1),
      boost: Math.max(0, accelZ * 3.5),
      fuel: 0.95,
      distanceTraveled: t * speedMs,
      bestLap: 82.45,
      lastLap: 83.12,
      currentLap: t % 85,
      currentRaceTime: t,
      lapNumber: 1,
      racePosition: 1,
      accel: Math.floor(Math.min(255, Math.max(0, accelZ * 100 + 100))),
      brake: Math.floor(Math.min(255, Math.max(0, -accelZ * 100))),
      clutch: (Math.floor(t * 2) % 10 === 0) ? 220 : 0, // Periodically press clutch during shift
      handBrake: 0,
      gear: (Math.floor(t * 2) % 10 === 0) ? 11 : (speedKmh < 40 ? 2 : speedKmh < 80 ? 3 : speedKmh < 120 ? 4 : 5),
      steer: Math.floor(Math.min(127, Math.max(-127, yawRate * 100))),
      normalizedDrivingLine: 0,
      normalizedAIBrakeDifference: 0,
    };
  }

  /**
   * Helper to generate a pre-recorded sample .jsonl file for testing Replay Engine
   */
  public static createSampleLogFile(filePath: string, durationSeconds = 30): void {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const generator = new MockTelemetryGenerator();
    const totalFrames = durationSeconds * 60;
    const deltaMs = 16; // ~60Hz
    const lines: string[] = [];

    for (let i = 0; i < totalFrames; i++) {
      const packet = generator.generateNextPacket(deltaMs);
      lines.push(JSON.stringify(packet));
    }

    fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf-8');
    console.log(`[MockGenerator] Created sample log file: ${filePath} (${totalFrames} frames)`);
  }
}
