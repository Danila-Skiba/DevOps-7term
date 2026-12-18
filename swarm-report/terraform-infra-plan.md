# Л2 — terraform-infra, 2026-12-17
## Запрос и критерии
Решить [Л2](https://effectivegarden.notion.site/2-3f1c8889e4c881198191d643183b8583) через проектный harness. База 3798b89 с Л1, main d1fbdef.
1. Ветка feat/terraform-infra для открытого PR в main без слияния.
2. make provision поднимает floci/floci:2.2.0, Terraform создаёт S3 и SQS.
3. Повтор без изменений.
4. make deploy собирает и запускает worker Л1 через ENV.
5. make run отправляет одно задание, проверяет непустой JSON S3 и удаление SQS после записи.
6. make destroy дважды успешно удаляет инфраструктуру и останавливает окружение.
7. Версионировать .terraform.lock.hcl, исключить state, .terraform/, out и секреты.
8. README с командами и зелёный CI последнего SHA через make ci.
## Файлы, исполнители и порядок
1. devops — compose.yaml, Makefile, Dockerfile, ignore-файлы, workflow, README. Сеть Compose, сервис floci:4566, тестовые ключи. Terraform и Node в контейнерах. make init, lock, build, provision, deploy, run, clean, destroy, ci, test. Сохранить запуск Л1 отдельной целью.
2. general — infra/*.tf и lock через make init (генерацию запускает интегратор). AWS provider только Floci, path-style, локальный state, force_destroy лабораторного bucket, visibility 300 с. TF_VAR_endpoint, TF_VAR_region, TF_VAR_bucket_name, TF_VAR_queue_name, outputs bucket_name, queue_url.
3. backend — src/*, test/*, package*.json (make lock запускает интегратор). node src/worker.js, node src/run.js, node --test. AWS_ENDPOINT_URL, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, BUCKET_NAME, QUEUE_NAME общие с TF, GetQueueUrl внутри сети. {jobId: UUID} → results/<jobId>.json → DeleteMessage. Независимые файлы параллельно по этим контрактам.
4. Интеграция Makefile и CI, затем review.
## Проверка и выводы skeptic
HIGH повторный destroy — сначала обеспечить доступность Floci, down только после успешного destroy, clean сохраняет state.
MED сохранить CLI Л1 без побочных эффектов импорта. Ограничить обработку <300 с, переживать ошибки. Тест отказа S3 через make test. Изолированная последовательная очередь, ожидать нулевые visible/inflight. Проверить lock linux amd64/arm64.
make ci (fmt -check, init readonly, validate, plan без apply), проверить план, make provision дважды, make deploy, make run дважды, make destroy дважды. git diff --check и check-ignore. Сохранить исходный out.
## Блокеры и границы
Docker daemon пока недоступен для проверки. Только локальная лаборатория. Пользователь исключил коммит, push и PR, поэтому пункты 1,7,8 полностью не закрываются. Принятие Л1 неизвестно.
