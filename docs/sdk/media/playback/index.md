# Плеер и системные кнопки

Панель в приложении и экран блокировки должны показывать одно время. Храните позицию в миллисекундах и публикуйте её через [MediaSessionController](/sdk/api/std/system/media_session/#item-mediaSessionController). Подачей звуковых данных управляет [очередь звука](/sdk/media/audio/).

## Пауза и остановка

После перемотки на середину полутораминутной записи пауза сохраняет 45 000 мс. Остановка возвращает позицию к нулю. Тест работает с обработчиком в памяти и оставляет системный плеер без изменений.

<<< @/../examples/playback-test.te{te}

Обновите трек вызовом `updateMetadata`, а скорость через `setRate`. Для прямой трансляции можно оставить `durationMillis: null` и убрать `Seek` из набора команд.

## Если система отклонила обновление

В `main` обработчик `publish` получает предлагаемый снимок. Внутри него `snapshot()` ещё показывает последнее принятое состояние. Когда обработчик вернёт `Ok`, контроллер сохранит новую позицию и ревизию. Ошибка оставит старые значения, а подробности можно прочитать в `lastError()`.

<<< @/../examples/main/playback-rollback-test.te{te}

При входящем звонке запомните, играла ли запись, и вызовите `interrupt`. Решение о `resume` примите после завершения прерывания. Проверьте также смену выхода через [applyAudioRouteChange](/sdk/api/std/system/media_session/#item-applyAudioRouteChange), чтобы после отключения наушников звук не пошёл сразу на динамики.

## Подключить системные команды

1. Передайте обработчик публикации нужной платформы в `mediaSessionController`.
2. Создайте [mediaRemoteSurface](/sdk/api/std/system/media_session/platform/#item-mediaRemoteSurface) с контроллером, обработчиком кнопок и списком разрешённых команд.
3. Подпишитесь на `events()`. Для `Next` и `Previous` выберите новый трек в очереди приложения. При изменении доступных действий вызовите `configure`.
4. Снимите регистрацию кнопок через `surface.close()`, затем закройте контроллер. В `main` при отказе очистки можно повторить закрытие.

| Платформа | Передача команд |
| --- | --- |
| [macOS](/sdk/api/std/system/media_session/macos/) и [iOS](/sdk/api/std/system/media_session/ios/) | MPRemoteCommandCenter. На iOS создайте наблюдатели аудиосеанса на главном потоке. |
| [Android](/sdk/api/std/system/media_session/android/) | Вызывайте `androidMediaPump` для событий MediaSession. |
| [Linux](/sdk/api/std/system/media_session/linux/) | Обслуживайте MPRIS на сеансовой шине D-Bus через `linuxMediaPump`. |
| [Windows](/sdk/api/std/system/media_session/windows/) | Вызывайте `windowsMediaPump` для событий SMTC. |

Адаптеры Android, Linux и Windows возвращают ошибку при создании наблюдателей прерываний и маршрутов. На этих платформах приложению нужен отдельный источник таких событий. Перед выпуском проверьте команды на устройстве с заблокированным экраном.
