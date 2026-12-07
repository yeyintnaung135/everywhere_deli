.PHONY: install dev front back migrate makemigrations shell test clean db-up db-down db-logs

PYTHON = back\.venv\Scripts\python.exe

install:
	$(PYTHON) -m pip install --upgrade pip
	$(PYTHON) -m pip install -r back\requirements.txt
	cd front && npm install

front:
	cd front && npm run dev

back:
	back\.venv\Scripts\python.exe back\manage.py runserver

db-up:
	docker compose up -d

db-down:
	docker compose down

db-logs:
	docker compose logs -f mysql

migrate:
	back\.venv\Scripts\python.exe back\manage.py migrate

makemigrations:
	back\.venv\Scripts\python.exe back\manage.py makemigrations

shell:
	back\.venv\Scripts\python.exe back\manage.py shell

test:
	back\.venv\Scripts\python.exe back\manage.py test