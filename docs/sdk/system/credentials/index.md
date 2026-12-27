# Хранилище и вход с устройства

Возьмём редактор с несколькими профилями. После запуска он ищет сохранённый токен. При открытии личного проекта просит подтвердить присутствие пользователя. Вход с нового устройства требует отдельного обмена с сервером. У каждой задачи свой API.

## Сохранить токен

| Задача | API | Время жизни |
| --- | --- | --- |
| Сохранить уже существующую строку | [saveCredentialText](/sdk/api/std/system/credentials/text_store/#item-saveCredentialText) | Сервис и аккаунт образуют ключ записи. Копии строки у приложения остаются в памяти. |
| Прочитать строку | [loadCredentialText](/sdk/api/std/system/credentials/text_store/#item-loadCredentialText) | `Ok(null)` означает отсутствие записи. При `Err` сообщите об ошибке хранилища. |
| Работать с байтами | [CredentialManager](/sdk/api/std/system/credentials/#item-credentialManager) | `save` забирает владение. У результата `load` вызовите `destroy` после последнего чтения. |
| Скрыть значение в журнале | [SecretString](/sdk/system/secrets/) | Обёртка маскирует текст при форматировании. |

Используйте постоянное имя сервиса и независимый ID аккаунта. При выходе удалите запись конкретного аккаунта через `removeCredentialText`. Для устройств Apple доступен Keychain, для Windows Credential Manager, для Linux Secret Service. Текстовое хранилище Android требует контекст Activity. Хост устанавливает его через `installAndroidCredentialScope`.

## Запросить подтверждение

Обработчик теста возвращает код выбора другого способа входа. Без явного разрешения на такой переход приложение видит отмену. С разрешением оно может предложить пользователю следующий шаг.

<<< @/../examples/auth-outcome-test.te{te}

Лишь `SystemAuthOutcome.Success` означает успешное подтверждение. `Ok` также оборачивает отказ, отмену и блокировку. Для нескольких попыток создайте [systemAuthSession](/sdk/api/std/system/credentials/platform/#item-systemAuthSession) с лимитом от 1 до 5. В `main` отмена и блокировка завершают проверку. Если пользователь закрыл окно, `close()` не даст позднему ответу изменить решение.

На Android используйте [beginAndroidSystemAuth](/sdk/api/std/system/credentials/android/#item-beginAndroidSystemAuth) с идентификатором запроса и поколением Activity. На Linux для системного подтверждения понадобится собственный обработчик.

## Войти по ключу доступа

[PasskeySession](/sdk/api/std/system/credentials/#item-passkeySession) отслеживает один локальный запрос. В тесте сервер разрешил ключ `b2Fr`, а ответ относится к `ZWxt`. В `main` такой запрос переходит в `Failed`. Время отсчитывается от создания сеанса по одним часам в миллисекундах.

<<< @/../examples/main/passkey-lifecycle-test.te{te}

В тесте все значения фиксированы. В приложении сервер создаёт новый запрос, а [PasskeyCeremony](/sdk/api/std/system/credentials/platform/#item-passkeyCeremony) связывает его с системной панелью. `Completed` описывает локальный этап. Перед выдачей серверной сессии передайте исходные данные ответа серверу для [проверки WebAuthn](https://www.w3.org/TR/webauthn-2/#sctn-verifying-assertion). Одного идентификатора ключа недостаточно.

| Платформа | Что подготовить |
| --- | --- |
| [macOS и iOS](/sdk/api/std/system/credentials/apple/) | Живое окно для показа панели. Считайте ответ через `applePasskeyLastResult` до `applePasskeyClose`. |
| [Windows](/sdk/api/std/system/credentials/windows/) | Активное окно. Для регистрации передайте стабильный ID пользователя от 1 до 64 байт. |
| [Android](/sdk/api/std/system/credentials/android/) | Предоставьте адаптер Credential Manager со стороны хоста. |
| [Linux](/sdk/api/std/system/credentials/linux/) | Подключите внешний адаптер FIDO2. |
