import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TelemetryRecorder } from '../../src/server/recorder';
import { ForzaTelemetryPacket } from '../../src/shared/types';
import * as fs from 'fs';
import * as path from 'path';

function createDummyPacket(): ForzaTelemetryPacket {
  return {
    isRaceOn: true,
    timestampMS: 5000,
    engineMaxRpm: 8000,
    engineIdleRpm: 1000,
    currentEngineRpm: 4000,
    accelerationX: 0,
    accelerationY: 0,
    accelerationZ: 0,
    velocityX: 0,
    velocityY: 0,
    velocityZ: 10,
    angularVelocityX: 0,
    angularVelocityY: 0,
    angularVelocityZ: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    normalizedSuspensionTravelFrontLeft: 0,
    normalizedSuspensionTravelFrontRight: 0,
    normalizedSuspensionTravelRearLeft: 0,
    normalizedSuspensionTravelRearRight: 0,
    tireSlipRatioFrontLeft: 0,
    tireSlipRatioFrontRight: 0,
    tireSlipRatioRearLeft: 0,
    tireSlipRatioRearRight: 0,
    wheelRotationSpeedFrontLeft: 0,
    wheelRotationSpeedFrontRight: 0,
    wheelRotationSpeedRearLeft: 0,
    wheelRotationSpeedRearRight: 0,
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
    suspensionTravelMetersFrontLeft: 0,
    suspensionTravelMetersFrontRight: 0,
    suspensionTravelMetersRearLeft: 0,
    suspensionTravelMetersRearRight: 0,
    carOrdinal: 1,
    carClass: 2,
    carPerformanceIndex: 600,
    drivetrainType: 1,
    numCylinders: 4,
    carGroup: 0,
    smashableVelDiff: 0,
    smashableMass: 0,
    positionX: 10,
    positionY: 2,
    positionZ: 30,
    speed: 10,
    power: 100000,
    torque: 200,
    tireTempFrontLeft: 80,
    tireTempFrontRight: 80,
    tireTempRearLeft: 80,
    tireTempRearRight: 80,
    boost: 0,
    fuel: 1.0,
    distanceTraveled: 50,
    bestLap: 0,
    lastLap: 0,
    currentLap: 1,
    currentRaceTime: 5,
    lapNumber: 1,
    racePosition: 1,
    accel: 150,
    brake: 0,
    clutch: 0,
    handBrake: 0,
    gear: 2,
    steer: 0,
    normalizedDrivingLine: 0,
    normalizedAIBrakeDifference: 0,
  };
}

describe('TelemetryRecorder', () => {
  const tempLogsDir = path.join(__dirname, '../../logs/test_recorder_logs');
  let recorder: TelemetryRecorder;

  beforeEach(() => {
    recorder = new TelemetryRecorder(tempLogsDir);
  });

  afterEach(() => {
    if (recorder) {
      recorder.stopRecording();
    }
    if (fs.existsSync(tempLogsDir)) {
      fs.rmSync(tempLogsDir, { recursive: true, force: true });
    }
  });

  it('should initialize status as not recording', () => {
    const status = recorder.getStatus();
    expect(status.isRecording).toBe(false);
    expect(status.frameCount).toBe(0);
  });

  it('should start recording, write packets, and stop recording correctly', () => {
    const filePath = recorder.startRecording();
    expect(recorder.getStatus().isRecording).toBe(true);
    expect(fs.existsSync(filePath)).toBe(true);

    const packet1 = createDummyPacket();
    const packet2 = createDummyPacket();
    packet2.timestampMS = 5016;

    recorder.writePacket(packet1);
    recorder.writePacket(packet2);

    expect(recorder.getStatus().frameCount).toBe(2);

    const result = recorder.stopRecording();
    expect(result.filePath).toBe(filePath);
    expect(result.frames).toBe(2);
    expect(recorder.getStatus().isRecording).toBe(false);

    // Verify content written synchronously to file
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.trim().split('\n');
    expect(lines.length).toBe(2);

    const parsed1 = JSON.parse(lines[0]);
    expect(parsed1.timestampMS).toBe(5000);
  });

  it('should return existing filePath if startRecording is called while already recording', () => {
    const path1 = recorder.startRecording();
    const path2 = recorder.startRecording();
    expect(path1).toBe(path2);
  });

  it('should safely ignore writePacket when not recording', () => {
    expect(() => recorder.writePacket(createDummyPacket())).not.toThrow();
    expect(recorder.getStatus().frameCount).toBe(0);
  });
});
