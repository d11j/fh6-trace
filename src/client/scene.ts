import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DynamicGridManager } from './gridManager';

export type CameraTrackingMode = 'free' | 'follow' | 'chase';

/**
 * Target maximum FPS for the render loop.
 * Set to 0 or negative value (e.g., -1) for unlimited FPS (unlocked / sync to display refresh rate).
 */
export const TARGET_FPS = 60;

export class AppScene {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;
  public controls: OrbitControls;
  public gridManager: DynamicGridManager;

  private canvas: HTMLCanvasElement;
  private animFrameId: number | null = null;
  private frameCount = 0;
  private lastFpsTime = performance.now();
  private fps = 60;

  private maxFps: number = TARGET_FPS;
  private lastRenderTime = performance.now();

  private cameraMode: CameraTrackingMode = 'follow';
  private resizeCallbacks: ((width: number, height: number) => void)[] = [];

  constructor(canvasId: string) {
    const canvasEl = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvasEl) {
      throw new Error(`Canvas element #${canvasId} not found`);
    }
    this.canvas = canvasEl;

    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0f19);
    this.scene.fog = new THREE.FogExp2(0x0b0f19, 0.003);

    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      2000
    );
    this.camera.position.set(0, 20, 40);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 4. Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.1; // Allow slightly below horizon
    this.controls.minDistance = 2;
    this.controls.maxDistance = 500;

    // 5. Lighting & Grid Manager Setup
    this.setupLighting();
    this.gridManager = new DynamicGridManager(this.scene);
    this.setupHelpers();

    // 6. Event listeners
    window.addEventListener('resize', this.onWindowResize.bind(this));
  }

  private setupLighting(): void {
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(100, 200, 100);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 600;
    this.scene.add(dirLight);

    // Subtle blue accent point light at origin
    const pointLight = new THREE.PointLight(0x06b6d4, 2, 100);
    pointLight.position.set(0, 10, 0);
    this.scene.add(pointLight);
  }

  private setupHelpers(): void {
    // Axes Helper at Origin (X=Red, Y=Green, Z=Blue)
    const axesHelper = new THREE.AxesHelper(15);
    const axesMat = axesHelper.material as THREE.LineBasicMaterial;
    axesMat.linewidth = 2;
    this.scene.add(axesHelper);
  }

  /**
   * Update dynamic grid position & elevation guides
   */
  public updateGrid(vehiclePosition: THREE.Vector3): void {
    this.gridManager.update(vehiclePosition);
  }

  public setCameraMode(mode: CameraTrackingMode): void {
    this.cameraMode = mode;
  }

  public getCameraMode(): CameraTrackingMode {
    return this.cameraMode;
  }

  public setMaxFps(fps: number): void {
    this.maxFps = fps;
  }

  public getMaxFps(): number {
    return this.maxFps;
  }

  public onResize(callback: (width: number, height: number) => void): void {
    this.resizeCallbacks.push(callback);
  }

  /**
   * Update camera position and target depending on camera mode and vehicle position
   */
  public updateCamera(vehiclePosition: THREE.Vector3, yaw = 0): void {
    if (this.cameraMode === 'free') {
      // Free Orbit: user controls camera position & target freely
      return;
    }

    if (this.cameraMode === 'follow') {
      // Follow Target: camera offset stays constant relative to vehicle position, target locked on vehicle
      const currentTarget = this.controls.target.clone();
      const offset = this.camera.position.clone().sub(currentTarget);

      // Smoothly update target to vehicle position
      this.controls.target.lerp(vehiclePosition, 0.1);
      this.camera.position.copy(this.controls.target).add(offset);
    } else if (this.cameraMode === 'chase') {
      // Third Person Chase: Camera positions itself behind the car looking forward
      this.controls.target.lerp(vehiclePosition, 0.15);

      // Compute backward vector from vehicle yaw
      // In Forza / Three.js, vehicle forward is -Z when yaw=0
      const distance = 16;
      const height = 6;
      const chaseOffset = new THREE.Vector3(
        -Math.sin(yaw) * distance,
        height,
        Math.cos(yaw) * distance
      );

      const targetCamPos = vehiclePosition.clone().add(chaseOffset);
      this.camera.position.lerp(targetCamPos, 0.08);
    }
  }

  public resetCamera(targetPos?: THREE.Vector3): void {
    const center = targetPos ? targetPos.clone() : new THREE.Vector3(0, 0, 0);
    this.controls.target.copy(center);
    this.camera.position.copy(center).add(new THREE.Vector3(0, 20, 40));
    this.controls.update();
  }

  private onWindowResize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);

    for (const cb of this.resizeCallbacks) {
      cb(width, height);
    }
  }

  public startAnimationLoop(onUpdate?: (fps: number) => void): void {
    const animate = () => {
      this.animFrameId = requestAnimationFrame(animate);

      const now = performance.now();

      // Apply frame rate limiting if maxFps > 0
      if (this.maxFps > 0) {
        const interval = 1000 / this.maxFps;
        const delta = now - this.lastRenderTime;
        if (delta < interval) {
          return;
        }
        // Adjust lastRenderTime preventing drift over long execution
        this.lastRenderTime = now - (delta % interval);
      } else {
        this.lastRenderTime = now;
      }

      // FPS calculation
      this.frameCount++;
      if (now - this.lastFpsTime >= 1000) {
        this.fps = Math.round((this.frameCount * 1000) / (now - this.lastFpsTime));
        this.frameCount = 0;
        this.lastFpsTime = now;
        if (onUpdate) {
          onUpdate(this.fps);
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };

    this.lastRenderTime = performance.now();
    animate();
  }

  public stop(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
    }
  }
}
