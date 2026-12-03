# Развёртывание

Использовать только Cloudflare Workers Free. Не включать платный тариф. Перед запуском проверить актуальные лимиты аккаунта.

## Настройка
1. Создать Telegram-бота через BotFather.
2. Создать Cloudflare Workers проект с именем po-huevenkoy и SQLite Durable Object ROOM.
3. Настроить GitHub environment production: секреты CLOUDFLARE_API_TOKEN и CLOUDFLARE_ACCOUNT_ID. Токен ограничить нужным аккаунтом и правами Workers.
4. Настроить секрет BOT_TOKEN в Cloudflare, переменные CREATOR_ID и ALLOWED_IDS (Telegram ID через запятую). Не коммитить значения.
5. После зелёных Engine CI и Mobile UI запустить Deploy game вручную.
6. В BotFather указать HTTPS URL опубликованного Worker для Mini App.

## Приёмка
Проверить авторизацию разрешённого и постороннего аккаунта, сохранение партии после закрытия приложения, ход бота после гибернации, таймер, отсутствие чужих карт в ответах, обе ориентации экрана, рейтинг и завершение партии.
Проверить потребление запросов, duration и SQLite storage в панели Cloudflare. Не считать бесплатную эксплуатацию подтверждённой до измерений.
