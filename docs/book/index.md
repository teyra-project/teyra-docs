<script setup>
import GuideDirectory from '../.vitepress/theme/GuideDirectory.vue'
import { data } from '../.vitepress/guide-index.data.mjs'
</script>

# Книга Teyra

У Teyra есть компилятор, стандартная библиотека и инструменты разработки. В первых главах мы напишем и запустим консольную программу, затем разберём, как передавать данные без лишних копий, обрабатывать ошибки и проверять код тестами.

[Установить Teyra и запустить первую программу](/book/getting-started/) →

<<< @/../examples/hello.te{te}

Сохраните пример в `hello.te`. Команда `teyra run hello.te` выведет `Hello, Teyra!`. В следующей главе [добавим параметры и возвращаемое значение](/book/basics/).

**Какая версия нужна?** Книга охватывает <code>{{ data.release }}</code> и <code>main {{ data.revision || 'local' }}</code>. В [справочнике API](/sdk/api/) выберите версию и платформу, чтобы проверить доступность конкретной перегрузки.

## С чего начать свой проект

| Задача | Прочитайте по порядку |
| --- | --- |
| Написать утилиту | [Аргументы](/book/cli/) → [файлы](/sdk/system/files/) → [тесты](/book/testing/) |
| Собрать сервер | [Ошибки](/book/errors/) → [HTTP](/sdk/network/server/) → [базы данных](/sdk/network/database/) |
| Создать интерфейс | [Окно](/sdk/ui/app/) → [JSX](/sdk/ui/jsx/) → [состояние](/sdk/state/reactivity/) |
| Обработать данные | [Коллекции](/book/text-and-collections/) → [таблицы](/sdk/compute/tables/) → [тензоры](/sdk/compute/tensors/) |
| Работать с памятью | [Владение](/book/ownership/) → [ссылки](/book/references/) → [нативные вызовы](/book/native/) |

## Главы книги

Примеры с пометкой `main` требуют сборки из исходников. Для установленной версии Preview начните с общих примеров. При работе с конкретной функцией откройте [справочник API](/sdk/api/), где есть сигнатуры, параметры, платформы и примеры вызовов.

<GuideDirectory kind="book" />
