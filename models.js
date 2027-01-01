// 3D characters built from code: Pepper, the WRO rover, a self-driving car, a 360 camera and a drone.
// Each returns { root, update(time, options) }. All stand on y = 0 and face +z.
const MODELS = (() => {
  const TAU = Math.PI * 2;
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m;
  };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const lathe = (pts, seg = 48) => {
    const curve = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1])));
    return new THREE.LatheGeometry(curve.getPoints(pts.length * 7).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), seg);
  };
  // Rounded limb hanging down from its joint
  const limb = (r1, r2, len) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r2, -len - Math.cos(a) * r2)); }
    for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, Math.sin(a) * r1)); }
    return new THREE.LatheGeometry(pts, 28);
  };
  const glowDisc = (parent, size) => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(220,205,255,.5)"); g.addColorStop(.55, "rgba(183,155,232,.22)"); g.addColorStop(.74, "rgba(255,246,228,.95)");
    g.addColorStop(.78, "rgba(183,155,232,.3)"); g.addColorStop(1, "rgba(183,155,232,0)");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const d = mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 0, .02, 0, parent);
    d.rotation.x = -Math.PI / 2; return d;
  };

  function light(scene, renderer) {
    // A tiny photo studio, baked to reflections, so the white shell reads as glossy plastic.
    const studio = new THREE.Scene();
    studio.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: 0x1d1830, side: THREE.BackSide })));
    const box = (c, x, y, z, w, h) => { const b = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), x, y, z, studio); b.lookAt(0, 0, 0); };
    box(0xffffff, -7, 8, 8, 8, 7); box(0x8f78d6, 11, 2, -5, 5, 11); box(0xfff0d8, 7, 9, 7, 5, 4); box(0x8a78c0, -11, 0, -3, 4, 12);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(studio, .03).texture; pm.dispose();
    const key = new THREE.DirectionalLight(0xfff1de, .62); key.position.set(-5, 8, 9); scene.add(key);
    scene.add(new THREE.HemisphereLight(0xf0ecff, 0x2a2438, .46));
  }

  // Modelled on the real Pepper at USEK. Built in "photo units", then scaled to fit the site.
  function pepper() {
    const root = new THREE.Group(), me = group(root); me.scale.setScalar(.82);
    const shell = new THREE.MeshPhysicalMaterial({ color: 0xfaf9fb, roughness: .22, clearcoat: 1, clearcoatRoughness: .08 });
    const matte = new THREE.MeshStandardMaterial({ color: 0xc3c0cb, roughness: .62 });
    const seam = new THREE.MeshStandardMaterial({ color: 0x8d8998, roughness: .7 });
    const black = new THREE.MeshPhysicalMaterial({ color: 0x07060a, roughness: .1, clearcoat: 1, clearcoatRoughness: .04 });
    const socket = new THREE.MeshStandardMaterial({ color: 0xeedfe8, emissive: 0xc48fb4, emissiveIntensity: .2, roughness: .4 });
    const led = new THREE.MeshBasicMaterial({ color: 0x6a5cff });
    const disc = glowDisc(root, 6);

    // A rounded body whose front surface can be looked up, so details sit exactly on it.
    const form = (pts, depth, seg = 72) => {
      const line = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(pts.length * 9);
      line.forEach(p => { p.x = Math.max(0, p.x); });
      const kz = typeof depth === "function" ? depth : () => depth;
      const geo = new THREE.LatheGeometry(line, seg, Math.PI), a = geo.attributes.position;
      for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) * kz(a.getY(i)));
      geo.computeVertexNormals();
      const at = y => {
        for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i]; if ((y - p.y) * (y - q.y) <= 0 && p.y !== q.y) return p.x + (q.x - p.x) * (y - p.y) / (q.y - p.y); }
        return 0;
      };
      const z = (x, y) => { const r = at(y); return r > 0 ? r * kz(y) * Math.sqrt(Math.max(0, 1 - x * x / (r * r))) : 0; };
      return { geo, z };
    };
    // A patch of another material lying on a form. edge(t) gives its outline around (cx, cy).
    const patch = (f, mat, cx, cy, edge, parent, lift = .006) => {
      const R = 10, N = 56, pos = [], idx = [];
      for (let r = 0; r <= R; r++) for (let n = 0; n < N; n++) {
        const [ex, ey] = edge(n / N * TAU), x = cx + ex * r / R, y = cy + ey * r / R; pos.push(x, y, f.z(x, y) + lift);
      }
      for (let r = 0; r < R; r++) for (let n = 0; n < N; n++) { const a = r * N + n, b = r * N + (n + 1) % N; idx.push(a, a + N, b + N, a, b + N, b); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return mesh(g, mat, 0, 0, 0, parent);
    };
    const line = (f, pts, parent, r = .009, mat = seam) => {
      const flat = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(40);
      return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(flat.map(p => new THREE.Vector3(p.x, p.y, f.z(p.x, p.y) + .002))), 60, r, 6), mat, 0, 0, 0, parent);
    };
    const squircle = (w, h, n = 3.4) => t => { const c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * w, Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * h]; };

    /* Base: flared foot, grey knee */
    const base = form([[0, 0], [1.34, .02], [1.44, .2], [1.4, .5], [1.2, 1.05], [1.02, 1.6], [.93, 2.05], [.9, 2.38], [.8, 2.42], [0, 2.42]], .94);
    mesh(base.geo, shell, 0, 0, 0, me);
    mesh(new THREE.TorusGeometry(1.42, .035, 10, 72), seam, 0, .2, 0, me).rotation.x = Math.PI / 2;
    line(base, [[0, 2.3], [0, 1.8], [0, 1.5]], me);
    patch(base, matte, 0, 1.42, t => [Math.cos(t) * (.15 - Math.sin(t) * .03), Math.sin(t) * .17], me);
    patch(base, black, 0, 1.46, t => [Math.cos(t) * .08, Math.sin(t) * .06], me, .012);
    [-1, 1].forEach(s => [[0, .06], [-.045, -.02], [.045, -.02]].forEach(([x, y]) => patch(base, black, s * .66 + x, 1.5 + y, t => [Math.cos(t) * .022, Math.sin(t) * .022], me, .01)));
    mesh(form([[0, 2.2], [.82, 2.25], [.84, 2.5], [.82, 2.75], [0, 2.78]], .9).geo, matte, 0, 0, 0, me);

    /* Long lower body with the grey V */
    const body = group(me, 0, 2.55, 0);
    const hips = form([[0, 0], [.8, 0], [.87, .05], [.92, .5], [1, 1.2], [1.07, 1.85], [1.08, 2.25], [1, 2.62], [.84, 2.92], [.62, 3.12], [0, 3.16]], .88);
    mesh(hips.geo, shell, 0, 0, 0, body);
    const vee = t => { const c = Math.cos(t), s = Math.sin(t); return s > 0 ? [c * (.84 - .24 * s), s * .5] : [c * .84 * Math.pow(1 - Math.abs(s), .18), s * .66]; };
    patch(hips, matte, 0, 2.5, vee, body);
    const rim = []; for (let i = 0; i <= 14; i++) { const e = vee(Math.PI + i / 14 * Math.PI); rim.push([e[0], 2.5 + e[1]]); }
    line(hips, rim, body, .016, shell);
    [-1, 1].forEach(s => line(hips, [[s * .58, 2.02], [s * .34, 1.6], [s * .17, 1.05], [s * .1, .5], [s * .1, .08]], body));
    mesh(form([[0, 2.95], [.62, 3], [.58, 3.15], [.66, 3.36], [0, 3.4]], .86).geo, matte, 0, 0, 0, body);

    /* Chest */
    const chest = group(body, 0, 3.2, 0);
    const bust = form([[0, .05], [.62, .1], [.78, .36], [.95, .8], [1.14, 1.4], [1.25, 1.95], [1.2, 2.3], [.95, 2.58], [.56, 2.72], [0, 2.76]], .74);
    mesh(bust.geo, shell, 0, 0, 0, chest);
    patch(bust, matte, 0, 2.18, t => [Math.cos(t) * (.44 + Math.sin(t) * .1), Math.sin(t) * .44], chest);
    [-1, 1].forEach(s => { patch(bust, socket, s * .78, 2.3, t => [Math.cos(t) * .025, Math.sin(t) * .11], chest, .008); });
    const collar = mesh(new THREE.TorusGeometry(.36, .045, 12, 48), seam, 0, 2.7, .02, chest); collar.rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(.29, .33, .62, 40), matte, 0, 2.86, 0, chest);

    /* Tablet */
    const tab = group(chest, 0, 1.3, 1.06); tab.rotation.x = -.07;
    const rounded = (w, h, r) => {
      const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
    };
    mesh(new THREE.ExtrudeGeometry(rounded(2.36, 1.62, .14), { depth: .08, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 4, curveSegments: 10 }), black, 0, 0, -.06, tab);
    mesh(new THREE.BoxGeometry(.7, .7, .4), matte, 0, 0, -.24, tab);
    mesh(new THREE.BoxGeometry(.2, .07, .01), new THREE.MeshBasicMaterial({ color: 0x24222c }), 0, .745, .052, tab);
    const cv = document.createElement("canvas"); cv.width = 768; cv.height = 486; const cx = cv.getContext("2d");
    const tex = new THREE.CanvasTexture(cv); tex.minFilter = THREE.LinearFilter;
    mesh(new THREE.PlaneGeometry(2.1, 1.33), new THREE.MeshBasicMaterial({ map: tex }), 0, -.01, .054, tab);
    let said = null;
    const say = lines => {
      const k = lines.join("|"); if (k === said) return; said = k;
      const g = cx.createLinearGradient(0, 0, 768, 486); g.addColorStop(0, "#eef0fb"); g.addColorStop(1, "#cfcdf0");
      cx.fillStyle = g; cx.fillRect(0, 0, 768, 486); cx.textAlign = "center"; cx.fillStyle = "#241a47";
      cx.font = 'italic 400 168px "Instrument Serif", Georgia, serif'; cx.fillText(lines[0], 384, 250, 700);
      cx.font = '600 60px "Hanken Grotesk", sans-serif'; cx.fillStyle = "#5b41a8"; cx.fillText(lines[1], 384, 368, 700);
      tex.needsUpdate = true;
    };
    say(["Hello", "I’m Pepper"]);

    /* Head: widest at the ears, tapering to a small chin */
    const head = group(chest, 0, 4.0, .04); head.scale.setScalar(1.08);
    const skull = form([[0, -.99], [.22, -.965], [.44, -.84], [.66, -.62], [.88, -.37], [1, -.14], [1.01, .06], [.95, .26], [.84, .5], [.64, .73], [.36, .9], [0, .96]],
      y => .93 - .1 * Math.exp(-Math.pow((y + .02) / .3, 2)) + (y < -.5 ? (y + .5) * -.14 : 0), 96);
    // Pull the sides out into smooth flared ears, ending in a flat disc
    const EAR = 1.13, hp = skull.geo.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i), y = hp.getY(i) + .03, z = hp.getZ(i) + .03, out = .3 * Math.exp(-(y * y * .85 + z * z) / .2) * Math.min(1, Math.abs(x) * 1.6);
      hp.setX(i, Math.sign(x) * Math.min(EAR, Math.abs(x) + out));
    }
    skull.geo.computeVertexNormals();
    mesh(skull.geo, shell, 0, 0, 0, head);
    line(skull, [[-.72, .6], [-.6, .43], [-.36, .31], [0, .28], [.36, .31], [.6, .43], [.72, .6]], head, .011);
    patch(skull, black, 0, .385, t => [Math.cos(t) * .034, Math.sin(t) * .034], head, .01);
    const eyes = [-1, 1].map(s => {
      const x = s * .4, y = -.05;
      patch(skull, socket, x + s * .015, y - .015, squircle(.25, .24), head, .005);
      const e = group(head, x, y, skull.z(x, y) - .012); e.rotation.y = s * .3;
      const ball = mesh(new THREE.SphereGeometry(.165, 36, 28), black, 0, 0, 0, e); ball.scale.z = .42;
      const ring = mesh(new THREE.TorusGeometry(.125, .006, 8, 48), new THREE.MeshBasicMaterial({ color: 0x4b4560 }), 0, 0, .047, e);
      mesh(new THREE.SphereGeometry(.026, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }), -.05, .065, .062, e);
      mesh(new THREE.SphereGeometry(.013, 10, 8), new THREE.MeshBasicMaterial({ color: 0xcfc8ff }), .055, -.045, .062, e);
      return { e, ball, ring };
    });
    patch(skull, black, 0, -.63, t => [Math.cos(t) * .135, Math.sin(t) > 0 ? Math.sin(t) * .008 + Math.cos(t) ** 2 * .018 : Math.sin(t) * .055 + Math.cos(t) ** 2 * .018], head, .008);
    [-1, 1].forEach(s => {
      const ear = group(head, s * EAR, -.03, -.03); ear.scale.set(1, 1.12, .96);
      mesh(new THREE.TorusGeometry(.275, .034, 14, 60), led, -s * .004, 0, 0, ear).rotation.y = Math.PI / 2;
      const cap = mesh(new THREE.CylinderGeometry(.25, .25, .03, 40), matte, 0, 0, 0, ear); cap.rotation.z = Math.PI / 2;
    });

    /* Arms: grey joints under glossy armour */
    const arm = s => {
      const sh = group(chest, s * 1.45, 2.04, 0);
      mesh(new THREE.SphereGeometry(.37, 36, 26), matte, 0, 0, 0, sh);
      const hub = mesh(new THREE.CylinderGeometry(.33, .33, .3, 36), matte, -s * .2, 0, 0, sh); hub.rotation.z = Math.PI / 2;
      mesh(form([[0, -1.52], [.3, -1.5], [.37, -1.4], [.4, -1.1], [.39, -.7], [.36, -.3], [.355, -.16], [.3, -.14], [0, -.14]], .98, 44).geo, shell, 0, 0, 0, sh);
      mesh(form([[0, -1.66], [.3, -1.62], [.375, -1.45], [.385, -1.34], [.3, -1.3], [0, -1.3]], .98, 44).geo, matte, 0, 0, 0, sh);
      const el = group(sh, 0, -1.72, 0);
      const joint = mesh(new THREE.CylinderGeometry(.25, .25, .46, 36), matte, 0, 0, 0, el); joint.rotation.z = Math.PI / 2;
      mesh(form([[0, -.5], [.26, -.48], [.33, -.3], [.335, -.16], [.28, -.1], [0, -.1]], .95, 44).geo, matte, 0, 0, 0, el);
      mesh(form([[0, -1.62], [.2, -1.6], [.3, -1.46], [.325, -1.2], [.3, -.9], [.285, -.6], [.31, -.36], [.33, -.28], [.27, -.25], [0, -.25]], .84, 44).geo, shell, 0, 0, 0, el);
      const hand = group(el, 0, -1.56, .02); hand.scale.setScalar(1.22);
      mesh(new THREE.SphereGeometry(.2, 28, 20), matte, 0, -.07, 0, hand).scale.set(1, 1.15, .62);
      const fingers = [-.15, -.05, .05, .15].map((x, i) => {
        const a = group(hand, x, -.22, 0); a.rotation.z = x * .7;
        mesh(limb(.06, .054, .15), shell, 0, 0, 0, a); const b = group(a, 0, -.19, 0);
        mesh(limb(.054, .045, .12 + (i % 3 ? .03 : 0)), shell, 0, 0, 0, b); return [a, b];
      });
      const ta = group(hand, -s * .18, -.02, .06); ta.rotation.z = -s * .75;
      mesh(limb(.062, .055, .14), shell, 0, 0, 0, ta); const tb = group(ta, 0, -.18, 0); mesh(limb(.055, .046, .1), shell, 0, 0, 0, tb);
      const curl = k => { fingers.forEach(([a, b], i) => { a.rotation.x = -k * (.75 + i * .05); b.rotation.x = -k * 1.15; }); tb.rotation.x = -k * .7; };
      return { sh, el, hand, curl };
    };
    const L = arm(-1), R = arm(1);
    let wave = 0, hx = 0, hy = 0;

    // look: -1..1 each axis. waving: 0..1
    function update(t, { dt = .016, look = [0, 0], waving = 0, lines } = {}) {
      if (lines) say(lines);
      const k = 1 - Math.exp(-dt * 4), mix = (a, b) => a + (b - a) * wave;
      wave += (waving - wave) * k; hx += (look[0] - hx) * k; hy += (look[1] - hy) * k;
      head.rotation.set(hy * .26 + Math.sin(t * .9) * .03, hx * .55, Math.sin(t * .7) * .045 + wave * .07);
      chest.rotation.set(Math.sin(t * 1.1) * .012, hx * .12, Math.sin(t * .8) * .016);
      body.rotation.z = Math.sin(t * .8 + 1) * .01;
      const talk = Math.sin(t * 1.3) * .08;
      L.sh.rotation.set(-.1 + talk, 0, -.13); L.el.rotation.set(-.5 - talk * 1.5, .25, .06); L.curl(.85 + talk);
      R.sh.rotation.set(mix(-.1 - talk, -.3), 0, mix(.13, 1.2));
      R.el.rotation.set(mix(-.5 + talk * 1.5, 0), mix(-.25, 0), mix(-.06, 1.6 + Math.sin(t * 5.2) * .28));
      R.hand.rotation.z = wave * Math.sin(t * 5.2 - .6) * .2; R.curl(mix(.85 - talk, .06));
      const blink = Math.pow(Math.max(0, Math.sin(t * .83 + Math.sin(t * .31) * 2)), 90);
      eyes.forEach(({ e }) => { e.scale.y = 1 - blink * .92; });
      socket.emissiveIntensity = .2 + Math.sin(t * 2.2) * .08;
      disc.material.opacity = .5 + Math.sin(t * 2) * .1;
    }
    return { root, update, height: 8.9, width: 5.6 };
  }

  function rover() {
    const root = new THREE.Group(); glowDisc(root, 9).material.opacity = .45;
    const car = group(root, 0, 0, 0);
    const std = (color, roughness = .5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const plate = std(0x2c2938, .35, .2), tyre = std(0x24212c, .8), hub = std(0xf2b90c, .42), steel = std(0xd9d9e2, .28, .35),
      blue = std(0x1f5fc4, .45), green = std(0x167a48, .5), red = std(0xc32633, .45), chip = std(0x0c0b10, .3), grey = std(0x3b3844, .6);
    [.95, 1.75].forEach(y => mesh(new THREE.BoxGeometry(2.5, .12, 4.1), plate, 0, y, 0, car));
    [[-1, -1.7], [1, -1.7], [-1, 1.7], [1, 1.7]].forEach(([x, z]) => mesh(new THREE.CylinderGeometry(.07, .07, .8, 12), steel, x, 1.35, z, car));
    const wheels = [[-1, 1.35], [1, 1.35], [-1, -1.35], [1, -1.35]].map(([s, z]) => {
      const w = group(car, s * 1.62, .8, z);
      const t = mesh(new THREE.TorusGeometry(.6, .21, 18, 44), tyre, 0, 0, 0, w); t.rotation.y = Math.PI / 2; t.scale.z = 1.5;
      for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, b = mesh(new THREE.BoxGeometry(.56, .06, .1), tyre, 0, Math.sin(a) * .8, Math.cos(a) * .8, w); b.rotation.x = -a + Math.PI / 2; }
      const h = mesh(new THREE.CylinderGeometry(.47, .47, .46, 32), hub, 0, 0, 0, w); h.rotation.z = Math.PI / 2;
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, o = mesh(new THREE.CylinderGeometry(.1, .1, .49, 14), chip, 0, Math.sin(a) * .28, Math.cos(a) * .28, w); o.rotation.z = Math.PI / 2; }
      mesh(new THREE.BoxGeometry(.7, .42, .46), hub, s * .95, .72, z, car);
      return w;
    });
    // Ultrasonic sensor, the robot's "eyes"
    const sonar = group(car, 0, 2.3, 2.05);
    mesh(new THREE.BoxGeometry(1.9, .85, .1), blue, 0, 0, 0, sonar);
    [-.52, .52].forEach(x => {
      const c = mesh(new THREE.CylinderGeometry(.34, .34, .46, 36), steel, x, 0, .26, sonar); c.rotation.x = Math.PI / 2;
      const d = mesh(new THREE.CylinderGeometry(.27, .27, .02, 32), chip, x, 0, .5, sonar); d.rotation.x = Math.PI / 2;
    });
    mesh(new THREE.BoxGeometry(.5, .55, .1), grey, 0, -.5, -.1, sonar);
    // Boards: Raspberry Pi, motor driver, battery
    mesh(new THREE.BoxGeometry(1.5, .08, 1.9), green, -.3, 2.05, .35, car);
    mesh(new THREE.BoxGeometry(.44, .09, .44), chip, -.35, 2.13, .5, car); mesh(new THREE.BoxGeometry(.3, .07, .3), chip, -.35, 2.12, -.1, car);
    mesh(new THREE.BoxGeometry(.4, .34, .46), steel, .2, 2.24, 1.02, car); mesh(new THREE.BoxGeometry(.4, .34, .46), steel, -.35, 2.24, 1.02, car);
    mesh(new THREE.BoxGeometry(.12, .2, 1.3), chip, -.98, 2.17, .3, car);
    mesh(new THREE.BoxGeometry(1.15, .08, 1.05), red, .4, 1.95, -1.3, car);
    mesh(new THREE.BoxGeometry(.5, .6, .3), chip, .4, 2.25, -1.3, car);
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(.04, .6, .34), steel, .2 + i * .08, 2.28, -1.5, car);
    mesh(new THREE.BoxGeometry(1.5, .42, 1.9), grey, 0, 1.25, 0, car);
    [[0xd6343f, -.9, 0], [0xf2b90c, -.7, .12], [0x2f9e62, -.5, .22], [0x8f62ff, -.3, .3], [0xffffff, .6, .1]].forEach(([c, x, k]) => {
      const curve = new THREE.CatmullRomCurve3([[x, 2.15, .5], [x - .15, 2.75 + k, .1], [x + .3, 2.7 + k, -.7], [.15 + k, 2.1, -1.1]].map(p => new THREE.Vector3(...p)));
      mesh(new THREE.TubeGeometry(curve, 28, .035, 8), std(c, .5), 0, 0, 0, car);
    });
    const lamp = new THREE.MeshBasicMaterial({ color: 0x7dffb0 }); mesh(new THREE.SphereGeometry(.07, 12, 10), lamp, -.8, 2.16, -.5, car);
    // Sonar pings
    const pings = [0, 1, 2].map(() => {
      const m = mesh(new THREE.TorusGeometry(1, .018, 8, 72), new THREE.MeshBasicMaterial({ color: 0xcdb8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 2.3, 2.5, car); return m;
    });
    function update(t) {
      car.rotation.y = .62 + Math.sin(t * .45) * .55;
      car.position.y = Math.abs(Math.sin(t * 7)) * .02;
      wheels.forEach((w, i) => { w.rotation.x = t * 1.8 + Math.cos(t * .45) * (i % 2 ? -1 : 1); });
      sonar.rotation.y = Math.sin(t * 1.4) * .3;
      pings.forEach((p, i) => { const k = (t * .5 + i / 3) % 1; p.position.z = 2.6 + k * 3.2; p.scale.setScalar(.35 + k * 1.25); p.material.opacity = (1 - k) * Math.min(1, k * 8) * .8; });
      lamp.color.setHex(Math.sin(t * 6) > 0 ? 0x7dffb0 : 0x1c5a38);
    }
    return { root, update, height: 4.6, width: 7 };
  }
  /* ---------- Shared parts for the background robots: car, 360 camera, drone ---------- */
  const lerp = (a, b, t) => a + (b - a) * t;
  const spow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
  // Smooth curve through [input, output] pairs
  const keys = pts => v => {
    const n = pts.length - 1; if (v <= pts[0][0]) return pts[0][1]; if (v >= pts[n][0]) return pts[n][1];
    let i = 0; while (v > pts[i + 1][0]) i++;
    const slope = k => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, t = (v - x0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * slope(i) + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * h * slope(i + 1);
  };
  // A smooth hull along z, made of rounded-rectangle slices
  function hull({ z0, z1, top, bot, wid, n = 3.4, taper = 0, end = 6 }) {
    const slice = z => {
      const u = clampUnit((z - z0) / (z1 - z0) * 2 - 1), e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), end)), .42), T = top(z), B = bot(z);
      return { W: wid(z) * e, H: (T - B) / 2 * e, m: (T + B) / 2 };
    };
    const geo = ({ a0 = 0, a1 = TAU, u0 = -1, u1 = 1, lift = 0, seg = 56, rows = 72 } = {}) => {
      const closed = a1 - a0 > TAU - .01, N = closed ? seg : seg + 1, pos = [], idx = [];
      for (let i = 0; i <= rows; i++) {
        const u = lerp(u0, u1, i / rows), z = lerp(z0, z1, (Math.sin(u * Math.PI / 2) + 1) / 2), s = slice(z);
        for (let j = 0; j < N; j++) {
          const a = lerp(a0, a1, j / seg), y = spow(Math.sin(a), 2 / n);
          pos.push((s.W + lift) * spow(Math.cos(a), 2 / n) * (1 - taper * (y + 1) / 2), s.m + (s.H + lift) * y, z);
        }
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < (closed ? N : N - 1); j++) {
        const a = i * N + j, b = i * N + (j + 1) % N; idx.push(a, b, a + N, b, b + N, a + N);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const inside = (x, y, z) => {
      const s = slice(z); if (s.W < .001 || s.H < .001) return false;
      const v = (y - s.m) / s.H; return Math.pow(Math.abs(x / s.W / (1 - taper * (v + 1) / 2)), n) + Math.pow(Math.abs(v), n) < 1;
    };
    const edge = (test, far) => { let a = 0, b = far; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; test(m) ? a = m : b = m; } return a; };
    return { geo, zAt: (x, y, dir) => edge(z => inside(x, y, z), dir > 0 ? z1 : z0), xAt: (y, z) => edge(x => inside(x, y, z), 6) };
  }
  const clampUnit = v => Math.min(1, Math.max(-1, v));
  const tube = (pts, r, mat, parent) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 80, r, 8), mat, 0, 0, 0, parent);
  const plaque = (w, h, r) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s;
  };
  const paint = (w, h, draw) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"));
    const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; return t;
  };
  const additive = (map, color = 0xffffff, opacity = 1) => new THREE.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const softSpot = () => paint(128, 128, x => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "#fff"); g.addColorStop(.3, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  const finish = () => ({
    shell: new THREE.MeshPhysicalMaterial({ color: 0xd3cde0, roughness: .3, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .75 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x08070d, roughness: .07, clearcoat: 1, clearcoatRoughness: .03 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1b1824, roughness: .55, side: THREE.DoubleSide }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb9b5c6, roughness: .28, metalness: .5 }),
    violet: new THREE.MeshBasicMaterial({ color: 0xa27bff }), warm: new THREE.MeshBasicMaterial({ color: 0xfff6e4 }), red: new THREE.MeshBasicMaterial({ color: 0xff3d5a })
  });

  /* A self-driving car with a spinning LiDAR that paints the ground with points */
  function car() {
    const root = new THREE.Group(), me = group(root), M = finish(), spot = softSpot();
    const body = hull({
      z0: -4.1, z1: 4.1, end: 7, n: 3.6, bot: () => .36,
      top: keys([[-4.1, 1.6], [-3, 1.9], [-1, 1.94], [1.2, 1.84], [2.6, 1.72], [4.1, 1.24]]),
      wid: keys([[-4.1, 1.6], [-2.6, 1.86], [0, 1.78], [2.4, 1.86], [4.1, 1.5]])
    });
    mesh(body.geo({ rows: 110, seg: 72 }), M.shell, 0, 0, 0, me);
    const cabin = hull({
      z0: -3.3, z1: 2.35, end: 2.6, n: 2.9, taper: .26, bot: () => 1.1,
      top: keys([[-3.3, 2.3], [-1.6, 2.86], [-.2, 2.94], [1.1, 2.68], [2.35, 2.1]]), wid: () => 1.6
    });
    mesh(cabin.geo(), M.glass, 0, 0, 0, me);
    mesh(cabin.geo({ a0: .98, a1: Math.PI - .98, u0: -.5, u1: .2, lift: .025 }), M.shell, 0, 0, 0, me);

    const across = (y, w, dir, lift, curve = 0) => Array.from({ length: 25 }, (_, i) => { const x = (i / 12 - 1) * w, yy = y + curve * (i / 12 - 1) ** 2; return [x, yy, body.zAt(x, yy, dir) + dir * lift]; });
    tube(across(1.02, 1.36, 1, .005, .07), .032, M.warm, me);
    tube(across(1.28, 1.42, -1, .005, .05), .036, M.red, me);
    [1, -1].forEach(dir => {
      const pos = [], idx = [], a = 30, b = 6;
      for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const y = lerp(.56, .8, j / b), x = (i / a * 2 - 1) * lerp(1.02, 1.2, j / b); pos.push(x, y, body.zAt(x, y, dir) + dir * .012); }
      for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const p = j * (a + 1) + i; idx.push(p, p + 1, p + a + 1, p + 1, p + a + 2, p + a + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, M.dark, 0, 0, 0, me);
    });
    const lamps = [-1.14, 1.14].map(x => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spot, color: 0xfff0d6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(x, 1.06, body.zAt(x, 1.06, 1) + .12); s.scale.setScalar(1.5); me.add(s); return s; });
    [-1, 1].forEach(s => {
      const side = (y, za, zb, lift = .004) => Array.from({ length: 21 }, (_, i) => { const z = lerp(za, zb, i / 20); return [s * (body.xAt(y, z) + lift), y, z]; });
      tube(side(.66, -1.4, 1.4), .022, M.violet, me);
      [-1.25, .15, 1.35].forEach(z => tube(Array.from({ length: 12 }, (_, i) => { const y = lerp(.78, 1.55, i / 11); return [s * (body.xAt(y, z) + .001), y, z]; }), .008, M.dark, me));
      // Side cameras in place of mirrors
      const arm = mesh(new THREE.BoxGeometry(.24, .05, .1), M.dark, s * 1.6, 1.84, 1.05, me); arm.rotation.z = s * .3;
      const eye = mesh(new THREE.SphereGeometry(.1, 20, 16), M.glass, s * 1.73, 1.89, 1.07, me); eye.scale.z = 1.5;
    });
    const wheels = [[-1, 2.35], [1, 2.35], [-1, -2.4], [1, -2.4]].map(([s, z]) => {
      const arch = mesh(new THREE.CylinderGeometry(.81, .81, .5, 48), M.dark, s * 1.545, .74, z, me); arch.rotation.z = Math.PI / 2;
      const w = group(me, s * 1.62, .7, z); w.scale.set(.95, .86, .86); const w0 = w, tyre = mesh(new THREE.TorusGeometry(.62, .2, 20, 56), M.dark, 0, 0, 0, w0); tyre.rotation.y = Math.PI / 2; tyre.scale.z = 1.15;
      const rim = mesh(new THREE.CylinderGeometry(.52, .52, .3, 48), M.glass, 0, 0, 0, w); rim.rotation.z = Math.PI / 2;
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, o = mesh(new THREE.BoxGeometry(.05, .46, .12), M.steel, s * .16, Math.cos(a) * .27, Math.sin(a) * .27, w); o.rotation.x = a; }
      const hub = mesh(new THREE.CylinderGeometry(.11, .13, .1, 24), M.steel, s * .17, 0, 0, w); hub.rotation.z = Math.PI / 2;
      mesh(new THREE.TorusGeometry(.515, .014, 8, 56), M.violet, s * .165, 0, 0, w).rotation.y = Math.PI / 2;
      return w;
    });

    /* Roof sensor pod */
    const pod = group(me, 0, 2.94, -.35);
    mesh(new THREE.CylinderGeometry(.5, .62, .14, 48), M.shell, 0, .03, 0, pod);
    const lidar = group(pod, 0, .3, 0);
    mesh(new THREE.CylinderGeometry(.36, .36, .36, 48), M.glass, 0, 0, 0, lidar);
    mesh(new THREE.CylinderGeometry(.37, .34, .09, 48), M.shell, 0, .21, 0, lidar);
    mesh(new THREE.BoxGeometry(.2, .13, .02), M.violet, 0, 0, .357, lidar);

    /* LiDAR point rings on the ground */
    const pts = [], rings = 22;
    for (let r = 0; r < rings; r++) { const R = 2.9 + Math.pow(r / rings, 1.35) * 9, n = Math.round(90 + R * 20); for (let i = 0; i < n; i++) { const a = i / n * TAU; pts.push(Math.cos(a) * R, .03 + Math.max(0, Math.sin(a * 3 + R) * Math.sin(a * 7 - R * 2)) * .16 * (R - 2), Math.sin(a) * R); } }
    const cloudGeo = new THREE.BufferGeometry(); cloudGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const scan = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uS: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uT,uS;varying vec4 vC;void main(){float R=length(position.xz),a=atan(position.x,position.z);
        float s=fract((uT*3.-a)/6.28318);float hit=exp(-s*3.2);
        vC=vec4(mix(vec3(.5,.32,1.),vec3(.75,.95,1.),hit),(.3+hit*1.2)*smoothstep(11.9,6.,R));
        vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=uS*clamp(64./-v.z,1.8,6.)*(.7+hit*.6);gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(.5,.1,d));}`
    });
    const points = new THREE.Points(cloudGeo, scan); points.frustumCulled = false; root.add(points);
    const pool = mesh(new THREE.PlaneGeometry(5.5, 9), additive(spot, 0xffe9c4, .5), 0, .02, 7.2, root); pool.rotation.x = -Math.PI / 2;

    function update(t, { speed = 2.4, steer = 0 } = {}) {
      scan.uniforms.uT.value = t; lidar.rotation.y = t * 3;
      me.position.y = Math.sin(t * 2.1) * .012; me.rotation.z = steer * .05;
      wheels.forEach((w, i) => { w.rotation.order = "YXZ"; w.rotation.y = i < 2 ? steer : 0; w.rotation.x = t * speed; });
      lamps.forEach(l => { l.material.opacity = .85 + Math.sin(t * 3) * .1; });
    }
    return { root, update, height: 5, width: 9.4 };
  }

  /* A 360 camera: two fisheye lenses, and the panorama it sees wrapped around it */
  function cam360() {
    const root = new THREE.Group(), me = group(root), M = finish();
    const shellMat = new THREE.MeshPhysicalMaterial({ color: 0x221e2e, roughness: .38, clearcoat: .8, clearcoatRoughness: .2 });
    const g = new THREE.ExtrudeGeometry(plaque(1.95, 4.9, .56), { depth: .62, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 8, curveSegments: 20 }); g.translate(0, 0, -.31);
    mesh(g, shellMat, 0, 3.1, 0, me);
    const iris = paint(8, 512, x => {
      const s = x.createLinearGradient(0, 0, 0, 512); // top of the image is the centre of the lens
      [[0, "#05040a"], [.1, "#0a0818"], [.13, "#8f7dff"], [.15, "#141030"], [.24, "#241a52"], [.27, "#49a6ff"], [.285, "#140f2c"], [.36, "#321c5e"], [.41, "#c38bff"], [.425, "#0d0a1c"], [1, "#050409"]].forEach(([k, c]) => s.addColorStop(k, c));
      x.fillStyle = s; x.fillRect(0, 0, 8, 512);
    });
    const lensMat = new THREE.MeshPhysicalMaterial({ map: iris, emissive: 0xffffff, emissiveMap: iris, emissiveIntensity: .35, roughness: .05, clearcoat: 1, clearcoatRoughness: .02 });
    [1, -1].forEach(s => {
      const L = group(me, 0, 4.5, s * .42); if (s < 0) L.rotation.y = Math.PI;
      const ringOut = mesh(new THREE.CylinderGeometry(.84, .92, .16, 64), M.steel, 0, 0, .04, L); ringOut.rotation.x = Math.PI / 2;
      const ringIn = mesh(new THREE.CylinderGeometry(.76, .76, .18, 64), M.glass, 0, 0, .05, L); ringIn.rotation.x = Math.PI / 2;
      const ball = mesh(new THREE.SphereGeometry(.7, 64, 48), lensMat, 0, 0, .1, L); ball.rotation.x = Math.PI / 2; ball.scale.y = .74;
      mesh(new THREE.TorusGeometry(.8, .012, 8, 64), M.violet, 0, 0, .14, L);
    });
    const display = paint(360, 480, x => {
      const s = x.createLinearGradient(0, 0, 0, 480); s.addColorStop(0, "#1b1436"); s.addColorStop(1, "#4a3580"); x.fillStyle = s; x.fillRect(0, 0, 360, 480);
      x.fillStyle = "#f3ebdb"; x.textAlign = "center"; x.font = 'italic 400 150px "Instrument Serif", Georgia, serif'; x.fillText("360°", 188, 265);
      x.font = '600 34px "Hanken Grotesk", sans-serif'; x.fillText("Recording", 196, 62); x.fillStyle = "#ff4d68"; x.beginPath(); x.arc(92, 51, 10, 0, TAU); x.fill();
      x.strokeStyle = "rgba(243,235,219,.6)"; x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 60; i++) x.lineTo(50 + i * 4.4, 380 + Math.sin(i * .5) * 22 * Math.sin(i * .11)); x.stroke();
    });
    const scr = new THREE.ShapeGeometry(plaque(1.26, 1.68, .18), 12), uv = scr.attributes.uv, sp = scr.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, sp.getX(i) / 1.26 + .5, sp.getY(i) / 1.68 + .5);
    mesh(scr, new THREE.MeshBasicMaterial({ map: display }), 0, 2.55, .438, me);
    const btn = mesh(new THREE.CylinderGeometry(.19, .19, .05, 36), M.steel, 0, 1.28, .44, me); btn.rotation.x = Math.PI / 2;
    const rec = mesh(new THREE.SphereGeometry(.055, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff4d68 }), .6, 3.62, .43, me);
    mesh(new THREE.CylinderGeometry(.12, .12, .5, 24), M.steel, 0, .4, 0, me);

    /* What it sees */
    const view = paint(2048, 256, x => {
      const ridge = (base, amp, seed, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, 256); for (let i = 0; i <= 2048; i += 8) { const a = i / 2048 * TAU; x.lineTo(i, base - amp * (Math.sin(a * 3 + seed) * .5 + Math.sin(a * 7 + seed * 2) * .3 + Math.sin(a * 17 + seed) * .2)); } x.lineTo(2048, 256); x.fill(); };
      const s = x.createLinearGradient(0, 0, 0, 256); s.addColorStop(0, "rgba(70,48,140,.16)"); s.addColorStop(1, "rgba(150,110,240,.5)"); x.fillStyle = s; x.fillRect(0, 0, 2048, 256);
      ridge(150, 34, 1, "rgba(120,90,210,.5)"); ridge(188, 28, 4, "rgba(60,40,120,.85)"); ridge(222, 20, 7, "rgba(24,16,54,.95)");
      x.strokeStyle = "#c9b2ff"; x.lineWidth = 4; x.strokeRect(0, 2, 2048, 252);
      x.font = '500 22px "Hanken Grotesk", sans-serif'; x.fillStyle = "#e9dfff"; x.textAlign = "left";
      for (let d = 0; d < 360; d += 30) { const px = d / 360 * 2048; x.fillRect(px, 4, 2, 18); x.fillText(d + "°", px + 8, 26); }
      const person = (px, py, k) => { x.fillStyle = "#e9dfff"; x.beginPath(); x.arc(px, py - 40 * k, 11 * k, 0, TAU); x.fill(); x.beginPath(); x.moveTo(px - 17 * k, py + 30 * k); x.bezierCurveTo(px - 20 * k, py - 30 * k, px + 20 * k, py - 30 * k, px + 17 * k, py + 30 * k); x.fill(); };
      const tag = (px, py, w, h, name, c) => { x.strokeStyle = x.fillStyle = c; x.lineWidth = 3; x.strokeRect(px, py, w, h); x.fillText(name, px, py - 8); };
      [[250, 190, 1.1], [860, 200, 1], [940, 196, 1.1], [1480, 196, 1.15]].forEach(p => person(...p));
      tag(222, 128, 58, 98, "person", "#8ff0c8"); tag(832, 140, 140, 88, "person, person", "#8ff0c8"); tag(1450, 128, 62, 100, "person", "#8ff0c8");
      x.fillStyle = "#e9dfff"; x.fillRect(1162, 186, 96, 26); x.fillRect(1182, 166, 52, 24); tag(1148, 156, 124, 68, "car", "#ffd48a");
      x.fillStyle = "#e9dfff"; x.fillRect(1812, 178, 34, 44); x.fillRect(1818, 156, 22, 18); tag(1798, 146, 62, 84, "robot", "#c9a6ff");
    });
    const pano = new THREE.ShaderMaterial({
      uniforms: { uM: { value: view }, uT: { value: 0 } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform sampler2D uM;uniform float uT;void main(){vec4 c=texture2D(uM,vec2(1.-vUv.x,vUv.y));
        float sweep=exp(-fract(vUv.x-uT*.12)*9.);c.rgb+=vec3(.5,.4,.9)*sweep*.55;float a=c.a*(gl_FrontFacing?.17:.92);gl_FragColor=vec4(c.rgb,a);}`
    });
    const tilt = group(root, 0, 4.1, 0); tilt.rotation.set(.3, 0, .09);
    const band = mesh(new THREE.CylinderGeometry(3.5, 3.5, 1.75, 96, 1, true), pano, 0, 0, 0, tilt);
    function update(t) {
      pano.uniforms.uT.value = t; band.rotation.y = -t * .16; me.position.y = tilt.userData.y = Math.sin(t * 1.3) * .1; tilt.position.y = 4.1 + Math.sin(t * 1.3) * .1;
      rec.visible = Math.sin(t * 5) > -.3;
    }
    return { root, update, height: 6.3, width: 7.2 };
  }

  /* A survey drone */
  function drone() {
    const root = new THREE.Group(), me = group(root, 0, 3.1, 0), M = finish(), spot = softSpot();
    const body = hull({ z0: -1.65, z1: 1.65, end: 3, n: 2.8, top: keys([[-1.65, .42], [0, .62], [1.65, .34]]), bot: keys([[-1.65, -.12], [0, -.34], [1.65, -.2]]), wid: keys([[-1.65, .62], [.2, .86], [1.65, .66]]) });
    mesh(body.geo(), M.shell, 0, 0, 0, me);
    mesh(body.geo({ a0: .95, a1: Math.PI - .95, u0: -.35, u1: .62, lift: .012 }), M.glass, 0, 0, 0, me);
    const blur = paint(256, 256, x => {
      const g = x.createRadialGradient(128, 128, 10, 128, 128, 126); g.addColorStop(0, "rgba(200,185,255,.1)"); g.addColorStop(.85, "rgba(190,170,255,.26)"); g.addColorStop(.96, "rgba(240,230,255,.6)"); g.addColorStop(1, "rgba(240,230,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    });
    const props = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
      const end = [sx * 2.3, .36, sz * 1.95];
      tube([[sx * .55, .1, sz * .75], [sx * 1.4, .2, sz * 1.35], end], .12, M.shell, me);
      mesh(new THREE.CylinderGeometry(.22, .25, .42, 32), M.dark, end[0], .42, end[2], me);
      mesh(new THREE.SphereGeometry(.07, 14, 10), sz > 0 ? M.violet : M.red, end[0], .18, end[2], me);
      const guard = mesh(new THREE.TorusGeometry(1.2, .035, 10, 72), M.shell, end[0], .66, end[2], me); guard.rotation.x = Math.PI / 2;
      const p = group(me, end[0], .7, end[2]);
      for (let k = 0; k < 2; k++) { const b = mesh(new THREE.BoxGeometry(1.08, .018, .13), M.dark, k ? .56 : -.56, 0, 0, p); b.rotation.x = k ? .2 : -.2; }
      mesh(new THREE.CylinderGeometry(.07, .09, .12, 20), M.steel, 0, .02, 0, p);
      mesh(new THREE.PlaneGeometry(2.3, 2.3), additive(blur, 0xffffff, .55), end[0], .71, end[2], me).rotation.x = -Math.PI / 2;
      p.userData.dir = i === 0 || i === 3 ? 1 : -1; return p;
    });
    [-1, 1].forEach(s => { tube([[s * .5, -.2, .6], [s * .82, -.75, .62], [s * .9, -1.02, .7]], .05, M.dark, me); tube([[s * .5, -.2, -.6], [s * .82, -.75, -.62], [s * .9, -1.02, -.7]], .05, M.dark, me); tube([[s * .9, -1.04, -1], [s * .92, -1.06, 0], [s * .9, -1.04, 1]], .055, M.dark, me); });
    // Gimbal camera
    const gim = group(me, 0, -.42, 1.25);
    mesh(new THREE.BoxGeometry(.1, .3, .1), M.dark, 0, .2, 0, gim);
    const head = group(gim, 0, -.08, .05); mesh(new THREE.SphereGeometry(.34, 36, 28), M.glass, 0, 0, 0, head);
    const lens = mesh(new THREE.CylinderGeometry(.17, .2, .2, 32), M.dark, 0, 0, .28, head); lens.rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(.15, .02, 10, 40), M.violet, 0, 0, .39, head);
    // Scanning light
    const fade = paint(4, 256, x => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "rgba(183,155,255,.55)"); g.addColorStop(1, "rgba(183,155,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 4, 256); });
    const beam = group(me, 0, -.55, 1.3); const cone = mesh(new THREE.ConeGeometry(1.5, 2.6, 48, 1, true), additive(fade, 0xffffff, .5), 0, -1.3, 0, beam);
    function update(t) {
      me.position.set(Math.sin(t * .7) * .16, 3.1 + Math.sin(t * 1.6) * .13, 0); me.rotation.set(Math.sin(t * .9) * .05, 0, -Math.cos(t * .7) * .07);
      props.forEach(p => { p.rotation.y = t * 31 * p.userData.dir; });
      const s = Math.sin(t * 1.1) * .38; beam.rotation.z = s; head.rotation.x = .5; head.rotation.y = -s;
      cone.material.opacity = .42 + Math.sin(t * 7) * .06;
    }
    return { root, update, height: 5, width: 8.6 };
  }
  return { light, pepper, rover, car, cam360, drone };
})();
