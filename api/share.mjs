// server/share.mjs
import { createHash, randomBytes } from "node:crypto";
import { isIP } from "node:net";

// src/mechanism-document.js
var record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
var documentId = (value) => typeof value === "string" ? value.trim().length > 0 : Number.isFinite(value);
function mechanismDocumentIssue(data) {
  if (!record(data)) return "The mechanism document must be an object.";
  for (const field of ["joints", "links", "elements", "dimensions", "angleMeasures"]) {
    const rows = data[field];
    if (rows != null && (!Array.isArray(rows) || rows.some((row) => !record(row)))) {
      return `The ${field} must be a list of objects.`;
    }
  }
  if (data.elements?.some((el) => el.table != null && (!Array.isArray(el.table) || el.table.some((r) => !Array.isArray(r) || !Number.isFinite(r[0]) || !Number.isFinite(r[1]))))) {
    return "A spring's table must be a list of number pairs.";
  }
  const joints = data.joints || [], links = data.links || [];
  if (joints.some((j) => !documentId(j.id) || !Number.isFinite(j.x) || !Number.isFinite(j.y))) {
    return "Every joint needs an ID and finite coordinates.";
  }
  if (joints.some((j) => j.rack != null && !(record(j.rack) && (j.rack.kind === "slider" ? documentId(j.rack.jointId) : j.rack.kind === "link" && documentId(j.rack.linkId))))) {
    return "A rack must name the slider or the link that carries it.";
  }
  if (joints.some((j) => j.guide != null && !(record(j.guide) && ["arc", "spline"].includes(j.guide.kind) && Array.isArray(j.guide.pts) && j.guide.pts.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))))) {
    return "A curved guide must be an arc or a smooth curve through a list of points.";
  }
  if (joints.some((j) => j.guide != null && !j.guide.pts.some(([x, y]) => Math.hypot(x - j.guide.pts[0][0], y - j.guide.pts[0][1]) > 1e-9))) {
    return "A curved guide needs at least two different points.";
  }
  const jointIds = new Set(joints.map((j) => j.id));
  if (jointIds.size !== joints.length || new Set(links.map((l) => l.id)).size !== links.length) {
    return "Joint and link IDs must be unique.";
  }
  for (const link of links) {
    const ids = link.joints ?? [link.j1, link.j2];
    if (!documentId(link.id) || !Array.isArray(ids) || ids.some((id) => !jointIds.has(id))) {
      return "Every link needs an ID and must refer to joints in the mechanism.";
    }
  }
  for (const field of ["theta2", "w2", "al2", "s2", "v2", "a2", "gravityMag", "gravityDir", "imgOpacity"]) {
    if (data[field] != null && !Number.isFinite(data[field])) return `The ${field} value must be a finite number.`;
  }
  if (data.scaleFactor != null && !(Number.isFinite(data.scaleFactor) && data.scaleFactor > 0)) {
    return "The length scale must be a positive finite number.";
  }
  for (const body of [...joints, ...links]) {
    if (body.loads != null && (!Array.isArray(body.loads) || body.loads.some((load) => !record(load)))) {
      return "Loads must be a list of objects.";
    }
    if (body.loads?.some((load) => "frame" in load && (load.frame !== "link" || !links.includes(body)))) {
      return "Only a link load can use the link frame.";
    }
  }
  return null;
}

// src/share.js
var SHARE_MAX_CHARS = 8e3;
var SHARE_MAX_OPEN_CHARS = 2e5;
var SHARE_MAX_JSON_CHARS = 4e5;
var SHARE_TOOLS = {
  analyzer: { name: "Analyzer", noun: "mechanism" },
  synthesizer: { name: "Synthesizer", noun: "design" },
  profiler: { name: "Profiler", noun: "cam design" },
  gears: { name: "Gears", noun: "gear design" }
};
var IS_DOC = {
  analyzer: (d) => d.kind === "kinemech" && Array.isArray(d.joints) && d.joints.length > 0 && Array.isArray(d.links),
  synthesizer: (d) => d.kind === "synthdesign",
  profiler: (d) => d.kind === "camdesign",
  gears: (d) => d.format === "kinegears"
};
var DOC_ISSUE = { analyzer: [mechanismDocumentIssue] };
var docIssue = (tool, d) => Object.hasOwn(DOC_ISSUE, tool) ? DOC_ISSUE[tool].map((f) => f(d)).find(Boolean) ?? null : null;
function safeDocument(root) {
  const stack = [[root, 0]];
  let nodes = 0;
  while (stack.length) {
    const [value, depth] = stack.pop();
    if (++nodes > 5e4 || depth > 64) return false;
    if (typeof value === "number" && !Number.isFinite(value)) return false;
    if (!value || typeof value !== "object") continue;
    for (const key of Object.keys(value)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") return false;
      stack.push([value[key], depth + 1]);
    }
  }
  return true;
}
function dropImages(value) {
  if (typeof value === "string") return /^data:image\//i.test(value) || value.startsWith("data:") && value.length > 2e3 ? null : value;
  if (Array.isArray(value)) return value.map(dropImages);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [
    k,
    k === "img" && value.kind === "kinemech" ? null : dropImages(v)
  ]));
  return value;
}
function toBase64Url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(text) {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) throw new Error("not base64url");
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
var hasStreams = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";
async function deflate(bytes) {
  const cs = new CompressionStream("deflate-raw");
  const w = cs.writable.getWriter();
  w.write(bytes).catch(() => {
  });
  w.close().catch(() => {
  });
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}
async function inflate(bytes, max) {
  const ds = new DecompressionStream("deflate-raw");
  const w = ds.writable.getWriter();
  w.write(bytes).catch(() => {
  });
  w.close().catch(() => {
  });
  const reader = ds.readable.getReader();
  const chunks = [];
  let n = 0;
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > max) {
      reader.cancel().catch(() => {
      });
      throw new Error("large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}
async function encodeShare(tool, data, { slim = null, raw = false, maxChars = SHARE_MAX_CHARS } = {}) {
  const check = Object.hasOwn(IS_DOC, tool) && IS_DOC[tool];
  if (!check || !data || typeof data !== "object") return { ok: false, reason: "tool" };
  if (!check(data)) return { ok: false, reason: "empty" };
  if (docIssue(tool, data) || !safeDocument(data)) return { ok: false, reason: "invalid" };
  const make = async (doc) => {
    const json = JSON.stringify({ t: tool, d: dropImages(doc) });
    const bytes = new TextEncoder().encode(json);
    if (bytes.length > SHARE_MAX_JSON_CHARS) return null;
    const packed = !raw && hasStreams();
    return `${packed ? 1 : 0}.${toBase64Url(packed ? await deflate(bytes) : bytes)}`;
  };
  let token = await make(data), trimmed = false;
  const max = Math.min(maxChars, SHARE_MAX_OPEN_CHARS);
  if ((!token || token.length > max) && slim) {
    const small = slim(data);
    if (small) {
      token = await make(small);
      trimmed = true;
    }
  }
  if (!token || token.length > max) return { ok: false, reason: "large", chars: token?.length, max };
  return { ok: true, token, chars: token.length, trimmed };
}
async function decodeShare(token) {
  try {
    const dot = typeof token === "string" ? token.indexOf(".") : -1;
    if (dot !== 1) return { ok: false, reason: "invalid" };
    const version = token[0], payload = token.slice(2);
    if (version !== "0" && version !== "1") return { ok: false, reason: "version" };
    if (!payload || payload.length > SHARE_MAX_OPEN_CHARS) return { ok: false, reason: payload ? "large" : "invalid" };
    let bytes = fromBase64Url(payload);
    if (version === "1") {
      if (!hasStreams()) return { ok: false, reason: "unsupported" };
      try {
        bytes = await inflate(bytes, SHARE_MAX_JSON_CHARS);
      } catch (e) {
        return { ok: false, reason: e && e.message === "large" ? "large" : "invalid" };
      }
    } else if (bytes.length > SHARE_MAX_JSON_CHARS) return { ok: false, reason: "large" };
    const env = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!env || typeof env !== "object" || !Object.hasOwn(SHARE_TOOLS, env.t) || !env.d || typeof env.d !== "object" || Array.isArray(env.d) || !IS_DOC[env.t](env.d) || docIssue(env.t, env.d)) return { ok: false, reason: "invalid" };
    if (!safeDocument(env.d)) return { ok: false, reason: "invalid" };
    return { ok: true, tool: env.t, data: dropImages(env.d) };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}

// src/gears/math.js
var GEAR_LIMITS = Object.freeze({ zMin: 6, zMax: 200, alphaMin: 10, alphaMax: 35, mMin: 0.1, mMax: 100 });
var TOOTH_SYSTEMS = Object.freeze({
  fd20: { alpha: 20, k: 1, c: 0.25 },
  fd25: { alpha: 25, k: 1, c: 0.25 },
  fd14_5: { alpha: 14.5, k: 1, c: 0.25 },
  stub20: { alpha: 20, k: 0.8, c: 0.2 }
});
var TAU = 2 * Math.PI;

// src/engine/core.js
var TAU2 = Math.PI * 2;
var isCoordinateInput = (inp) => inp.axis === "x" || inp.axis === "y";
var isRelativeInput = (inp) => inp.baseLinkId != null;
var SLIDER_ANGLE_SNAP = Math.PI / 12;
var SLIDER_ANGLE_SNAP_TOL = Math.PI / 120;

// src/cam/fit.js
var TAU3 = Math.PI * 2;

// src/cam/program.js
var PI = Math.PI;
var TAU4 = Math.PI * 2;
var D2R = Math.PI / 180;
var MT_C = 1 / (1 / 8 + 1 / (4 * PI));
var MT_S1 = MT_C / (32 * PI) - MT_C / (16 * PI * PI);
var MT_S2 = MT_S1 + MT_C / 32 + MT_C / (16 * PI);
var MT_S3 = MT_S2 + MT_C / (8 * PI * PI) + MT_C / 16 + MT_C / (16 * PI);
var MT_S4 = MT_S3 - MT_C / 32 + MT_C / 16 + MT_C / (16 * PI);
function fModTrapezoid(x) {
  const C = MT_C, k = 4 * PI;
  if (x <= 1 / 8) {
    const u2 = x;
    return [
      C * u2 / k - C * Math.sin(k * u2) / (k * k),
      C * (1 - Math.cos(k * u2)) / k,
      C * Math.sin(k * u2),
      C * k * Math.cos(k * u2)
    ];
  }
  if (x <= 3 / 8) {
    const u2 = x - 1 / 8;
    return [MT_S1 + C * u2 * u2 / 2 + C * u2 / k, C * u2 + C / k, C, 0];
  }
  if (x <= 5 / 8) {
    const u2 = x - 3 / 8, v0 = C / 4 + C / k;
    return [
      MT_S2 + C * (1 - Math.cos(k * u2)) / (k * k) + v0 * u2,
      C * Math.sin(k * u2) / k + v0,
      C * Math.cos(k * u2),
      -C * k * Math.sin(k * u2)
    ];
  }
  if (x <= 7 / 8) {
    const u2 = x - 5 / 8, v0 = C / 4 + C / k;
    return [MT_S3 - C * u2 * u2 / 2 + v0 * u2, -C * u2 + v0, -C, 0];
  }
  const u = x - 7 / 8;
  return [
    MT_S4 + C * (Math.cos(k * u) - 1) / (k * k) + C * u / k,
    -C * Math.sin(k * u) / k + C / k,
    -C * Math.cos(k * u),
    C * k * Math.sin(k * u)
  ];
}
var MS_C = 1 / (1 / (4 * PI) + 1 / (PI * PI));
var MS_SA = MS_C / (32 * PI) - MS_C / (16 * PI * PI);
var MS_SB = MS_SA + 18 * MS_C / (16 * PI * PI) + 3 * MS_C / (16 * PI);
function fModSine(x) {
  const C = MS_C, k = 4 * PI, m = 4 * PI / 3;
  if (x <= 1 / 8) {
    return [
      C * x / k - C * Math.sin(k * x) / (k * k),
      C * (1 - Math.cos(k * x)) / k,
      C * Math.sin(k * x),
      C * k * Math.cos(k * x)
    ];
  }
  if (x <= 7 / 8) {
    const u2 = x - 1 / 8;
    return [
      MS_SA + 9 * C / (16 * PI * PI) * (1 - Math.cos(m * u2)) + C * u2 / k,
      3 * C / k * Math.sin(m * u2) + C / k,
      C * Math.cos(m * u2),
      -C * m * Math.sin(m * u2)
    ];
  }
  const u = x - 7 / 8;
  return [
    MS_SB + C * (Math.cos(k * u) - 1) / (k * k) + C * u / k,
    -C * Math.sin(k * u) / k + C / k,
    -C * Math.cos(k * u),
    C * k * Math.sin(k * u)
  ];
}
var LAWS = {
  uniform: {
    key: "uniform",
    label: "Uniform (constant velocity)",
    Cv: 1,
    Ca: Infinity,
    // Ca is infinite at the ENDS, not in the interior, where f'' is identically
    // zero. The velocity jumps from 0 to h/beta at each boundary, and a jump in
    // v is infinite a. The boundary check below is what actually reports this;
    // Infinity here keeps the results table honest rather than printing 0.
    caIsBoundary: true,
    continuity: "s\u2032 jumps at both ends: unusable without blending",
    f: (x) => [x, 1, 0, 0]
  },
  parabolic: {
    key: "parabolic",
    label: "Parabolic (constant acceleration)",
    Cv: 2,
    Ca: 4,
    continuity: "s\u2033 jumps at both ends and at the midpoint",
    // The midpoint jump is INSIDE the segment, where acceleration flips from
    // +4 to -4. A boundary-only check would miss it entirely and report this
    // law as clean when run rise-to-fall with matched betas — the end jumps
    // cancel in that arrangement, so the midpoint is the only thing left to
    // find. See INTERIOR DISCONTINUITIES below.
    interiorJumps: [{ x: 0.5, order: 2 }],
    // Legacy cam evaluations take the left limit at the midpoint. Motion
    // programs explicitly request either side of this acceleration shock.
    f: (x, side = -1) => x < 0.5 || x === 0.5 && side < 0 ? [2 * x * x, 4 * x, 4, 0] : [1 - 2 * (1 - x) * (1 - x), 4 * (1 - x), -4, 0]
  },
  harmonic: {
    key: "harmonic",
    label: "Simple harmonic",
    Cv: PI / 2,
    Ca: PI * PI / 2,
    continuity: "s\u2033 jumps at both ends",
    f: (x) => {
      const c = Math.cos(PI * x), s = Math.sin(PI * x);
      return [(1 - c) / 2, PI / 2 * s, PI * PI / 2 * c, -(PI ** 3 / 2) * s];
    }
  },
  cycloidal: {
    key: "cycloidal",
    label: "Cycloidal",
    Cv: 2,
    Ca: TAU4,
    continuity: "s\u2033 continuous, s\u2034 jumps at both ends",
    f: (x) => {
      const c = Math.cos(TAU4 * x), s = Math.sin(TAU4 * x);
      return [x - s / TAU4, 1 - c, TAU4 * s, TAU4 * TAU4 * c];
    }
  },
  modTrapezoid: {
    key: "modTrapezoid",
    label: "Modified trapezoid",
    Cv: 2,
    Ca: MT_C,
    continuity: "s\u2033 continuous: the lowest peak acceleration available",
    f: fModTrapezoid
  },
  modSine: {
    key: "modSine",
    label: "Modified sine",
    Cv: MS_C / PI,
    Ca: MS_C,
    continuity: "s\u2033 continuous: the best general compromise",
    f: fModSine
  },
  poly345: {
    key: "poly345",
    label: "Polynomial 3-4-5",
    Cv: 1.875,
    Ca: 10 / Math.sqrt(3),
    continuity: "s\u2033 continuous, s\u2034 jumps at both ends",
    f: (x) => {
      const x2 = x * x, x3 = x2 * x, x4 = x3 * x, x5 = x4 * x;
      return [
        10 * x3 - 15 * x4 + 6 * x5,
        30 * x2 - 60 * x3 + 30 * x4,
        60 * x - 180 * x2 + 120 * x3,
        60 - 360 * x + 360 * x2
      ];
    }
  },
  poly4567: {
    key: "poly4567",
    label: "Polynomial 4-5-6-7",
    Cv: 2.1875,
    Ca: 420 * ((5 - Math.sqrt(5)) / 10) ** 2 * (1 - (5 - Math.sqrt(5)) / 10) ** 2 * (1 - 2 * (5 - Math.sqrt(5)) / 10),
    continuity: "s\u2034 continuous: paid for with the highest peak acceleration here",
    f: (x) => {
      const x2 = x * x, x3 = x2 * x, x4 = x3 * x, x5 = x4 * x, x6 = x5 * x, x7 = x6 * x;
      return [
        35 * x4 - 84 * x5 + 70 * x6 - 20 * x7,
        140 * x3 - 420 * x4 + 420 * x5 - 140 * x6,
        420 * x2 - 1680 * x3 + 2100 * x4 - 840 * x5,
        840 * x - 5040 * x2 + 8400 * x3 - 4200 * x4
      ];
    }
  }
};
var LAW_KEYS = Object.keys(LAWS);

// src/engine/motionprogram.js
var SPLINE = "spline";
var PROGRAM_TYPES = [...Object.keys(LAWS), SPLINE];
var isProgramType = (type) => typeof type === "string" && (type === SPLINE || Object.hasOwn(LAWS, type));
function programStructureIssue(prog) {
  const issue = (knot, message) => ({ severity: "error", kind: "structure", knot, message });
  const knots = prog?.knots;
  if (!Array.isArray(knots) || knots.length < 2) return issue(null, "A program needs at least two knots.");
  for (let i = 0; i < knots.length; i++) {
    const row = knots[i];
    if (!Array.isArray(row) || row.length < 2 || !Number.isFinite(row[0]) || !Number.isFinite(row[1])) {
      return issue(i, `Knot ${i + 1} needs a finite time and value.`);
    }
    if (row.length > 4 || [2, 3].some((k) => k < row.length && row[k] !== null && !Number.isFinite(row[k]))) {
      return issue(i, `Knot ${i + 1} can have a speed and acceleration. Use numbers or leave them blank.`);
    }
    if (i === 0 && Math.abs(row[0]) > 1e-12) return issue(i, "The first knot must be at t = 0.");
    if (i && !(row[0] > knots[i - 1][0])) return issue(i, `Knot times must increase: knot ${i + 1} is not after knot ${i}.`);
  }
  if (!(knots.at(-1)[0] > 0)) return issue(knots.length - 1, "The program period must be positive.");
  if (prog.types !== void 0) {
    if (!Array.isArray(prog.types) || prog.types.length !== knots.length - 1) return issue(null, "A program needs one motion type per interval.");
    for (let i = 0; i < prog.types.length; i++) {
      if (!isProgramType(prog.types[i])) return issue(i, `Interval ${i + 1} has an unknown motion type.`);
    }
  }
  if (prog.ends !== void 0 && prog.ends !== "rest" && prog.ends !== "periodic") return issue(null, "Program ends must be rest or periodic.");
  return null;
}
function programKnots(knots, cycle) {
  return knots.map(([t, y], i) => {
    const [, , v, a] = knots[cycle && i === knots.length - 1 ? 0 : i];
    return a != null ? [t, y, v ?? null, a] : v != null ? [t, y, v] : [t, y];
  });
}

// src/app/program-document.js
function readProgramDocument(data, defaults = { T: 1, cycle: true }) {
  const fail = (message) => ({ ok: false, message });
  const mechanismIssue = mechanismDocumentIssue(data);
  if (mechanismIssue) return fail(mechanismIssue);
  const rawClock = data.clock === void 0 ? {} : data.clock;
  if (!record(rawClock)) return fail("The program timing data must be an object.");
  const clock = { T: rawClock.T === void 0 ? defaults.T : rawClock.T, cycle: rawClock.cycle === void 0 ? defaults.cycle : rawClock.cycle };
  if (!Number.isFinite(clock.T) || !(clock.T > 0)) return fail("The program period T must be a positive finite number.");
  if (typeof clock.cycle !== "boolean") return fail("Repeat every T must be true or false.");
  const clockT = data.clockT === void 0 ? 0 : data.clockT;
  if (!Number.isFinite(clockT) || clockT < 0) return fail("The current time must be a nonnegative finite number.");
  const raw = data.programs === void 0 ? [] : data.programs;
  if (!Array.isArray(raw)) return fail("The motion programs must be a list.");
  const programs = [], ids = /* @__PURE__ */ new Set();
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i], where = `Motion program ${i + 1}`;
    if (!record(p)) return fail(`${where} must be an object.`);
    if (typeof p.id !== "string" || !p.id.trim() || ids.has(p.id)) return fail(`${where} needs a unique input ID.`);
    ids.add(p.id);
    if (p.kind !== "rotation" && p.kind !== "translation") return fail(`${where} must drive a rotation or translation.`);
    if (!documentId(p.kind === "rotation" ? p.linkId : p.jointId)) return fail(`${where} needs an input link or slider ID.`);
    if ("axis" in p && (p.kind !== "translation" || !isCoordinateInput(p) || "slot" in p || "datumLinkId" in p)) {
      return fail(where + " needs an x or y coordinate without a slider datum or slot.");
    }
    if (p.kind === "translation" && p.datumLinkId != null && !documentId(p.datumLinkId)) return fail(`${where} has an invalid slider datum link ID.`);
    if ("baseLinkId" in p && (p.kind !== "rotation" || !documentId(p.baseLinkId))) {
      return fail(where + " needs a valid base link for a rotation.");
    }
    if (p.slot !== void 0 && (p.kind !== "translation" || p.slot !== 1 && p.slot !== 2)) return fail(`${where} has an invalid slot number.`);
    const issue = programStructureIssue(p);
    if (issue) return fail(`${where}: ${issue.message}`);
    const last = p.knots.length - 1;
    if (Math.abs(p.knots[last][0] - clock.T) > 1e-9 * clock.T) return fail(`${where} must end at the program duration T.`);
    const knots = programKnots(p.knots, clock.cycle);
    knots[0][0] = 0;
    knots[last][0] = clock.T;
    if (knots.some(([t], k) => k && !(t > knots[k - 1][0]))) return fail(`${where}: knot times must increase between 0 and T.`);
    programs.push({ ...p, knots, types: p.types === void 0 ? new Array(last).fill(SPLINE) : [...p.types], ends: p.ends ?? "periodic" });
  }
  const legacyDatum = programs.find((p) => p.kind === "rotation" && !isRelativeInput(p))?.linkId ?? null;
  for (const p of programs) {
    if (p.kind === "translation" && !isCoordinateInput(p) && p.datumLinkId === void 0) p.datumLinkId = legacyDatum;
  }
  return { ok: true, data: { ...data, programs, clock, clockT } };
}

// src/share-policy.js
var SHARE_TTL_SECONDS = 7 * 24 * 60 * 60;
var SHARE_TTL_DAYS = SHARE_TTL_SECONDS / 86400;
var SHARE_ID_LENGTH = 12;
var SHARE_CREATE_PER_HOUR = 20;
var SHARE_LOOKUP_PER_TEN_MINUTES = 100;
var SHARE_CREATES_PER_DAY = 100;
var SHARE_LOOKUPS_PER_DAY = 1e3;
var SHARE_ID_PATTERN = `[A-Za-z0-9_-]{${SHARE_ID_LENGTH}}`;
var isShareId = (id) => typeof id === "string" && new RegExp(`^${SHARE_ID_PATTERN}$`).test(id);

// server/share.mjs
var MAX_BODY = SHARE_MAX_OPEN_CHARS + 100;
var STORAGE_VERSION = 2;
var HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer"
};
var reply = (status, body, headers = {}) => new Response(body == null ? null : JSON.stringify(body), { status, headers: { ...HEADERS, ...headers } });
var LIMIT_SCRIPT = `
local n = tonumber(redis.call('GET', KEYS[1]) or '0')
if n >= tonumber(ARGV[1]) then return {1, math.max(1, redis.call('TTL', KEYS[1]))} end
local total = tonumber(redis.call('GET', KEYS[2]) or '0')
if total >= tonumber(ARGV[3]) then return {2, tonumber(ARGV[4])} end
if redis.call('INCR', KEYS[1]) == 1 then redis.call('EXPIRE', KEYS[1], ARGV[2]) end
if redis.call('INCR', KEYS[2]) == 1 then redis.call('EXPIRE', KEYS[2], ARGV[4]) end
return {0, 0}`;
var MAX_LOCAL_KEYS = 4096;
function remember(map, key, value) {
  if (!map.has(key) && map.size >= MAX_LOCAL_KEYS) map.delete(map.keys().next().value);
  map.set(key, value);
}
function allowedOrigin(request) {
  const origin = request.headers.get("origin");
  return !origin || origin === "null" || origin === new URL(request.url).origin || origin === "https://kinemech.app" || origin === "https://www.kinemech.app";
}
async function readBody(request) {
  if (Number(request.headers.get("content-length")) > MAX_BODY) throw new RangeError();
  if (!request.body) throw new SyntaxError();
  const reader = request.body.getReader(), chunks = [];
  let length = 0, timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    reader.cancel().catch(() => {
    });
  }, 5e3);
  try {
    for (; ; ) {
      const { done, value } = await reader.read();
      if (timedOut) throw new DOMException("body timeout", "TimeoutError");
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BODY) {
        reader.cancel().catch(() => {
        });
        throw new RangeError();
      }
      chunks.push(value);
    }
  } finally {
    clearTimeout(timer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function createShareHandler({
  env = process.env,
  fetcher = globalThis.fetch,
  now = Date.now,
  newId = () => randomBytes(SHARE_ID_LENGTH * 3 / 4).toString("base64url")
} = {}) {
  const bursts = /* @__PURE__ */ new Map(), blocked = /* @__PURE__ */ new Map(), dailyBlocked = /* @__PURE__ */ new Map();
  async function redis(command) {
    const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
    const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
    if (!url || !token || !url.startsWith("https://")) throw new Error("storage unavailable");
    const r = await fetcher(url.replace(/\/$/, ""), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(5e3),
      cache: "no-store"
    });
    if (!r.ok) throw new Error("storage unavailable");
    const body = await r.json();
    if (!body || body.error || !Object.hasOwn(body, "result")) throw new Error("storage unavailable");
    return body.result;
  }
  async function limit(bucket, mode) {
    const time = now(), localKey = `${mode}:${bucket}`;
    const dayUntil = dailyBlocked.get(mode) || 0, ipUntil = blocked.get(localKey) || 0;
    const until = Math.max(dayUntil, ipUntil);
    if (until > time) return { reason: dayUntil > time ? "quota" : "rate", seconds: Math.ceil((until - time) / 1e3) };
    const day = Math.floor(time / 864e5), remaining = Math.ceil(((day + 1) * 864e5 - time) / 1e3);
    const made = mode === "create";
    const r = await redis([
      "EVAL",
      LIMIT_SCRIPT,
      2,
      `share-rate:${localKey}`,
      `share-budget:${mode}:${day}`,
      made ? SHARE_CREATE_PER_HOUR : SHARE_LOOKUP_PER_TEN_MINUTES,
      made ? 3600 : 600,
      made ? SHARE_CREATES_PER_DAY : SHARE_LOOKUPS_PER_DAY,
      remaining
    ]);
    if (!Array.isArray(r) || r.length !== 2 || ![0, 1, 2].includes(r[0]) || !Number.isInteger(r[1]) || r[1] < 0) throw new Error("storage unavailable");
    if (!r[0]) return null;
    const seconds = Math.max(1, Math.min(r[1], 86400));
    if (r[0] === 2) dailyBlocked.set(mode, time + seconds * 1e3);
    else remember(blocked, localKey, time + seconds * 1e3);
    return { reason: r[0] === 2 ? "quota" : "rate", seconds };
  }
  const refused = (r) => reply(429, { ok: false, error: r.reason }, { "Retry-After": String(r.seconds) });
  return async function handle(request) {
    if (!allowedOrigin(request)) return reply(403, { ok: false, error: "origin" });
    if (request.method === "OPTIONS") return reply(204, null);
    if (request.method !== "POST" && request.method !== "GET") return reply(405, { ok: false, error: "method" }, { Allow: "GET, POST, OPTIONS" });
    if (env.SHARE_DISABLED === "1") return reply(503, { ok: false, error: "unavailable" });
    const rawIp = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
    const bucket = createHash("sha256").update(isIP(rawIp) ? rawIp : "unknown").digest("hex");
    const time = now(), burst = bursts.get(bucket);
    const recent = burst && burst.until > time ? burst : { count: 0, until: time + 6e4 };
    recent.count++;
    remember(bursts, bucket, recent);
    if (recent.count > 60) return refused({ reason: "rate", seconds: Math.max(1, Math.ceil((recent.until - time) / 1e3)) });
    try {
      if (request.method === "GET") {
        const id = new URL(request.url).searchParams.get("id");
        if (!isShareId(id)) return reply(400, { ok: false, error: "invalid" });
        const blockedIds = (env.SHARE_BLOCKED_IDS || "").split(",").map((s) => s.trim());
        if (blockedIds.includes(id)) return reply(404, { ok: false, error: "expired" });
        const denied2 = await limit(bucket, "lookup");
        if (denied2) return refused(denied2);
        const raw = await redis(["GET", `share:${id}`]);
        if (!raw) return reply(404, { ok: false, error: "expired" });
        const saved = JSON.parse(raw);
        if (!Number.isSafeInteger(saved.expiresAt) || saved.expiresAt <= now()) return reply(410, { ok: false, error: "expired" });
        let token = saved.token;
        if (saved.version !== STORAGE_VERSION) {
          const decoded2 = await decodeShare(token);
          if (!decoded2.ok || decoded2.tool === "analyzer" && !readProgramDocument(decoded2.data).ok) {
            return reply(400, { ok: false, error: "invalid" });
          }
          const clean = await encodeShare(decoded2.tool, decoded2.data, { maxChars: SHARE_MAX_OPEN_CHARS });
          if (!clean.ok) return reply(400, { ok: false, error: "invalid" });
          token = clean.token;
        }
        return reply(200, { ok: true, token, expiresAt: saved.expiresAt });
      }
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") || "")) return reply(415, { ok: false, error: "content-type" });
      let body;
      try {
        body = await readBody(request);
      } catch (e) {
        return reply(
          e instanceof RangeError ? 413 : e.name === "TimeoutError" ? 408 : 400,
          { ok: false, error: e instanceof RangeError ? "large" : e.name === "TimeoutError" ? "timeout" : "invalid" }
        );
      }
      if (typeof body?.token !== "string" || body.token.length > SHARE_MAX_OPEN_CHARS) return reply(400, { ok: false, error: "invalid" });
      const denied = await limit(bucket, "create");
      if (denied) return refused(denied);
      const decoded = await decodeShare(body.token);
      if (!decoded.ok) return reply(decoded.reason === "large" ? 413 : 400, { ok: false, error: decoded.reason });
      if (decoded.tool === "analyzer" && !readProgramDocument(decoded.data).ok) return reply(400, { ok: false, error: "invalid" });
      const made = await encodeShare(decoded.tool, decoded.data, { maxChars: SHARE_MAX_OPEN_CHARS });
      if (!made.ok) return reply(413, { ok: false, error: "large" });
      const expiresAt = now() + SHARE_TTL_SECONDS * 1e3;
      for (let attempt = 0; attempt < 4; attempt++) {
        const id = newId();
        if (!isShareId(id)) throw new Error("invalid generated ID");
        const result = await redis(["SET", `share:${id}`, JSON.stringify({ version: STORAGE_VERSION, token: made.token, expiresAt }), "EX", SHARE_TTL_SECONDS, "NX"]);
        if (result === "OK") return reply(201, { ok: true, id, expiresAt });
        if (result !== null) throw new Error("storage unavailable");
      }
      throw new Error("ID collision");
    } catch {
      return reply(503, { ok: false, error: "unavailable" });
    }
  };
}
var share_default = { fetch: createShareHandler() };
export {
  createShareHandler,
  share_default as default
};
