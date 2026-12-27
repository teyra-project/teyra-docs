# Тесты и инструменты

Положите проверку в `tests/prices-test.te`. `std/testing` даёт assertions, а блок `test` объявляет отдельный сценарий.

<<< @/../examples/prices-test.te{te}

~~~bash
teyra test tests
teyra test tests -t "discount"
teyra test tests --memory-check
~~~

## Форматтер, линтер и редактор

~~~bash
teyra fmt src/main.te
teyra fmt src/main.te --check
teyra lint src/main.te --max-line-length 100
~~~

Форматтер применяет пробелы, переносы и отступы. Линтер проверяет правила стиля, включая предел длины строки. В CI используйте `fmt --check`, чтобы проверка сообщала о расхождении. Языковой сервер запускается через `teyra lsp --stdio` и обслуживает подсказки, навигацию и диагностику редактора.

Чтобы сохранить длинное значение целиком, поставьте над ним `// lint-ignore-next-line max-line-length -- причина`. Укажите конкретную причину, например «URL должен совпадать с внешним контрактом».

## Индекс, зависимости и LLVM IR

Эти команды работают с одним исходником или с каталогом проекта. `index` записывает модульный индекс для инструментов. `graph` показывает связи между модулями в Mermaid или JSON. `emit-ir` записывает LLVM IR для выбранной цели.

~~~bash
teyra index src/main.te --all-targets -o symbols.json
teyra graph src/main.te --format mermaid -o modules.mmd
teyra emit-ir src/main.te -o program.ll
~~~

Для проверки конкретной цели передайте `teyra check --target <name-or-triple>`. `teyra test --coverage` сохраняет отчёт о покрытии в `.teyra/coverage/report.json`, а `teyra test --memory-check` включает проверку утечек и областей без аллокаций.
