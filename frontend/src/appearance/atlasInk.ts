// Pen paths and stippling adapted from the approved INCAS atlas drawing.
const tau = Math.PI * 2;
const { sin, cos } = Math;

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function atlasInk(b: CanvasRenderingContext2D, seed: number, sea: boolean, mobile: boolean) {
  const rand = random(seed);
  function line(x: number, y: number, u: number, v: number) {
    b.beginPath();
    b.moveTo(x, y);
    b.lineTo(u, v);
    b.stroke();
  }
  function stain(x: number, y: number, r: number, opacity: number) {
    b.save();
    b.translate(x, y);
    b.scale(1, 0.94);
    b.rotate(-0.27);
    b.fillStyle = "#954509";
    b.strokeStyle = "#8c4517";
    const points: [number, number][] = [];
    for (let i = 0; i < 320; i++) {
      const z = (tau * i) / 320,
        rr = r * (1 + 0.012 * sin(6 * z) + 0.006 * sin(13 * z) + 0.004 * sin(29 * z) + 0.006 * rand());
      points.push([rr * cos(z), rr * sin(z)]);
    }
    b.globalAlpha = opacity * 0.28;
    b.beginPath();
    for (let point of points) b.lineTo(...point);
    b.closePath();
    b.fill();
    for (let i = 0; i < 320; i++) {
      let z = (i * tau) / 320,
        factor = 0.45 + 0.25 * cos(z * 4) + 0.25 * sin(z * 9);
      for (let j = 0; j < 5; j++) {
        let width = 0.3 + rand() * 2.9,
          rim = 1 + rand() * 0.035;
        b.globalAlpha = opacity * (0.04 + rand() * factor * 0.39);
        b.lineWidth = width;
        b.beginPath();
        for (let k = -3; k <= 3; k++) {
          let [u, v] = points[(i + k + 320) % 320];
          b.lineTo(rim * u, rim * v);
        }
        b.stroke();
      }
    }
    b.restore();
  }
  function pen(path: string, alpha = 0.25, weight = 1) {
    b.globalAlpha = alpha;
    b.lineWidth = weight;
    b.stroke(new Path2D(path));
  }
  function grove(x: number, y: number, k: number) {
    const rand = random(587);
    b.save();
    b.translate(x, y);
    b.scale(k, k);
    for (const [x0, y0, height] of [
      [-50, 16, 14],
      [-37, 9, 21],
      [-26, 14, 15],
      [-18, 1, 18],
      [-7, 6, 25],
      [7, 4, 16],
      [19, 12, 24],
      [28, 11, 15],
      [40, 14, 16],
      [-13, 21, 20],
      [1, 17, 14],
      [11, 22, 18],
      [51, 19, 10],
    ]) {
      b.save();
      b.translate(x0, y0);
      b.rotate(rand() * 0.18 - 0.09);
      b.scale(height / 20, height / 20);
      b.globalAlpha = 0.25 + rand() * 0.13;
      b.lineWidth = 0.96;
      line(0, -20, 0, -1);
      for (let j = 0; j < 4; j++) {
        let y = -19 + j * 3.5;
        for (let sign of [-1, 1]) {
          b.beginPath();
          b.moveTo(0, y);
          b.quadraticCurveTo(sign * 1.6, y + 3, sign * (2 + j * 1.13), y + 4 + rand());
          b.stroke();
          line(0, y + 0.9, sign * (1 + j * 0.82), y + 4 + rand());
        }
      }
      b.globalAlpha = 0.25;
      line(-3, 0, 2.2, 0);
      b.restore();
    }
    b.restore();
  }
  function range() {
    b.save();
    b.strokeStyle = "#77461f";
    pen("M-8 -86 Q22 -82 40 -105 C62 -125 75 -99 113 -116 Q133 -121 151 -105", 0.16, 0.83);
    pen(
      "M-8 -92 Q22 -90 39 -111 Q53 -124 66 -119 M85 -116 Q104 -117 113 -121 Q134 -129 147 -116",
      0.11,
      0.82,
    );
    pen("M-8 -33 C20 -38 23 -21 71 -28 Q135 -42 173 -12 Q199 4 216 -9 T253 6", 0.18, 0.92);
    pen("M38 -21 C80 -10 107 -42 165 -9 Q181 1 199 4", 0.16, 0.85);
    const rand = random(seed + 49);
    function peak(x: number, y: number, z: number) {
      b.save();
      b.translate(x, y);
      b.scale(z, z);
      const outline = new Path2D(
        "M-42 2 Q-32 -2 -25 -13 L-19 -16 L-12 -26 L-8 -27 L-2 -38 L1 -40 L6 -32 L10 -29 Q15 -20 20 -17 L23 -16 L28 -10 Q34 -2 43 2",
      );
      b.globalAlpha = 0.985;
      b.fillStyle = "#f2e3c4";
      b.fill(outline);
      b.lineWidth = 1.28;
      b.globalAlpha = 0.44;
      b.stroke(outline);
      pen(
        "M1 -39 L0 -31 L3 -28 L0 -19 Q8 -13 8 -6 M-10 -25 L-9 -21 L-4 -25 L0 -22 M4 -26 L10 -20 L11 -22 L17 -17",
        0.38,
        1.04,
      );
      pen("M-19 -14 L-25 -5 M-12 -16 L-19 -6 M-9 -12 L-14 -6 M-1 -17 L-5 -7", 0.23, 0.87);
      for (let i = 0; i < 11; i++) {
        const yy = -27 + i * 1.99,
          xx = (yy + 30) * 0.26 + 2.5;
        b.globalAlpha = 0.29 + rand() * 0.16;
        b.lineWidth = 0.9;
        line(xx, yy, xx + Math.min(16, 3 + i) + rand() * 3, yy + 5 + rand() * 2);
      }
      pen("M15 -15 L31 -4 M18 -11 L26 -4 M-37 5 Q-21 1 -11 4 M-3 5 L20 5 M26 5 L37 5", 0.25, 1.05);
      b.restore();
    }
    peak(13, -63, 0.71);
    peak(67, -62, 0.94 + 0.27 * rand());
    peak(109, -67, 0.66 + rand() * 0.22);
    peak(42, -44, 0.82);
    peak(90, -47, 0.88);
    peak(139, -43, 0.65);
    if (!mobile) grove(178, -43, 0.57);
    b.restore();
  }
  function stream() {
    b.save();
    b.strokeStyle = "#754522";
    pen(
      "M-175 -8 C-161 14 -124 6 -114 21 S-76 25 -82 48 C-85 61 -68 65 -52 63 C-31 60 -49 90 -21 91 Q-7 92 6 115",
      0.34,
      1.15,
    );
    pen(
      "M-169 -8 C-156 11 -121 4 -111 19 S-73 24 -79 49 Q-79 62 -52 59 C-28 55 -45 86 -20 87 Q-8 88 8 108",
      0.28,
      0.96,
    );
    pen(
      "M-38 -6 C-43 25 -23 20 -38 36 Q-51 49 -46 59 M-20 99 Q-10 103 -8 112 M-71 68 Q-65 71 -53 69",
      0.21,
      0.86,
    );
    if (!mobile) grove(-137, 49, 0.86);
    pen("M-206 63 C-196 72 -181 70 -171 77 S-136 78 -124 79 Q-104 81 -95 71", 0.19, 0.88);
    pen("M-191 76 Q-179 76 -171 82 M-119 84 Q-103 83 -98 79", 0.15, 0.82);
    b.restore();
  }
  function cameo() {
    b.save();
    b.strokeStyle = sea ? "#b8ddd8" : "#734523";
    if (sea) {
      pen(
        "M-10 -5 Q-2 -2 10 -5 L6 0 L-6 0 Z M0 -5 L0 -17 L5 -15 L0 -14 M-2 -14 Q-3 -10 -8 -6 L-2 -5 Z M2 -12 L7 -6 L2 -5 Z",
        0.23,
        1.04,
      );
      pen("M-14 1 L-8 1 M8 1 L13 1 M-8 3 L2 3 M4 3 L6 3", 0.18, 0.9);
    } else {
      pen(
        "M-5 0 L-3 -11 L0 -14 L3 -11 L5 0 Z M-1 0 L-1 -3 L1 -3 L1 0 M-3 -11 H3 M-9 -18 L8 -4 M-8 -3 L8 -19",
        0.252,
        1.02,
      );
      pen(
        "M-9 -18 l1 -1 l5 4 M8 -4 l-1 1 l-5 -4 M-8 -3 l-1 -1 l5 -5 M8 -19 l1 1 l-5 5 M-23 4 Q-4 -3 15 1 M-14 5 L-7 4",
        0.206,
        0.92,
      );
      b.fillStyle = "#77502e";
      for (let i = 0; i < 5; i++) {
        b.save();
        const side = i % 2 ? 1 : -1;
        b.translate(-60 + 8 * i, 29 - 5 * i + side * 2.15);
        b.rotate(-0.25 - i * 0.12 + side * 0.12);
        b.globalAlpha = 0.115 + 0.022 * i;
        b.beginPath();
        b.ellipse(1.3, 0, 2.14, 1.22, 0, 0, tau);
        b.fill();
        b.beginPath();
        b.ellipse(-2.2, 0, 0.96, 1.03, 0, 0, tau);
        b.fill();
        b.restore();
      }
    }
    b.restore();
  }
  function chartLines(x: number, y: number, r: number, rot: number) {
    b.save();
    b.translate(x, y);
    const rgb = sea ? "189,216,218" : "125,76,31";
    const g = b.createRadialGradient(0, 0, 0, 0, 0, r);
    [
      [0, 0.21],
      [0.21, 0.185],
      [0.59, 0.094],
      [1, 0],
    ].forEach(([p, a]) => g.addColorStop(p, "rgba(" + rgb + "," + a + ")"));
    b.strokeStyle = g;
    b.lineWidth = 0.74;
    b.globalAlpha = mobile ? 0.7 : 0.94;
    const n = mobile ? 8 : 12;
    for (let j = 0; j < n; j++) {
      const z = rot + (j * tau) / n;
      line(7 * cos(z), 7 * sin(z), r * cos(z), r * sin(z));
    }
    for (let d of [0.027, 0.26, 0.54]) {
      b.beginPath();
      b.arc(0, 0, r * d, 0, tau);
      b.stroke();
    }
    b.restore();
  }
  function waves(x: number, y: number) {
    b.save();
    b.translate(x, y);
    b.strokeStyle = "#8cced1";
    pen("M-10 0 q3 3 6 0 q3 3 6 0 q3 3 6 0 M-4 5 q3 3 6 0 q3 3 6 0", 0.186, 1.05);
    b.restore();
  }
  function cape(length: number, height: number, phase: number) {
    const rand = random(719 + seed + phase);
    const points: [number, number][] = [];
    for (let i = 0; i < 230; i++) {
      const t = i / 229,
        angle = t * Math.PI,
        z = t * 12 + phase;
      const envelope = sin(angle) ** 1.39;
      const x =
        -14 +
        envelope *
          length *
          (0.82 + 0.18 * sin(z) + 0.1 * cos(z * 2.35) + 0.051 * sin(i * 0.27) + 0.044 * rand());
      const y = (t - 0.5) * height + envelope * (2 * sin(i * 0.47) + 4.5 * sin(t * 34) + rand() * 2.9);
      points.push([x, y]);
    }
    b.save();
    for (let k = 2; k >= 0; k--) {
      b.beginPath();
      points.forEach(([x, y]) => b.lineTo(x + k * 5.25, y * (1 + k * 0.024)));
      b.globalAlpha = [0.36, 0.175, 0.094][k];
      b.lineWidth = k ? 0.87 : 1.04;
      b.strokeStyle = k ? "#82cad5" : "#b8cfc0";
      b.stroke();
      if (!k) {
        b.closePath();
        b.fillStyle = "#285e70";
        b.globalAlpha = 0.24;
        b.fill();
      }
    }
    waves(length * 0.86 + 9, height * 0.28);
    if (!mobile) waves(length * 0.56, -height * 0.34);
    b.restore();
  }
  function woods() {
    b.save();
    b.strokeStyle = "#77461f";
    pen("M-8 -14 Q11 -32 23 -21 T60 -19 Q90 -28 123 0 M-5 33 Q30 16 59 25 T119 20", 0.17, 0.92);
    grove(53, 0, 0.84);
    if (!mobile) grove(123, 12, 0.49);
    b.restore();
  }
  function valley() {
    b.save();
    b.strokeStyle = "#77461f";
    pen("M-4 -99 C14 -55 46 -61 37 -28 C25 19 95 -8 91 28 S35 62 47 97 Q50 112 -6 137", 0.325, 1.05);
    pen("M-6 -90 C12 -49 41 -59 34 -29 C23 22 91 -4 88 28 S33 66 44 97 Q46 109 -6 133", 0.223, 0.92);
    pen("M-9 5 Q16 13 21 29 T49 54 L56 61 M79 11 Q93 15 91 32 M31 60 Q42 47 68 46", 0.176, 0.78);
    if (!mobile) grove(80, -25, 0.5);
    b.restore();
  }
  function isles() {
    b.save();
    b.strokeStyle = "#9dcbd2";
    for (const [x, y, z] of [
      [48, 0, 0.96],
      [19, 31, 0.38],
      [87, -17, 0.3],
    ]) {
      b.save();
      b.translate(x, y);
      b.scale(z, z);
      b.rotate(-0.43);
      const outline = new Path2D(
        "M-26 -1 L-19 -5 L-19 -9 L-9 -10 L-3 -15 L6 -12 L9 -7 L21 -9 L25 -5 L17 2 L18 9 L11 8 L1 15 L-7 11 L-15 13 L-19 6 Z",
      );
      b.fillStyle = "#26596d";
      b.globalAlpha = 0.33;
      b.fill(outline);
      b.lineWidth = 1.1;
      b.stroke(outline);
      b.scale(1.16, 1.25);
      b.lineWidth = 0.71;
      b.globalAlpha = 0.15;
      b.stroke(outline);
      b.restore();
    }
    waves(105, 18);
    b.restore();
  }

  return { stain, chartLines, cameo, range, stream, woods, valley, cape, isles };
}
