// Optional integration check for the book's VP8 recording recipe.
// Encode with Teyra and decode using FFmpeg's independent native VP8 decoder.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const input = process.env.TEYRA || 'teyra';
const compiler = /[\\/]/.test(input) ? resolve(input) : input;
const work = mkdtempSync(join(tmpdir(), 'teyra-video-example-'));
const cwd = { cwd: work, timeout: 120_000 };
try {
  const recipe = readFileSync(join(root, 'examples/main/providers/rtc-video-test.te'), 'utf8');
  const harness = `
import { writeBytes } from "std/fs";
import { eprint } from "std/io";

fn save(): Result<null, string> {
    const config = new RtcEncoderConfig { width: 64, height: 48, fps: 30 };
    let encoder = RtcVideoEncoder.make(&config)?;
    const result = record(&mut encoder);
    const _ = encoder.close();
    const bytes = result?;
    const _ = writeBytes("output.ivf", &bytes)?;
    return Ok(null);
}

fn main(): int => match save() {
    Ok(_) => 0,
    Err(error) => { eprint(error); return 1; },
};
`;
  writeFileSync(join(work, 'main.te'), recipe + harness);
  const exe = join(work, 'encode');
  execFileSync(compiler, ['build', 'main.te', '--dev', '-o', exe], cwd);
  execFileSync(exe, [], cwd);
  const probe = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_streams', '-show_frames', '-of', 'json', 'output.ivf',
  ], cwd));
  assert.equal(probe.streams[0].codec_name, 'vp8');
  assert.equal(probe.streams[0].time_base, '1/90000');
  assert.equal(probe.frames.length, 10);
  const decoded = execFileSync('ffmpeg', [
    '-v', 'error', '-c:v', 'vp8', '-i', 'output.ivf', '-fps_mode', 'passthrough',
    '-f', 'rawvideo', '-pix_fmt', 'yuv420p', 'pipe:1',
  ], cwd);
  const pixels = 64 * 48;
  const stride = pixels * 3 / 2;
  assert.equal(decoded.length, stride * 10);
  const planes = (index) => [
    [0, pixels, 60 + index * 10], [pixels, pixels * 5 / 4, 96], [pixels * 5 / 4, stride, 180],
  ];
  let peak = 0;
  for (const [index, frame] of probe.frames.entries()) {
    assert.equal(frame.width, 64);
    assert.equal(frame.height, 48);
    assert.equal(frame.pts, index * 3000);
    for (const [start, stop, target] of planes(index)) {
      const data = decoded.subarray(stride * index + start, stride * index + stop);
      for (const sample of data) peak = Math.max(peak, Math.abs(sample - target));
    }
  }
  assert.ok(peak <= 4, 'unexpected YUV sample error ' + peak);
  console.log('10/10 VP8 frames decoded, 64 × 48, 30 fps, peak absolute sample error ' + peak);
} finally {
  rmSync(work, { recursive: true, force: true });
}
