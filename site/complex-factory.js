/* Santa Claws — Iconic Steampunk North Pole Complex Builders (Matched to Masterplan Concept Art)
   Dedicated high-detail micro-voxel architectural builders for the 3-Wing Interconnected
   Steampunk Grand Factory Triad, Twin Basalt Cliff Waterfalls, Curved Timber Trestle Coal &
   Crystal Mine, Sleigh Launch Runway, Town Square Lantern Picket Fence, and Reindeer Sleigh Teams!
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { createVoxelModel } from "./voxel-engine.js";

/**
 * Reusable spinning Steampunk Brass Cogwheel (mounted on factory roof ridges just like Concept #1!).
 */
export function buildRoofBrassGear(radius = 8, voxelSize = 0.22) {
  const size = radius * 2 + 5;
  const c = Math.floor(size / 2);
  const mesh = createVoxelModel(size, size, 3, voxelSize, (g, p) => {
    const brass = p.add("brass", 0xc8923c, { jitter: 0.03 });
    const brassDark = p.add("brassDark", 0x8f6224, { jitter: 0.03 });
    const iron = p.add("iron", 0x3b3f47);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - c;
        const dy = y - c;
        const r = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const tooth = Math.sin(ang * Math.max(8, Math.round(radius * 1.5))) > 0.35;
        const onRim = r >= radius - 1.7 && r <= radius;
        const onTeeth = tooth && r > radius && r <= radius + 1.4;
        const onHub = r <= 2.1;
        const onSpoke = r < radius - 1.2 && (Math.abs(dx) <= 0.85 || Math.abs(dy) <= 0.85 || Math.abs(Math.abs(dx) - Math.abs(dy)) <= 0.9);
        if (onRim || onTeeth || onHub || onSpoke) {
          const mat = onHub ? iron : onTeeth ? brassDark : brass;
          g.set(x, y, 1, mat);
          if (onRim || onHub) {
            g.set(x, y, 0, brassDark);
            g.set(x, y, 2, brassDark);
          }
        }
      }
    }
  });
  // Center pivot vertically so mesh rotates smoothly around its hub!
  const halfH = (size * voxelSize) / 2;
  mesh.children.forEach((ch) => {
    ch.position.y -= halfH;
  });
  return mesh;
}

/**
 * Wing A — Rear Central Grand Clocktower Factory Hall (tallest building in the steampunk triad).
 * Features glowing arched factory windows, round brass clockface in the snowy gable,
 * twin tall brick-and-copper smokestacks, and a giant exposed spinning brass gear on the ridge!
 */
export function buildRearClocktowerHall() {
  const group = new THREE.Group();
  const vs = 0.28;
  const hall = createVoxelModel(36, 48, 26, vs, (g, p) => {
    const stone = p.add("stone", 0x6b6762, { jitter: 0.05 });
    const log = p.add("timberDark", 0x4e311d, { jitter: 0.04 });
    const logMid = p.add("timberMid", 0x764c2e, { jitter: 0.04 });
    const brick = p.add("brick", 0x9b4133, { jitter: 0.05 });
    const copper = p.add("brass", 0xc8823c, { jitter: 0.03 });
    const iron = p.add("iron", 0x343942);
    const roof = p.add("shingle", 0x3e2d24, { jitter: 0.04 });
    const snow = p.add("snow", 0xedf5fc, { jitter: 0.02 });
    const winGlow = p.add("windowWarm", 0xffce6b, { emissive: true, bloom: 1.85 });
    const clockGlow = p.add("clockFace", 0xffe488, { emissive: true, bloom: 2.0 });

    // Heavy stone masonry base (y=0..8)
    g.fillBox(3, 0, 3, 32, 8, 22, (x, y, z) =>
      x === 3 || x === 32 || z === 3 || z === 22 ? stone : 0
    );
    // 2-story warm log-and-timber upper hall (y=9..26)
    g.fillBox(3, 9, 3, 32, 26, 22, (x, y, z) => {
      if (!(x === 3 || x === 32 || z === 3 || z === 22)) return 0;
      if (x === 3 || x === 32 || x === 12 || x === 23 || y === 9 || y === 18 || y === 26) return log;
      return y % 2 === 0 ? log : logMid;
    });
    // Protruding corner logs
    for (let y = 10; y <= 25; y += 2) {
      for (const [cx, cz] of [[2, 3], [33, 3], [2, 22], [33, 22]]) g.set(cx, y, cz, log);
    }

    // Tall Arched Glowing Multi-Pane Factory Windows on Front (+Z) & Sides
    const addTallWin = (x0, y0, w, h) => {
      g.fillBox(x0, y0, 22, x0 + w - 1, y0 + h - 1, 22, (x, y) => {
        if (x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1 || x === x0 + Math.floor(w / 2) || y === y0 + Math.floor(h / 2)) {
          return log;
        }
        return winGlow;
      });
    };
    addTallWin(6, 11, 5, 6);
    addTallWin(15, 11, 6, 7);
    addTallWin(25, 11, 5, 6);
    addTallWin(6, 19, 5, 6);
    addTallWin(15, 19, 6, 6);
    addTallWin(25, 19, 5, 6);
    // Lower stone floor warm windows
    addTallWin(7, 3, 4, 4);
    addTallWin(16, 3, 4, 4);
    addTallWin(25, 3, 4, 4);

    // Side glowing windows
    for (const sx of [3, 32]) {
      for (const wz of [7, 14]) {
        g.fillBox(sx, 11, wz, sx, 16, wz + 4, (x, y, z) =>
          y === 11 || y === 16 || z === wz || z === wz + 4 ? log : winGlow
        );
        g.fillBox(sx, 19, wz, sx, 24, wz + 4, (x, y, z) =>
          y === 19 || y === 24 || z === wz || z === wz + 4 ? log : winGlow
        );
      }
    }

    // Steep Snow-Draped Alpine Gable Roof (y=26..37)
    const cx = 17.5;
    for (let x = 2; x <= 33; x++) {
      const ry = Math.max(26, Math.floor(37 - Math.abs(x - cx) * 0.72));
      if (x >= 3 && x <= 32) {
        g.fillBox(x, 27, 3, x, ry - 1, 3, logMid);
        g.fillBox(x, 27, 22, x, ry - 1, 22, logMid);
      }
      for (let z = 2; z <= 23; z++) {
        g.set(x, ry, z, roof);
        g.set(x, ry + 1, z, snow);
      }
    }

    // Glowing Round Brass Clockface in the Front Gable!
    for (let y = 28; y <= 34; y++) {
      for (let x = 14; x <= 21; x++) {
        const r = Math.hypot(x - 17.5, y - 31);
        if (r <= 3.3) {
          g.set(x, y, 22, r >= 2.4 ? copper : clockGlow);
          if (r < 2.2) g.set(x, y, 23, r < 0.8 || (x === 18 && y >= 31) || (y === 31 && x <= 18) ? iron : clockGlow);
        }
      }
    }

    // Twin Towering Brick & Copper Industrial Smokestacks behind the ridge!
    for (const sx of [6, 26]) {
      g.fillBox(sx, 28, 4, sx + 3, 46, 7, (x, y, z) => {
        if (y === 46 && x > sx && x < sx + 3 && z > 4 && z < 7) return 0;
        return y === 45 || y === 38 ? copper : y === 44 ? iron : brick;
      });
    }
  });
  group.add(hall);

  // Giant Exposed Spinning Brass Gearwheel rising majestically behind the clocktower ridge!
  const ridgeGear = buildRoofBrassGear(9, 0.24);
  ridgeGear.position.set(0, 10.6, -1.6);
  group.add(ridgeGear);

  return {
    group,
    gears: [{ mesh: ridgeGear, speed: 0.45 }],
    chimneyLocals: [
      new THREE.Vector3(-2.8, 13.2, -2.0),
      new THREE.Vector3(2.8, 13.2, -2.0),
    ],
    colliderHalf: { x: 4.8, z: 3.4 },
    stats: hall.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Steampunk Exterior Pipe Facade, Left Brick Smokestack & Roof Cupola Tower
 * attached to the West side of Wing B (our interactive 3-floor Grand Workshop),
 * giving it the exact curved industrial boiler pipes & smokestack silhouette from Concept #1!
 */
export function buildSteampunkPipeFacade() {
  const group = new THREE.Group();
  const mesh = createVoxelModel(16, 48, 34, 0.25, (g, p) => {
    const stone = p.add("stone", 0x6b6762, { jitter: 0.05 });
    const brick = p.add("brick", 0x9b4133, { jitter: 0.05 });
    const copper = p.add("brass", 0xc87f3c, { jitter: 0.03 });
    const iron = p.add("iron", 0x3b4049, { jitter: 0.03 });
    const log = p.add("timberDark", 0x4e311d, { jitter: 0.04 });
    const snow = p.add("snow", 0xedf5fc);
    const roof = p.add("shingle", 0x402d23);
    const glow = p.add("windowWarm", 0xffce6b, { emissive: true, bloom: 1.8 });

    // Heavy stone boiler bastion on the West flank
    g.fillBox(4, 0, 5, 13, 10, 14, stone);
    // Tall Iconic Left Corner Brick Smokestack with copper bands!
    g.fillBox(5, 10, 6, 10, 45, 11, (x, y, z) => {
      if (y === 45 && x >= 6 && x <= 9 && z >= 7 && z <= 10) return 0;
      return y === 44 || y === 34 || y === 24 ? copper : y === 42 ? iron : brick;
    });

    // 4 Thick Curved Industrial Copper & Iron Steam Pipes hugging the West wall!
    for (const [pz, topY, mat] of [[16, 15, copper], [20, 17, iron], [24, 15, copper], [28, 13, iron]]) {
      g.fillBox(6, 0, pz, 9, 2, pz + 2, stone);         // Stone pipe collar
      g.fillBox(6, 2, pz, 8, topY, pz + 1, mat);        // Vertical riser pipe
      g.fillBox(6, topY - 1, pz, 14, topY, pz + 1, mat);// Elbow elbowing into Workshop wall!
      g.fillBox(6, Math.floor(topY / 2), pz, 8, Math.floor(topY / 2), pz + 1, copper); // Pipe flange ring
    }

    // Timber Cupola / Steampunk Lantern Tower perched beside the left smokestack!
    g.fillBox(10, 26, 12, 15, 34, 20, (x, y, z) => {
      if (y >= 29 && y <= 32 && (x === 10 || z === 12 || z === 20) && (z === 15 || z === 17 || x === 12)) return glow;
      return log;
    });
    g.fillBox(9, 35, 11, 15, 36, 21, roof);
    g.fillBox(9, 37, 11, 15, 37, 21, snow);
  });
  group.add(mesh);
  return {
    group,
    chimneyLocal: new THREE.Vector3(-0.2, 11.4, -2.1),
    stats: mesh.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Elevated Enclosed Windowed Timber Skybridge linking the 3 Factory Triad wings!
 */
export function buildElevatedSkybridge(lengthVoxels = 32, voxelSize = 0.25) {
  return createVoxelModel(lengthVoxels, 12, 10, voxelSize, (g, p) => {
    const log = p.add("timberDark", 0x4b2e1b, { jitter: 0.04 });
    const plank = p.add("plankLight", 0x9b6d43, { jitter: 0.04 });
    const roof = p.add("shingle", 0x3f2d23);
    const snow = p.add("snow", 0xedf5fc, { jitter: 0.02 });
    const winGlow = p.add("windowWarm", 0xffcf70, { emissive: true, bloom: 1.8 });

    // Heavy under-truss beams & deck
    g.fillBox(0, 1, 1, lengthVoxels - 1, 2, 8, plank);
    for (let x = 2; x < lengthVoxels - 2; x += 6) {
      g.fillBox(x, 0, 1, x + 1, 1, 8, log);
    }
    // Side timber walls with warm glowing gallery windows
    g.fillBox(0, 3, 1, lengthVoxels - 1, 8, 1, (x, y) =>
      y === 3 || y === 8 || x % 4 === 0 ? log : winGlow
    );
    g.fillBox(0, 3, 8, lengthVoxels - 1, 8, 8, (x, y) =>
      y === 3 || y === 8 || x % 4 === 0 ? log : winGlow
    );
    // Pitched snowy gallery roof
    g.fillBox(0, 9, 0, lengthVoxels - 1, 9, 9, roof);
    g.fillBox(0, 10, 1, lengthVoxels - 1, 10, 8, roof);
    g.fillBox(0, 11, 1, lengthVoxels - 1, 11, 8, snow);
    g.fillBox(0, 10, 0, lengthVoxels - 1, 10, 0, snow);
    g.fillBox(0, 10, 9, lengthVoxels - 1, 10, 9, snow);
  });
}

/**
 * Wing C — Front-Right Steampunk Foundry & Smelting Wing (matched directly to Concept #1!):
 * Features 3 GIANT interlocking spinning brass cogwheels along the snow roof ridge,
 * twin tall brick smokestacks, glowing multi-pane factory windows, and a roaring
 * open brick smelting furnace opening onto the Minecart Trestle!
 */
export function buildTriadFoundryWing() {
  const group = new THREE.Group();
  const vs = 0.25;
  const foundry = createVoxelModel(32, 44, 28, vs, (g, p) => {
    const stone = p.add("stone", 0x6b6762, { jitter: 0.05 });
    const log = p.add("timberDark", 0x4f321e, { jitter: 0.04 });
    const logMid = p.add("timberMid", 0x764c2e, { jitter: 0.04 });
    const brick = p.add("brick", 0x9b4133, { jitter: 0.05 });
    const copper = p.add("brass", 0xc87f3c, { jitter: 0.03 });
    const iron = p.add("iron", 0x353a42);
    const roof = p.add("shingle", 0x402d23, { jitter: 0.04 });
    const snow = p.add("snow", 0xedf5fc, { jitter: 0.02 });
    const fire = p.add("fireOrange", 0xff8c2b, { emissive: true, bloom: 2.05 });
    const fireCore = p.add("fireHot", 0xffe07d, { emissive: true, bloom: 2.2 });
    const winGlow = p.add("windowWarm", 0xffce6b, { emissive: true, bloom: 1.8 });

    // Stone lower foundry walls
    g.fillBox(3, 0, 3, 26, 8, 24, (x, y, z) =>
      x === 3 || x === 26 || z === 3 || z === 24 ? stone : 0
    );
    // Log-cabin & timber upper smelting hall
    g.fillBox(3, 9, 3, 26, 22, 24, (x, y, z) => {
      if (!(x === 3 || x === 26 || z === 3 || z === 24)) return 0;
      if (x === 3 || x === 26 || x === 14 || y === 9 || y === 16 || y === 22) return log;
      return y % 2 === 0 ? log : logMid;
    });
    // Corner log tails
    for (let y = 10; y <= 21; y += 2) {
      for (const [cx, cz] of [[2, 3], [27, 3], [2, 24], [27, 24]]) g.set(cx, y, cz, log);
    }

    // Tall Multi-Pane Warm Glowing Factory Windows (Front +Z & West -X)
    for (const wx of [6, 17]) {
      g.fillBox(wx, 11, 24, wx + 5, 19, 24, (x, y) =>
        x === wx || x === wx + 5 || y === 11 || y === 19 || x === wx + 2 || y === 15 ? log : winGlow
      );
      g.fillBox(wx, 3, 24, wx + 4, 6, 24, (x, y) =>
        x === wx || x === wx + 4 || y === 3 || y === 6 ? iron : winGlow
      );
    }
    for (const wz of [7, 15]) {
      g.fillBox(3, 11, wz, 3, 19, wz + 5, (x, y, z) =>
        z === wz || z === wz + 5 || y === 11 || y === 19 || y === 15 ? log : winGlow
      );
    }

    // Protruding Brick & Iron Roaring Smelting Furnace Hearth on East/Front-Right (+X) receiving the Coal Trestle!
    g.fillBox(25, 0, 12, 30, 11, 22, (x, y, z) =>
      y >= 10 ? snow : x === 25 || x === 30 || z === 12 || z === 22 || y === 9 ? stone : brick
    );
    // Glowing blazing open furnace maw facing +Z (front) and +X (mine trestle!)
    g.fillBox(26, 2, 22, 29, 7, 22, (x, y) => (y >= 4 && x >= 27 && x <= 28 ? fireCore : fire));
    g.fillBox(30, 2, 14, 30, 6, 19, (x, y, z) => (y >= 3 && z >= 16 && z <= 17 ? fireCore : fire));
    // Copper steam pipes feeding the hearth
    g.fillBox(27, 11, 14, 28, 19, 15, copper);
    g.fillBox(24, 18, 14, 28, 19, 15, copper);

    // Snow-Draped Pitched Gable Roof (y=22..32)
    const cx = 14.5;
    for (let x = 2; x <= 27; x++) {
      const ry = Math.max(22, Math.floor(32 - Math.abs(x - cx) * 0.78));
      if (x >= 3 && x <= 26) {
        g.fillBox(x, 23, 3, x, ry - 1, 3, logMid);
        g.fillBox(x, 23, 24, x, ry - 1, 24, logMid);
      }
      for (let z = 2; z <= 25; z++) {
        g.set(x, ry, z, roof);
        g.set(x, ry + 1, z, snow);
      }
    }
    // Round glowing gable oculus window
    g.fillBox(13, 25, 24, 16, 28, 24, (x, y) => (x === 13 || x === 16 || y === 25 || y === 28 ? log : winGlow));

    // Twin Tall Brick & Copper Smokestacks on the right side (just like Concept #1!)
    g.fillBox(22, 24, 5, 25, 43, 8, (x, y) => (y === 42 || y === 34 ? copper : y === 40 ? iron : brick));
    g.fillBox(25, 11, 6, 28, 37, 9, (x, y) => (y === 36 || y === 28 ? copper : brick));
  });
  group.add(foundry);

  // 3 GIANT Interlocking Spinning Brass Cogwheels mounted along the Foundry roof ridge (signature Concept #1 look!)
  const gearMain = buildRoofBrassGear(9, 0.22);
  gearMain.position.set(0.0, 8.7, -0.5);
  const gearFront = buildRoofBrassGear(6, 0.20);
  gearFront.position.set(1.6, 8.2, 2.0);
  gearFront.rotation.y = 0.25;
  const gearBack = buildRoofBrassGear(6, 0.20);
  gearBack.position.set(-1.6, 8.3, -2.5);
  gearBack.rotation.y = -0.2;
  group.add(gearMain, gearFront, gearBack);

  // Elevated Enclosed Skybridge #2 spanning West from Foundry -> Wing B (Grand Workshop!)
  const westBridge = buildElevatedSkybridge(34, 0.25);
  westBridge.position.set(-7.6, 4.0, 0.4);
  group.add(westBridge);

  return {
    group,
    gears: [
      { mesh: gearMain, speed: -0.55 },
      { mesh: gearFront, speed: 0.82 },
      { mesh: gearBack, speed: 0.78 },
    ],
    chimneyLocals: [
      new THREE.Vector3(2.4, 11.0, -2.1),
      new THREE.Vector3(3.2, 9.5, -1.8),
    ],
    colliderHalf: { x: 4.0, z: 3.4 },
    stats: foundry.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Twin Basalt Cliffside Waterfalls & Shimmering Arctic Lagoon Ponds
 * (Far-Left behind Sawmill + Far-Right behind Foundry/Mine — exact Concept #1 backdrop!)
 */
export function buildCliffsideWaterfalls() {
  const group = new THREE.Group();
  let totalVoxels = 0;
  let totalQuads = 0;
  const addS = (m) => {
    if (m.userData && m.userData.voxelStats) {
      totalVoxels += m.userData.voxelStats.solidVoxels;
      totalQuads += m.userData.voxelStats.exposedQuads;
    }
  };

  const makeWaterfallCliff = (w, h, d, fallX0, fallX1) =>
    createVoxelModel(w, h, d, 0.52, (g, p) => {
      const rock = p.add("basalt", 0x5c6776, { jitter: 0.05 });
      const rockDark = p.add("basaltDark", 0x3b4452, { jitter: 0.05 });
      const snow = p.add("snow", 0xebf4fc, { jitter: 0.02 });
      const water = p.add("water", 0x56b4e6, { emissive: true, bloom: 1.12, jitter: 0.03 });
      const foam = p.add("foam", 0xdcf4ff, { emissive: true, bloom: 1.35, jitter: 0.02 });

      for (let z = 0; z < d; z++) {
        for (let x = 0; x < w; x++) {
          const cliffH = Math.max(
            4,
            Math.min(h - 2, Math.round(h - 3 - Math.abs(x - w / 2) * 0.16 + Math.sin(x * 0.7) * 1.4 - z * 0.35))
          );
          const inFall = x >= fallX0 && x <= fallX1 && z >= d - 5;
          for (let y = 0; y <= cliffH; y++) {
            if (inFall && z >= d - 3) {
              g.set(x, y, z, y <= 2 || (x + y) % 4 === 0 ? foam : water);
            } else if (z <= d - 3) {
              g.set(x, y, z, y === cliffH ? snow : (x + y * 3 + z) % 3 === 0 ? rockDark : rock);
            }
          }
          // Glowing turquoise splash pool at base of waterfall
          if (x >= fallX0 - 3 && x <= fallX1 + 3 && z >= d - 4) {
            g.set(x, 0, z, x >= fallX0 && x <= fallX1 ? foam : water);
          }
        }
      }
    });

  // Left Cliff Waterfall feeding the Sawmill creek (framed clearly on the upper-left!)
  const leftFall = makeWaterfallCliff(26, 20, 12, 13, 17);
  leftFall.position.set(-28.5, 0.4, -13.5);
  leftFall.rotation.y = 0.45;
  group.add(leftFall);
  addS(leftFall);

  // Right Tall Basalt Cliff Waterfall feeding the Lagoon behind the Mine Trestle!
  const rightFall = makeWaterfallCliff(28, 23, 12, 11, 16);
  rightFall.position.set(25.5, 0.4, -15.5);
  rightFall.rotation.y = -0.35;
  group.add(rightFall);
  addS(rightFall);

  // Animated shimmering foam cubes cascading down both waterfalls
  const foamDrops = [];
  const dropGeo = new THREE.BoxGeometry(0.45, 0.65, 0.45);
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xe6f9ff, transparent: true, opacity: 0.78 });
  const fallOrigins = [
    { x: -26.8, yTop: 9.8, z: -10.8 },
    { x: 24.8, yTop: 11.4, z: -12.8 },
  ];
  fallOrigins.forEach((orig, fIdx) => {
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.userData = { orig, phase: i / 6 + fIdx * 0.23, jitterX: ((i % 3) - 1) * 0.65 };
      group.add(m);
      foamDrops.push(m);
    }
  });

  return { group, foamDrops, stats: { solidVoxels: totalVoxels, exposedQuads: totalQuads } };
}

/**
 * Upgraded East Cliffside Coal & Crystal Mine + Sweeping Curved Double Wooden Trestle Railway
 * linking straight from the Mine Portal to the Steampunk Foundry's glowing furnace!
 */
export function buildDoubleTrestleMine() {
  const group = new THREE.Group();

  // Tall Stepped Voxel Rocky Cliffside with Glowing Lantern Portal + Giant Cyan & Violet Crystal Clusters!
  const cliff = createVoxelModel(32, 28, 28, 0.34, (g, p) => {
    const rock = p.add("stone", 0x626b78, { jitter: 0.05 });
    const rockDark = p.add("cobbleDark", 0x3d4551, { jitter: 0.05 });
    const snow = p.add("snow", 0xedf5fc, { jitter: 0.02 });
    const timber = p.add("timberDark", 0x4b2e1b, { jitter: 0.04 });
    const coal = p.add("coal", 0x1e2126, { jitter: 0.02 });
    const lantern = p.add("lanternGlow", 0xffd77a, { emissive: true, bloom: 2.0 });
    const caveGlow = p.add("caveWarm", 0xffa845, { emissive: true, bloom: 1.5 });
    const crystalCyan = p.add("crystalCyan", 0x4ce8ff, { emissive: true, bloom: 2.05 });
    const crystalViolet = p.add("crystalViolet", 0xc874ff, { emissive: true, bloom: 1.9 });

    // Rugged stepped rocky mountain face
    for (let y = 0; y < 23; y++) {
      const shrink = Math.floor(y * 0.35);
      for (let z = shrink; z < 28 - shrink; z++) {
        for (let x = Math.max(5, shrink); x < 32; x++) {
          const topY = 20 - Math.floor(Math.abs(z - 14) * 0.25) + ((x * 3 + z * 5) % 2);
          if (y > topY) continue;
          g.set(x, y, z, y >= topY - 1 ? snow : (x + y + z) % 3 === 0 ? rockDark : rock);
        }
      }
    }

    // Carve wide Mine Tunnel opening facing West-South-West toward the Foundry!
    g.carveBox(5, 1, 9, 17, 11, 18);
    // Warm golden glow deep inside the mine tunnel!
    g.fillBox(15, 2, 11, 17, 8, 16, caveGlow);
    // Heavy Timber Mine Portal Arch & Crossbeams
    g.fillBox(5, 1, 8, 7, 12, 9, timber);
    g.fillBox(5, 1, 18, 7, 12, 19, timber);
    g.fillBox(5, 11, 8, 7, 12, 19, timber);
    g.fillBox(9, 1, 8, 10, 11, 9, timber);
    g.fillBox(9, 1, 18, 10, 11, 19, timber);
    g.fillBox(9, 10, 8, 10, 11, 19, timber);
    // Hanging warm mine lanterns
    g.set(5, 9, 9, lantern);
    g.set(5, 9, 18, lantern);
    g.set(10, 9, 13, lantern);

    // Dramatic Giant Glowing Cyan & Purple-Magenta Crystal Spires flanking the mine mouth!
    g.fillBox(2, 1, 3, 4, 8, 5, (x, y) => (y > 6 && x === 2 ? 0 : crystalCyan));
    g.fillBox(1, 1, 5, 2, 5, 6, crystalCyan);
    g.fillBox(2, 1, 21, 5, 9, 24, (x, y, z) => (y > 6 && z === 24 ? 0 : crystalCyan));
    g.fillBox(0, 1, 18, 3, 6, 20, crystalViolet);
    // Heaps of dark shiny coal ore beside the portal
    g.fillBox(2, 1, 14, 4, 3, 17, coal);
    g.fillBox(1, 1, 10, 3, 2, 12, coal);
  });
  group.add(cliff);

  // Sweeping Curved Elevated Timber Trestle Bridges (Front & Rear tracks bridging Mine -> Foundry!)
  const frontCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9.4, 2.55, -2.5), // Inside Wing C Foundry furnace bay
    new THREE.Vector3(-6.2, 2.45, -1.6),
    new THREE.Vector3(-3.2, 2.1, -0.5),
    new THREE.Vector3(-1.2, 1.45, 0.2),  // Enters Mine mouth
  ]);
  const rearCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9.8, 2.55, -6.2),
    new THREE.Vector3(-5.6, 2.55, -6.5),
    new THREE.Vector3(-2.0, 2.25, -5.0),
  ]);

  const woodMat = new THREE.MeshLambertMaterial({ color: 0x623e25 });
  const railMat = new THREE.MeshLambertMaterial({ color: 0xa2acb8 });
  const addTrestleCurve = (curve, steps, addBents) => {
    const tieGeo = new THREE.BoxGeometry(1.5, 0.12, 0.26);
    const railGeo = new THREE.BoxGeometry(0.11, 0.14, 0.85);
    const postGeo = new THREE.BoxGeometry(0.24, 1.0, 0.24);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const pt = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const yaw = Math.atan2(tan.x, tan.z);

      const tie = new THREE.Mesh(tieGeo, woodMat);
      tie.position.copy(pt);
      tie.rotation.y = yaw;
      group.add(tie);

      const rL = new THREE.Mesh(railGeo, railMat);
      rL.position.copy(pt).addScaledVector(right, 0.45);
      rL.position.y += 0.1;
      rL.rotation.y = yaw;
      group.add(rL);

      const rR = new THREE.Mesh(railGeo, railMat);
      rR.position.copy(pt).addScaledVector(right, -0.45);
      rR.position.y += 0.1;
      rR.rotation.y = yaw;
      group.add(rR);

      if (addBents && i % 4 === 1 && pt.y > 0.6) {
        const h = pt.y;
        for (const side of [-0.55, 0.55]) {
          const post = new THREE.Mesh(postGeo, woodMat);
          post.scale.y = h;
          post.position.copy(pt).addScaledVector(right, side);
          post.position.y = h * 0.5;
          group.add(post);
        }
        const cross = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.18), woodMat);
        cross.position.copy(pt);
        cross.position.y = h * 0.55;
        cross.rotation.y = yaw;
        group.add(cross);
      }
    }
  };
  addTrestleCurve(frontCurve, 20, true);
  addTrestleCurve(rearCurve, 14, true);

  // Two Animated Micro-Voxel Coal & Crystal Minecarts shuttling along the elevated trestle!
  const makeCart = (crystalHex) =>
    createVoxelModel(8, 6, 6, 0.15, (g, p) => {
      const iron = p.add("iron", 0x454c56);
      const coal = p.add("coal", 0x1d1f24);
      const crystal = p.add("crystal", crystalHex, { emissive: true, bloom: 1.9 });
      g.fillBox(1, 1, 1, 6, 4, 4, iron);
      g.fillBox(2, 3, 2, 5, 5, 3, coal);
      g.set(4, 5, 2, crystal);
      for (const [wx, wz] of [[2, 0], [5, 0], [2, 5], [5, 5]]) g.set(wx, 0, wz, iron);
    });
  const cart1 = makeCart(0x4ce8ff);
  const cart2 = makeCart(0xc874ff);
  group.add(cart1, cart2);

  return {
    group,
    trestleCurve: frontCurve,
    carts: [
      { mesh: cart1, offset: 0.0 },
      { mesh: cart2, offset: 0.45 },
    ],
    colliderHalf: { x: 4.5, z: 4.2 },
    stats: cliff.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Sleigh Launch Runway (cleared snow-slate strip with white dashed center markings & warm
 * vintage lampposts) + Rustic Town Square Timber Picket Fence with glowing fence-post lanterns!
 */
export function buildSleighRunwayAndFence() {
  const group = new THREE.Group();

  // Sleigh Runway angled straight out from the Sleigh Hangar at (-15.5, 0.5, 16.5) toward bottom-center!
  const runwayGroup = new THREE.Group();
  runwayGroup.position.set(-10.4, 0.525, 24.2);
  runwayGroup.rotation.y = 0.52;

  const tarmac = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 17.5),
    new THREE.MeshLambertMaterial({ color: 0x7a8899 })
  );
  tarmac.rotation.x = -Math.PI / 2;
  runwayGroup.add(tarmac);

  // Crisp White Center Runway Dashes + Side Edge Strips
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
  for (let i = -7; i <= 7; i += 2.6) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 1.35), stripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.02, i);
    runwayGroup.add(dash);
  }
  for (const sx of [-2.45, 2.45]) {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 17.2), stripeMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(sx, 0.02, 0);
    runwayGroup.add(edge);
  }

  // Warm Vintage Runway Lampposts lining both sides of the runway!
  const lampProto = createVoxelModel(3, 12, 3, 0.2, (g, p) => {
    const iron = p.add("iron", 0x333840);
    const glow = p.add("lantern", 0xffd77a, { emissive: true, bloom: 1.9 });
    g.fillBox(1, 0, 1, 1, 9, 1, iron);
    g.fillBox(0, 9, 0, 2, 10, 2, (x, y, z) => (x === 1 && z === 1 ? glow : iron));
    g.set(1, 11, 1, iron);
  });
  for (let z = -6.5; z <= 7.5; z += 4.5) {
    for (const sx of [-3.3, 3.3]) {
      const lp = lampProto.clone();
      lp.position.set(sx, 0, z);
      runwayGroup.add(lp);
    }
  }
  group.add(runwayGroup);

  // Rustic Low Timber Picket Fence with Warm Lantern Posts bordering the Town Square Plaza!
  const postMat = new THREE.MeshLambertMaterial({ color: 0x613e25 });
  const railMat = new THREE.MeshLambertMaterial({ color: 0x825736 });
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.45, 0.72), toneMapped: false });
  const addFenceRun = (x0, z0, x1, z1) => {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const segs = Math.max(2, Math.round(dist / 2.2));
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const px = x0 + (x1 - x0) * t;
      const pz = z0 + (z1 - z0) * t;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.95, 0.2), postMat);
      post.position.set(px, 0.98, pz);
      group.add(post);
      if (i % 2 === 0) {
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), lampMat);
        bulb.position.set(px, 1.58, pz);
        group.add(bulb);
      }
    }
    for (const ry of [0.82, 1.18]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, dist), railMat);
      rail.position.set((x0 + x1) / 2, ry, (z0 + z1) / 2);
      rail.rotation.y = yaw;
      group.add(rail);
    }
  };
  // Fence runs matching Concept #1: separating Sleigh Runway & Logging Road from the Town Square!
  addFenceRun(-10.5, 16.5, -1.5, 29.0);
  addFenceRun(-10.5, 10.2, -3.5, 10.2);
  addFenceRun(-25.5, 8.5, -19.5, 8.5);

  return { group };
}

/**
 * Animated Miniature Reindeer-Drawn Delivery Sleigh gliding along the snowy West Logging Road
 * (Concept #1 shows two charming reindeer sleighs running past the Sawmill and Sleigh Hangar!).
 */
export function buildReindeerSleighTeam() {
  const group = new THREE.Group();
  const team = createVoxelModel(9, 10, 24, 0.13, (g, p) => {
    const red = p.add("crimson", 0xb82428);
    const gold = p.add("gold", 0xe5b84b);
    const fur = p.add("fur", 0x7c5032, { jitter: 0.04 });
    const antler = p.add("antler", 0x452b18);
    const nose = p.add("nose", 0xff4757, { emissive: true, bloom: 1.8 });
    const green = p.add("green", 0x1b6b43);
    const skin = p.add("skin", 0xf2ccb0);

    // Sleigh at rear (z=1..10)
    g.fillBox(2, 0, 1, 2, 1, 11, gold);
    g.fillBox(6, 0, 1, 6, 1, 11, gold);
    g.fillBox(2, 2, 2, 6, 4, 9, red);
    g.fillBox(2, 5, 2, 6, 6, 3, red);
    // Tiny Driver Elf + Gift Boxes inside sleigh
    g.fillBox(3, 5, 5, 5, 6, 6, green);
    g.fillBox(3, 7, 5, 5, 8, 6, skin);
    g.fillBox(3, 9, 5, 5, 9, 6, red);
    g.fillBox(3, 5, 7, 5, 6, 8, gold);

    // Harness lines
    g.fillBox(3, 3, 10, 3, 3, 16, gold);
    g.fillBox(5, 3, 10, 5, 3, 16, gold);

    // Reindeer at front (z=16..22, facing +Z)
    g.fillBox(3, 0, 16, 3, 2, 16, fur);
    g.fillBox(5, 0, 16, 5, 2, 16, fur);
    g.fillBox(3, 0, 20, 3, 2, 20, fur);
    g.fillBox(5, 0, 20, 5, 2, 20, fur);
    g.fillBox(3, 3, 16, 5, 5, 20, fur);
    g.fillBox(4, 5, 20, 4, 7, 22, fur);
    g.set(4, 6, 23, nose); // Glowing Rudolph nose!
    g.set(3, 8, 21, antler);
    g.set(5, 8, 21, antler);
  });
  group.add(team);
  return group;
}
