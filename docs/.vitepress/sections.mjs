export const book = [
  ['getting-started', 'Установка и первый запуск', 'Install and run'],
  ['basics', 'Значения и функции', 'Values and functions'],
  ['text-and-collections', 'Текст, числа и коллекции', 'Text, numbers, and collections'],
  ['data', 'Структуры, варианты и обобщения', 'Records, variants, and generics'],
  ['patterns', 'Образцы и сужение', 'Patterns and narrowing'],
  ['ownership', 'Владение и ссылки', 'Ownership and references'],
  ['references', 'Ссылки и места хранения', 'References and storage locations'],
  ['memory', 'Перемещение и общее владение', 'Moves and shared ownership'],
  ['scoped-borrows', 'Заимствования в вызовах и задачах', 'Borrows in calls and tasks'],
  ['functions', 'Сигнатуры, методы и операторы', 'Signatures, methods, and operators'],
  ['programmable-types', 'Обобщения и вычисления типов', 'Generics and type computations'],
  ['interfaces', 'Интерфейсы и dyn', 'Interfaces and dyn'],
  ['errors', 'Ошибки и ветвление', 'Errors and control flow'],
  ['modules', 'Модули и ресурсы', 'Modules and assets'],
  ['platforms', 'Платформенные модули и ресурсы', 'Platform modules and assets'],
  ['macros', 'Макросы и генерация объявлений', 'Macros and generated declarations'],
  ['async', 'Асинхронные задачи', 'Async tasks'],
  ['tasks', 'Задачи, группы и контексты', 'Tasks, groups, and contexts'],
  ['testing', 'Тесты и инструменты', 'Testing and tools'],
  ['project', 'Проект и цели сборки', 'Projects and targets'],
  ['native', 'Нативные API и ABI', 'Native APIs and the ABI'],
  ['applications', 'От программы к приложению', 'From a program to an app'],
];

export const sdk = [
  ['ui', 'Интерфейс', 'User interface', [
    ['app', 'Окно и жизненный цикл', 'Windows and lifecycle'],
    ['jsx', 'Компоненты и JSX', 'Components and JSX'],
    ['layout', 'Flex, сетки и размеры', 'Flex, grids, and sizing'],
    ['theme', 'Тема и контекст', 'Theme and context'],
    ['inputs', 'Ввод и формы', 'Input and forms'],
    ['lists', 'Списки и прокрутка', 'Lists and scrolling'],
    ['navigation', 'Маршруты и навигация', 'Routes and navigation'],
    ['dialogs', 'Диалоги и меню', 'Dialogs and menus'],
    ['gestures', 'Указатели и жесты', 'Pointers and gestures'],
    ['animation', 'Анимация и переходы', 'Animation and transitions'],
    ['images', 'Изображения', 'Images'],
  ]],
  ['state', 'Состояние', 'State', [
    ['reactivity', 'Хранилища и вычисления', 'Stores and derived values'],
    ['events', 'События и эффекты', 'Events and effects'],
    ['scopes', 'Изоляция моделей', 'Model isolation'],
    ['forms', 'Поля и валидация', 'Fields and validation'],
    ['query', 'Запросы и состояние загрузки', 'Queries and loading state'],
  ]],
  ['network', 'Сеть и сервер', 'Networking and server', [
    ['fetch', 'Запросы HTTP и HTTPS', 'HTTP and HTTPS requests'],
    ['websocket', 'WebSocket и подписки', 'WebSocket and subscriptions'],
    ['server', 'HTTP-сервер', 'HTTP server'],
    ['database', 'SQLite, PostgreSQL и MongoDB', 'SQLite, PostgreSQL, and MongoDB'],
    ['orm', 'Типизированная ORM', 'Typed ORM'],
  ]],
  ['system', 'Файлы и платформа', 'Files and platform', [
    ['files', 'Файлы и папки', 'Files and directories'],
    ['archives', 'Архивы и сжатие', 'Archives and compression'],
    ['configuration', 'Конфигурация и форматы', 'Configuration and formats'],
    ['time', 'Даты и время', 'Dates and time'],
    ['hashing', 'Хеширование данных', 'Hashing data'],
    ['json', 'JSON и схемы', 'JSON and schemas'],
    ['clipboard', 'Буфер и системный шаринг', 'Clipboard and sharing'],
    ['capabilities', 'Разрешения и интеграции ОС', 'Permissions and OS integrations'],
  ]],
];

export function pageLink(locale, ...path) {
  return '/' + [...(locale === 'en' ? ['en'] : []), ...path, ''].join('/');
}
