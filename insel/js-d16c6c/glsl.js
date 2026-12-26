// Gemeinsamer Shader-Code: Himmel, Nebel, Schatten, Licht. Jedes Material hängt diese Bausteine davor.
export const NPL = 8, NBEND = 6;

export const HEAD = /* glsl */`
uniform float uTime, uPass, uFrame, uView; uniform vec3 uCam; uniform vec2 uRes;
uniform vec3 uSunL, uSunC, uAmbT, uAmbH, uAmbG;
uniform vec3 uSkyZ, uSkyM, uSkyH, uGlowC, uGlowD; uniform vec2 uSkyK;
uniform vec4 uFog; uniform vec3 uFogC;
uniform mat4 uShM0, uShM1; uniform vec4 uShP;
uniform vec4 uFlP, uFlC, uFlK; uniform vec3 uFlD;
uniform sampler2D uWorld, uNoise; uniform float uMap;
float sat(float x){ return clamp(x, 0., 1.); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec2 mapUv(vec2 xz){ return (xz + uMap*.5)/uMap + .5/512.; }
`;

// Himmel ohne Wolken, auch für Nebel, Spiegelung und Umgebungslicht
export const SKY = /* glsl */`
vec3 skyCol(vec3 d){ float h = max(d.y, 0.); vec3 c = mix(uSkyH, uSkyM, 1.-exp(-h*uSkyK.x)); c = mix(c, uSkyZ, 1.-exp(-h*uSkyK.y));
  float s = max(dot(d, uGlowD), 0.); c += uGlowC*(pow(s, 5.)*.22 + pow(s, 40.)*.55)*exp(-h*2.2); return c; }
vec3 fogCol(vec3 d){ return skyCol(normalize(vec3(d.x, abs(d.y)*.35 + .015, d.z)))*uFogC; }
float fogT(vec3 d, float L){ float k = uFog.y, a = uFog.x*exp(-max(uCam.y - uFog.z, -6.)*k), y = d.y*L*k; float t = abs(y) > 1e-3 ? (1.-exp(-y))/(d.y*k) : L; return exp(-(a*t + uFog.w*L)); }
vec3 foggy(vec3 c, vec3 P){ vec3 q = P - uCam; float L = length(q); vec3 d = q/max(L, 1e-4); float T = fogT(d, L); return c*T + fogCol(d)*(1.-T); }
`;

export const SHADOW = /* glsl */`
uniform highp sampler2DShadow uShT;
float shTap(vec2 u, float z){ return texture(uShT, vec3(u, z)); }
float sunShadow(vec3 P, vec3 n, float bias){ vec4 q = uShM0*vec4(P + n*uShP.x*bias, 1.); float tile = 0., tx = uShP.z; vec3 s = q.xyz; float fade = 1.;
  if(any(greaterThan(abs(s.xy - .5), vec2(.485))) || s.z > 1.){ s = (uShM1*vec4(P + n*uShP.y*bias, 1.)).xyz; tile = 1.; vec2 e = abs(s.xy - .5); fade = 1. - smoothstep(.40, .49, max(e.x, e.y)); if(fade <= 0. || s.z > 1.) return -1.; }
  float a = ign(gl_FragCoord.xy + uFrame*5.588238)*6.2832, r = tx*(tile > .5 ? 1.3 : 2.1), o = 0.; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a));
  for(int i = 0; i < SHN; i++){ float f = (float(i) + .5)/float(SHN); float t = float(i)*2.39996; vec2 d = m*vec2(cos(t), sin(t))*sqrt(f)*r; vec2 u = clamp(s.xy + d, vec2(.002), vec2(.998)); o += shTap(vec2((u.x + tile)*.5, u.y), s.z); }
  o /= float(SHN); return tile > .5 ? mix(-1., o, fade)*step(.001, fade) + (fade < 1. ? 0. : 0.) : o; }
`;

export const LIGHT = /* glsl */`
uniform vec4 uPL[${NPL}]; uniform vec3 uPC[${NPL}];
float D_(float a, float h){ float d = (h*a - h)*h + 1.; return a/(3.1416*d*d); }
float Vs(float a, float v, float l){ return .5/(mix(2.*l*v, l + v, a) + 1e-4); }
vec3 brdf(vec3 n, vec3 v, vec3 l, vec3 dif, vec3 F0, float r){ vec3 h = normalize(v + l); float nl = sat(dot(n, l)), nh = sat(dot(n, h)), nv = abs(dot(n, v)) + 1e-3, vh = sat(dot(v, h)); float a = max(r*r, .012); a *= a; vec3 F = F0 + (1.-F0)*pow(1.-vh, 5.); return (dif*.3183*(1.-F) + F*min(D_(a, nh)*Vs(sqrt(a), nv, nl), 24.))*nl; }
vec2 envB(float r, float nv){ vec4 c0 = vec4(-1., -.0275, -.572, .022), c1 = vec4(1., .0425, 1.04, -.04), q = r*c0 + c1; float a = min(q.x*q.x, exp2(-9.28*nv))*q.x + q.y; return vec2(-1.04, 1.04)*a + q.zw; }
vec3 flash(vec3 P, vec3 N, vec3 V, vec3 dif, vec3 F0, float r, float tr){ if(uFlK.z < .001) return vec3(0.);
#ifdef VIEW
 // Hände und Dinge liegen hinter der Lampe: nur das Streulicht vom Boden vor den Füßen
 { vec3 l = normalize(uFlD*.55 + vec3(0., -.62, 0.)); return uFlC.rgb*uFlK.z*dif*(.0022 + .0052*sat(dot(N, l)*.6 + .4)); }
#endif
 vec3 q = uFlP.xyz - P; float d2 = dot(q, q), d = sqrt(d2); vec3 l = q/d; float c = dot(-l, uFlD); if(c < uFlK.y) return vec3(0.); float s = sat((c - uFlK.y)/(uFlK.x - uFlK.y)); float ring = 1. + .16*cos(acos(min(c, 1.))*62.); vec3 E = uFlC.rgb*uFlK.z*(s*s*(.35 + .65*s)*ring)/(d2*.55 + 5.5); return E*(brdf(N, V, l, dif, F0, r) + dif*.3183*tr*sat(dot(-N, l))); }
// a Farbe, n Normale, r Rauheit, m Metall, ao Verdeckung, tr Durchscheinen (Blätter)
vec3 lit(vec3 P, vec3 n, vec3 a, float r, float m, float ao, float tr, float bias){
  vec3 V = normalize(uCam - P), F0 = mix(vec3(.04), a, m), dif = a*(1.-m); vec4 w = texture(uWorld, mapUv(P.xz)); float kr = w.r*uShP.w; float sk = ao*(1.-kr*.54);
  float up = n.y*.5 + .5; vec3 amb = mix(uAmbG, mix(uAmbH, uAmbT, sat(n.y*1.2)), smoothstep(0., .62, up))*sk; float nv = abs(dot(n, V)) + 1e-3; vec3 R = reflect(-V, n); vec2 e = envB(r, nv); vec3 sp = mix(uAmbG*.6, skyCol(vec3(R.x, max(R.y, .02), R.z)), smoothstep(-.35, .3, R.y))*sk*sk;
  vec3 c = dif*amb + sp*(F0*e.x + e.y)*mix(1., .55, r);
  float s = sunShadow(P, n, bias); float far = 1.-kr*.8; s = s < -.5 ? far : s < 0. ? mix(far, 1., s + 1.) : s; 
  if(s > .002){ c += uSunC*s*brdf(n, V, uSunL, dif, F0, r); if(tr > 0.){ float b = sat(dot(-n, uSunL)), f = pow(sat(dot(-V, uSunL)), 4.); c += uSunC*s*dif*vec3(1.05, 1.1, .5)*tr*(b*.3 + f*.55); } }
  for(int i = 0; i < ${NPL}; i++){ float R0 = uPL[i].w; if(R0 <= 0.) continue; vec3 q = uPL[i].xyz - P; float d2 = dot(q, q); if(d2 > R0*R0) continue; float f = 1.-d2/(R0*R0); vec3 l = q/sqrt(d2 + 1e-4); c += uPC[i]*(f*f/(d2 + .35))*(brdf(n, V, l, dif, F0, r) + dif*.3183*(.12 + tr*.5*sat(dot(-n, l)))); }
  return c + flash(P, n, V, dif, F0, r, tr); }
`;

// Normale aus der Bilddrehung, ohne gespeicherte Tangenten
export const NMAP = /* glsl */`
vec3 bump(vec3 N, vec3 P, vec2 uv, vec2 t){ vec3 q1 = dFdx(P), q2 = dFdy(P); vec2 u1 = dFdx(uv), u2 = dFdy(uv); vec3 a = cross(q2, N), b = cross(N, q1); vec3 T = a*u1.x + b*u2.x, B = a*u1.y + b*u2.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); return normalize(T*(t.x*k) + B*(t.y*k) + N*sqrt(max(1. - dot(t, t), .05))); }
vec3 unoct(vec2 e){ vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); float t = max(-v.z, 0.); v.xy += vec2(v.x >= 0. ? -t : t, v.y >= 0. ? -t : t); return normalize(v); }
`;

export const VPROJ = /* glsl */`
void proj(vec3 wp){ gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.); }
// Dinge in der Hand: eigener Blickwinkel (uVF), damit sie bei jedem Sichtfeld gleich aussehen, und immer vor der Welt
uniform float uVF;
void nah(){ vec2 j = projectionMatrix[2].xy; float w = gl_Position.w; gl_Position.xy = (gl_Position.xy + j*w)*uVF - j*w; gl_Position.z = mix(-w, gl_Position.z, .02); }
`;
// Wind und Wegdrücken durch Figuren
export const WIND = /* glsl */`
uniform vec4 uBend[${NBEND}]; uniform vec3 uWind;
vec3 windy(vec3 p, vec3 o, float k, float fl, float ph){ float t = uTime; float g = sin(dot(o.xz, vec2(.045, .038)) - t*1.1)*.5 + .5; float a = uWind.z*(.35 + .95*g*g); vec2 s = uWind.xy*a*(k + sin(t*1.7 + ph*6.3 + o.x*.3)*k*.38); p.xz += s; p.y -= dot(s, s)*.16; p += vec3(sin(t*5.1 + ph*31. + p.x*1.7), sin(t*6.3 + ph*17. + p.z*1.9)*.7, cos(t*4.7 + ph*23.))*fl*a*.05; return p; }
vec3 bend(vec3 p, vec3 o, float k){ for(int i = 0; i < ${NBEND}; i++){ float R = uBend[i].w; if(R <= 0.) continue; vec2 d = o.xz - uBend[i].xz; float l = length(d); if(l < R && abs(o.y - uBend[i].y) < 2.2){ float f = 1.-l/R; f *= f; p.xz += d/max(l, .05)*f*k*1.15; p.y -= f*k*.72; } } return p; }
`;
export const FOUT = /* glsl */`layout(location = 0) out vec4 oC;
`;
