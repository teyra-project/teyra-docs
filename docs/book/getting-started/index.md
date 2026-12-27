# Установка и первый запуск

Teyra компилирует файлы `.te` в нативные программы. Это книга для версии **0.106.0 Release Preview**. В следующих главах мы соберём консольную программу, добавим тест и перенесём модель состояния в оконное приложение.

## Установка

В терминале macOS или Linux выполните команду установки.

~~~bash
curl -fsSL https://movpushmov.dev/teyra-language/install.sh | sh
~~~

На Windows используйте PowerShell.

~~~powershell
irm https://movpushmov.dev/teyra-language/install.ps1 | iex
~~~

Откройте новый терминал и проверьте `teyra --version`. Команда `teyra self-update` обновляет установку из канала Preview. Для нативных сборок нужен Clang и системный инструментарий.

## Первый проект

~~~bash
teyra create hello --type cli
cd hello
teyra run
~~~

Команда берёт точку входа из `project.json`. Замените содержимое `src/main.te` и снова запустите проект.

<<< @/../examples/hello.te{te}

Программа печатает `Hello, Teyra!`. Пакет `std/io` поставляется вместе с компилятором, а выполнение начинается в `main`.

## Проверить и собрать

~~~bash
teyra check
teyra build --prod
~~~

`check` проверяет исходники, включая правила владения. `build` также компилирует и компонует исполняемый файл. Путь к нему появляется в выводе команды.
