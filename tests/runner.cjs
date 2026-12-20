'use strict';

const fs = require('node:fs');
const vm = require('node:vm');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const [apk, output, levelId, scenario] = process.argv.slice(2);

// Both packages use stored ZIP entries. Locate them via the central directory.
const buf = fs.readFileSync(apk);
const files = Object.create(null);
let i = buf.readUInt32LE(buf.length - 6);
while (buf.readUInt32LE(i) === 0x02014b50) {
  if (buf.readUInt16LE(i + 10) !== 0) throw Error('Expected uncompressed entries');
  const n = buf.readUInt16LE(i + 28);
  const name = buf.toString('utf8', i + 46, i + 46 + n);
  let p = buf.readUInt32LE(i + 42);
  p += 30 + buf.readUInt16LE(p + 26) + buf.readUInt16LE(p + 28);
  files[name] = buf.subarray(p, p + buf.readUInt32LE(i + 20));
  i += 46 + n + buf.readUInt16LE(i + 30) + buf.readUInt16LE(i + 32);
}

const asset = name => files['assets/' + name];
GlobalFonts.register(asset('Extra/font/msmincho.ttf'), 'PrinceSerif');
GlobalFonts.register(asset('Extra/font/UbisoftText.ttf'), 'PrinceSans');
global.stats = {sound: [], tex: 0, bytes: 0, storage: 0};

// Count draw data and sound requests without a device or graphics context.
const glstub = new Proxy({
  bufferData: (t, d) => stats.bytes += d.byteLength || 0,
  bufferSubData: (t, o, d) => stats.bytes += d.byteLength || 0,
  texImage2D: (...a) => stats.tex += a[8]?.byteLength || 0,
  getError: () => 0
}, {get: (o, k) => o[k] || (() => 1)});
const stub = {
  getContext: () => glstub,
  getBoundingClientRect: () => ({x: 0, y: 0, width: 960, height: 576}),
  addEventListener() {}, setPointerCapture() {}, pause() {}, load() {},
  removeAttribute() {}, play: () => Promise.resolve()
};
global.localStorage = {getItem: () => null, setItem: () => stats.storage++};
global.window = {};
global.document = {
  createElement: () => createCanvas(10, 10),
  getElementById: () => ({...stub}),
  addEventListener() {},
  fonts: {load: () => Promise.resolve()}
};
global.Audio = class {
  constructor(path) {
    stats.sound.push(path.split('/').pop());
    Object.assign(this, stub);
    this.getAttribute = () => path;
  }
};
global.location = {search: '?manual'};
global.requestAnimationFrame = () => {};
global.setTimeout = () => {};
for (const [, filename] of asset('index.html').toString().matchAll(/<script src="([^"]+)"/g)) {
  vm.runInThisContext(asset(filename).toString(), {filename});
}

global.levelMap = JSON.parse(fs.readFileSync(output + '/maps.json'))[levelId];
global.cfg = {OUT: output, L: levelId};
global.save = (name, data) => fs.writeFileSync(name, data);
let seed = 12345678;
Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;

function include(name) {
  const filename = __dirname + '/' + name + '.js';
  vm.runInThisContext(fs.readFileSync(filename, 'utf8'), {filename});
}

// Give boot() time to complete its font promises before synthetic touch input.
setImmediate(() => {
  include('common');
  if (scenario === 'guards') {
    include('tour');
    include('guards');
  } else if (['tour', 'fresh', 'vary'].includes(scenario)) {
    include(scenario);
  } else {
    throw Error('Unknown scenario');
  }
});
