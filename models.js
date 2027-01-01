// 3D characters built from code: Pepper the robot and the WRO rover.
// Each returns { root, update(time, options) }. Both stand on y = 0 and face +z.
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
  return { light, pepper, rover };
})();
