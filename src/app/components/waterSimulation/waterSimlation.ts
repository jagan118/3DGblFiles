import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  ElementRef,
  OnInit,
  OnDestroy,
  ViewChild,
  HostListener,
  Inject,
  PLATFORM_ID,
} from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

@Component({
  selector: 'app-water-simulation',
  standalone: true,
  templateUrl: './water-simulation.component.html',
  styleUrls: ['./water-simulation.component.css'],
})
export class WaterSimulationComponent implements OnInit, OnDestroy {
  @ViewChild('rendererContainer', { static: true }) rendererContainer!: ElementRef<HTMLDivElement>;

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {}

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private animationFrameId!: number;

  // Meshes & Interaction
  private waterTank1!: THREE.Mesh;
  private waterTank2!: THREE.Mesh;
  private valveGroup!: THREE.Group;
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();

  // Logic Variables
  private isFlowing = false;
  private flowToTank2 = true;
  private maxScaleY = 1.0;
  private minScaleY = 0.001;
  private fluidSpeed = 0.03;
  private tankBottomY = -0.975;
  // Logic Variables
  private hoveredObject: THREE.Mesh | null = null;
  private originalColor = new THREE.Color();

  ngOnInit(): void {
    // FIX 1: Correctly execute the function check with the platform token
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.initThree();
    this.createScene();
    this.animate();
  }

  private initThree(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd3d3d3);

    const width = this.rendererContainer.nativeElement.clientWidth;
    const height = this.rendererContainer.nativeElement.clientHeight;
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 2, 8);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.rendererContainer.nativeElement.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableZoom = true; // Allows zooming closer/further
    this.controls.enablePan = true;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 10, 7);
    this.scene.add(dirLight);
  }

  private createScene(): void {
    // Materials
    const glassMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.3,
      roughness: 0.1,
      metalness: 0.1,
      depthWrite: false,
    });
    const waterMaterial = new THREE.MeshStandardMaterial({
      color: 0x004477,
      transparent: true,
      opacity: 0.8,
      roughness: 0.2,
      depthWrite: false,
    });
    const pipeMaterial = new THREE.MeshStandardMaterial({ color: 0x003355, roughness: 0.5 });
    const valveMaterial = new THREE.MeshStandardMaterial({ color: 0x8b0000, roughness: 0.4 });

    // 1. Glass Tanks (Kept at 2x2x2)
    const tankGeometry = new THREE.BoxGeometry(2, 2, 2);
    const tank1 = new THREE.Mesh(tankGeometry, glassMaterial);
    tank1.position.set(-3, 0, 0);
    this.scene.add(tank1);

    const tank2 = new THREE.Mesh(tankGeometry, glassMaterial);
    tank2.position.set(3, 0, 0);
    this.scene.add(tank2);

    // 2. FIX: Shrink the water slightly more to leave a clear gap on all sides
    // Old: 1.95, 1.95, 1.95 -> New: 1.90 to guarantee it stays inside the glass shell
    const waterGeometry = new THREE.BoxGeometry(1.9, 1.9, 1.9);

    // 3. FIX: Adjust tankBottomY to account for the new water height (1.90)
    // To rest perfectly on the inside bottom of a tank at Y=0 with height 2:
    // Inside floor is at -1.0. Half of water height is 0.95. So floor offset is -1.0 + 0.95 = -0.05 from the base.
    this.tankBottomY = -0.95;

    this.waterTank1 = new THREE.Mesh(waterGeometry, waterMaterial);
    this.waterTank1.position.set(-3, 0, 0); // Starts Full
    this.scene.add(this.waterTank1);

    this.waterTank2 = new THREE.Mesh(waterGeometry, waterMaterial);
    this.waterTank2.position.set(3, this.tankBottomY, 0); // Starts Empty
    this.waterTank2.scale.y = this.minScaleY;
    this.scene.add(this.waterTank2);

    // Connecting Pipe
    const pipeGeometry = new THREE.CylinderGeometry(0.15, 0.15, 4);
    const pipe = new THREE.Mesh(pipeGeometry, pipeMaterial);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, -0.7, 0);
    this.scene.add(pipe);

    // Valve Group
    this.valveGroup = new THREE.Group();
    const handleGeom = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12);
    const handle = new THREE.Mesh(handleGeom, valveMaterial);
    handle.position.y = 0.2;
    this.valveGroup.add(handle);
    
    const stemGeom = new THREE.CylinderGeometry(0.05, 0.05, 0.3);
    const stem = new THREE.Mesh(stemGeom, pipeMaterial);
    this.valveGroup.add(stem);
    
    this.valveGroup.position.set(0, -0.5, 0);
    this.scene.add(this.valveGroup);
}
@HostListener('window:resize')
onResize(): void {
if (!isPlatformBrowser(this.platformId)) return;

const width = this.rendererContainer.nativeElement.clientWidth;
const height = this.rendererContainer.nativeElement.clientHeight;

this.camera.aspect = width / height;
this.camera.updateProjectionMatrix();
this.renderer.setSize(width, height);
}
// 1. FIX: Update onClick to use bounding client rect
  @HostListener('window:click', ['$event'])
  onClick(event: MouseEvent): void {
    if (!isPlatformBrowser(this.platformId) || !this.renderer) return;

    // Get the actual position and dimensions of the canvas element
    const rect = this.renderer.domElement.getBoundingClientRect();

    // Calculate mouse position relative strictly to this canvas container
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.valveGroup.children);

    if (intersects.length > 0) {
      this.isFlowing = !this.isFlowing;
    }
  }

  // 2. FIX: Update onPointerMove to use bounding client rect
  @HostListener('window:pointermove', ['$event'])
  onPointerMove(event: PointerEvent): void {
    if (!isPlatformBrowser(this.platformId) || !this.renderer) return;

    // Get the actual position and dimensions of the canvas element
    const rect = this.renderer.domElement.getBoundingClientRect();

    // Calculate mouse position relative strictly to this canvas container
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Intersect with the valve group's children
    const intersects = this.raycaster.intersectObjects(this.valveGroup.children);

    if (intersects.length > 0) {
      const intersectedMesh = intersects[0].object as THREE.Mesh;
      const material = intersectedMesh.material as THREE.MeshStandardMaterial;

      if (this.hoveredObject !== intersectedMesh) {
        if (this.hoveredObject) {
          (this.hoveredObject.material as THREE.MeshStandardMaterial).color.copy(
            this.originalColor,
          );
        }

        this.hoveredObject = intersectedMesh;
        this.originalColor.copy(material.color);
        material.color.setHex(0xff4500);
        document.body.style.cursor = 'pointer';
      }
    } else {
      if (this.hoveredObject) {
        (this.hoveredObject.material as THREE.MeshStandardMaterial).color.copy(this.originalColor);
        this.hoveredObject = null;
        document.body.style.cursor = 'default';
      }
    }
  }

  private animate = (): void => {
    this.animationFrameId = requestAnimationFrame(this.animate);
    this.controls.update();

    if (this.isFlowing) {
      this.valveGroup.rotation.y += 0.02;

      if (this.flowToTank2) {
        // --- FLOW FROM TANK 1 TO TANK 2 ---
        if (this.waterTank1.scale.y > this.minScaleY) {
          this.waterTank1.scale.y -= this.fluidSpeed;
          this.waterTank1.position.y = this.tankBottomY + (this.waterTank1.scale.y * 1.9) / 2;

          this.waterTank2.scale.y += this.fluidSpeed;
          this.waterTank2.position.y = this.tankBottomY + (this.waterTank2.scale.y * 1.9) / 2;
        } else {
          // Tank 1 is empty! Stop flowing and set up next click to go backwards
          this.isFlowing = false;
          this.flowToTank2 = false;
        }
      } else {
        // --- FLOW FROM TANK 2 TO TANK 1 ---
        if (this.waterTank2.scale.y > this.minScaleY) {
          this.waterTank2.scale.y -= this.fluidSpeed;
          this.waterTank2.position.y = this.tankBottomY + (this.waterTank2.scale.y * 1.9) / 2;

          this.waterTank1.scale.y += this.fluidSpeed;
          this.waterTank1.position.y = this.tankBottomY + (this.waterTank1.scale.y * 1.9) / 2;
        } else {
          // Tank 2 is empty! Stop flowing and set up next click to go forward
          this.isFlowing = false;
          this.flowToTank2 = true;
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  ngOnDestroy(): void {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    // FIX 3: Add a safety check to avoid the 'dispose' of undefined crash
    if (this.renderer) {
      this.renderer.dispose();
    }
  }
}
