import { describe, it, expect, beforeEach } from 'vitest';
import { AbsolutePositionTracker } from '../../src/client/positionTracker';
import { ForzaTelemetryPacket } from '../../src/shared/types';

// Helper to create a base mock Forza packet
function createMockPacket(overrides: Partial<ForzaTelemetryPacket> = {}): ForzaTelemetryPacket {
  return {
    isRaceOn: true,
    timestampMS: 1000,
    engineMaxRpm: 8000,
    engineIdleRpm: 1000,
    currentEngineRpm: 3000,
    accelerationX: 0,
    accelerationY: 0,
    accelerationZ: 0,
    velocityX: 0,
    velocityY: 0,
    velocityZ: 0,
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
    carClass: 3,
    carPerformanceIndex: 500,
    drivetrainType: 1,
    numCylinders: 6,
    carGroup: 0,
    smashableVelDiff: 0,
    smashableMass: 0,
    positionX: 500.0,
    positionY: 10.0,
    positionZ: 200.0,
    speed: 15.0,
    power: 200000,
    torque: 300,
    tireTempFrontLeft: 80,
    tireTempFrontRight: 80,
    tireTempRearLeft: 80,
    tireTempRearRight: 80,
    boost: 0,
    fuel: 1.0,
    distanceTraveled: 100,
    bestLap: 0,
    lastLap: 0,
    currentLap: 10,
    currentRaceTime: 10,
    lapNumber: 1,
    racePosition: 1,
    accel: 200,
    brake: 0,
    clutch: 0,
    handBrake: 0,
    gear: 3,
    steer: 0,
    normalizedDrivingLine: 0,
    normalizedAIBrakeDifference: 0,
    ...overrides,
  };
}

describe('AbsolutePositionTracker', () => {
  let tracker: AbsolutePositionTracker;

  beforeEach(() => {
    tracker = new AbsolutePositionTracker();
  });

  it('should initialize session origin on first update packet and return scene position (0,0,0)', () => {
    const packet = createMockPacket({
      positionX: 100,
      positionY: 20,
      positionZ: 300,
    });

    const point = tracker.update(packet);

    expect(point.state).toBe('Normal');
    // Scene position should be zeroed relative to first frame origin
    expect(point.position.x).toBeCloseTo(0);
    expect(point.position.y).toBeCloseTo(0);
    expect(point.position.z).toBeCloseTo(0);

    // Forza Z=300 maps to Three.js Z=-300 for raw absolute coordinates
    expect(point.rawPosition.x).toBeCloseTo(100);
    expect(point.rawPosition.y).toBeCloseTo(20);
    expect(point.rawPosition.z).toBeCloseTo(-300);
  });

  it('should handle Paused state when isRaceOn is false', () => {
    const packet = createMockPacket({ isRaceOn: false });
    const point = tracker.update(packet);

    expect(point.state).toBe('Paused');
  });

  it('should accumulate relative distance on consecutive normal updates', () => {
    // Frame 1: Origin set at (100, 0, 0)
    tracker.update(createMockPacket({ timestampMS: 1000, positionX: 100, positionY: 0, positionZ: 0 }));

    // Frame 2: Move +10m on X axis (110, 0, 0)
    const point2 = tracker.update(createMockPacket({ timestampMS: 1016, positionX: 110, positionY: 0, positionZ: 0 }));

    expect(point2.state).toBe('Normal');
    expect(point2.position.x).toBeCloseTo(10);
    expect(point2.deltaDistance).toBeCloseTo(10);
    expect(tracker.getTotalDistance()).toBeCloseTo(10);

    // Frame 3: Move another +5m on X axis (115, 0, 0)
    const point3 = tracker.update(createMockPacket({ timestampMS: 1033, positionX: 115, positionY: 0, positionZ: 0 }));

    expect(point3.position.x).toBeCloseTo(15);
    expect(point3.deltaDistance).toBeCloseTo(5);
    expect(tracker.getTotalDistance()).toBeCloseTo(15);
  });

  it('should detect Rewind state when delta distance exceeds 15m', () => {
    tracker.update(createMockPacket({ timestampMS: 1000, positionX: 100, positionY: 0, positionZ: 0 }));
    
    // Jump 20 meters backwards/forwards in one frame
    const point = tracker.update(createMockPacket({ timestampMS: 1016, positionX: 120, positionY: 0, positionZ: 0 }));

    expect(point.state).toBe('Rewind');
    expect(point.deltaDistance).toBeCloseTo(20);
  });

  it('should detect Warp state when delta distance exceeds 520m and re-anchor session origin', () => {
    // Frame 1: Origin set at (100, 0, 0)
    tracker.update(createMockPacket({ timestampMS: 1000, positionX: 100, positionY: 0, positionZ: 0 }));
    tracker.update(createMockPacket({ timestampMS: 1016, positionX: 105, positionY: 0, positionZ: 0 }));

    expect(tracker.getTotalDistance()).toBeCloseTo(5);

    // Fast travel / Warp to new position (1000, 0, 0) -> delta = 895m (>520m)
    const pointWarp = tracker.update(createMockPacket({ timestampMS: 1033, positionX: 1000, positionY: 0, positionZ: 0 }));

    expect(pointWarp.state).toBe('Warp');
    // Origin re-anchored at 1000, position reset to (0,0,0)
    expect(pointWarp.position.x).toBeCloseTo(0);
    expect(tracker.getTotalDistance()).toBeCloseTo(0);
  });

  it('should reset internal state properly on reset() call', () => {
    tracker.update(createMockPacket({ timestampMS: 1000, positionX: 100, positionY: 0, positionZ: 0 }));
    tracker.update(createMockPacket({ timestampMS: 1016, positionX: 110, positionY: 0, positionZ: 0 }));

    tracker.reset();

    expect(tracker.getState()).toBe('Normal');
    expect(tracker.getTotalDistance()).toBe(0);
    expect(tracker.getPosition().x).toBe(0);

    // First update after reset should re-lock origin
    const point = tracker.update(createMockPacket({ timestampMS: 2000, positionX: 500, positionY: 0, positionZ: 0 }));
    expect(point.position.x).toBe(0);
    expect(point.rawPosition.x).toBe(500);
  });
});
