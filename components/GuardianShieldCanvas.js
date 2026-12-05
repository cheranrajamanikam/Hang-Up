/**
 * React Three Fiber WebGL canvas rendering the reactive Guardian Shield with FPS degradation and webglcontextlost handlers.
 */
"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

function createShieldGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.05);
  shape.lineTo(0.82, 0.72);
  shape.quadraticCurveTo(0.84, -0.25, 0, -1.08);
  shape.quadraticCurveTo(-0.84, -0.25, -0.82, 0.72);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

function ShieldMesh({ colorHex, riskRatio, pulseTrigger, onPerformanceDegrade }) {
  const groupRef = useRef(null);
  const outerRef = useRef(null);
  const ringRef = useRef(null);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const lastYRef = useRef(0);
  const manualRotRef = useRef({ x: 0, y: 0 });
  const pulseAmtRef = useRef(0);

  // Runtime FPS monitor: if average FPS stays below 30 for >= 3 consecutive seconds, degrade to static CSS
  const fpsWindowStartRef = useRef(null);
  const fpsFramesRef = useRef(0);
  const lowFpsSecondsRef = useRef(0);
  const degradedRef = useRef(false);

  const shieldGeo = useMemo(() => createShieldGeometry(), []);

  useEffect(() => {
    return () => shieldGeo.dispose();
  }, [shieldGeo]);

  useEffect(() => {
    if (pulseTrigger !== undefined && pulseTrigger !== null) {
      pulseAmtRef.current = 1;
    }
  }, [pulseTrigger]);

  useFrame((state, delta) => {
    if (!degradedRef.current && typeof performance !== "undefined") {
      const now = performance.now();
      if (fpsWindowStartRef.current === null) {
        fpsWindowStartRef.current = now;
      }
      fpsFramesRef.current += 1;
      const windowMs = now - fpsWindowStartRef.current;
      if (windowMs >= 1000) {
        const fps = (fpsFramesRef.current * 1000) / windowMs;
        if (fps < 30 && !document.hidden) {
          lowFpsSecondsRef.current += windowMs / 1000;
          if (lowFpsSecondsRef.current >= 3) {
            degradedRef.current = true;
            onPerformanceDegrade?.();
            return;
          }
        } else {
          lowFpsSecondsRef.current = 0;
        }
        fpsWindowStartRef.current = now;
        fpsFramesRef.current = 0;
      }
    }

    if (!groupRef.current) return;

    const spinSpeed = 0.28 + riskRatio * 0.95;
    if (!draggingRef.current) {
      manualRotRef.current.y += delta * spinSpeed;
    }

    pulseAmtRef.current = Math.max(0, pulseAmtRef.current - delta * 2.1);
    const wave =
      Math.sin(state.clock.elapsedTime * (1.8 + riskRatio * 3.0)) * (0.015 + riskRatio * 0.045);
    const scale = 1 + wave + pulseAmtRef.current * 0.14;

    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      manualRotRef.current.y,
      0.16
    );
    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      manualRotRef.current.x,
      0.16
    );
    groupRef.current.scale.setScalar(scale);

    if (outerRef.current) {
      outerRef.current.scale.setScalar(1.06 + wave * 1.4);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z -= delta * (0.2 + riskRatio * 0.5);
    }
  });

  function handlePointerDown(e) {
    e.stopPropagation();
    draggingRef.current = true;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;
    e.target?.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e) {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    const dy = e.clientY - lastYRef.current;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;
    manualRotRef.current.y += dx * 0.012;
    manualRotRef.current.x = Math.max(-0.6, Math.min(0.6, manualRotRef.current.x + dy * 0.01));
  }

  function handlePointerUp(e) {
    draggingRef.current = false;
    e.target?.releasePointerCapture?.(e.pointerId);
  }

  return (
    <group
      ref={groupRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <mesh geometry={shieldGeo}>
        <meshPhysicalMaterial
          color={colorHex}
          emissive={colorHex}
          emissiveIntensity={0.22 + riskRatio * 0.45}
          roughness={0.22}
          metalness={0.35}
          transparent
          opacity={0.78}
        />
      </mesh>

      <mesh ref={outerRef} geometry={shieldGeo}>
        <meshBasicMaterial
          color="#FFFFFF"
          wireframe
          transparent
          opacity={0.28 + riskRatio * 0.25}
        />
      </mesh>

      <mesh ref={ringRef} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[1.38, 0.018, 12, 64]} />
        <meshBasicMaterial color={colorHex} transparent opacity={0.45} />
      </mesh>
    </group>
  );
}

export default function GuardianShieldCanvas({
  colorHex = "#9CA3AF",
  riskRatio = 0,
  pulseTrigger = 0,
  heightClass = "h-36 w-36",
  onPerformanceDegrade,
  onContextLost,
}) {
  const cleanupRef = useRef(null);

  useEffect(() => {
    return () => cleanupRef.current?.();
  }, []);

  return (
    <div
      className={`${heightClass} select-none touch-pan-y cursor-grab active:cursor-grabbing`}
      title="Drag to rotate 3D Guardian Shield"
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 3.6], fov: 42 }}
        gl={{ alpha: true, antialias: true, powerPreference: "default" }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          const handleLost = (e) => {
            e.preventDefault();
            onContextLost?.();
          };
          canvas.addEventListener("webglcontextlost", handleLost, false);
          cleanupRef.current = () => {
            canvas.removeEventListener("webglcontextlost", handleLost, false);
          };
        }}
      >
        <ambientLight intensity={0.65} />
        <directionalLight position={[3, 4, 5]} intensity={1.1} color="#FFFFFF" />
        <pointLight position={[-3, -2, 3]} intensity={0.9} color={colorHex} />
        <ShieldMesh
          colorHex={colorHex}
          riskRatio={riskRatio}
          pulseTrigger={pulseTrigger}
          onPerformanceDegrade={onPerformanceDegrade}
        />
      </Canvas>
    </div>
  );
}
