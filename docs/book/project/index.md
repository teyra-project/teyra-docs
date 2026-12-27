# Проект и цели сборки

Пусть одна утилита должна работать на компьютере разработчика и на сервере Linux x86-64. Опишем обе цели в `project.json`. Проверим, как выбрать другую точку входа, и поймаем ошибку в коде, который на macOS и Windows не попадает в программу.

## Посмотрите, что сгенерировал шаблон

В Preview 6 и `main` команды для этого проекта одинаковы. Начните в каталоге, где ещё нет папки `parcel`.

~~~bash
teyra create parcel --type cli
cd parcel
teyra check
teyra test tests --memory-check
teyra run
~~~

В `src/main.te` находится `main`, а в `src/message.te` — функция `greeting`. Файл `tests/message_test.te` проверяет приветствие. Должен пройти один тест, а программа выведет `Hello from parcel!`.

В корне проекта откройте `project.json`.

~~~json
{
  "name": "parcel",
  "version": "0.1.0",
  "type": "app",
  "entry": "src/main.te",
  "defaultTarget": "local",
  "targets": {
    "local": "host"
  }
}
~~~

| Поле | Что оно задаёт |
| --- | --- |
| `name`, `version` | Имя и версия проекта. Путь выходного файла можно задать отдельно через `-o` |
| `type` | Вид проекта. Для шаблона `cli` это `app`. Значение `"type": "cli"` компилятор отклонит |
| `entry` | Путь к файлу `.te` относительно каталога манифеста. Выход через `../` запрещён |
| `targets` | Словарь имён целей. Значение `host` выбирает платформу машины, на которой запускается компилятор |
| `defaultTarget` | Имя цели при запуске без `--target`. Здесь `local` указывает на `host` |

Для `check`, `build` и `run` без пути компилятор ищет конфигурацию проекта вверх по дереву каталогов. Это можно проверить, запустив `teyra check` из `src`. Перед следующими шагами вернитесь в корень `parcel`.

## Разведите точку входа и платформу

Сохраните этот код в **новом** файле `src/target.te`. Оставьте исходный `main.te` на месте.

<<< @/../examples/workshop-target.te{te}

Функция `edition(): string` определяется один раз для выбранной ОС. Вторую часть строки возвращает [`architecture(): string`](/sdk/api/std/platform/#item-architecture). Например, при локальном запуске на Mac с Apple silicon получится `other / aarch64`.

Замените содержимое манифеста. Мы изменили `entry` и добавили цель `linux`.

~~~json
{
  "name": "parcel",
  "version": "0.1.0",
  "type": "app",
  "entry": "src/target.te",
  "defaultTarget": "local",
  "targets": {
    "local": "host",
    "linux": "x86_64-unknown-linux-gnu"
  }
}
~~~

~~~bash
teyra run --target local
teyra run src/main.te
teyra check --target linux
teyra check --all-targets
~~~

1. Первая команда запускает `src/target.te` на текущей машине.
2. Явно переданный `src/main.te` возвращает исходное приветствие. Поле `entry` остаётся прежним.
3. Проверка `linux` выбирает ветку с `"linux"` без запуска программы.
4. Последняя команда проверяет обе записи `targets`. В выводе ищите метки `[local]` и `[linux]`.

**Практика.** В первой ветке `edition` временно замените строку `"linux"` числом `123`. На macOS и Windows `teyra check --target local` по-прежнему пройдёт. Команда `teyra check --all-targets` покажет для Linux `return value has an incompatible type`, ведь функция обещает `string`. На Linux ошибка видна и локально. Верните строку и снова проверьте обе цели.

## Соберите исполняемый файл

~~~bash
teyra build --dev -o inspect
teyra build --prod -o inspect-prod
./inspect-prod
~~~

На Windows добавьте к именам выходных файлов `.exe` и запустите `.\inspect-prod.exe`. Обе сборки используют `local`. Режим `--dev` подходит для итераций при разработке, `--prod` включает оптимизацию. Для `build` и `run` флаг `--release` равнозначен `--prod`.

Проверка цели Linux подтверждает, что выбранные [модули и условия `@cfg`](/book/platforms/) проходят проверку типов и владения. Для получения исполняемого файла под Linux нужны ещё подходящие системные библиотеки, заголовки и линкер. Проверяйте работу собранной программы на целевой системе.

## Какой шаблон выбрать в следующий раз

| `teyra create` с параметром `--type` | Что получится |
| --- | --- |
| `cli` или `app` | Приложение с `src/main.te` для [консольной утилиты](/book/cli/) |
| `ui` | Проект типа `app` с [описанием окна](/book/applications/) в `src/application.te`. Список платформ задаёт `--platforms` |
| `server` | Сервис с целями `local` и `linux` и примером [HTTP-обработчика](/sdk/network/server/) |
| `library` | Библиотека с `src/lib.te`. Запустите `teyra check` из её каталога |
| `low-level` | Код для среды без ОС с целями `armv7` и `i686` |

Если после правки манифеста видно `defaultTarget names an unknown target`, проверьте написание ключа в `targets`. Имя `host` зарезервировано за текущей машиной. Для другой системы дайте цели собственное имя.

Дальше можно [добавить модули и ресурсы](/book/modules/), [настроить тесты](/book/testing/) или разобрать, как инструменты разработки [переносят состояние при обновлении](/sdk/runtime/development/).
