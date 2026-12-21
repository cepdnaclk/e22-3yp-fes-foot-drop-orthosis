import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Pause, Play, RotateCcw } from 'lucide-react';

interface PhaseDef {
  id: number;
  label: string;
  range: [number, number];
  fesActive: boolean;
  caption: string;
}

const PHASES: PhaseDef[] = [
  {
    id: 1,
    label: 'Heel Strike',
    range: [0.0, 0.14],
    fesActive: false,
    caption: 'Heel FSR impact cuts stimulation off within 15 ms for smooth ground contact.',
  },
  {
    id: 2,
    label: 'Stance (ZUPT)',
    range: [0.14, 0.38],
    fesActive: false,
    caption: 'Plantigrade weight bearing inhibits stimulation and resets gyroscope drift every stride.',
  },
  {
    id: 3,
    label: 'Heel-Off',
    range: [0.38, 0.54],
    fesActive: false,
    caption: 'Load shifts forward to the 1st metatarsal; system runs a 50 kHz electrode contact check.',
  },
  {
    id: 4,
    label: 'Toe-Off',
    range: [0.54, 0.66],
    fesActive: true,
    caption: 'Hallux unloads as the shank pitches forward, triggering biphasic stimulation within 15 ms.',
  },
  {
    id: 5,
    label: 'Swing',
    range: [0.66, 1.0],
    fesActive: true,
    caption: 'Constant-current pulses hold clean ankle dorsiflexion clearance until the next heel strike.',
  },
];

const CAMERA_VIEWS = [
  { id: 'side', label: 'Overview', az: 0.48, el: 0.2, dist: 5.1, y: 0.96 },
  { id: 'cuff', label: 'Shank Cuff', az: 0.72, el: 0.25, dist: 3.1, y: 1.56 },
  { id: 'foot', label: 'Foot & Insole', az: 0.55, el: 0.08, dist: 3.0, y: 0.22 },
];

function computeKinematics(phase: number, fesEnabled: boolean) {
  let ankleDeg = 0;
  let liftY = 0;
  let shankTilt = 0;
  let strideX = 0;
  let fsr: [number, number, number, number] = [0, 0, 0, 0];

  if (phase < 0.14) {
    const t = phase / 0.14;
    ankleDeg = 10 * (1 - t);
    liftY = 0.03 * (1 - t);
    shankTilt = 0.2 * (1 - t) + 0.04 * t;
    strideX = 0.24 * (1 - t) + 0.14 * t;
    fsr = [0.65 + 0.35 * Math.sin(t * Math.PI), 0.18 * t, 0.08 * t, 0];
  } else if (phase < 0.38) {
    const t = (phase - 0.14) / 0.24;
    ankleDeg = 0;
    liftY = 0;
    shankTilt = 0.04 - 0.14 * t;
    strideX = 0.14 - 0.24 * t;
    fsr = [0.9 * (1 - 0.35 * t), 0.8 + 0.16 * Math.sin(t * Math.PI), 0.55 + 0.3 * t, 0.15 + 0.25 * t];
  } else if (phase < 0.54) {
    const t = (phase - 0.38) / 0.16;
    ankleDeg = -14 * t;
    liftY = 0.05 * t;
    shankTilt = -0.1 - 0.13 * t;
    strideX = -0.1 - 0.15 * t;
    fsr = [Math.max(0, 0.55 * (1 - t * 1.4)), 0.7 * (1 - 0.55 * t), 0.96 - 0.15 * t, 0.45 + 0.5 * t];
  } else if (phase < 0.66) {
    const t = (phase - 0.54) / 0.12;
    ankleDeg = fesEnabled ? -14 + 22 * t : -14 - 8 * t;
    liftY = 0.05 + (fesEnabled ? 0.14 : 0.05) * t;
    shankTilt = -0.23 + 0.12 * t;
    strideX = -0.25 + 0.12 * t;
    fsr = [0, 0.12 * (1 - t), 0.35 * (1 - t), 0.9 * (1 - t)];
  } else {
    const t = (phase - 0.66) / 0.34;
    const arc = Math.sin(t * Math.PI);
    ankleDeg = fesEnabled ? 8 + 6 * arc : -22 - 4 * arc;
    liftY = (fesEnabled ? 0.22 : 0.09) * arc + (fesEnabled ? 0.06 : 0.01);
    shankTilt = -0.11 + 0.31 * t;
    strideX = -0.13 + 0.37 * t;
    fsr = [0, 0, 0, 0];
  }

  const clearanceCm =
    phase >= 0.58
      ? Math.max(0, Number((liftY * 22 + (ankleDeg > 0 ? ankleDeg * 0.16 : ankleDeg * 0.11)).toFixed(1)))
      : 0.0;

  return { ankleDeg, liftY, shankTilt, strideX, fsr, clearanceCm };
}

function phaseForValue(p: number): PhaseDef {
  return PHASES.find((ph) => p >= ph.range[0] && p < ph.range[1]) ?? PHASES[4];
}

export const GaitScene3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fesEnabled, setFesEnabled] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [lockedId, setLockedId] = useState<number | null>(null);
  const [activeView, setActiveView] = useState('side');
  const [webglFallback, setWebglFallback] = useState(false);

  const [readout, setReadout] = useState({
    phaseDef: PHASES[4],
    ankleDeg: 11.2,
    clearanceCm: 4.1,
    stimMa: 38,
    fsr: [0, 0, 0, 0] as [number, number, number, number],
  });

  const simRef = useRef({
    fesEnabled: true,
    isPlaying: true,
    lockedId: null as number | null,
    phase: 0.76,
    targetAz: 0.48,
    targetEl: 0.2,
    targetDist: 5.1,
    targetY: 0.96,
    az: 0.48,
    el: 0.2,
    dist: 5.1,
    lookY: 0.96,
    dragging: false,
    touchLocked: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    simRef.current.fesEnabled = fesEnabled;
    simRef.current.isPlaying = isPlaying;
    simRef.current.lockedId = lockedId;
  }, [fesEnabled, isPlaying, lockedId]);

  const setCameraPreset = (preset: (typeof CAMERA_VIEWS)[number]) => {
    setActiveView(preset.id);
    simRef.current.targetAz = preset.az;
    simRef.current.targetEl = preset.el;
    simRef.current.targetDist = preset.dist;
    simRef.current.targetY = preset.y;
  };

  const handlePhaseClick = (ph: PhaseDef) => {
    if (lockedId === ph.id) {
      setLockedId(null);
      setIsPlaying(true);
    } else {
      setLockedId(ph.id);
      setIsPlaying(false);
      simRef.current.phase = (ph.range[0] + ph.range[1]) / 2;
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      34,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      50,
    );

    // Soft Architectural Product Studio Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.35));

    const keyLight = new THREE.DirectionalLight(0xfffdf8, 1.45);
    keyLight.position.set(4, 7, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.7);
    fillLight.position.set(-4, 3, -3);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.55);
    rimLight.position.set(0, 4, -5);
    scene.add(rimLight);

    // Subtle Studio Floor Reference Line & Shadow Disc
    const floorMat = new THREE.MeshBasicMaterial({
      color: 0xd6d4ca,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const floorRing = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.2, 72), floorMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = -0.02;
    scene.add(floorRing);

    const groundShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.65, 48),
      new THREE.MeshBasicMaterial({ color: 0x111315, transparent: true, opacity: 0.08 }),
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.y = -0.018;
    scene.add(groundShadow);

    const dragMat = new THREE.MeshBasicMaterial({
      color: 0xc84332,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const dragRing = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.28, 32), dragMat);
    dragRing.rotation.x = -Math.PI / 2;
    dragRing.position.set(0.36, -0.012, 0);
    scene.add(dragRing);

    // Industrial Design Materials
    const limbMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9d7cf,
      roughness: 0.52,
      metalness: 0.04,
      transparent: true,
      opacity: 0.88,
      clearcoat: 0.15,
    });
    const cuffMat = new THREE.MeshStandardMaterial({
      color: 0x262b33,
      roughness: 0.82,
      metalness: 0.06,
    });
    const podMat = new THREE.MeshStandardMaterial({
      color: 0xfafaf8,
      roughness: 0.28,
      metalness: 0.08,
    });
    const tealMat = new THREE.MeshStandardMaterial({
      color: 0x0e6b74,
      emissive: 0x0e6b74,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    });
    const nerveMat = new THREE.MeshStandardMaterial({
      color: 0x0e6b74,
      emissive: 0x148f9b,
      emissiveIntensity: 0.18,
      roughness: 0.25,
    });
    const electrodeMat = new THREE.MeshStandardMaterial({
      color: 0xedece6,
      emissive: 0x0e6b74,
      emissiveIntensity: 0.08,
      roughness: 0.5,
    });
    const eStopMat = new THREE.MeshStandardMaterial({
      color: 0xc84332,
      roughness: 0.35,
    });

    // Articulated Lower Limb Hierarchy
    const legRoot = new THREE.Group();
    scene.add(legRoot);

    const shankGroup = new THREE.Group();
    shankGroup.position.set(0, 0.34, 0);
    legRoot.add(shankGroup);

    const shinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.152, 1.9, 36), limbMat);
    shinMesh.position.y = 0.97;
    shankGroup.add(shinMesh);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), limbMat);
    kneeCap.position.y = 1.92;
    shankGroup.add(kneeCap);

    const nerveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 1.75, 0.16),
      new THREE.Vector3(0.09, 1.46, 0.18),
      new THREE.Vector3(0.11, 1.05, 0.14),
      new THREE.Vector3(0.08, 0.55, 0.11),
      new THREE.Vector3(0.06, 0.14, 0.08),
    ]);
    shankGroup.add(new THREE.Mesh(new THREE.TubeGeometry(nerveCurve, 44, 0.015, 10, false), nerveMat));

    const pulseBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x0e6b74 }),
    );
    pulseBead.visible = false;
    shankGroup.add(pulseBead);

    const cuffMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.226, 0.42, 36), cuffMat);
    cuffMesh.position.y = 1.44;
    shankGroup.add(cuffMesh);

    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.008, 12, 48), tealMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 1.64;
    shankGroup.add(trimRing);

    const podGroup = new THREE.Group();
    podGroup.position.set(0.23, 1.44, 0.1);
    podGroup.rotation.y = 0.35;
    shankGroup.add(podGroup);

    podGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.33, 0.23), podMat));

    const podInset = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.27, 0.17),
      new THREE.MeshStandardMaterial({ color: 0x1e232a, roughness: 0.45 }),
    );
    podInset.position.x = 0.064;
    podGroup.add(podInset);

    const eStopBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.026, 20), eStopMat);
    eStopBtn.rotation.z = -Math.PI / 2;
    eStopBtn.position.set(0.08, 0.02, 0);
    podGroup.add(eStopBtn);

    const statusStrip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.075), tealMat);
    statusStrip.position.set(0.075, 0.1, 0);
    podGroup.add(statusStrip);

    const elec1 = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.016, 24), electrodeMat);
    elec1.rotation.z = Math.PI / 2;
    elec1.rotation.y = -0.35;
    elec1.position.set(0.17, 1.12, 0.14);
    shankGroup.add(elec1);

    const elec2 = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.016, 24), electrodeMat);
    elec2.rotation.z = Math.PI / 2;
    elec2.rotation.y = -0.25;
    elec2.position.set(0.14, 0.78, 0.13);
    shankGroup.add(elec2);

    const leadMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 });
    shankGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.24, 1.28, 0.12),
            new THREE.Vector3(0.27, 1.18, 0.18),
            new THREE.Vector3(0.19, 1.12, 0.15),
          ]),
          20,
          0.006,
          8,
          false,
        ),
        leadMat,
      ),
    );
    shankGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.22, 1.28, 0.06),
            new THREE.Vector3(0.26, 1.0, 0.17),
            new THREE.Vector3(0.16, 0.78, 0.14),
          ]),
          24,
          0.006,
          8,
          false,
        ),
        leadMat,
      ),
    );

    const coilPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const a = t * 13 * Math.PI * 2;
      const y = 1.26 * (1 - t) + 0.08 * t;
      const cx = 0.21 * (1 - t) + 0.24 * t + Math.sin(t * Math.PI) * 0.07;
      const cz = 0.02 * (1 - t) + 0.05 * t;
      coilPts.push(new THREE.Vector3(cx + Math.cos(a) * 0.023, y, cz + Math.sin(a) * 0.023));
    }
    shankGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 160, 0.0065, 8, false),
        new THREE.MeshStandardMaterial({ color: 0x525866, roughness: 0.45 }),
      ),
    );

    const ankleGroup = new THREE.Group();
    shankGroup.add(ankleGroup);

    ankleGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.152, 24, 24), limbMat));

    const footBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.132, 0.46, 12, 24), limbMat);
    footBody.rotation.z = Math.PI / 2;
    footBody.scale.set(0.86, 1, 1.05);
    footBody.position.set(0.24, -0.17, 0);
    ankleGroup.add(footBody);

    const insoleBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.028, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.7 }),
    );
    insoleBase.position.set(0.23, -0.305, 0);
    ankleGroup.add(insoleBase);

    const fsrCoords: [number, number][] = [
      [-0.07, 0.0],
      [0.32, 0.08],
      [0.35, -0.075],
      [0.53, -0.055],
    ];
    const fsrMats: THREE.MeshStandardMaterial[] = [];
    const fsrMeshes: THREE.Mesh[] = [];
    fsrCoords.forEach(([fx, fz]) => {
      const m = new THREE.MeshStandardMaterial({
        color: 0x0e6b74,
        emissive: 0x0e6b74,
        emissiveIntensity: 0.1,
        roughness: 0.35,
      });
      fsrMats.push(m);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.014, 20), m);
      disc.position.set(fx, -0.32, fz);
      ankleGroup.add(disc);
      fsrMeshes.push(disc);
    });

    const footPod = new THREE.Group();
    footPod.position.set(0.26, -0.04, 0);
    footPod.rotation.z = -0.22;
    ankleGroup.add(footPod);
    footPod.add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.062, 0.13), podMat));
    const footPodDot = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.014, 0.045), tealMat);
    footPodDot.position.y = 0.032;
    footPod.add(footPodDot);

    // Mobile-friendly pointer orbit: pan-y preserves smooth vertical page scrolling on touchscreens
    const domEl = renderer.domElement;
    domEl.style.cursor = 'grab';
    domEl.style.touchAction = 'pan-y';

    const onDown = (e: PointerEvent) => {
      simRef.current.dragging = true;
      simRef.current.touchLocked = e.pointerType !== 'touch';
      simRef.current.startX = e.clientX;
      simRef.current.startY = e.clientY;
      simRef.current.lastX = e.clientX;
      simRef.current.lastY = e.clientY;
      domEl.style.cursor = 'grabbing';
      if (e.pointerType !== 'touch') {
        domEl.setPointerCapture(e.pointerId);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!simRef.current.dragging) return;
      if (!simRef.current.touchLocked) {
        const totalDx = Math.abs(e.clientX - simRef.current.startX);
        const totalDy = Math.abs(e.clientY - simRef.current.startY);
        if (totalDx > 6 && totalDx > totalDy) {
          simRef.current.touchLocked = true;
        } else {
          return;
        }
      }
      simRef.current.targetAz -= (e.clientX - simRef.current.lastX) * 0.0075;
      if (e.pointerType !== 'touch') {
        simRef.current.targetEl = Math.max(
          -0.18,
          Math.min(0.75, simRef.current.targetEl + (e.clientY - simRef.current.lastY) * 0.005),
        );
      }
      simRef.current.lastX = e.clientX;
      simRef.current.lastY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      simRef.current.dragging = false;
      simRef.current.touchLocked = false;
      domEl.style.cursor = 'grab';
      try {
        domEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    domEl.addEventListener('pointerdown', onDown);
    domEl.addEventListener('pointermove', onMove);
    domEl.addEventListener('pointerup', onUp);
    domEl.addEventListener('pointercancel', onUp);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.fov = w < 480 ? 39 : 34;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let animId = 0;
    let prev = performance.now();
    let tick = 0;

    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const st = simRef.current;

      if (st.isPlaying && st.lockedId === null) {
        st.phase = (st.phase + dt * 0.34) % 1.0;
      }

      const kin = computeKinematics(st.phase, st.fesEnabled);
      const ph = phaseForValue(st.phase);
      const firing = st.fesEnabled && ph.fesActive;

      legRoot.position.y = kin.liftY;
      legRoot.position.x = kin.strideX;
      shankGroup.rotation.z = kin.shankTilt;
      ankleGroup.rotation.z = THREE.MathUtils.degToRad(kin.ankleDeg);
      groundShadow.position.x = kin.strideX + 0.16;

      if (firing) {
        const w = 0.5 + 0.5 * Math.sin(now * 0.022);
        nerveMat.emissiveIntensity = 0.7 + 0.9 * w;
        electrodeMat.emissiveIntensity = 0.35 + 0.45 * w;
        pulseBead.visible = true;
        pulseBead.position.copy(nerveCurve.getPointAt((now * 0.0024) % 1));
      } else {
        nerveMat.emissiveIntensity = 0.12;
        electrodeMat.emissiveIntensity = 0.04;
        pulseBead.visible = false;
      }

      const draggingToe = !st.fesEnabled && st.phase > 0.65 && st.phase < 0.96;
      dragMat.opacity = draggingToe ? 0.48 : 0;
      dragRing.position.x = legRoot.position.x + 0.4;

      for (let i = 0; i < 4; i++) {
        fsrMats[i].emissiveIntensity = 0.08 + kin.fsr[i] * 1.4;
        const s = 1 + kin.fsr[i] * 0.2;
        fsrMeshes[i].scale.set(s, 1, s);
      }

      st.az += (st.targetAz - st.az) * 0.08;
      st.el += (st.targetEl - st.el) * 0.08;
      st.dist += (st.targetDist - st.dist) * 0.08;
      st.lookY += (st.targetY - st.lookY) * 0.08;

      camera.position.set(
        Math.sin(st.az) * Math.cos(st.el) * st.dist,
        st.lookY + Math.sin(st.el) * st.dist,
        Math.cos(st.az) * Math.cos(st.el) * st.dist,
      );
      camera.lookAt(0.12, st.lookY, 0);
      renderer.render(scene, camera);

      tick += dt;
      if (tick > 0.05) {
        tick = 0;
        setReadout({
          phaseDef: ph,
          ankleDeg: Number(kin.ankleDeg.toFixed(1)),
          clearanceCm: kin.clearanceCm,
          stimMa: firing ? 38 : 0,
          fsr: kin.fsr,
        });
      }
    };

    animId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      domEl.removeEventListener('pointerdown', onDown);
      domEl.removeEventListener('pointermove', onMove);
      domEl.removeEventListener('pointerup', onUp);
      domEl.removeEventListener('pointercancel', onUp);
      renderer.dispose();
    };
  }, []);

  const fsrShort = ['Heel', '5th Met', '1st Met', 'Hallux'];

  return (
    <section id="gait-lab" className="py-16 sm:py-28 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        {/* Clean Header + Responsive Mode Switch */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 mb-8 sm:mb-10">
          <div className="max-w-xl">
            <p className="eyebrow mb-3">02 · Interactive 3D Gait Model</p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.025em]">
              Compare untreated foot drop against active FES.
            </h2>
          </div>

          <div
            className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex p-1 rounded-full self-start md:self-end"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => setFesEnabled(false)}
              className="min-h-[40px] px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer"
              style={{
                backgroundColor: !fesEnabled ? 'var(--bg-surface)' : 'transparent',
                color: !fesEnabled ? 'var(--alert)' : 'var(--ink-muted)',
                boxShadow: !fesEnabled ? '0 1px 3px rgba(17,19,21,0.08)' : undefined,
              }}
            >
              Without FES
            </button>
            <button
              type="button"
              onClick={() => setFesEnabled(true)}
              className="min-h-[40px] px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer"
              style={{
                backgroundColor: fesEnabled ? 'var(--bg-surface)' : 'transparent',
                color: fesEnabled ? 'var(--accent)' : 'var(--ink-muted)',
                boxShadow: fesEnabled ? '0 1px 3px rgba(17,19,21,0.08)' : undefined,
              }}
            >
              With StrideX
            </button>
          </div>
        </div>

        {/* Clean Studio Card */}
        <div className="card-clean rounded-2xl sm:rounded-3xl overflow-hidden">
          {/* Top Minimal Toolbar */}
          <div
            className="px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2"
            style={{ borderBottom: '1px solid var(--border-hairline)' }}
          >
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {CAMERA_VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setCameraPreset(v)}
                  className="shrink-0 min-h-[34px] px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer"
                  style={{
                    backgroundColor: activeView === v.id ? 'var(--bg-subtle)' : 'transparent',
                    color: activeView === v.id ? 'var(--ink-primary)' : 'var(--ink-muted)',
                  }}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (lockedId !== null) setLockedId(null);
                  setIsPlaying((p) => !p);
                }}
                className="min-h-[34px] inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span className="hidden xs:inline">{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCameraPreset(CAMERA_VIEWS[0])}
                className="w-8 h-8 inline-flex items-center justify-center rounded-full cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
                title="Reset view"
                aria-label="Reset 3D camera"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3D Studio Viewport */}
          <div
            className="relative h-[300px] sm:h-[430px] w-full"
            style={{
              background: 'radial-gradient(circle at 50% 42%, #ffffff 0%, #efeee8 100%)',
            }}
          >
            {webglFallback ? (
              <div className="w-full h-full flex items-center justify-center p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
                WebGL is disabled in this browser. Select any gait phase below to inspect StrideX operation.
              </div>
            ) : (
              <div ref={mountRef} className="w-full h-full" />
            )}

            {/* Desktop Corner Telemetry (Hidden on small phones so the 3D leg stays unobstructed) */}
            <div className="hidden sm:flex pointer-events-none absolute top-5 left-6 items-center gap-6">
              <div>
                <div className="text-[11px] font-mono-tech uppercase" style={{ color: 'var(--ink-muted)' }}>
                  Ankle Pitch
                </div>
                <div
                  className="font-mono-tech text-lg font-medium"
                  style={{ color: readout.ankleDeg < -16 ? 'var(--alert)' : 'var(--ink-primary)' }}
                >
                  {readout.ankleDeg > 0 ? `+${readout.ankleDeg}°` : `${readout.ankleDeg}°`}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-mono-tech uppercase" style={{ color: 'var(--ink-muted)' }}>
                  Clearance
                </div>
                <div className="font-mono-tech text-lg font-medium">
                  {readout.clearanceCm.toFixed(1)} cm
                </div>
              </div>
              <div>
                <div className="text-[11px] font-mono-tech uppercase" style={{ color: 'var(--ink-muted)' }}>
                  Stimulation
                </div>
                <div
                  className="font-mono-tech text-lg font-medium"
                  style={{ color: readout.stimMa > 0 ? 'var(--accent)' : 'var(--ink-muted)' }}
                >
                  {readout.stimMa > 0 ? `${readout.stimMa} mA` : 'Off'}
                </div>
              </div>
            </div>

            {/* Desktop FSR Dots */}
            <div className="hidden sm:flex pointer-events-none absolute bottom-4 left-6 items-center gap-4">
              {fsrShort.map((name, i) => {
                const active = readout.fsr[i] > 0.25;
                return (
                  <div key={name} className="flex items-center gap-1.5 text-[11px] font-mono-tech" style={{ color: 'var(--ink-muted)' }}>
                    <span
                      className="w-2 h-2 rounded-full transition-colors"
                      style={{ backgroundColor: active ? 'var(--accent)' : '#cfcdc3' }}
                    />
                    {name}
                  </div>
                );
              })}
            </div>

            <div className="pointer-events-none absolute bottom-3 right-4 sm:bottom-4 sm:right-6 text-[11px] font-mono-tech" style={{ color: 'var(--ink-muted)' }}>
              Swipe to rotate
            </div>
          </div>

          {/* Dedicated Mobile Telemetry Strip (Clean, Zero Overlap with 3D model) */}
          <div
            className="sm:hidden px-4 py-3 space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderTop: '1px solid var(--border-hairline)',
            }}
          >
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[10px] font-mono-tech uppercase" style={{ color: 'var(--ink-muted)' }}>
                  Pitch
                </div>
                <div
                  className="font-mono-tech text-sm font-medium"
                  style={{ color: readout.ankleDeg < -16 ? 'var(--alert)' : 'var(--ink-primary)' }}
                >
                  {readout.ankleDeg > 0 ? `+${readout.ankleDeg}°` : `${readout.ankleDeg}°`}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono-tech uppercase" style={{ color: 'var(--ink-muted)' }}>
                  Clearance
                </div>
                <div className="font-mono-tech text-sm font-medium">{readout.clearanceCm.toFixed(1)} cm</div>
              </div>
              <div>
                <div className="text-[10px] font-mono-tech uppercase" style={{ color: 'var(--ink-muted)' }}>
                  FES Output
                </div>
                <div
                  className="font-mono-tech text-sm font-medium"
                  style={{ color: readout.stimMa > 0 ? 'var(--accent)' : 'var(--ink-muted)' }}
                >
                  {readout.stimMa > 0 ? `${readout.stimMa} mA` : 'Off'}
                </div>
              </div>
            </div>
            <div
              className="pt-2 flex items-center justify-between text-[11px] font-mono-tech"
              style={{ borderTop: '1px solid var(--border-hairline)', color: 'var(--ink-muted)' }}
            >
              {fsrShort.map((name, i) => (
                <span key={name} className="inline-flex items-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: readout.fsr[i] > 0.25 ? 'var(--accent)' : '#cfcdc3' }}
                  />
                  {name}
                </span>
              ))}
            </div>
          </div>

          {/* 5-State Phase Selector: Horizontal Snap-Scroll Rail on Mobile, 5-Col Grid on Desktop */}
          <div
            className="flex overflow-x-auto snap-x no-scrollbar md:grid md:grid-cols-5"
            style={{ borderTop: '1px solid var(--border-hairline)' }}
          >
            {PHASES.map((ph, idx) => {
              const current = readout.phaseDef.id === ph.id;
              return (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => handlePhaseClick(ph)}
                  className="snap-start shrink-0 min-w-[138px] md:min-w-0 p-3.5 sm:p-4 text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor: current ? 'var(--accent-tint)' : 'var(--bg-surface)',
                    borderRight: idx < PHASES.length - 1 ? '1px solid var(--border-hairline)' : undefined,
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-tech mb-1">
                    <span style={{ color: current ? 'var(--accent)' : 'var(--ink-muted)' }}>0{ph.id}</span>
                    {ph.fesActive && <span style={{ color: 'var(--accent)' }}>FES</span>}
                  </div>
                  <div
                    className="font-display text-xs sm:text-sm font-semibold whitespace-nowrap"
                    style={{ color: current ? 'var(--ink-primary)' : 'var(--ink-secondary)' }}
                  >
                    {ph.label}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Single Quiet Explanation Line */}
          <div
            className="px-4 sm:px-6 py-3.5 sm:py-4 text-xs sm:text-sm leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderTop: '1px solid var(--border-hairline)',
              color: 'var(--ink-secondary)',
            }}
          >
            <strong style={{ color: 'var(--ink-primary)' }}>{readout.phaseDef.label}:</strong>{' '}
            {readout.phaseDef.caption}
          </div>
        </div>
      </div>
    </section>
  );
};
