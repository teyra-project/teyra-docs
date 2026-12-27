// A one-layer decoder with synthetic weights, no downloads or user models.
// Format: https://github.com/ggml-org/ggml/blob/master/docs/gguf.md
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const u64 = n => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const f32 = n => { const b = Buffer.alloc(4); b.writeFloatLE(n); return b; };
const str = s => Buffer.concat([u64(Buffer.byteLength(s)), Buffer.from(s)]);
const align = buf => Buffer.concat([buf, Buffer.alloc((32 - buf.length % 32) % 32)]);
const vector = (type, values, encode) => Buffer.concat([u32(type), u64(values.length), ...values.map(encode)]);

function syntheticModel() {
  const width = 16;
  const tokens = [
    '<unk>', '<s>', '</s>',
    ...Array.from({ length: 256 }, (_, i) => '<0x' + i.toString(16).toUpperCase().padStart(2, '0') + '>'),
    '▁', ...'abcdefghijklmnopqrstuvwxyz',
  ];
  const fields = [
    ['general.architecture', 8, str('llama')],
    ['general.name', 8, str('Teyra SDK example')],
    ['llama.context_length', 4, u32(128)],
    ['llama.embedding_length', 4, u32(width)],
    ['llama.block_count', 4, u32(1)],
    ['llama.feed_forward_length', 4, u32(width * 2)],
    ['llama.rope.dimension_count', 4, u32(width)],
    ['llama.attention.head_count', 4, u32(1)],
    ['llama.attention.head_count_kv', 4, u32(1)],
    ['llama.attention.layer_norm_rms_epsilon', 6, f32(1e-5)],
    ['tokenizer.ggml.model', 8, str('llama')],
    ['tokenizer.ggml.tokens', 9, vector(8, tokens, str)],
    ['tokenizer.ggml.scores', 9, vector(6, tokens.map(() => 0), f32)],
    ['tokenizer.ggml.token_type', 9, vector(5, tokens.map((_, i) => i === 0 ? 2 : i < 3 ? 3 : i < 259 ? 6 : 1), u32)],
    ['tokenizer.ggml.unknown_token_id', 4, u32(0)],
    ['tokenizer.ggml.bos_token_id', 4, u32(1)],
    ['tokenizer.ggml.eos_token_id', 4, u32(2)],
  ];
  // Every embedding is the first basis vector. Residual branches are zero.
  // Only the output row of 'a' has a positive dot product with this vector.
  const tensors = [
    ['token_embd', [width, tokens.length], i => Number(i % width === 0)],
    ['output_norm', [width], () => 1],
    ['output', [width, tokens.length], i => Number(i === tokens.indexOf('a') * width)],
    ['blk.0.attn_norm', [width], () => 1],
    ...['q', 'k', 'v', 'output'].map(name => ['blk.0.attn_' + name, [width, width]]),
    ['blk.0.ffn_norm', [width], () => 1],
    ['blk.0.ffn_gate', [width, width * 2]],
    ['blk.0.ffn_up', [width, width * 2]],
    ['blk.0.ffn_down', [width * 2, width]],
  ];
  const header = [Buffer.from('GGUF'), u32(3), u64(tensors.length), u64(fields.length)];
  for (const [name, type, data] of fields) header.push(str(name), u32(type), data);
  let offset = 0;
  const blocks = [];
  for (const [name, shape, sample] of tensors) {
    const count = shape.reduce((a, b) => a * b, 1);
    const data = align(Buffer.alloc(count * 4));
    if (sample) for (let i = 0; i < count; i++) data.writeFloatLE(sample(i), i * 4);
    header.push(str(name + '.weight'), u32(shape.length), ...shape.map(u64), u32(0), u64(offset));
    blocks.push(data);
    offset += data.length;
  }
  return Buffer.concat([align(Buffer.concat(header)), ...blocks]);
}

const input = process.env.TEYRA || 'teyra';
const compiler = /[\\/]/.test(input) ? resolve(input) : input;
const work = mkdtempSync(join(tmpdir(), 'teyra-llama-example-'));
const options = { cwd: work, timeout: 120_000 };
try {
  const recipe = readFileSync(join(root, 'examples/llama-inference.te'), 'utf8');
  const harness = `
import { llamaCancellation, LlamaStopReason } from "std/ml/llama";
import { print, eprint } from "std/io";

fn main(): int {
    const cancel = llamaCancellation();
    match complete("fixture.gguf", "hello world", &cancel) {
        Ok(answer) => {
            if answer.reason != LlamaStopReason.MaxTokens || answer.tokens.length != 32 {
                return 2;
            }
            print(answer.text);
            return 0;
        },
        Err(error) => {
            eprint(error.rule + " " + error.message);
            return 1;
        }
    }
}
`;
  writeFileSync(join(work, 'fixture.gguf'), syntheticModel());
  writeFileSync(join(work, 'main.te'), recipe + harness);
  const binary = join(work, 'predict');
  execFileSync(compiler, ['build', 'main.te', '--dev', '-o', binary], options);
  const output = execFileSync(binary, [], { ...options, encoding: 'utf8' });
  assert.equal(output.trim(), 'a'.repeat(32));
  console.log('Synthetic GGUF decoder returned 32/32 expected tokens.');
  if (process.argv[2]) {
    const checkout = resolve(process.argv[2]);
    const test = 'std/ml/tests/ml_llama_test.te';
    const result = execFileSync(compiler, ['test', test, '--memory-check', '--jobs', '1'], {
      ...options,
      cwd: checkout,
      encoding: 'utf8',
      env: { ...process.env, TEYRA_LLAMA_MODEL: join(work, 'fixture.gguf') },
    });
    process.stdout.write(result);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
