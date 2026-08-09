import { ForzaTelemetryPacket, ServerStatus } from '../shared/types';
import { TelemetryClient } from './telemetry';
import { VehicleMarker, MarkerStyle } from './vehicle';
import { IntegratedPoint, TrackingState } from './positionTracker';
import { CameraTrackingMode } from './scene';
import { GridMode } from './gridManager';

export class HudManager {
  private client: TelemetryClient;
  private vehicle: VehicleMarker;
  private heldState: TrackingState | null = null;
  private stateHoldUntil = 0;

  // DOM Elements - Network
  private netStatusEl: HTMLElement | null;
  private netHzEl: HTMLElement | null;
  private netDtEl: HTMLElement | null;

  private modeBadgeEl: HTMLElement | null;

  private telAccXEl: HTMLElement | null;
  private telAccYEl: HTMLElement | null;
  private telAccZEl: HTMLElement | null;

  private telVelXEl: HTMLElement | null;
  private telVelYEl: HTMLElement | null;
  private telVelZEl: HTMLElement | null;

  // DOM Elements - Calculated (Phase 3)
  private calcStateEl: HTMLElement | null;
  private calcPosXEl: HTMLElement | null;
  private calcPosYEl: HTMLElement | null;
  private calcPosZEl: HTMLElement | null;
  private calcWVelXEl: HTMLElement | null;
  private calcWVelYEl: HTMLElement | null;
  private calcWVelZEl: HTMLElement | null;
  private calcDistEl: HTMLElement | null;

  // DOM Elements - Driver Inputs
  private inputGearValEl: HTMLElement | null;
  private inputAccelBarEl: HTMLElement | null;
  private inputAccelValEl: HTMLElement | null;
  private inputBrakeBarEl: HTMLElement | null;
  private inputBrakeValEl: HTMLElement | null;
  private inputSteerBarEl: HTMLElement | null;
  private inputSteerValEl: HTMLElement | null;
  private inputClutchValEl: HTMLElement | null;
  private inputHbBadgeEl: HTMLElement | null;

  // Header Dropdowns
  private parseRateSelectEl: HTMLSelectElement | null;
  private retentionSelectEl: HTMLSelectElement | null;

  // Control Buttons
  private modeMockBtn: HTMLElement | null;
  private modeReplayBtn: HTMLElement | null;
  private modeRealtimeBtn: HTMLElement | null;
  private recBtn: HTMLElement | null;
  private vectorsBtn: HTMLElement | null;
  private clearTrajBtn: HTMLElement | null;
  private styleSelectEl: HTMLSelectElement | null;

  // Camera Mode Buttons
  private camFreeBtn: HTMLElement | null;
  private camFollowBtn: HTMLElement | null;
  private camChaseBtn: HTMLElement | null;

  private isVectorsOn = true;
  private cameraModeCallback: ((mode: CameraTrackingMode) => void) | null = null;
  private clearTrajectoryCallback: (() => void) | null = null;
  private retentionChangeCallback: ((seconds: number) => void) | null = null;
  private gridModeCallback: ((mode: GridMode) => void) | null = null;
  private heightGuideCallback: ((show: boolean) => void) | null = null;

  constructor(client: TelemetryClient, vehicle: VehicleMarker) {
    this.client = client;
    this.vehicle = vehicle;

    // Bind DOM - Network
    this.netStatusEl = document.getElementById('hud-net-status');
    this.netHzEl = document.getElementById('hud-net-hz');
    this.netDtEl = document.getElementById('hud-net-dt');


    this.telAccXEl = document.getElementById('hud-tel-acc-x');
    this.telAccYEl = document.getElementById('hud-tel-acc-y');
    this.telAccZEl = document.getElementById('hud-tel-acc-z');

    this.telVelXEl = document.getElementById('hud-tel-vel-x');
    this.telVelYEl = document.getElementById('hud-tel-vel-y');
    this.telVelZEl = document.getElementById('hud-tel-vel-z');

    // Bind DOM - Driver Inputs
    this.inputGearValEl = document.getElementById('input-gear-val');
    this.inputAccelBarEl = document.getElementById('input-accel-bar');
    this.inputAccelValEl = document.getElementById('input-accel-val');
    this.inputBrakeBarEl = document.getElementById('input-brake-bar');
    this.inputBrakeValEl = document.getElementById('input-brake-val');
    this.inputSteerBarEl = document.getElementById('input-steer-bar');
    this.inputSteerValEl = document.getElementById('input-steer-val');
    this.inputClutchValEl = document.getElementById('input-clutch-val');
    this.inputHbBadgeEl = document.getElementById('input-hb-badge');

    // Bind DOM - Header Selects
    this.parseRateSelectEl = document.getElementById('select-parse-rate') as HTMLSelectElement;
    this.retentionSelectEl = document.getElementById('select-retention') as HTMLSelectElement;

    // Bind DOM - Calculated
    this.calcStateEl = document.getElementById('hud-calc-state');
    this.calcPosXEl = document.getElementById('hud-calc-pos-x');
    this.calcPosYEl = document.getElementById('hud-calc-pos-y');
    this.calcPosZEl = document.getElementById('hud-calc-pos-z');
    this.calcWVelXEl = document.getElementById('hud-calc-wvel-x');
    this.calcWVelYEl = document.getElementById('hud-calc-wvel-y');
    this.calcWVelZEl = document.getElementById('hud-calc-wvel-z');
    this.calcDistEl = document.getElementById('hud-calc-dist');

    this.modeBadgeEl = document.getElementById('hud-mode-badge');

    // Bind Controls
    this.modeMockBtn = document.getElementById('btn-mode-mock');
    this.modeReplayBtn = document.getElementById('btn-mode-replay');
    this.modeRealtimeBtn = document.getElementById('btn-mode-realtime');
    this.recBtn = document.getElementById('btn-recording');
    this.vectorsBtn = document.getElementById('btn-toggle-vectors');
    this.clearTrajBtn = document.getElementById('btn-clear-traj');
    this.styleSelectEl = document.getElementById('select-marker-style') as HTMLSelectElement;

    // Camera Mode Controls
    this.camFreeBtn = document.getElementById('btn-cam-free');
    this.camFollowBtn = document.getElementById('btn-cam-follow');
    this.camChaseBtn = document.getElementById('btn-cam-chase');

    this.setupListeners();
  }

  public onCameraModeChange(cb: (mode: CameraTrackingMode) => void): void {
    this.cameraModeCallback = cb;
  }

  public onClearTrajectory(cb: () => void): void {
    this.clearTrajectoryCallback = cb;
  }

  public onRetentionChange(cb: (points: number) => void): void {
    this.retentionChangeCallback = cb;
  }

  public onGridModeChange(cb: (mode: GridMode) => void): void {
    this.gridModeCallback = cb;
  }

  public onHeightGuideChange(cb: (show: boolean) => void): void {
    this.heightGuideCallback = cb;
  }

  private setupListeners(): void {
    if (this.modeMockBtn) {
      this.modeMockBtn.addEventListener('click', () => this.client.setMode('mock'));
    }
    if (this.modeReplayBtn) {
      this.modeReplayBtn.addEventListener('click', () => this.client.setMode('replay'));
    }
    if (this.modeRealtimeBtn) {
      this.modeRealtimeBtn.addEventListener('click', () => this.client.setMode('realtime'));
    }

    if (this.parseRateSelectEl) {
      this.parseRateSelectEl.addEventListener('change', (e) => {
        const rate = parseInt((e.target as HTMLSelectElement).value, 10);
        this.client.setParseRate(rate);
      });
    }

    if (this.retentionSelectEl) {
      this.retentionSelectEl.addEventListener('change', (e) => {
        const points = parseInt((e.target as HTMLSelectElement).value, 10);
        if (this.retentionChangeCallback) {
          this.retentionChangeCallback(points);
        }
      });
    }

    if (this.recBtn) {
      this.recBtn.addEventListener('click', () => {
        const isRec = this.recBtn?.classList.contains('recording-active');
        if (isRec) {
          this.client.stopRecording();
        } else {
          this.client.startRecording();
        }
      });
    }

    if (this.vectorsBtn) {
      this.vectorsBtn.addEventListener('click', () => {
        this.isVectorsOn = !this.isVectorsOn;
        this.vehicle.setVectorsVisible(this.isVectorsOn);
        this.vectorsBtn!.textContent = `Vectors: ${this.isVectorsOn ? 'ON' : 'OFF'}`;
        this.vectorsBtn!.classList.toggle('active-btn', this.isVectorsOn);
      });
    }

    if (this.clearTrajBtn) {
      this.clearTrajBtn.addEventListener('click', () => {
        if (this.clearTrajectoryCallback) {
          this.clearTrajectoryCallback();
        }
      });
    }

    if (this.styleSelectEl) {
      this.styleSelectEl.addEventListener('change', (e) => {
        const style = (e.target as HTMLSelectElement).value as MarkerStyle;
        this.vehicle.setMarkerStyle(style);
      });
    }

    // Grid Settings Selectors
    const gridModeSelectEl = document.getElementById('select-grid-mode') as HTMLSelectElement | null;
    if (gridModeSelectEl) {
      gridModeSelectEl.addEventListener('change', (e) => {
        const mode = (e.target as HTMLSelectElement).value as GridMode;
        if (this.gridModeCallback) {
          this.gridModeCallback(mode);
        }
      });
    }

    const heightGuideChkEl = document.getElementById('chk-height-guide') as HTMLInputElement | null;
    if (heightGuideChkEl) {
      heightGuideChkEl.addEventListener('change', (e) => {
        const show = (e.target as HTMLInputElement).checked;
        if (this.heightGuideCallback) {
          this.heightGuideCallback(show);
        }
      });
    }

    // Camera Mode Selectors
    const camBtns: { el: HTMLElement | null; mode: CameraTrackingMode }[] = [
      { el: this.camFreeBtn, mode: 'free' },
      { el: this.camFollowBtn, mode: 'follow' },
      { el: this.camChaseBtn, mode: 'chase' },
    ];

    camBtns.forEach(({ el, mode }) => {
      if (el) {
        el.addEventListener('click', () => {
          camBtns.forEach(b => b.el?.classList.remove('active-mode'));
          el.classList.add('active-mode');
          if (this.cameraModeCallback) {
            this.cameraModeCallback(mode);
          }
        });
      }
    });
  }

  public updateTelemetry(packet: ForzaTelemetryPacket, deltaT: number): void {
    const stats = this.client.getStats();

    if (this.netHzEl) this.netHzEl.textContent = `${stats.hz} Hz`;
    if (this.netDtEl) this.netDtEl.textContent = `${deltaT.toFixed(1)} ms`;


    if (this.telAccXEl) this.telAccXEl.textContent = packet.accelerationX.toFixed(1);
    if (this.telAccYEl) this.telAccYEl.textContent = packet.accelerationY.toFixed(1);
    if (this.telAccZEl) this.telAccZEl.textContent = packet.accelerationZ.toFixed(1);

    if (this.telVelXEl) this.telVelXEl.textContent = packet.velocityX.toFixed(1);
    if (this.telVelYEl) this.telVelYEl.textContent = packet.velocityY.toFixed(1);
    if (this.telVelZEl) this.telVelZEl.textContent = packet.velocityZ.toFixed(1);

    // Driver Inputs update
    this.updateInputs(packet);
  }

  private updateInputs(packet: ForzaTelemetryPacket): void {
    // Gear Display (0 = Reverse/Neutral, 1..10 = Gears, 11 = Shifting / Shift in Progress)
    if (this.inputGearValEl) {
      let gearStr = packet.gear.toString();
      let isShifting = false;

      if (packet.gear === 0) {
        gearStr = 'R';
      } else if (packet.gear === 11) {
        gearStr = 'S'; // Shifting
        isShifting = true;
      }

      this.inputGearValEl.textContent = gearStr;
      this.inputGearValEl.classList.toggle('shifting', isShifting);
    }

    // Accel Pedal (0 - 255 -> 0 - 100%)
    const accelPct = Math.round((packet.accel / 255) * 100);
    if (this.inputAccelBarEl) this.inputAccelBarEl.style.width = `${accelPct}%`;
    if (this.inputAccelValEl) this.inputAccelValEl.textContent = `${accelPct}%`;

    // Brake Pedal (0 - 255 -> 0 - 100%)
    const brakePct = Math.round((packet.brake / 255) * 100);
    if (this.inputBrakeBarEl) this.inputBrakeBarEl.style.width = `${brakePct}%`;
    if (this.inputBrakeValEl) this.inputBrakeValEl.textContent = `${brakePct}%`;

    // Steer Input (-127 = Full Left, 0 = Center, 127 = Full Right)
    // Map -127~127 to -100% ~ 100%
    const steerPct = Math.max(-100, Math.min(100, Math.round((packet.steer / 127) * 100)));
    const steerDeg = Math.round((packet.steer / 127) * 90); // Approx 90 deg range
    if (this.inputSteerBarEl) {
      if (steerPct >= 0) {
        this.inputSteerBarEl.style.left = '50%';
        this.inputSteerBarEl.style.width = `${steerPct / 2}%`;
      } else {
        this.inputSteerBarEl.style.left = `${50 + steerPct / 2}%`;
        this.inputSteerBarEl.style.width = `${Math.abs(steerPct) / 2}%`;
      }
    }
    if (this.inputSteerValEl) this.inputSteerValEl.textContent = `${steerDeg > 0 ? '+' : ''}${steerDeg}°`;

    // Clutch (0 - 255 -> 0 - 100%)
    const clutchPct = Math.round((packet.clutch / 255) * 100);
    if (this.inputClutchValEl) this.inputClutchValEl.textContent = `${clutchPct}%`;

    // Handbrake
    if (this.inputHbBadgeEl) {
      const isHb = packet.handBrake > 0;
      this.inputHbBadgeEl.classList.toggle('active', isHb);
    }
  }

  public updateCalculated(pt: IntegratedPoint, totalDistance: number): void {
    const now = Date.now();
    let displayState: TrackingState = pt.state;

    // Handle PAUSED state immediately without hold delay; hold WARP/REWIND for 500ms
    if (pt.state === 'Paused') {
      this.heldState = null;
      this.stateHoldUntil = 0;
      displayState = 'Paused';
    } else if (pt.state !== 'Normal') {
      this.heldState = pt.state;
      this.stateHoldUntil = now + 500;
    } else if (now < this.stateHoldUntil && this.heldState) {
      displayState = this.heldState;
    } else {
      this.heldState = null;
    }

    if (this.calcStateEl) {
      this.calcStateEl.textContent = displayState.toUpperCase();
      this.calcStateEl.className = `badge state-badge state-${displayState.toLowerCase()}`;
    }

    if (this.calcPosXEl) this.calcPosXEl.textContent = pt.position.x.toFixed(1);
    if (this.calcPosYEl) this.calcPosYEl.textContent = pt.position.y.toFixed(1);
    if (this.calcPosZEl) this.calcPosZEl.textContent = pt.position.z.toFixed(1);

    if (this.calcWVelXEl) this.calcWVelXEl.textContent = pt.worldVelocity.x.toFixed(1);
    if (this.calcWVelYEl) this.calcWVelYEl.textContent = pt.worldVelocity.y.toFixed(1);
    if (this.calcWVelZEl) this.calcWVelZEl.textContent = pt.worldVelocity.z.toFixed(1);

    if (this.calcDistEl) {
      if (totalDistance > 1000) {
        this.calcDistEl.textContent = `${(totalDistance / 1000).toFixed(2)} km`;
      } else {
        this.calcDistEl.textContent = `${totalDistance.toFixed(1)} m`;
      }
    }
  }

  public updateStatus(status: ServerStatus): void {
    if (this.netStatusEl) {
      this.netStatusEl.textContent = 'CONNECTED';
      this.netStatusEl.className = 'hud-value status-active';
    }

    if (this.modeBadgeEl) {
      this.modeBadgeEl.textContent = `MODE: ${status.mode.toUpperCase()}`;
    }

    // Highlight active mode button
    [this.modeMockBtn, this.modeReplayBtn, this.modeRealtimeBtn].forEach((btn) => {
      if (btn) btn.classList.remove('active-mode');
    });
    if (status.mode === 'mock' && this.modeMockBtn) this.modeMockBtn.classList.add('active-mode');
    if (status.mode === 'replay' && this.modeReplayBtn) this.modeReplayBtn.classList.add('active-mode');
    if (status.mode === 'realtime' && this.modeRealtimeBtn) this.modeRealtimeBtn.classList.add('active-mode');

    // Recording status button
    if (this.recBtn) {
      if (status.isRecording) {
        this.recBtn.textContent = `⏹ Stop Rec (${status.recordedFrames}f)`;
        this.recBtn.classList.add('recording-active');
      } else {
        this.recBtn.textContent = `⏺ Start Rec`;
        this.recBtn.classList.remove('recording-active');
      }
    }
  }

  public setDisconnected(): void {
    if (this.netStatusEl) {
      this.netStatusEl.textContent = 'DISCONNECTED';
      this.netStatusEl.className = 'hud-value status-offline';
    }
  }
}
