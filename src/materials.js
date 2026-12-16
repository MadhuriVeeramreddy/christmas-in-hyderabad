import * as THREE from 'three';

/** Every solid voxel surface in the game shares this one lit material. */
export const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });

/** Shared by all glowing voxels. `intensity` rises at night; twinkling bulbs pulse on their own phase. */
export const glowUniforms = { time: { value: 0 }, intensity: { value: 1 } };

export const glowMat = new THREE.ShaderMaterial({
  uniforms: glowUniforms,
  vertexShader: /* glsl */ `
    attribute float phase;
    attribute float twinkle;
    uniform float time;
    uniform float intensity;
    varying vec3 vColor;
    void main() {
      float wave = 0.5 + 0.5 * sin(time * (1.3 + phase * 2.2) + phase * 40.0);
      float tw = mix(1.0, 0.35 + 0.65 * wave * wave, twinkle);
      vColor = color * intensity * tw;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    void main() { gl_FragColor = vec4(vColor, 1.0); }`,
  vertexColors: true,
});

/** Translucent tint for the placement preview. */
export const ghostMat = new THREE.MeshBasicMaterial({ color: 0x6cff9a, transparent: true, opacity: 0.45, depthWrite: false });
export const GHOST_OK = new THREE.Color(0x6cff9a);
export const GHOST_BAD = new THREE.Color(0xff5a5a);

/** Landmarks are floodlit after dark: their own colour, warmed, added as emission. */
export const flood = { value: 0 };
export const litMat = solidMat.clone();
litMat.onBeforeCompile = (shader) => {
  shader.uniforms.flood = flood;
  shader.fragmentShader = 'uniform float flood;\n' + shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * vec3(1.0, 0.82, 0.55) * flood;',
  );
};
