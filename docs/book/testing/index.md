# Тесты и инструменты

Возьмите пустую папку без `project.json`, создайте в ней `tests` и `src`. Все команды запускайте из этой папки. В двух тестах проверим цену и преобразование дат. На отдельной программе из `src` разберём форматирование, владение и навигацию по коду.

~~~text
tests/prices-test.te
tests/calendar-property-test.te
src/main.te
~~~

## От одной цены к свойству календаря

Сохраните первый файл как `tests/prices-test.te`. Здесь цена и скидка заданы целыми числами в одних единицах. Имя блока `test` описывает ожидаемое поведение. По нему позже выберем этот тест из двух.

<<< @/../examples/prices-test.te{te}

Вызов [`expect`](/sdk/api/std/testing/#item-expect) получает результат `discounted` и создаёт `Expectation<int>`. Метод [`toBe`](/sdk/api/std/testing/#item-Expectation.toBe) сравнивает его с `1000`. Такой тест хорошо фиксирует конкретный расчёт. Для календаря полезно проверить одно правило на множестве входов, включая даты до 1970 года.

Сохраните второй файл как `tests/calendar-property-test.te`. Преобразование номера дня в дату и обратно должно вернуть исходное число.

<<< @/../examples/calendar-property-test.te{te}

1. [`intGen`](/sdk/api/std/testing/property/#item-intGen) возвращает `Result<Gen<int>, string>`. Оператор `?` извлекает генератор. Диапазон от `-50000` до `50000` включает обе границы.
2. Функция `roundTrip` получает `&int` и возвращает `bool`. Если дата не построилась, проверка возвращает `false`. В ветви успеха она сравнивает два числа типа `i64`.
3. [`property<int>`](/sdk/api/std/testing/property/#item-property) связывает проверку с функцией печати неудачного входа. [`expectProperty`](/sdk/api/std/testing/property/#item-expectProperty) выполняет до `128` итераций с начальным значением `seed = 47`. В отчёте это одна проверка внутри одного теста.

## Запустить оба теста и выбрать один

~~~bash
teyra test tests --memory-check --jobs 1 --report-json tests.json
teyra test tests -t "discount" --report-json discount.json
~~~

Первая команда запускает файлы по очереди и включает проверки памяти, в том числе утечек. Вторая выбирает тест по части **названия**. В имени файла `prices-test.te` слова `discount` нет. Оно есть в `discount reduces the total`.

Откройте поле `summary` в обоих отчётах. Там можно проверить результат независимо от языка терминала и времени сборки.

| Поле | `tests.json` | `discount.json` |
| --- | ---: | ---: |
| `file_count` | 2 | 2 |
| `no_tests_selected_file_count` | 0 | 1 |
| `passed_test_count` | 2 | 1 |
| `failed_test_count` | 0 | 0 |
| `filtered_test_count` | 0 | 1 |

В `files[].tests[]` найдите `title`, `status` и `checks`. У каждого прошедшего теста в первом отчёте `checks` равно `1`. Календарный тест во втором запуске отфильтрован.

### Получить воспроизводимый контрпример

Измените правую часть сравнения в `roundTrip` на `i64(days) + i64(1)` и запустите один файл.

~~~bash
teyra test tests/calendar-property-test.te
~~~

Команда завершится с кодом `1`. Найдите в сообщении эту строку.

~~~text
property failed: seed=47 iteration=0 shrink_steps=1 shrink_candidates=1 counterexample=0
~~~

Ошибка обнаружена на первой итерации с номером `0`. Библиотека проверила один упрощённый вариант и приняла его, потому что ошибка сохранилась. В сообщении показан уже сокращённый вход. Ноль означает день `1970-01-01`. Обратное преобразование даёт `0`, а изменённое условие требует `1`.

Верните `== i64(days)` и повторите команду. Тест снова проходит. Для важных границ добавляйте отдельные случаи, например [последний день месяца](/sdk/system/time/). Генератор с фиксированным `seed` воспроизводит выборку, но не перебирает все дни диапазона.

## Прочитать покрытие одного файла и всего набора

На обеих версиях можно получить отдельный отчёт для каждого файла. Второй команде зададим другое имя отчёта, чтобы сохранить первый.

~~~bash
teyra test tests/prices-test.te --coverage
teyra test tests/calendar-property-test.te --coverage --coverage-report calendar-coverage.json
~~~

Первая команда пишет `.teyra/coverage/report.json`. Для файла с ценой в проверенных сборках строка отчёта заканчивается так.

~~~text
tests/prices-test.te  lines 7/8 (87.5%)  branches 14/30 (46.7%)
~~~

Почему у функции с одним вычитанием столько ветвей? В `files[]` найдите объект с `path`, оканчивающимся на `prices-test.te`. В его `lines[]` есть записи с `function` равным `discounted` и служебная функция `__teyra_test_main`. Для проверки вызова `discounted` найдите у неё `hits > 0`. Поле `totals` учитывает также модули SDK, поэтому общие проценты зависят от версии. Второй отчёт сохраняется в `calendar-coverage.json`, где таким же способом можно найти `roundTrip`.

В `main` с исправлением объединения отчётов запустите оба файла за один раз.

~~~bash
teyra test tests --coverage --jobs 1 --coverage-report suite-coverage.json
~~~

В `suite-coverage.json` должны присутствовать оба файла. Для каждого сравните `line_hits`, `line_total`, `branch_hits` и `branch_total` с его отдельным отчётом. В программе на Teyra прочитать отчёт помогает [`loadCoverageReport`](/sdk/api/std/testing/coverage/#item-loadCoverageReport).

::: warning Preview 6
В `v0.106.0-preview.6` оба теста проходят, но при объединении именно этой пары файлов команда завершается с кодом `1` и сообщением `coverage dump branch metadata changed between children`. Используйте два отдельных запуска выше.
:::

## Проверить программу и применить форматирование

Сохраните следующий пример в `src/main.te`. Два теста выше самостоятельны. Для проверки самой программы запустим её отдельно.

<<< @/../examples/owned-fields.te{te}

~~~bash
teyra check src/main.te
teyra check src/main.te --target x86_64-unknown-linux-gnu
teyra run src/main.te --memory-check
~~~

Обе проверки выводят `checked src/main.te`. Вторая проверяет код для указанной цели. Последняя команда запускает программу на текущей машине.

~~~text
Inbox
Ready
~~~

Сначала проверьте исходное форматирование без записи в файл.

~~~bash
teyra fmt src/main.te --check
~~~

Если сохранить пример без автоформатирования, команда напечатает `would reformat src/main.te` и завершится с кодом `1`. Примените правки, повторите проверку и задайте предел длины строки.

~~~bash
teyra fmt src/main.te
teyra fmt src/main.te --check
teyra lint src/main.te --max-line-length 100
~~~

Форматтер разбивает вложенное выражение `new Note` на несколько строк. Повторная проверка и линтер успешно завершаются без сообщений. Для CI подходят две последние команды. Чтобы увидеть, где именно превышен предел, временно уменьшите его.

~~~bash
teyra lint src/main.te --max-line-length 30
~~~

Первая диагностика указывает на столбец сразу после допустимого предела.

~~~text
src/main.te:1:31: [max-line-length] line has 31 columns (maximum 30)
~~~

Если длинная строка должна сохранить точный URL, можно поместить непосредственно над ней `// lint-ignore-next-line max-line-length -- fixed URL`. Директива относится только к следующей строке. Пустая строка между ней и значением прервёт действие.

## Увидеть, кто владеет данными

Команда `graph` строит граф владения и ссылок между типами. Сохраните две формы одного графа. Для `-o` выбирайте новые имена. Повторная запись в существующий `ownership.mmd` даст `cannot create new generated output`.

~~~bash
teyra graph src/main.te --format mermaid -o ownership.mmd
teyra graph src/main.te --format json -o ownership.json
~~~

В `ownership.mmd` получаем такое описание Mermaid.

~~~text
graph TD
  n0["main::Entry"]
  n1["main::Note"]
  n2["opaque:string"]
  n0 -.->|borrow label| n2
  n0 ==>|owns~ note| n1
  classDef cycle fill:#fee,stroke:#c00
~~~

В JSON корень `roots[0]` равен `main::Entry`, а список циклов `cycles` пуст. В массиве `edges` два ребра.

| Поле | Куда ведёт | Как читать результат |
| --- | --- | --- |
| `label` | `opaque:string` | `kind = "borrow"`, `mutable = false`. Строка принадлежит внешнему владельцу |
| `note` | `main::Note` | `kind = "owns"`, `indirect = true`. Знак `~` показывает косвенное владение через `Owned<Note>` |

Так можно установить, почему программа меняет заголовок заметки через `entry.note`, а для метки ей нужна внешняя переменная. Подробнее об этом различии читайте в [главе о владении](/book/ownership/).

## Найти импорты и объявления

Для связей между модулями используйте `index`. Если нужно исследовать сгенерированный код, запросите LLVM IR.

~~~bash
teyra index src/main.te --all-targets -o symbols.json
teyra emit-ir src/main.te -o program.ll
~~~

- В `symbols.json` у этого примера без манифеста пять профилей для `macos`, `windows`, `linux`, `ios` и `android`. В любом элементе `profiles[]` найдите в `modules[]` запись, где `file` совпадает с верхнеуровневым `entry`. В её `declarations[]` есть `Note`, `Entry` и `main`.
- В `imports[]` того же профиля выберите записи с `from`, равным `entry`. Прямые импорты в поле `specifier` — `std/io` и `std/memory`.
- В `program.ll` найдите начало определения `define i32 @main(`. Это точка входа в LLVM IR.

Для подсказок и перехода к определению редактор запускает `teyra lsp --stdio`. Команда ожидает сообщения протокола LSP через стандартный ввод. Если компилятор сообщает `native language server is missing beside the compiler`, проверьте наличие `teyra-lsp` рядом с ним.

## Что ещё проверять

| Риск | Инструмент |
| --- | --- |
| Изменился формат экспортируемого JSON | [Снимки](/sdk/api/std/testing/snapshot/#item-expectJsonSnapshot) с сортировкой ключей. Для первого эталона включите обновление, затем верните режим сравнения |
| Обработчик неправильно разобрал URL | [Запрос в памяти](/sdk/api/std/testing/http/#item-mockRequest) и [вызов приложения](/sdk/api/std/testing/http/#item-dispatchMockApp) |
| Добавилось копирование большого массива | [Счётчик копий](/sdk/api/std/testing/#item-beginNoArrayClones) с `--memory-check`. Проверяйте результат после измерения, поскольку `expect` сам вызывает `clone` |
| После ошибки изменилось состояние | [Проверка отката и числа уведомлений](/sdk/state/reactivity/) |

[Утверждения](/sdk/api/std/testing/) · [Генераторы](/sdk/api/std/testing/property/) · [Покрытие](/sdk/api/std/testing/coverage/)
