// A moon, as each place of the type moon is drawn round the globe.
vec3 sun() { float l = -2.0595 - turn * 6.2831853, h = .2618; return vec3(cos(h) * sin(l), sin(h), cos(h) * cos(l)); }
// It goes round with the day, but each day falls behind the sun by its share of a turn, so its phases come round. In the middle of its month it stands straight across from the sun, at its highest. At new moon it is lowest.
// DAYS is how long its month is. FAR and WIDE are how far it is and half as wide as it is, in parts of the world's radius.
vec3 way() { float full = (moon * DAYS - (DAYS - 1.) * .5) / DAYS * 6.2831853, l = -2.0595 - turn * 6.2831853 + 3.1415927 + full, h = .610 * cos(full); return vec3(cos(h) * sin(l), sin(h), cos(h) * cos(l)); }
// Its ground: bright highlands, dark seas and craters of three sizes, all worked out from where a spot is.
vec3 any_(vec3 p) { return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453); }
float craters(vec3 p, float many) {
  vec3 i = floor(p), f = p - i; float h = 0.;
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) {
    vec3 k = vec3(x, y, z), a = any_(i + k); if (a.x > many) continue;
    float wide = .22 + .30 * a.y, d = length(k + .25 + a * .5 - f) / wide;
    h += (smoothstep(1.35, 1., d) * smoothstep(.72, 1., d) * .5 - (1. - smoothstep(.5, .95, d)) * .6) * (.5 + .5 * a.z);
  }
  return h;
}
// Its height, and how much of it is dark sea. What is too small to be seen from here is left out.
float high(vec3 g, float fine) { return craters(g * 2.3 + 5., .45) + .55 * craters(g * 5.1 + 9., .6) * smoothstep(.16, .05, fine) + .3 * craters(g * 12. + 2., .7) * smoothstep(.07, .02, fine) + .35 * (fb(g * 6.) - .5); }
float seas(vec3 g) { return smoothstep(.46, .60, fb(g * 1.5 + 3.3)); }
// Its picture goes all the way round it, from pole to pole. The middle of it is the face that always looks at the world. Where it is see-through, it is plain ground, or the sea of another world. Its two sides are blended into each other where they meet.
vec3 one_(vec2 m, float level) { vec4 t = textureLod(pic, m, level); return t.rgb + (1. - t.a) * BARE; }
vec3 drawn_(vec2 m, float level) { return mix(one_(m, level), one_(vec2(1. - m.x, m.y), level), .5 * (1. - smoothstep(0., .02, min(fract(m.x), 1. - fract(m.x))))); }
vec4 sky(vec2 q, float over, float time) {
  const float far = FAR;
  vec3 m = way(), v = turned(m) * far;
  // It is solid. Only when the view goes in past it does it slip by: it grows a little and is gone.
  float past = over * smoothstep(1.9, 2.6, zoom), size = WIDE * (1. + .8 * past), shown = 1. - smoothstep(.35, 1., past);
  if (shown <= 0. || (v.z > 0.) != (over > .5)) return vec4(0.);
  vec2 d = (q - v.xy) / size;
  float r = length(d), aa = 1.6 / (R * size), glow = .20 * exp(-max(0., r - 1.) * 3.6) * (1. - over * .5);
  float solid = 1. - smoothstep(1. - aa, 1., r);
  if (r >= 1.) return vec4(.75, .78, .95, glow * shown * smoothstep(2.6, 1.6, r));
  vec3 n = vec3(d, sqrt(max(0., 1. - r * r))), g = unturned(n);
  // It turns once on itself for each time it goes round, so the same side always faces the world.
  vec3 f = -m, e = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, e);
  vec3 c;
  if (DRAWN) {
    vec2 at_ = vec2(atan(dot(g, e), dot(g, f)) / 6.2831853 + .5, .5 - asin(clamp(dot(g, u), -1., 1.)) / 3.1415927); float level = max(0., log2(float(textureSize(pic, 0).x) / (6.2831853 * R * size)));
    c = drawn_(at_, level);
    // Brighter ground is taken as higher, which gives the craters and ridges a little shade.
    float step_ = 1.5 * exp2(level) / float(textureSize(pic, 0).x), a = dot(c, vec3(.333)), x = dot(drawn_(at_ + vec2(step_, 0.), level), vec3(.333)) - a, y = dot(drawn_(at_ + vec2(0., -step_ * 2.), level), vec3(.333)) - a;
    vec3 east = normalize(cross(u, g) + vec3(1e-5)), north = cross(g, east); g = normalize(g - (east * x + north * y) * 1.2);
  } else if (SEA) c = BARE;
  else {
    vec3 p = vec3(dot(g, e), dot(g, u), dot(g, f));
    float fine = 1. / (R * size), a = high(p, fine), step_ = max(.012, fine * 1.5), dark = seas(p);
    // The slopes of the craters and ridges give it shade.
    vec3 slope = (vec3(high(p + vec3(step_, 0., 0.), fine), high(p + vec3(0., step_, 0.), fine), high(p + vec3(0., 0., step_), fine)) - a) / step_;
    slope -= p * dot(slope, p);
    c = mix(vec3(.66, .65, .63), vec3(.36, .36, .39), dark) * (.86 + .28 * fb(p * 9.)) + a * .07;
    g = normalize(g - (e * slope.x + u * slope.y + f * slope.z) * .10);
  }
  float light = smoothstep(-.06, .55, dot(g, sun()));
  vec3 lit = c * (vec3(.17, .19, .27) + (DRAWN || SEA ? vec3(1.24, 1.21, 1.16) : vec3(1.52, 1.47, 1.40)) * light);
  return vec4(lit, solid * shown);
}
