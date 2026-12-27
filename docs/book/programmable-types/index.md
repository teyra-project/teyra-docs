# Обобщения и вычисления типов

Type-параметр `T` описывает семейство типов, а `const N: usize` — значение, известное при компиляции. При вызове параметры можно указать явно или вывести из аргумента. Фиксированный массив `T[N]` сохраняет длину в типе.

<<< @/../examples/const-generics.te{te}

## Типы как данные компиляции

`typeof` получает тип известного выражения или функции. `ReturnType`, `ParameterTypes`, `ParameterMode` и `OverloadSignatures` извлекают части сигнатуры. `Field`, `KeyOf`, `Pick`, `Omit`, `Partial` и `Required` работают с формой полей. Операции над именованными полями учитывают приватность.

Список `TypeList<T>` живёт на этапе компиляции. `TypePush`, `TypeMap`, `TypeReduce` и `TypeAt` строят и читают такие списки. Ленивый выбор `Condition ? A : B` в типе материализует выбранную ветку. `TypeEquals` сравнивает точные идентичности типов, а `NativeType` предоставляет runtime-идентичность через установленный дескриптор.

<<< @/../examples/types-at-compile-time.te{te}

[API std/types](/sdk/api/std/types/) · [API std/tuples](/sdk/api/std/tuples/)
