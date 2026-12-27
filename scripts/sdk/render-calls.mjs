import { callForm, callKey, importFor, isFunction, paramPrefix, typeIndex, publicType } from './call-examples.mjs';
import { noteFor, readNotes, coverage } from './annotations.mjs';
import { allProbes } from './probes.mjs';
import { loadTestExamples } from './test-examples.mjs';
import { loadChecks } from './check-calls.mjs';
import { loadReaders, readerCommand, readerProgram } from './reader-report.mjs';
import { explainIssue } from './preview-issues.mjs';
import { callSelector, language } from './recipes.mjs';

export const escape = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const id = name => 'item-' + Array.from(name, char => /[A-Za-z0-9_.-]/.test(char) ? char : '~' + char.codePointAt(0).toString(16)).join('');
// A local snapshot or a private tag has no guaranteed public source URL.
// Keep locations usable in a matching checkout without leaking build paths.
export function sourceLocation(file, line) {
  if (!file || !line) return '';
  if (!/^(?:native|std|tests|compiler)\/(?:[\w.-]+\/)*[\w.-]+\.te$/.test(file) ||
      file.includes('..') || !Number.isSafeInteger(line) || line < 1) {
    throw new Error('Invalid relative SDK source location');
  }
  return file + ':' + line;
}

const labels = {
  ru: {
    callback: 'Вызов со стороны нативного кода', callbackNote: 'Это точка входа для платформы. Пример показывает порядок аргументов. Вызывает её нативный хост с действующим контекстом.',
    rawNote: 'Перед вызовом проверьте требования к адресам, времени жизни данных и потоку выполнения.',
    signature: 'Сигнатура', usage: 'Пример вызова', fromTest: 'В тестах SDK',
    receiver: 'Получатель', inputs: 'Параметры', returns: 'Результат', after: 'После await', errors: 'Ошибка',
    read: 'чтение', write: 'изменение', move: 'передача владения', value: 'по значению',
    optional: 'по умолчанию', generic: 'Параметры типа', checked: 'Типы проверены', more: 'Типы и вызов',
    compiler: 'Встроенная функция', contract: 'Метод интерфейса', native: 'Нативная функция',
    unsafe: 'Требует unsafe', property: 'Свойство', copy: 'Копировать', copied: 'Скопировано',
    ok: 'При успехе', noReturn: 'Вызов не возвращает управление.', without: 'Без возвращаемого значения.',
    params: 'Параметры заданы в сигнатуре.', async: 'Внутри async-функции.', propagate: 'Знак ? передаёт ошибку вызывающей функции с тем же типом ошибки.',
    retry: 'Фрагмент не прошёл изолированную проверку типов для выбранной цели. Проверьте вызов в своём проекте.',
    full: 'Пример с типами входных данных', source: 'Комментарий в исходнике (EN)', overload: 'Вариант',
  },
  en: {
    callback: 'Call from native code', callbackNote: 'This is a platform entry point. The example shows argument order. The native host supplies the live context and invokes it.',
    rawNote: 'Verify address, lifetime and threading requirements before using this operation.',
    signature: 'Signature', usage: 'Example call', fromTest: 'From the SDK tests',
    receiver: 'Receiver', inputs: 'Parameters', returns: 'Return type', after: 'After await', errors: 'Error',
    read: 'read', write: 'mutable', move: 'ownership transfer', value: 'by value',
    optional: 'default', generic: 'Type parameters', checked: 'Type-checked', more: 'Types and usage',
    compiler: 'Built-in', contract: 'Interface method', native: 'Native function',
    unsafe: 'Requires unsafe', property: 'Property', copy: 'Copy', copied: 'Copied',
    ok: 'On success', noReturn: 'Control never returns to the caller.', without: 'No return value.',
    params: 'Inputs are defined in the signature.', async: 'Inside an async function.', propagate: 'The ? operator propagates a failure to a caller with the same error type.',
    retry: 'This isolated example did not pass type checking for the selected target. Verify the call in your project.',
    full: 'Example with typed inputs', source: 'Source comment', overload: 'Overload',
  },
};

export function inline(text, lookup) {
  return text.split(/(`[^`\n]+`)/g).map((piece, index) => {
    if (!(index % 2)) return escape(piece);
    const value = piece.slice(1, -1);
    const ref = lookup?.(value.replace(/\(\)$/, ''));
    const code = '<code>' + escape(value) + '</code>';
    return ref ? '<a href="' + escape(ref) + '">' + code + '</a>' : code;
  }).join('');
}

const keywords = new Set(('import export fn from let const as struct interface enum type alias async await native unsafe dyn move mut self ' +
  'if else for return new match true false null is never void while in defer break continue test try catch entity pub').split(' '));
const primitive = /^(?:int|float|bool|string|[iuf]\d+|[iu]size)$/;
export function highlight(code, lookup) {
  const tokens = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\/|\b[A-Za-z_]\w*\b|\b(?:0[xX][\da-fA-F_]+|[\d_]+(?:\.[\d_]+)?)\b|=>/g;
  let pointer = 0;
  const out = [];
  for (const { 0: token, index } of code.matchAll(tokens)) {
    out.push(escape(code.slice(pointer, index)));
    const text = escape(token);
    const ref = lookup && /^[A-Z]/.test(token) && lookup(token);
    pointer = index + token.length;
    if (ref) out.push(`<a href="${escape(ref)}">${text}</a>`);
    else {
      const color = /^['"]/.test(token) ? 'str' : keywords.has(token) || token === '=>' ? 'kw'
        : token.startsWith('/') ? 'comment' : /^[0-9]/.test(token) ? 'num'
        : primitive.test(token) || /^[A-Z]/.test(token) ? 'type'
        : code[pointer] === '(' ? 'fn' : code[index - 1] === '.' || code[pointer] === ':' ? 'prop' : '';
      out.push(color ? '<span class="te-' + color + '">' + text + '</span>' : text);
    }
  }
  return out.join('') + escape(code.slice(pointer));
}

export function codeBlock(code, locale, title, extra = '', lookup, options = {}) {
  const t = labels[locale], ru = locale === 'ru';
  const fold = options.fold && code.split('\n').length > 13;
  const download = options.file
    ? `<button type="button" data-download="${escape(options.file)}" hidden title="${ru ? 'Скачать файл' : 'Download file'}" aria-label="${ru ? 'Скачать файл' : 'Download file'}"></button>` : '';
  const expand = fold ? `<button hidden class="expand-code" type="button" aria-expanded="false" data-more-label="${ru ? 'Показать весь код' : 'Show more'}" data-less-label="${ru ? 'Свернуть код' : 'Show less'}">${ru ? 'Показать весь код' : 'Show more'}</button>` : '';
  return `<div class="snippet"${fold ? ' data-fold' : ''}><div class="code-head"><span class="code-title">${escape(title)}</span>${extra}<button type="button" data-copy data-done="${t.copied}" hidden>${t.copy}</button>${download}</div><pre class="signature" tabindex="0"><code>${highlight(code, lookup)}</code></pre>${expand}</div>`;
}

export function prepare(catalog, link) {
  const rules = readNotes();
  const info = coverage(catalog, rules);
  if (!info.calls || info.signatures !== info.calls || info.missing.size || info.unused.length) {
    throw new Error('Update SDK annotations before building. Missing ' + info.missing.size + ', unused ' + info.unused.length +
      ', invalid signatures ' + (info.calls - info.signatures) + '. Run pnpm run check:api for details.');
  }
  const typeOf = typeIndex(catalog);
  const programs = loadTestExamples(catalog);
  const checks = loadChecks(catalog);
  if (checks.total !== info.calls || checks.exceptions.length) {
    throw new Error('Incomplete SDK type checks. Run pnpm run check:calls before publishing.');
  }
  const failed = new Set(checks.exceptions);
  const names = new Map(catalog.modules.map(m => [m.path, new Set(m.api.map(i => i.name))]));
  const data = new WeakMap();
  const probes = allProbes(catalog);
  const editions = { main: [], preview: [] };
  const examples = [];
  for (const m of catalog.modules) for (const item of m.api) for (const v of item.variants) {
    if (!isFunction(v)) continue;
    const probe = probes.next().value;
    if (!probe || probe.module !== m.path || probe.signature !== v.signature || probe.symbol !== item.name) throw new Error('Probe index mismatch');
    const key = callKey(m, item, v);
    const plan = callForm(m, item, v);
    if (!plan.code?.trim()) throw new Error('Empty call ' + m.path + '.' + item.name);
    const entry = { plan, probe, note: noteFor(rules, m, item, v), sample: programs.examples[key], checked: !failed.has(probe.name) };
    data.set(v, entry);
    if (v.call.native) continue;
    if (v.versions & 2) editions.main.push(probe);
    if (v.versions & 1) editions.preview.push(probe);
    examples.push([v, entry]);
  }
  const readers = loadReaders(catalog, editions, typedSample);
  if (readers) for (const [v, entry] of examples) {
    entry.readers = {};
    for (const [edition, bit] of [['main', 2], ['preview', 1]]) {
      if (!(v.versions & bit)) continue;
      const report = readers[edition];
      const failure = report.errors.get(entry.probe.name);
      const code = failure?.startsWith('!') ? failure : undefined;
      entry.readers[edition] = {
        ref: edition === 'preview' ? report.version : report.revision,
        target: entry.probe.target,
        passed: !report.errors.has(entry.probe.name),
        location: code ? null : failure ?? null,
        ...(code && { diagnostic: code }),
      };
    }
  }
  const lookup = (locale, m, v) => word => {
    const pair = publicType(m, v, typeOf(m, v, word));
    if (!pair || !names.get(pair[0])?.has(pair[1])) return;
    const [path, name] = pair;
    return (path === m.path ? '' : link(locale, ...path.split('/'))) + '#' + id(name);
  };
  return { data, programs, info, checks, readers, lookup, byPath: new Map(catalog.modules.map(m => [m.path, m])) };
}

// Provide the declarations needed by the reader. The compiler's structural
// test fixtures can contain artificial transports and must stay out of docs.
const recordExamples = {
  DemoForm: ['ProfileValues', 'struct ProfileValues {\n    id: string;\n}'],
  DemoFields: ['ProfileFields', 'struct ProfileFields {\n    id: Field<string>;\n}'],
  DemoErrors: ['ProfileErrors', 'struct ProfileErrors {\n    id: string[];\n}'],
  DemoEditors: ['ProfileEditors', 'struct ProfileEditors {\n    id: Editor;\n}'],
  DemoRecord: ['ItemRecord', '@derive(Schema)\nstruct ItemRecord {\n    id: int;\n}'],
  DemoRow: ['ProductRow', 'entity ProductRow {\n    id: int;\n    label: string;\n}'],
  DemoView: ['Identifiable', 'interface Identifiable {\n    identity(self: &Self): int;\n}\n\n' +
    'export fn ItemRecord.identity(self: &Self): int => self.id;'],
  DemoMapper: ['IdentityMapper', 'struct IdentityMapper {}\n\n' +
    'export fn IdentityMapper.map(self: &Self, value: &int): int => value;'],
  DemoZipper: ['SumMapper', 'struct SumMapper {}\n\n' +
    'export fn SumMapper.map(self: &Self, a: &int, b: &int): int => a + b;'],
};
const transports = new Set(['Smtp', 'Pop3', 'Imap', 'Mysql', 'FtpControl', 'FtpData']);

export function typedSample(probe) {
  const imports = new Map();
  const include = (path, name) => {
    if (!imports.has(path)) imports.set(path, new Set());
    imports.get(path).add(name);
  };
  for (const [local, [path, name]] of probe.readerImports ?? probe.imports) {
    if (name === 'MysqlTransportFailure' && !probe.source.includes(name)) continue;
    include(path, name === local ? local : name + ' as ' + local);
  }
  const declarations = [], generics = [];
  let source = probe.source;
  for (const token of new Set(source.match(/\bDemo[A-Z]\w*/g))) {
    const record = recordExamples[token];
    if (record) {
      declarations.push(record[1]);
      source = source.replaceAll(token, record[0]);
      continue;
    }
    const contract = token.match(/^Demo(\w+)Transport$/)?.[1];
    if (!transports.has(contract)) throw new Error('No reader example for ' + token);
    const type = contract === 'FtpControl' ? 'Control' : contract === 'FtpData' ? 'Data' : 'T';
    const name = contract + 'Transport';
    include(contract === 'Mysql' ? 'std/db/mysql' : probe.module, name);
    generics.push(type + ': ' + name);
    source = source.replaceAll(token, type);
  }
  const lines = [...imports].map(([path, names]) => 'import { ' + [...names].join(', ') + ' } from "' + path + '";');
  for (const declaration of declarations) lines.push('', declaration);
  const inputs = generics.length ? '<' + generics.join(', ') + '>' : '';
  let signature = source.replace('check' + probe.name, 'example' + inputs);

  if (/^.{96}/.test(signature)) {
    const start = signature.indexOf('(');
    const end = signature.indexOf(' {\n');
    const close = signature.lastIndexOf(')', end);
    if (end > 0 && close > start) {
      const params = signature.slice(start + 1, close);
      let balanced = 0;
      let split = '';
      for (let i = 0; i < params.length; i++) {
        const ch = params[i];
        if ('<({['.includes(ch)) balanced++;
        if ('>)}]'.includes(ch)) balanced--;
        split += ch;
        if (!balanced && ch === ',') {
          split += '\n    ';
          if (params[i + 1] === ' ') i++;
        }
      }
      if (!balanced && split.includes('\n')) {
        signature = signature.slice(0, start + 1) + '\n    ' + split + '\n' + signature.slice(close);
      }
    }
  }
  return [...lines, '', signature].join('\n').trim();
}

export function previewWarning(locale, check) {
  const place = check.location ? ' (`' + check.location + '`)' : '';
  const issue = explainIssue(check.ref, check.location ?? check.diagnostic)?.[locale];
  const reason = issue ? ' ' + issue : '';
  return locale === 'ru'
    ? 'В `' + check.ref + '` объявление есть, но пример не прошёл проверку типов для `' +
      check.target + '`' + place + '.' + reason + ' На `main` проверка прошла.'
    : 'The declaration is present in `' + check.ref + '`, but the example failed type checking for `' +
      check.target + '`' + place + '.' + reason + ' The same example passed on `main`.';
}

export function renderCall(locale, m, item, v, catalog, context, link) {
  const t = labels[locale], ru = locale === 'ru';
  const { plan: p, probe, note, sample, checked, readers } = context.data.get(v);
  const call = v.call;
  const lookup = context.lookup(locale, m, v);
  const all = context.scenarios?.contracts.get(m.path)?.calls;
  const common = all?.[item.name] ?? {};
  const overload = all?.[callSelector(item, v)] ?? {};
  const pick = key => language(overload[key] ?? common[key], locale);
  const explain = s => s ? '<span class="type-hint">' + inline(s, link) + '</span>' : '';
  const type = text => '<code>' + highlight(text, lookup) + '</code>';
  const row = (key, detail, css = '') => '<div' + (css ? ' class="' + css + '"' : '') + '><dt>' + key + '</dt><dd>' + detail + '</dd></div>';
  const tags = [call.contract && t.contract, call.builtin && t.compiler, call.native && t.native,
    call.unsafe && t.unsafe, p.property && t.property].filter(Boolean);
  const parts = [];
  if (tags.length) parts.push('<div class="api-tags">' + tags.map(x => '<span class="api-tag">' + x + '</span>').join('') + '</div>');
  parts.push('<p class="purpose">' + inline(pick('purpose') ?? note[locale], link) + '</p>');
  const details = [];
  const parameters = [...(call.ownerTypes ?? []), ...call.generics];
  if (parameters.length) details.push(row(t.generic, parameters.map(a => '<code>' + escape(a) + '</code>').join(', ')));
  for (const input of p.inputs) {
    const name = '<code>' + escape(input.param) + '</code>';
    const prefix = paramPrefix[input.mode];
    const param = type(prefix + (input.receiver && call.contract ? 'dyn ' : '') + input.type);
    const fallback = input.default === undefined ? '' : ' · ' + t.optional + ' <code>' + highlight(input.default) + '</code>';
    const mode = input.receiver ? t.receiver + ', ' + t[input.mode] : t[input.mode];
    const description = language(overload.params?.[input.param] ?? common.params?.[input.param], locale);
    details.push(row(name, param + ' <span class="muted">' + mode + fallback + '</span>' + explain(description)));
  }
  const out = p.property && !p.property.read ? 'void' : p.result;
  const returns = pick('returns') ?? (out === 'void' ? t.without : out === 'never' ? t.noReturn : '');
  const awaited = p.wait && p.result !== p.returned;
  details.push(row(t.returns, type(out) + (!awaited ? explain(returns) : ''), 'result-row'));
  if (awaited) details.push(row(t.after, type(p.returned) + explain(returns)));
  if (p.error) {
    details.push(row(t.ok, type(p.ok)));
    details.push(row(t.errors, type(p.error) + explain(pick('errors'))));
  } else if (pick('errors')) details.push(row(t.errors, inline(pick('errors'), link)));
  parts.push('<dl class="api-types">' + details.join('') + '</dl>');
  if (readers?.preview?.passed === false) {
    parts.push('<p class="warning preview-error">' + inline(previewWarning(locale, readers.preview)) + '</p>');
  }
  if (call.native || call.unsafe) parts.push('<p class="call-note">' + (call.native ? t.callbackNote : t.rawNote) + '</p>');
  const editions = readers?.preview?.passed ? 'main · Preview' : 'main';
  const check = checked ? '<span class="passed" title="' + escape(probe.target) + '">' + t.checked + ' · ' + editions + '</span>' : '';
  const imported = importFor(m, item, v);
  const code = [imported, p.code].filter(Boolean).join('\n\n');
  const hints = [p.wait && t.async, p.error && t.propagate].filter(Boolean);
  parts.push('<div class="call-example">' + codeBlock(code, locale, call.native ? t.callback : t.usage, check) + '</div>');
  if (!checked) parts.push('<p class="warning">' + t.retry + '</p>');
  const full = checked && !call.native && typedSample(probe);
  parts.push('<div class="call-details">');
  parts.push('<details class="raw-signature"><summary>' + t.signature + '</summary>' +
    codeBlock(v.signature, locale, t.signature, '', lookup) + '</details>');
  if (full) {
    parts.push('<details class="typed"><summary>' + t.full + '</summary>' +
      (hints.length ? '<p class="api-origin">' + hints.join(' ') + '</p>' : '') +
      codeBlock(readerProgram(full), locale, 'example.te', '<span class="sample-source">' +
      escape(readerCommand(probe.target)) + '</span>', null, { file: 'example.te' }) + '</details>');
  }
  if (sample) {
    const location = sourceLocation(sample.file, sample.line);
    parts.push('<details class="test-source"><summary>' + t.fromTest + '</summary>' +
      codeBlock(sample.code, locale, t.fromTest, '<span class="sample-source">' + escape(location) + '</span>') + '</details>');
  }
  if (v.doc && v.doc.trim() !== note.en) {
    parts.push('<details class="source-note"><summary>' + t.source + '</summary><p class="api-doc" lang="en">' + inline(v.doc) + '</p></details>');
  }
  parts.push('</div>');
  return parts.join('');
}
