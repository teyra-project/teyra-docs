export const groups = [
  ['language', 'Типы, коллекции и память', 'Types, collections, and memory',
    'bytes,collections,ffi,hash,internal,iterators,maps,mem,memory,options,raw,records,results,tuples,types,views',
    ['book', 'ownership']],
  ['runtime', 'Задачи, контексты и инструменты', 'Tasks, contexts, and tools',
    'cache,channel,config,console,context,dev,diff,globals,io,io_loop,jobs,log,observability,process,resilience,schedule,tasks,testing,time,trace',
    ['book', 'tasks']],
  ['data', 'Текст, форматы и схемы', 'Text, formats, and schemas',
    'data,encoding,html,i18n,id,json,mime,openapi,protobuf,regex,schema,schema_value,semver,text',
    ['sdk', 'system', 'json']],
  ['storage', 'Файлы, хранение и архивы', 'Files, storage, and archives',
    'archive,compress,fs,fs_private,glob,path,pathlib,resource,storage',
    ['sdk', 'system', 'files']],
  ['ui', 'Интерфейс и навигация', 'UI and navigation',
    'router,router_host_sync,routing,ui',
    ['sdk', 'ui', 'app']],
  ['state', 'Состояние и формы', 'State and forms',
    'forms,query,reactivity',
    ['sdk', 'state', 'reactivity']],
  ['system', 'Платформа и мобильные возможности', 'Platform and mobile capabilities',
    'geo,hardware,mobile_*,notifications,platform,system',
    ['sdk', 'system', 'capabilities']],
  ['network', 'Сеть и транспорт', 'Networking and transport',
    'http1,http1_request,http2,interop,net,rtc,sip,tcp_server,tcp_server.*,webrtc',
    ['sdk', 'network', 'fetch']],
  ['web', 'HTTP-серверы и сервисы', 'HTTP servers and services',
    'app,app_*,graphql,grpc,rpc,server,service,web',
    ['sdk', 'network', 'server']],
  ['database', 'Базы данных и ORM', 'Databases and ORM',
    'db,mongodb,orm,search',
    ['sdk', 'network', 'database']],
  ['security', 'Криптография и аутентификация', 'Cryptography and authentication',
    'auth,crypto,random,security',
    ['sdk', 'system', 'capabilities']],
  ['media', 'Медиа, звонки, игры и GPU', 'Media, calls, games, and GPU',
    'calls,chat,game,gpu,mail,media,messaging',
    ['sdk', 'ui', 'images']],
  ['compute', 'Математика и ML', 'Math and machine learning',
    'math,ml',
    ['book', 'programmable-types']],
  ['native', 'Низкоуровневый API платформ', 'Native platform bindings',
    '',
    ['book', 'native']],
  ['utilities', 'Служебные модули', 'Utility modules', '', ['book']],
];

export const descriptions = {
  language: ['Память, заимствованные представления, итераторы и коллекции.',
    'Memory, borrowed views, iterators, and collections.'],
  runtime: ['Async-задачи, каналы, даты и время, таймеры, логирование и тесты.',
    'Async tasks, channels, date and time, scheduling, logging, and tests.'],
  data: ['Unicode, кодировки, сериализация, схемы и проверка данных.',
    'Unicode, encodings, serialization, schemas, and data validation.'],
  storage: ['Файловая система, пути, ресурсы, хранилища и архивы.',
    'Filesystems, paths, bundled resources, storage, and archives.'],
  ui: ['Окна, layout, компоненты, жесты, анимация и маршруты.',
    'Windows, layout, components, gestures, animation, and routes.'],
  state: ['Хранилища и события, валидация форм и управление запросами.',
    'Stores and events, form validation, and query state management.'],
  system: ['Устройства, разрешения, системные службы и интеграции ОС.',
    'Devices, permissions, system services, and OS integrations.'],
  network: ['DNS, HTTP, WebSocket, сокеты и транспорт для реального времени.',
    'DNS, HTTP, WebSocket, sockets, and real-time transports.'],
  web: ['Серверы, маршрутизация запросов, RPC и контракты сервисов.',
    'Servers, request routing, RPC, and service contracts.'],
  database: ['SQLite, PostgreSQL, запросы ORM, миграции и поисковые интеграции.',
    'SQLite, PostgreSQL, ORM queries, migrations, and search integrations.'],
  security: ['Хеширование, шифрование, ключи, токены и политики доступа.',
    'Hashing, encryption, keys, tokens, and access policies.'],
  media: ['Аудио, видео, звонки, сообщения, игры и GPU.',
    'Audio, video, calls, messaging, games, and GPU.'],
  compute: ['Математика, численные операции и модели машинного обучения.',
    'Mathematics, numerical operations, and machine learning models.'],
  native: ['Прямые привязки к системным API. Поддержка зависит от цели сборки.',
    'Direct bindings to system APIs. Availability depends on the build target.'],
  utilities: ['Связь callback с нативным рантаймом и поддержка низкоуровневых адаптеров.',
    'Callback integration with the native runtime and support for low-level adapters.'],
};

const guides = [
  ['std/memory', 'book', 'memory'], ['std/views', 'book', 'references'],
  ['std/types', 'book', 'programmable-types'], ['std/testing', 'book', 'testing'],
  ['std/config', 'sdk', 'system', 'configuration'], ['std/time', 'sdk', 'system', 'time'],
  ['std/archive', 'sdk', 'system', 'archives'], ['std/compress', 'sdk', 'system', 'archives'],
  ['std/crypto/sha256_stream', 'sdk', 'system', 'hashing'],
  ['std/forms', 'sdk', 'state', 'forms'], ['std/query', 'sdk', 'state', 'query'],
  ['std/router', 'sdk', 'ui', 'navigation'],
  ['std/routing', 'sdk', 'ui', 'navigation'], ['std/ui/theme', 'sdk', 'ui', 'theme'],
  ['std/ui/animation', 'sdk', 'ui', 'animation'], ['std/net/websocket', 'sdk', 'network', 'websocket'],
  ['std/orm', 'sdk', 'network', 'orm'],
];

export function groupFor(path) {
  if (path.startsWith('native/')) return groups.find(([id]) => id === 'native');
  const family = path.split('/')[1];
  return groups.find(([, , , names]) => names.split(',').some(name =>
    name.endsWith('*') ? family.startsWith(name.slice(0, -1)) : name === family
  )) ?? groups.at(-1);
}

export function guideFor(path, group) {
  return guides.find(([prefix]) => path === prefix || path.startsWith(prefix + '/'))?.slice(1) ?? group[4];
}
