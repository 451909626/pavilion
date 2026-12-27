// The home scroll: a layered ink landscape, drawn once into #scene.
// Render passes and live polling never rebuild it. Motion is CSS, so a hidden tab costs nothing.
const SW = 1600, SH = 500;
const n1 = v => Math.round(v * 10) / 10;
function seeded(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const trail = points => points.map(([x,y],i) => (i ? 'L' : 'M') + n1(x) + ' ' + n1(y)).join('');
function crag(points, rough, rand) {
  let line = points;
  for (let pass = 0; pass < 3; pass++) {
    const next = [];
    for (let i = 0; i < line.length - 1; i++) {
      const [x1,y1] = line[i], [x2,y2] = line[i+1], span = Math.hypot(x2 - x1, y2 - y1);
      next.push(line[i], [(x1 + x2) / 2 + (rand() - .5) * span * rough * .5, (y1 + y2) / 2 + (rand() - .5) * span * rough]);
    }
    next.push(line.at(-1));
    line = next;
  }
  return line;
}
// A range is a wash that thins into mist, a ridge line, slope strokes and moss dots.
function range(points, o) {
  const rand = seeded(o.seed), line = crag(points, o.rough, rand);
  let cun = '', moss = '';
  for (let i = 1; i < line.length - 1; i++) {
    const [x,y] = line[i], drop = line[i+1][1] - line[i-1][1];
    if (rand() < o.cun) {
      const len = o.reach * (.35 + rand()), lean = Math.sign(drop || 1) * len * (.2 + rand() * .45);
      cun += `M${n1(x)} ${n1(y + 1.5)}q${n1(lean * .15)} ${n1(len * .5)} ${n1(lean)} ${n1(len)}`;
    }
    if (rand() < o.moss) moss += `M${n1(x + (rand() - .5) * 6)} ${n1(y + 1)}v${n1(-2.5 - rand() * 5)}`;
  }
  const top = trail(line);
  return `<g class="range ${o.tone}"><path fill="url(#${o.wash})" d="${top}V${o.base}H${n1(line[0][0])}Z"/>
    <path class="rim" d="${top}"/><path class="cun" d="${cun}"/><path class="moss" d="${moss}"/>
    <path class="snow cap" d="${top}"/></g>`;
}
// The brook: knots are x, y and width. Banks are offset along the normal, flattened for depth.
const brookKnots = [[1130,325,4],[1050,334,8],[955,338,12],[880,349,16],[905,366,22],[990,378,28],[1060,394,34],
                    [1010,415,42],[880,428,52],[740,440,62],[620,458,76],[500,484,92],[400,524,112]];
function brook() {
  const k = brookKnots, raw = [];
  for (let i = 0; i < k.length - 1; i++) {
    const p0 = k[Math.max(i - 1, 0)], p1 = k[i], p2 = k[i+1], p3 = k[Math.min(i + 2, k.length - 1)];
    for (let s = 0; s < 8; s++) {
      const t = s / 8, t2 = t * t, t3 = t2 * t;
      raw.push([0,1,2].map(j => .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
        + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  raw.push(k.at(-1));
  return raw.map(([x,y,w],i) => {
    const a = raw[Math.max(i - 1, 0)], b = raw[Math.min(i + 1, raw.length - 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    return {x, y, w, nx:-dy / len, ny:dx / len};
  });
}
const brookSide = (s, f) => [s.x + s.nx * s.w * f, s.y + s.ny * s.w * f * .62];
function leafBlade(x, y, angle, length, girth) {
  const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = length * girth;
  const mx = x + c * length * .38, my = y + s * length * .38;
  return `M${n1(x)} ${n1(y)}Q${n1(mx - s * w)} ${n1(my + c * w)} ${n1(x + c * length)} ${n1(y + s * length)}Q${n1(mx + s * w)} ${n1(my - c * w)} ${n1(x)} ${n1(y)}Z`;
}
// Canes rise from below the frame. Leaves hang in fans from the upper joints.
function grove(stalks, rand, tone) {
  let canes = '', joints = '', twigs = '', leaves = '';
  for (const [x0, top, lean, girth] of stalks) {
    const count = Math.round((530 - top) / (36 + rand() * 12));
    let px = x0, py = 530, cane = '';
    for (let i = 1; i <= count; i++) {
      const t = i / count, y = 530 - (530 - top) * t, x = x0 + lean * t * t;
      cane += `M${n1(px)} ${n1(py - 1.8)}L${n1(x)} ${n1(y + 1.8)}`;
      joints += `M${n1(x - girth * .75)} ${n1(y)}h${n1(girth * 1.5)}`;
      if (t > .3 && rand() < .82) {
        const side = rand() < .7 ? -1 : 1, reach = 26 + rand() * 54, rise = 6 + rand() * 20;
        const tx = x + side * reach, ty = y - rise;
        twigs += `M${n1(x)} ${n1(y)}Q${n1(x + side * reach * .5)} ${n1(y - rise * 1.3)} ${n1(tx)} ${n1(ty)}`;
        for (const [lx,ly] of [[tx,ty],[x + side * reach * .55, y - rise * .9]]) {
          for (let n = 2 + Math.floor(rand() * 3); n > 0; n--) {
            leaves += leafBlade(lx, ly, 90 - side * 22 + (rand() - .5) * 96, 20 + rand() * 26, .15 + rand() * .06);
          }
        }
      }
      px = x; py = y;
    }
    canes += `<path class="cane" stroke-width="${girth}" d="${cane}"/>`;
  }
  return `<g class="grove ${tone}">${canes}<path class="joint" d="${joints}"/><path class="twig" d="${twigs}"/><path class="blade" d="${leaves}"/></g>`;
}
const dabs = (spots, rand, spread, count) => spots.map(([x,y]) => Array.from({length:count}, () =>
  `M${n1(x + (rand() - .5) * spread * 2)} ${n1(y + (rand() - .5) * spread * 1.3)}h.01`).join('')).join('');
const sage = (x, y, s, kind = '') => `<g class="sage ${kind}" transform="translate(${n1(x)} ${n1(y)}) scale(${n1(s)})">
  <path d="M-7 0Q-6.5-8.5-1-11Q5-9 7.5 0Z"/><circle cx="-.5" cy="-13.4" r="2.7"/><path class="knot" d="M-.5-16v-2.4"/></g>`;
const orchid = (x, y, s) => `<g class="orchid" transform="translate(${x} ${y}) scale(${s})">
  <path d="M0 0Q-8-34-40-46Q-12-30 0 0ZM0 0Q-2-44-22-68Q-8-40 0 0ZM0 0Q6-50 2-82Q10-46 0 0ZM0 0Q14-40 38-62Q20-34 0 0ZM0 0Q22-24 56-30Q28-16 0 0ZM0 0Q-18-16-52-14Q-22-8 0 0Z"/>
  <path class="stem" d="M3-2Q9-30 18-46"/><path class="bloom" d="M18-46q-7-3-9-9q7 1 9 9q0-8 6-11q2 7-6 11q7-3 11 1q-5 4-11-1Z"/></g>`;
const stone = (x, y, s) => `<g class="stone" transform="translate(${x} ${y}) scale(${s})">
  <path d="M-22 0L-17-13L-6-19L5-15L14-20L22-8L25 0Z"/><path class="crack" d="M-6-19L-2-8M5-15L9-5M14-20L15-10"/>
  <path class="snow" d="M-17-13L-6-19L5-15L14-20L22-8L14-16L5-11L-6-15Z"/></g>`;
function moonShape(day) {
  // The lit part follows the lunar day. A new moon still leaves a thin crescent to look at.
  const cx = 1012, cy = 172, r = 27, age = ((day || 15) - 1) / 29.53;
  const lit = Math.max(.1, (1 - Math.cos(age * 2 * Math.PI)) / 2), rx = n1(r * Math.abs(1 - 2 * lit));
  const path = `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${rx} ${r} 0 0 ${lit > .5 ? 1 : 0} ${cx} ${cy - r}Z`;
  return {path, waning: age > .5};
}
let brookFlow = [];
function sceneMarkup() {
  const rand = seeded(353);
  const layer = (name, align, body) => `<div class="ly ly-${name}"><svg viewBox="0 0 ${SW} ${SH}" preserveAspectRatio="${align} slice" focusable="false">${body}</svg></div>`;
  // Washes hold their ink near the ridge, then thin into mist towards the foot.
  const wash = (id, hold = .5) => `<linearGradient id="ink-${id}" x1="0" x2="0" y1="0" y2="1"><stop class="w-${id} a"/><stop class="w-${id} m" offset="${hold}"/><stop class="w-${id} b" offset="1"/></linearGradient>`;
  const glow = id => `<radialGradient id="ink-${id}"><stop class="w-${id} a"/><stop class="w-${id} b" offset="1"/></radialGradient>`;
  const stars = Array.from({length:64}, () => `M${n1(rand() * SW)} ${n1(rand() * rand() * 250)}h.01`).join('');

  const far = `<defs>${wash('far',.46)}${wash('mid',.5)}${wash('low',.5)}${wash('near',.55)}
      ${wash('bank',.5)}${wash('rock',.5)}${wash('roof',.6)}${glow('halo')}${glow('lamp')}${glow('blot')}</defs>
    <path class="stars" d="${stars}"/>
    <g class="orbit"><g class="orb"><circle class="halo" cx="1012" cy="172" r="92" fill="url(#ink-halo)"/>
      <circle class="sun" cx="1012" cy="172" r="29"/><path class="moon" d=""/></g></g>` +
    range([[-60,296],[60,268],[170,240],[250,252],[350,222],[450,238],[560,214],[650,246],[740,228],[830,186],[905,148],
           [960,178],[1010,214],[1075,222],[1130,172],[1190,126],[1250,158],[1330,204],[1420,186],[1520,226],[1660,208]],
          {seed:7, rough:.17, base:345, wash:'ink-far', tone:'far', cun:.34, reach:46, moss:.16});

  const mid = range([[-60,340],[40,312],[130,290],[220,304],[310,280],[400,300],[500,326],[580,350],[640,374]],
                    {seed:19, rough:.15, base:374, wash:'ink-low', tone:'low', cun:.4, reach:34, moss:.3}) +
    range([[640,374],[700,350],[770,322],[850,290],[905,246],[950,262],[1000,214],[1048,236],[1100,268],[1170,246],[1240,282],
           [1320,300],[1400,332],[1470,354],[1530,374]],
          {seed:31, rough:.2, base:374, wash:'ink-mid', tone:'mid', cun:.62, reach:58, moss:.42});

  const flow = brook(), sides = f => flow.map(s => brookSide(s, f));
  const spot = (t, f) => { const s = flow[Math.round(t * (flow.length - 1))]; return [...brookSide(s, f), s.w]; };
  const left = sides(.5), right = sides(-.5);
  brookFlow = flow;
  const groves = [];
  for (let x = 70; x < 1580; x += 60 + rand() * 150) {
    for (let n = 1 + Math.floor(rand() * 4), tx = x; n > 0; n--, tx += 9 + rand() * 12) {
      if (tx < 800 || tx > 1180) groves.push([tx, 344 + Math.sin(tx / 190) * 5 + rand() * 6]);
    }
  }
  let trunks = '', tufts = '';
  for (const [x,y] of groves) trunks += `M${n1(x)} ${n1(y + 2)}v${n1(4 + rand() * 4)}`;
  for (const [t,f] of [[.2,.9],[.28,-.95],[.36,.8],[.44,-.85],[.5,.78],[.57,-.74],[.63,.72],[.7,-.7],[.76,.66],[.83,-.64],[.9,.62],[.95,-.6]]) {
    const [x,y,w] = spot(t, f), s = Math.max(.5, w / 60);
    tufts += `M${n1(x)} ${n1(y)}q${n1(-2 * s)} ${n1(-7 * s)} ${n1(-6 * s)} ${n1(-10 * s)}M${n1(x)} ${n1(y)}q0 ${n1(-9 * s)} ${n1(1.5 * s)} ${n1(-13 * s)}M${n1(x)} ${n1(y)}q${n1(3 * s)} ${n1(-6 * s)} ${n1(7 * s)} ${n1(-9 * s)}`;
  }
  const seat = (t, f, kind) => { const [x,y,w] = spot(t, f); return sage(x, y, Math.min(1.15, Math.max(.5, w / 50)), kind); };
  const rock = (t, f, k) => { const [x,y,w] = spot(t, f); return stone(n1(x), n1(y), n1(Math.max(.28, w / 78) * k)); };
  const ground = `<path fill="url(#ink-bank)" d="M-60 356C160 334 420 348 660 340S1010 322 1260 336S1520 344 1660 334V520H-60Z"/>
    <path class="copse" d="${dabs(groves, rand, 4.5, 5)}"/><path class="copse tint" d="${dabs(groves.filter((_, i) => i % 3 === 0), rand, 4, 3)}"/>
    <path class="trunk" d="${trunks}"/>
    <path class="water" d="${trail(left)}${trail(right.slice().reverse()).replace('M','L')}Z"/>
    <path class="shore" d="${trail(left)}"/><path class="shore b" d="${trail(right)}"/>
    <path class="tuft" d="${tufts}"/>
    ${rock(.33,.78,1)}${rock(.5,-.74,.9)}${rock(.69,.7,.8)}${rock(.86,-.62,.7)}
    ${seat(.4,-1.05,'')}${seat(.55,.98,'red')}${seat(.62,-.86,'')}${seat(.74,.82,'blue')}${seat(.81,-.78,'')}
    <path class="foot" d="M-60 520V462C40 448 150 452 250 470S350 508 372 520Z"/>
    ${stone(96,478,1.5)}${orchid(176,484,.92)}${orchid(60,496,.7)}`;

  // Whatever floats is a small HTML sprite. Transform keyframes move it, so the compositor does the work.
  const cup = `<i class="cup"><b class="bob"><svg viewBox="-22 -10 44 20" focusable="false"><ellipse class="wake" cy="5" rx="17" ry="4.2"/>
    <path class="ear" d="M-15 -1.2q-5 .2 -5 2.4t5 2.2ZM15 -1.2q5 .2 5 2.4t-5 2.2Z"/>
    <ellipse class="bowl" rx="13.5" ry="6.4"/><ellipse class="wine" cy=".8" rx="10" ry="4.1"/>
    <path class="glint" d="M-7 -.6q4 -2.6 9 -2.2"/></svg></b></i>`;
  const goose = `<i class="goose"><b class="bob"><svg viewBox="-20 -17 34 24" focusable="false"><g transform="scale(-1 1)">
    <ellipse class="wake" cx="1" cy="3.5" rx="15" ry="3"/><path class="body" d="M-10 0c0 -4.5 5 -6.5 10.5 -5.5c3.5 .6 6.5 2.5 8.5 5.5c-3 2.4 -7 3.5 -11 3.5s-8 -1 -8 -3.5Z"/>
    <path class="body" d="M5.5 -3c1 -5 .2 -9 3 -11c2 -1.3 4.2 -.2 4.2 1.8c0 1.2 -.9 2.1 -2 2.3c-1.1 3.7 -1.3 5.9 -2.2 8.4Z"/>
    <path class="beak" d="M12.4 -12.4l4.3 .9l-3.9 1.5Z"/></g></svg></b></i>`;
  const float = `<div class="ly ly-float">${'<i class="streak"></i>'.repeat(10)}${goose.repeat(2)}${cup.repeat(5)}</div>`;
  const fx = '<g class="rings"></g>';

  const blossom = [[1272,364],[1238,350],[1198,362],[1172,380],[1202,420],[1222,384],[1254,396],[1286,384],[1214,402]];
  const pavilion = range([[1060,432],[1110,398],[1180,362],[1270,330],[1350,342],[1440,304],[1530,322],[1660,296]],
                         {seed:43, rough:.16, base:432, wash:'ink-near', tone:'near', cun:.6, reach:48, moss:.6}) +
    `<path class="branch" d="M1274 452C1268 428 1252 410 1232 392C1222 383 1212 376 1198 364"/>
    <path class="branch thin" d="M1250 410C1262 396 1270 384 1272 366M1232 392C1226 380 1228 366 1238 352M1214 378C1200 380 1186 376 1172 380M1244 402C1228 404 1212 410 1202 420M1262 398C1272 394 1280 390 1286 384"/>
    <path class="crown" d="${dabs(blossom, rand, 13, 16)}"/><path class="crown small" d="${dabs(blossom, rand, 17, 12)}"/>
    <path class="snow flake" d="${dabs(blossom, rand, 12, 5)}"/>
    <path class="bluff" fill="url(#ink-rock)" d="M1212 520C1218 492 1232 470 1258 458C1276 450 1298 448 1322 449L1470 447C1502 448 1530 456 1562 452L1660 446V520Z"/>
    <path class="crack" d="M1258 458C1250 474 1246 492 1248 512M1296 450C1290 466 1292 486 1286 506M1516 452C1522 470 1518 490 1526 510M1570 452C1566 468 1572 484 1568 500M1226 494C1240 490 1256 492 1270 488"/>
    <path class="snow" d="M1258 458C1276 450 1298 448 1322 449L1470 447C1502 448 1530 456 1562 452L1660 446V452L1562 458C1530 462 1502 454 1470 453L1322 455C1298 454 1276 456 1258 464Z"/>
    <path class="stair" d="M1246 462h34l-4 6h-36ZM1234 472h38l-4 7h-40ZM1222 484h42l-4 8h-44Z"/>
    <g class="kiosk"><path class="shade" d="M1312 392h146v56h-146Z"/>
      <circle class="aura" cx="1385" cy="420" r="74" fill="url(#ink-lamp)"/>
      <path class="plinth" d="M1290 448h190l9 11h-208Z"/><path class="plinth line" d="M1290 448h190M1285 453.5h200"/>
      <path class="rail" d="M1314 431h37M1314 439.5h37M1420 431h37M1420 439.5h37M1323 431v8.5M1332 431v8.5M1341 431v8.5M1429 431v8.5M1438 431v8.5M1447 431v8.5M1366 434h30M1370 434v13M1392 434v13"/>
      ${sage(1381,433.5,.82,'host')}
      <path class="pillar" d="M1308 392h6.5v56h-6.5ZM1351 392h5v56h-5ZM1415 392h5v56h-5ZM1456.5 392h6.5v56h-6.5Z"/>
      <path class="lintel" d="M1300 385.5h170v7.5h-170Z"/><path class="rail" d="M1315 398h35M1357 398h57M1421 398h35"/>
      <path class="lantern" d="M1385 393v4M1381 397h8l2 3.5v7l-2 3.5h-8l-2-3.5v-7Z"/>
      <path fill="url(#ink-roof)" d="M1385 312C1377 337 1345 357 1296 369.5Q1276 374.5 1261 363Q1269 384 1296 388L1474 388Q1501 384 1509 363Q1494 374.5 1474 369.5C1425 357 1393 337 1385 312Z"/>
      <path class="tile" d="M1385 320C1380 346 1356 368 1320 386M1385 320C1390 346 1414 368 1450 386M1385 322V387M1385 330C1372 352 1352 366 1332 373M1385 330C1398 352 1418 366 1438 373"/>
      <path class="eave" d="M1263 365Q1272 384 1296 388L1474 388Q1498 384 1507 365"/>
      <path class="finial" d="M1385 296c3 4 4.5 7 4.5 10.5 0 3-2 5-4.5 5s-4.5-2-4.5-5c0-3.5 1.5-6.5 4.5-10.5Z"/>
      <path class="snow" d="M1385 312C1377 337 1345 357 1296 369.5C1340 363 1370 349 1385 331C1400 349 1430 363 1474 369.5C1425 357 1393 337 1385 312Z"/></g>
    ${stone(1508,452,1.1)}${orchid(1332,470,.5)}${orchid(1548,486,.86)}`;

  const bamboo = grove([[1502,176,-16,3.4],[1526,96,-24,4.4],[1566,14,-42,5],[1594,126,-14,4]], seeded(11), 'back') +
    grove([[1546,34,-30,7],[1578,-24,-20,8.4],[1604,64,-36,6.2]], seeded(5), 'front');

  // Each bird is its own element so the wingbeat is a composited transform too.
  const bird = '<i><svg viewBox="-16 -10 32 12" focusable="false"><path class="wing" d="M0 0Q-6 -8 -15 -4M0 0Q6 -8 15 -4"/></svg></i>';
  const flock = `<div class="flock">${bird.repeat(5)}</div><div class="flock late">${bird.repeat(3)}</div>`;
  return `<div class="sky"></div>${layer('far','xMidYMid',far)}${layer('mid','xMidYMid',mid)}<div class="haze a"></div>
    ${layer('ground','xMidYMax',ground)}${layer('fx','xMidYMax',fx)}${float}${layer('right','xMaxYMax',pavilion)}
    ${layer('bamboo','xMaxYMax',bamboo)}<div class="haze b"></div>${flock}
    <div class="drift">${'<i><b></b></i>'.repeat(20)}</div><div class="glints">${'<i></i>'.repeat(7)}</div>`;
}

let sceneRoot = null, sceneFrame = 0, scenePointer = null, sceneMoon = -1;
const sceneActive = () => Boolean(sceneRoot) && look.canvas !== 'off' && document.body.dataset.view === 'home';
function buildScene() {
  sceneRoot = $('#scene');
  sceneRoot.innerHTML = sceneMarkup();
  const rand = seeded(1988);
  sceneRoot.querySelectorAll('.drift i').forEach((p, i) => {
    p.style.setProperty('--x', n1(4 + rand() * 92) + '%');
    p.style.setProperty('--dx', n1(-90 + rand() * 60) + 'px');
    p.style.setProperty('--d', n1(13 + rand() * 12) + 's');
    p.style.setProperty('--w', n1(-rand() * 24) + 's');
    p.style.setProperty('--s', n1(.6 + rand() * .8));
    p.style.setProperty('--r', Math.round(rand() * 360) + 'deg');
  });
  const wedge = [[54,6,1],[32,18,.86],[78,19,.9],[11,33,.74],[100,34,.78],[40,12,.9],[66,26,.76],[14,28,.7]];
  sceneRoot.querySelectorAll('.flock i').forEach((p, i) => {
    p.style.left = wedge[i][0] + 'px';
    p.style.top = wedge[i][1] + 'px';
    p.style.width = n1(30 * wedge[i][2]) + 'px';
    p.style.animationDelay = n1(-rand() * .8) + 's';
  });
  sceneRoot.querySelectorAll('.glints i').forEach(p => {
    p.style.setProperty('--x', n1(22 + rand() * 66) + '%');
    p.style.setProperty('--y', n1(52 + rand() * 34) + '%');
    p.style.setProperty('--d', n1(6 + rand() * 7) + 's');
    p.style.setProperty('--w', n1(-rand() * 9) + 's');
  });
  // The cast shadow reuses the grove generator at a larger scale. It is clipped to the page height.
  const shade = document.createElement('div');
  shade.id = 'shade';
  shade.setAttribute('aria-hidden', 'true');
  shade.innerHTML = `<svg viewBox="1180 -40 440 440" preserveAspectRatio="xMaxYMin slice" focusable="false">${
    grove([[1470,60,-150,9],[1560,-10,-210,11],[1640,90,-120,8]], seeded(29), 'cast')}</svg>`;
  sceneRoot.after(shade);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      sceneRoot.classList.toggle('away', !entries.at(-1).isIntersecting);
      tendFloat();
    }).observe(sceneRoot);
  }
  let settle;
  const frame = new ResizeObserver(() => { fitOrb(); clearTimeout(settle); settle = setTimeout(tendFloat, 140); });
  frame.observe(sceneRoot);
  frame.observe($('#verse'));
  new MutationObserver(tendFloat).observe($('#detail'), {attributes:true, attributeFilter:['open']});
  document.addEventListener('pointerdown', scenePress, {passive:true});
  document.addEventListener('pointermove', sceneMove, {passive:true});
}
// The far mountains are cropped to fill the page. Keep the sun and moon in the
// open sky beside the inscription, including on tall, narrow scrolls.
function fitOrb() {
  if (!sceneActive()) return;
  const layer = sceneRoot.querySelector('.ly-far'), orbit = layer.querySelector('.orbit');
  const box = sceneRoot.getBoundingClientRect(), verse = $('#verse').getBoundingClientRect();
  const scale = Math.max(layer.offsetWidth / SW, layer.offsetHeight / SH);
  if (!scale) return;
  const size = Math.min(scale, box.width / 560), inset = 40 * size + 14;
  const right = box.width < 940;
  let x = box.width / 2 + (1012 - SW / 2) * scale;
  if (verse.width) x = right ? Math.max(x, verse.right - box.left + inset + 16)
    : Math.min(x, verse.left - box.left - inset - 18);
  x = Math.min(x, box.width - inset);
  const y = Math.max(Math.min(112, box.height * .42), box.height / 2 + (172 - SH / 2) * scale);
  const sx = SW / 2 + (x - box.width / 2) / scale, sy = SH / 2 + (y - box.height / 2) / scale;
  orbit.setAttribute('transform', `translate(${n1(sx)} ${n1(sy)}) scale(${size / scale}) translate(-1012 -172)`);
}
// Every drifting sprite with its course: a stretch of the brook, a lateral offset, a period and a phase.
function floatPlan() {
  const rand = seeded(77), plan = [];
  sceneRoot.querySelectorAll('.streak').forEach((el, i) =>
    plan.push({el, from:.03 + rand() * .12, to:.98, side:-.36 + (i % 5) * .18 + (rand() - .5) * .06, span:11 + rand() * 9, lag:rand(), grow:.5 + rand() * .7, turn:true, peak:.3 + rand() * .3}));
  sceneRoot.querySelectorAll('.goose').forEach((el, i) =>
    plan.push({el, from:.47 + i * .035, to:.53 + i * .03, side:i ? -.17 : .13, span:27 + i * 7, lag:i * .4, grow:i ? .8 : 1, swing:true, peak:1}));
  sceneRoot.querySelectorAll('.cup').forEach((el, i) =>
    plan.push({el, from:.045, to:.8, side:.04, span:96, lag:[0,.4,.8,.2,.6][i], grow:1.25, peak:1}));
  return plan;
}
function floatFrames(item, fit) {
  const last = brookFlow.length - 1, frames = [], steps = item.swing ? 10 : 34, points = [];
  for (let i = 0; i <= steps; i++) {
    const at = (item.from + (item.to - item.from) * i / steps) * last, a = brookFlow[Math.floor(at)], b = brookFlow[Math.min(last, Math.floor(at) + 1)], f = at % 1;
    const mix = key => a[key] + (b[key] - a[key]) * f;
    const [x,y] = brookSide({x:mix('x'), y:mix('y'), w:mix('w'), nx:mix('nx'), ny:mix('ny')}, item.side);
    points.push([x * fit.s + fit.x, y * fit.s + fit.y, mix('w')]);
  }
  points.forEach(([x,y,w], i) => {
    const p = points[Math.max(i - 1, 0)], q = points[Math.min(i + 1, steps)];
    const size = (.3 + Math.pow(w / 112, .8) * 1.1) * fit.s * item.grow;
    const edge = item.swing ? 1 : Math.min(1, i / 2, (steps - i) / 3);
    frames.push({offset:i / steps, opacity:n1(edge * item.peak * 100) / 100,
      transform:`translate3d(${n1(x)}px,${n1(y)}px,0) rotate(${item.turn ? n1(Math.atan2(q[1] - p[1], q[0] - p[0]) * 57.3) : 0}deg) scale(${n1(size * 100) / 100})`});
  });
  return frames;
}
let floatPlays = [], floatFit = '';
// Idempotent. Rebuilds keyframes when the frame or tempo changed, then plays or holds everything.
function tendFloat() {
  if (!sceneRoot) return;
  const layer = sceneRoot.querySelector('.ly-float'), W = layer.offsetWidth, H = layer.offsetHeight, motion = motionNow();
  const key = [W, H, motion, look.cups].join();
  if (W && key !== floatFit && typeof layer.animate === 'function') {
    floatFit = key;
    const s = Math.max(W / SW, H / SH), fit = {s, x:(W - SW * s) / 2, y:H - SH * s}, tempo = motion === 'lively' ? .62 : 1;
    const before = new Map(floatPlays.map(play => [play.effect.target, play.currentTime]));
    for (const play of floatPlays) play.cancel();
    floatPlays = [];
    for (const item of floatPlan()) {
      // A hidden sprite would be ticked on the main thread every frame. Leave it unanimated.
      if (getComputedStyle(item.el).display === 'none') continue;
      const frames = floatFrames(item, fit);
      if (motion === 'still') {
        // A composed still: each thing rests part of the way along its course.
        const rest = frames[Math.round((frames.length - 1) * (.25 + item.lag * .6))];
        item.el.style.transform = rest.transform;
        item.el.style.opacity = item.turn ? 0 : 1;
        continue;
      }
      item.el.style.removeProperty('transform');
      item.el.style.removeProperty('opacity');
      const duration = item.span * tempo * 1000;
      const play = item.el.animate(frames, {duration, iterations:Infinity, delay:-item.lag * duration,
        direction:item.swing ? 'alternate' : 'normal', easing:item.swing ? 'ease-in-out' : 'linear'});
      if (before.has(item.el) && before.get(item.el) != null) play.currentTime = before.get(item.el);
      floatPlays.push(play);
    }
  }
  const run = sceneActive() && !document.hidden && !sceneRoot.classList.contains('away') && !$('#detail').open;
  for (const play of floatPlays) {
    if (run && play.playState === 'paused') play.play();
    else if (!run && play.playState === 'running') play.pause();
  }
}
// Called whenever preferences or the calendar change. Builds lazily, so a plain page stays light.
function syncScene() {
  if (look.canvas === 'off') return tendFloat();
  if (!sceneRoot) buildScene();
  const day = today.lunar?.day || 15;
  if (day !== sceneMoon) {
    const {path, waning} = moonShape(sceneMoon = day), moon = sceneRoot.querySelector('.moon');
    moon.setAttribute('d', path);
    moon.classList.toggle('waning', waning);
  }
  if (!look.parallax || motionNow() === 'still') {
    sceneRoot.style.removeProperty('--px');
    sceneRoot.style.removeProperty('--py');
  }
  tendFloat();
}
function scenePoint(layer, x, y) {
  const matrix = sceneRoot.querySelector(layer + ' svg').getScreenCTM();
  return matrix ? new DOMPoint(x, y).matrixTransform(matrix.inverse()) : null;
}
const near = (el, x, y, pad) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad;
};
// Hit testing happens here because the scene sits behind the page and never takes real clicks.
function sceneTarget(x, y) {
  const cup = look.cups && [...sceneRoot.querySelectorAll('.cup:not(.taken)')]
    .find(el => getComputedStyle(el).opacity > .5 && near(el.querySelector('.bowl'), x, y, 9));
  if (cup) return {kind:'cup', cup};
  if (near(sceneRoot.querySelector(document.documentElement.dataset.tone === 'night' ? '.moon' : '.sun'), x, y, 4)) return {kind:'orb'};
  if (near(sceneRoot.querySelector('.kiosk .lintel'), x, y, 34)) return {kind:'kiosk'};
  return null;
}
const sceneQuiet = 'a,button,input,select,textarea,label,summary,dialog,[role=button],.toolbar,#view,footer,#notice';
function ripple(x, y, kind, size = 1) {
  const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  group.setAttribute('class', kind);
  group.setAttribute('transform', `translate(${n1(x)} ${n1(y)}) scale(${n1(size)})`);
  group.innerHTML = kind === 'blot' ? '<circle r="44" fill="url(#ink-blot)"/>'
    : '<ellipse rx="30" ry="9"/><ellipse rx="30" ry="9"/><ellipse rx="30" ry="9"/>';
  sceneRoot.querySelector('.rings').append(group);
  setTimeout(() => group.remove(), 2600);
}
function scenePress(ev) {
  if (!sceneActive() || ev.button || ev.target.closest?.(sceneQuiet)) return;
  const box = sceneRoot.getBoundingClientRect(), {clientX:x, clientY:y} = ev;
  if (y > box.bottom - 8 || y < box.top) return;
  const hit = sceneTarget(x, y), still = motionNow() === 'still';
  const at = still ? null : scenePoint('.ly-fx', x, y);
  if (hit?.kind === 'cup') {
    const line = nextVerse();
    if (!still) {
      hit.cup.classList.add('taken');
      setTimeout(() => hit.cup.classList.remove('taken'), 3200);
    }
    if (at && look.ripple) ripple(at.x, at.y + 3, 'ring', .5 + (at.y - 320) / 240);
    if (!look.verse || !$('#verse').offsetParent) toast('一觞一咏 · ' + line);
    return;
  }
  if (hit?.kind === 'orb') {
    const order = ['dawn','day','dusk','night'], next = order[(order.indexOf(document.documentElement.dataset.tone) + 1) % 4];
    setLook('tone', next);
    toast('时辰 · ' + {dawn:'晨', day:'昼', dusk:'暮', night:'夜'}[next]);
    return;
  }
  if (still) return;
  if (hit?.kind === 'kiosk') {
    const kiosk = sceneRoot.querySelector('.kiosk');
    kiosk.classList.remove('lit');
    void kiosk.getBoundingClientRect();
    kiosk.classList.add('lit');
    return;
  }
  if (!at || !look.ripple) return;
  const wet = sceneRoot.querySelector('.water');
  let onWater = false;
  try { onWater = wet.isPointInFill(new DOMPoint(at.x, at.y)); } catch { onWater = false; }
  const grove = scenePoint('.ly-bamboo', x, y);
  if (!onWater && grove && grove.x > 1470) {
    const canes = sceneRoot.querySelector('.ly-bamboo');
    canes.classList.remove('rustle');
    void canes.getBoundingClientRect();
    canes.classList.add('rustle');
    return;
  }
  if (onWater) ripple(at.x, at.y, 'ring', Math.max(.35, .45 + (at.y - 320) / 190));
  else if (at.y > 90) ripple(at.x, at.y, 'blot', .7 + (at.y / SH) * .6);
}
function sceneMove(ev) {
  if (ev.pointerType === 'touch' || !sceneActive()) return;
  scenePointer = ev;
  sceneFrame ||= requestAnimationFrame(() => {
    sceneFrame = 0;
    const box = sceneRoot.getBoundingClientRect(), {clientX:x, clientY:y, target} = scenePointer;
    const inside = y < box.bottom - 8 && y >= box.top, still = motionNow() === 'still';
    if (look.parallax && !still) {
      const reach = y < box.bottom + 120;
      sceneRoot.style.setProperty('--px', reach ? n1((x / innerWidth - .5) * 20) / 10 : 0);
      sceneRoot.style.setProperty('--py', reach ? n1(Math.min(1, y / Math.max(box.bottom, 1)) * 10 - 5) / 5 : 0);
    }
    const hit = inside && !target.closest?.(sceneQuiet) && sceneTarget(x, y);
    document.documentElement.classList.toggle('reach', Boolean(hit && (!still || hit.kind !== 'kiosk')));
  });
}
