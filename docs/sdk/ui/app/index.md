# Окно и жизненный цикл

`std/ui/application` · Desktop, iOS и Android через штатный хост.

Положите общее описание приложения в `src/application.te`. Оно экспортирует `application(): UIApplication`. Функция `view` строит дерево `Node`. Размеры окна можно оставить по умолчанию и использовать [адаптивную раскладку](/sdk/ui/layout/).

## Зарегистрируйте события

`app.on(UIApplicationEvent.Started, handler)` запускает работу при старте. Повесьте отмену на `Terminating`. Обработчики можно регистрировать отдельно, в том числе несколько на одно событие.

<<< @/../examples/counter.te{te}

В мобильном шаблоне входная точка и системные события подключены хостом. Держите общее описание приложения в `src/application.te`, чтобы встроенный хост мог его получить.

## Запуск на выбранном устройстве

~~~bash
teyra create counter --type ui --platforms macos,ios,android
cd counter
teyra app check . --target ios
teyra app run . --target ios-simulator
teyra app run . --target ios-device --personal-team
teyra app run . --target android
~~~

Для iOS требуется Xcode, для устройства дополнительно настройте подпись и доверие к компьютеру. Для Android действуют требования Android SDK и Gradle из созданного шаблона. `--device` выбирает подключённое устройство или настроенный симулятор.
