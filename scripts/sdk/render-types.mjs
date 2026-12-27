import { escape, inline, highlight, codeBlock, id } from './render-calls.mjs';
import { language } from './recipes.mjs';

export function kindOf(item) {
  const kind = (item.variants.find(v => v.versions & 1) ?? item.variants[0]).kind;
  if (['struct', 'enum', 'type'].includes(kind) && /(?:Event|Events|EventType|EventKind|EventFlag|EventName|EventData)$/.test(item.name)) return 'event';
  return kind;
}

// A nested function parameter list, quoted semicolon or literal must never
// introduce a fictitious field. The original declaration is always available.
function fields(text, delimiter) {
  const result = [];
  let at = 0, depth = 0, quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (quote === c) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '/' && text[i + 1] === '/') {
      const end = text.indexOf('\n', i);
      if (end < 0) break;
      i = end;
    } else if ('([{<'.includes(c)) depth++;
    else if (')]}'.includes(c) || c === '>' && !['-', '='].includes(text[i - 1]) && depth > 0) depth--;
    else if (c === delimiter && depth === 0 && !(c === '=' && text[i + 1] === '>')) {
      result.push(text.slice(at, i).trim());
      at = i + 1;
    }
  }
  if (at < text.length) result.push(text.slice(at).trim());
  return result;
}

export function membersOf(v) {
  if (!v.signature || !['enum', 'entity', 'struct'].includes(v.kind)) return [];
  const body = v.signature.match(/\{([\s\S]*)\}/)?.[1];
  if (!body) return [];
  const isEnum = v.kind === 'enum';
  const rows = [];
  for (const part of fields(body, isEnum ? ',' : ';')) {
    const value = part.replace(/^\s*\/\/[^\n]*\n/gm, '').trim();
    const match = value.match(/^(?:export\s+)?([a-zA-Z_][\w]*)\s*(.*)$/s);
    if (!match || match[1].startsWith('_')) continue;
    const [, name, rest] = match;
    if (!isEnum && !rest.startsWith(':')) continue;
    const [type, ...defaults] = fields(isEnum ? rest : rest.slice(1), '=');
    const initial = defaults.length ? defaults.join(' = ').trim() : null;
    const event = !isEnum && (/^on[A-Z]/.test(name) && /\bfn\s*\(/.test(type) || /\bEvent\s*</.test(type));
    rows.push({ name, type: type?.trim() ?? '', initial, event });
  }
  return rows;
}

export const memberId = (key, member) => key + '--' + id(member).slice(5);

export function renderType(locale, item, v, key, details, lookup, link) {
  const ru = locale === 'ru';
  const description = language(details?.description, locale);
  const parts = [];
  if (description) parts.push('<p class="api-doc">' + inline(description, link) + '</p>');
  if (v.doc && v.doc.trim() !== details?.description?.[1] && !description) {
    parts.push('<p class="api-doc" lang="en">' + inline(v.doc, link) + '</p>');
  }
  const rows = membersOf(v);
  if (rows.length) {
    const caption = v.kind === 'enum' ? (ru ? 'Варианты' : 'Variants') : (ru ? 'Поля' : 'Fields');
    parts.push('<h4 class="member-label">' + caption + '</h4><dl class="api-members">');
    const seen = new Set();
    for (const { name, type, initial, event } of rows) {
      const help = language(details?.members?.[name], locale);
      const anchor = memberId(key, name);
      const repeated = seen.has(name);
      seen.add(name);
      const badge = event ? '<small class="event-label">' + (ru ? 'событие' : 'event') + '</small>' : '';
      const goal = type ? '<code>' + highlight(type, lookup) + '</code>' : '';
      const value = initial === null ? '' : '<code class="initial">= ' + highlight(initial, lookup) + '</code>';
      const hint = help ? '<span class="type-hint">' + inline(help, link) + '</span>' : '';
      parts.push(`<div${repeated ? '' : ' id="' + anchor + '"'}><dt><a href="#${anchor}"><code>${escape(name)}</code></a>${badge}</dt><dd>${goal}${value}${hint}</dd></div>`);
    }
    parts.push('</dl>');
  }
  if (v.signature) {
    const title = ru ? 'Объявление' : 'Declaration';
    const code = codeBlock(v.signature, locale, title, '', lookup);
    parts.push(rows.length || v.signature.length > 1800 ? '<details class="long-signature"><summary>' +
      (ru ? 'Полное объявление' : 'Full declaration') + '</summary>' + code + '</details>' : code);
  }
  return parts.join('');
}
