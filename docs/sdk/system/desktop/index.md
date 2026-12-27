# Ссылки, автозапуск и окна

Приложение для заметок запускается по ссылке, открывает вторую заметку в уже работающем процессе и по просьбе пользователя скрывается в области уведомлений. Разберём, когда можно показать заметку, как вернуть окно после перезапуска и что делать, если значок исчез.

Первые пять примеров работают в Preview 6 и в `main`. Они используют тестовые обработчики, поэтому браузер и системные настройки останутся закрытыми. Запустите первый тест из корня проекта документации.

```sh
teyra test examples/desktop-lesson-links-test.te --memory-check
```

## Принять ссылку на заметку

[Маршрутизатор](/sdk/api/std/system/links/#item-openLinkRouter) хранит две очереди. Вызовите `register()` перед первым `receive`. При запуске передайте `coldStart = true` и отложите переход к заметке до готовности окна.

<<< @/../examples/desktop-lesson-links-test.te{te}

Метод `receive` возвращает `Result<LinkDelivery, LinkError>`. Успешный результат означает, что событие уже в очереди. Чтобы не открыть одну заметку дважды, выполняйте переход при чтении очереди.

Первый непустой вызов `takeColdStart()` отдаёт накопленные ссылки и завершает приём ссылок запуска. Поэтому вторая попытка с `true` даёт `DuplicateColdStart`. Ссылки для работающего приложения передавайте с `false`. Вызов `drainWarm()` возвращает их в порядке поступления и очищает очередь.

Для `https://notes.example/note/18` вызов `receive` возвращает `Err` с кодом `AssociationUnverified`, пока хост не подтвердил связь приложения с доменом. В тесте вызов [verifyAssociation](/sdk/api/std/system/links/#item-LinkRouter.verifyAssociation) имитирует ответ ОС. В приложении передавайте результат проверки конкретного домена, полученный от хоста. Перед показом заметки проверьте путь и право пользователя читать запись.

У [платформенного адаптера](/sdk/api/std/system/links/platform/#item-platformLinkBackend) набор допустимых привязок зависит от ОС. Для `universalHosts` на macOS хост проверяет право приложения на связанные домены. Адаптеры Linux и Windows отклоняют непустой список `universalHosts`. Для собственной схемы `notedemo` в этих адаптерах оставьте оба списка веб-доменов пустыми.

В Windows и Linux [nativeInboundURL](/sdk/api/std/system/links/platform/#item-nativeInboundURL) читает аргументы запуска. В `main` учитывается и первый пользовательский аргумент. Preview 6 его пропускает, поэтому единственная ссылка может потеряться.

В Preview 6 вызывайте `close()` только после успешного `register()`. Иначе маршрутизатор попросит хост удалить даже те схемы, которые сам не регистрировал. В `main` закрытие незарегистрированного маршрутизатора пропускает этот шаг.

## Передать ссылку другой программе

Чтобы открыть справку в браузере, передайте адрес страницы в [openExternalURL](/sdk/api/std/system/open_url/#item-openExternalURL). В тесте [openURLWithBackend](/sdk/api/std/system/open_url/#item-openURLWithBackend) выполняет ту же проверку адреса и вызывает переданную функцию.

<<< @/../examples/desktop-lesson-outbound-test.te{te}

| Адрес | Результат | Вызов обработчика |
| --- | --- | --- |
| `https://notes.example/help` | `Ok(Requested)` | Обработчик принял запрос. Загрузка страницы ещё не подтверждена. |
| `mailto:help@notes.example` | `Ok(Rejected)` | Обработчик вернул `false`. |
| `notedemo://note/17` | `Err` | Обработчик не вызывался. Допустимы `http`, `https` и `mailto`. |

После трёх попыток счётчик равен двум. Сам обработчик тоже может вернуть `Err`, поэтому сохраняйте текст ошибки для диагностики.

## Настроить автозапуск при входе

Сначала проверьте [план регистрации](/sdk/api/std/system/install/platform/#item-loginItemPlan). У нового плана `enabled = true`. Это желаемая настройка. Изменение копии плана оставляет исходный план и настройки пользователя нетронутыми.

<<< @/../examples/desktop-lesson-startup-test.te{te}

Текущее состояние читает [NativeLoginItem.status](/sdk/api/std/system/install/native/#item-NativeLoginItem.status). В Windows для плана `RunKey` адаптер проверяет значение в разделе `Run` реестра пользователя. В Linux для плана `Autostart` адаптер ищет файл `org.example.notes.desktop` по ID приложения. Поле `command` плана содержит пример пути.

На macOS [loginAtStartupStatus](/sdk/api/std/system/startup/macos/#item-loginAtStartupStatus) возвращает состояние `SMAppService`. Если запрос завершился ошибкой, покажите, что состояние неизвестно. Код из неудачного запроса использовать нельзя.

| Код | Состояние | Что показать пользователю |
| --- | --- | --- |
| 0 | `NotRegistered` | Предложить включить запуск при входе. |
| 1 | `Enabled` | Переключатель включён. |
| 2 | `RequiresApproval` | Предложить подтвердить запуск в системных настройках. |
| 3 | `NotFound` | Сообщить, что система не нашла службу приложения. |

Вызывайте [setLoginItemRegistration](/sdk/api/std/system/startup/macos/#item-setLoginItemRegistration) при изменении переключателя пользователем и затем перечитывайте состояние. Для перехода в настройки есть [requestOpenLoginItemsSettings](/sdk/api/std/system/startup/actions/macos/#item-requestOpenLoginItemsSettings). Результат `RequestedOpen` подтверждает отправку запроса. После возвращения пользователя обновите статус ещё раз.

## Скрыть окно и сохранить путь обратно

При закрытии окна [координатор](/sdk/api/std/system/tray/platform/#item-trayWindowCoordinator) вызывает `hide`, только когда включено скрытие и доступен значок. В остальных случаях он вызывает `quit`. Для команды «Показать заметки» используйте постоянный ID `show`, чтобы перевод названия не менял действие.

<<< @/../examples/desktop-lesson-tray-test.te{te}

Если значок исчез, вызов `trayAvailability(false)` изменит поведение следующего закрытия. Уже скрытое окно останется скрытым. Вызовите `restore()` и проверьте `hidden()`. Метод возвращает `Unchanged` и после успешного восстановления, и для уже видимого окна.

| Задача | Что проверить |
| --- | --- |
| Установить значок | [trayPlatformNativeReadiness](/sdk/api/std/system/tray/platform/#item-trayPlatformNativeReadiness) сообщает о наличии адаптера. Обработайте результат [trayPlatformNativeItem](/sdk/api/std/system/tray/platform/#item-trayPlatformNativeItem) перед включением скрытия. |
| Управлять окном | [trayWindowPortForHost](/sdk/api/std/system/tray/platform/#item-trayWindowPortForHost) принимает номер окна на macOS. На Windows и Linux он возвращает `Err`. Там передайте собственный `TrayWindowPort`. |
| Пережить перезапуск оболочки | У сохранённого значка вызовите [recover](/sdk/api/std/system/tray/native/#item-TrayNativeItem.recover). Если восстановить значок не удалось, верните пользователю окно. При выходе вызовите `dispose()`. |

Для всплывающих напоминаний см. [уведомления](/sdk/system/notifications/).

## Восстановить окна и фокус

Модуль [std/system/windows](/sdk/api/std/system/windows/) моделирует окна на разных ОС. Перед `shutdown()` сохраните снимок и номер поколения. В примере второе окно находится справа от списка заметок и должно снова получить фокус.

<<< @/../examples/desktop-lesson-windows-test.te{te}

1. [windowSnapshotJson](/sdk/api/std/system/windows/#item-windowSnapshotJson) сохраняет список окон и `focused`. Поколение храните отдельно. При чтении `restoredGeometry` получает `null`, а `quitRequested` получает `false`.
2. [windowRestorationPlan](/sdk/api/std/system/windows/platform/#item-windowRestorationPlan) проверяет ненулевое поколение, уникальность ID и наличие окна с указанным фокусом. План принимает до 32 окон с масштабом от 1 до 4. Обычный сеанс допускает до 64 окон.
3. Новый `windowSession` выбирает первое окно. Вызовите `focus(id)` с сохранённым ID и передайте выбор оконному хосту. Закрытие последнего окна устанавливает `quitRequested`. Для скрытия в область уведомлений оставьте окно в сеансе.

Если ОС создала второй процесс, перешлите запрос основному через [singleInstanceBridge](/sdk/api/std/system/windows/platform/#item-singleInstanceBridge) с подключённым транспортом. Очередь [singleInstance](/sdk/api/std/system/windows/#item-singleInstance) живёт в памяти одного процесса.

Для [receive(maximum)](/sdk/api/std/system/windows/platform/#item-SingleInstanceBridge.receive) задайте предел от 0 до 64. В `main` слишком большой ответ транспорта даёт `Err`. В Preview 6 проверяйте длину полученного массива перед обработкой.

## Прочитать одно сообщение D-Bus в Linux

Этот пример рассчитан на `main`. В Preview 6 у соединения нет метода `close()`. Проверить код для Linux можно без соединения с шиной.

```sh
teyra check examples/main/desktop-lesson-dbus.te --target x86_64-unknown-linux6.1-gnu
```

<<< @/../examples/main/desktop-lesson-dbus.te{te}

Без аргументов программа печатает `Pass --read-one to inspect the Linux session bus` и завершается с кодом 0. Параметр `--read-one` на Linux открывает [отдельное соединение](/sdk/api/native/linux/DBus/#item-openSession) и проверяет его очередь один раз. На других ОС программа с этим параметром пишет `Linux session bus required` в поток ошибок и возвращает код 1.

[Метод takeMessage](/sdk/api/native/linux/DBus/#item-DBusConnection.takeMessage) возвращает `Ok(null)`, если очередь сейчас пуста. В этом случае пример выводит `No message waiting`. Для сообщения с заголовком `member` он выводит имя метода или сигнала. [Метод poll](/sdk/api/native/linux/DBus/#item-DBusConnection.poll) удаляет до 16 сообщений, поэтому вызов перед `takeMessage()` может потерять нужное событие.

Внутренний `defer` вызывает `message.unref()` после чтения заголовка. Внешний закрывает соединение даже при ошибке чтения. В `main` копии одного дескриптора видят общее состояние. Повторное освобождение через другую копию возвращает `false`.
