// Morning mist, shared by every picture. One place gives way to the next where the mist is thinnest.
export const air = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float mist(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.3) * .29 + noise(p * 4.3 + 3.1) * .16; }
`;
