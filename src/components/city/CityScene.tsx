import { Suspense, memo, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { Float, Html, OrbitControls, RoundedBox } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";
import type { BuildingDef } from "@/lib/types";
import { celestialPositions, environmentAt } from "@/lib/daynight";
import { useLocalMinutes } from "./CityClock";
import {
  asphaltTexture,
  facadeTexture,
  grassTexture,
  pavingTexture,
  radialTexture,
  type FacadeStyle,
} from "./city-textures";

export interface SceneBuilding {
  def: BuildingDef;
  level: number;
}

export interface CitySceneProps {
  buildings: SceneBuilding[];
  decorations: string[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  floating?: boolean;
  autoRotate?: boolean;
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

const GOLD = "#E3B25A";
const ISLAND = 9.8;
const AVENUE_HALF = 1.1;
const SIDE_STREETS = [-3.1, 3.1];
const SIDE_HALF = 0.75;
const CROSS_STREETS = [-5.3, 5.3];
const CROSS_HALF = 0.75;

const PALETTE = {
  stone: "#E4DFD4",
  stoneWarm: "#F1E7D6",
  plaster: "#F2EADC",
  concrete: "#CFCAC0",
  slate: "#4C5666",
  darkSlate: "#252E3A",
  wood: "#A9763F",
  glass: "#86AEC9",
  glassDeep: "#5F87A6",
  green: "#2A6B49",
  hedge: "#215C3F",
  gold: GOLD,
};

/* ------------------------------------------------------------------ */
/* Shared materials                                                    */
/* ------------------------------------------------------------------ */

const solidCache = new Map<string, THREE.MeshStandardMaterial>();

function solid(color: string, roughness = 0.85, metalness = 0.03) {
  const key = `${color}|${roughness}|${metalness}`;
  const cached = solidCache.get(key);
  if (cached) return cached;
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  solidCache.set(key, material);
  return material;
}

type FacadeMaterial = {
  side: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  materials: THREE.Material[];
};

const facadeCache = new Map<string, FacadeMaterial>();

function facade(style: FacadeStyle, color: string, width: number, height: number, seed: number) {
  const cols = THREE.MathUtils.clamp(Math.round(width / 0.78), 2, 4);
  const rows = THREE.MathUtils.clamp(Math.round(height / 0.52), 2, 12);
  const key = `${style}|${color}|${cols}|${rows}|${seed}`;
  const cached = facadeCache.get(key);
  if (cached) return cached;

  const { map, emissiveMap } = facadeTexture(style, color, cols, rows, seed);
  const side = new THREE.MeshStandardMaterial({
    map,
    emissiveMap,
    emissive: new THREE.Color("#FFC387"),
    emissiveIntensity: 0.04,
    roughness: style === "glass" ? 0.3 : 0.78,
    metalness: style === "glass" ? 0.24 : 0.04,
  });
  const roof = solid(PALETTE.slate, 0.88);
  const entry = { side, roof, materials: [side, side, roof, roof, side, side] as THREE.Material[] };
  facadeCache.set(key, entry);
  return entry;
}

/* ------------------------------------------------------------------ */
/* Small parts                                                         */
/* ------------------------------------------------------------------ */

function Mass({
  width,
  depth,
  height,
  y = 0,
  style,
  color,
  seed,
  night,
}: {
  width: number;
  depth: number;
  height: number;
  y?: number;
  style: FacadeStyle;
  color: string;
  seed: number;
  night: number;
}) {
  const material = facade(style, color, width, height, seed);
  useEffect(() => {
    material.side.emissiveIntensity = 0.04 + night * 1.9;
  }, [material, night]);

  return (
    <mesh position={[0, y + height / 2, 0]} castShadow receiveShadow material={material.materials}>
      <boxGeometry args={[width, height, depth]} />
    </mesh>
  );
}

/** Soft dark patch under an object; reads as contact occlusion without a pass. */
function ContactShadow({ width, depth, opacity = 0.26 }: { width: number; depth: number; opacity?: number }) {
  const texture = useMemo(radialTexture, []);
  return (
    <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width * 1.7, depth * 1.7]} />
      <meshBasicMaterial map={texture} color="#04121C" transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

function Parapet({ width, depth, y, color = PALETTE.slate, thickness = 0.07 }: { width: number; depth: number; y: number; color?: string; thickness?: number }) {
  const material = solid(color, 0.9, 0.1);
  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, thickness / 2, depth / 2 - thickness / 2]} castShadow material={material}>
        <boxGeometry args={[width, thickness * 3, thickness]} />
      </mesh>
      <mesh position={[0, thickness / 2, -depth / 2 + thickness / 2]} castShadow material={material}>
        <boxGeometry args={[width, thickness * 3, thickness]} />
      </mesh>
      <mesh position={[width / 2 - thickness / 2, thickness / 2, 0]} castShadow material={material}>
        <boxGeometry args={[thickness, thickness * 3, depth]} />
      </mesh>
      <mesh position={[-width / 2 + thickness / 2, thickness / 2, 0]} castShadow material={material}>
        <boxGeometry args={[thickness, thickness * 3, depth]} />
      </mesh>
    </group>
  );
}

function RoofUnit({ x = 0, z = 0, night }: { x?: number; z?: number; night: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.12, 0]} castShadow material={solid("#8B95A3", 0.8, 0.2)}>
        <boxGeometry args={[0.3, 0.24, 0.3]} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.03, 10]} />
        <meshStandardMaterial color="#5B6673" emissive="#FFC387" emissiveIntensity={night * 0.25} />
      </mesh>
    </group>
  );
}

function CrownBand({ width, depth, y, night, color = GOLD }: { width: number; depth: number; y: number; night: number; color?: string }) {
  return (
    <mesh position={[0, y, 0]}>
      <boxGeometry args={[width + 0.04, 0.06, depth + 0.04]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35 + night * 1.5} metalness={0.4} roughness={0.4} />
    </mesh>
  );
}

function Balcony({ x, width, y, z, night }: { x: number; width: number; y: number; z: number; night: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh castShadow material={solid("#B9C0C9", 0.7, 0.1)}>
        <boxGeometry args={[width, 0.06, 0.34]} />
      </mesh>
      <mesh position={[0, 0.16, 0.15]}>
        <boxGeometry args={[width, 0.26, 0.02]} />
        <meshStandardMaterial color="#BFD4E4" transparent opacity={0.42} roughness={0.15} metalness={0.2} emissive="#FFD9A8" emissiveIntensity={night * 0.08} />
      </mesh>
    </group>
  );
}

const FOLIAGE = new THREE.IcosahedronGeometry(0.42, 0);

function Tree({ scale = 1, tone = "#2A7A52", x = 0, z = 0 }: { scale?: number; tone?: string; x?: number; z?: number }) {
  const foliage = FOLIAGE;
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.34, 0]} castShadow material={solid("#6E4A2E", 0.95)}>
        <cylinderGeometry args={[0.06, 0.09, 0.7, 6]} />
      </mesh>
      <mesh geometry={foliage} position={[0, 0.95, 0]} scale={[1, 0.95, 1]} castShadow>
        <meshStandardMaterial color={tone} roughness={0.9} flatShading />
      </mesh>
      <mesh geometry={foliage} position={[0.2, 0.72, 0.12]} scale={0.72} castShadow>
        <meshStandardMaterial color={tone} roughness={0.9} flatShading />
      </mesh>
      <mesh geometry={foliage} position={[-0.17, 0.78, -0.1]} scale={0.62} castShadow>
        <meshStandardMaterial color={tone} roughness={0.9} flatShading />
      </mesh>
      <mesh geometry={foliage} position={[0.02, 1.22, -0.04]} scale={0.66} castShadow>
        <meshStandardMaterial color="#3B9463" roughness={0.88} flatShading />
      </mesh>
    </group>
  );
}

function Hedge({ width, depth, height = 0.3, x = 0, z = 0 }: { width: number; depth: number; height?: number; x?: number; z?: number }) {
  return (
    <RoundedBox args={[width, height, depth]} radius={0.07} smoothness={2} position={[x, height / 2, z]} castShadow receiveShadow>
      <meshStandardMaterial color={PALETTE.hedge} roughness={0.95} />
    </RoundedBox>
  );
}

function StreetLamp({ x, z, night }: { x: number; z: number; night: number }) {
  const glow = useMemo(radialTexture, []);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.78, 0]} castShadow material={solid("#2F3A47", 0.5, 0.5)}>
        <cylinderGeometry args={[0.035, 0.05, 1.56, 8]} />
      </mesh>
      <mesh position={[0, 1.56, 0]} castShadow material={solid("#2F3A47", 0.5, 0.5)}>
        <boxGeometry args={[0.26, 0.05, 0.12]} />
      </mesh>
      <mesh position={[0, 1.52, 0]}>
        <boxGeometry args={[0.2, 0.04, 0.1]} />
        <meshStandardMaterial color="#FFF4DC" emissive="#FFD79A" emissiveIntensity={0.5 + night * 3} />
      </mesh>
      {night > 0.08 ? (
        <>
          <sprite position={[0, 1.52, 0]} scale={[1.5, 1.5, 1]}>
            <spriteMaterial map={glow} color="#FFD79A" transparent opacity={night * 0.4} depthWrite={false} />
          </sprite>
          <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.6, 2.6]} />
            <meshBasicMaterial map={glow} color="#FFC98A" transparent opacity={night * 0.24} depthWrite={false} />
          </mesh>
        </>
      ) : null}
    </group>
  );
}

function Bench({ x, z, rotation = 0 }: { x: number; z: number; rotation?: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.2, 0]} castShadow material={solid(PALETTE.wood, 0.85)}>
        <boxGeometry args={[0.84, 0.06, 0.28]} />
      </mesh>
      <mesh position={[0, 0.36, -0.11]} castShadow material={solid(PALETTE.wood, 0.85)}>
        <boxGeometry args={[0.84, 0.22, 0.05]} />
      </mesh>
      {[-0.3, 0.3].map((offset) => (
        <mesh key={offset} position={[offset, 0.1, 0]} material={solid("#3A4553", 0.5, 0.4)}>
          <boxGeometry args={[0.05, 0.2, 0.22]} />
        </mesh>
      ))}
    </group>
  );
}

function Planter({ x, z, width = 0.7 }: { x: number; z: number; width?: number }) {
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[width, 0.26, width]} radius={0.04} smoothness={2} position={[0, 0.13, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#6D7480" roughness={0.85} />
      </RoundedBox>
      <mesh position={[0, 0.27, 0]} castShadow>
        <boxGeometry args={[width - 0.12, 0.06, width - 0.12]} />
        <meshStandardMaterial color="#1E5B3C" roughness={1} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Buildings                                                           */
/* ------------------------------------------------------------------ */

function HomeBuilding({ def, level, night }: { def: BuildingDef; level: number; night: number }) {
  const [w, d] = def.footprint;
  const height = def.height * (0.82 + level * 0.16);
  const lower = height * 0.58;
  const upper = height * 0.34;
  const seed = def.id.length * 13 + level;

  return (
    <group>
      <ContactShadow width={w} depth={d} />
      <Mass width={w} depth={d} height={lower} style="residential" color={PALETTE.plaster} seed={seed} night={night} />
      <Mass
        width={w * 0.74}
        depth={d * 0.74}
        height={upper}
        y={lower}
        style="residential"
        color={PALETTE.stoneWarm}
        seed={seed + 3}
        night={night}
      />
      <Parapet width={w * 0.74} depth={d * 0.74} y={lower + upper} />
      {/* timber entry screen and door */}
      <mesh position={[0, 0.42, d / 2 + 0.012]} material={solid(PALETTE.wood, 0.9)}>
        <boxGeometry args={[0.72, 0.84, 0.04]} />
      </mesh>
      <mesh position={[0, 0.36, d / 2 + 0.035]}>
        <boxGeometry args={[0.42, 0.72, 0.03]} />
        <meshStandardMaterial color="#1E2733" emissive="#FFD9A8" emissiveIntensity={0.1 + night * 0.7} />
      </mesh>
      {/* entrance canopy */}
      <mesh position={[0, 0.92, d / 2 + 0.2]} castShadow material={solid("#B9C0C9", 0.7, 0.1)}>
        <boxGeometry args={[1.06, 0.05, 0.44]} />
      </mesh>
      {/* balconies on the front face */}
      {[1, 2].map((floor) =>
        lower * (floor / 2.6) > 0.5 ? (
          <Balcony key={floor} x={0} width={w * 0.7} y={lower * (floor / 2.6) + 0.28} z={d / 2 + 0.1} night={night} />
        ) : null,
      )}
      {/* green roof terrace */}
      <mesh position={[w * 0.16, lower + upper + 0.03, -d * 0.12]} material={solid(PALETTE.green, 0.95)}>
        <boxGeometry args={[w * 0.32, 0.04, d * 0.32]} />
      </mesh>
      <RoofUnit x={-w * 0.18} z={d * 0.12} night={night} />
    </group>
  );
}

function CafeBuilding({ def, level, night }: { def: BuildingDef; level: number; night: number }) {
  const [w, d] = def.footprint;
  const height = def.height * (0.82 + level * 0.16);
  const seed = def.id.length * 9 + level;

  return (
    <group>
      <ContactShadow width={w} depth={d} />
      <Mass width={w} depth={d} height={height * 0.74} style="retail" color="#F3DFB8" seed={seed} night={night} />
      <mesh position={[0, height * 0.74 + 0.06, 0]} castShadow material={solid("#E9DCC4", 0.9)}>
        <boxGeometry args={[w + 0.3, 0.12, d + 0.3]} />
      </mesh>
      <Parapet width={w + 0.3} depth={d + 0.3} y={height * 0.74 + 0.12} color="#CBBFA6" />
      {/* awning */}
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          position={[-w / 2 + 0.28 + i * ((w - 0.56) / 3), height * 0.44, d / 2 + 0.22]}
          rotation={[0.28, 0, 0]}
          castShadow
        >
          <boxGeometry args={[(w - 0.5) / 4, 0.04, 0.46]} />
          <meshStandardMaterial color={i % 2 ? "#F4E4C6" : "#D9A85A"} roughness={0.9} />
        </mesh>
      ))}
      {/* sign */}
      <mesh position={[0, height * 0.74 + 0.36, d / 2 - 0.05]} castShadow material={solid("#22303F", 0.7)}>
        <boxGeometry args={[w * 0.66, 0.3, 0.08]} />
      </mesh>
      <mesh position={[0, height * 0.74 + 0.36, d / 2 + 0.001]}>
        <planeGeometry args={[w * 0.56, 0.2]} />
        <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.4 + night * 1.4} />
      </mesh>
      {/* terrace furniture */}
      {[-0.5, 0.5].map((offset) => (
        <group key={offset} position={[offset, 0, d / 2 + 0.62]}>
          <mesh position={[0, 0.24, 0]} castShadow material={solid("#D9CFC0", 0.8)}>
            <cylinderGeometry args={[0.16, 0.16, 0.03, 12]} />
          </mesh>
          <mesh position={[0, 0.12, 0]} material={solid("#3A4553", 0.6, 0.3)}>
            <cylinderGeometry args={[0.025, 0.025, 0.24, 8]} />
          </mesh>
          {[0.3, -0.3].map((side) => (
            <mesh key={side} position={[side, 0.1, 0.06]} material={solid("#6D7480", 0.7)}>
              <boxGeometry args={[0.16, 0.2, 0.16]} />
            </mesh>
          ))}
        </group>
      ))}
      <Planter x={w / 2 + 0.16} z={d / 2 + 0.3} width={0.5} />
    </group>
  );
}

function ShopBuilding({ def, level, night }: { def: BuildingDef; level: number; night: number }) {
  const [w, d] = def.footprint;
  const height = def.height * (0.82 + level * 0.16);
  const ground = height * 0.52;
  const seed = def.id.length * 11 + level;

  return (
    <group>
      <ContactShadow width={w} depth={d} />
      <Mass width={w} depth={d} height={ground} style="retail" color="#EBD6DE" seed={seed} night={night} />
      <Mass
        width={w * 0.9}
        depth={d * 0.9}
        height={height - ground}
        y={ground}
        style="office"
        color="#D5D9E0"
        seed={seed + 2}
        night={night}
      />
      <Parapet width={w * 0.9} depth={d * 0.9} y={height} />
      {/* canopy */}
      <mesh position={[0, ground - 0.06, d / 2 + 0.24]} castShadow material={solid("#F1F3F6", 0.6, 0.2)}>
        <boxGeometry args={[w * 0.94, 0.06, 0.56]} />
      </mesh>
      {/* entrance */}
      <mesh position={[0, ground * 0.42, d / 2 + 0.015]}>
        <boxGeometry args={[0.9, ground * 0.72, 0.03]} />
        <meshStandardMaterial color="#2C3D4F" emissive="#BFE0FF" emissiveIntensity={0.15 + night * 0.6} roughness={0.2} metalness={0.3} />
      </mesh>
      {/* sign band */}
      <mesh position={[0, ground + 0.16, d / 2 + 0.01]}>
        <boxGeometry args={[w * 0.6, 0.26, 0.03]} />
        <meshStandardMaterial color="#C86F92" emissive="#F472B6" emissiveIntensity={0.2 + night * 1.1} />
      </mesh>
      {/* vertical accent fin */}
      <mesh position={[w * 0.36, height / 2, d / 2 + 0.06]} castShadow material={solid(PALETTE.stone, 0.8)}>
        <boxGeometry args={[0.1, height * 0.86, 0.14]} />
      </mesh>
      <RoofUnit x={-w * 0.2} z={-d * 0.2} night={night} />
      <RoofUnit x={w * 0.18} z={d * 0.12} night={night} />
    </group>
  );
}

function CivicBuilding({ def, level, night }: { def: BuildingDef; level: number; night: number }) {
  const [w, d] = def.footprint;
  const height = def.height * (0.82 + level * 0.16);
  const seed = def.id.length * 7 + level;
  const base = height * 0.22;

  return (
    <group>
      <ContactShadow width={w} depth={d} />
      <Mass width={w} depth={d} height={base} style="civic" color={PALETTE.stone} seed={seed} night={night} />
      <Mass width={w * 0.88} depth={d * 0.88} height={height - base} y={base} style="civic" color="#E2E5EA" seed={seed + 4} night={night} />
      <Parapet width={w * 0.88} depth={d * 0.88} y={height} color={PALETTE.stone} />
      {/* colonnade */}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[-w * 0.36 + i * (w * 0.18), base + (height - base) / 2, d / 2 + 0.1]}
          castShadow
          material={solid("#EDEFF2", 0.75)}
        >
          <boxGeometry args={[0.13, height - base - 0.1, 0.16]} />
        </mesh>
      ))}
      {/* entrance steps */}
      <mesh position={[0, 0.06, d / 2 + 0.4]} receiveShadow castShadow material={solid("#CDD2D9", 0.85)}>
        <boxGeometry args={[w * 0.8, 0.12, 0.7]} />
      </mesh>
      <mesh position={[0, 0.16, d / 2 + 0.3]} receiveShadow castShadow material={solid("#DADEE4", 0.85)}>
        <boxGeometry args={[w * 0.7, 0.12, 0.5]} />
      </mesh>
      <mesh position={[0, base * 0.45, d / 2 + 0.02]}>
        <boxGeometry args={[0.72, base * 0.8, 0.03]} />
        <meshStandardMaterial color="#24313F" emissive="#FFD9A8" emissiveIntensity={0.12 + night * 0.8} />
      </mesh>
      {/* flat skylight crown */}
      <mesh position={[0, height + 0.08, 0]} castShadow>
        <boxGeometry args={[w * 0.44, 0.1, d * 0.44]} />
        <meshStandardMaterial color="#9FB6C9" emissive="#BFE0FF" emissiveIntensity={0.1 + night * 0.5} roughness={0.25} metalness={0.3} />
      </mesh>
      <CrownBand width={w * 0.9} depth={d * 0.9} y={height + 0.01} night={night} color={GOLD} />
      {/* flag */}
      <mesh position={[w * 0.34, height + 0.5, d * 0.3]} material={solid("#8B95A3", 0.5, 0.4)}>
        <cylinderGeometry args={[0.02, 0.02, 1, 6]} />
      </mesh>
      <mesh position={[w * 0.34 + 0.16, height + 0.86, d * 0.3]} rotation={[0, 0, 0]}>
        <planeGeometry args={[0.32, 0.2]} />
        <meshStandardMaterial color={PALETTE.green} side={THREE.DoubleSide} emissive={PALETTE.green} emissiveIntensity={night * 0.35} />
      </mesh>
    </group>
  );
}

function TowerBuilding({ def, level, night, landmark }: { def: BuildingDef; level: number; night: number; landmark: boolean }) {
  const [w, d] = def.footprint;
  const height = def.height * (0.82 + level * 0.16);
  const seed = def.id.length * 17 + level;
  const podium = height * 0.16;
  const mid = height * 0.52;
  const top = height * 0.26;
  const tint = landmark ? "#9CC3E0" : "#8FB9CE";

  return (
    <group>
      <ContactShadow width={w} depth={d} opacity={0.3} />
      {/* podium */}
      <Mass width={w * 1.08} depth={d * 1.08} height={podium} style="retail" color="#DFE3E8" seed={seed} night={night} />
      <mesh position={[0, podium + 0.02, 0]} castShadow material={solid("#C9CFD7", 0.8)}>
        <boxGeometry args={[w * 1.12, 0.05, d * 1.12]} />
      </mesh>
      {/* shaft with setback */}
      <Mass width={w * 0.92} depth={d * 0.92} height={mid} y={podium} style="glass" color={tint} seed={seed + 5} night={night} />
      <Mass width={w * 0.68} depth={d * 0.68} height={top} y={podium + mid} style="glass" color={tint} seed={seed + 9} night={night} />
      <CrownBand width={w * 0.68} depth={d * 0.68} y={podium + mid + top + 0.01} night={night} color={landmark ? GOLD : "#9DC7DD"} />
      {/* roof plant */}
      <mesh position={[0, podium + mid + top + 0.1, 0]} castShadow material={solid("#B9C2CC", 0.7, 0.2)}>
        <boxGeometry args={[w * 0.34, 0.18, d * 0.34]} />
      </mesh>
      {/* vertical fins on the shaft */}
      {[-0.28, 0, 0.28].map((offset) => (
        <mesh key={offset} position={[offset * w, podium + mid / 2, d * 0.46 + 0.02]} castShadow material={solid("#E4E9EF", 0.6, 0.15)}>
          <boxGeometry args={[0.06, mid * 0.94, 0.05]} />
        </mesh>
      ))}
      {/* entrance */}
      <mesh position={[0, podium * 0.42, d * 0.54 + 0.015]}>
        <boxGeometry args={[w * 0.5, podium * 0.7, 0.03]} />
        <meshStandardMaterial color="#26384A" emissive="#BFE0FF" emissiveIntensity={0.18 + night * 0.7} roughness={0.2} metalness={0.35} />
      </mesh>
      {landmark ? (
        <>
          {/* spire */}
          <mesh position={[0, podium + mid + top + 0.65, 0]} castShadow material={solid(GOLD, 0.35, 0.7)}>
            <cylinderGeometry args={[0.03, 0.06, 1.05, 8]} />
          </mesh>
          <mesh position={[0, podium + mid + top + 1.2, 0]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshStandardMaterial color="#FFF3D8" emissive="#FFD79A" emissiveIntensity={1 + night * 2.4} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, podium + mid + top + 0.04, 0]}>
            <ringGeometry args={[w * 0.42, w * 0.48, 32]} />
            <meshBasicMaterial color={GOLD} transparent opacity={0.5 + night * 0.3} side={THREE.DoubleSide} />
          </mesh>
        </>
      ) : (
        <>
          {/* green roof garden + antenna */}
          <mesh position={[0, podium + mid + top + 0.2, 0]} material={solid(PALETTE.green, 0.95)}>
            <boxGeometry args={[w * 0.6, 0.05, d * 0.6]} />
          </mesh>
          <mesh position={[w * 0.24, podium + mid + top + 0.5, 0]} material={solid("#AEB7C2", 0.5, 0.4)}>
            <cylinderGeometry args={[0.015, 0.02, 0.6, 6]} />
          </mesh>
        </>
      )}
    </group>
  );
}

function ParkBuilding({ def, level, night }: { def: BuildingDef; level: number; night: number }) {
  const [w, d] = def.footprint;
  const grass = useMemo(grassTexture, []);
  return (
    <group>
      <RoundedBox args={[w + 0.3, 0.12, d + 0.3]} radius={0.05} smoothness={2} position={[0, 0.06, 0]} receiveShadow>
        <meshStandardMaterial color="#9AA3AD" roughness={0.9} />
      </RoundedBox>
      <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w - 0.06, d - 0.06]} />
        <meshStandardMaterial map={grass} color="#ffffff" roughness={1} />
      </mesh>
      {/* crossing paths */}
      <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.46, d - 0.16]} />
        <meshStandardMaterial color="#D3CBAE" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.141, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow>
        <planeGeometry args={[0.46, w - 0.16]} />
        <meshStandardMaterial color="#D3CBAE" roughness={0.95} />
      </mesh>
      {/* pond */}
      <mesh position={[w * 0.25, 0.15, -d * 0.22]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.46, 22]} />
        <meshStandardMaterial color="#2E7FA8" emissive="#3FA9D6" emissiveIntensity={0.12 + night * 0.5} roughness={0.15} metalness={0.2} />
      </mesh>
      <Hedge width={w * 0.5} depth={0.16} x={-w * 0.1} z={-d * 0.44} height={0.26} />
      <Hedge width={0.16} depth={d * 0.42} x={-w * 0.44} z={d * 0.1} height={0.26} />
      {[
        [-w * 0.3, d * 0.3],
        [w * 0.3, d * 0.34],
        [-w * 0.32, -d * 0.14],
        [w * 0.12, d * 0.08],
        [w * 0.36, -d * 0.34],
      ].map(([x, z], i) => (
        <Tree key={i} x={x} z={z} scale={0.86 + (i % 3) * 0.1} tone={i % 2 ? "#2A7A52" : "#2E8A5C"} />
      ))}
      <Bench x={-w * 0.18} z={-d * 0.36} rotation={0} />
      <Bench x={w * 0.36} z={d * 0.2} rotation={Math.PI / 2} />
      {level >= 2 ? (
        <group position={[0, 0, 0]}>
          <mesh position={[0, 0.2, 0]} castShadow material={solid("#B7BFC8", 0.85)}>
            <cylinderGeometry args={[0.28, 0.34, 0.28, 16]} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.03, 16]} />
            <meshStandardMaterial color="#48B4DE" emissive="#48B4DE" emissiveIntensity={0.3 + night * 0.6} roughness={0.15} />
          </mesh>
        </group>
      ) : null}
      {level >= 3 ? (
        <group position={[-w * 0.02, 0, d * 0.34]}>
          {[-0.34, 0.34].map((x) => (
            <mesh key={x} position={[x, 0.34, 0]} castShadow material={solid("#EDEFF2", 0.8)}>
              <boxGeometry args={[0.06, 0.68, 0.06]} />
            </mesh>
          ))}
          <mesh position={[0, 0.72, 0]} castShadow material={solid("#DCD5C6", 0.9)}>
            <boxGeometry args={[0.86, 0.06, 0.86]} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

function LockedPlot({ def, selected, reduced, night, onSelect, hovered, onHover }: {
  def: BuildingDef;
  selected: boolean;
  reduced: boolean;
  night: number;
  onSelect: () => void;
  hovered: boolean;
  onHover: (value: boolean) => void;
}) {
  const [w, d] = def.footprint;
  return (
    <group>
      <ContactShadow width={w} depth={d} opacity={0.18} />
      <RoundedBox args={[w + 0.4, 0.14, d + 0.4]} radius={0.05} smoothness={2} position={[0, 0.07, 0]} receiveShadow>
        <meshStandardMaterial color="#9AA3AD" roughness={0.92} />
      </RoundedBox>
      <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w - 0.08, d - 0.08]} />
        <meshStandardMaterial map={grassTexture()} color="#ffffff" roughness={1} />
      </mesh>
      <mesh position={[0, 0.155, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.44, d - 0.3]} />
        <meshStandardMaterial color="#D3CBAE" roughness={0.95} />
      </mesh>
      <Tree x={-w * 0.26} z={d * 0.24} scale={0.68} tone="#2E8A5C" />
      <Tree x={w * 0.28} z={-d * 0.1} scale={0.6} tone="#2A7A52" />
      <Hedge width={w - 0.1} depth={0.14} x={0} z={-d / 2 + 0.12} height={0.24} />
      <Hedge width={w - 0.1} depth={0.14} x={0} z={d / 2 - 0.12} height={0.24} />
      <Hedge width={0.14} depth={d - 0.1} x={-w / 2 + 0.12} z={0} height={0.24} />
      <Hedge width={0.14} depth={d - 0.1} x={w / 2 - 0.12} z={0} height={0.24} />
      <Planter x={-w / 2 + 0.34} z={d / 2 - 0.34} width={0.4} />
      <Planter x={w / 2 - 0.34} z={-d / 2 + 0.34} width={0.4} />
      {/* development sign */}
      <group position={[w * 0.22, 0.2, d * 0.28]}>
        <mesh position={[0, 0.3, 0]} castShadow material={solid("#3A4553", 0.6, 0.3)}>
          <cylinderGeometry args={[0.025, 0.025, 0.6, 8]} />
        </mesh>
        <mesh position={[0, 0.62, 0]} castShadow material={solid("#E7E2D8", 0.75)}>
          <boxGeometry args={[0.62, 0.36, 0.04]} />
        </mesh>
        <mesh position={[0, 0.62, 0.025]}>
          <planeGeometry args={[0.5, 0.24]} />
          <meshStandardMaterial color="#1F6B47" emissive={GOLD} emissiveIntensity={night * 0.25} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.82, 0]}>
          <boxGeometry args={[0.62, 0.03, 0.05]} />
          <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.4} />
        </mesh>
      </group>
      {/* invisible hit area keeps the whole plot clickable without placeholders */}
      <mesh
        position={[0, 0.5, 0]}
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          onHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(false);
          document.body.style.cursor = "auto";
        }}
      >
        <boxGeometry args={[w, 1.1, d]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {selected ? <SelectionRing size={Math.max(w, d)} reduced={reduced} /> : null}
      {hovered ? <BuildingLabel y={1.6} name={`${def.name} · Reserved`} muted /> : null}
    </group>
  );
}

function BuildingMesh({
  def,
  level,
  selected,
  night,
  reduced,
  onSelect,
}: {
  def: BuildingDef;
  level: number;
  selected: boolean;
  night: number;
  reduced: boolean;
  onSelect: (id: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const owned = level > 0;
  const [w, d] = def.footprint;

  const over = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHovered(true);
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    setHovered(false);
    document.body.style.cursor = "auto";
  };
  const select = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onSelect(def.id);
  };

  const height = def.kind === "park" ? 0.2 : def.height * (0.82 + level * 0.16);

  return (
    <group
      position={[def.position[0], 0.02, def.position[1]]}
      onClick={owned ? select : undefined}
      onPointerOver={owned ? over : undefined}
      onPointerOut={owned ? out : undefined}
    >
      {!owned ? (
        <LockedPlot
          def={def}
          selected={selected}
          reduced={reduced}
          night={night}
          hovered={hovered}
          onSelect={() => onSelect(def.id)}
          onHover={(value) => {
            setHovered(value);
          }}
        />
      ) : null}

      {owned && def.kind === "park" ? <ParkBuilding def={def} level={level} night={night} /> : null}
      {owned && def.kind === "home" ? <HomeBuilding def={def} level={level} night={night} /> : null}
      {owned && def.kind === "cafe" ? <CafeBuilding def={def} level={level} night={night} /> : null}
      {owned && def.kind === "shop" ? <ShopBuilding def={def} level={level} night={night} /> : null}
      {owned && def.kind === "civic" ? <CivicBuilding def={def} level={level} night={night} /> : null}
      {owned && def.kind === "tech" ? (
        <TowerBuilding def={def} level={level} night={night} landmark={def.id === "finance-hub"} />
      ) : null}

      {owned && selected ? <SelectionRing size={Math.max(w, d)} reduced={reduced} /> : null}
      {owned && hovered ? (
        <BuildingLabel y={height + 1.1} name={`${def.name} · Lv ${level}`} />
      ) : null}
    </group>
  );
}

const MemoBuilding = memo(BuildingMesh);

function SelectionRing({ size, reduced }: { size: number; reduced: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current || reduced) return;
    const pulse = 1 + Math.sin(clock.elapsedTime * 2.2) * 0.035;
    ref.current.scale.set(pulse, pulse, pulse);
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}>
      <ringGeometry args={[size * 0.76, size * 0.84, 48]} />
      <meshBasicMaterial color={GOLD} transparent opacity={0.8} side={THREE.DoubleSide} />
    </mesh>
  );
}

function BuildingLabel({ name, y, muted }: { name: string; y: number; muted?: boolean }) {
  return (
    <Html center position={[0, y, 0]} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
      <div
        className={`whitespace-nowrap rounded-md border px-2 py-1 text-[10px] font-semibold shadow-lg backdrop-blur ${
          muted ? "border-line bg-base-deep/90 text-muted" : "border-gold/40 bg-base-deep/95 text-gold"
        }`}
      >
        {name}
      </div>
    </Html>
  );
}

/* ------------------------------------------------------------------ */
/* Ground                                                              */
/* ------------------------------------------------------------------ */

function Ground() {
  const paving = useMemo(pavingTexture, []);
  const asphalt = useMemo(asphaltTexture, []);
  const grass = useMemo(grassTexture, []);

  const roadMaterial = <meshStandardMaterial map={asphalt} color="#ffffff" roughness={0.92} />;

  return (
    <group>
      {/* island body */}
      <RoundedBox args={[ISLAND * 2 + 1.6, 1.3, ISLAND * 2 + 1.6]} radius={0.4} smoothness={4} position={[0, -0.66, 0]} receiveShadow>
        <meshStandardMaterial color="#0B1A28" roughness={0.92} metalness={0.05} />
      </RoundedBox>
      {/* thin stone margin */}
      <mesh position={[0, -0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ISLAND * 2 + 0.5, ISLAND * 2 + 0.5]} />
        <meshStandardMaterial color="#8A939E" roughness={0.9} />
      </mesh>
      {/* paved district */}
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ISLAND * 2, ISLAND * 2]} />
        <meshStandardMaterial map={paving} color="#ffffff" roughness={0.88} />
      </mesh>

      {/* planted median on the main avenue */}
      {[
        [-9.4, -4.1],
        [-2.1, 2.1],
        [4.1, 9.4],
      ].map(([from, to], i) => (
        <group key={`median-${i}`}>
          <mesh position={[(from + to) / 2, 0.025, 0]} receiveShadow>
            <boxGeometry args={[to - from, 0.05, 0.5]} />
            <meshStandardMaterial color="#C9D0D8" roughness={0.9} />
          </mesh>
          <Hedge width={to - from - 0.4} depth={0.3} x={(from + to) / 2} z={0} height={0.22} />
          {[from + 1, to - 1].map((x) => (
            <Tree key={x} x={x} z={0} scale={0.66} tone="#2E8A5C" />
          ))}
        </group>
      ))}

      {/* plaza planters near the main crossing */}
      {[
        [-2.0, 1.65],
        [2.0, 1.65],
        [-2.0, -1.65],
        [2.0, -1.65],
      ].map(([x, z], i) => (
        <Planter key={`center-planter-${i}`} x={x} z={z} width={0.6} />
      ))}

      {/* roads */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ISLAND * 2, AVENUE_HALF * 2]} />
        {roadMaterial}
      </mesh>
      {SIDE_STREETS.map((x) => (
        <mesh key={`v-${x}`} position={[x, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[SIDE_HALF * 2, ISLAND * 2]} />
          {roadMaterial}
        </mesh>
      ))}
      {CROSS_STREETS.map((z) => (
        <mesh key={`h-${z}`} position={[0, 0.012, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[ISLAND * 2, CROSS_HALF * 2]} />
          {roadMaterial}
        </mesh>
      ))}

      {/* curb lines (short segments, so crossings stay open) */}
      {[-1, 1].map((side) =>
        [[-9.8, -4.0], [-2.25, 2.25], [4.0, 9.8]].map(([from, to], i) => (
          <mesh key={`curb-x-${side}-${i}`} position={[(from + to) / 2, 0.03, side * (AVENUE_HALF + 0.06)]} receiveShadow>
            <boxGeometry args={[to - from, 0.06, 0.12]} />
            <meshStandardMaterial color="#C9D0D8" roughness={0.9} />
          </mesh>
        )),
      )}
      {SIDE_STREETS.map((x) =>
        [-1, 1].map((side) =>
          [[-9.8, -6.2], [-4.5, -1.3], [1.3, 4.5], [6.2, 9.8]].map(([from, to], i) => (
            <mesh key={`curb-z-${x}-${side}-${i}`} position={[x + side * (SIDE_HALF + 0.06), 0.03, (from + to) / 2]} receiveShadow>
              <boxGeometry args={[0.12, 0.06, to - from]} />
              <meshStandardMaterial color="#C9D0D8" roughness={0.9} />
            </mesh>
          )),
        ),
      )}

      {/* lanes and crossings */}
      {Array.from({ length: 7 }).map((_, i) => {
        const x = -8.4 + i * 2.8;
        if (Math.abs(Math.abs(x) - 3.1) < 1.5) return null;
        return (
          <mesh key={`dash-x-${i}`} position={[x, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.2, 0.08]} />
            <meshBasicMaterial color="#E7ECF2" transparent opacity={0.45} />
          </mesh>
        );
      })}
      {SIDE_STREETS.map((x) =>
        [1, -1].map((dir) =>
          Array.from({ length: 2 }).map((_, i) => {
            const z = dir * (2.6 + i * 2.6);
            return (
              <mesh key={`dash-z-${x}-${dir}-${i}`} position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.08, 1.2]} />
                <meshBasicMaterial color="#E7ECF2" transparent opacity={0.45} />
              </mesh>
            );
          }),
        ),
      )}
      {SIDE_STREETS.map((x) =>
        [-1, 1].map((dir) =>
          Array.from({ length: 4 }).map((_, i) => (
            <mesh
              key={`zebra-${x}-${dir}-${i}`}
              position={[x + dir * 1.45, 0.022, -0.9 + i * 0.6]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.9, 0.28]} />
              <meshBasicMaterial color="#EDF1F6" transparent opacity={0.62} />
            </mesh>
          )),
        ),
      )}

      {/* garden block (open space) */}
      <group position={[6.55, 0, -7.9]}>
        <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[3.5, 2.5]} />
          <meshStandardMaterial map={grass} color="#ffffff" roughness={1} />
        </mesh>
        <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.72, 28]} />
          <meshStandardMaterial color="#D3CBAE" roughness={0.95} />
        </mesh>
        <group position={[0, 0.02, 0]}>
          <mesh position={[0, 0.14, 0]} castShadow material={solid("#B7BFC8", 0.8)}>
            <cylinderGeometry args={[0.36, 0.42, 0.2, 20]} />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.03, 20]} />
            <meshStandardMaterial color="#3FA9D6" emissive="#3FA9D6" emissiveIntensity={0.3} roughness={0.15} metalness={0.2} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Lighting                                                            */
/* ------------------------------------------------------------------ */

function Atmosphere({ minutes, night }: { minutes: number; night: number }) {
  const env = useMemo(() => environmentAt(minutes), [minutes]);
  const { scene } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null);
  const ambient = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const fog = useMemo(() => new THREE.Fog(env.fog, 40, 96), []);
  const sunTarget = useMemo(() => new THREE.Vector3(), []);
  const positions = useMemo(() => celestialPositions(minutes), [minutes]);

  useEffect(() => {
    scene.fog = fog;
    return () => {
      scene.fog = null;
    };
  }, [scene, fog]);

  const colors = useMemo(
    () => ({
      fog: new THREE.Color(env.fog),
      sun: new THREE.Color(env.sunColor),
      ambient: new THREE.Color(env.ambientColor),
      hemiSky: new THREE.Color(env.hemiSky),
      hemiGround: new THREE.Color(env.hemiGround),
    }),
    [env],
  );

  useFrame((_, delta) => {
    const k = 1 - Math.exp(-Math.min(delta, 0.5) * 1.6);
    fog.color.lerp(colors.fog, k);
    if (sun.current) {
      sun.current.color.lerp(colors.sun, k);
      sun.current.intensity += (env.sunIntensity - sun.current.intensity) * k;
      const [x, y, z] = positions.sun;
      sunTarget.set(x * 0.6, Math.max(8, y), z * 0.8);
      sun.current.position.lerp(sunTarget, k);
    }
    if (ambient.current) {
      ambient.current.color.lerp(colors.ambient, k);
      ambient.current.intensity += (env.ambientIntensity - ambient.current.intensity) * k;
    }
    if (hemi.current) {
      hemi.current.color.lerp(colors.hemiSky, k);
      hemi.current.groundColor.lerp(colors.hemiGround, k);
      hemi.current.intensity += (env.hemiIntensity - hemi.current.intensity) * k;
    }
  });

  const shadowSize = typeof window !== "undefined" && window.innerWidth < 768 ? 1024 : 2048;

  return (
    <>
      <ambientLight ref={ambient} intensity={env.ambientIntensity * 0.82} color={env.ambientColor} />
      <hemisphereLight ref={hemi} color={env.hemiSky} groundColor={env.hemiGround} intensity={env.hemiIntensity * 0.9} />
      <directionalLight
        ref={sun}
        castShadow
        position={[14, 22, -10]}
        intensity={env.sunIntensity}
        color={env.sunColor}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-16, 12, 14]} intensity={env.moonlight} color="#A9C2F0" />
      <pointLight position={[0, 3.2, 2.2]} intensity={night * 9} distance={14} decay={2} color="#FFD2A0" />
      <pointLight position={[0, 4.6, -8.8]} intensity={night * 7} distance={12} decay={2} color="#FFDCAF" />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

const DECORATION_SLOTS: Array<[number, number]> = [
  [4.9, -6.9],
  [6.4, -7.1],
  [7.9, -6.9],
  [4.9, -8.7],
  [7.9, -8.7],
  [5.6, -9.2],
  [7.2, -9.2],
  [8.5, -8.0],
  [-1.6, 6.6],
  [1.6, 6.6],
  [-8.9, 0.7],
  [8.9, 1.2],
];

function Decoration({ type, x, z, rotation, night }: { type: string; x: number; z: number; rotation: number; night: number }) {
  return (
    <group position={[x, 0.03, z]} rotation={[0, rotation, 0]}>
      {type === "tree" ? <Tree scale={1.05} tone="#2E8A5C" /> : null}
      {type === "flowers" ? (
        <group>
          <Hedge width={0.8} depth={0.44} height={0.16} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={i} position={[-0.3 + i * 0.12, 0.22, i % 2 ? 0.06 : -0.08]}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshStandardMaterial
                color={i % 2 ? "#E88BB0" : GOLD}
                emissive={i % 2 ? "#E88BB0" : GOLD}
                emissiveIntensity={0.1 + night * 0.35}
                roughness={0.7}
              />
            </mesh>
          ))}
        </group>
      ) : null}
      {type === "lamp" ? <StreetLamp x={0} z={0} night={night} /> : null}
      {type === "bench" ? <Bench x={0} z={0} rotation={0} /> : null}
      {type === "fountain" ? (
        <group>
          <mesh position={[0, 0.12, 0]} castShadow receiveShadow material={solid("#A9B2BC", 0.8)}>
            <cylinderGeometry args={[0.66, 0.74, 0.24, 20]} />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.58, 0.58, 0.04, 20]} />
            <meshStandardMaterial color="#48B4DE" emissive="#48B4DE" emissiveIntensity={0.2 + night * 0.7} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.48, 0]} castShadow material={solid("#C4CBD3", 0.7, 0.2)}>
            <cylinderGeometry args={[0.07, 0.1, 0.42, 8]} />
          </mesh>
        </group>
      ) : null}
      {type === "statue" ? (
        <group>
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow material={solid("#AEB7C2", 0.85)}>
            <boxGeometry args={[0.5, 0.32, 0.5]} />
          </mesh>
          <mesh position={[0, 0.58, 0]} castShadow material={solid(GOLD, 0.35, 0.6)}>
            <capsuleGeometry args={[0.11, 0.36, 4, 10]} />
          </mesh>
        </group>
      ) : null}
      {type === "billboard" ? (
        <group>
          {[-0.42, 0.42].map((offset) => (
            <mesh key={offset} position={[offset, 0.5, 0]} castShadow material={solid("#3A4553", 0.5, 0.4)}>
              <cylinderGeometry args={[0.03, 0.04, 1, 8]} />
            </mesh>
          ))}
          <mesh position={[0, 1.14, 0]} castShadow material={solid("#1E2733", 0.6)}>
            <boxGeometry args={[1.2, 0.66, 0.07]} />
          </mesh>
          <mesh position={[0, 1.14, 0.045]}>
            <planeGeometry args={[1.08, 0.54]} />
            <meshStandardMaterial color="#2E8A5C" emissive={GOLD} emissiveIntensity={0.15 + night * 0.9} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

function Scene({ buildings, decorations, selectedId, onSelect, autoRotate, floating }: CitySceneProps) {
  const minutes = useLocalMinutes();
  const env = useMemo(() => environmentAt(minutes), [minutes]);
  const reduced = useReducedMotion() ?? false;
  const night = env.night;

  const city = useMemo(
    () => (
      <group>
        <Ground />
        {/* street lighting */}
        <StreetLamp x={-1.8} z={1.7} night={night} />
        <StreetLamp x={1.8} z={1.7} night={night} />
        <StreetLamp x={-1.8} z={-1.7} night={night} />
        <StreetLamp x={1.8} z={-1.7} night={night} />
        <StreetLamp x={4.4} z={1.7} night={night} />
        <StreetLamp x={-4.4} z={-1.7} night={night} />
        <StreetLamp x={4.4} z={6.6} night={night} />
        <StreetLamp x={-4.4} z={6.6} night={night} />

        {/* planned perimeter planting */}
        <Hedge width={7.2} depth={0.3} x={0} z={9.3} height={0.3} />
        <Hedge width={7.2} depth={0.3} x={0} z={-9.55} height={0.3} />
        <Hedge width={0.3} depth={7} x={9.3} z={0} height={0.3} />
        <Hedge width={0.3} depth={7} x={-9.3} z={0} height={0.3} />

        {/* avenue trees and seats */}
        {[-8.5, -6.4, -4.4, 4.4, 6.4, 8.5].map((x) =>
          [-1, 1].map((side) => (
            <group key={`avenue-${x}-${side}`}>
              <Tree x={x} z={side * 1.75} scale={0.62} tone="#2E8A5C" />
            </group>
          )),
        )}
        {[
          [-2.0, 2.15],
          [2.0, 2.15],
          [-2.0, -2.15],
          [2.0, -2.15],
        ].map(([x, z], i) => (
          <Bench key={`plaza-bench-${i}`} x={x} z={z} rotation={z > 0 ? Math.PI : 0} />
        ))}
        {[
          [-2.65, 2.7],
          [2.65, 2.7],
          [-2.65, -2.7],
          [2.65, -2.7],
        ].map(([x, z], i) => (
          <Tree key={`plaza-tree-${i}`} x={x} z={z} scale={0.62} tone="#2E8A5C" />
        ))}

        {Array.from({ length: 16 }).map((_, i) => {
          const angle = (i / 16) * Math.PI * 2 + Math.PI / 16;
          const radius = 9.0;
          const x = Math.cos(angle) * radius;
          const z = Math.sin(angle) * radius;
          const blocked = buildings.some(({ def }) => {
            const clearance = Math.max(def.footprint[0], def.footprint[1]) * 0.72 + 0.5;
            return Math.hypot(x - def.position[0], z - def.position[1]) < clearance;
          });
          if (blocked) return null;
          return <Tree key={`ring-${i}`} x={x} z={z} scale={0.72 + (i % 3) * 0.06} tone={i % 3 === 0 ? "#2E8A5C" : "#2A7A52"} />;
        })}

        {buildings.map(({ def, level }) => (
          <MemoBuilding
            key={def.id}
            def={def}
            level={level}
            selected={selectedId === def.id}
            night={night}
            reduced={reduced}
            onSelect={onSelect}
          />
        ))}

        {decorations.map((type, i) => {
          const slot = DECORATION_SLOTS[i % DECORATION_SLOTS.length];
          const ring = Math.floor(i / DECORATION_SLOTS.length);
          return (
            <Decoration
              key={`${type}-${i}`}
              type={type}
              x={slot[0] + ring * 0.32}
              z={slot[1] + ring * 0.32}
              rotation={i % 4 === 0 ? 0.4 : -0.3}
              night={night}
            />
          );
        })}
      </group>
    ),
    [buildings, decorations, selectedId, onSelect, night, reduced],
  );

  return (
    <>
      <Atmosphere minutes={minutes} night={night} />
      {floating && !reduced ? (
        <Float speed={1.1} rotationIntensity={0.06} floatIntensity={0.22}>
          {city}
        </Float>
      ) : (
        city
      )}
      <OrbitControls
        enablePan
        enableZoom
        enableRotate
        enableDamping
        dampingFactor={0.075}
        rotateSpeed={0.75}
        zoomSpeed={0.9}
        panSpeed={0.75}
        minDistance={8}
        maxDistance={34}
        minPolarAngle={0.35}
        maxPolarAngle={1.36}
        autoRotate={autoRotate && !reduced}
        autoRotateSpeed={0.32}
        target={[0, 1.1, 0]}
        makeDefault
      />
    </>
  );
}

export default function CityScene(props: CitySceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      shadows="percentage"
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ position: [15.5, 11.5, 15.5], fov: 36, near: 0.1, far: 180 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.04;
        gl.setClearAlpha(0);
      }}
      className="touch-none"
    >
      <Suspense fallback={null}>
        <Scene {...props} />
      </Suspense>
    </Canvas>
  );
}
