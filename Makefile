.PHONY: up down build logs ps restart

up:
	docker compose up --build -d

down:
	docker compose down

build:
	docker compose build

logs:
	docker compose logs -f

ps:
	docker compose ps -a

restart:
	docker compose restart
