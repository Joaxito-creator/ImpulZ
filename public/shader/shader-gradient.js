/* IMPULZ - fondo animado "water plane" en WebGL puro (sin librerías, sin Internet).
   Reproduce el ShaderGradient de la landing (type="waterPlane", uSpeed 0.2, uStrength 3.4, colores #073B4C / #087E8B / #0B2D39)
   y mantiene la misma API del ShaderBackground.jsx original:
     window.mountShaderGradient(elemento)    window.unmountShaderGradient()
   Extras: cambia de colores con suavidad entre tema oscuro y claro (lee html[data-theme], o window.setShaderTheme('dark'|'light')),
   la luz responde al puntero, baja la resolución sola si el equipo va justo, se detiene en pestañas ocultas y
   respeta "Reducir animaciones" (dibuja un solo cuadro fijo). Sin WebGL queda un degradado CSS.
   window.setShaderScroll(y / 900): el agua se desplaza con el scroll de la página (la landing lo llama en cada cuadro). */
(function () {
  'use strict';
  const root = document.documentElement;

  /* ---------- Colores por tema ---------- */
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const THEMES = {
    // Oscuro: los tres colores del ShaderBackground.jsx; el dorado de la marca solo asoma en las crestas
    dark:  { c1: hex('#073B4C'), c2: hex('#087E8B'), c3: hex('#0B2D39'), accent: hex('#F4B942'), spec: hex('#3FD6CC'), specK: 0.44, accentK: 0.20, vig: 0.62, lift: 0.0 },
    // Claro: los mismos tonos, aclarados hacia el agua de día
    light: { c1: hex('#E2F6F4'), c2: hex('#63CBC6'), c3: hex('#A6DDDD'), accent: hex('#FFD67E'), spec: hex('#35BDB8'), specK: 0.42, accentK: 0.22, vig: 0.94, lift: 1.0 }
  };
  const FLAT = { dark: '#0B2D39', light: '#E2F6F4' };

  /* ---------- Shaders ---------- */
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uStrength; uniform float uScroll;
uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uAccent; uniform vec3 uSpec;
uniform float uGlow; uniform float uSpecK; uniform float uAccentK; uniform float uVig; uniform float uLift;

vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
// Altura del agua: ondas anchas y lentas (pocas crestas grandes, sin ruido fino)
float water(vec2 p,float t){
  return snoise(vec3(p,t));
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float asp=uRes.x/uRes.y;
  vec2 p=(uv-.5)*vec2(asp,1.)*1.0;                 // escala grande: pocas formas por pantalla
  p.y-=uScroll;                                    // el agua sube con la página, más despacio que el contenido
  float a=-.62; p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
  p.x*=.8;
  float t=uTime*.35;
  vec2 q=vec2(sin(p.y*1.7+t*1.1)+sin(p.y*.9-p.x*.7+t*.6),sin(p.x*1.5-t*.9)+sin(p.x*.8+p.y*.6+t*.5))*.5;
  vec2 pw=p+q*.3;                                  // deformación mínima: ondas limpias, sin remolinos (con senos: mucho más barato que ruido)
  float e=.03;
  float h=water(pw,t), hx=water(pw+vec2(e,0.),t), hy=water(pw+vec2(0.,e),t);
  float s=uStrength*.05;
  vec3 n=normalize(vec3(-(hx-h)/e*s,-(hy-h)/e*s,1.));
  // valle (c3) -> cuerpo (c1) -> cresta (c2): mezcla amplia y suave
  float k=smoothstep(-.5,.5,h);
  vec3 col=mix(uC3,uC1,smoothstep(.0,.55,k));
  col=mix(col,uC2,smoothstep(.45,1.,k));
  vec3 L=normalize(vec3(-.5,.6,.65));
  float diff=clamp(dot(n,L)*.5+.5,0.,1.);
  col*=mix(.92,1.08,diff);                         // sombreado muy sutil
  // luz que sigue al cursor: halo suave + realce de las ondas más cercanas (se apaga sola si no hay puntero)
  vec2 dv=(uv-uMouse)*vec2(asp,1.); float d2=dot(dv,dv);
  vec3 Lc=normalize(vec3(-dv,.42));
  float dl=pow(clamp(dot(n,Lc),0.,1.),6.);
  col+=uSpec*uSpecK*uGlow*(exp(-d2*9.)*.6+dl*exp(-d2*2.4)*.5);
  col=mix(col*uVig,col,1.);
  col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.*1.6;
  gl_FragColor=vec4(col,1.);
}`;

  let S = null; // estado de la instancia montada
  let pendingScroll = 0; // posición de la página (en 900 px) por si llega antes de montar el fondo

  function compile(gl, type, src) {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(sh); gl.deleteShader(sh); throw new Error(e); }
    return sh;
  }
  const readTheme = () => (root.dataset.theme === 'light' ? 'light' : 'dark');
  const copy = (t) => ({ c1: t.c1.slice(), c2: t.c2.slice(), c3: t.c3.slice(), accent: t.accent.slice(), spec: t.spec.slice(), specK: t.specK, accentK: t.accentK, vig: t.vig, lift: t.lift });
  const lerpTo = (cur, tgt, k) => {
    ['c1', 'c2', 'c3', 'accent', 'spec'].forEach((n) => { for (let i = 0; i < 3; i++) cur[n][i] += (tgt[n][i] - cur[n][i]) * k; });
    ['specK', 'accentK', 'vig', 'lift'].forEach((n) => { cur[n] += (tgt[n] - cur[n]) * k; });
  };
  const settled = (cur, tgt) => ['c1', 'c2', 'c3', 'accent', 'spec'].every((n) => cur[n].every((v, i) => Math.abs(v - tgt[n][i]) < 0.002)) &&
    ['specK', 'accentK', 'vig', 'lift'].every((n) => Math.abs(cur[n] - tgt[n]) < 0.002);
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'reduced';

  function mount(el, opts) {
    if (!el) return;
    unmount();
    opts = Object.assign({ speed: 0.2, strength: 3.4, pixelDensity: 1 }, opts || {});
    const theme = opts.theme || readTheme();
    el.style.background = FLAT[theme]; // color plano mientras carga y si no hay WebGL

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .9s ease';
    let gl = null;
    try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'default' }) || canvas.getContext('experimental-webgl'); } catch (e) { gl = null; }
    if (!gl) { el.dataset.shader = 'fallback'; return; }

    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { el.dataset.shader = 'fallback'; return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // un triángulo que cubre la pantalla
    const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uRes', 'uTime', 'uMouse', 'uStrength', 'uScroll', 'uC1', 'uC2', 'uC3', 'uAccent', 'uSpec', 'uGlow', 'uSpecK', 'uAccentK', 'uVig', 'uLift'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

    el.appendChild(canvas);
    el.dataset.shader = 'webgl';
    const small = matchMedia('(max-width:760px)').matches;
    S = {
      el, canvas, gl, prog, buf, opts, U,
      cur: copy(THEMES[theme]), tgt: copy(THEMES[theme]),
      quality: small ? 0.4 : 0.55,           // fracción de la resolución real: el agua es suave, no hace falta más
      mouse: [0.5, 0.5], mouseT: [0.5, 0.5], glow: 0, glowT: 0, scroll: pendingScroll, drawnScroll: pendingScroll,
      t0: performance.now(), raf: 0, last: 0, slow: 0, frames: 0, lastDraw: 0, running: false, lost: false
    };

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, opts.pixelDensity) * S.quality;
      const w = Math.max(2, Math.round(el.clientWidth * dpr)), h = Math.max(2, Math.round(el.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    };
    S.size = size;

    const draw = (now) => {
      if (!S || S.lost) return;
      const c = S.cur;
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform1f(U.uTime, calm() ? 7.0 : ((now - S.t0) / 1000) * opts.speed + 7.0);
      gl.uniform2f(U.uMouse, S.mouse[0], S.mouse[1]); gl.uniform1f(U.uGlow, S.glow);
      gl.uniform1f(U.uStrength, opts.strength);
      gl.uniform1f(U.uScroll, calm() ? 0 : S.scroll * 0.3); S.drawnScroll = S.scroll;
      gl.uniform3fv(U.uC1, c.c1); gl.uniform3fv(U.uC2, c.c2); gl.uniform3fv(U.uC3, c.c3);
      gl.uniform3fv(U.uAccent, c.accent); gl.uniform3fv(U.uSpec, c.spec);
      gl.uniform1f(U.uSpecK, c.specK); gl.uniform1f(U.uAccentK, c.accentK); gl.uniform1f(U.uVig, c.vig); gl.uniform1f(U.uLift, c.lift);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    S.draw = draw;

    const frame = (now) => {
      if (!S) return;
      S.raf = 0;
      const dt = Math.min(0.1, (now - (S.last || now)) / 1000); S.last = now;
      const animating = !calm();
      // transición de colores entre temas (~0.7 s)
      const moving = !settled(S.cur, S.tgt);
      if (moving) lerpTo(S.cur, S.tgt, 1 - Math.exp(-dt * 5));
      // la luz sigue al puntero con inercia
      const dx = S.mouseT[0] - S.mouse[0], dy = S.mouseT[1] - S.mouse[1];
      const dg = S.glowT - S.glow;
      const mm = Math.abs(dx) + Math.abs(dy) > 0.0005 || Math.abs(dg) > 0.004;
      if (mm) { const k = 1 - Math.exp(-dt * 2.6); S.mouse[0] += dx * k; S.mouse[1] += dy * k; S.glow += dg * (1 - Math.exp(-dt * 3)); }
      const sc = Math.abs(S.scroll - S.drawnScroll) > 0.0005;
      // el agua es lenta: 30 cuadros por segundo se ven igual y cuestan la mitad; con scroll, puntero o cambio de tema se dibuja a pleno ritmo
      if (moving || mm || sc || (animating && now - S.lastDraw >= 30)) { S.lastDraw = now; draw(now); }
      // calidad adaptable: si los cuadros tardan, baja la resolución (nunca por debajo de 0.3)
      if (animating && dt > 0.03) S.slow++; else S.slow = Math.max(0, S.slow - 1);
      if (S.slow > 40 && S.quality > 0.3) { S.quality = Math.max(0.3, S.quality - 0.08); S.slow = 0; size(); }
      if (animating || moving || mm || sc) S.raf = requestAnimationFrame(frame); else S.running = false;
    };
    const kick = () => { if (!S || S.running || document.hidden || S.lost) return; S.running = true; S.last = 0; S.raf = requestAnimationFrame(frame); };
    S.kick = kick;

    // eventos
    S.on = [];
    const on = (t, ty, fn, o) => { t.addEventListener(ty, fn, o); S.on.push([t, ty, fn, o]); };
    on(window, 'resize', () => { size(); draw(performance.now()); });
    on(window, 'pointermove', (e) => { if (e.pointerType === 'touch' || calm()) return; if (S.glowT === 0 && S.glow < 0.05) S.mouse = [e.clientX / innerWidth, 1 - e.clientY / innerHeight]; S.glowT = 1; S.mouseT = [e.clientX / innerWidth, 1 - e.clientY / innerHeight]; kick(); }, { passive: true });
    on(document.documentElement, 'mouseleave', () => { S.glowT = 0; kick(); });
    on(document, 'visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(S.raf); S.raf = 0; S.running = false; } else kick(); });
    on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); S.lost = true; cancelAnimationFrame(S.raf); S.running = false; });
    on(canvas, 'webglcontextrestored', () => { mount(el, opts); });
    // tema y "reducir animaciones" cambian desde fuera (atributos de <html>)
    S.mo = new MutationObserver(() => { S.tgt = copy(THEMES[readTheme()]); el.style.background = FLAT[readTheme()]; kick(); });
    S.mo.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-motion'] });

    size(); draw(performance.now());
    requestAnimationFrame(() => { canvas.style.opacity = '1'; });
    kick();
  }

  function unmount() {
    if (!S) return;
    cancelAnimationFrame(S.raf);
    S.on.forEach(([t, ty, fn, o]) => t.removeEventListener(ty, fn, o));
    if (S.mo) S.mo.disconnect();
    try { const x = S.gl.getExtension('WEBGL_lose_context'); S.gl.deleteProgram(S.prog); S.gl.deleteBuffer(S.buf); if (x) x.loseContext(); } catch (e) { /* ya liberado */ }
    if (S.canvas.parentNode) S.canvas.parentNode.removeChild(S.canvas);
    S = null;
  }

  window.mountShaderGradient = mount;
  window.unmountShaderGradient = unmount;
  window.setShaderScroll = (v) => { pendingScroll = v; if (S) { S.scroll = v; S.kick(); } };
  window.setShaderTheme = (name) => { if (!S || !THEMES[name]) return; S.tgt = copy(THEMES[name]); S.el.style.background = FLAT[name]; S.kick(); };
})();
