.PHONY: up down monitoring-up test health logs ps clean

up:
	docker compose up -d --build

down:
	docker compose down -v

monitoring-up:
	docker compose --profile monitoring up -d

test:
	bash scripts/test.sh

health:
	curl -sf http://localhost/api/health | python3 -m json.tool

logs:
	docker compose logs -f --tail=50

ps:
	docker stats --no-stream

clean:
	docker compose down -v --rmi all
