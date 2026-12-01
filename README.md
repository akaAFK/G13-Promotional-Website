# G13 — Promotional Website & Interactive AI Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-2ea44f?style=for-the-badge&logo=githubpages&logoColor=white)](https://akaafk.github.io/G13-Promotional-Website/frontend/)
[![Figma Design](https://img.shields.io/badge/Design-Figma_UI%2FUX-F24E1E?style=for-the-badge&logo=figma&logoColor=white)](https://www.figma.com/design/ptgghfLUbZm8ZsgYsmzAtC/G13-Promotional-Website?node-id=0-1&m=dev&t=C7gUzuPJBeQlBv8y-1)
[![Telegram Team Lead](https://img.shields.io/badge/Telegram-@akaAFK-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/akaAFK)
[![Repository](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/akaAFK/G13-Promotional-Website)

> **G13** — мрачный экшен от первого лица в сеттинге тёмного фэнтези и стимпанка (*No Saints. No Mercy. No Way Back.*). <br>
> В репозитории находится интерактивный промо-сайт игры со скролл-сценами и обзором отряда, <br>ML-симулятором вылазки **«The Pilgrimage»**, AI-консультантом по лору и оплатой предзаказа через Stripe.

---

## 📋 Оглавление

1. [👥 Команда и роли](#-команда-и-роли)
2. [💡 Идея и концепция](#-идея-и-концепция)
3. [🛠 Ключевой стек технологий](#-ключевой-стек-технологий)
4. [🚀 Запуск MVP](#-запуск-mvp)

---

## 👥 Команда и роли

| Участник | Роль | Зона ответственности | Контакты |
| :--- | :--- | :--- | :--- |
| **Serikbaev Rakhat** | **Team Lead / Frontend Developer** | Координация команды, дизайн и прототипирование интерфейса в Figma, адаптивная вёрстка промо-сайта, скролл-сцены и слайдер отряда, интерфейс симулятора вылазки, виджета чата и страницы оплаты. | [![Telegram](https://img.shields.io/badge/Telegram-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/akaAFK)<br>[![@akaAFK](https://img.shields.io/badge/@akaAFK-1f2328?style=for-the-badge&logoColor=white)](https://t.me/akaAFK) |
| **Shilleref Ilya** | **Backend Developer** | Серверная часть и API на Python, сохранение данных в базе PostgreSQL, интеграция оплаты через Stripe и демо-режима, подключение AI-консультанта, обучение ML-моделей и отправка почтовых уведомлений. | [![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/shilleroff)<br>[![shilleroff](https://img.shields.io/badge/shilleroff-1f2328?style=for-the-badge&logoColor=white)](https://github.com/shilleroff) |
| **Nusipbaev Ibrohimali** | **DevOps / QA Engineer** | Порядок и структура репозитория, настройка Docker, Docker Compose и веб-сервера Nginx, публикация статической версии на GitHub Pages, автотренировка ML-модели при сборке и сквозное тестирование сайта. | [![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AAA-sip)<br>[![AAA-sip](https://img.shields.io/badge/AAA--sip-1f2328?style=for-the-badge&logoColor=white)](https://github.com/AAA-sip) |

---

## 💡 Идея и концепция

Обычные текстовые страницы в игровых магазинах плохо передают жёсткую атмосферу **G13** — историю шести выживших из подземного убежища (*The Captain, Tim, Pistachio, Kevin, Pete, Grandma Dusya*), которые пробиваются на поверхность (*«The Pilgrimage»*), полагаясь на грязную смекалку, импровизацию и самосуд. Промо-сайт превращает знакомство с игрой в интерактивный опыт ещё до релиза.

Что реализовано на сайте:

* **Атмосферный промо-лендинг:** скролл-сцены с плавным масштабированием и параллаксом, Canvas-анимация частиц пепла и адаптированная под разные экраны тёмная вёрстка.
* **Отряд и подбор персонажа:** слайдер по 6 героям, интерактивные вкладки боевой системы (добивания, импровизированное оружие, прицельный урон по конечностям) и мини-квиз по подбору персонажа под стиль игрока.
* **Симулятор вылазки «The Pilgrimage»:** выбор состава отряда, маршрута, тактики и уровня припасов для ML-прогноза шансов на выживание, риска травм и потерь с поэтапным разбором факторов.
* **AI-консультант по лору (`ASK THE LORE`):** встроенный чат-виджет с потоковыми ответами о мире, героях и правилах боя (с локальными резервными ответами при работе без API-ключа).
* **Предзаказ, поддержка проекта и плейтест:** запись на плейтест с отправкой приветственного письма и оформление изданий или мерча через Stripe Checkout / PaymentIntent (либо через встроенный демо-сценарий).

---

## 🛠 Ключевой стек технологий

### Frontend (`frontend/`)
* **HTML5, CSS3, Vanilla JS** — чистый клиент без фреймворков и сборщиков (`index.html`, `checkout.html`, `styles.css`, `api.js`, `app.js`, `script.js`, `pilgrimage-sim.js`, `checkout.js`).
* **Визуал и анимации (`scroll-scene.js`, `script.js`, `assets/`):** покадровые 2D/3D скролл-преобразования на CSS-свойствах, Canvas 2D для искр пепла, лёгкие SVG-иллюстрации персонажей и окружения, шрифты Google Fonts (`Cinzel` и `Inter`).
* **Автономный статический режим:** клиентские резервные алгоритмы и mock-платежи, благодаря которым симулятор, подбор персонажа, чат по лору и демо-оплата работают на GitHub Pages без запущенного бэкенда.

### Backend (`backend/`)
* **Python 3.11 + FastAPI + Uvicorn** — REST API (`/api/health`, `/api/subscribe`, `/api/characters`, `/api/recommend`, `/api/chat`, `/api/pilgrimage/*`, `/api/payments/*`), валидация данных через **Pydantic v2** (`pydantic-settings`) и потоковая отдача чата (`StreamingResponse`).
* **PostgreSQL 16 + SQLAlchemy 2 + `psycopg`** — хранение подписчиков (`subscribers`), заказов (`orders`), истории диалогов (`chat_messages`) и логов симуляций (`pilgrimage_simulations`) с автосозданием таблиц при старте.
* **Stripe Python SDK (`stripe`)** — создание `Checkout Session` и `PaymentIntent`, обработка webhook-событий и автоматическое переключение в локальный демо-режим, если ключи Stripe не заданы в `.env`.
* **Почта (`fastapi-mail` + `Jinja2`)** — отправка HTML-писем (`backend/templates/welcome.html`, `receipt.html`) через Gmail SMTP или вывод в логи контейнера при `MAIL_DEV_MODE=true`.

### AI & ML (`ml/` и `backend/app/services/`)
* **AI-консультант (`lore_bot.py`):** официальный Python-клиент **`openai`** поверх **OpenRouter API** (по умолчанию `openrouter/free`) для потоковых ответов по лору игры + встроенная база офлайн-ответов.
* **ML-симулятор вылазки (`ml/`):** **`scikit-learn`** (`GradientBoostingClassifier`, `GradientBoostingRegressor`, `DictVectorizer`), **`numpy`** и **`joblib`** — модель обучается на 3600 сгенерированных сценариях (`train_pilgrimage.py`) и сохраняется в `ml/models/pilgrimage_bundle.joblib`.
* **ML-подбор персонажа (`recommender.py`):** `TfidfVectorizer` и `cosine_similarity` из `scikit-learn` по общим профилям персонажей в `backend/app/data/characters.json`.

### Инфраструктура и деплой
* **Docker и Docker Compose** (`docker-compose.yml`, `backend/Dockerfile`) — оркестрация контейнеров `postgres:16-alpine`, `backend` (`python:3.11-slim` с автотренировкой ML-модели во время сборки) и `frontend` (`nginx:alpine`).
* **Nginx (`frontend/nginx.conf`)** — отдача статики, gzip-сжатие и проксирование `/api/` на бэкенд.
* **GitHub Pages** — хостинг клиентской версии (корневой `index.html` автоматически направляет в папку `frontend/`).

---

## 🚀 Запуск MVP

### Вариант 1. Самый простой — открыть готовый сайт в 1 клик

Просто перейдите по ссылке: **https://akaafk.github.io/G13-Promotional-Website/frontend/**

Ничего скачивать и устанавливать не нужно — сайт сразу откроется в браузере. В этом режиме работают весь интерфейс, скролл-анимации, слайдер отряда, встроенный симулятор вылазки, подбор персонажа и демо-страница оплаты (но без записи заказов в базу данных и без запросов к внешнему ИИ).

---

### Вариант 2. Полный запуск на компьютере (сайт + бэкенд + база данных + ML + оплата)

#### Шаг 1. Подготовьте компьютер
1. Установите бесплатную программу **Docker Desktop** ([скачать с docker.com](https://www.docker.com/products/docker-desktop/)). После установки запустите её и дождитесь внизу экрана надписи **Engine running** (зелёный значок).
2. Скачайте этот проект на компьютер: на странице репозитория GitHub нажмите зелёную кнопку **`<> Code`** → **`Download ZIP`**, затем распакуйте архив в удобную папку (или клонируйте через `git clone`).

#### Шаг 2. Откройте терминал (командную строку) в папке проекта
Терминал — это окно для ввода текстовых команд. Как открыть его сразу в нужной папке (где лежит файл `docker-compose.yml`):

* **На Windows:** откройте папку проекта в обычном «Проводнике», нажмите один раз мышкой в адресную строку наверху (где указан путь к папке), напечатайте `cmd` или `powershell` и нажмите **Enter**. *(Или кликните правой кнопкой мыши по пустому месту в папке → «Открыть в терминале».)*
* **На Mac:** нажмите `Cmd + Пробел`, откройте **Терминал**, введите `cd ` (обязательно с пробелом в конце), перетащите папку проекта мышкой прямо в окно терминала и нажмите **Enter**.

#### Шаг 3. Создайте файл с настройками
Скопируйте готовый шаблон настроек `.env.example` в файл `.env`. Вставьте в терминал подходящую команду и нажмите **Enter**:

* **Для Windows (CMD / PowerShell):**
  ```bash
  copy .env.example .env
  ```
* **Для Mac / Linux (или Git Bash):**
  ```bash
  cp .env.example .env
  ```

> Менять содержимое `.env` не обязательно — по умолчанию всё сразу работает в безопасном учебно-демо режиме (тестовая оплата без списания денег, письма пишутся в лог, а ML-модель обучается сама). Если захотите подключить живой чат через OpenRouter или тестовые ключи Stripe, откройте `.env` в Блокноте и заполните `OPENROUTER_API_KEY` или `STRIPE_SECRET_KEY`.

#### Шаг 4. Запустите проект одной командой
Вставьте в то же окно терминала команду ниже и нажмите **Enter**:

```bash
docker compose up -d --build
```

Первый запуск займёт **1–3 минуты**: Docker сам скачает нужные компоненты, обучит ML-модель и запустит базу данных, сервер и сайт. Когда командная строка снова станет свободной — всё готово.

#### Шаг 5. Откройте сайт в браузере
* **Главный сайт (основной адрес):** [http://localhost:8080](http://localhost:8080)
* Проверка состояния сервера и модулей: [http://localhost:8080/api/health](http://localhost:8080/api/health)
* Техническая документация API (Swagger): [http://localhost:8000/docs](http://localhost:8000/docs)

*(Для проверки оплаты на сайте выберите издание, введите любой email и на странице оплаты используйте тестовую карту `4242 4242 4242 4242`.)*

#### Полезные команды для управления (по желанию)
* **Остановить проект:** `docker compose down`
* **Остановить и полностью очистить базу данных:** `docker compose down -v`
* **Посмотреть логи сервера и «отправленные» письма:** `docker compose logs -f backend`

---

### Подсказка: если что-то не открывается

1. **Docker Desktop не запущен.** Откройте программу Docker Desktop и убедитесь, что она до конца загрузилась (в левом нижнем углу горит зелёный статус **Engine running**).
2. **Страница по `localhost:8080` ещё не отвечает.** Подождите 15–30 секунд и обновите вкладку — базе данных PostgreSQL нужно немного времени после запуска контейнера, прежде чем поднимется сервер.
3. **Ошибка про отсутствие `docker-compose.yml`.** Терминал открыт не в той папке: перейдите в папку проекта, внутри которой видны файлы `docker-compose.yml` и `README.md`.
4. **Конфликт портов (`port is already allocated`).** Убедитесь, что на компьютере не заняты порты `8080`, `8000` или локальный `5432` (PostgreSQL), либо временно остановите мешающие программы.
5. **Как быстро понять причину:** перейдите на [http://localhost:8080/api/health](http://localhost:8080/api/health) — если ответ `{"status": "ok", ...}`, сервер работает. Если нет — выполните в терминале `docker compose ps` и `docker compose logs backend`, чтобы увидеть текст ошибки.
