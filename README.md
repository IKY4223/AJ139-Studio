# AJ139 V2 MC Studio

Неофициальный локальный WebHID-конфигуратор, инспектор 65-байтных HID-отчётов, анализатор отклика и генератор автономного PowerShell/C#-скрипта для игровой мыши **AJAZZ AJ139 V2 MC**.

Интерфейс доступен на русском и английском языках (переключатель `RU / EN` в боковой панели).

*[Read in English below](#english)*

---

## Важное уведомление и отказ от ответственности

- **Неофициальный проект.** Эта программа не связана с компанией **AJAZZ**, не разработана ею, не спонсируется и не одобрена производителем.
- **Товарные знаки.** Названия `AJAZZ` и `AJ139 V2 MC` принадлежат их правообладателям и используются исключительно для обозначения совместимого устройства.
- **Нет проприетарных файлов.** Репозиторий не содержит официальных драйверов, установщиков, DLL, графических ресурсов, прошивок или исходного кода ПО производителя.
- **Совместимость (interoperability).** Поддержка реализована на основе самостоятельного анализа стандартных USB HID-отчётов, которыми устройство обменивается с системой при настройке профиля.
- **Прошивка не затрагивается.** Инструмент не обновляет прошивку (firmware) и не работает с загрузчиком мыши. Он отправляет только стандартные пакеты чтения/записи пользовательского профиля (`0x0E A5` / `0x0F AE`), чтения заряда (`0x30 A5`) и временного управления подсветкой (`0x21`).
- **Резервные копии и риски.** Программа предоставляется «как есть» (AS IS), без гарантий. Перед первой записью параметров в память мыши обязательно сохраните JSON-бэкап текущего состояния. Использование стороннего ПО для настройки устройства выполняется на ваш страх и риск.

---

## Приватность и безопасность

- **100% локальная работа.** Все операции выполняются в вашем браузере на вашем компьютере.
- **Без облака и телеметрии.** Приложение не отправляет данные на внешние серверы, не содержит аналитики, аккаунтов и вызовов ИИ/API.
- **Сохранённые данные.** Локальные пресеты, тема, язык, результаты замеров и бэкапы хранятся только в `localStorage` вашего браузера (плюс файлы JSON/PS1, которые вы сохраняете вручную).
- **О зависимостях.** Пакет `@google/genai` в `package.json` и переменная `GEMINI_API_KEY` в `.env.example` — неиспользуемые остатки исходного шаблона среды разработки; приложение не обращается ни к каким внешним API.

---

## Быстрый запуск (Windows 10/11)

### Способ 1: один файл без установки (`AJ139-Studio.bat`) — рекомендуется

1. Скачайте файл `AJ139-Studio.bat`.
2. Запустите его двойным кликом (Node.js, Python и сторонние программы не нужны).
3. Встроенный в Windows PowerShell поднимет локальный сервер на `http://127.0.0.1:4139` (или ближайшем свободном порте до `4159`) и автоматически откроет Chrome или Edge.
4. Не закрывайте окно консоли, пока настраиваете мышь — через `127.0.0.1` браузер разрешает прямое подключение по **WebHID**.

> **Примечание о Windows SmartScreen.** Для скачанных `.bat`-файлов Windows может показать предупреждение («Система Windows защитила ваш компьютер»). Это стандартное поведение для неподписанных скриптов. При желании откройте файл в Блокноте и проверьте его содержимое перед запуском («Подробнее» → «Выполнить в любом случае»).

### Способ 2: автономный HTML (`AJ139-Studio.html`)

Откройте `AJ139-Studio.html` двойным кликом в любом браузере. Он полностью самодостаточен, но из-за правил безопасности браузеров по протоколу `file://` **WebHID будет недоступен**. В этом режиме можно изучать интерфейс, сравнивать снимки и сгенерировать скрипт `aj139-driver.ps1`.

### Способ 3: веб-версия и PWA

При размещении на `https://` или запуске на `http://localhost` приложение работает как офлайн-PWA для Chrome и Edge: его можно установить как отдельное окно и пользоваться без интернета.

---

## Совместимость

- **Устройство:** AJAZZ AJ139 V2 MC (тестировалось на прошивке `2.2.0`).
- **USB-идентификаторы:**
  - Беспроводной приёмник (2.4 ГГц): `VID 0xA8A5`, `PID 0x2255`
  - Проводное подключение: `VID 0xA8A4`, `PID 0x2255`
  - Интерфейс настроек: `Usage Page 0xFF01`, `Usage 0x0010`, размер отчёта `65` байт (`reportId = 0x00` + 64 байта полезной нагрузки).
- **Браузеры с WebHID:** Google Chrome, Microsoft Edge, Brave, Opera на Windows 10/11 (Firefox и Safari не поддерживают WebHID).

---

## Возможности

- **Обзор:** подключение мыши по WebHID, отображение текущего профиля и заряда, быстрые пресеты, создание и восстановление JSON-бэкапов.
- **Производительность:** настройка до 6 ступеней DPI, активной ступени, частоты опроса (125 / 250 / 500 / 1000 Гц), дистанции отрыва (LOD), флагов сенсора (Ripple Control, Angle Snapping, Motion Sync), задержки клика (debounce) и калькулятор скорости указателя Windows.
- **Подсветка и питание:** режимы RGB-подсветки, прямая отправка временной команды `0x21`, таймер сна и опрос батареи.
- **Тест отклика:** замер стабильности интервалов опроса, статистика и сохранение результатов для сравнения настроек.
- **Лаборатория протокола:** побайтовая карта 65-байтного отчёта, подсветка отличий перед записью, режим `SafePatch` (сохраняет неизменёнными неизвестные и изменяемые байты), импорт/экспорт JSON-бэкапов и загрузка hex-дампов.
- **Нативный драйвер:** генерация автономного скрипта PowerShell/C# (`aj139-driver.ps1`) для настройки мыши без браузера.

---

## Сборка и разработка

Требуется Node.js 20+.

```bash
# Установка зависимостей
npm install

# Запуск dev-сервера (http://localhost:3000)
npm run dev

# Проверка типов
npm run lint

# Модульные тесты протокола, бэкапов и локализации
npx tsx --test src/driver/protocol.test.ts src/driver/backup.test.ts src/i18n.test.ts

# Сборка веб-версии (dist/)
npm run build

# Пересборка автономных AJ139-Studio.html и AJ139-Studio.bat
npm run build:portable
```

Открывать исходный `index.html` из корня проекта двойным кликом нельзя — браузер не запускает TypeScript/React-модули напрямую через `file://`. Для локального просмотра используйте `AJ139-Studio.bat` или `npm run dev`.

---

## Структура проекта

```text
AJ139-Studio.bat        # Однофайловый лаунчер для Windows (PowerShell + локальный 127.0.0.1)
AJ139-Studio.html       # Автономная HTML-сборка (демо-режим и генератор скрипта)
scripts/
  build-portable.mjs    # Скрипт сборки автономных .html и .bat
src/
  App.tsx               # Основной каркас, навигация, бэкапы и статус WebHID
  i18n.tsx              # Словари и переключатель языка RU / EN
  driver/
    protocol.ts         # Разбор/сборка 65-байтных пакетов, пресеты и контрольные суммы
    webhid.ts           # Клиент WebHID для чтения/записи отчётов
    backup.ts           # Сериализация, валидация и сравнение JSON-бэкапов
    benchmark.ts        # Расчёт статистики интервалов опроса
    generators.ts       # Генератор скрипта PowerShell/C#
  components/           # Экраны интерфейса и схема мыши
server.ts               # Минимальный Express-сервер для dev/prod запуска
```

---

## Частые вопросы

**Мышь не появляется в окне выбора WebHID.**
Закройте официальное приложение производителя (оно может удерживать интерфейс `0xFF01`), переподключите мышь или приёмник, убедитесь, что страница открыта по `https://` или `http://127.0.0.1` / `http://localhost` в Chrome или Edge.

**Как вернуть исходные настройки?**
Нажмите «Восстановить» на сохранённом JSON-бэкапе или примените заводской пресет и выполните запись с проверкой чтения. Также на странице протокола можно загрузить ваш собственный hex-дамп.

**Что делать, если после обновления браузер показывает старую иконку или версию?**
Обновите страницу с очисткой кэша (`Ctrl+F5`).

---

## Связь с правообладателем

Если вы представляете **AJAZZ** и у вас есть вопросы по упоминанию товарных знаков или описанию совместимости в этом проекте, пожалуйста, откройте issue в репозитории — спорные формулировки или материалы будут оперативно скорректированы или удалены.

---

## Лицензия

Проект распространяется под лицензией [MIT](LICENSE).

---

<a id="english"></a>

## English

### Overview

**AJ139 V2 MC Studio** is an unofficial, local-first WebHID configurator, 65-byte HID report inspector, polling interval benchmark tool, and PowerShell/C# script generator for the **AJAZZ AJ139 V2 MC** gaming mouse. The UI supports both Russian and English (`RU / EN` toggle in the sidebar).

### Legal & Trademark Disclaimer

- **Unofficial tool.** This project is not affiliated with, endorsed by, sponsored by, or developed by **AJAZZ** or its parent company.
- **Trademarks.** `AJAZZ` and `AJ139 V2 MC` are trademarks of their respective owners and are used here strictly for nominative identification of compatible hardware.
- **No proprietary assets.** This repository contains no vendor firmware, drivers, installers, DLLs, icons, or decompiled vendor source code.
- **Interoperability.** Support is based on independent observation of standard USB HID packets exchanged during normal profile configuration.
- **No firmware flashing.** The tool never flashes firmware or touches the device bootloader. It only uses standard runtime commands for profile read/write (`0x0E A5` / `0x0F AE`), battery read (`0x30 A5`), and temporary lighting control (`0x21`).
- **Backups and warranty.** Provided **AS IS** without warranty of any kind. Always save a JSON backup before writing settings to the mouse. You use third-party configuration tools at your own risk.

### Privacy & Security

Everything runs locally in your browser with zero telemetry, zero analytics, no user accounts, and no cloud or AI API calls. Backups, presets, language, and theme preferences stay in browser `localStorage` or files you explicitly download. (The unused `@google/genai` entry in `package.json` and `GEMINI_API_KEY` in `.env.example` are leftover environment template artifacts and are never invoked by the app.)

### Quick Start

- **Zero-install Windows launcher (`AJ139-Studio.bat`, recommended):** Double-click the file on Windows 10/11. It uses built-in PowerShell to serve the app on `http://127.0.0.1:4139`–`4159` and launches Chrome or Edge so live WebHID works without installing Node.js or Python. Keep the console window open while configuring the mouse. Windows SmartScreen may warn on unsigned `.bat` files; you can inspect the script in a text editor before running it.
- **Standalone offline HTML (`AJ139-Studio.html`):** Opens directly in any browser without a server. Because browsers block WebHID on `file://`, this mode is limited to UI inspection, demos, and exporting `aj139-driver.ps1`.
- **From source:** Run `npm install`, `npm run dev` (`http://localhost:3000`), `npm run build`, `npm run lint`, or `npm run build:portable`. Run unit tests with `npx tsx --test src/driver/protocol.test.ts src/driver/backup.test.ts src/i18n.test.ts`. Do not open the raw source `index.html` directly via `file://`.

### Compatibility

- **Mouse:** AJAZZ AJ139 V2 MC (verified on firmware `2.2.0`).
- **USB IDs:** Wireless `VID 0xA8A5` / Wired `VID 0xA8A4`, `PID 0x2255`, `Usage Page 0xFF01`, `Usage 0x0010`, 65-byte reports (`reportId = 0x00` + 64 payload bytes).
- **Browsers:** Chromium-based browsers with WebHID (Chrome, Edge, Brave, Opera) on Windows 10/11. Close the official vendor app before connecting so it does not lock interface `0xFF01`.

### License

Released under the [MIT License](LICENSE). If you represent **AJAZZ** and have any concerns regarding trademark references or compatibility notes, please open an issue in the repository and they will be addressed promptly.
