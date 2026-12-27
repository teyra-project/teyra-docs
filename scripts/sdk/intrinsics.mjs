// Some SDK modules are implemented in the compiler rather than a .te source file.
// The few compiler primitives have no source AST. Their parameter types can
// still include nested callbacks and type arguments containing commas.
function builtinCall(signature) {
  const match = /^fn \w+(?:<([^>]+)>)?\((.*)\): (.+)$/.exec(signature);
  if (!match) throw new Error('Invalid built-in signature ' + signature);
  const [, generics, args, result] = match;
  let depth = 0;
  let start = 0;
  const params = [];
  for (let i = 0; i <= args.length; i++) {
    if (i < args.length && '([{<'.includes(args[i])) depth++;
    if (i < args.length && ')]}>'.includes(args[i])) depth--;
    if (depth || (i < args.length && args[i] !== ',')) continue;
    const raw = args.slice(start, i).trim();
    if (raw) {
      const [, name, prefix, type] = /^(\w+):\s*(&(?:mut |move )?)?(.+)$/.exec(raw);
      const mode = ({ '&': 'read', '&mut ': 'write', '&move ': 'move' })[prefix] ?? 'value';
      params.push({ name, type, mode });
    }
    start = i + 1;
  }
  return { generics: generics?.split(/,\s*/) ?? [], params, result, builtin: true };
}

function intrinsic(signature, kind = 'function') {
  return { signature, kind, mask: 4095, source: null, line: 0, doc: '',
    call: kind === 'function' ? builtinCall(signature) : undefined };
}

const functions = signatures => Object.fromEntries(Object.entries(signatures).map(([name, sig]) => [name, intrinsic(sig)]));
const wasi = 1 << 11;

export const intrinsics = {
  'std/io': {
    print: intrinsic('fn print(value: auto): void'),
    eprint: intrinsic('fn eprint(value: &string): void'),
    writeStdout: { ...intrinsic('fn writeStdout(value: &string): Result<u64, u32>'), mask: wasi },
    writeStderr: { ...intrinsic('fn writeStderr(value: &string): Result<u64, u32>'), mask: wasi },
    readStdinChunk: { ...intrinsic('fn readStdinChunk(maxBytes: int): Result<u8[], u32>'), mask: wasi },
  },
  'std/random': functions({
    randomBytes: 'fn randomBytes(count: int): Result<u8[], u32>',
  }),
  'std/memory': functions({
    share: 'fn share<T>(value: &move T): Shared<T>',
    clone: 'fn clone<T>(value: &T): T',
    downgrade: 'fn downgrade<T>(value: &Shared<T>): Weak<T>',
    upgrade: 'fn upgrade<T>(value: &Weak<T>): Shared<T> | null',
    read: 'fn read<T, R>(value: &Shared<T>, body: &fn(&T): R): R',
    write: 'fn write<T, R>(value: &Shared<T>, body: &fn(&mut T): R): R',
    readWith: 'fn readWith<T, I, R>(value: &Shared<T>, input: &I, body: &fn(&T, &I): R): R',
    readWith2: 'fn readWith2<T, I, J, R>(value: &Shared<T>, first: &I, second: &J, body: &fn(&T, &I, &J): R): R',
    writeWith: 'fn writeWith<T, I, R>(value: &Shared<T>, input: &I, body: &fn(&mut T, &I): R): R',
    writeWith2: 'fn writeWith2<T, I, J, R>(value: &Shared<T>, first: &I, second: &J, body: &fn(&mut T, &I, &J): R): R',
    readWithMove: 'fn readWithMove<T, I, R>(value: &Shared<T>, input: &move I, body: &fn(&T, &move I): R): R',
    writeWithMove: 'fn writeWithMove<T, I, R>(value: &Shared<T>, input: &move I, body: &fn(&mut T, &move I): R): R',
    replace: 'fn replace<T>(slot: &mut T, value: &move T): T',
    same: 'fn same<T>(left: &Shared<T>, right: &Shared<T>): bool',
    sameWeak: 'fn sameWeak<T>(left: &Weak<T>, right: &Weak<T>): bool',
    owned: 'fn owned<T>(value: &move T): Owned<T>',
    into: 'fn into<T>(value: &move Owned<T>): T',
    take: 'fn take<T>(slot: &mut (Owned<T> | null)): T | null',
    ownedRef: 'fn ownedRef<T>(value: &Owned<T>): &T',
    ownedRefMut: 'fn ownedRefMut<T>(value: &mut Owned<T>): &mut T',
  }),
};

const typeOperators = {
  Element: 'T', Length: 'T', ReturnType: 'F', ParameterCount: 'F', ParameterTypes: 'F',
  ParameterType: 'F, Index', ParameterMode: 'F, Index', Field: 'T, Key', Keys: 'T', KeyOf: 'T',
  ValueOf: 'T', HasField: 'T, Key', Entries: 'T', ObjectFromEntries: 'Entries', Tuple: 'List',
  TupleTypes: 'T', Pick: 'T, Keys', Omit: 'T, Keys', Partial: 'T', Required: 'T',
  MapFields: 'T, Transform', ObjectMap: 'Keys, Transform', EmptyTypes: '', TypeList: 'Item',
  OverloadSignatures: 'F', TypeAt: 'List, Index', TypeSlice: 'List, Start, End',
  TypeConcat: 'Left, Right', TypePush: 'List, Item', TypeReverse: 'List', TypeMap: 'List, Transform',
  TypeBind: 'Constructor, Arguments', TypeReduce: 'List, Initial, Reducer',
  StringLength: 'Text', StringAt: 'Text, Index', StringSlice: 'Text, Start, End',
  StringIndexOf: 'Text, Needle', StringReplace: 'Text, Needle, Replacement', StringSplit: 'Text, Delimiter',
  TypeEquals: 'Left, Right',
};
intrinsics['std/types'] = {
  ...Object.fromEntries(Object.entries(typeOperators).map(([name, parameters]) => [
    name, intrinsic(parameters ? name + '<' + parameters + '>' : name, 'type'),
  ])),
  ...functions({
    isType: 'fn isType<Target>(value: &Source): bool',
    tryCast: 'fn tryCast<Target>(value: &Source): Result<Target, string>',
    tryView: 'fn tryView<Target>(value: &Source): Result<&Target, string>',
    takeCast: 'fn takeCast<Target, Source>(value: &move Source): Result<Target, Source>',
  }),
};
intrinsics['std/fs'] = functions({
  readPreopenedChunk: 'fn readPreopenedChunk(directory: u32, relativePath: &string, maxBytes: int): Result<u8[], u32>',
});
intrinsics['std/text'] = functions({ toString: 'fn toString(value: &auto): string' });
intrinsics['std/reactivity'] = functions({
  state: 'fn state(key: &string, initial: int): int',
  setState: 'fn setState(key: &string, value: int): void',
});

export const intrinsicAliases = {
  'std/collections': {
    filterMap: '_filterMap', partition: '_partition', groupBy: '_groupBy',
    keyBy: '_keyBy', indexBy: '_keyBy', minBy: '_minBy', maxBy: '_maxBy',
  },
};

// These historical catalog entries have no callable declaration under that name.
// Replacements point to the real API; the compiler still lists the original names.
export const unbacked = {
  'std/auth': {
    decode: ['std/auth/jwt', 'JwtVerifier.decode'],
    verify: ['std/auth/jwt', 'JwtVerifier.verify'],
  },
  'std/records': {
    tokens: ['std/records', 'record'],
  },
  'std/schema/typed_json': {
    'Schema.decode': ['std/schema/typed_json', 'decode'],
    'Schema.decodeValue': ['std/schema/typed_json', 'decodeValue'],
  },
  'std/system/install/native': {
    nativeHostPlatform: ['std/platform', 'platform'],
  },
  'std/tasks/workers': {
    'WorkerTicket.awaitTicket': ['std/tasks/workers', 'WorkerPool.awaitTicket'],
  },
};
