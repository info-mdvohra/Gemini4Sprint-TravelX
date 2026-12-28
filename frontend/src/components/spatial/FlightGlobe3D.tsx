"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

interface FlightGlobe3DProps {
  disruptionActive?: boolean;
}

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -(radius * Math.sin(phi) * Math.cos(theta)),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function createGoldAircraft(): THREE.Group {
  const plane = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xc9a96e,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.85,
  });
  const fGeo = new THREE.ConeGeometry(0.018, 0.105, 10);
  fGeo.rotateX(Math.PI / 2);
  plane.add(new THREE.Mesh(fGeo, mat));

  const wGeo = new THREE.BoxGeometry(0.105, 0.004, 0.026);
  const w = new THREE.Mesh(wGeo, mat);
  w.position.set(0, 0, -0.01);
  plane.add(w);

  const tGeo = new THREE.BoxGeometry(0.004, 0.024, 0.018);
  const t = new THREE.Mesh(tGeo, mat);
  t.position.set(0, 0.012, -0.042);
  plane.add(t);

  return plane;
}

export function FlightGlobe3D({ disruptionActive = false }: FlightGlobe3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [routeMode, setRouteMode] = useState<"DIRECT" | "FRA_BLOCKED">("DIRECT");
  const routeModeRef = useRef(routeMode);
  const disruptionRef = useRef(disruptionActive);

  useEffect(() => {
    routeModeRef.current = routeMode;
  }, [routeMode]);

  useEffect(() => {
    disruptionRef.current = disruptionActive;
  }, [disruptionActive]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 360;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0.25, 1.18, 3.35);
    camera.lookAt(new THREE.Vector3(0, 0, 0));

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute(
      "aria-label",
      "Photorealistic 3D Flight Corridor Globe showing BLR to LHR direct route and blocked Frankfurt transit route"
    );
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.dampingFactor = 0.05;

    // Realistic Orbital Sunlight + Soft Space Fill + Rim Light
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.58));
    const sunLight = new THREE.DirectionalLight(0xfff8eb, 2.45);
    sunLight.position.set(5, 3, 4);
    scene.add(sunLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.7);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    // Deep-Space Starfield (1,100 stars)
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(1100 * 3);
    for (let i = 0; i < 1100; i++) {
      const r = 9 + Math.random() * 14;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.032,
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.72,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    // Load Real High-Res Earth Textures (Three.js official planet assets)
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    const base =
      "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets";

    const colorMap = loader.load(`${base}/earth_atmos_2048.jpg`);
    colorMap.colorSpace = THREE.SRGBColorSpace;
    const specularMap = loader.load(`${base}/earth_specular_2048.jpg`);
    const normalMap = loader.load(`${base}/earth_normal_2048.jpg`);
    const cloudsMap = loader.load(`${base}/earth_clouds_1024.png`);

    const earthGeo = new THREE.SphereGeometry(1.15, 64, 64);
    const earthMat = new THREE.MeshPhongMaterial({
      map: colorMap,
      specularMap,
      normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      specular: new THREE.Color(0x3b82f6),
      shininess: 18,
    });
    globeGroup.add(new THREE.Mesh(earthGeo, earthMat));

    // Translucent Rotating Cloud Layer
    const cloudGeo = new THREE.SphereGeometry(1.168, 48, 48);
    const cloudMat = new THREE.MeshPhongMaterial({
      map: cloudsMap,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    globeGroup.add(cloudMesh);

    // Custom GLSL Fresnel Atmospheric Rim Glow Shader
    const atmoGeo = new THREE.SphereGeometry(1.245, 48, 48);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.66 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
          gl_FragColor = vec4(0.35, 0.72, 1.0, 1.0) * intensity * 0.88;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    });
    globeGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

    // Airport Hubs (BLR, LHR, FRA) + Pulsing Radar Rings
    const blr = latLonToVec3(12.97, 77.59, 1.168);
    const lhr = latLonToVec3(51.47, -0.45, 1.168);
    const fra = latLonToVec3(50.03, 8.57, 1.168);

    const hubGeo = new THREE.SphereGeometry(0.025, 16, 16);
    const pulseGeo = new THREE.RingGeometry(0.035, 0.052, 24);
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const emeraldMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const roseMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    const beacons: THREE.Mesh[] = [];

    for (const [pos, mat] of [
      [blr, cyanMat],
      [lhr, emeraldMat],
      [fra, roseMat],
    ] as Array<[THREE.Vector3, THREE.MeshBasicMaterial]>) {
      const dot = new THREE.Mesh(hubGeo, mat);
      dot.position.copy(pos);
      globeGroup.add(dot);

      const pulse = new THREE.Mesh(pulseGeo, mat.clone());
      pulse.position.copy(pos);
      pulse.lookAt(pos.clone().multiplyScalar(2));
      globeGroup.add(pulse);
      beacons.push(pulse);
    }

    // Safe Direct Route Arc (BLR -> LHR)
    const midSafe = blr.clone().add(lhr).multiplyScalar(0.5).normalize().multiplyScalar(1.68);
    const safeCurve = new THREE.QuadraticBezierCurve3(blr, midSafe, lhr);
    const safeTubeGeo = new THREE.TubeGeometry(safeCurve, 64, 0.0095, 8, false);
    const safeTubeMat = new THREE.MeshBasicMaterial({
      color: 0xc9a96e,
      transparent: true,
      opacity: 0.95,
    });
    globeGroup.add(new THREE.Mesh(safeTubeGeo, safeTubeMat));

    // Blocked Transit Arc (BLR -> FRA)
    const midFra = blr.clone().add(fra).multiplyScalar(0.5).normalize().multiplyScalar(1.56);
    const fraCurve = new THREE.QuadraticBezierCurve3(blr, midFra, fra);
    const fraTubeGeo = new THREE.TubeGeometry(fraCurve, 48, 0.008, 8, false);
    const fraTubeMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.25,
    });
    globeGroup.add(new THREE.Mesh(fraTubeGeo, fraTubeMat));

    // Gleaming 3D Gold Aircraft
    const aircraft = createGoldAircraft();
    globeGroup.add(aircraft);

    // Orient facing Europe / India corridor
    globeGroup.rotation.y = -2.42;
    globeGroup.rotation.x = 0.26;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let noMotion = mq.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      noMotion = e.matches;
    };
    mq.addEventListener("change", onMotionChange);

    let lastTime = performance.now();
    let progress = 0;

    function animate() {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      const activeFra = routeModeRef.current === "FRA_BLOCKED";

      safeTubeMat.color.setHex(disruptionRef.current ? 0xf59e0b : 0xc9a96e);
      safeTubeMat.opacity = activeFra ? 0.25 : 0.95;
      fraTubeMat.opacity = activeFra ? 0.95 : 0.25;

      const curve = activeFra ? fraCurve : safeCurve;

      if (!noMotion) {
        globeGroup.rotation.y += dt * 0.032;
        cloudMesh.rotation.y += dt * 0.015;
        stars.rotation.y -= dt * 0.006;

        progress = (progress + dt * 0.16) % 1;
        const pos = curve.getPointAt(progress);
        const next = curve.getPointAt((progress + 0.02) % 1);
        aircraft.position.copy(pos);
        aircraft.lookAt(globeGroup.localToWorld(next.clone()));

        const s = 1 + Math.sin(performance.now() * 0.004) * 0.28;
        for (const b of beacons) {
          b.scale.set(s, s, 1);
        }
      } else {
        aircraft.position.copy(curve.getPointAt(0.5));
      }

      controls.update();
      renderer.render(scene, camera);
    }

    const onVisibility = () => {
      if (document.hidden) {
        renderer.setAnimationLoop(null);
      } else {
        lastTime = performance.now();
        renderer.setAnimationLoop(animate);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    renderer.setAnimationLoop(animate);

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width === 0 || rect.height === 0) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height);
    });
    ro.observe(container);

    return () => {
      renderer.setAnimationLoop(null);
      document.removeEventListener("visibilitychange", onVisibility);
      mq.removeEventListener("change", onMotionChange);
      ro.disconnect();
      controls.dispose();
      colorMap.dispose();
      specularMap.dispose();
      normalMap.dispose();
      cloudsMap.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      hubGeo.dispose();
      pulseGeo.dispose();
      cyanMat.dispose();
      emeraldMat.dispose();
      roseMat.dispose();
      safeTubeGeo.dispose();
      safeTubeMat.dispose();
      fraTubeGeo.dispose();
      fraTubeMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="liquid-glass relative overflow-hidden rounded-2xl p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#C9A96E]">
            Global Route Atlas
          </div>
          <h3 className="text-sm font-semibold text-white">
            BLR (Bengaluru) → {routeMode === "DIRECT" ? "LHR (London Heathrow)" : "FRA (Frankfurt · ATV Blocked)"}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRouteMode("DIRECT")}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
              routeMode === "DIRECT"
                ? "border border-[#C9A96E]/60 bg-[#C9A96E]/20 text-[#F5D799]"
                : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            BA118 Direct
          </button>
          <button
            type="button"
            onClick={() => setRouteMode("FRA_BLOCKED")}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
              routeMode === "FRA_BLOCKED"
                ? "border border-rose-400/50 bg-rose-500/20 text-rose-100"
                : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            FRA Blocked
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative h-[360px] w-full cursor-grab active:cursor-grabbing"
      />

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 font-mono text-[10px] text-slate-300">
        <span className="rounded-full border border-white/10 bg-black/40 px-2.5 py-1 tabular-nums">
          {routeMode === "DIRECT" ? "8,042 KM · 10H 15M" : "9,410 KM · 13H 40M · ATV REQ"}
        </span>
        <span className="flex items-center gap-3 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-cyan-400" /> BLR Origin
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> LHR Safe
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-400" /> FRA Blocked
          </span>
        </span>
        <span className="rounded-full border border-white/10 bg-black/40 px-2.5 py-1 tabular-nums text-[#F5D799]">
          ALT 38,000 FT · MACH 0.84
        </span>
      </div>
    </div>
  );
}
