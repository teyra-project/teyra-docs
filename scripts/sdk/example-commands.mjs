// A native build of a cross-platform example can select a different @cfg
// branch. Keep the reader's command and the target used by CI in sync.
const targets = new Map([
  ['recipe-core-random.te', 'wasm32-wasip1'],
  ['main/interop-winrt.te', 'x86_64-pc-windows10.0-msvc'],
]);

export const exampleTarget = file => targets.get(file);

export const checkEntry = 'fn main(): int => 0;';

export function checkCommand(file, name) {
  const target = file === 'main/providers/interop-apple.te' ? 'aarch64-apple-macosx14.0' : exampleTarget(file);
  return 'teyra check ' + name + (target ? ' --target ' + target : '');
}

export function exampleCommand(file, code, name) {
  if (/^\s*test\s+"/m.test(code)) return 'teyra test ' + name;
  if (!/^(?:export )?(?:async )?fn main\(/m.test(code)) return '';
  if (exampleTarget(file)) return checkCommand(file, name);
  return 'teyra run ' + name;
}
