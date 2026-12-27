# SQLite, PostgreSQL и MongoDB

`std/db/sqlite`, `std/db/postgresql` · Требуются доступные библиотеки провайдера.

SQLite подходит для локального файла или базы в памяти. Для запроса подготовьте statement, свяжите параметры, обработайте шаг и освободите statement. Данные пользователя передаются как `SqlParameter`.

<<< @/../examples/sqlite.te{te}

## PostgreSQL и транзакции

Для PostgreSQL используйте `connect`, `query` или `queryAsync`, затем `close`. При нескольких запросах с общими блокировками выполняйте все шаги в одной транзакции на том же соединении или аренде пула. Для проверяемого соответствия записей и полей смотрите [ORM](/sdk/network/orm/).

## MongoDB

`std/db` объединяет драйверы и общие типы ошибок и операций. Код приложения подключает `std/db/mongodb` для соединения и выполнения команд, а `std/db/mongodb/collection` для операций с коллекциями.

У клиента два низкоуровневых модуля. `std/mongodb/bson` кодирует и декодирует документы BSON. `std/mongodb/opmsg` читает и формирует пакеты протокола MongoDB. Кодек BSON можно использовать отдельно для работы с документами в памяти.

[Драйвер MongoDB](/sdk/api/std/db/mongodb/) · [Операции с коллекциями](/sdk/api/std/db/mongodb/collection/) · [BSON](/sdk/api/std/mongodb/bson/) · [OP_MSG](/sdk/api/std/mongodb/opmsg/)
