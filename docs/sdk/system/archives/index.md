# Архивы и сжатие

`std/archive`, `std/compress` · Форматы файлов и потоков.

Архив хранит записи с именами, типами и содержимым. В этом примере один файл проходит полный цикл USTAR в памяти.

<<< @/../examples/archive-roundtrip.te{te}

`encodeBounded` и `decodeBounded` позволяют ограничить число записей, размер архива, размер файла и длину пути. Сжатие выбирается отдельно. В SDK есть USTAR, ZIP, gzip, zstd, lz4, Brotli и zlib. При сохранении распакованных файлов обрабатывайте пути и конфликты имён в выбранной директории.

[API std/archive/tar](/sdk/api/std/archive/tar/) · [Файлы и архивы](/sdk/api/#group-storage)
