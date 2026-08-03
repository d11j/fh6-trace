import { ForzaTelemetryPacket, ServerStatus } from '../shared/types';
import { TelemetryClient } from './telemetry';
import { VehicleMarker, MarkerStyle } from './vehicle';

export class HudManager {
  private client: TelemetryClient;
  private vehicle: VehicleMarker;

  // DOM Elements
  private netStatusEl: HTMLElement | null;
  private netHzEl: HTMLElement | null;
  private netDtEl: HTMLElement | null;

  private telSpeedEl: HTMLElement | null;
  private telRpmEl: HTMLElement | null;
  private telYawEl: HTMLElement | null;
  private telPitchEl: HTMLElement | null;
  private telRollEl: HTMLElement | null;

  private telAccXEl: HTMLElement | null;
  private telAccYEl: HTMLElement | null;
  private telAccZEl: HTMLElement | null;

  private telVelXEl: HTMLElement | null;
  private telVelYEl: HTMLElement | null;
  private telVelZEl: HTMLElement | null;

  private modeBadgeEl: HTMLElement | null;

  // Control Buttons
  private modeMockBtn: HTMLElement | null;
  private modeReplayBtn: HTMLElement | null;
  private modeRealtimeBtn: HTMLElement | null;
  private recBtn: HTMLElement | null;
  private vectorsBtn: HTMLElement | null;
  private styleSelectEl: HTMLSelectElement | null;

  private isVectorsOn = true;

  constructor(client: TelemetryClient, vehicle: VehicleMarker) {
    this.client = client;
    this.vehicle = vehicle;

    // Bind DOM
    this.netStatusEl = document.getElementById('hud-net-status');
    this.netHzEl = document.getElementById('hud-net-hz');
    this.netDtEl = document.getElementById('hud-net-dt');

    this.telSpeedEl = document.getElementById('hud-tel-speed');
    this.telRpmEl = document.getElementById('hud-tel-rpm');
    this.telYawEl = document.getElementById('hud-tel-yaw');
    this.telPitchEl = document.getElementById('hud-tel-pitch');
    this.telRollEl = document.getElementById('hud-tel-roll');

    this.telAccXEl = document.getElementById('hud-tel-acc-x');
    this.telAccYEl = document.getElementById('hud-tel-acc-y');
    this.telAccZEl = document.getElementById('hud-tel-acc-z');

    this.telVelXEl = document.getElementById('hud-tel-vel-x');
    this.telVelYEl = document.getElementById('hud-tel-vel-y');
    this.telVelZEl = document.getElementById('hud-tel-vel-z');

    this.modeBadgeEl = document.getElementById('hud-mode-badge');

    this.modeMockBtn = document.getElementById('btn-mode-mock');
    this.modeReplayBtn = document.getElementById('btn-mode-replay');
    this.modeRealtimeBtn = document.getElementById('btn-mode-realtime');
    this.recBtn = document.getElementById('btn-recording');
    this.vectorsBtn = document.getElementById('btn-toggle-vectors');
    this.styleSelectEl = document.getElementById('select-marker-style') as HTMLSelectElement;

    this.setupListeners();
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

    if (this.styleSelectEl) {
      this.styleSelectEl.addEventListener('change', (e) => {
        const style = (e.target as HTMLSelectElement).value as MarkerStyle;
        this.vehicle.setMarkerStyle(style);
      });
    }
  }

  public updateTelemetry(packet: ForzaTelemetryPacket, deltaT: number): void {
    const stats = this.client.getStats();

    if (this.netHzEl) this.netHzEl.textContent = `${stats.hz} Hz`;
    if (this.netDtEl) this.netDtEl.textContent = `${deltaT.toFixed(1)} ms`;

    const speedKmh = (packet.speed * 3.6).toFixed(1);
    if (this.telSpeedEl) this.telSpeedEl.textContent = `${speedKmh} km/h`;
    if (this.telRpmEl) this.telRpmEl.textContent = `${Math.round(packet.currentEngineRpm)} RPM`;

    if (this.telYawEl) this.telYawEl.textContent = packet.yaw.toFixed(2);
    if (this.telPitchEl) this.telPitchEl.textContent = packet.pitch.toFixed(2);
    if (this.telRollEl) this.telRollEl.textContent = packet.roll.toFixed(2);

    if (this.telAccXEl) this.telAccXEl.textContent = packet.accelerationX.toFixed(1);
    if (this.telAccYEl) this.telAccYEl.textContent = packet.accelerationY.toFixed(1);
    if (this.telAccZEl) this.telAccZEl.textContent = packet.accelerationZ.toFixed(1);

    if (this.telVelXEl) this.telVelXEl.textContent = packet.velocityX.toFixed(1);
    if (this.telVelYEl) this.telVelYEl.textContent = packet.velocityY.toFixed(1);
    if (this.telVelZEl) this.telVelZEl.textContent = packet.velocityZ.toFixed(1);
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
