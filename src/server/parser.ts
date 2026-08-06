import { ForzaTelemetryPacket } from '../shared/types.js';

/**
 * Parse binary UDP buffer received from Forza Horizon 6 Data Out.
 */
export function parseForzaPacket(buffer: Buffer): ForzaTelemetryPacket | null {
  if (buffer.length < 311) {
    return null;
  }

  let offset = 0;
  const readF32 = () => buffer.readFloatLE((offset += 4) - 4);
  const readS32 = () => buffer.readInt32LE((offset += 4) - 4);
  const readU32 = () => buffer.readUInt32LE((offset += 4) - 4);
  const readU16 = () => buffer.readUInt16LE((offset += 2) - 2);
  const readU8 = () => buffer.readUInt8(offset++);
  const readS8 = () => buffer.readInt8(offset++);

  const isRaceOn = readU32() === 1;
  const timestampMS = readU32();
  const engineMaxRpm = readF32();
  const engineIdleRpm = readF32();
  const currentEngineRpm = readF32();
  const accelerationX = readF32();
  const accelerationY = readF32();
  const accelerationZ = readF32();
  const velocityX = readF32();
  const velocityY = readF32();
  const velocityZ = readF32();
  const angularVelocityX = readF32();
  const angularVelocityY = readF32();
  const angularVelocityZ = readF32();
  const yaw = readF32();
  const pitch = readF32();
  const roll = readF32();
  const normalizedSuspensionTravelFrontLeft = readF32();
  const normalizedSuspensionTravelFrontRight = readF32();
  const normalizedSuspensionTravelRearLeft = readF32();
  const normalizedSuspensionTravelRearRight = readF32();
  const tireSlipRatioFrontLeft = readF32();
  const tireSlipRatioFrontRight = readF32();
  const tireSlipRatioRearLeft = readF32();
  const tireSlipRatioRearRight = readF32();
  const wheelRotationSpeedFrontLeft = readF32();
  const wheelRotationSpeedFrontRight = readF32();
  const wheelRotationSpeedRearLeft = readF32();
  const wheelRotationSpeedRearRight = readF32();
  const wheelOnRumbleStripFrontLeft = readS32() === 1;
  const wheelOnRumbleStripFrontRight = readS32() === 1;
  const wheelOnRumbleStripRearLeft = readS32() === 1;
  const wheelOnRumbleStripRearRight = readS32() === 1;
  const wheelInPuddleFrontLeft = readS32() === 1;
  const wheelInPuddleFrontRight = readS32() === 1;
  const wheelInPuddleRearLeft = readS32() === 1;
  const wheelInPuddleRearRight = readS32() === 1;
  const surfaceRumbleFrontLeft = readF32();
  const surfaceRumbleFrontRight = readF32();
  const surfaceRumbleRearLeft = readF32();
  const surfaceRumbleRearRight = readF32();
  const tireSlipAngleFrontLeft = readF32();
  const tireSlipAngleFrontRight = readF32();
  const tireSlipAngleRearLeft = readF32();
  const tireSlipAngleRearRight = readF32();
  const tireCombinedSlipFrontLeft = readF32();
  const tireCombinedSlipFrontRight = readF32();
  const tireCombinedSlipRearLeft = readF32();
  const tireCombinedSlipRearRight = readF32();
  const suspensionTravelMetersFrontLeft = readF32();
  const suspensionTravelMetersFrontRight = readF32();
  const suspensionTravelMetersRearLeft = readF32();
  const suspensionTravelMetersRearRight = readF32();
  const carOrdinal = readS32();
  const carClass = readS32();
  const carPerformanceIndex = readS32();
  const drivetrainType = readS32();
  const numCylinders = readS32();
  const carGroup = readU32();
  const smashableVelDiff = readF32();
  const smashableMass = readF32();
  const positionX = readF32();
  const positionY = readF32();
  const positionZ = readF32();
  const speed = readF32();
  const power = readF32();
  const torque = readF32();
  const tireTempFrontLeft = readF32();
  const tireTempFrontRight = readF32();
  const tireTempRearLeft = readF32();
  const tireTempRearRight = readF32();
  const boost = readF32();
  const fuel = readF32();
  const distanceTraveled = readF32();
  const bestLap = readF32();
  const lastLap = readF32();
  const currentLap = readF32();
  const currentRaceTime = readF32();

  const hasV2Fields = buffer.length >= 311;
  const lapNumber = hasV2Fields ? readU16() : 0;
  const racePosition = hasV2Fields ? readU8() : 0;
  const accel = hasV2Fields ? readU8() : 0;
  const brake = hasV2Fields ? readU8() : 0;
  const clutch = hasV2Fields ? readU8() : 0;
  const handBrake = hasV2Fields ? readU8() : 0;
  const gear = hasV2Fields ? readU8() : 0;
  const steer = hasV2Fields ? readS8() : 0;
  const normalizedDrivingLine = hasV2Fields ? readS8() : 0;
  const normalizedAIBrakeDifference = hasV2Fields ? readS8() : 0;

  return {
    isRaceOn,
    timestampMS,
    engineMaxRpm,
    engineIdleRpm,
    currentEngineRpm,
    accelerationX,
    accelerationY,
    accelerationZ,
    velocityX,
    velocityY,
    velocityZ,
    angularVelocityX,
    angularVelocityY,
    angularVelocityZ,
    yaw,
    pitch,
    roll,
    normalizedSuspensionTravelFrontLeft,
    normalizedSuspensionTravelFrontRight,
    normalizedSuspensionTravelRearLeft,
    normalizedSuspensionTravelRearRight,
    tireSlipRatioFrontLeft,
    tireSlipRatioFrontRight,
    tireSlipRatioRearLeft,
    tireSlipRatioRearRight,
    wheelRotationSpeedFrontLeft,
    wheelRotationSpeedFrontRight,
    wheelRotationSpeedRearLeft,
    wheelRotationSpeedRearRight,
    wheelOnRumbleStripFrontLeft,
    wheelOnRumbleStripFrontRight,
    wheelOnRumbleStripRearLeft,
    wheelOnRumbleStripRearRight,
    wheelInPuddleFrontLeft,
    wheelInPuddleFrontRight,
    wheelInPuddleRearLeft,
    wheelInPuddleRearRight,
    surfaceRumbleFrontLeft,
    surfaceRumbleFrontRight,
    surfaceRumbleRearLeft,
    surfaceRumbleRearRight,
    tireSlipAngleFrontLeft,
    tireSlipAngleFrontRight,
    tireSlipAngleRearLeft,
    tireSlipAngleRearRight,
    tireCombinedSlipFrontLeft,
    tireCombinedSlipFrontRight,
    tireCombinedSlipRearLeft,
    tireCombinedSlipRearRight,
    suspensionTravelMetersFrontLeft,
    suspensionTravelMetersFrontRight,
    suspensionTravelMetersRearLeft,
    suspensionTravelMetersRearRight,
    carOrdinal,
    carClass,
    carPerformanceIndex,
    drivetrainType,
    numCylinders,
    carGroup,
    smashableVelDiff,
    smashableMass,
    positionX,
    positionY,
    positionZ,
    speed,
    power,
    torque,
    tireTempFrontLeft,
    tireTempFrontRight,
    tireTempRearLeft,
    tireTempRearRight,
    boost,
    fuel,
    distanceTraveled,
    bestLap,
    lastLap,
    currentLap,
    currentRaceTime,
    lapNumber,
    racePosition,
    accel,
    brake,
    clutch,
    handBrake,
    gear,
    steer,
    normalizedDrivingLine,
    normalizedAIBrakeDifference
  };
}
