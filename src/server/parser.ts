import { ForzaTelemetryPacket } from '../shared/types';

/**
 * Parse binary UDP buffer received from Forza Horizon / Forza Motorsport Data Out.
 * Supports SLED (311 bytes) and Dash (324 bytes) structure formats.
 */
export function parseForzaPacket(buffer: Buffer): ForzaTelemetryPacket | null {
  // Forza packet length minimum is 232 bytes (SLED header)
  if (buffer.length < 68) {
    return null;
  }

  const isRaceOn = buffer.readInt32LE(0) === 1;
  const timestampMS = buffer.readUInt32LE(4);

  const engineMaxRpm = buffer.readFloatLE(8);
  const engineIdleRpm = buffer.readFloatLE(12);
  const currentEngineRpm = buffer.readFloatLE(16);

  const accelerationX = buffer.readFloatLE(20);
  const accelerationY = buffer.readFloatLE(24);
  const accelerationZ = buffer.readFloatLE(28);

  const velocityX = buffer.readFloatLE(32);
  const velocityY = buffer.readFloatLE(36);
  const velocityZ = buffer.readFloatLE(40);

  const angularVelocityX = buffer.readFloatLE(44);
  const angularVelocityY = buffer.readFloatLE(48);
  const angularVelocityZ = buffer.readFloatLE(52);

  const yaw = buffer.readFloatLE(56);
  const pitch = buffer.readFloatLE(60);
  const roll = buffer.readFloatLE(64);

  // Speed: if Dash mode offset 244 exists, or compute magnitude from velocity vector
  let speed = Math.hypot(velocityX, velocityY, velocityZ);
  if (buffer.length >= 248) {
    const dashSpeed = buffer.readFloatLE(244);
    if (!isNaN(dashSpeed) && dashSpeed > 0) {
      speed = dashSpeed;
    }
  }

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
    speed,
  };
}
