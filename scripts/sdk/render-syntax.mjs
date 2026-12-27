import { escape, codeBlock, inline, id } from './render-calls.mjs';
import { language } from './recipes.mjs';
import { scenario } from './render-scenarios.mjs';

export const syntaxIntros = {
  style: [
    'Соберите стили компонентов в именованный блок `style`. Передайте правило в JSX через `style={sheet.action}`. Для разных размеров и вариантов используйте `sizes` и `variants`. Состояния компонента меняют только свойства, указанные внутри селектора.',
    'Group component styles in a named `style` declaration. Pass a rule to JSX as `style={sheet.action}`. Use `sizes` and `variants` for alternatives. Component states override only the properties in their selectors.',
  ],
  animation: [
    'Объявите последовательность ключевых кадров один раз. Экспортируйте её и импортируйте по имени в файле стилей. В этом примере нажатие запускает анимацию кнопки. `animation` также доступно из `std/ui/styles` вместе со `style`.',
    'Define a sequence of keyframes once. Export it and import it by name in the style file. In this example a press starts a button animation. You can also import `animation` alongside `style` from `std/ui/styles`.',
  ],
  motion: [
    'Сохраните параметры движения под именами, например `panel.open.x`. Значения доступны как поля. Передайте их эффекту в тех единицах, которые он принимает. Само объявление не создаёт таймер.',
    'Name motion parameters and read them as fields such as `panel.open.x`. Pass each value to an effect in the units it expects. The declaration starts no timer.',
  ],
  command: [
    'Укажите аргументы и флаги команды в одном месте. Запись `command serve(spec)` создаёт описание `serve.spec` для `commandFrom`. Разбор аргументов и интерактивный ввод можно проверить отдельно.',
    'Define positional arguments and flags together. Writing `command serve(spec)` produces `serve.spec` for `commandFrom`. You can test argument parsing and interactive prompts independently.',
  ],
  server: [
    'Сгруппируйте настройки сервиса в именованной записи. Компилятор проверяет литералы. Приложение само передаёт выбранные параметры маршрутам, слушателю и обработчикам.',
    'Group service settings in a named record. The compiler checks literals. The application passes the appropriate values to its routes, listener and handlers.',
  ],
  routes: [
    'Используйте именованные маршруты, чтобы обработчик и описание HTTP API читали один и тот же путь. `routes api(spec)` открывает доступ и к отдельному полю `api.read.path`, и к описанию группы `api.spec`.',
    'Name routes so that the handler and the HTTP API document use the same path. `routes api(spec)` exposes both a field such as `api.read.path` and the group descriptor `api.spec`.',
  ],
  model: [
    'Задайте слои в порядке выполнения. Компилятор сверяет выходную размерность с входом следующего линейного слоя. При создании сети сопоставьте веса именам слоёв. Для запуска передайте тензор в `forward`.',
    'Declare layers in execution order. The compiler checks each output width against the next linear input. Match weights to layer names when constructing the network. Pass a tensor to `forward` to run it.',
  ],
  packet: [
    'Задайте порядок полей, число битов и порядок байтов в объявлении `packet`. Передайте описание в `packetLayout`. Размер буфера, смещения и проверки границ вычисляются по одному описанию.',
    'Declare field order, bit widths and byte order with `packet`. Pass its descriptor to `packetLayout`. Buffer size, offsets and bounds checks all use that same layout.',
  ],
};

const rules = {
  bool: ['bool'], float: ['float'], int: ['int'], string: ['string'], color: ['u32'],
  size: ['float', 'Неотрицательное значение', 'Nonnegative value'],
  opacity: ['float', 'От 0 до 1', 'From 0 to 1'],
  short: ['string', 'Одна латинская буква, уникальная в команде', 'One ASCII letter, unique within the command'],
  positive: ['int', 'Положительное целое', 'Positive integer'],
  port: ['int', 'От 1 до 65 535', 'From 1 to 65,535'],
  routePath: ['string', 'Путь от / без параметров запроса и фрагмента', 'Absolute path starting at /, without a query or fragment'],
  bitWidth: ['int', 'От 1 до 64 бит', 'From 1 to 64 bits'],
  alignment: ['int', 'Степень двойки от 1 до 4096', 'Power of two between 1 and 4096'],
  chainIn: ['int', 'Положительная размерность, равная предыдущему выходу, если он задан', 'Positive width matching the preceding output, if present'],
  chainOut: ['int', 'Положительная размерность следующего входа', 'Positive width for the next input'],
};

function groupCard(locale, name, group, isAnimation) {
  const ru = locale === 'ru';
  const code = value => '<code>' + escape(value) + '</code>';
  const row = (label, body) => '<div><dt>' + label + '</dt><dd>' + body + '</dd></div>';
  const entries = [];
  if (isAnimation) {
    entries.push(row(code('duration'), ru ? 'От 0,01 до 60 000 мс, обязательно' : '0.01 to 60,000 ms, required'),
      row(code('delay'), ru ? 'От 0 до 60 000 мс' : '0 to 60,000 ms'),
      row(code('easing'), ['linear', 'ease', 'easeIn', 'easeOut', 'easeInOut'].map(code).join(' ')),
      row(code('iterations'), (ru ? 'От 1 до 10 000 или ' : '1 to 10,000 or ') + code('infinite')),
      row(ru ? 'Кадры' : 'Frames', ru ? 'От 0% до 100% по возрастанию. Обе границы обязательны.' : 'From 0% to 100% in ascending order. Both endpoints are required.'));
  }
  for (const [field, type] of Object.entries(group.fields)) {
    const rule = rules[type.replace(/!$/, '')];
    if (!rule) throw new Error('Unknown grammar type ' + type);
    const suffix = [type.endsWith('!') && (ru ? 'Обязательно' : 'Required'), rule[ru ? 1 : 2]].filter(Boolean);
    entries.push(row(code(field), code(rule[0]) + (suffix.length ? ' · ' + escape(suffix.join(' · ')) : '')));
  }
  if (group.states.length) entries.push(row(ru ? 'Состояния' : 'States', group.states.map(v => code('&:' + v)).join(' ')));
  if (group.animate.length) entries.push(row(ru ? 'Переходы' : 'Transitions', group.animate.map(code).join(' ')));
  for (const [part, aliases] of Object.entries(group.parts)) {
    entries.push(row(code(part), Object.keys(aliases).map(key => code(key)).join(' ')));
  }
  return '<article id="' + id(name) + '" class="declaration syntax-rule"><h3><a href="#' + id(name) + '">' +
    code(name) + '</a></h3>' + (entries.length ? '<dl class="api-types">' + entries.join('') + '</dl>' :
      '<p>' + (ru ? 'Блок без полей.' : 'A block with no fields.') + '</p>') + '</article>';
}

export function syntaxArticle(locale, path, entry, records, href, related) {
  const ru = locale === 'ru';
  const { name, groups } = entry;
  const symbols = [name, ...entry.exports];
  const title = language(syntaxIntros[name], locale);
  if (!title || !records.length) throw new Error('Missing syntax example ' + path);
  const main = '<span class="api-tag">main</span>';
  const links = Object.keys(groups).map(group => '<a href="#' + id(group) + '">' + escape(group) + '</a>').join('');
  const cards = Object.entries(groups).map(([key, value]) => groupCard(locale, key, value, name === 'animation')).join('');
  const programs = records.map(record => scenario(locale, record, undefined, href(record.module))).join('');
  return '<h1><code>' + escape(path) + '</code></h1>' +
    '<p class="syntax-tag">' + main + (ru ? 'Расширение синтаксиса' : 'Syntax extension') + '</p>' +
    '<p>' + inline(title) + '</p><div class="module-jump"><a href="#usage">' + (ru ? 'Применение' : 'Usage') +
    '</a><a href="#api">' + (ru ? 'Синтаксис и поля' : 'Syntax and fields') + '</a></div>' + related +
    '<h2 id="usage">' + (ru ? 'Применение' : 'Usage') + '</h2>' + programs +
    '<h2 id="api">' + (ru ? 'Синтаксис и поля' : 'Syntax and fields') + '</h2>' +
    codeBlock('import { ' + symbols.join(', ') + ' } from "' + path + '";', locale, ru ? 'Импорт' : 'Import') +
    (name === 'style' ? '<p>' + (ru ? 'Размеры могут использовать единицы измерения. ' : 'Lengths can use units. ') +
      '<a href="' + href('std/ui/styles/animation') + '">' + (ru ? 'Ключевые кадры' : 'Keyframes') + '</a></p>' : '') +
    '<div class="api-links">' + links + '</div>' + cards;
}
