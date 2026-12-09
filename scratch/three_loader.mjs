export function resolve(specifier, context, nextResolve) {
  if (specifier === 'three') {
    return {
      format: 'module',
      shortCircuit: true,
      url: new URL('../vendor/three/build/three.module.js', import.meta.url).href,
    };
  }
  if (specifier.startsWith('three/addons/')) {
    const rel = specifier.slice('three/addons/'.length);
    return {
      format: 'module',
      shortCircuit: true,
      url: new URL(`../vendor/three/addons/${rel}`, import.meta.url).href,
    };
  }
  return nextResolve(specifier, context);
}

