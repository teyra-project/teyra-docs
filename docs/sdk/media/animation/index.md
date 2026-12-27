# SVG, Lottie и Rive

Выберите результат, который нужен интерфейсу. Для значка обычно достаточно однажды получить растр нужного размера. Для анимации по времени храните положение воспроизведения. Интерактивная сцена требует ещё и работающего графического движка.

| Задача | С чего начать |
| --- | --- |
| Показать значок SVG | [inspectSvg](/sdk/api/std/media/svg/#item-inspectSvg), [renderSvg](/sdk/api/std/media/svg/#item-renderSvg) |
| Выбрать кадр по времени | [lottiePlayback](/sdk/api/std/media/lottie/player/#item-lottiePlayback), [lottieFramePacer](/sdk/api/std/media/lottie/player/#item-lottieFramePacer) |
| Диагностировать пропуски | [lottieDisplayPacer](/sdk/api/std/media/lottie/pacing/#item-lottieDisplayPacer) |
| Читать анимированное изображение | [Время показа WebP](/sdk/media/image/) |
| Анимировать переход между экранами | [Анимации интерфейса](/sdk/ui/animation/) |

## Растр без лишней работы

Два одинаковых пикселя цвета `#336699` дают два набора байтов `51, 102, 153, 255`. Заданный бюджет проверяется до отрисовки. На один байт меньше — и `inspectSvg` вернёт ошибку.

<<< @/../examples/svg-pixels-test.te{te}

Адаптер принимает самостоятельный статический SVG. Внутренние ссылки вроде `#shape` допустимы, внешние ресурсы и циклы отклоняются. Максимум 1 МиБ исходника, 8 192 пикселя по стороне и 64 МиБ RGBA8. Передайте меньшие бюджеты для миниатюр. Программный холст ThorVG выполняет работу на CPU. Для повторного показа сохраните результат по ключу из содержимого, размера и масштаба или используйте [svgImageView](/sdk/api/std/media/svg/ui/#item-svgImageView).

Для проверки пикселей нужен закреплённый архив ThorVG. На Apple Silicon в Preview 6 версия платформы должна совпадать с архивом. Команда для проверенного архива macOS 26 выглядит так.

```sh
teyra test svg-pixels-test.te --target arm64-apple-macosx26.0.0 --memory-check
```

## Тридцать кадров на экране 60 Гц

Чтобы проверить выбор кадра, достаточно описать шкалу времени. Две секунды при 30 кадрах в секунду дают индексы от 0 до 59. Конечная граница `outFrameExclusive` в диапазон не входит.

<<< @/../examples/lottie-player-test.te{te}

| Время в микросекундах | Кадр | Вывод |
| ---: | ---: | --- |
| 0 | 0 | Первый кадр нужно нарисовать. |
| 16 667 | 0 | `duplicate` позволяет оставить готовый растр. |
| 50 000 | 1 | С последнего вызова прошло два интервала обновления. Один пропущен. |

На настольной системе загрузите реальную шкалу через [inspectLottieTimeline](/sdk/api/std/media/lottie/player/#item-inspectLottieTimeline) из `main`. Если композиция ссылается на картинки, подготовьте JSON один раз с [prepareLottieWithAssets](/sdk/api/std/media/lottie/#item-prepareLottieWithAssets). Передайте данные изображений явно. Для нового индекса вызовите [renderLottieFrame](/sdk/api/std/media/lottie/#item-renderLottieFrame). Используйте номер кадра, размер и идентификатор композиции как ключ кэша. Повторное создание холста ради того же кадра обычно дороже проверки индекса.

### Единицы времени

| Вызов | Что передать |
| --- | --- |
| `display.observe(hostNanos)` | Монотонная отметка в наносекундах |
| `frames.tick(playback, timeline, hostMicros)` | Монотонная отметка в микросекундах |
| `playback.advance(timeline, deltaMillis)` | Прошедшее время в миллисекундах |
| `playback.advanceRated(…, ratePermille)` | 1 000 для обычной скорости, 500 для половинной, −1 000 для обратной |
| `scene.advance(seconds)` в Rive | Интервал в секундах типа `f32` |

При переходе с `observe` на `tick` делите абсолютную отметку на 1 000. Если `tick` уже продвинул ролик, второй вызов `advance` с тем же интервалом удвоит скорость. После перемотки используйте [LottieFramePacer.seek](/sdk/api/std/media/lottie/player/#item-LottieFramePacer.seek), чтобы обновить точку отсчёта.

## Измеряем частоту в main

Пример начинается через десять суток после начала отсчёта. Частота появляется со второй отметки. На 120 Гц обычный интервал занимает около 8,33 мс, следующий интервал в 25 мс охватывает три обновления. Счётчик регистрирует два пропуска.

<<< @/../examples/main/lottie-refresh-test.te{te}

`measuredHzPermille` хранит тысячные доли герца для последнего измерения. `acceptsMeasuredHz(10)` допускает отклонение 1%. Чтобы оценить весь сеанс, смотрите на `trace()`, включая минимальный и максимальный интервалы и общее число пропусков. Время уведомления само по себе не доказывает, что GPU успел вывести кадр.

| Источник в main | Как подключить |
| --- | --- |
| [iOS](/sdk/api/std/media/lottie/pacing/ios/) | Откройте один [CADisplayLink](https://developer.apple.com/documentation/quartzcore/cadisplaylink/timestamp) на 60 или 120 Гц в пределах возможностей экрана. Заберите новое измерение через `drain()`. |
| [Android](/sdk/api/std/media/lottie/pacing/android/) | Откройте один [Choreographer](https://developer.android.com/ndk/reference/group/choreographer) на потоке с Looper. Если `drain()` вернул `null`, свежей отметки нет. |
| [Windows](/sdk/api/std/media/lottie/pacing/windows/) | `waitNext()` ждёт таймер и читает [счётчик времени](https://learn.microsoft.com/en-us/windows/win32/api/profileapi/nf-profileapi-queryperformancecounter). Измеряется период пробуждений. Синхронизацию с выводом обеспечивает графический хост. |
| [Linux](/sdk/api/std/media/lottie/pacing/linux/) | Передайте живые адреса дисплея и поверхности в `unsafe openLottieWaylandFrameSource`. После `request()` хост должен зафиксировать изменения поверхности. `wait()` обрабатывает события до [уведомления Wayland](https://wayland.freedesktop.org/docs/html/apa.html#protocol-spec-wl_surface-request-frame). Для скрытого окна ожидание может затянуться. |

Останавливайте источник через `pause`, возобновляйте через `resume`, освобождайте через `close` до уничтожения окна. Блокирующее ожидание на потоке ввода задержит жесты. Проверить расчёт можно без устройства, а фактическую плавность измеряют на целевом экране.

## Граница с Rive

[inspectRive](/sdk/api/std/media/rive/#item-inspectRive) позволяет прочитать версию до создания сцены. Число 129 записано двумя байтами. В примере после заголовка остался всего один байт, так что открывать его как анимацию нельзя.

В `main` детектор контейнера и парсер ищут `RIVE` по смещению 0. По [формату заголовка](https://github.com/rive-app/rive-runtime/blob/main/include/rive/runtime_header.hpp) `fileId` имеет тип `u64`. Заголовок включает завершающий ноль списка свойств и таблицу индексов полей. В Preview 6 идентификатор имел тип `int`, а смещение данных могло указывать внутрь таблицы.

<<< @/../examples/main/rive-header-test.te{te}

Для воспроизведения нужен отдельный совместимый C-мост хоста. В `main` [openRiveRuntime](/sdk/api/std/media/rive/#item-openRiveRuntime) требует `unsafe`. Укажите путь к доверенной библиотеке через `TEYRA_RIVE_LIBRARY` и проверьте [riveProviderStatus](/sdk/api/std/media/rive/#item-riveProviderStatus). Проверка находит восемь имён. Сигнатуры, происхождение фабрики и рендерера остаются ответственностью хоста.

| Операция | Обязательные символы моста |
| --- | --- |
| Импорт и освобождение файла | `rive_file_import`, `rive_file_delete` |
| Число областей и выбор начальной | `rive_file_artboard_count`, `rive_file_artboard_default` |
| Создание и удаление сцены | `rive_artboard_scene_default`, `rive_scene_delete` |
| Продвижение и отрисовка | `rive_scene_advance`, `rive_scene_draw` |

Передавайте в `advance` от 0 до 60 секунд и в `draw` действительный адрес рендерера того же моста. Сохраните фабрику до `close`. Если мост предоставляет `rive_artboard_delete` или `RIVE_artboard_delete`, SDK освобождает область после сцены. Иначе область принадлежит файлу. Закрытие инвалидирует все копии дескриптора. Обе схемы владения проверяются на тестовом мосте без отрисовки графики.
