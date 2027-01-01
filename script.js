(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---------------- Content from projects.js ---------------- */
  const featured = PROJECTS.filter(p => p.featured);
  const techList = p => `<ul class="tech">${p.tech.map(t => `<li>${t}</li>`).join("")}</ul>`;

  $("#workSteps").innerHTML = featured.map(p => `
    <article class="step work-step${p.model ? " has-model" : ""}">
      <button class="shot" type="button" data-open="${p.id}" aria-label="View ${p.title}"><img src="${p.cover}" alt="" decoding="async"></button>
      <div>
        <p class="field">${p.field}</p>
        <h2>${p.title}</h2>
        <p>${p.short}</p>
        ${techList({ tech: p.tech.slice(0, 5) })}
        <button class="button" type="button" data-open="${p.id}">View project</button>
      </div>
    </article>`).join("");

  const groups = CATEGORIES.map(name => PROJECTS.filter(p => p.category === name));
  $("#cats").innerHTML = CATEGORIES.map((name, i) => `<button type="button" data-cat="${i}" aria-pressed="false">${name}</button>`).join("");
  $("#orbit").insertAdjacentHTML("beforeend", groups.map((list, g) => `<div class="cat"><h3>${CATEGORIES[g]}</h3>${list.map(p => `
    <button class="moon-card" type="button" data-open="${p.id}"${p.video ? " data-film" : ""}>
      ${p.video ? `<span class="reel"><video src="${p.video.preview}" poster="${p.cover}" muted loop playsinline preload="none"></video></span>` : `<img src="${p.cover}" alt="" decoding="async">`}<strong>${p.title}</strong><span>${p.field}</span>
    </button>`).join("")}</div>`).join(""));

  $("#pillars").innerHTML = NUMBERS.map(([name, n]) => `<li><strong>${n}</strong>${name}</li>`).join("");

  /* ---------------- Project dialog ---------------- */
  const dialog = $("#project");
  let current = 0;
  // Short event videos play only while they are on screen.
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const loops = new IntersectionObserver(list => list.forEach(e => e.isIntersecting && dialog.open ? e.target.play().catch(() => {}) : e.target.pause()), { threshold: .4 });
  function showProject(id, film = false) {
    current = PROJECTS.findIndex(p => p.id === id);
    const p = PROJECTS[current];
    $("#pBody").innerHTML = `
      <p class="field">${p.field}</p>
      <h2 id="pTitle">${p.title}</h2>
      ${p.video ? `<div class="film-full"><video src="${p.video.src}" poster="${p.cover}" controls playsinline preload="none"></video></div>` : `<img src="${p.cover}" alt="${p.title}">`}
      <p>${p.overview}</p>
      ${p.features.length ? `<h3>What it does</h3><ul class="feat">${p.features.map(f => `<li>${f}</li>`).join("")}</ul>` : ""}
      ${(p.events || []).map(e => `<section class="event"><h3>${e.title}</h3><p class="when">${e.when}</p><p>${e.text}</p><div class="shots">${e.media.map(([c, src, film]) => `<figure>${film
        ? `<video src="${film}" poster="${src}" aria-label="${c}" data-loop muted loop playsinline controls preload="none"></video>`
        : `<img src="${src}" alt="${c}" loading="lazy">`}<figcaption>${c}</figcaption></figure>`).join("")}</div></section>`).join("")}
      ${p.gallery.length ? `<h3>Gallery</h3><div class="gallery">${p.gallery.map(([c, src]) => `<figure><img src="${src}" alt="${c}" loading="lazy"><figcaption>${c}</figcaption></figure>`).join("")}</div>` : ""}
      ${p.tech.length ? `<h3>Built with</h3>${techList(p)}` : ""}`;
    if (!dialog.open) { dialog.showModal(); document.documentElement.style.overflow = "hidden"; }
    dialog.scrollTop = 0;
    loops.disconnect();
    if (!calm.matches) $$("#pBody [data-loop]").forEach(v => loops.observe(v));
    if (film) $("#pBody video").play().catch(() => {});
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-open]");
    if (b) showProject(b.dataset.open, "film" in b.dataset);
    if (e.target === dialog) dialog.close();
  });
  $("#pClose").onclick = () => dialog.close();
  $("#pNext").onclick = () => showProject(PROJECTS[(current + 1) % PROJECTS.length].id);
  dialog.addEventListener("close", () => { $$("#pBody video").forEach(v => v.pause()); document.documentElement.style.overflow = ""; });

  /* ---------------- Can this device fly? ---------------- */
  const root = document.documentElement;
  const plainSkills = () => {
    $("#skillList").innerHTML = SKILLS.map(([n, s]) => `<li><h3>${n}</h3><p>${s.join(", ")}</p></li>`).join("");
  };
  let renderer, fogRenderer;
  const canFly = window.THREE && !matchMedia("(prefers-reduced-motion: reduce)").matches && innerHeight >= 540;
  if (canFly) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas: $("#world"), antialias: true, powerPreference: "high-performance" });
      fogRenderer = new THREE.WebGLRenderer({ canvas: $("#smoke"), alpha: true, premultipliedAlpha: false });
    } catch (err) { renderer = null; }
  }
  if (!renderer || !fogRenderer) { plainSkills(); return; }

  root.classList.add("motion");
  $("#skillList").innerHTML = SKILLS.map(([n, s], i) =>
    `<li><button type="button" data-skill="${i}" aria-pressed="false">${n}</button><p><span>${s.join(", ")}</span></p></li>`).join("");

  /* ---------------- Scenes and scroll ---------------- */
  // z0 -> z1 is the stretch the camera flies while each section is pinned.
  const FLIGHT = {
    home: [0, -20], about: [-20, -56], work: [-56, -150], more: [-150, -165],
    skills: [-165, -173], numbers: [-173, -188], journey: [-188, -290], contact: [-290, -300]
  };
  const scenes = $$(".scene").map(el => ({
    id: el.id, el, steps: $$(".step", el), z: FLIGHT[el.id], q: 0, on: 0, top: 0, run: 1
  }));
  const S = Object.fromEntries(scenes.map(s => [s.id, s]));
  const tallQuery = matchMedia("(max-width: 760px), (max-aspect-ratio: 9/10)"); // same rule as style.css
  let tall = tallQuery.matches;
  let vw, vh, aspect, half; // half = half-height of view per unit of distance
  const FOV = 50;

  const small = Math.min(innerWidth, innerHeight) < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.4 : 1.6));
  fogRenderer.setPixelRatio(small ? .4 : .5);
  renderer.setClearColor(0x07060d, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 400);
  scene.add(camera);

  const NOISE = `
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){v+=a*noise(p);p=m*p*2.03+7.1;a*=.5;}return v;}`;
  const time = { value: 0 };
  const shader = (uniforms, vertexShader, fragmentShader, extra) => new THREE.ShaderMaterial(Object.assign({
    uniforms: Object.assign({ uT: time }, uniforms), vertexShader, fragmentShader, transparent: true, depthWrite: false
  }, extra));
  const UV = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const SCREEN = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.9999,1.);}`;

  /* Sky, horizon glow, and the spotlight that follows each project */
  const sky = shader({ uBeamX: { value: 0 }, uBeam: { value: 0 }, uAspect: { value: 1 } }, SCREEN, `
    varying vec2 vUv;uniform float uBeamX,uBeam,uAspect;
    void main(){
      vec2 p=vUv*2.-1.;
      vec3 c=mix(vec3(.082,.07,.13),vec3(.02,.018,.04),smoothstep(-.25,.75,p.y));
      c+=vec3(.15,.13,.2)*exp(-pow((p.y+.1)*3.2,2.))*exp(-p.x*p.x*1.4);
      float x=(p.x-uBeamX)*uAspect;float w=.14+(1.05-p.y)*.34;
      float b=smoothstep(w,w*.35,abs(x))*smoothstep(-1.2,1.1,p.y);
      c+=vec3(.34,.3,.42)*b*uBeam;
      gl_FragColor=vec4(c,1.);}`, { transparent: false, depthTest: false });
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sky);
  skyMesh.frustumCulled = false; skyMesh.renderOrder = -10; scene.add(skyMesh);

  /* Sea of clouds */
  const clouds = shader({ uShade: { value: 0 }, uLow: { value: 0 } }, `varying vec3 vW;varying float vD,vX,vY;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;
      vec4 v=viewMatrix*w;vD=-v.z;gl_Position=projectionMatrix*v;vX=gl_Position.x;vY=gl_Position.y;}`, NOISE + `
    varying vec3 vW;varying float vD,vX,vY;uniform float uT,uShade,uLow;
    void main(){
      vec2 p=vW.xz*vec2(.06,.085)+vec2(uT*.018,uT*.01);
      float w=fbm(p*.8+uT*.012);
      float n=fbm(p+w*1.7);
      float l=smoothstep(.24,.74,n);
      vec3 c=mix(vec3(.045,.038,.08),vec3(.92,.86,.95),pow(l,1.5));
      float side=exp(-pow(vW.x/(14.+vD*.55),2.));
      c*=.2+.62*side;
      float sx=vX/max(vD,.01);c*=1.-.72*abs(uShade)*smoothstep(-.25,.55,sx*sign(uShade));
      c*=1.-uLow*smoothstep(.02,-.3,vY/max(vD,.01));
      // Circuit traces with data running along them, lit up by a scan that rolls to the horizon
      vec2 q=vW.xz/vec2(3.2,5.);vec2 id=floor(q),f=fract(q);float aw=.008+vD*.0011;
      float lane=step(.35,hash(vec2(id.x,3.)));float tx=abs(f.x-.5),tz=abs(f.y-.5)*1.56;
      float run=smoothstep(aw,0.,tx)*lane;
      float link=smoothstep(aw,0.,tz)*step(.74,hash(id+5.))*step(.5,f.x);
      float pr=length(vec2(f.x-.5,(f.y-.5)*1.56));float pad=smoothstep(.02+aw,0.,abs(pr-.06))*step(.74,hash(id+5.));
      float h=hash(vec2(id.x,9.));float pulse=exp(-fract(vW.z*.022*(h>.5?1.:-1.)+uT*(.16+h*.2)+h*7.)*14.);
      float wave=exp(-pow((vD-mod(uT*20.,150.))*.13,2.));
      float glow=(run*(.16+pulse*1.5)+link*.2+pad*.55)*(1.+wave*2.2)+wave*.05;
      glow*=smoothstep(95.,30.,vD)*smoothstep(3.,10.,vD)*(1.-.6*l);
      glow*=1.-.7*abs(uShade)*smoothstep(-.25,.55,sx*sign(uShade));glow*=1.-.8*uLow*smoothstep(.02,-.3,vY/max(vD,.01));
      c+=mix(vec3(.5,.32,1.),vec3(.7,.9,1.),clamp(pulse*run+wave*.5,0.,1.))*glow;
      float a=smoothstep(150.,40.,vD)*smoothstep(1.,7.,vD)*(.55+.45*l);a=max(a,min(1.,glow));
      gl_FragColor=vec4(c,a);}`);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, 170), clouds);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -4.6; floor.renderOrder = -5; floor.frustumCulled = false; scene.add(floor);

  /* Stars that wrap around the camera forever */
  {
    const n = small ? 350 : 700, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(Math.random() - .5) * 150, Math.random() * 62 - 7, Math.random() * 140], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const m = shader({ uZ: { value: 0 }, uP: { value: renderer.getPixelRatio() } }, `
      uniform float uZ,uT,uP;varying float vA;
      void main(){vec3 p=position;float d=mod(p.z+uZ,140.);p.z=uZ-d;vec4 v=viewMatrix*vec4(p,1.);
        vA=(.35+.4*sin(uT*1.3+position.x*9.))*smoothstep(140.,90.,d)*smoothstep(1.,8.,d);
        gl_PointSize=uP*clamp(70./d,1.2,4.);gl_Position=projectionMatrix*v;}`, `
      varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.95,.91,.98,vA*smoothstep(.5,.05,d));}`,
      { blending: THREE.AdditiveBlending });
    const stars = new THREE.Points(g, m); stars.frustumCulled = false; stars.userData.m = m; scene.add(stars);
    scene.userData.stars = m;
  }

  /* Technologies floating past on both sides of the flight */
  const holos = [];
  function addHolos() {
    const L = (x, ...p) => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); };
    const C = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); };
    const ICONS = { // drawn in a 100 x 100 box
      code: x => { L(x, [30, 28], [8, 50], [30, 72]); L(x, [70, 28], [92, 50], [70, 72]); L(x, [58, 20], [42, 80]); },
      chip: x => { x.strokeRect(24, 24, 52, 52); x.strokeRect(38, 38, 24, 24); [34, 50, 66].forEach(k => { L(x, [k, 24], [k, 8]); L(x, [k, 76], [k, 92]); L(x, [24, k], [8, k]); L(x, [76, k], [92, k]); }); },
      net: x => { const a = [[14, 30], [14, 70]], b = [[50, 14], [50, 50], [50, 86]], c = [[86, 50]]; x.globalAlpha = .55; a.forEach(p => b.forEach(q => L(x, p, q))); b.forEach(p => c.forEach(q => L(x, p, q))); x.globalAlpha = 1; [...a, ...b, ...c].forEach(p => { C(x, p[0], p[1], 7); x.fill(); }); },
      eye: x => { x.beginPath(); x.moveTo(6, 50); x.quadraticCurveTo(50, 6, 94, 50); x.quadraticCurveTo(50, 94, 6, 50); x.stroke(); C(x, 50, 50, 17); C(x, 50, 50, 6); },
      box: x => { [[8, 8, 1, 1], [92, 8, -1, 1], [8, 92, 1, -1], [92, 92, -1, -1]].forEach(([a, b, s, t]) => L(x, [a + 22 * s, b], [a, b], [a, b + 22 * t])); C(x, 50, 38, 12); x.beginPath(); x.arc(50, 82, 25, Math.PI, 0); x.stroke(); },
      lens: x => { x.strokeRect(6, 26, 88, 50); C(x, 50, 51, 18); C(x, 50, 51, 8); C(x, 20, 40, 3); },
      data: x => { [20, 45, 70].forEach(y => { x.beginPath(); x.ellipse(50, y, 34, 10, 0, 0, y === 20 ? 7 : Math.PI); x.stroke(); }); L(x, [16, 20], [16, 70]); L(x, [84, 20], [84, 70]); },
      term: x => { x.strokeRect(6, 16, 88, 68); L(x, [22, 38], [36, 50], [22, 62]); L(x, [46, 64], [70, 64]); },
      wave: x => { [14, 28, 42].forEach(r => { x.beginPath(); x.arc(20, 50, r * 1.5, -.75, .75); x.stroke(); }); C(x, 20, 50, 6); },
      arm: x => { L(x, [14, 90], [54, 90]); L(x, [34, 88], [34, 66]); C(x, 34, 58, 8); L(x, [39, 51], [58, 26]); C(x, 64, 20, 8); L(x, [71, 24], [88, 42]); L(x, [80, 50], [88, 42], [96, 46]); },
      spark: x => { x.beginPath(); x.moveTo(50, 6); x.quadraticCurveTo(54, 46, 94, 50); x.quadraticCurveTo(54, 54, 50, 94); x.quadraticCurveTo(46, 54, 6, 50); x.quadraticCurveTo(46, 46, 50, 6); x.stroke(); }
    };
    const list = [["code", "Python"], ["net", "PyTorch"], ["eye", "OpenCV"], ["box", "YOLOv8"], ["chip", "Raspberry Pi"], ["lens", "RealSense"], ["data", "SQL"], ["spark", "Gemini API"], ["arm", "Robotics"], ["term", "Linux"], ["wave", "Sensors"], ["chip", "Arduino"], ["net", "Neural networks"], ["code", "JavaScript"]];
    const PERIOD = 112, maps = list.map(([icon, name]) => {
      const c = document.createElement("canvas"); c.width = 320; c.height = 300; const x = c.getContext("2d");
      x.translate(85, 24); x.scale(1.5, 1.5); x.strokeStyle = "#efe6ff"; x.fillStyle = "#b79be8"; x.lineWidth = 2.6; x.lineJoin = x.lineCap = "round"; x.shadowColor = "#9a6dff"; x.shadowBlur = 16; ICONS[icon](x);
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#f6f0ff"; x.font = '500 36px "Hanken Grotesk", sans-serif'; x.textAlign = "center"; x.fillText(name, 160, 246);
      const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; return t;
    });
    for (let i = 0; i < 28; i++) {
      const m = new THREE.SpriteMaterial({ map: maps[i % maps.length], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), s = new THREE.Sprite(m);
      const side = i % 2 ? 1 : -1, r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, r2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
      s.userData = { x: side * (9 + r * 17), y: -.5 + r2 * 12, z: i / 28 * PERIOD, ph: i * 1.7 }; s.scale.set(4, 3.75, 1).multiplyScalar(.85 + r * .6); s.renderOrder = -2; scene.add(s); holos.push(s);
    }
    holos.period = PERIOD;
  }

  /* Name made of light */
  const NAME_Z = -22;
  const nameMat = shader({
    uMix: { value: 0 }, uScatter: { value: 1 }, uA: { value: 0 }, uP: { value: renderer.getPixelRatio() },
    uS1: { value: new THREE.Vector2() }, uS2: { value: new THREE.Vector2() }
  }, `
    attribute vec3 aTo,aRnd;uniform float uMix,uScatter,uT,uP,uA;uniform vec2 uS1,uS2;varying float vA;
    void main(){
      float m=smoothstep(aRnd.z*.35,.65+aRnd.z*.35,uMix);
      vec3 a=vec3(position.xy*uS1.x,0.);a.y+=uS1.y;
      vec3 b=vec3(aTo.xy*uS2.x,0.);b.y+=uS2.y;
      vec3 p=mix(a,b,m);
      float s=max(uScatter,sin(m*3.14159)*.35);
      vec3 r=(aRnd-.5)*vec3(1.3,1.6,2.);
      p+=s*(r*uS1.x*.8+vec3(sin(uT+aRnd.x*40.),cos(uT*.8+aRnd.y*40.),0.)*.8);
      p.xy+=.035*vec2(sin(uT*1.6+aRnd.x*60.),cos(uT*1.4+aRnd.y*60.));
      vec4 v=modelViewMatrix*vec4(p,1.);
      vA=uA*(.8+.3*sin(uT*2.+aRnd.z*50.));
      gl_PointSize=uP*(1.3+aRnd.x*aRnd.x*2.6)*clamp(22./-v.z,.5,5.);
      gl_Position=projectionMatrix*v;}`, `
    varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.96,.89,vA*smoothstep(.5,.15,d));}`,
    { blending: THREE.AdditiveBlending });
  let nameReady = false;
  function textPoints(text, n) {
    const c = document.createElement("canvas"); c.width = 1100; c.height = 300;
    const x = c.getContext("2d", { willReadFrequently: true });
    let size = 290; const font = s => `900 ${s}px "Hanken Grotesk", "Arial Black", sans-serif`;
    x.font = font(size); size *= Math.min(1, 1060 / x.measureText(text).width); x.font = font(size);
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText(text, 550, 150);
    const w = x.measureText(text).width, d = x.getImageData(0, 0, 1100, 300).data, hits = [];
    for (let j = 0; j < 300; j += 2) for (let i = 0; i < 1100; i += 2) if (d[(j * 1100 + i) * 4 + 3] > 128) hits.push(i, j);
    const out = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const h = Math.floor(Math.random() * hits.length / 2) * 2;
      out.set([(hits[h] - 550 + Math.random() * 2) / w, -(hits[h + 1] - 150 + Math.random() * 2) / w, 0], k * 3);
    }
    return out;
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  Promise.race([document.fonts.load('900 200px "Hanken Grotesk"', "MARIA"), wait(1800)]).catch(() => {}).then(() => {
    const n = small ? 9000 : 21000, g = new THREE.BufferGeometry(), rnd = new Float32Array(n * 3).map(Math.random);
    g.setAttribute("position", new THREE.BufferAttribute(textPoints("PORTFOLIO", n), 3));
    g.setAttribute("aTo", new THREE.BufferAttribute(textPoints("MARIA", n), 3));
    g.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 3));
    const pts = new THREE.Points(g, nameMat); pts.position.z = NAME_Z; pts.frustumCulled = false; scene.add(pts);
    nameReady = true;
  });

  /* Glowing outlines: the ring and the gates share one shader */
  const glow = (w, h, round, radius, size) => {
    const m = shader({ uI: { value: 0 }, uB: { value: new THREE.Vector2(w, h) }, uR: { value: radius }, uSz: { value: size }, uRound: { value: round } }, UV, NOISE + `
      varying vec2 vUv;uniform float uI,uR,uSz,uRound,uT;uniform vec2 uB;
      void main(){
        vec2 p=(vUv-.5)*uSz;vec2 q=abs(p)-uB+uR;
        float d=abs(length(max(q,0.))+min(max(q.x,q.y),0.)-uR);
        float a=atan(p.y,p.x);
        float v=mix(1.,.35+.65*pow(.5+.5*sin(a*2.+uT*.35),1.5),uRound);
        float g=exp(-d*16.)*1.5+exp(-d*2.2)*.3+exp(-d*.6)*.08;
        float sp=step(.988,hash(floor(p*9.)))*exp(-d*1.1)*(.5+.5*sin(uT*3.+hash(floor(p*9.)+3.)*40.))*uRound;
        float edge=smoothstep(uSz*.5,uSz*.38,max(abs(p.x),abs(p.y)));
        vec3 c=mix(vec3(.72,.58,1.),vec3(1.,.95,.84),clamp(g,0.,1.));
        gl_FragColor=vec4(c,(g*v+sp)*uI*edge);}`, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); scene.add(mesh); return mesh;
  };
  const ring = glow(8, 8, 1, 8, 30); ring.position.set(0, 0, -55);
  const gates = [.9, 1.9, 2.9, 3.9].map(k => { const g = glow(3.5, 5.2, 0, .04, 24); g.position.z = lerp(-188, -290, k / 4); return g; });

  /* Skills constellation */
  const dot = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff"); g.addColorStop(.18, "rgba(255,246,226,.95)"); g.addColorStop(.4, "rgba(183,155,232,.3)"); g.addColorStop(1, "rgba(183,155,232,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  // Neural network: each skill group is a layer, each skill a neuron, signals run forward between layers.
  const GAP = 8.5, net = new THREE.Group(), cosmos = new THREE.Group(); cosmos.add(net); scene.add(cosmos); cosmos.position.z = -203;
  const clusters = [], neuron = (ci, i) => {
    const n = SKILLS[ci][1].length;
    return new THREE.Vector3(ci * GAP, ((n - 1) / 2 - i) * 1.8, Math.sin(i * 2.4 + ci) * 1.1);
  };
  const wires = (() => {
    const pos = [], info = [];
    for (let c = 0; c < SKILLS.length - 1; c++) SKILLS[c][1].forEach((_, i) => SKILLS[c + 1][1].forEach((_, j) => {
      const a = neuron(c, i), b = neuron(c + 1, j), r = Math.random();
      for (let k = 0; k < 12; k++) for (const e of [k / 12, (k + 1) / 12]) { const p = a.clone().lerp(b, e); pos.push(p.x, p.y, p.z); info.push(c, e, r); }
    }));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aI", new THREE.Float32BufferAttribute(info, 3));
    const m = shader({ uK: { value: 0 }, uA: { value: 0 } }, `attribute vec3 aI;varying vec3 vI;void main(){vI=aI;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `
      varying vec3 vI;uniform float uK,uA,uT;
      void main(){float x=vI.x+vI.y-uK;float near=exp(-pow(x-.1,2.)*.9);
        float h=fract(uT*.32+vI.z*7.);float d=abs(vI.y-h);float s=exp(-d*16.)*step(.55,vI.z);
        gl_FragColor=vec4(mix(vec3(.62,.48,.95),vec3(1.,.95,.84),s),(.1*(.4+vI.z)+s*.95)*near*uA);}`, { blending: THREE.AdditiveBlending });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; net.add(l); return m;
  })();
  const addLabels = () => SKILLS.forEach(([, list], ci) => {
    const parts = { dots: [], labels: [], v: 0 };
    list.forEach((name, i) => {
      const p = neuron(ci, i);
      const dm = new THREE.SpriteMaterial({ map: dot, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending });
      const d = new THREE.Sprite(dm); d.position.copy(p); net.add(d); parts.dots.push([d, dm, i * .9]);
      const c = document.createElement("canvas"), x = c.getContext("2d"), f = '500 44px "Hanken Grotesk", sans-serif';
      x.font = f; c.width = Math.ceil(x.measureText(name).width) + 16; c.height = 64;
      x.font = f; x.textBaseline = "middle"; x.shadowColor = "#07060d"; x.shadowBlur = 12; x.fillStyle = "#fffaf0"; x.fillText(name, 8, 34); x.fillText(name, 8, 34);
      const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter;
      const lm = new THREE.SpriteMaterial({ map: t, depthWrite: false, depthTest: false }), l = new THREE.Sprite(lm);
      l.center.set(-.75 * 64 / c.width, .5); l.position.copy(p); l.scale.set(c.width / 64 * 1.35, 1.35, 1); l.renderOrder = 5; net.add(l);
      parts.labels.push(lm);
    });
    clusters.push(parts);
  });
  Promise.race([document.fonts.load('500 44px "Hanken Grotesk"'), wait(1800)]).catch(() => {}).then(() => { addLabels(); addHolos(); });

  /* Pillars */
  const pillars = NUMBERS.map(([, n]) => {
    const g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
    const body = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0x0d0a17, transparent: true }));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0x9f8cc4, transparent: true }));
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({ uI: { value: 0 } }, UV, `varying vec2 vUv;uniform float uI;
      void main(){vec2 p=(vUv-.5)*vec2(3.,2.);float d=length(vec2(max(abs(p.x)-.9,0.),p.y));
      gl_FragColor=vec4(1.,.95,.86,(exp(-d*26.)*1.4+exp(-d*6.)*.35)*uI);}`, { blending: THREE.AdditiveBlending }));
    g.add(body, edge, cap); g.rotation.y = -.35; g.userData = { n, body, edge, cap }; scene.add(g); return g;
  });
  const PILLAR_Z = -222, pillarLabels = $$("#pillars li");

  /* Pepper and the WRO rover */
  MODELS.light(scene, renderer);
  const pepper = MODELS.pepper(), rover = MODELS.rover();
  const car = MODELS.car(), cam = MODELS.cam360(), drone = MODELS.drone();
  scene.add(pepper.root, rover.root, car.root, cam.root, drone.root);
  // Tracking boxes: put one around a part of the 3D world, or any screen rectangle
  const boxes = Object.fromEntries($$("[data-track]").map(el => [el.dataset.track, el]));
  function track(el, l, t, r, b, o) {
    el.style.opacity = o.toFixed(3); if (o <= 0) return;
    const grow = 1 + (1 - o) * .35, w = (r - l) * grow, h = (b - t) * grow;
    el.style.width = w.toFixed(1) + "px"; el.style.height = h.toFixed(1) + "px";
    el.style.transform = `translate(${((l + r - w) / 2).toFixed(1)}px,${((t + b - h) / 2).toFixed(1)}px)`;
  }
  function trackModel(el, p, hw, y0, y1, o) {
    if (o <= 0) { el.style.opacity = 0; return; }
    const at = (x, y) => { v3.set(x, y, p.z).project(camera); return [(v3.x + 1) / 2 * vw, (1 - v3.y) / 2 * vh]; };
    const [l, t] = at(p.x - hw, p.y + y1), [r, b] = at(p.x + hw, p.y + y0); track(el, l, t, r, b, o);
  }
  const stage = {}; // project id -> its frame on the page
  $$(".has-model .shot").forEach(b => { stage[b.dataset.open] = b; });
  // Stand a model inside an element's box, at a given distance from the camera
  function standIn(model, el, dist, rise) {
    const r = el.getBoundingClientRect(), hh = half * dist, unit = 2 * hh / vh;
    const size = Math.min(r.height * unit / model.height, r.width * unit / model.width);
    model.root.scale.setScalar(size);
    model.root.position.set(((r.left + r.width / 2) / vw * 2 - 1) * hh * aspect,
      (1 - (r.top + r.height / 2) / vh * 2) * hh - size * model.height / 2 - rise * hh * 2.2, camera.position.z - dist);
  }

  /* Smoke passes in front of the portrait, on its own canvas */
  const fogScene = new THREE.Scene(), fogCam = new THREE.Camera();
  const fog = shader({ uD: { value: 0 }, uMist: { value: 0 }, uAspect: { value: 1 } }, SCREEN, NOISE + `
    varying vec2 vUv;uniform float uT,uD,uMist,uAspect;
    void main(){
      vec2 p=(vUv-.5)*vec2(uAspect,1.)*2.3;
      vec2 w=vec2(fbm(p+vec2(0.,-uT*.16)),fbm(p+vec2(5.2,1.3-uT*.12)));
      float n=fbm(p*1.25+w*2.1+vec2(uT*.03,-uT*.2));
      float body=smoothstep(1.02-uD*1.12,1.38-uD*1.1,n+.28);
      float mist=smoothstep(.36,0.,vUv.y+(n-.5)*.34)*uMist;
      float a=clamp(max(body*min(1.,uD*1.5),mist),0.,1.);
      vec3 c=mix(vec3(.13,.11,.19),vec3(.72,.67,.77),smoothstep(.3,.78,n+w.x*.18));
      c=mix(c*.42,c,smoothstep(.0,.6,body));
      gl_FragColor=vec4(c,a*.97);}`, { depthTest: false });
  const fogMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fog); fogMesh.frustumCulled = false; fogScene.add(fogMesh);

  /* ---------------- Layout ---------------- */
  let lastW = 0;
  function layout() {
    // Ignore the small height changes phone browsers make when their toolbar hides.
    tall = tallQuery.matches; vw = root.clientWidth; vh = innerHeight; aspect = vw / vh; half = Math.tan(FOV * Math.PI / 360);
    const pin = $(".stick").offsetHeight;
    scenes.forEach(s => { s.el.style.height = (s.el.dataset.len * 100) + "svh"; });
    scenes.forEach(s => { s.top = s.el.offsetTop; s.run = s.el.offsetHeight - pin; });
    renderer.setSize(vw, vh, false); fogRenderer.setSize(vw, vh, false);
    camera.aspect = aspect; camera.updateProjectionMatrix();
    sky.uniforms.uAspect.value = fog.uniforms.uAspect.value = aspect;

    const H = 2 * half * -NAME_Z, W = H * aspect, wide = !tall;
    nameMat.uniforms.uS1.value.set(Math.min(W * .84, H * 1.5), H * .06);
    nameMat.uniforms.uS2.value.set(Math.min(W * .88, H * 1.25), H * (wide ? .25 : .25));

    ring.scale.setScalar(wide ? 1 : clamp(aspect * 1.25, .5, 1));
    gates.forEach(g => { g.position.x = wide ? 3 : 0; g.position.y = wide ? .6 : 1.1; g.scale.setScalar(wide ? 1 : .8); });

    const sw = 30 * half * aspect;
    cosmos.scale.setScalar(wide ? Math.min(1.15, sw * .5 / 10) : Math.min(.85, sw / 8.6));
    cosmos.position.x = wide ? sw * .24 : -sw * .6; cosmos.position.y = wide ? 0 : 4;

    const pw = 38 * half * aspect;
    pillars.forEach((g, i) => {
      g.position.set((i - 2) / 2 * pw * (wide ? .62 : .76), -7, PILLAR_Z);
      const w = Math.min(2.6, pw * .17); g.userData.w = w;
      g.userData.body.scale.x = g.userData.body.scale.z = g.userData.edge.scale.x = g.userData.edge.scale.z = w;
      g.userData.cap.scale.set(w * 2.1, 3, 1);
    });
    lastW = vw;
  }
  layout();
  addEventListener("resize", () => { if (innerWidth !== lastW || Math.abs(innerHeight - vh) > 120) layout(); });
  addEventListener("load", layout);

  /* ---------------- Navigation: a puff of smoke, then you are there ---------------- */
  let puff = 0, puffTo = 0, jumping = false;
  const spot = (s, i = 0) => s.top + s.run * (s.id === "home" ? 0 : s.id === "contact" ? 1 : s.steps.length > 1 ? (i + .5) / s.steps.length : .4);
  async function jump(y) {
    if (jumping) return;
    jumping = true; puffTo = 1; await wait(480);
    scrollTo({ top: y, behavior: "instant" }); pos = y;
    await wait(120); puffTo = 0; jumping = false;
  }
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const s = S[a.hash.slice(1)]; if (!s) return;
    e.preventDefault(); history.replaceState(null, "", a.hash); jump(spot(s));
  });
  const skillButtons = $$("[data-skill]");
  skillButtons.forEach((b, i) => b.addEventListener("click", () =>
    scrollTo({ top: S.skills.top + S.skills.run * (.1 + .8 * (i + .5) / SKILLS.length), behavior: "smooth" })));

  // Keyboard users: focusing something off-stage brings its scene forward.
  const cards = $$(".cat").flatMap((box, g) => $$(".moon-card", box).map((el, i, all) => ({ el, film: $("video", el), g, i, n: all.length, v: 0 })));
  const catButtons = $$("[data-cat]"), catY = g => S.more.top + S.more.run * (.12 + .72 * (g + .5) / groups.length);
  catButtons.forEach((b, g) => b.addEventListener("click", () => scrollTo({ top: catY(g), behavior: "smooth" })));
  document.addEventListener("focusin", e => {
    if (!e.target.matches(":focus-visible") || dialog.contains(e.target)) return;
    const el = e.target.closest(".scene"); if (!el) return;
    const s = S[el.id], step = s.steps.findIndex(x => x.contains(e.target)), c = cards.find(x => x.el === e.target);
    if (c) { if (c.g !== activeCat) scrollTo({ top: catY(c.g), behavior: "instant" }); }
    else if (!s.steps[step].classList.contains("live")) scrollTo({ top: spot(s, step), behavior: "instant" });
  });

  /* ---------------- Frame loop ---------------- */
  let pos = scrollY, last = performance.now(), intro = scrollY > 40 || location.hash.length > 1 ? 99 : 0;
  let ratio = renderer.getPixelRatio(), slow = 16, tuned = performance.now() + 1500, before = last, tuning = true, tried = null;
  let mx = 0, my = 0, cx = 0, cy = 0, activeSkill = -1, activeCat = -1, spin = 0;
  if (location.hash.length > 1 && S[location.hash.slice(1)]) addEventListener("load", () => { layout(); pos = spot(S[location.hash.slice(1)]); scrollTo({ top: pos, behavior: "instant" }); });
  if (!intro) root.classList.add("intro");
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } });

  const maria = $("#maria"), navLinks = $$(".nav nav a"), v3 = new THREE.Vector3();
  const u = nameMat.uniforms;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (dialog.open) { before = now; return; }
    time.value += dt;
    // Slow device? Lower the resolution a step at a time until it is smooth.
    slow += (now - before - slow) * .04; before = now;
    if (tuning && now - tuned > 1800 && slow < 200) {
      tuned = now;
      if (tried && slow > tried.slow * .9) { ratio = tried.ratio; tuning = false; } // resolution was not the bottleneck
      else if (slow > 21 && ratio > .8) { tried = { slow, ratio }; ratio = Math.max(.8, ratio * .8); }
      else tried = null;
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
      nameMat.uniforms.uP.value = scene.userData.stars.uniforms.uP.value = ratio;
    }
    pos += (scrollY - pos) * (1 - Math.exp(-dt * 7));
    if (Math.abs(scrollY - pos) < .3) pos = scrollY;
    cx += (mx - cx) * dt * 2.5; cy += (my - cy) * dt * 2.5;
    puff += (puffTo - puff) * (1 - Math.exp(-dt * 6));

    /* Intro clock; scrolling hurries it along */
    if (nameReady && intro < 20) intro += dt * (scrollY > 30 ? 5 : 1);
    if (intro > 4.3) root.classList.remove("intro");

    /* Scene progress + camera */
    let z = 0, here = scenes[0];
    scenes.forEach((s, i) => {
      const raw = (pos - s.top) / s.run; s.q = clamp(raw);
      if (raw >= 0) { z = lerp(s.z[0], s.z[1], s.q); here = s; }
      const first = i === 0, end = i === scenes.length - 1;
      s.on = (first ? 1 : ease(-.02, .12, raw)) * (end ? 1 : 1 - ease(.9, 1.02, raw));
      const n = s.steps.length;
      s.steps.forEach((el, k) => {
        const t = raw * n - k;
        let o = ease(.02, .2, t) * (end ? 1 : 1 - ease(.84, .98, t));
        if (first) o = 1 - ease(.12, .34, raw);
        el.style.opacity = o.toFixed(3);
        el.style.visibility = Math.abs(t - .5) < 3 || o > 0 ? "visible" : "hidden";
        el.classList.toggle("live", o > .5);
        if (o <= 0) return;
        if (s.id === "work") {
          const side = k % 2 ? 1 : -1;
          el.style.setProperty("--ry", (-side * lerp(20, 5, clamp(t))).toFixed(2) + "deg");
          el.style.setProperty("--sc", lerp(.86, 1.06, clamp(t)).toFixed(3));
        } else if (!first && s.id !== "more") el.style.transform = `scale(${lerp(.97, 1.03, clamp(t)).toFixed(4)})`;
      });
    });
    camera.position.set(cx * .7, -cy * .4, z);
    camera.rotation.set(-cy * .012, -cx * .025, 0);
    camera.updateMatrixWorld();
    floor.position.z = z - 84;
    scene.userData.stars.uniforms.uZ.value = z;
    navLinks.forEach(a => {
      const id = a.hash.slice(1), on = id === here.id || (id === "work" && here.id === "more");
      on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
    });

    /* Hero */
    const hq = S.home.q;
    u.uA.value = ease(0, .7, intro) * (1 - ease(.55, .95, hq));
    u.uScatter.value = Math.max(1 - ease(.1, 1.3, intro), ease(.15, .9, hq) * .8);
    u.uMix.value = ease(1.9, 3.1, intro);
    const mo = ease(3.3, 3.9, intro) * (1 - ease(.34, .56, hq));
    maria.style.opacity = mo.toFixed(3);
    maria.style.visibility = mo > 0 ? "visible" : "hidden";
    if (mo > 0) maria.style.transform = `translate(calc(-50% + ${(-cx * 12).toFixed(1)}px), ${(-cy * 5 + 14 * (1 - ease(3.3, 5, intro))).toFixed(1)}px) scale(${(1 + hq * .4).toFixed(4)})`;
    const introSmoke = ease(2.5, 3.5, intro) * (1 - ease(3.7, 5.3, intro));
    const exitSmoke = ease(.08, .48, hq) * (1 - ease(.68, 1, hq));
    fog.uniforms.uD.value = Math.max(introSmoke, exitSmoke, puff);
    fog.uniforms.uMist.value = mo * .9;
    const needFog = fog.uniforms.uD.value > .01 || mo > 0;
    $smoke.style.visibility = needFog ? "visible" : "hidden";

    /* Ring */
    ring.visible = S.about.on > 0 || hq > .6;
    ring.material.uniforms.uI.value = Math.max(ease(.6, 1, hq) * (S.about.q > 0 ? 1 : .8), S.about.on) * (1 - ease(.93, 1, S.about.q));
    ring.rotation.z = time.value * .05;

    /* Project spotlight */
    const wt = S.work.q * featured.length, wk = Math.min(featured.length - 1, Math.floor(wt)), wf = wt - wk;
    sky.uniforms.uBeam.value = S.work.on * ease(0, .2, wf) * (1 - ease(.8, 1, wf));
    sky.uniforms.uBeamX.value = !tall ? (wk % 2 ? .46 : -.46) : 0;

    /* Pepper: beside Maria, in its own project, and waving goodbye */
    const wide = !tall, lookAt = [mx * 1.1 - .15, my];
    const onStage = p => S.work.on > 0 && featured[wk].id === p;
    const rise = (1 - ease(.02, .3, wf)) + ease(.8, 1, wf);
    pepper.root.visible = true; pepper.root.rotation.y = 0;
    if (mo > 0) {
      const d = 12, hh = half * d, s = wide ? .98 : .56, top = wide ? .3 : .34;
      pepper.root.scale.setScalar(s);
      pepper.root.position.set(hh * aspect * (wide ? .45 : .6) + cx * .2, hh * top - s * pepper.height, -d);
      pepper.root.rotation.y = wide ? -.2 : -.25;
      const greet = time.value % 9 < 3.4 || intro < 9;
      pepper.update(time.value, { dt, look: lookAt, waving: greet ? 1 : 0, lines: ["Hello", "I’m Pepper"] });
    } else if (onStage("pepper")) {
      standIn(pepper, stage.pepper, 13, rise); pepper.root.rotation.y = -.25 + wf * .2;
      const acts = [["Lesson 1", "Let’s begin"], ["Present", "24 faces checked"], ["Ask me", "Gemini is listening"]];
      acts[1][1] = "Faces recognised";
      pepper.update(time.value, { dt, look: lookAt, waving: wf > .3 && wf < .55 ? 1 : 0, lines: acts[Math.min(2, Math.floor(wf * 3.2))] });
    } else if (S.contact.on > 0) {
      const d = 15, hh = half * d, s = wide ? .88 : .46, q = ease(.05, .5, S.contact.q);
      pepper.root.scale.setScalar(s);
      pepper.root.position.set(hh * aspect * (wide ? .56 : .3), (wide ? -5.6 : -hh * .02) - (1 - q) * 9, camera.position.z - d);
      pepper.root.rotation.y = -.3;
      pepper.update(time.value, { dt, look: lookAt, waving: 1, lines: ["Bye for now", "Write to Maria"] });
    } else pepper.root.visible = false;
    rover.root.visible = onStage("wro");
    if (rover.root.visible) { standIn(rover, stage.wro, 13, rise); rover.root.rotation.x = .16; rover.update(time.value); }

    const textSide = !wide ? 0 : here.id === "work" ? (wk % 2 ? -1 : 1) : ["skills", "journey", "contact"].includes(here.id) ? -1 : 0;

    /* Background robots: each passes behind a few scenes */
    car.root.visible = cam.root.visible = drone.root.visible = false;
    const aq = S.about.q, aOn = S.about.on * ease(.02, .2, aq) * (1 - ease(.8, .96, aq));
    if (aOn > 0) {
      const d = 16, hh = half * d, s = wide ? .5 : .36;
      cam.root.visible = true; cam.root.scale.setScalar(s * lerp(.5, 1, aOn));
      cam.root.position.set(hh * aspect * (wide ? .76 : .62) + (1 - aOn) * 6, hh * (wide ? .24 : .5) + Math.sin(time.value * .8) * .15, camera.position.z - d);
      cam.root.rotation.set(.12, -.5 + Math.sin(time.value * .5) * .5 + cx * .3, -.08); cam.update(time.value);
    }
    const jOn = S.journey.on * ease(.0, .08, S.journey.q);
    if (jOn > 0) {
      const d = wide ? 21 : 24, sway = Math.sin(pos * .0016) * .9, leave = ease(.95, 1, S.journey.q);
      car.root.visible = true; car.root.scale.setScalar(wide ? .74 : .62);
      car.root.position.set((wide ? 3 : 0) + sway, (wide ? -4.35 : -2.6) , camera.position.z - d + (1 - jOn) * 20 - leave * 30);
      car.root.rotation.set(0, Math.PI - Math.cos(pos * .0016) * .22 - .12, 0);
      car.update(time.value, { speed: 7, steer: Math.sin(pos * .0016) * .2 });
    }
    // The car crosses the plain below the projects that have no robot of their own
    else if (wide && S.work.on > 0 && !featured[wk].model) {
      const d = 11.5, hh = half * d, dir = wk % 2 ? -1 : 1, far = hh * aspect + 3;
      car.root.visible = true; car.root.scale.setScalar(.28);
      car.root.position.set(dir * lerp(-far, far, wf), -.84 * hh, camera.position.z - d);
      car.root.rotation.set(0, dir * 1.35, 0); car.update(time.value, { speed: 7 });
    }
    // The drone brings the project cards, passes behind the numbers and circles the sky at the end
    const fly = (x, y, d, s, yaw, o) => {
      const hh = half * d; drone.root.visible = true; drone.root.scale.setScalar(s);
      drone.root.position.set(x * hh * aspect, y * hh - 3.1 * s + (1 - o) * hh, camera.position.z - d); drone.root.rotation.set(.3, yaw, 0); drone.update(time.value);
    };
    const t1 = time.value;
    if (S.more.on > 0) fly(cx * .05, wide ? .24 : .3, 20, wide ? .42 : .34, Math.sin(t1 * .4) * .5, S.more.on);
    else if (S.numbers.on > 0) fly(lerp(-1.3, 1.3, S.numbers.q), .5, 30, .7, 1.1, 1);
    else if (S.contact.on > 0) fly((wide ? .46 : .3) + Math.sin(t1 * .35) * (wide ? .4 : .45), (wide ? .56 : .62) + Math.sin(t1 * .7) * .05, 26, wide ? .6 : .42, Math.cos(t1 * .35) * .9, ease(0, .4, S.contact.q));
    trackModel(boxes.car, car.root.position, wide ? 2.1 : 1.7, -.1, wide ? 2.75 : 2.3, ease(.6, 1, jOn) * (1 - ease(.9, .96, S.journey.q)));

    /* Recognise Maria and Pepper in the opening */
    const seen = ease(5.4, 6.1, intro) * (1 - ease(.06, .2, hq));
    if (seen > 0) {
      const r = maria.getBoundingClientRect(); track(boxes.maria, r.left + r.width * .32, r.top + r.height * .008, r.left + r.width * .68, r.top + r.height * .245, seen);
      const s = pepper.root.scale.x; trackModel(boxes.pepper, pepper.root.position, 1.3 * s, 6.85 * s, 9.05 * s, seen);
    } else boxes.maria.style.opacity = boxes.pepper.style.opacity = 0;

    /* Technologies drift by, staying faint behind words */
    holos.forEach(s => {
      const h = s.userData, d = ((z - -h.z) % holos.period + holos.period) % holos.period;
      s.position.set(h.x + Math.sin(time.value * .3 + h.ph) * .5, h.y + Math.sin(time.value * .5 + h.ph) * .5, z - d);
      const sx = s.position.x / (d * half * aspect), behind = here.id === "about" || !wide ? 1 - ease(.5, .8, Math.abs(sx)) : textSide ? ease(-.25, .1, sx * textSide) : 0;
      const o = ease(84, 48, d) * ease(7, 15, d) * (1 - behind * .93) * ease(.86, .66, s.position.y / (d * half)) * (here.id === "home" ? .3 * ease(4, 6, intro) : here.id === "skills" ? .12 : .5);
      s.visible = o > .01; s.material.opacity = o;
    });

    /* Darken the clouds behind whichever side holds text */
    clouds.uniforms.uShade.value += (textSide - clouds.uniforms.uShade.value) * (1 - Math.exp(-dt * 5));

    const low = !wide ? (here.id === "home" ? .3 : .74) : here.id === "numbers" ? .55 : 0;
    clouds.uniforms.uLow.value += (low - clouds.uniforms.uLow.value) * (1 - Math.exp(-dt * 5));

    /* Video cards play only while their category is showing */
    cards.forEach(c => {
      if (!c.film) return;
      const show = S.more.on > .4 && c.g === activeCat;
      if (show !== !!c.playing) { c.playing = show; show ? c.film.play().catch(() => {}) : c.film.pause(); }
    });

    /* Project cards fly out of the drone, one category at a time */
    if (S.more.on > 0) {
      const g = clamp(Math.floor((S.more.q - .12) / .72 * groups.length), 0, groups.length - 1);
      if (g !== activeCat) {
        activeCat = g;
        catButtons.forEach((b, i) => b.setAttribute("aria-pressed", i === g));
        cards.forEach(c => c.el.classList.toggle("off", c.g !== g));
      }
      const phone = tall, cw = cards[0].el.offsetWidth, ch = cw * (phone ? 1.28 : 1.06), gap = phone ? 12 : vw * .022;
      cards.forEach(c => {
        c.v += ((c.g === g ? 1 : 0) - c.v) * (1 - Math.exp(-dt * (c.g === g ? 4.5 - c.i * .6 : 9)));
        const cols = phone ? Math.min(2, c.n) : c.n, rows = Math.ceil(c.n / cols), row = Math.floor(c.i / cols);
        const inRow = Math.min(cols, c.n - row * cols), mid = c.i % cols - (inRow - 1) / 2;
        const big = c.n === 1 ? 1.35 : 1, x = mid * (cw + gap) * c.v;
        const y = (row - (rows - 1) / 2) * (ch + gap) * c.v - (1 - c.v) * vh * .24 + Math.sin(time.value * .9 + c.i * 1.4) * 5;
        c.el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) perspective(1100px) rotateY(${phone ? 0 : (-mid * 7).toFixed(1)}deg) scale(${(big * lerp(.12, 1, c.v)).toFixed(3)})`;
        c.el.style.opacity = ease(.08, .55, c.v).toFixed(3);
        c.el.style.zIndex = c.g === g ? 60 : 40;
      });
    }

    /* Constellation */
    cosmos.visible = S.skills.on > 0;
    if (cosmos.visible) {
      const k = clamp(Math.floor((S.skills.q - .1) / .8 * SKILLS.length), 0, SKILLS.length - 1);
      if (k !== activeSkill) {
        activeSkill = k;
        skillButtons.forEach((b, i) => { b.setAttribute("aria-pressed", i === k); b.parentNode.classList.toggle("on", i === k); });
      }
      spin += (k - spin) * (1 - Math.exp(-dt * 3.2));
      net.position.x = -spin * GAP;
      cosmos.rotation.y = -.3 + cx * .12; cosmos.rotation.x = cy * .05;
      wires.uniforms.uK.value = spin; wires.uniforms.uA.value = S.skills.on;
      clusters.forEach((c, i) => {
        c.v += ((i === k ? 1 : 0) - c.v) * (1 - Math.exp(-dt * 4));
        const far = Math.exp(-Math.pow(i - spin, 2) * .9);
        c.dots.forEach(([d, m, ph]) => { m.opacity = far * S.skills.on; d.scale.setScalar(1.1 + c.v * (1.1 + .3 * Math.sin(time.value * 3 + ph))); });
        c.labels.forEach(m => { m.opacity = c.v * S.skills.on; });
      });
    }

    /* Pillars */
    const nOn = S.numbers.on;
    pillars.forEach((g, i) => {
      g.visible = nOn > 0; if (!g.visible) return;
      const d = g.userData, h = .01 + d.n * 2.9 * ease(.04 + i * .04, .34 + i * .04, S.numbers.q);
      d.body.scale.y = d.edge.scale.y = h; d.cap.position.set(0, h, d.w * .5);
      d.body.material.opacity = nOn; d.edge.material.opacity = nOn * .6; d.cap.material.uniforms.uI.value = nOn;
      v3.set(g.position.x, g.position.y + h, PILLAR_Z).project(camera);
      pillarLabels[i].style.transform = `translate(-50%,-100%) translate(${((v3.x + 1) / 2 * vw).toFixed(1)}px,${((1 - v3.y) / 2 * vh - 16).toFixed(1)}px)`;
    });

    /* Gates */
    const jq = S.journey.q * 4;
    gates.forEach((g, i) => {
      g.visible = S.journey.on > 0 && g.position.z < z;
      g.material.uniforms.uI.value = S.journey.on * lerp(.22, 1, 1 - clamp(i - jq + .1)) * (wide ? ease(3, 11, z - g.position.z) : ease(13, 24, z - g.position.z));
    });

    renderer.render(scene, camera);
    if (needFog) fogRenderer.render(fogScene, fogCam);
  }
  const $smoke = $("#smoke");
  requestAnimationFrame(frame);
})();
