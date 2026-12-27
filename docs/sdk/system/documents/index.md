# Выбор и импорт документов

Пользователь выбирает файл в облачной папке. Если приложению нужно только показать заголовок, прочитайте его прямо в обработчике. Если файл нужен после закрытия окна, сохраните локальную копию или закладку. Строка пути сама по себе не даёт постоянного доступа.

| Задача | Вызов | Что остаётся у приложения |
| --- | --- | --- |
| Прочитать небольшой документ | [pickDocumentBytes](/sdk/api/std/system/documents/dialogs/#item-pickDocumentBytes) | Имя и байты в памяти |
| Загрузить большой файл позже | [importDocumentFile](/sdk/api/std/system/documents/dialogs/#item-importDocumentFile) | Копия в новом файле приложения |
| Отдать файл пользователю | [exportDocumentFile](/sdk/api/std/system/documents/dialogs/#item-exportDocumentFile) | Исходный файл приложения |
| Подготовить фото и видео | [pickMedia](/sdk/api/std/system/documents/media/#item-pickMedia) | Подборка во временной папке до `cleanup()` |

## Отмена и ошибка

Здесь тест подставляет ответ системы, поэтому окно не откроется. [DocumentService.pick](/sdk/api/std/system/documents/#item-DocumentService.pick) возвращает пустой массив при отмене. В асинхронных функциях из [dialogs](/sdk/api/std/system/documents/dialogs/) тот же исход обозначен как `DocumentDialogError.Cancelled`. Его можно обработать молча. Для `Unavailable` предложите другой способ выбора, для `Failed(reason)` сохраните причину.

<<< @/../examples/picker-cancel-test.te{te}

## Копия в каталоге приложения

В `main` тест создаёт файл с пятью байтами и имитирует выбор. Обратите внимание, где вызывается `stageDocumentFile`. Функция работает внутри разрешённого интервала. Читать копию можно и после завершения `withOpenFile`. Имя назначения задаёт приложение. Если файл уже существует, операция завершится ошибкой.

<<< @/../examples/main/document-import-test.te{te}

Для обычного окна используйте [documentDialogs()](/sdk/api/std/system/documents/dialogs/#item-documentDialogs). Запускайте его из потока интерфейса. На телефоне для фоновой обработки удобнее асинхронный импорт в файл. Лимит передачи в память для мобильной подборки составляет 16 файлов, до 8 МиБ на файл и до 32 МиБ суммарно. При копировании на диск [верхний предел](/sdk/api/std/system/documents/platform/types/#item-validateStagedDocumentBatchLimits) составляет 1 ГиБ на всю подборку.

## Одна обложка или несколько вложений

В `main` [mediaFileRequest](/sdk/api/std/system/documents/#item-mediaFileRequest) подбирает режим и фильтры. Этот тест строит планы для двух ОС без открытия окон. Фильтры подсказывают, что показать в диалоге. Перед декодированием проверьте [формат содержимого](/sdk/api/std/media/containers/).

<<< @/../examples/main/picker-limit-test.te{te}

Низкоуровневый [порт](/sdk/api/std/system/documents/platform/#item-nativeDocumentPanelPort) нужен автору системной интеграции. В Android хост передаёт результат Activity в `teyraAndroidDocumentResult`. Пока [nativeDocumentPending()](/sdk/api/std/system/documents/platform/#item-nativeDocumentPending) возвращает `true`, итог ещё неизвестен. После ответа один раз вызовите `nativeDocumentTakeResult()`. У [системного выбора фото Android](https://developer.android.com/reference/android/provider/MediaStore#EXTRA_PICK_IMAGES_MAX) есть отдельный предел количества объектов на устройстве.

## Как вернуться к документу после перезапуска

В `main` время создания восстанавливается с точностью до миллисекунды и для значений больше 32 бит. В тесте закладка условная. Отзыв сообщает вызывающий код, поэтому даже корректная запись со свежим временем может оказаться в состоянии `Revoked`.

<<< @/../examples/main/bookmark-test.te{te}

Сверьте идентификатор приложения и путь. Если пользователь отозвал доступ, попросите выбрать документ заново. У [SecurityScopeLease](/sdk/api/std/system/documents/platform/#item-SecurityScopeLease.acquire) каждому успешному `acquire` соответствует `release` на том же порту, включая выход по ошибке. Верните доступ перед `restart`. В `main` отзыв запрещает новое получение и сохраняет обязанность завершить уже начатое.
