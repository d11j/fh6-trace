import { ForzaTelemetryPacket } from '../shared/types';

export interface FieldConfig {
  key: keyof ForzaTelemetryPacket;
  label: string;
  category: 'general' | 'engine' | 'motion' | 'wheels' | 'race' | 'inputs';
  unit?: string;
  format?: (val: any, pkt: ForzaTelemetryPacket) => string;
  badge?: (val: any) => { text: string; className: string };
  bar?: (val: any, pkt: ForzaTelemetryPacket) => { pct: number; color?: string };
}

const CAR_CLASSES: Record<number, string> = {
  0: 'D', 1: 'C', 2: 'B', 3: 'A', 4: 'S1', 5: 'S2', 6: 'X'
};

const DRIVETRAINS: Record<number, string> = {
  0: 'FWD', 1: 'RWD', 2: 'AWD'
};

export const FIELD_CONFIGS: FieldConfig[] = [
  // General & Vehicle Info
  { key: 'isRaceOn', label: 'Race State', category: 'general', badge: (v) => v ? { text: 'RACE ON', className: 'badge-active' } : { text: 'MENU / OFF', className: 'badge-inactive' } },
  { key: 'timestampMS', label: 'Timestamp', category: 'general', unit: 'ms' },
  { key: 'carOrdinal', label: 'Car ID (Ordinal)', category: 'general' },
  { key: 'carClass', label: 'Car Class', category: 'general', format: (v) => `${CAR_CLASSES[v] ?? v} (${v})` },
  { key: 'carPerformanceIndex', label: 'Car PI', category: 'general', format: (v) => `PI ${v}` },
  { key: 'drivetrainType', label: 'Drivetrain', category: 'general', format: (v) => DRIVETRAINS[v] ?? `Type ${v}` },
  { key: 'numCylinders', label: 'Cylinders', category: 'general', format: (v) => `${v} cyl` },
  { key: 'carGroup', label: 'Car Group', category: 'general' },

  // Engine & Power
  { key: 'currentEngineRpm', label: 'Engine RPM', category: 'engine', unit: 'RPM', format: (v) => Math.round(v).toLocaleString(), bar: (v, pkt) => ({ pct: Math.min(100, (v / (pkt.engineMaxRpm || 8000)) * 100), color: v > (pkt.engineMaxRpm * 0.9) ? '#ef4444' : '#06b6d4' }) },
  { key: 'engineMaxRpm', label: 'Max RPM', category: 'engine', unit: 'RPM', format: (v) => Math.round(v).toLocaleString() },
  { key: 'engineIdleRpm', label: 'Idle RPM', category: 'engine', unit: 'RPM', format: (v) => Math.round(v).toLocaleString() },
  { key: 'power', label: 'Power', category: 'engine', format: (v) => `${(v / 1000).toFixed(1)} kW (${(v / 745.7).toFixed(1)} HP)` },
  { key: 'torque', label: 'Torque', category: 'engine', format: (v) => `${v.toFixed(1)} Nm` },
  { key: 'boost', label: 'Boost', category: 'engine', format: (v) => `${v.toFixed(1)} PSI` },
  { key: 'fuel', label: 'Fuel Level', category: 'engine', format: (v) => `${(v * 100).toFixed(1)}%`, bar: (v) => ({ pct: v * 100, color: v < 0.15 ? '#ef4444' : '#10b981' }) },

  // Motion & Dynamics
  { key: 'speed', label: 'Speed', category: 'motion', format: (v) => `${(v * 3.6).toFixed(1)} km/h (${(v * 2.23694).toFixed(1)} mph)` },
  { key: 'accelerationX', label: 'Accel X (Lateral)', category: 'motion', unit: 'm/s²', format: (v) => v.toFixed(2) },
  { key: 'accelerationY', label: 'Accel Y (Vertical)', category: 'motion', unit: 'm/s²', format: (v) => v.toFixed(2) },
  { key: 'accelerationZ', label: 'Accel Z (Longitudinal)', category: 'motion', unit: 'm/s²', format: (v) => v.toFixed(2) },
  { key: 'velocityX', label: 'Velocity X (Right)', category: 'motion', unit: 'm/s', format: (v) => v.toFixed(2) },
  { key: 'velocityY', label: 'Velocity Y (Up)', category: 'motion', unit: 'm/s', format: (v) => v.toFixed(2) },
  { key: 'velocityZ', label: 'Velocity Z (Forward)', category: 'motion', unit: 'm/s', format: (v) => v.toFixed(2) },
  { key: 'angularVelocityX', label: 'Angular Vel X (Pitch)', category: 'motion', unit: 'rad/s', format: (v) => v.toFixed(3) },
  { key: 'angularVelocityY', label: 'Angular Vel Y (Yaw)', category: 'motion', unit: 'rad/s', format: (v) => v.toFixed(3) },
  { key: 'angularVelocityZ', label: 'Angular Vel Z (Roll)', category: 'motion', unit: 'rad/s', format: (v) => v.toFixed(3) },
  { key: 'yaw', label: 'Yaw', category: 'motion', format: (v) => `${v.toFixed(3)} rad (${(v * 180 / Math.PI).toFixed(1)}°)` },
  { key: 'pitch', label: 'Pitch', category: 'motion', format: (v) => `${v.toFixed(3)} rad (${(v * 180 / Math.PI).toFixed(1)}°)` },
  { key: 'roll', label: 'Roll', category: 'motion', format: (v) => `${v.toFixed(3)} rad (${(v * 180 / Math.PI).toFixed(1)}°)` },
  { key: 'positionX', label: 'Position X', category: 'motion', unit: 'm', format: (v) => v.toFixed(2) },
  { key: 'positionY', label: 'Position Y', category: 'motion', unit: 'm', format: (v) => v.toFixed(2) },
  { key: 'positionZ', label: 'Position Z', category: 'motion', unit: 'm', format: (v) => v.toFixed(2) },
  { key: 'smashableVelDiff', label: 'Smashable Vel Diff', category: 'motion', unit: 'm/s', format: (v) => v.toFixed(2) },
  { key: 'smashableMass', label: 'Smashable Mass', category: 'motion', unit: 'kg', format: (v) => v.toFixed(1) },

  // Wheels & Suspension
  { key: 'normalizedSuspensionTravelFrontLeft', label: 'Susp Travel (FL)', category: 'wheels', format: (v) => `${(v * 100).toFixed(1)}%`, bar: (v) => ({ pct: v * 100 }) },
  { key: 'normalizedSuspensionTravelFrontRight', label: 'Susp Travel (FR)', category: 'wheels', format: (v) => `${(v * 100).toFixed(1)}%`, bar: (v) => ({ pct: v * 100 }) },
  { key: 'normalizedSuspensionTravelRearLeft', label: 'Susp Travel (RL)', category: 'wheels', format: (v) => `${(v * 100).toFixed(1)}%`, bar: (v) => ({ pct: v * 100 }) },
  { key: 'normalizedSuspensionTravelRearRight', label: 'Susp Travel (RR)', category: 'wheels', format: (v) => `${(v * 100).toFixed(1)}%`, bar: (v) => ({ pct: v * 100 }) },

  { key: 'suspensionTravelMetersFrontLeft', label: 'Susp Travel m (FL)', category: 'wheels', unit: 'm', format: (v) => v.toFixed(3) },
  { key: 'suspensionTravelMetersFrontRight', label: 'Susp Travel m (FR)', category: 'wheels', unit: 'm', format: (v) => v.toFixed(3) },
  { key: 'suspensionTravelMetersRearLeft', label: 'Susp Travel m (RL)', category: 'wheels', unit: 'm', format: (v) => v.toFixed(3) },
  { key: 'suspensionTravelMetersRearRight', label: 'Susp Travel m (RR)', category: 'wheels', unit: 'm', format: (v) => v.toFixed(3) },

  { key: 'wheelRotationSpeedFrontLeft', label: 'Wheel Rot Speed (FL)', category: 'wheels', unit: 'rad/s', format: (v) => v.toFixed(2) },
  { key: 'wheelRotationSpeedFrontRight', label: 'Wheel Rot Speed (FR)', category: 'wheels', unit: 'rad/s', format: (v) => v.toFixed(2) },
  { key: 'wheelRotationSpeedRearLeft', label: 'Wheel Rot Speed (RL)', category: 'wheels', unit: 'rad/s', format: (v) => v.toFixed(2) },
  { key: 'wheelRotationSpeedRearRight', label: 'Wheel Rot Speed (RR)', category: 'wheels', unit: 'rad/s', format: (v) => v.toFixed(2) },

  { key: 'tireSlipRatioFrontLeft', label: 'Slip Ratio (FL)', category: 'wheels', format: (v) => v.toFixed(3) },
  { key: 'tireSlipRatioFrontRight', label: 'Slip Ratio (FR)', category: 'wheels', format: (v) => v.toFixed(3) },
  { key: 'tireSlipRatioRearLeft', label: 'Slip Ratio (RL)', category: 'wheels', format: (v) => v.toFixed(3) },
  { key: 'tireSlipRatioRearRight', label: 'Slip Ratio (RR)', category: 'wheels', format: (v) => v.toFixed(3) },

  { key: 'tireSlipAngleFrontLeft', label: 'Slip Angle (FL)', category: 'wheels', format: (v) => v.toFixed(3) },
  { key: 'tireSlipAngleFrontRight', label: 'Slip Angle (FR)', category: 'wheels', format: (v) => v.toFixed(3) },
  { key: 'tireSlipAngleRearLeft', label: 'Slip Angle (RL)', category: 'wheels', format: (v) => v.toFixed(3) },
  { key: 'tireSlipAngleRearRight', label: 'Slip Angle (RR)', category: 'wheels', format: (v) => v.toFixed(3) },

  { key: 'tireCombinedSlipFrontLeft', label: 'Combined Slip (FL)', category: 'wheels', format: (v) => v.toFixed(3) },
  { key: 'tireCombinedSlipFrontRight', label: 'Combined Slip (FR)', category: 'wheels', format: (v) => v.toFixed(3) },
  { key: 'tireCombinedSlipRearLeft', label: 'Combined Slip (RL)', category: 'wheels', format: (v) => v.toFixed(3) },
  { key: 'tireCombinedSlipRearRight', label: 'Combined Slip (RR)', category: 'wheels', format: (v) => v.toFixed(3) },

  { key: 'tireTempFrontLeft', label: 'Tire Temp (FL)', category: 'wheels', format: (v) => `${v.toFixed(1)} ℃` },
  { key: 'tireTempFrontRight', label: 'Tire Temp (FR)', category: 'wheels', format: (v) => `${v.toFixed(1)} ℃` },
  { key: 'tireTempRearLeft', label: 'Tire Temp (RL)', category: 'wheels', format: (v) => `${v.toFixed(1)} ℃` },
  { key: 'tireTempRearRight', label: 'Tire Temp (RR)', category: 'wheels', format: (v) => `${v.toFixed(1)} ℃` },

  { key: 'wheelOnRumbleStripFrontLeft', label: 'Rumble Strip (FL)', category: 'wheels', badge: (v) => v ? { text: 'ON STRIP', className: 'badge-active' } : { text: 'OFF', className: 'badge-inactive' } },
  { key: 'wheelOnRumbleStripFrontRight', label: 'Rumble Strip (FR)', category: 'wheels', badge: (v) => v ? { text: 'ON STRIP', className: 'badge-active' } : { text: 'OFF', className: 'badge-inactive' } },
  { key: 'wheelOnRumbleStripRearLeft', label: 'Rumble Strip (RL)', category: 'wheels', badge: (v) => v ? { text: 'ON STRIP', className: 'badge-active' } : { text: 'OFF', className: 'badge-inactive' } },
  { key: 'wheelOnRumbleStripRearRight', label: 'Rumble Strip (RR)', category: 'wheels', badge: (v) => v ? { text: 'ON STRIP', className: 'badge-active' } : { text: 'OFF', className: 'badge-inactive' } },

  { key: 'wheelInPuddleFrontLeft', label: 'Puddle (FL)', category: 'wheels', badge: (v) => v ? { text: 'IN PUDDLE', className: 'badge-warning' } : { text: 'OFF', className: 'badge-inactive' } },
  { key: 'wheelInPuddleFrontRight', label: 'Puddle (FR)', category: 'wheels', badge: (v) => v ? { text: 'IN PUDDLE', className: 'badge-warning' } : { text: 'OFF', className: 'badge-inactive' } },
  { key: 'wheelInPuddleRearLeft', label: 'Puddle (RL)', category: 'wheels', badge: (v) => v ? { text: 'IN PUDDLE', className: 'badge-warning' } : { text: 'OFF', className: 'badge-inactive' } },
  { key: 'wheelInPuddleRearRight', label: 'Puddle (RR)', category: 'wheels', badge: (v) => v ? { text: 'IN PUDDLE', className: 'badge-warning' } : { text: 'OFF', className: 'badge-inactive' } },

  { key: 'surfaceRumbleFrontLeft', label: 'Surface Rumble (FL)', category: 'wheels', format: (v) => v.toFixed(2) },
  { key: 'surfaceRumbleFrontRight', label: 'Surface Rumble (FR)', category: 'wheels', format: (v) => v.toFixed(2) },
  { key: 'surfaceRumbleRearLeft', label: 'Surface Rumble (RL)', category: 'wheels', format: (v) => v.toFixed(2) },
  { key: 'surfaceRumbleRearRight', label: 'Surface Rumble (RR)', category: 'wheels', format: (v) => v.toFixed(2) },

  // Race & Laps
  { key: 'distanceTraveled', label: 'Distance Traveled', category: 'race', format: (v) => `${v.toFixed(1)} m (${(v / 1000).toFixed(2)} km)` },
  { key: 'currentRaceTime', label: 'Current Race Time', category: 'race', format: (v) => `${v.toFixed(2)} s` },
  { key: 'lapNumber', label: 'Lap Number', category: 'race', format: (v) => `Lap ${v}` },
  { key: 'racePosition', label: 'Race Position', category: 'race', format: (v) => `P${v}` },
  { key: 'currentLap', label: 'Current Lap Time', category: 'race', format: (v) => `${v.toFixed(2)} s` },
  { key: 'lastLap', label: 'Last Lap Time', category: 'race', format: (v) => `${v.toFixed(2)} s` },
  { key: 'bestLap', label: 'Best Lap Time', category: 'race', format: (v) => `${v.toFixed(2)} s` },

  // Controls & Inputs
  { key: 'accel', label: 'Throttle Input', category: 'inputs', format: (v) => `${v} / 255 (${((v / 255) * 100).toFixed(0)}%)`, bar: (v) => ({ pct: (v / 255) * 100, color: '#10b981' }) },
  { key: 'brake', label: 'Brake Input', category: 'inputs', format: (v) => `${v} / 255 (${((v / 255) * 100).toFixed(0)}%)`, bar: (v) => ({ pct: (v / 255) * 100, color: '#ef4444' }) },
  { key: 'clutch', label: 'Clutch Input', category: 'inputs', format: (v) => `${v} / 255 (${((v / 255) * 100).toFixed(0)}%)`, bar: (v) => ({ pct: (v / 255) * 100, color: '#f59e0b' }) },
  { key: 'handBrake', label: 'Handbrake Input', category: 'inputs', format: (v) => `${v} / 255 (${((v / 255) * 100).toFixed(0)}%)`, bar: (v) => ({ pct: (v / 255) * 100, color: '#8b5cf6' }) },
  { key: 'gear', label: 'Gear', category: 'inputs', format: (v) => v === 0 ? 'R' : v === 11 ? 'N' : `Gear ${v}` },
  { key: 'steer', label: 'Steering Angle', category: 'inputs', format: (v) => `${v} (-127 L / +127 R)`, bar: (v) => ({ pct: Math.abs(v) / 127 * 50, color: '#3b82f6' }) },
  { key: 'normalizedDrivingLine', label: 'Driving Line Diff', category: 'inputs', format: (v) => `${v}` },
  { key: 'normalizedAIBrakeDifference', label: 'AI Brake Diff', category: 'inputs', format: (v) => `${v}` },
];

export class DebugInspector {
  private modalEl: HTMLElement;
  private contentGridEl: HTMLElement;
  private searchInputEl: HTMLInputElement;
  private pauseBtnEl: HTMLButtonElement;
  private copyBtnEl: HTMLButtonElement;
  private categoryTabsEl: HTMLElement;
  private counterEl: HTMLElement;

  private isVisible = false;
  private isPaused = false;
  private currentCategory: string = 'all';
  private searchQuery = '';
  private lastPacket: ForzaTelemetryPacket | null = null;

  // DOM node references for fast 60Hz updates
  private valueNodes: Map<keyof ForzaTelemetryPacket, HTMLElement> = new Map();
  private badgeNodes: Map<keyof ForzaTelemetryPacket, HTMLElement> = new Map();
  private barNodes: Map<keyof ForzaTelemetryPacket, HTMLElement> = new Map();
  private cardNodes: Map<keyof ForzaTelemetryPacket, HTMLElement> = new Map();

  constructor() {
    this.modalEl = document.getElementById('debug-inspector-modal')!;
    this.contentGridEl = document.getElementById('debug-grid-container')!;
    this.searchInputEl = document.getElementById('debug-search-input') as HTMLInputElement;
    this.pauseBtnEl = document.getElementById('btn-debug-pause') as HTMLButtonElement;
    this.copyBtnEl = document.getElementById('btn-debug-copy') as HTMLButtonElement;
    this.categoryTabsEl = document.getElementById('debug-category-tabs')!;
    this.counterEl = document.getElementById('debug-field-counter')!;

    this.setupUI();
    this.setupListeners();
  }

  private setupUI(): void {
    this.contentGridEl.innerHTML = '';
    this.valueNodes.clear();
    this.badgeNodes.clear();
    this.barNodes.clear();
    this.cardNodes.clear();

    FIELD_CONFIGS.forEach((cfg) => {
      const card = document.createElement('div');
      card.className = 'debug-card glass-panel-sm';
      card.dataset.category = cfg.category;
      card.dataset.key = cfg.key.toLowerCase();
      card.dataset.label = cfg.label.toLowerCase();

      const header = document.createElement('div');
      header.className = 'debug-card-header';

      const label = document.createElement('span');
      label.className = 'debug-card-label';
      label.textContent = cfg.label;

      const keyName = document.createElement('span');
      keyName.className = 'debug-card-key';
      keyName.textContent = cfg.key;

      header.appendChild(label);
      header.appendChild(keyName);
      card.appendChild(header);

      const valRow = document.createElement('div');
      valRow.className = 'debug-card-val-row';

      const valEl = document.createElement('span');
      valEl.className = 'debug-card-val mono';
      valEl.textContent = '--';
      valRow.appendChild(valEl);
      this.valueNodes.set(cfg.key, valEl);

      if (cfg.badge) {
        const badgeEl = document.createElement('span');
        badgeEl.className = 'badge debug-badge';
        valRow.appendChild(badgeEl);
        this.badgeNodes.set(cfg.key, badgeEl);
      }

      card.appendChild(valRow);

      if (cfg.bar) {
        const barTrack = document.createElement('div');
        barTrack.className = 'debug-bar-track';
        const barFill = document.createElement('div');
        barFill.className = 'debug-bar-fill';
        barTrack.appendChild(barFill);
        card.appendChild(barTrack);
        this.barNodes.set(cfg.key, barFill);
      }

      this.contentGridEl.appendChild(card);
      this.cardNodes.set(cfg.key, card);
    });

    this.updateFilter();
  }

  private setupListeners(): void {
    // Close button
    const closeBtn = document.getElementById('btn-close-debug-modal');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.hide());
    }

    // Toggle button in main header
    const toggleBtn = document.getElementById('btn-debug-inspector');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => this.toggle());
    }

    // Shortcut Key (F2 or Ctrl+Shift+D)
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F2' || (e.ctrlKey && e.shiftKey && e.key === 'D')) {
        e.preventDefault();
        this.toggle();
      } else if (e.key === 'Escape' && this.isVisible) {
        this.hide();
      }
    });

    // Category Tabs
    this.categoryTabsEl.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest('.debug-tab');
      if (target) {
        this.categoryTabsEl.querySelectorAll('.debug-tab').forEach(t => t.classList.remove('active'));
        target.classList.add('active');
        this.currentCategory = target.getAttribute('data-cat') || 'all';
        this.updateFilter();
      }
    });

    // Search Input
    this.searchInputEl.addEventListener('input', () => {
      this.searchQuery = this.searchInputEl.value.trim().toLowerCase();
      this.updateFilter();
    });

    // Pause Stream Button
    this.pauseBtnEl.addEventListener('click', () => {
      this.isPaused = !this.isPaused;
      this.pauseBtnEl.textContent = this.isPaused ? '▶ Resume Live' : '⏸ Pause Live';
      this.pauseBtnEl.classList.toggle('active-btn', this.isPaused);
    });

    // Copy JSON Button
    this.copyBtnEl.addEventListener('click', () => {
      if (!this.lastPacket) return;
      navigator.clipboard.writeText(JSON.stringify(this.lastPacket, null, 2)).then(() => {
        const orig = this.copyBtnEl.textContent;
        this.copyBtnEl.textContent = '✓ Copied JSON!';
        setTimeout(() => {
          this.copyBtnEl.textContent = orig;
        }, 1500);
      });
    });
  }

  private updateFilter(): void {
    let visibleCount = 0;

    FIELD_CONFIGS.forEach((cfg) => {
      const card = this.cardNodes.get(cfg.key);
      if (!card) return;

      const matchesCat = this.currentCategory === 'all' || cfg.category === this.currentCategory;
      const matchesSearch = !this.searchQuery ||
        cfg.key.toLowerCase().includes(this.searchQuery) ||
        cfg.label.toLowerCase().includes(this.searchQuery);

      if (matchesCat && matchesSearch) {
        card.style.display = 'flex';
        visibleCount++;
      } else {
        card.style.display = 'none';
      }
    });

    if (this.counterEl) {
      this.counterEl.textContent = `${visibleCount} / ${FIELD_CONFIGS.length} fields`;
    }
  }

  public update(packet: ForzaTelemetryPacket): void {
    this.lastPacket = packet;

    // Skip DOM updates if modal hidden or live updates paused
    if (!this.isVisible || this.isPaused) return;

    FIELD_CONFIGS.forEach((cfg) => {
      const rawVal = packet[cfg.key];
      const valNode = this.valueNodes.get(cfg.key);

      if (valNode) {
        if (cfg.format) {
          valNode.textContent = cfg.format(rawVal, packet);
        } else if (typeof rawVal === 'boolean') {
          valNode.textContent = rawVal ? 'TRUE' : 'FALSE';
        } else if (typeof rawVal === 'number') {
          valNode.textContent = cfg.unit ? `${rawVal} ${cfg.unit}` : String(rawVal);
        } else {
          valNode.textContent = String(rawVal ?? '--');
        }
      }

      const badgeNode = this.badgeNodes.get(cfg.key);
      if (badgeNode && cfg.badge) {
        const b = cfg.badge(rawVal);
        badgeNode.textContent = b.text;
        badgeNode.className = `badge debug-badge ${b.className}`;
      }

      const barNode = this.barNodes.get(cfg.key);
      if (barNode && cfg.bar) {
        const b = cfg.bar(rawVal, packet);
        barNode.style.width = `${Math.max(0, Math.min(100, b.pct))}%`;
        if (b.color) {
          barNode.style.backgroundColor = b.color;
        }
      }
    });
  }

  public toggle(): void {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  public show(): void {
    this.isVisible = true;
    this.modalEl.classList.remove('hidden');
    if (this.lastPacket) {
      this.update(this.lastPacket);
    }
  }

  public hide(): void {
    this.isVisible = false;
    this.modalEl.classList.add('hidden');
  }
}
