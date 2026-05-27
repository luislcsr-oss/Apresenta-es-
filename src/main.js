import './styles.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const canvas = document.querySelector('#experience');
const loaderLabel = document.querySelector('#loader');
const fallback = document.querySelector('#webgl-fallback');

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const usePost = !isMobile && !prefersReducedMotion;

const scenes = [
  {
    title: 'superficie',
    model: new URL('../assets/models/ocean-surface.glb', import.meta.url).href,
    camera: new THREE.Vector3(0, 4.8, 12),
    lookAt: new THREE.Vector3(0, 0.1, 0),
    fog: ['#061a27', 10, 34],
    color: '#08283a',
    modelPosition: new THREE.Vector3(0, -1.2, 0),
    modelScale: 1.2,
  },
  {
    title: 'ponta do iceberg',
    model: new URL('../assets/models/iceberg-tip.glb', import.meta.url).href,
    camera: new THREE.Vector3(-4.2, 3.1, 8.5),
    lookAt: new THREE.Vector3(0, 1.2, 0),
    fog: ['#0b2230', 8, 30],
    color: '#0b2b3a',
    modelPosition: new THREE.Vector3(0, -1.5, 0),
    modelScale: 1.45,
  },
  {
    title: 'mergulho',
    model: new URL('../assets/models/deep-dive.glb', import.meta.url).href,
    camera: new THREE.Vector3(0, 0.8, 9.4),
    lookAt: new THREE.Vector3(0, -1.2, 0),
    fog: ['#031525', 5, 24],
    color: '#03111d',
    modelPosition: new THREE.Vector3(0, -1.3, 0),
    modelScale: 1.3,
  },
  {
    title: 'estruturas de ia',
    model: new URL('../assets/models/ai-structures.glb', import.meta.url).href,
    camera: new THREE.Vector3(5.5, 2.2, 9),
    lookAt: new THREE.Vector3(0, -0.5, 0),
    fog: ['#020d18', 4, 21],
    color: '#020b15',
    modelPosition: new THREE.Vector3(0, -2.1, 0),
    modelScale: 1.15,
  },
  {
    title: 'nucleo profundo',
    model: new URL('../assets/models/digital-core.glb', import.meta.url).href,
    camera: new THREE.Vector3(0, 1.5, 8.2),
    lookAt: new THREE.Vector3(0, 0, 0),
    fog: ['#01040b', 3, 18],
    color: '#01030a',
    modelPosition: new THREE.Vector3(0, -0.6, 0),
    modelScale: 1.4,
  },
];

let renderer;
let composer;
let camera;
let scene;
let clock;
let particles;
let modelGroup;
let activeIndex = 0;
let progress = 0;

if (!hasWebGL()) {
  fallback.hidden = false;
  loaderLabel.classList.add('is-hidden');
} else {
  init();
}

async function init() {
  clock = new THREE.Clock();
  scene = new THREE.Scene();
  scene.background = new THREE.Color(scenes[0].color);
  scene.fog = new THREE.Fog(scenes[0].fog[0], scenes[0].fog[1], scenes[0].fog[2]);

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    alpha: false,
    powerPreference: isMobile ? 'default' : 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.35 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 90);

  addLights();
  particles = createParticles(isMobile ? 520 : 1500);
  scene.add(particles);

  modelGroup = new THREE.Group();
  scene.add(modelGroup);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (usePost) {
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.42,
      0.6,
      0.18,
    );
    composer.addPass(bloom);
  }

  await loadModels();
  updateFromScroll();
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', updateFromScroll, { passive: true });
  loaderLabel.classList.add('is-hidden');
  animate();
}

function addLights() {
  const key = new THREE.DirectionalLight('#bcefff', 3.6);
  key.position.set(-4, 8, 5);
  scene.add(key);

  const rim = new THREE.PointLight('#2fb7ff', 42, 32, 1.6);
  rim.position.set(4, -1, -3);
  scene.add(rim);

  const deep = new THREE.HemisphereLight('#6fcfff', '#01040b', 1.6);
  scene.add(deep);
}

async function loadModels() {
  const gltfLoader = new GLTFLoader();
  const models = await Promise.all(scenes.map((item) => gltfLoader.loadAsync(item.model)));

  models.forEach((gltf, index) => {
    const root = gltf.scene;
    root.name = scenes[index].title;
    root.position.copy(scenes[index].modelPosition);
    root.scale.setScalar(scenes[index].modelScale);
    root.visible = index === 0;

    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
        child.material.envMapIntensity = 0.35;
      }
    });

    modelGroup.add(root);
  });
}

function createParticles(count) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const colorA = new THREE.Color('#8bdcff');
  const colorB = new THREE.Color('#1f6fff');

  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    positions[i3] = (Math.random() - 0.5) * 34;
    positions[i3 + 1] = (Math.random() - 0.5) * 22;
    positions[i3 + 2] = (Math.random() - 0.5) * 30;

    const color = colorA.clone().lerp(colorB, Math.random());
    colors[i3] = color.r;
    colors[i3 + 1] = color.g;
    colors[i3 + 2] = color.b;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: isMobile ? 0.035 : 0.026,
    vertexColors: true,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });

  return new THREE.Points(geometry, material);
}

function updateFromScroll() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  progress = window.scrollY / maxScroll;
  const sceneProgress = progress * (scenes.length - 1);
  activeIndex = Math.min(scenes.length - 1, Math.round(sceneProgress));

  modelGroup?.children.forEach((child, index) => {
    child.visible = Math.abs(index - sceneProgress) < 0.76;
  });
}

function animate() {
  const elapsed = clock.getElapsedTime();
  const sceneProgress = progress * (scenes.length - 1);
  const baseIndex = Math.min(scenes.length - 1, Math.floor(sceneProgress));
  const nextIndex = Math.min(scenes.length - 1, baseIndex + 1);
  const local = THREE.MathUtils.smoothstep(sceneProgress - baseIndex, 0, 1);
  const current = scenes[baseIndex];
  const next = scenes[nextIndex];

  camera.position.lerpVectors(current.camera, next.camera, local);
  const target = current.lookAt.clone().lerp(next.lookAt, local);
  camera.lookAt(target);

  scene.background.lerpColors(new THREE.Color(current.color), new THREE.Color(next.color), local);
  scene.fog.color.copy(scene.background);
  scene.fog.near = THREE.MathUtils.lerp(current.fog[1], next.fog[1], local);
  scene.fog.far = THREE.MathUtils.lerp(current.fog[2], next.fog[2], local);

  modelGroup.children.forEach((child, index) => {
    const distance = Math.abs(index - sceneProgress);
    const opacity = THREE.MathUtils.clamp(1 - distance * 1.2, 0, 1);
    child.rotation.y = elapsed * 0.08 + index * 0.2;
    child.position.y = scenes[index].modelPosition.y + Math.sin(elapsed * 0.55 + index) * 0.08;
    child.traverse((part) => {
      if (part.isMesh && part.material) {
        part.material.transparent = opacity < 0.98;
        part.material.opacity = opacity;
      }
    });
  });

  particles.rotation.y = elapsed * 0.018 + progress * 1.7;
  particles.position.y = -progress * 4;

  composer.render();

  if (!prefersReducedMotion) {
    requestAnimationFrame(animate);
  }
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.35 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
}

function hasWebGL() {
  try {
    const test = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (test.getContext('webgl') || test.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}
