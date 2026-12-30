import {aged,openDoor,ruin} from './decay.js';
// Building landmarks. All local fronts face +Z. Roofs share a bent sheet-metal
// section so that panel seams, collars and the silhouette match across LODs.
const sides = [-1, 1]
const pi = Math.PI
const oak = '#995334', honey = '#bf7742', beam = '#653d2e', seam = '#58342b'
const iron = '#46505b', dark = '#30333d', zinc = '#878b86', light = '#fff1c8'
const brass = '#f6a92b', gold = '#ffcf54', cream = '#f2cf95', clay = '#b45736'
const reds = ['#c34836', '#d75139', '#ba4232', '#d9593e', '#e46043', '#c94838']
const blues = ['#427e93', '#5f97a2', '#598f9e', '#548698', '#629eae', '#4c8397']

function bolt(k, x, y, z, r, side = 1) {
  k.cyl(x, y, z, r, r * 0.82, dark, 8, pi / 2)
  k.cyl(x, y, z + side * r * 0.46, r * 0.7, r * 0.76, zinc, 6, pi / 2)
}

function roof(k, lod, fx, eave, z, w, h, d, colors, trim, endWall, stage=0) {
  const half = w / 2
  const first = z + d / 2, last = z - d / 2
  const arc = (u, depth, lift) => {
    const t = pi * (u - 0.5)
    return [fx + (half + lift) * Math.sin(t), eave + (h + lift) * Math.cos(t), depth]
  }
  const n = [20, 12, 6][lod]
  const thick = Math.min(0.21, w * 0.033)
  const band = Math.min(0.4, w * 0.065)
  const ridge = band * 0.48
  const pad = w * 0.037

  function shell(z0, z1, amount, color, edge) {
    for (let j = 0; j < n; ++j) {
      const a = j / n, b = (j + 1) / n
      const left = arc(a, z0, amount), right = arc(b, z0, amount)
      const next = arc(b, z1, amount), prev = arc(a, z1, amount)
      // Missing sheet sections leave the collar and ridge attached.
      const torn=stage===2&&edge===undefined&&lod!==2&&z0<z+d*.38&&z1>z-d*.4;
      if(torn&&a>=.54&&a<.78)continue
      k.quad(left, right, next, prev, color)
      if (edge !== undefined) {
        k.quad(arc(a, z0, edge), arc(b, z0, edge), right, left, color)
        k.quad(arc(b, z1, edge), arc(a, z1, edge), prev, next, color)
      }
    }
  }

  // Close the gables behind the collars. Use a fan to avoid degenerate
  // triangles at the spring points of the arch.
  for (let j = 0; j < n; ++j) {
    const a = j / n, b = (j + 1) / n
    k.tri([fx, eave, first - pad], arc(b, first - pad, 0), arc(a, first - pad, 0), endWall)
    k.tri([fx, eave, last + pad], arc(a, last + pad, 0), arc(b, last + pad, 0), endWall)
  }

  if (lod === 2) {
    shell(first, last, 0, colors[1])
  } else {
    const count = d > 6 ? 7 : 5
    const span = d / count
    for (let j = 0; j < count; ++j) {
      const start = first - span * j
      shell(start, start - span, 0, colors[j % colors.length])
      if (j > 0 && lod === 0) {
        shell(start + 0.026, start - 0.026, 0.016, seam)
        shell(start + 0.023, start + 0.004, 0.022, colors[4])
        for (const u of [0.16, 0.84]) {
          const [x, y, zz] = arc(u, start, 0.025)
          k.ball(x, y, zz, 0.055, 0.055, 0.055, brass, 6)
        }
      }
    }
    for (const side of sides) {
      k.box(fx + side * (half - 0.11), eave - 0.006, z, 0.24, 0.15, d - 0.08, seam)
    }
  }
  if(stage===2&&lod!==2){
    k.box(fx,eave+.021,z,w*.925,.063,d*.81,'#322a2a');
    for(const s of [-.18,.06,.22]){
      const zz=z+d*s;
      for(let j=0;j<3;j++){
        k.beam(arc(.5+.1*j,zz,-.091),arc(.6+.1*j,zz,-.091),.11,.126,seam);
      }
    }
  }
  for (const side of sides) {
    const a = side === 1 ? first + 0.04 : last + band
    const b = side === 1 ? first - band : last - 0.04
    shell(a, b, 0.072, trim, lod === 2 ? -0.15 : -thick)
    if (lod === 0) {
      shell(a - 0.028, a - 0.058, 0.08, light)
      shell(b + 0.058, b + 0.028, 0.08, light)
      for (const u of [0.115, 0.235, 0.36, 0.64, 0.765, 0.885]) {
        const [x, y, zz] = arc(u, (a + b) / 2, 0.083)
        k.ball(x, y, zz, 0.063, 0.063, 0.063, iron, 6)
      }
    }
    if (lod === 2) continue
    for (const position of [0, 0.5, 1]) {
      const [x, y] = arc(position, 0, -thick * 0.23)
      const size = band * 1.46, back = side === -1
      k.box(x, y, (a + b) / 2, size, size, band + 0.17, brass, lod || back ? 0 : 0.08)
      const tip = (a + b) / 2 + side * (band + 0.17) / 2
      if (lod === 0) bolt(k, x, y, tip, size * 0.24, side)
      else if (!back) k.box(x, y, tip, size * 0.42, size * 0.42, 0.064, iron)
    }
  }
  k.box(fx, eave + h + 0.041, z, ridge * 2, 0.12, d, trim)
  if (lod === 0) {
    for (let j = 1; j < 6; j++) {
      k.cyl(fx, eave + h + 0.117, first - d * j / 6, 0.067, 0.07, iron, 6)
    }
  }
}

function structure(k, lod, x, z, w, h, d, wall, posts, footing) {
  k.box(x, h / 2, z, w, h, d, wall)
  if (lod === 2) return
  k.box(x, 0.2, z, w + 0.09, 0.4, d + 0.09, footing)
  k.box(x, h - 0.085, z, w + 0.14, 0.18, d + 0.14, beam)
  const post = w * 0.066
  for (const i of sides) for (const j of sides) {
    const cx = x + (w / 2 - 0.04) * i, cz = z + (d / 2 - 0.04) * j
    k.box(cx, h * 0.54, cz, post, h * 0.92, post, posts)
    const shoe = post + 0.11
    k.box(cx, 0.24, cz, shoe, 0.48, shoe, iron, lod === 0 ? 0.025 : 0)
    if (lod === 0) {
      k.box(cx, 0.48, cz, shoe + 0.027, 0.065, shoe + 0.027, zinc)
      bolt(k, cx, 0.24, cz + j * shoe / 2, 0.069, j)
      k.box(cx, h - 0.28, cz, post + 0.076, 0.12, post + 0.076, oak)
    }
  }
}

function planter(k, x, z, shift) {
  k.cyl(x, 0.245, z, 0.198, 0.46, clay, 9, 0, 0, 0, 0.276)
  k.cyl(x, 0.45, z, 0.302, 0.095, '#e99556', 9)
  k.cyl(x, 0.502, z, 0.252, 0.03, seam, 9)
  for (let j = 0; j < 5; ++j) {
    const a = j * 2 * pi / 5
    k.rod([x, 0.51, z], [x + 0.22 * Math.sin(a), 0.71 + 0.125 * (j % 2), z + 0.18 * Math.cos(a)], 0.076, j % 2 ? '#58903b' : '#79b83a', 5)
    if (j % 2) k.ball(x + Math.sin(a) * 0.18, 0.862, z + Math.cos(a) * 0.15, 0.098, 0.094, 0.092, shift ? '#ffdfa1' : '#ff8b5a', 6)
  }
}

function windowFrame(k, lod, w, h, lantern) {
  k.box(0, 0, 0.04, w + 0.23, h + 0.23, 0.11, beam)
  k.box(0, 0, 0.1, w, h, 0.07, dark)
  k.box(0, 0, 0.14, w - 0.102, h - 0.1, 0.042, lantern ? '#ffc265' : '#5c929c')
  if (lod) return
  k.box(0, 0, 0.17, 0.07, h, 0.061, oak)
  k.box(0, 0.036, 0.17, w, 0.072, 0.062, oak)
  k.box(0, -(h + 0.16) / 2, 0.126, w + 0.32, 0.125, 0.284, cream)
  k.box(0, (h + 0.134) / 2, 0.083, w + 0.3, 0.126, 0.23, honey)
}

// The location of the chimney mouth is returned in local coordinates for smoke.
export function cottage(k, lod, variant = 0) {
  const stage=variant>>3
  const alt=(variant&7)%3
  k=aged(k,stage||1)
  const wall = ['#eaba83', '#f4d69f', '#ecd29f'][alt]
  const roofPanels = alt === 1 ? ['#b84d32', '#db653d', '#c55639', '#d85e3e', '#e1754d'] : reds
  const door = ['#39808e', '#657e50', '#408f9d'][alt]
  const z = -0.19, h = 2.33, d = 3.58, w = 4.3, front = z + d / 2
  const doorX = [0.1, -0.53, 0.47][alt]
  const stackX = alt === 2 ? 0.67 : -0.72, stackZ = z - 0.64
  if(stage===3)return ruin(k,lod,alt,w,d,h,z,wall,roofPanels[2])
  structure(k, lod, 0, z, w, h, d, wall, oak, '#90624a')
  roof(k, lod, 0, h, z, 4.95, 1.27, 4.18, roofPanels, alt ? cream : gold, beam, stage)
  k.box(doorX, 0.988, front + 0.071, 1.46, 1.976, 0.22, beam)
  for(const side of sides)openDoor(k,lod,doorX+.297*side,1.003,front+.229,.596,1.634,door,-side,.965)
  k.cyl(stackX, 3.837, stackZ, 0.31, 0.98, iron, lod === 2 ? 6 : 12)
  if (lod !== 2) {
    if (lod === 1) {
      k.box(0, 2.711, front + 0.19, 0.52, 0.365, 0.085, gold)
      if (alt === 0) k.group(-1.278, 1.265, front, 0, 0, 0, () => windowFrame(k, lod, 0.548, 0.661, !stage))
    }
    k.cyl(stackX, 3.641, stackZ, 0.416, 0.158, '#794930', 12)
    k.cyl(stackX, 4.3, stackZ, 0.39, 0.165, cream, 12)
    k.cyl(stackX, 4.392, stackZ, 0.258, 0.026, dark, 12)
    k.box(doorX, 0.094, front + 0.46, 1.57, 0.188, 0.74, zinc, lod ? 0 : 0.056)
    k.box(doorX, 2.024, front + 0.11, 1.71, 0.185, 0.245, cream)
    if (alt !== 1) {
      const cloth = alt ? '#ffad38' : '#468b92'
      k.box(doorX, 2.064, 2.0, 1.83, 0.091, 0.86, cloth, 0, 0.245)
      k.box(doorX, 1.915, 2.425, 1.85, 0.135, 0.092, cloth)
      for (let j = -1; j <= 1; ++j) {
        k.box(doorX + j * 0.516, 2.098, 2.01, 0.228, 0.055, 0.858, light, 0, 0.245)
        k.box(doorX + j * 0.516, 1.914, 2.461, 0.228, 0.135, 0.029, cream)
      }
      if (lod === 0) {
        for (let i of sides) k.beam([doorX + i * 0.74, 1.59, front], [doorX + i * 0.74, 1.957, 2.394], 0.081, 0.086, oak)
      }
    }
    for (const s of sides) {
      k.group(s * w / 2, 1.315, z, 0, s * pi / 2, 0, () => windowFrame(k, lod, 1.18, 0.97, !stage&&s === 1))
    }
    if (lod === 0) {
      for (let i of sides) {
        k.box(doorX + i * 0.663, 1.011, front + 0.17, 0.115, 1.905, 0.152, cream)
        for (let j of sides) {
          k.box(i * w / 2, 1.25, z + j * 1.24, 0.081, 1.778, 0.141, honey)
        }
      }
      const p = alt === 2 ? -1 : 1
      const v = -p * 1.278
      if (alt === 0) k.group(v, 1.265, front, 0, 0, 0, () => windowFrame(k, lod, 0.548, 0.661, !stage))
      else {
        k.box(p * 1.212, 1.411, front + 0.072, 0.433, 0.492, 0.173, beam)
        k.box(p * 1.212, 1.411, front + 0.153, 0.344, 0.401, 0.092, gold)
        k.box(p * 1.212, 1.665, front + 0.175, 0.472, 0.104, 0.26, iron)
      }
      k.group(0, 2.715, front + 0.11, 0, 0, 0, () => windowFrame(k, lod, 0.528, 0.372, !stage))
      k.cyl(stackX, 4.14, stackZ, 0.327, 0.09, dark, 12)
    }
  }
  if(!stage)return [stackX, 4.413, stackZ]
}

function bale(k, x, y, z, lod) {
  k.cyl(x, y, z, 0.476, 1.21, '#e7a42c', 10, pi / 2)
  if (lod) return
  for (const i of sides) k.cyl(x, y, z + i * 0.346, 0.488, 0.072, honey, 10, pi / 2)
  k.cyl(x, y, z + 0.608, 0.376, 0.034, '#fec749', 10, pi / 2)
  k.cyl(x, y, z + 0.63, 0.267, 0.031, '#e3a029', 10, pi / 2)
  k.cyl(x, y, z + 0.65, 0.191, 0.028, '#ffc342', 10, pi / 2)
  k.cyl(x, y, z + 0.667, 0.066, 0.027, honey, 9, pi / 2)
}

export function barn(k, lod, variant = 0) {
  const stage=variant>>3
  k=aged(k,stage)
  const x = -1.02, w = 5.4, d = 6.18, front = d / 2, h = 3.68
  structure(k, lod, x, 0, w, h, d, '#943d30', cream, oak)
  roof(k, lod, x, h, 0, 5.98, 2.21, 6.9, variant % 2 ? ['#396577','#538193','#4c7d89','#5b8c93','#497480'] : ['#a7382e', '#bf4836', '#b94837', '#be3f2f', '#cf5944'], light, '#964336', stage)

  // Paired sliding barn doors with offset boards and diagonal bracing.
  k.box(x, 1.538, front + 0.074, 3.603, 3.076, 0.15, stage?'#241f22':seam)
  if (lod !== 2) k.box(x, 3.063, front + 0.181, 4.28, 0.196, 0.283, cream)
  for (const sign of sides) {
    const slide=stage?(stage===1?.57:.816):0
    const cx = x + sign * (0.85+slide)
    const centre = x + sign * slide
    k.box(cx, 1.482, front + 0.174, 1.644, 2.93, 0.096, '#ca4c32')
    k.beam([centre + sign * 0.068, 1.435, front + 0.276], [centre + sign * 1.594, 0.124, front + 0.276], 0.168, 0.106, light)
    k.beam([centre + sign * 0.068, 1.435, front + 0.276], [centre + sign * 1.594, 2.819, front + 0.276], 0.168, 0.106, light)
    if (lod === 2) continue
    for (const offset of [0.109, 1.61]) {
      k.box(centre + sign * offset, 1.48, front + 0.299, 0.149, 2.93, 0.141, light)
    }
    for (const y of [0.111, 2.849]) k.box(cx, y, front + 0.264, 1.6, 0.158, 0.119, cream)
    if (lod === 0) {
      for (let j = 0; j < 4; j++) {
        k.box(centre + sign * (0.328 + 0.335 * j), 1.49, front + 0.222, 0.015, 2.75, 0.022, '#862f22')
      }
      for (const y of [0.382, 2.59]) {
        k.box(centre + sign * 1.706, y, front + 0.372, 0.419, 0.126, 0.071, iron)
        bolt(k, centre + sign * 1.631, y, front + 0.404, 0.05)
      }
      k.box(centre + sign * 0.156, 1.504, front + 0.41, 0.125, 0.39, 0.11, iron)
      for (let i = 0; i < 15; ++i) {
        k.box(x + sign * (w / 2 + 0.005), 2.003, (i - 7) * 0.37, 0.026, 3.12, 0.346, ['#a74130','#af4e39','#af4339'][i % 3])
      }
      k.box(x + sign * (w / 2 + 0.053), 1.94, 0, 0.152, 3.48, 0.206, cream)
      for (const j of sides) {
        k.group(x + sign * (w / 2 + 0.04), 1.946, j * 1.48, 0, sign * pi / 2, 0, () => windowFrame(k, lod, 1.37, 1.11))
      }
    }
  }
  if (lod !== 2) {
    k.group(x, 4.251, front + 0.168, 0, 0, 0, () => windowFrame(k, lod, 1.13, 0.923))
    if (lod === 0) {
      k.box(x, 4.25, front + 0.363, 1.302, 1.052, 0.105, cream)
      k.box(x, 4.25, front + 0.438, 1.064, 0.812, 0.086, dark)
      for (let j = -2; j <= 2; j++) {
        k.box(x, 4.25 + j * 0.143, front + 0.495, 0.984, 0.064, 0.133, zinc, 0, 0.251)
      }
      if(!stage)planter(k, x + 2.096, 3.433, false)
      if(!stage)planter(k, x - 2.096, 3.433, true)
    }
  }

  // Lean-to on the right. The abandoned barns keep the loading area empty.
  k.box(3.008, 2.903, 0, 2.963, 0.156, 5.97, '#bb6044', 0, 0, 0, -0.302)
  for (const j of sides) k.box(4.09, 1.258, j * 2.759, 0.228, 2.516, 0.25, honey)
  if (lod === 2) return
  k.box(4.09, 2.381, 0, 0.235, 0.256, 5.965, beam)
  k.box(4.09, 1.258, 0, 0.219, 2.516, 0.218, honey)
  k.box(4.397, 2.489, 0, 0.092, 0.215, 6, '#cc784e')
  for (const j of sides) {
    k.box(4.09, 0.227, j * 2.759, 0.327, 0.454, 0.345, iron)
    k.box(3.02, 2.829, j * 2.929, 2.937, 0.193, 0.156, honey, 0, 0, 0, -0.302)
    if(!stage)bale(k, 2.829 + j * 0.495, 0.471, 2.243, lod)
  }
  if(!stage)bale(k, 2.829, 1.272, 2.243, lod)
  if (lod === 0) {
    for (let i = -4; i <= 4; ++i) {
      k.box(3.014, 2.989, i * 0.642, 2.948, 0.056, 0.039, seam, 0, 0, 0, -0.302)
    }
    for (const j of sides) {
      k.beam([4.09, 1.699, j * 2.759], [4.09, 2.389, j * 2.029], 0.136, 0.158, oak)
      if(stage)continue
      k.cyl(3.563, 0.478, -1.356 + 0.498 * j, 0.428, 0.956, honey, 10)
      for (const y of [0.168, 0.813]) k.cyl(3.563, y, -1.356 + 0.498 * j, 0.445, 0.123, iron, 10)
    }
  }
}

export function shop(k, lod, variant = 0) {
  const w = 5.17, h = 2.72, d = 4.708, front = d / 2
  const door = variant % 2 ? '#ef9e29' : '#edab36'
  structure(k, lod, 0, 0, w, h, d, '#365566', cream, iron)
  roof(k, lod, 0, h, 0, 5.99, 1.841, 5.457, blues, light, iron)
  k.box(0, 1.274, front + 0.081, 4.002, 2.548, 0.214, dark)
  k.box(0, 1.159, front + 0.178, 3.603, 2.318, 0.159, door)
  if (lod === 2) return
  for (const sign of sides) {
    k.box(sign * 1.979, 1.292, front + 0.212, 0.269, 2.584, 0.262, light)
    k.box(sign * 1.984, 0.276, front + 0.223, 0.367, 0.552, 0.352, iron)
    k.group(sign * w / 2, 1.541, 0, 0, sign * pi / 2, 0, () => {
      for (const x of sides) k.group(x * 0.979, 0, 0, 0, 0, 0, () => windowFrame(k, lod, 1.268, 0.874, true))
    })
    k.box(sign * (w / 2 + 0.066), 1.443, 0, 0.198, 2.5, 0.16, zinc)
  }
  for (let j = 1; j < 6; j++) {
    const y = 0.382 * j
    k.box(0, y, front + 0.27, 3.614, 0.039, 0.034, '#995322')
    if (!lod) k.box(0, y - 0.048, front + 0.278, 3.606, 0.031, 0.037, '#ffd171')
  }
  k.box(0, 2.561, front + 0.16, 4.301, 0.265, 0.384, cream)
  k.box(0, 0.084, front + 0.278, 3.68, 0.168, 0.083, iron)
  if (lod === 1) k.box(0, 3.331, front + 0.209, 1.69, 0.711, 0.233, brass)
  if (lod === 0) {
    k.box(0, 0.361, front + 0.282, 0.453, 0.134, 0.141, iron)
    for (const sign of sides) {
      k.box(sign * 2.382, 1.914, front + 0.278, 0.286, 0.531, 0.321, iron)
      k.box(sign * 2.382, 1.914, front + 0.372, 0.222, 0.366, 0.189, '#ffcf6b')
      k.box(sign * 2.382, 2.179, front + 0.324, 0.351, 0.098, 0.357, zinc)
      for (const y of [0.254, 1.211, 2.15]) bolt(k, sign * 1.978, y, front + 0.365, 0.077)
      k.box(sign * (w / 2 + 0.041), 0.755, 0, 0.087, 0.113, d, brass)
      k.box(sign * (w / 2 + 0.041), 2.375, 0, 0.087, 0.113, d, zinc)
    }
    // Spanner plaque above the shutter.
    k.box(0, 3.331, front + 0.209, 1.69, 0.711, 0.233, brass, 0.085)
    k.box(0, 3.331, front + 0.283, 1.436, 0.56, 0.162, iron, 0.063)
    k.group(0, 3.325, front + 0.38, 0, 0, 0.226, () => {
      k.box(0, 0, 0, 0.769, 0.091, 0.065, light)
      k.ring(-0.386, 0, 0, 0.109, 0.043, light, 10, 5)
      for (const j of sides) {
        k.beam([0.26, 0, 0], [0.344, j * 0.094, 0], 0.068, 0.07, light)
        k.box(0.402, j * 0.094, 0, 0.139, 0.069, 0.074, light)
      }
    })
  }
}
