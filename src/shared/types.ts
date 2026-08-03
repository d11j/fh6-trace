export interface ForzaTelemetryPacket {
  isRaceOn: boolean;
  timestampMS: number;
  engineMaxRpm: number;
  engineIdleRpm: number;
  currentEngineRpm: number;
  accelerationX: number; // m/s^2 (car local X: Right)
  accelerationY: number; // m/s^2 (car local Y: Up)
  accelerationZ: number; // m/s^2 (car local Z: Forward)
  velocityX: number;    // m/s   (car local X)
  velocityY: number;    // m/s   (car local Y)
  velocityZ: number;    // m/s   (car local Z)
  angularVelocityX: number; // rad/s
  angularVelocityY: number; // rad/s
  angularVelocityZ: number; // rad/s
  yaw: number;          // rad
  pitch: number;        // rad
  roll: number;         // rad
  speed: number;        // m/s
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
  | 'set_replay_speed';

export interface ClientCommand {
  type: ClientCommandType;
  mode?: TransportMode;
  replaySpeed?: number;
}
