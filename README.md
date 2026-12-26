# AJ139 V2 MC Studio

Неофициальный конфигуратор для игровой мыши **AJAZZ AJ139 V2 MC**. Работает локально в браузере через WebHID: можно менять настройки сенсора и DPI, смотреть 65-байтный HID-отчёт, замерять интервалы опроса и скачивать готовый PowerShell/C#-скрипт.

Интерфейс переводится между русским и английским (кнопка `RU / EN` в боковой панели).

*[English version below](#english)*

## Уведомление о статусе проекта

Эта программа никак не связана с компанией **AJAZZ**. Производитель не участвовал в её разработке и не одобрял её. Названия `AJAZZ` и `AJ139 V2 MC` принадлежат правообладателям и нужны здесь только для того, чтобы указать совместимую модель мыши.

В репозитории нет официальных драйверов, установщиков, DLL, прошивок или кода из программ AJAZZ. Поддержка мыши построена на анализе обычных USB HID-пакетов, которые устройство отправляет и принимает при настройке профиля.

Прошивка и загрузчик мыши не затрагиваются. Программа отправляет только команды чтения и записи профиля (`0x0E A5` и `0x0F AE`), запрос заряда (`0x30 A5`) и временную команду подсветки (`0x21`).

Программа распространяется «как есть» (AS IS), без каких-либо гарантий. Перед первой записью параметров сохраните JSON-бэкап текущего состояния мыши. Вы используете сторонний конфигуратор на свой риск.

## Приватность

Вся работа происходит локально в вашем браузере. Программа не отправляет данные на внешние серверы, не собирает статистику, не просит регистрироваться и не обращается к ИИ-сервисам. Пресеты, язык, тема, бэкапы и сохранённые замеры лежат только в `localStorage` браузера (плюс файлы `.json` и `.ps1`, которые вы скачиваете сами).

В `package.json` остался неиспользуемый пакет `@google/genai`, а в `.env.example` переменная `GEMINI_API_KEY`. Это хвосты исходного шаблона среды разработки, код приложения их не вызывает.

## Как запустить на Windows 10/11

### Через `AJ139-Studio.bat` (проще всего)

Скачайте `AJ139-Studio.bat` и запустите двойным кликом. Устанавливать Node.js или Python не придётся: встроенный PowerShell поднимет локальный сервер на `http://127.0.0.1:4139` (если порт занят, переберёт до `4159`) и откроет Chrome или Edge. Пока вы настраиваете мышь, не закрывайте окно консоли. По адресу `127.0.0.1` браузер разрешает прямое подключение по WebHID.

На скачанные `.bat`-файлы без цифровой подписи Windows SmartScreen часто ругается («Система Windows защитила ваш компьютер»). Перед запуском файл можно открыть в Блокноте и посмотреть содержимое. Для запуска нажмите «Подробнее», затем «Выполнить в любом случае».

### Через `AJ139-Studio.html`

Файл открывается двойным кликом в любом браузере и не требует локального сервера. Но при открытии по `file://` браузеры блокируют WebHID, поэтому останутся доступны только демо-режим, просмотр сохранённых снимков и экспорт `aj139-driver.ps1`.

### Как веб-приложение (PWA)

Если разместить сборку на `https://` или открыть через `http://localhost`, Chrome и Edge предложат установить её как отдельное окно для работы без интернета.

## Совместимость

Мышь: AJAZZ AJ139 V2 MC (проверено на прошивке `2.2.0`).

Идентификаторы USB:
- беспроводной приёмник 2,4 ГГц: `VID 0xA8A5`, `PID 0x2255`;
- кабель USB: `VID 0xA8A4`, `PID 0x2255`;
- интерфейс настроек: `Usage Page 0xFF01`, `Usage 0x0010`, отчёт 65 байт (`reportId = 0x00` и 64 байта данных).

WebHID работает в Google Chrome, Microsoft Edge, Brave и Opera на Windows 10/11. Firefox и Safari этот API не поддерживают.

## Что внутри

- **Обзор**: подключение по WebHID, текущие параметры и заряд, готовые пресеты, создание и откат JSON-бэкапов.
- **Сенсор и DPI**: 6 ступеней DPI, выбор активной ступени, частота опроса (125 / 250 / 500 / 1000 Гц), высота отрыва (LOD), флаги Ripple Control, Angle Snapping и Motion Sync, задержка клика (debounce) и расчёт скорости указателя Windows.
- **Подсветка**: выбор режима боковых RGB-полос, временная команда `0x21`, таймер сна и ручной запрос заряда.
- **Замер отклика**: проверка стабильности интервалов опроса и дребезга кликов, сохранение результатов и экспорт в CSV.
- **Карта памяти**: побайтовый просмотр 65-байтного отчёта, сравнение до и после записи, режим Safe Patch (не трогает изменяемый байт батареи), импорт/экспорт JSON-бэкапов и загрузка hex-дампов.
- **Драйвер .ps1**: генератор открытого PowerShell/C#-скрипта `aj139-driver.ps1` и бенчмарка `aj139-raw-bench.ps1` для работы без браузера.

## Сборка из исходников

Нужен Node.js 20+.

```bash
# Зависимости
npm install

# Локальный dev-сервер (http://localhost:3000)
npm run dev

# Проверка типов
npm run lint

# Тесты протокола, бэкапов и переводов
npx tsx --test src/driver/protocol.test.ts src/driver/backup.test.ts src/i18n.test.ts

# Веб-сборка в dist/
npm run build

# Пересборка автономных AJ139-Studio.html и AJ139-Studio.bat
npm run build:portable
```

Исходный `index.html` из корня репозитория двойным кликом не откроется: браузер не умеет запускать TypeScript/React-модули напрямую через `file://`. Для локальной работы берите `AJ139-Studio.bat` или `npm run dev`.

## Файлы в репозитории

```text
AJ139-Studio.bat        # Лаунчер для Windows (PowerShell + локальный 127.0.0.1)
AJ139-Studio.html       # Автономный HTML (демо-режим и экспорт скрипта)
scripts/
  build-portable.mjs    # Сборка .html и .bat
src/
  App.tsx               # Основной каркас, навигация, бэкапы и работа с WebHID
  i18n.tsx              # Тексты RU / EN
  driver/
    protocol.ts         # Разбор и сборка 65-байтных пакетов, пресеты, контрольные суммы
    webhid.ts           # Клиент WebHID
    backup.ts           # Проверка, сохранение и разбор JSON-бэкапов
    benchmark.ts        # Статистика интервалов опроса
    generators.ts       # Генератор скриптов PowerShell/C#
  components/           # Вкладки интерфейса и схема мыши
server.ts               # Express-сервер для dev/prod запуска
```

## Частые вопросы

**Мышь не видна в окне выбора WebHID.**
Закройте официальное приложение AJAZZ (оно занимает интерфейс `0xFF01`), переподключите мышь или приёмник и проверьте, что страница открыта по `https://`, `http://127.0.0.1` или `http://localhost` в Chrome или Edge.

**Как вернуть заводские настройки?**
Откатитесь на свой сохранённый JSON-бэкап, выберите заводской пресет `ORIGINAL` или загрузите собственный hex-дамп во вкладке «Карта памяти», затем запишите профиль с проверкой чтения.

**После обновления осталась старая иконка или старая версия.**
Обновите вкладку сочетанием `Ctrl+F5`.

## Для правообладателей

Если вы представляете **AJAZZ** и у вас есть замечания по упоминанию товарных знаков или описанию совместимости, откройте issue в репозитории. Поправки внесём или спорные материалы уберём.

## Лицензия

[MIT](LICENSE).

---

<a id="english"></a>

## English

**AJ139 V2 MC Studio** is an unofficial configurator for the **AJAZZ AJ139 V2 MC** gaming mouse. It runs locally in your browser via WebHID and lets you adjust sensor and DPI settings, inspect 65-byte HID reports, measure polling intervals, and generate a PowerShell/C# script. You can switch between Russian and English with the `RU / EN` button in the sidebar.

### Disclaimer

This project is not connected to **AJAZZ**, nor is it made, sponsored, or endorsed by them. `AJAZZ` and `AJ139 V2 MC` belong to their respective owners and appear here only to identify compatible hardware.

The repository includes no official drivers, installers, DLLs, firmware images, or decompiled vendor code. Compatibility relies on independent observation of standard USB HID packets exchanged during profile configuration.

The app never flashes firmware or touches the bootloader. It only sends routine profile read/write commands (`0x0E A5` and `0x0F AE`), battery queries (`0x30 A5`), and temporary lighting commands (`0x21`).

Everything is provided as is, with no warranty. Save a JSON backup before your first write to the mouse. You use third-party configuration software at your own risk.

### Privacy

All processing happens locally in your browser. There is no telemetry, no analytics, no accounts, and no calls to cloud or AI APIs. Backups, presets, theme, language, and benchmark logs stay in browser `localStorage` or in `.json`/`.ps1` files you save yourself. The `@google/genai` entry in `package.json` and `GEMINI_API_KEY` in `.env.example` are unused leftovers from the starter template.

### Quick Start (Windows 10/11)

- **`AJ139-Studio.bat` (recommended):** Double-click to run without installing Node.js or Python. Built-in PowerShell serves the app on `http://127.0.0.1:4139` (up to `4159` if busy) and opens Chrome or Edge so WebHID works live. Keep the console window open while editing settings. Windows SmartScreen may warn on unsigned `.bat` files; you can read the script in a text editor first, then click "More info" -> "Run anyway".
- **`AJ139-Studio.html`:** Opens directly in any browser without a server. Because browsers block WebHID on `file://`, this file is limited to demo mode, dump inspection, and exporting `aj139-driver.ps1`.
- **From source:** Run `npm install`, `npm run dev` (`http://localhost:3000`), `npm run lint`, `npm run build`, or `npm run build:portable`. Run unit tests with `npx tsx --test src/driver/protocol.test.ts src/driver/backup.test.ts src/i18n.test.ts`. Do not double-click the raw source `index.html`; browsers will not load TypeScript/React modules from `file://`.

### Compatibility

Tested on **AJAZZ AJ139 V2 MC** with firmware `2.2.0`. Uses wireless `VID 0xA8A5` or wired `VID 0xA8A4`, `PID 0x2255`, `Usage Page 0xFF01`, `Usage 0x0010`, and 65-byte reports (`reportId = 0x00` plus 64 data bytes). WebHID requires a Chromium browser (Chrome, Edge, Brave, Opera) on Windows 10/11. Close the official AJAZZ app before connecting so it does not hold interface `0xFF01`.

### License

Licensed under the [MIT License](LICENSE). If you represent **AJAZZ** and have concerns about trademark references or compatibility notes, please open an issue in the repository.
