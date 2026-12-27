const programs = {
  collections: String.raw`import { print } from "std/io";

struct Task {
    name: string;
    priority: int;
    done: bool;
}

fn nextTasks(tasks: &Task[]): string {
    return tasks
        .filter(task => !task.done)
        .toSorted((a, b) => b.priority - a.priority)
        .map(task => task.name)
        .join(" → ");
}

fn main() {
    const tasks = [
        new Task { name: "Parser", priority: 2, done: false },
        new Task { name: "Docs", priority: 1, done: true },
        new Task { name: "Runtime", priority: 3, done: false },
    ];

    print(nextTasks(tasks));
    print(tasks.length);
}`,
  ownership: String.raw`import { print } from "std/io";
import { toString } from "std/text";

struct Stock {
    name: string;
    available: int;
}

fn reserve(stock: &mut Stock, quantity: int): Result<int, string> {
    if quantity <= 0 {
        return Err("Quantity must be positive");
    }

    if quantity > stock.available {
        return Err("Not enough stock");
    }

    stock.available -= quantity;
    return Ok(quantity);
}

fn remaining(stock: &Stock): string {
    return stock.name + ": " + toString(stock.available) + " left";
}

fn finish(stock: &move Stock): string => stock.name;

fn main() {
    let keyboard = new Stock { name: "Keyboard", available: 12 };

    match reserve(keyboard, 3) {
        Ok(quantity) => print("Reserved: " + toString(quantity)),
        Err(error) => print(error),
    }
    print(remaining(keyboard));
    print(finish(keyboard));
}`,
  errors: String.raw`import { print } from "std/io";
import { parse, Json } from "std/json";
import { toString } from "std/text";

struct Config {
    host: string;
    port: int;
}

fn loadConfig(source: &string): Result<Config, string> {
    const json = parse(source)?;
    const port = match json.getOrNull("port") {
        value: Json => match value.asInt() {
            Ok(number) => number,
            Err(_) => { return Err("Port must be an integer"); },
        },
        null => 8080,
    };
    if port < 1 || port > 65535 {
        return Err("Invalid server port");
    }

    return Ok(new Config { host: "127.0.0.1", port });
}

fn main() {
    match loadConfig("{\"port\":9000}") {
        Ok(config) => print(config.host + ":" + toString(config.port)),
        Err(error) => print(error),
    }
}`,
  state: String.raw`import { print } from "std/io";
import { store, computed } from "std/reactivity";

struct Item {
    price: int;
    quantity: int;
}

fn main() {
    const cart = store([
        new Item { price: 4500, quantity: 1 },
        new Item { price: 200, quantity: 2 },
    ]);
    const subtotal = computed(() => cart.get().reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    ));
    const delivery = computed(() => subtotal.get() >= 5000 ? 0 : 350);
    const total = computed(() => subtotal.get() + delivery.get());

    print(total.get());
    match cart.update(items => { items[0].quantity += 1; }) {
        Ok(_) => print(total.get()),
        Err(error) => print(error),
    }
}`,
  jsx: String.raw`import { print } from "std/io";

fn Greeting(props: &{ name: string }): string {
    return "Hello, " + props.name + "!";
}

fn main() {
    const greeting = <Greeting name="Teyra" />;
    print(greeting);
}`,
};

export const content = {
  ru: {
    lang: 'ru', locale: 'ru_RU', title: 'Teyra — пиши свободно. Собирай нативно.',
    description: 'Teyra Release Preview — нативный язык с проверяемым владением, встроенным JSX и инструментами разработки.',
    navLabel: 'Навигация', nav: ['Возможности', 'Взгляд на код', 'Установка'],
    skip: 'К содержимому', language: 'Язык сайта',
    hero: ['Пиши свободно.', 'Собирай', 'нативно.'],
    heroText: 'От ясного кода — к быстрым приложениям. Знакомый синтаксис, безопасная работа с памятью и возможности нативного языка.',
    primary: 'Установить Teyra', secondary: 'Посмотреть код',
    signal: 'Ранний публичный выпуск для знакомства с языком',
    coordinates: 'Идея → код → приложение',
    facts: [['AOT', 'Сразу в машинный код'], ['Ownership', 'Память под контролем'], ['std', 'Ближе к приложению']],
    featuresEyebrow: 'ВЫСОКИЙ УРОВЕНЬ МЫСЛИ',
    featuresTitle: ['Выразительность языка', 'точность исполнения'],
    featuresText: 'Синтаксис помогает выразить идею. Система типов и правила владения помогают сохранить её смысл — вплоть до машинного кода.',
    features: [
      {tag: 'NATIVE', title: 'Компилируется в приложение.', text: 'Teyra создаёт нативные исполняемые файлы. Код работает напрямую на машине, без виртуальной машины Teyra.', icon: 'native'},
      {tag: 'OWNERSHIP', title: 'Намерение видно в сигнатуре.', text: 'Сигнатуры различают чтение через &T, изменение через &mut T и передачу через &move T. Проверка времени жизни выполняется при компиляции.', icon: 'ownership'},
      {tag: 'TYPES', title: 'Сложные данные, ясные типы.', text: 'Структуры, enum, Result, обобщения и интерфейсы помогают строить точные модели и находить ошибки до запуска.', icon: 'types'},
      {tag: 'STATE', title: 'Состояние связано с действием.', text: 'Stores, computed, события, эффекты и транзакции входят в стандартную библиотеку. Зависимости обновляются вслед за данными.', icon: 'state'},
      {tag: 'ASYNC', title: 'Задачи с понятным временем жизни.', text: 'Future, async / await, таймеры, отмена и группы задач — для последовательной работы с асинхронными процессами.', icon: 'async'},
      {tag: 'JSX', title: 'JSX в обычных .te-файлах.', text: 'Объявляйте нативный интерфейс с JSX. Обычные функции могут быть компонентами; состояние ведёт std/reactivity.', icon: 'syntax'},
      {tag: 'TOOLS', title: 'Форматтер, линтер и LSP.', text: 'teyra fmt форматирует код, teyra lint проверяет стиль, а языковой сервер даёт подсказки типов, автодополнение и переход к определению.', icon: 'tools'},
      {tag: 'WORKFLOW', title: 'Проверка, тесты и dev-сборки.', text: 'Проекты описываются в project.json. В CLI есть teyra check, teyra test, сборки --dev и --prod и горячее обновление для поддерживаемых настольных сценариев.', icon: 'workflow'},
    ],
    codeEyebrow: 'ЗНАКОМЫЙ С ПЕРВОЙ СТРОКИ',
    codeTitle: ['Меньше расстояния', 'между мыслью и кодом.'],
    codeText: 'Очередь задач, резервирование товара, конфигурация сервера и расчёт корзины — с проверяемым владением, тернарными выражениями и встроенным JSX.',
    tabLabel: 'Примеры Teyra', output: 'Вывод',
    examples: [
      {
        id: "collections", label: "Коллекции",
        title: "Отбор и приоритеты в одной цепочке",
        detail: "Записи задают форму задачи, &Task[] отмечает чтение, а filter, toSorted и map описывают обработку по порядку.",
        file: "tasks.te", code: programs.collections, result: "Runtime → Parser\n3",
      },
      {
        id: "ownership", label: "Владение",
        title: "Резервирование с явным доступом к данным",
        detail: "&mut Stock даёт доступ на изменение, &Stock — на чтение. Последний вызов передаёт Stock функции finish через &move Stock.",
        file: "inventory.te", code: programs.ownership, result: "Reserved: 3\nKeyboard: 9 left\nKeyboard",
      },
      {
        id: "errors", label: "Ошибки",
        title: "Конфигурация с проверкой на каждом шаге",
        detail: "Парсинг JSON, значение по умолчанию и проверка порта объединены через Result, match и ранний выход с ?.",
        file: "config.te", code: programs.errors, result: "127.0.0.1:9000",
      },
      {
        id: "state", label: "Состояние",
        title: "Корзина с зависимыми вычислениями",
        detail: "Сумма, доставка и итог связаны через computed. Условие доставки записано тернарным выражением.",
        file: "cart.te", code: programs.state, result: "5250\n9400",
      },
      {
        id: "jsx", label: "JSX",
        title: "Обычная функция как компонент",
        detail: "Тег Greeting вызывает функцию с типизированными свойствами. Этот пример работает в обычном .te-файле.",
        file: "greeting.te", code: programs.jsx, result: "Hello, Teyra!",
      },
    ],
    launchTitle: 'Установить Teyra',
    launchText: 'Release Preview — ранняя публичная версия. Синтаксис, стандартная библиотека и инструменты продолжают развиваться.',
    installPending: 'Сборки Release Preview пока недоступны.',
    installPlatforms: ['macOS и Linux', 'Windows PowerShell', 'Обновление'],
    installAfter: 'Откройте новый терминал и выполните teyra --version. Для сборки программ нужен Clang и SDK вашей платформы.',
    platforms: 'macOS 14+ (Apple Silicon и Intel), Linux с glibc 2.39+ (x86-64 и ARM64), Windows (x86-64).',
    copy: 'Копировать', copied: 'Скопировано', back: 'К началу', footer: '© movpushmov',
    figureLabel: 'Вращающийся пульсар с объёмной магнитосферой, тонкими магнитными дугами и потоками частиц',
  },
  en: {
    lang: 'en', locale: 'en_US', title: 'Teyra — write freely. Build natively.',
    description: 'Teyra Release Preview is a native language with checked ownership, built-in JSX, and developer tooling.',
    navLabel: 'Navigation', nav: ['Features', 'A look at the code', 'Install'],
    skip: 'Skip to content', language: 'Site language',
    hero: ['Write freely.', 'Build', 'natively.'],
    heroText: 'From clear code to fast applications. Familiar syntax, memory safety, and the power of a native language.',
    primary: 'Install Teyra', secondary: 'See the code',
    signal: 'An early public release to try the language',
    coordinates: 'Idea → code → application',
    facts: [['AOT', 'Straight to machine code'], ['Ownership', 'Memory under control'], ['std', 'Closer to your application']],
    featuresEyebrow: 'THINK AT A HIGHER LEVEL',
    featuresTitle: ['Expressive by design', 'precise in execution'],
    featuresText: 'Syntax helps you express an idea. Types and ownership rules help preserve its meaning, all the way down to machine code.',
    features: [
      {tag: 'NATIVE', title: 'Compiles into an application.', text: 'Teyra produces native executables. Your code runs directly on the machine, without a Teyra virtual machine.', icon: 'native'},
      {tag: 'OWNERSHIP', title: 'Intent in the signature.', text: 'Signatures distinguish reads with &T, mutation with &mut T, and transfers with &move T. Lifetimes are checked at compile time.', icon: 'ownership'},
      {tag: 'TYPES', title: 'Complex data, clear types.', text: 'Structs, enums, Result, generics, and interfaces help you build precise models and catch errors before execution.', icon: 'types'},
      {tag: 'STATE', title: 'State stays connected.', text: 'Stores, computed values, events, effects, and transactions live in the standard library. Dependencies update as your data changes.', icon: 'state'},
      {tag: 'ASYNC', title: 'Tasks with clear lifetimes.', text: 'Future, async / await, timers, cancellation, and task groups give asynchronous work a consistent structure.', icon: 'async'},
      {tag: 'JSX', title: 'JSX in ordinary .te files.', text: 'Build native interfaces with JSX. Ordinary functions can be components, with state from std/reactivity.', icon: 'syntax'},
      {tag: 'TOOLS', title: 'Formatter, linter, and LSP.', text: 'teyra fmt formats code and teyra lint checks style. The language server provides type hints, completion, and go-to-definition.', icon: 'tools'},
      {tag: 'WORKFLOW', title: 'Checks, tests, and dev builds.', text: 'Projects use project.json. The CLI includes teyra check, teyra test, --dev and --prod builds, and hot updates for supported desktop workflows.', icon: 'workflow'},
    ],
    codeEyebrow: 'FAMILIAR FROM THE FIRST LINE',
    codeTitle: ['Less distance', 'between thought and code.'],
    codeText: 'A task queue, stock reservations, server configuration, and a shopping cart, with checked ownership, conditional expressions, and built-in JSX.',
    tabLabel: 'Teyra examples', output: 'Output',
    examples: [
      {
        id: "collections", label: "Collections",
        title: "Selection and priority in one pipeline",
        detail: "Records define each task, &Task[] marks read access, and filter, toSorted, and map describe the processing in order.",
        file: "tasks.te", code: programs.collections, result: "Runtime → Parser\n3",
      },
      {
        id: "ownership", label: "Ownership",
        title: "Reservations with explicit data access",
        detail: "&mut Stock allows mutation and &Stock allows reads. The final call transfers Stock into finish through &move Stock.",
        file: "inventory.te", code: programs.ownership, result: "Reserved: 3\nKeyboard: 9 left\nKeyboard",
      },
      {
        id: "errors", label: "Errors",
        title: "Configuration checked at every step",
        detail: "JSON parsing, a default value, and port validation come together through Result, match, and early returns with ?.",
        file: "config.te", code: programs.errors, result: "127.0.0.1:9000",
      },
      {
        id: "state", label: "State",
        title: "A cart with dependent calculations",
        detail: "Computed values connect the subtotal, delivery, and total. A conditional expression determines the delivery cost.",
        file: "cart.te", code: programs.state, result: "5250\n9400",
      },
      {
        id: "jsx", label: "JSX",
        title: "An ordinary function as a component",
        detail: "The Greeting tag calls a function with typed props. This example works in an ordinary .te file.",
        file: "greeting.te", code: programs.jsx, result: "Hello, Teyra!",
      },
    ],
    launchTitle: 'Install Teyra',
    launchText: 'Release Preview is an early public version. The syntax, standard library, and tools are still evolving.',
    installPending: 'The Release Preview builds are not available yet.',
    installPlatforms: ['macOS and Linux', 'Windows PowerShell', 'Update'],
    installAfter: 'Open a new terminal and run teyra --version. Building programs requires Clang and the SDK for your platform.',
    platforms: 'macOS 14+ (Apple Silicon and Intel), Linux with glibc 2.39+ (x86-64 and ARM64), Windows (x86-64).',
    copy: 'Copy', copied: 'Copied', back: 'Back to top', footer: '© movpushmov',
    figureLabel: 'A rotating pulsar with a three-dimensional magnetosphere, fine magnetic arcs and particle streams',
  },
};
