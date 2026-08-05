export interface ForzaTelemetryPacket {
  isRaceOn: boolean; //  = 1 when race is on. = 0 when in menus/race stopped.
  timestampMS: number; // ms Can overflow to 0 eventually
  engineMaxRpm: number; // rpm Engine RPM values
  engineIdleRpm: number; // rpm 
  currentEngineRpm: number; // rpm 
  accelerationX: number; // m/s^2 In the car's local space; X = right, Y = up, Z = forward
  accelerationY: number; // m/s^2 重力加速度は含まれない
  accelerationZ: number; // m/s^2 
  velocityX: number; // m/s In the car's local space; X = right, Y = up, Z = forward
  velocityY: number; // m/s 
  velocityZ: number; // m/s 
  angularVelocityX: number; // rad/s Angular velocity in the car's local space (rad/s); X = pitch, Y = yaw, Z = roll
  angularVelocityY: number; // rad/s 
  angularVelocityZ: number; // rad/s 
  yaw: number; // rad Car orientation (radians) ワールド座標系で、真北が0、東が正、西が負、南が±π
  pitch: number; // rad 
  roll: number; // rad 
  normalizedSuspensionTravelFrontLeft: number; // % Suspension travel normalized: 0.0f = max stretch; 1.0 = max compression
  normalizedSuspensionTravelFrontRight: number; // % 
  normalizedSuspensionTravelRearLeft: number; // % 
  normalizedSuspensionTravelRearRight: number; // % 
  tireSlipRatioFrontLeft: number; // % Tire normalized slip ratio, = 0 means 100% grip and |ratio| > 1.0 means loss of grip.
  tireSlipRatioFrontRight: number; // % 
  tireSlipRatioRearLeft: number; // % 
  tireSlipRatioRearRight: number; // % 
  wheelRotationSpeedFrontLeft: number; // rad/s Wheel rotation speed radians/sec.
  wheelRotationSpeedFrontRight: number; // rad/s 
  wheelRotationSpeedRearLeft: number; // rad/s 
  wheelRotationSpeedRearRight: number; // rad/s 
  wheelOnRumbleStripFrontLeft: boolean; //  = 1 when wheel is on rumble strip, = 0 when off.
  wheelOnRumbleStripFrontRight: boolean; //  
  wheelOnRumbleStripRearLeft: boolean; //  
  wheelOnRumbleStripRearRight: boolean; //  
  wheelInPuddleFrontLeft: boolean; //  = 1 when wheel is in a puddle, = 0 when not.
  wheelInPuddleFrontRight: boolean; //  
  wheelInPuddleRearLeft: boolean; //  
  wheelInPuddleRearRight: boolean; //  
  surfaceRumbleFrontLeft: number; //  Non-dimensional surface rumble values passed to controller force feedback
  surfaceRumbleFrontRight: number; //  
  surfaceRumbleRearLeft: number; //  
  surfaceRumbleRearRight: number; //  
  tireSlipAngleFrontLeft: number; // % Tire normalized slip angle, = 0 means 100% grip and |angle| > 1.0 means loss of grip.
  tireSlipAngleFrontRight: number; // % 
  tireSlipAngleRearLeft: number; // % 
  tireSlipAngleRearRight: number; // % 
  tireCombinedSlipFrontLeft: number; // % Tire normalized combined slip, = 0 means 100% grip and |slip| > 1.0 means loss of grip.
  tireCombinedSlipFrontRight: number; // % 
  tireCombinedSlipRearLeft: number; // % 
  tireCombinedSlipRearRight: number; // % 
  suspensionTravelMetersFrontLeft: number; // m Actual suspension travel in meters
  suspensionTravelMetersFrontRight: number; // m 
  suspensionTravelMetersRearLeft: number; // m 
  suspensionTravelMetersRearRight: number; // m 
  carOrdinal: number; //  Unique ID of the car make/model
  carClass: number; //  Between 0 (D -- worst cars) and 7 (X class -- best cars) inclusive
  carPerformanceIndex: number; //  Between 100 (worst car) and 999 (best car) inclusive
  drivetrainType: number; //  0 = FWD, 1 = RWD, 2 = AWD
  numCylinders: number; //  Number of cylinders in the engine
  carGroup: number; //  Car group identifier
  smashableVelDiff: number; // m/s Velocity loss from smashable object collision (m/s)
  smashableMass: number; // kg Mass of recently hit smashable object (kg)
  positionX: number; // m Position in world space (meters)
  positionY: number; // m 
  positionZ: number; // m 
  speed: number; // m/s Speed in meters per second
  power: number; // W Power in watts
  torque: number; // Nm Torque in newton-meters
  tireTempFrontLeft: number; // ℃ Tire temperature
  tireTempFrontRight: number; // ℃ 
  tireTempRearLeft: number; // ℃ 
  tireTempRearRight: number; // ℃ 
  boost: number; // PSI Turbo/supercharger boost (PSI above atmospheric)
  fuel: number; // % Fuel level (0.0 = empty, 1.0 = full)
  distanceTraveled: number; // m Total distance traveled (meters)
  bestLap: number; // s Lap times (seconds); 0.0 if not applicable
  lastLap: number; // s 
  currentLap: number; // s 
  currentRaceTime: number; // s Total race time (seconds since driving started)
  lapNumber: number; // lap(s) Number of laps completed
  racePosition: number; //  Current race position
  accel: number; //  Player inputs (0 to 255)
  brake: number; //  
  clutch: number; //  
  handBrake: number; //  
  gear: number; //  Current gear
  steer: number; //  Steering input (-127 = full left, 0 = center, 127 = full right)
  normalizedDrivingLine: number; //  Normalized driving line position (-127 to 127)
  normalizedAIBrakeDifference: number; //  Normalized AI braking difference (-127 to 127)
}

export type TransportMode = 'realtime' | 'mock' | 'replay';

export interface ServerStatus {
  mode: TransportMode;
  isRecording: boolean;
  recordedFrames: number;
  activeConnections: number;
  udpPort: number;
  currentReplayFile?: string;
  replayProgress?: number; // 0.0 to 1.0
  parseRateHz?: number; // 60, 30, 20, 10 Hz
}

export type ServerMessageType =
  | 'telemetry'
  | 'status'
  | 'recording_started'
  | 'recording_stopped'
  | 'replay_finished';

export interface ServerMessage {
  type: ServerMessageType;
  packet?: ForzaTelemetryPacket;
  status?: ServerStatus;
  message?: string;
  timestamp: number;
}

export type ClientCommandType =
  | 'set_mode'
  | 'start_recording'
  | 'stop_recording'
  | 'set_replay_speed'
  | 'set_parse_rate';

export interface ClientCommand {
  type: ClientCommandType;
  mode?: TransportMode;
  replaySpeed?: number;
  parseRate?: number;
}
