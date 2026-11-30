# HLTV CLICKER ONLINE — Android APK через GitHub Actions

Это Android-оболочка Capacitor для веб-версии HLTV Clicker Online. Игровая страница и `supabase-config.js` лежат в `www/`. URL и Publishable Key уже указаны в конфигурации клиента.

## Как получить APK только с телефона

1. Распакуйте архив.
2. Откройте свой GitHub-репозиторий в браузере.
3. Загрузите **содержимое** этой папки в корень репозитория, включая скрытую папку `.github/workflows/`. В корне должны быть `package.json`, `capacitor.config.json`, `www/` и `.github/`.
4. Сделайте Commit changes в ветку `main` (или `master`).
5. Откройте вкладку **Actions** репозитория.
6. Выберите **Build HLTV Clicker Android APK** и нажмите **Run workflow**, если сборка не запустилась автоматически после Commit.
7. Дождитесь зелёного статуса. Откройте завершённый запуск и внизу раздел **Artifacts**.
8. Скачайте `HLTV-CLICKER-ONLINE-debug-apk.zip`, распакуйте его и установите `app-debug.apk` на Android. При запросе разрешите установку из этого источника.

## Важно

- GitHub Actions автоматически создаёт Android Gradle-проект Capacitor и собирает **debug APK**. Это тестовая устанавливаемая сборка, не подписанный релиз для Google Play.
- Для последующих обновлений заменяйте файлы в `www/` и запускайте workflow заново.
- Не добавляйте в репозиторий Supabase Secret/service_role key. В приложении допустим только Publishable/anon key.
- Эта Android-оболочка не заменяет настройку Supabase. Для реальной онлайн-игры сначала должны быть применены SQL-миграции и развёрнуты Edge Functions согласно `README_ONLINE_RU.md`.
- APK не проверен запуском на физическом устройстве. После сборки нужно проверить установку, вход, регистрацию и игровые действия.

## Структура

```text
.github/workflows/build-android.yml
www/index.html
www/supabase-config.js
package.json
capacitor.config.json
README_RU.md
README_ONLINE_RU.md
```
