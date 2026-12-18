.DEFAULT_GOAL := help

DOCKER ?= docker
IMAGE ?= quotes-scraper:lab2
NODE_IMAGE := node:22-bookworm
PROJECT_DIR := $(CURDIR)
OUT_DIR := $(PROJECT_DIR)/out
CONTAINER_USER = $$(id -u):$$(id -g)

export IMAGE
export LOCAL_USER := $(shell id -u):$(shell id -g)
COMPOSE := $(DOCKER) compose -f compose.yaml
TF := $(COMPOSE) run --rm -T terraform

.PHONY: help lock build local clean test init cloud providers prepare provision deploy run destroy ci

help:
	@echo 'make lock       Update package-lock.json in Node'
	@echo 'make init       Initialize and lock providers for Linux amd64 and arm64'
	@echo 'make provision  Start Floci and apply Terraform'
	@echo 'make build      Build the scraper image'
	@echo 'make deploy     Build and start the queue worker'
	@echo 'make run        Send one job and verify S3 and SQS'
	@echo 'make test       Run Node tests in the built image'
	@echo 'make local      Run the built scraper with ./out (lab 1)'
	@echo 'make clean      Remove worker, image and ./out'
	@echo 'make destroy    Destroy resources and stop the environment'
	@echo 'make ci         Check formatting, validate and plan'

lock:
	$(DOCKER) run --rm --user "$(CONTAINER_USER)" \
		--env HOME=/tmp --env npm_config_cache=/tmp/npm-cache \
		--mount "type=bind,source=$(PROJECT_DIR),target=/app" --workdir /app \
		$(NODE_IMAGE) npm install --package-lock-only --ignore-scripts --no-audit --no-fund

build:
	$(DOCKER) build --progress=plain --tag "$(IMAGE)" "$(PROJECT_DIR)"

local:
	@$(DOCKER) image inspect "$(IMAGE)" >/dev/null || \
		{ echo 'Image unavailable. Check Docker and run make build first.' >&2; exit 1; }
	@mkdir -p "$(OUT_DIR)"
	$(DOCKER) run --rm --user "$(CONTAINER_USER)" --env HOME=/tmp \
		--mount "type=bind,source=$(OUT_DIR),target=/app/out" "$(IMAGE)" node src/scraper.js

clean:
	$(COMPOSE) rm -sf worker
	@set -eu; \
		image_ids=$$($(DOCKER) image ls --quiet --filter "reference=$(IMAGE)"); \
		if [ -n "$$image_ids" ]; then \
			$(DOCKER) image rm "$(IMAGE)"; \
		else \
			echo 'Project image already absent: $(IMAGE)'; \
		fi
	@rm -rf -- "$(OUT_DIR)"

test:
	$(COMPOSE) run --rm -T -v "$(PROJECT_DIR)/test:/app/test:ro" worker node --test

init:
	$(TF) init -input=false
	$(TF) providers lock -platform=linux_amd64 -platform=linux_arm64

cloud:
	$(COMPOSE) up -d floci
	$(COMPOSE) run --rm -T --entrypoint sh terraform -ec \
		'for i in $$(seq 1 60); do wget -q -T 2 -O /dev/null http://floci:4566/_localstack/health 2>/dev/null && exit 0; sleep 1; done; echo "Floci unavailable" >&2; exit 1'

# Avoid a registry lookup when the locked provider is already usable.
providers:
	@if test -f infra/.terraform.lock.hcl && test -d infra/.terraform/providers && \
		$(TF) validate; then \
		echo 'Using installed Terraform providers'; \
	else \
		$(TF) init -input=false -lockfile=readonly && $(TF) validate; \
	fi

prepare: cloud
	$(MAKE) providers

provision: prepare
	$(TF) apply -input=false -auto-approve

deploy: build
	$(COMPOSE) up -d worker

run:
	$(COMPOSE) run --rm -T worker node src/run.js

destroy: prepare
	$(COMPOSE) rm -sf worker
	$(TF) destroy -input=false -auto-approve
	$(COMPOSE) down

ci:
	$(TF) fmt -check -diff
	$(MAKE) providers
	$(MAKE) cloud
	$(TF) plan -input=false
