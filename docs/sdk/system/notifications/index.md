# Локальные уведомления

Таймеру нужны два идентификатора. По строке `"break"` приложение находит напоминание, а по `generation` отличает очередную правку от прошлого запуска.

## Обновление без гонки

<<< @/../examples/notifications-test.te{te}

[Планировщик](/sdk/api/std/notifications/schedule/#item-notificationScheduler) хранит записи в памяти. Метод `schedule` проверяет запрос и возвращает его поколение. Вызов `complete` даёт один из трёх результатов.

| Результат | Что произошло |
| --- | --- |
| `Ok(true)` | Завершена текущая версия |
| `Ok(false)` | Записи с таким ID уже нет |
| `Err` | В том числе случай, когда подтверждение относится к старой версии. Новая запись остаётся в очереди |

Тест не показывает баннер. Если напоминание должно пережить перезапуск процесса, сохраните сам запрос и восстановите расписание при старте.

## Срок доставки

На `main` [план транспорта](/sdk/api/std/notifications/actions/#item-notificationTransportPlan) можно проверить для другой платформы на компьютере. Передавайте время Unix в миллисекундах и интервал в секундах.

<<< @/../examples/main/notifications-plan-test.te{te}

Для Android `triggerAtMillis` содержит абсолютное время [RTC_WAKEUP](https://developer.android.com/reference/android/app/AlarmManager#RTC_WAKEUP). На Apple интервал передаётся через `delaySeconds`. Срок действия `expiresAtMillis` ограничивает пригодность запроса. План отклоняет доставку в момент истечения или позже.

| Транспорт на main | Сразу | Через интервал | Что подготовить |
| --- | --- | --- | --- |
| macOS и iOS | Да | Однократно | Пакет приложения, разрешение UserNotifications и категории действий |
| Android | Да | Однократно | Канал, Java-классы хоста и приёмник. При недоступности точного будильника ОС выбирает время в допустимом окне |
| Windows | Да | Из приложения | Зарегистрированный AppUserModelID |
| Linux | Да | Из приложения | Шина сеанса и служба уведомлений |

Для календаря и повторов рассчитайте ближайшее срабатывание в нужном [часовом поясе](/sdk/system/time/). Если транспорт умеет только немедленный показ, дождитесь срока в приложении и создайте запрос с `notificationImmediateTrigger()`. В Preview 6 нельзя полагаться на корректную отложенную доставку этим путём.

## Подключение приложения

[Возможности платформы](/sdk/api/std/notifications/platform/#item-notificationPlatformSupport) описывают адаптер. [Доступность](/sdk/api/std/notifications/native/#item-notificationNativeAvailability) проверяет текущий хост. Разрешение пользователя проверяйте отдельно перед показом.

<<< @/../examples/notifications-host.te{te}

Сохраните `Reminders` на время работы приложения. Передайте в `bridge.show` запрос и текущее время Unix в миллисекундах. Возвращённый токен означает принятие команды. Чтобы убрать один баннер, вызовите `bridge.withdraw("break")`. При закрытии примера мост пытается снять свои уведомления, затем освобождается хост.

- На Apple отслеживайте операции и ответы в [адаптере UserNotifications](/sdk/api/std/notifications/native/macos/#item-MacNativeNotificationAdapter.operations).
- На Linux ключ `default` зарезервирован для открытия. [`pump`](/sdk/api/std/notifications/native/linux/#item-LinuxNativeNotificationAdapter.pump) забирает действия и причины закрытия из очереди. См. [протокол уведомлений](https://specifications.freedesktop.org/notification-spec/latest/protocol.html).
- На Windows создавайте и закрывайте адаптер в одном потоке. Он хранит исходный объект для [`Hide`](https://learn.microsoft.com/en-us/uwp/api/windows.ui.notifications.toastnotifier.hide). Вызов после закрытия отклоняется.

Для доставки с сервера откройте [Push и очередь отправки](/sdk/network/push/).
