import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { MotionValue } from 'motion/react';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/*
 * A small school at dawn. Metres; the walk goes from the gate (z 24), through the front
 * doors (z 0), down the corridor and left into classroom 5A, up to the board (x -12).
 */

const C = {
    plaster: '#e2d5c3',
    stone: '#a89c8c',
    petrol: '#145660',
    locker: '#1f727c',
    wood: '#a8713f',
    darkWood: '#6b4427',
    floor: '#c2b097',
    path: '#b0a291',
    grass: '#46614a',
    leaf: '#3d6b50',
    leafLight: '#5d8656',
    metal: '#1b2a2d',
    paper: '#f6eedf',
    glow: '#ffb458',
};

const SUN = new THREE.Vector3(0.62, 0.5, 0.6).normalize();

type Box = [x: number, y: number, z: number, w: number, h: number, d: number, turn?: number];

/** Many boxes of one colour in one draw call. Positions are box centres. */
function Boxes({ items, color, glow = 0, rough = 0.85, shadow = true }: { items: Box[]; color: string; glow?: number; rough?: number; shadow?: boolean }) {
    const mesh = useRef<THREE.InstancedMesh>(null);

    useLayoutEffect(() => {
        const item = new THREE.Object3D();
        items.forEach(([x, y, z, w, h, d, turn = 0], i) => {
            item.position.set(x, y, z);
            item.rotation.set(0, turn, 0);
            item.scale.set(w, h, d);
            item.updateMatrix();
            mesh.current!.setMatrixAt(i, item.matrix);
        });
        mesh.current!.instanceMatrix.needsUpdate = true;
        mesh.current!.computeBoundingSphere();
    }, [items]);

    return (
        <instancedMesh ref={mesh} args={[undefined, undefined, items.length]} castShadow={shadow} receiveShadow>
            <boxGeometry />
            {/* Shadows from the side facing the sun, or light leaks in where the ceiling meets a wall. */}
            <meshStandardMaterial color={color} roughness={rough} emissive={color} emissiveIntensity={glow} shadowSide={THREE.FrontSide} />
        </instancedMesh>
    );
}

type Hole = [x: number, y: number, w: number, h: number];

/** A wall with rectangular openings. Openings are given from their bottom left corner. */
function Wall({ w, h, holes, depth = 0.24, color = C.plaster, shadow = true, ...place }: { w: number; h: number; holes: Hole[]; depth?: number; color?: string; shadow?: boolean; position: [number, number, number]; turn?: number }) {
    const geometry = useMemo(() => {
        const box = (shape: THREE.Shape | THREE.Path, [x, y, width, height]: Hole) =>
            shape.moveTo(x, y).lineTo(x + width, y).lineTo(x + width, y + height).lineTo(x, y + height).closePath();
        const shape = new THREE.Shape();
        box(shape, [0, 0, w, h]);
        holes.forEach((hole) => {
            const path = new THREE.Path();
            box(path, hole);
            shape.holes.push(path);
        });

        return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    }, [w, h, holes, depth]);

    return (
        <mesh geometry={geometry} position={place.position} rotation={[0, place.turn ?? 0, 0]} castShadow={shadow} receiveShadow>
            <meshStandardMaterial color={color} roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
    );
}

/** Sunlight made visible: thin sheets that start at a window and fade along the light's direction. */
function Shafts({ windows }: { windows: { from: [number, number, number]; along: 'x' | 'z'; w: number; h: number }[] }) {
    const geometry = useMemo(() => {
        const position: number[] = [];
        const color: number[] = [];
        const SHEETS = 9;
        const reach = SUN.clone().multiplyScalar(-4.6);

        windows.forEach(({ from: [x, y, z], along, w, h }) => {
            for (let i = 0; i < SHEETS; i++) {
                const step = (w * (i + 0.5)) / SHEETS;
                const a = new THREE.Vector3(x + (along === 'x' ? step : 0), y, z + (along === 'z' ? step : 0));
                const b = a.clone().setY(y + h);
                const c = b.clone().add(reach);
                const d = a.clone().add(reach);
                [a, b, c, a, c, d].forEach((point) => position.push(point.x, point.y, point.z));
                [1, 1, 0, 1, 0, 0].forEach((near) => color.push(0.014 * near, 0.0075 * near, 0.0033 * near));
            }
        });

        return new THREE.BufferGeometry()
            .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
            .setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    }, [windows]);

    return (
        <mesh geometry={geometry}>
            <meshBasicMaterial vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} />
        </mesh>
    );
}

function Dust() {
    const points = useRef<THREE.Points>(null);
    const geometry = useMemo(() => {
        const position = new Float32Array(260 * 3);
        for (let i = 0; i < 260; i++) {
            const inClass = i % 2 === 0;
            // Spread by fixed irrational steps, so every visit and every still picture looks the same.
            position[i * 3] = inClass ? -2.6 - ((i * 0.618) % 1) * 9 : -1.8 + ((i * 0.618) % 1) * 3.6;
            position[i * 3 + 1] = 0.3 + ((i * 0.755) % 1) * 2.7;
            position[i * 3 + 2] = inClass ? -15.5 - ((i * 0.414) % 1) * 9 : -0.5 - ((i * 0.414) % 1) * 22;
        }

        return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3));
    }, []);

    useFrame(({ clock }) => {
        points.current!.position.set(Math.sin(clock.elapsedTime * 0.11) * 0.25, Math.sin(clock.elapsedTime * 0.17) * 0.16, Math.cos(clock.elapsedTime * 0.09) * 0.25);
    });

    return (
        <points ref={points} geometry={geometry}>
            <pointsMaterial color={C.glow} size={0.018} transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} />
        </points>
    );
}

function Sky() {
    const material = useMemo(
        () =>
            new THREE.ShaderMaterial({
                side: THREE.BackSide,
                depthWrite: false,
                fog: false,
                vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
                fragmentShader: `varying vec3 v;
                    void main(){
                        float h = max(v.y, 0.0);
                        vec3 low = vec3(1.0, 0.42, 0.16), mid = vec3(0.62, 0.36, 0.27), high = vec3(0.02, 0.12, 0.16);
                        vec3 c = mix(mix(low, mid, smoothstep(0.0, 0.2, h)), high, smoothstep(0.08, 0.55, h));
                        gl_FragColor = vec4(c, 1.0);
                        #include <colorspace_fragment>
                    }`,
            }),
        [],
    );

    return (
        <mesh material={material}>
            <sphereGeometry args={[150, 32, 20]} />
        </mesh>
    );
}

function canvasTexture(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;

    return { texture, pen: canvas.getContext('2d')! };
}

function Plate({ text, position, turn }: { text: string; position: [number, number, number]; turn: number }) {
    const texture = useMemo(() => {
        const { texture, pen } = canvasTexture(256, 128);
        pen.fillStyle = C.petrol;
        pen.fillRect(0, 0, 256, 128);
        pen.fillStyle = C.paper;
        pen.font = '800 84px Manrope, sans-serif';
        pen.textAlign = 'center';
        pen.fillText(text, 128, 94);

        return texture;
    }, [text]);

    return (
        <mesh position={position} rotation={[0, turn, 0]}>
            <planeGeometry args={[0.5, 0.25]} />
            <meshStandardMaterial map={texture} roughness={0.6} />
        </mesh>
    );
}

const PUPILS = ['Aarav Sharma', 'Diya Patel', 'Rahul Verma', 'Meera Iyer', 'Kabir Khan', 'Ananya Das', 'Rohan Mehta', 'Isha Nair', 'Vivaan Gupta', 'Sara Ali'];
const MARKS: Record<number, [string, string]> = { 1: ['Absent', '#ff9c8f'], 4: ['Late', '#ffd27a'] };

/** The board fills in as the camera comes close. */
function Board({ progress }: { progress: MotionValue<number> }) {
    const board = useMemo(() => canvasTexture(1600, 700), []);
    const drawn = useRef(-1);

    useFrame(() => {
        const count = Math.round(THREE.MathUtils.clamp((progress.get() - 0.74) / 0.2, 0, 1) * PUPILS.length);

        if (count === drawn.current) {
            return;
        }

        drawn.current = count;
        const { pen, texture } = board;
        pen.fillStyle = '#16383a';
        pen.fillRect(0, 0, 1600, 700);
        pen.fillStyle = 'rgba(255,255,255,.035)';
        for (let i = 0; i < 26; i++) {
            pen.fillRect((i * 397) % 1500, (i * 211) % 640, 300, 26);
        }
        pen.fillStyle = '#f3efe4';
        pen.font = '800 64px Manrope, sans-serif';
        pen.fillText('5A', 70, 104);
        pen.font = '600 40px Manrope, sans-serif';
        pen.textAlign = 'right';
        pen.fillText(`${count} of ${PUPILS.length}`, 1530, 100);
        pen.textAlign = 'left';
        pen.fillRect(70, 138, 1460, 3);

        PUPILS.forEach((name, i) => {
            const x = i < 5 ? 70 : 830;
            const y = 220 + (i % 5) * 96;
            const [label, color] = MARKS[i] ?? ['Present', '#a9ecc4'];
            pen.globalAlpha = 0.92;
            pen.fillStyle = '#f3efe4';
            pen.font = '600 44px Manrope, sans-serif';
            pen.fillText(name, x, y);

            if (i < count) {
                pen.fillStyle = color;
                pen.font = '800 40px Manrope, sans-serif';
                pen.textAlign = 'right';
                pen.fillText(label, x + 700, y);
                pen.textAlign = 'left';
            }
            pen.globalAlpha = 1;
        });
        texture.needsUpdate = true;
    });

    return (
        <mesh position={[-11.82, 1.95, -20]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[4.4, 1.925]} />
            <meshStandardMaterial map={board.texture} emissiveMap={board.texture} emissive="#ffffff" emissiveIntensity={0.35} roughness={0.9} />
        </mesh>
    );
}

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

const FACADE_X = [-14.6, -11.4, -8.2, -5, 3.2, 6.4, 9.6, 12.8];
const FACADE_HOLES: Hole[] = [
    [16 - 1.5, 0, 3, 3.3],
    ...FACADE_X.flatMap((x): Hole[] => [
        [16 + x, 1.2, 1.8, 2.2],
        [16 + x, 5, 1.8, 2.2],
    ]),
    [16 - 1.2, 5, 2.4, 2.2],
];
const FACADE_PANES: Box[] = FACADE_HOLES.slice(1).map(([x, y, w, h]) => [x + w / 2 - 16, y + h / 2, -0.2, w, h, 0.04]);
const FACADE_BARS: Box[] = FACADE_HOLES.slice(1).flatMap(([x, y, w, h]): Box[] => [
    [x + w / 2 - 16, y + h / 2, -0.02, 0.07, h, 0.08],
    [x + w / 2 - 16, y + h * 0.62, -0.02, w, 0.07, 0.08],
    [x + w / 2 - 16, y - 0.06, 0.2, w + 0.3, 0.12, 0.3],
]);

const CORRIDOR_WINDOWS = [-4.6, -8.6, -12.6, -16.6, -20.6];
const CORRIDOR_HOLES: Hole[] = CORRIDOR_WINDOWS.map((z) => [-z - 2.2, 0.95, 2.2, 1.85]);
const CLASS_WINDOWS = [-11, -8, -5];
const CLASS_HOLES: Hole[] = CLASS_WINDOWS.map((x) => [x + 12, 0.95, 2.2, 1.85]);

const DESKS = [-4.9, -6.7, -8.5].flatMap((x) => [-16.6, -18.1, -21.9, -23.4].map((z) => [x, z] as const));
const LOCKERS = [...range(9).map((i) => -1 - i * 0.44), ...range(11).map((i) => -7.6 - i * 0.44)];
const TREES = [
    [-8, 17, 1.2],
    [8.4, 18.5, 1],
    [-12.5, 10, 1.5],
    [12, 9.5, 1.3],
    [-7.4, 7.5, 0.85],
    [7.8, 6.4, 0.9],
    [-17, 19, 1.6],
    [18, 16, 1.7],
    [-11, 31, 1.4],
    [11.5, 33, 1.3],
] as const;

function Leaves({ shade }: { shade: 0 | 1 }) {
    const mesh = useRef<THREE.InstancedMesh>(null);
    const blobs = useMemo(
        () =>
            TREES.flatMap(([x, z, s], t) =>
                range(5).map((i) => {
                    const turn = i * 2.4 + t;

                    return [x + Math.cos(turn) * 0.75 * s * (i ? 1 : 0), (2.7 + (i % 3) * 0.55) * s, z + Math.sin(turn) * 0.75 * s * (i ? 1 : 0), (1.25 - i * 0.1) * s] as const;
                }),
            ).filter((_, i) => i % 2 === shade),
        [shade],
    );

    useLayoutEffect(() => {
        const item = new THREE.Object3D();
        blobs.forEach(([x, y, z, s], i) => {
            item.position.set(x, y, z);
            item.rotation.set(i, i * 2, 0);
            item.scale.setScalar(s);
            item.updateMatrix();
            mesh.current!.setMatrixAt(i, item.matrix);
        });
        mesh.current!.computeBoundingSphere();
    }, [blobs]);

    return (
        <instancedMesh ref={mesh} args={[undefined, undefined, blobs.length]} castShadow receiveShadow>
            <icosahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color={shade ? C.leaf : C.leafLight} roughness={1} flatShading />
        </instancedMesh>
    );
}

// Fixed lists, so they are built once.
const GROUNDS = {
    path: [[0, 0.02, 20, 4.4, 0.06, 40] as Box],
    kerb: [-2.35, 2.35].map((x): Box => [x, 0.06, 13, 0.3, 0.16, 25]),
    piers: [-3, 3].flatMap((x): Box[] => [
        [x, 1.6, 24, 0.9, 3.2, 0.9],
        [x, 3.3, 24, 1.15, 0.2, 1.15],
    ]),
    walls: [-1, 1].flatMap((side): Box[] => [
        [side * 14, 0.65, 24, 21.2, 1.3, 0.4],
        [side * 14, 1.36, 24, 21.2, 0.14, 0.56],
    ]),
    // Both gate leaves stand open, along the path.
    gate: [-1, 1].flatMap((side): Box[] => [
        ...range(11).map((i): Box => [side * 2.5, 1.35, 23.6 - i * 0.21, 0.035, 2.3 + Math.sin((i / 10) * Math.PI) * 0.35, 0.035]),
        [side * 2.5, 0.35, 22.55, 0.05, 0.06, 2.2],
        [side * 2.5, 2.2, 22.55, 0.05, 0.06, 2.2],
    ]),
    trunks: TREES.map(([x, z, s]): Box => [x, 1.1 * s, z, 0.26 * s, 2.2 * s, 0.26 * s, 0.5]),
    hedges: [-1, 1].map((side): Box => [side * 9.2, 0.5, 2.2, 12, 1, 1]),
    posts: [-1, 1].flatMap((side) => [18, 11, 5].map((z): Box => [side * 3.3, 1.5, z, 0.08, 3, 0.08])),
    lamps: [-1, 1].flatMap((side) => [18, 11, 5].map((z): Box => [side * 3.3, 3.08, z, 0.26, 0.32, 0.26])),
};

const FRONT = {
    trim: [
        [0, 4.2, 0.1, 32.4, 0.3, 0.5],
        [0, 8.75, 0.1, 33, 0.5, 1],
        [0, 0.3, 0.1, 32.2, 0.6, 0.4],
    ] as Box[],
    roof: [[0, 9.3, -4, 31, 0.7, 8] as Box],
    porch: [
        [0, 3.72, 1.5, 5.6, 0.36, 3.2],
        [0, 0.1, 1.5, 5.4, 0.2, 3.4],
    ] as Box[],
    columns: [-2.2, 2.2].flatMap((x): Box[] => [
        [x, 1.9, 2.7, 0.34, 3.4, 0.34],
        [x, 0.3, 2.7, 0.52, 0.2, 0.52],
        [x, 3.45, 2.7, 0.52, 0.2, 0.52],
    ]),
};

const INSIDE = {
    floor: [
        [0, -0.05, -12, 4, 0.3, 24],
        [-7, -0.05, -20, 10.2, 0.3, 10.2],
    ] as Box[],
    ceiling: [
        [0, 3.32, -12, 4.5, 0.16, 24.4],
        [-7.1, 3.32, -20, 10.4, 0.16, 10.4],
    ] as Box[],
    // Painted lower half of the walls, left clear at the classroom door.
    paint: [
        [-1.985, 0.6, -9.6, 0.03, 1, 19.2],
        [-1.985, 0.6, -22.4, 0.03, 1, 3.2],
        [1.985, 0.5, -12, 0.03, 0.8, 24],
        [0, 0.6, -23.88, 4, 1, 0.03],
        [-11.86, 0.5, -20, 0.03, 0.8, 10],
        [-7, 0.6, -24.88, 10, 1, 0.03],
        [-7, 0.5, -15.12, 10, 0.8, 0.03],
    ] as Box[],
    lights: [...[-3, -8, -13, -18, -22.5].map((z): Box => [0, 3.2, z, 0.3, 0.06, 1.5]), ...[-5, -9].map((x): Box => [x, 3.2, -20, 1.5, 0.06, 0.3])],
    lockers: LOCKERS.map((z): Box => [-1.78, 1.05, z, 0.42, 1.8, 0.42]),
    vents: LOCKERS.flatMap((z): Box[] => [1.72, 1.66, 1.6].map((y): Box => [-1.565, y, z, 0.01, 0.02, 0.24])),
    doors: [-6.2, -14.2].map((z): Box => [-1.96, 1.2, z, 0.08, 2.2, 1.1]),
    frames: [
        ...[-6.2, -14.2].flatMap((z): Box[] => [
            [-1.95, 1.22, z - 0.6, 0.14, 2.35, 0.1],
            [-1.95, 1.22, z + 0.6, 0.14, 2.35, 0.1],
            [-1.95, 2.38, z, 0.14, 0.1, 1.3],
        ]),
        [-2.1, 1.3, -19.22, 0.4, 2.5, 0.08],
        [-2.1, 1.3, -20.78, 0.4, 2.5, 0.08],
        [-2.1, 2.52, -20, 0.4, 0.08, 1.6],
        // Around the board, and its chalk ledge.
        [-11.85, 2.96, -20, 0.08, 0.1, 4.6],
        [-11.85, 0.94, -20, 0.14, 0.1, 4.6],
        [-11.85, 1.95, -17.75, 0.08, 2.1, 0.1],
        [-11.85, 1.95, -22.25, 0.08, 2.1, 0.1],
        // Notice board at the end of the corridor.
        [0, 1.75, -23.85, 2.3, 1.3, 0.06],
    ] as Box[],
    bars: [
        ...CORRIDOR_WINDOWS.flatMap((z): Box[] => [
            [2.1, 1.88, z + 1.1, 0.06, 1.85, 0.06],
            [2.1, 2.15, z + 1.1, 0.06, 0.06, 2.2],
        ]),
        ...CLASS_WINDOWS.flatMap((x): Box[] => [
            [x + 1.1, 1.88, -14.9, 0.06, 1.85, 0.06],
            [x + 1.1, 2.15, -14.9, 2.2, 0.06, 0.06],
        ]),
    ],
    papers: [
        [-0.75, 1.95, -23.8, 0.34, 0.46, 0.01],
        [-0.28, 1.85, -23.8, 0.4, 0.3, 0.01],
        [0.25, 1.98, -23.8, 0.32, 0.42, 0.01],
        [0.75, 1.8, -23.8, 0.42, 0.54, 0.01],
        [-0.3, 1.45, -23.8, 0.36, 0.3, 0.01],
        [0.24, 1.46, -23.8, 0.38, 0.34, 0.01],
    ] as Box[],
    tops: [...DESKS.map(([x, z]): Box => [x, 0.82, z, 0.62, 0.05, 1.12]), [-10.6, 0.88, -23.3, 0.8, 0.06, 1.7] as Box],
    chairs: DESKS.flatMap(([x, z]): Box[] => [
        [x + 0.62, 0.54, z, 0.42, 0.05, 0.44],
        [x + 0.82, 0.86, z, 0.04, 0.4, 0.44],
    ]),
    legs: [
        ...DESKS.flatMap(([x, z]): Box[] => [
            [x - 0.24, 0.45, z - 0.5, 0.04, 0.7, 0.04],
            [x + 0.24, 0.45, z - 0.5, 0.04, 0.7, 0.04],
            [x - 0.24, 0.45, z + 0.5, 0.04, 0.7, 0.04],
            [x + 0.24, 0.45, z + 0.5, 0.04, 0.7, 0.04],
            [x + 0.45, 0.3, z - 0.18, 0.03, 0.45, 0.03],
            [x + 0.8, 0.3, z - 0.18, 0.03, 0.45, 0.03],
            [x + 0.45, 0.3, z + 0.18, 0.03, 0.45, 0.03],
            [x + 0.8, 0.3, z + 0.18, 0.03, 0.45, 0.03],
        ]),
        [-10.6, 0.48, -24.1, 0.7, 0.75, 0.05],
        [-10.6, 0.48, -22.5, 0.7, 0.75, 0.05],
    ] as Box[],
    books: DESKS.filter((_, i) => i % 3 !== 1).map(([x, z], i): Box => [x, 0.865, z + 0.2, 0.22, 0.04, 0.3, i * 0.7]),
    registers: DESKS.filter((_, i) => i % 4 === 1).map(([x, z], i): Box => [x - 0.05, 0.86, z - 0.25, 0.2, 0.03, 0.28, i * 0.9]),
};

const SHAFTS = [
    ...CORRIDOR_WINDOWS.map((z) => ({ from: [2, 0.95, z] as [number, number, number], along: 'z' as const, w: 2.2, h: 1.85 })),
    ...CLASS_WINDOWS.map((x) => ({ from: [x, 0.95, -15] as [number, number, number], along: 'x' as const, w: 2.2, h: 1.85 })),
];
const NO_HOLES: Hole[] = [];
const CLASS_DOOR: Hole[] = [[19.24, 0, 1.52, 2.5]];

function Glass({ position, size, turn = 0 }: { position: [number, number, number]; size: [number, number]; turn?: number }) {
    return (
        <mesh position={position} rotation={[0, turn, 0]}>
            <planeGeometry args={size} />
            <meshBasicMaterial color="#ffe2bd" side={THREE.DoubleSide} />
        </mesh>
    );
}

function School({ progress }: { progress: MotionValue<number> }) {
    const left = useRef<THREE.Group>(null);
    const right = useRef<THREE.Group>(null);

    useFrame(() => {
        const open = THREE.MathUtils.smootherstep(progress.get(), 0.16, 0.31) * 1.45;
        left.current!.rotation.y = open;
        right.current!.rotation.y = -open;
    });

    return (
        <>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[300, 300]} />
                <meshStandardMaterial color={C.grass} roughness={1} />
            </mesh>
            <Boxes items={GROUNDS.path} color={C.path} />
            <Boxes items={GROUNDS.kerb} color={C.stone} />
            <Boxes items={GROUNDS.piers} color={C.plaster} />
            <Boxes items={GROUNDS.walls} color={C.stone} />
            <Boxes items={GROUNDS.gate} color={C.metal} rough={0.5} />
            <Boxes items={GROUNDS.trunks} color={C.darkWood} />
            <Boxes items={GROUNDS.hedges} color={C.leaf} />
            <Boxes items={GROUNDS.posts} color={C.metal} rough={0.5} />
            <Boxes items={GROUNDS.lamps} color={C.glow} glow={1.6} shadow={false} />
            <Leaves shade={0} />
            <Leaves shade={1} />

            {/* The front casts no shadow, so the same sun reaches the rooms behind it. */}
            <Wall w={32} h={8.6} holes={FACADE_HOLES} position={[-16, 0, -0.12]} shadow={false} />
            <Boxes items={FACADE_PANES} color={C.glow} glow={0.75} shadow={false} />
            <Boxes items={FACADE_BARS} color={C.petrol} shadow={false} />
            <Boxes items={FRONT.trim} color={C.petrol} shadow={false} />
            <Boxes items={FRONT.roof} color={C.metal} shadow={false} />
            <Boxes items={FRONT.porch} color={C.stone} />
            <Boxes items={FRONT.columns} color={C.plaster} />
            <group position={[0, 4.62, 0.4]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.36, 0.36, 0.1, 40]} />
                    <meshStandardMaterial color={C.paper} emissive={C.paper} emissiveIntensity={0.3} />
                </mesh>
                <mesh position={[-0.07, 0.03, 0.06]} rotation={[0, 0, 1.1]}>
                    <boxGeometry args={[0.035, 0.18, 0.01]} />
                    <meshBasicMaterial color={C.metal} />
                </mesh>
                <mesh position={[-0.07, 0.11, 0.06]} rotation={[0, 0, 0.52]}>
                    <boxGeometry args={[0.025, 0.28, 0.01]} />
                    <meshBasicMaterial color={C.metal} />
                </mesh>
            </group>
            {([-1, 1] as const).map((side) => (
                <group key={side} ref={side < 0 ? left : right} position={[side * 1.5, 0.2, -0.05]}>
                    <mesh position={[-side * 0.74, 1.55, 0]} castShadow receiveShadow>
                        <boxGeometry args={[1.46, 3.1, 0.08]} />
                        <meshStandardMaterial color={C.petrol} roughness={0.55} />
                    </mesh>
                    <mesh position={[-side * 0.74, 2.05, 0]}>
                        <boxGeometry args={[0.95, 1.5, 0.1]} />
                        <meshStandardMaterial color={C.glow} emissive={C.glow} emissiveIntensity={0.55} />
                    </mesh>
                    <mesh position={[-side * 1.32, 1.1, 0.07]}>
                        <boxGeometry args={[0.04, 0.5, 0.06]} />
                        <meshStandardMaterial color="#d7a75c" metalness={0.8} roughness={0.3} />
                    </mesh>
                </group>
            ))}

            <Boxes items={INSIDE.floor} color={C.floor} rough={0.38} />
            <Boxes items={INSIDE.ceiling} color={C.plaster} />
            <Wall w={24} h={3.3} holes={CORRIDOR_HOLES} position={[2, 0, 0]} turn={Math.PI / 2} />
            <Wall w={24} h={3.3} holes={CLASS_DOOR} position={[-2.24, 0, 0]} turn={Math.PI / 2} />
            <Wall w={4.4} h={3.3} holes={NO_HOLES} position={[-2.2, 0, -24.14]} />
            <Wall w={10} h={3.3} holes={CLASS_HOLES} position={[-12, 0, -15.1]} />
            <Wall w={10} h={3.3} holes={NO_HOLES} position={[-12, 0, -25.14]} />
            <Wall w={10.2} h={3.3} holes={NO_HOLES} position={[-12.14, 0, -14.9]} turn={Math.PI / 2} />
            <Boxes items={INSIDE.paint} color={C.petrol} shadow={false} rough={0.6} />
            <Boxes items={INSIDE.lights} color="#fff1dc" glow={1.2} shadow={false} />
            <Boxes items={INSIDE.lockers} color={C.locker} rough={0.45} />
            <Boxes items={INSIDE.vents} color={C.metal} shadow={false} />
            <Boxes items={INSIDE.doors} color={C.wood} rough={0.6} />
            <Boxes items={INSIDE.frames} color={C.darkWood} rough={0.6} />
            <Boxes items={INSIDE.bars} color={C.petrol} />
            <Boxes items={INSIDE.papers} color={C.paper} shadow={false} />
            <Boxes items={INSIDE.tops} color={C.wood} rough={0.5} />
            <Boxes items={INSIDE.chairs} color={C.locker} rough={0.5} />
            <Boxes items={INSIDE.legs} color={C.metal} rough={0.5} />
            <Boxes items={INSIDE.books} color={C.paper} />
            <Boxes items={INSIDE.registers} color="#c5573f" />
            {CORRIDOR_WINDOWS.map((z) => (
                <Glass key={z} position={[2.26, 1.88, z + 1.1]} size={[2.4, 2.1]} turn={Math.PI / 2} />
            ))}
            {CLASS_WINDOWS.map((x) => (
                <Glass key={x} position={[x + 1.1, 1.88, -14.82]} size={[2.4, 2.1]} />
            ))}
            <Plate text="4A" position={[-1.94, 2.62, -6.2]} turn={Math.PI / 2} />
            <Plate text="4B" position={[-1.94, 2.62, -14.2]} turn={Math.PI / 2} />
            <Plate text="5A" position={[-1.94, 2.78, -20]} turn={Math.PI / 2} />
            <mesh position={[-10.6, 1.14, -23.9]} castShadow>
                <sphereGeometry args={[0.2, 24, 16]} />
                <meshStandardMaterial color="#3f8a94" roughness={0.4} />
            </mesh>
            <Shafts windows={SHAFTS} />
            <Dust />
            <Board progress={progress} />
        </>
    );
}

// Scroll position, where the camera stands, where it looks.
const WALK: [number, [number, number, number], [number, number, number]][] = [
    [0, [4.6, 2.3, 35], [-0.6, 3.5, 0]],
    [0.1, [1.2, 2, 26.5], [-0.2, 3.1, 0]],
    [0.22, [0, 1.8, 11], [0, 2.4, -4]],
    [0.34, [0, 1.7, 0.6], [0, 1.75, -12]],
    [0.5, [0.45, 1.65, -9], [-0.5, 1.6, -22]],
    [0.61, [0.5, 1.65, -16], [-2.4, 1.6, -21.5]],
    [0.7, [-0.5, 1.65, -19.7], [-7, 1.55, -20.3]],
    [0.82, [-4.2, 1.75, -20], [-12, 1.7, -20]],
    [1, [-7, 1.7, -20], [-12, 1.2, -20]],
];
const STAND = new THREE.CatmullRomCurve3(WALK.map(([, at]) => new THREE.Vector3(...at)), false, 'centripetal');
const LOOK = new THREE.CatmullRomCurve3(WALK.map(([, , to]) => new THREE.Vector3(...to)), false, 'centripetal');

function alongWalk(progress: number) {
    const next = Math.max(1, WALK.findIndex(([at]) => at >= progress));
    const [from, to] = [WALK[next - 1][0], WALK[next][0]];

    return (next - 1 + (progress - from) / (to - from)) / (WALK.length - 1);
}

function Walk({ progress }: { progress: MotionValue<number> }) {
    const { camera, gl, scene, size } = useThree();
    const upright = size.width < size.height;
    const at = useRef(progress.get());
    const sway = useRef(new THREE.Vector2());
    const sun = useRef<THREE.DirectionalLight>(null);
    const zone = useRef('');
    const look = useMemo(() => new THREE.Vector3(), []);

    useEffect(() => {
        const generator = new THREE.PMREMGenerator(gl);
        const map = generator.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = map;
        scene.environmentIntensity = 0.22;
        generator.dispose();

        return () => {
            scene.environment = null;
            map.dispose();
        };
    }, [gl, scene]);

    useEffect(() => {
        const lens = camera as THREE.PerspectiveCamera;
        // A phone held upright needs a wider lens to keep the doors and the board in view.
        lens.fov = upright ? 74 : 48;
        lens.updateProjectionMatrix();
    }, [camera, upright]);

    useFrame(({ pointer }, delta) => {
        const step = Math.min(delta, 0.05);
        at.current = THREE.MathUtils.damp(at.current, progress.get(), 5, step);
        sway.current.x = THREE.MathUtils.damp(sway.current.x, pointer.x, 2.5, step);
        sway.current.y = THREE.MathUtils.damp(sway.current.y, pointer.y, 2.5, step);

        // Upright screens stop further back, so the whole board fits.
        const u = alongWalk(THREE.MathUtils.clamp(at.current, 0, upright ? 0.87 : 1));
        STAND.getPoint(u, camera.position);
        LOOK.getPoint(u, look);
        camera.position.y += sway.current.y * 0.06;
        look.x += sway.current.x * 0.25 * (u < 0.7 ? 1 : 0);
        look.z -= sway.current.x * 0.25 * (u < 0.7 ? 0 : 1);
        camera.lookAt(look);

        // Nothing but the doors moves, so the shadows are drawn again only when the zone changes or the doors swing.
        const light = sun.current!;
        const nextZone = camera.position.z > -1 ? 'yard' : 'school';

        if (nextZone !== zone.current) {
            zone.current = nextZone;
            const reach = nextZone === 'yard' ? 27 : 15;
            light.target.position.set(nextZone === 'yard' ? 0 : -5, 0, nextZone === 'yard' ? 13 : -14);
            light.position.copy(light.target.position).addScaledVector(SUN, 45);
            light.target.updateMatrixWorld();
            Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
            light.shadow.camera.updateProjectionMatrix();
            gl.shadowMap.needsUpdate = true;
        } else if (at.current > 0.15 && at.current < 0.34) {
            gl.shadowMap.needsUpdate = true;
        }
    });

    return (
        <directionalLight
            ref={sun}
            color="#ffb477"
            intensity={5.2}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-camera-near={1}
            shadow-camera-far={100}
            shadow-bias={-0.0015}
            shadow-normalBias={0.05}
        />
    );
}

export default function Scene({ progress, playing, onReady }: { progress: MotionValue<number>; playing: boolean; onReady: () => void }) {
    return (
        <Canvas
            aria-hidden="true"
            className="!absolute inset-0"
            dpr={[1, 1.75]}
            shadows="percentage"
            frameloop={playing ? 'always' : 'never'}
            camera={{ near: 0.1, far: 220, position: [4.6, 2.3, 35] }}
            onCreated={({ gl }) => {
                gl.shadowMap.autoUpdate = false;
                requestAnimationFrame(() => requestAnimationFrame(onReady));
            }}
        >
            <fog attach="fog" args={['#c9835a', 36, 140]} />
            <hemisphereLight args={['#a8c6c4', '#9a6a45', 1.2]} />
            <Sky />
            <Walk progress={progress} />
            <School progress={progress} />
        </Canvas>
    );
}
