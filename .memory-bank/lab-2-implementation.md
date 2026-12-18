# Л2 — реализация, 2026-12-17
[Требования](lab-2.md) · [План](../swarm-report/terraform-infra-plan.md) · [Проверки](../swarm-report/terraform-infra-build.md) · [Диагностика](../swarm-report/terraform-infra-debug.md) · [Ревью](../swarm-report/terraform-infra-review.md)

Ветка feat/terraform-infra от 3798b89 (Л1). По просьбе пользователя без коммита и публикации. Добавить infra/.terraform.lock.hcl при будущем коммите. Статус принятия Л1 неизвестен.

Compose задаёт общие настройки для Node.js и Terraform. Floci 2.2.0 в изолированной сети. Terraform 1.12.2, AWS provider 5.100.0, локальный state в infra. Провайдер использует только локальные endpoints, S3 path-style. С 2026-12-18 общая цель providers для ci, provision и destroy использует установленный провайдер при наличии lock и успешном validate. Иначе выполняет init readonly и validate. В ci сохранены fmt, validate и plan без apply.
Worker принимает UUID v4, извлекает цитаты через Playwright, ожидает успешную запись results/<UUID>.json до удаления сообщения. Обработка до 240 с, ожидание клиента 270 с, невидимость 300 с. make run проверяет одну задачу за раз. make local сохраняет CLI Л1. make destroy удаляет также содержимое bucket.

Локальный цикл проверен, включая два make run по 100 цитат и двойной destroy. Окружение остановлено. При сетевых сбоях worker повторяет сбор до шести раз.
