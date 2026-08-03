import { ForzaTelemetryPacket } from '../shared/types';
import * as fs from 'fs';
import * as path from 'path';

export class MockTelemetryGenerator {
  private time = 0;
  private timestampMS = 10000;
  private intervalId: NodeJS.Timeout | null = null;
  private onPacketCallback: ((packet: ForzaTelemetryPacket) => void) | null = null;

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
    const accelY = 9.81 + 0.5 * Math.sin(t * 0.5);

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
      speed: speedMs,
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
    const stream = fs.createWriteStream(filePath, { flags: 'w' });
    const totalFrames = durationSeconds * 60;
    const deltaMs = 16; // ~60Hz

    for (let i = 0; i < totalFrames; i++) {
      const packet = generator.generateNextPacket(deltaMs);
      stream.write(JSON.stringify(packet) + '\n');
    }

    stream.end();
    console.log(`[MockGenerator] Created sample log file: ${filePath} (${totalFrames} frames)`);
  }
}
