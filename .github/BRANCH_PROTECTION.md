# Защита основной ветки

GitHub-доступ, используемый для работы с репозиторием, позволяет читать rulesets, но не создавать их и не менять branch protection. Поэтому включить защиту `main` из этого процесса нельзя.

Один раз включите её в GitHub:

1. Откройте **Settings → Rules → Rulesets → New ruleset → New branch ruleset**.
2. Назовите правило `Protect main`, выберите режим **Active** и целевую ветку `main`.
3. Включите **Require a pull request before merging**.
4. В **Require status checks to pass** добавьте обязательную проверку `quality` (job из workflow **Site quality checks**).
5. Включите **Block force pushes** и **Restrict deletions**.
6. Сохраните ruleset.

После этого изменения в `main` будут проходить через PR и успешную проверку CI. Деплой остаётся отдельным workflow с правом записи только на время публикации в `gh-pages`.
