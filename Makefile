
.PHONY: install dev front back migrate makemigrations shell test clean db-up db-down db-logs seed

PYTHON = back\.venv\Scripts\python.exe

install:
	$(PYTHON) -m pip install --upgrade pip
	$(PYTHON) -m pip install -r back\requirements.txt
	cd front && npm install

dev:
	make -j2 front back

front:
	cd front && npm run dev

back:
	$(PYTHON) back\manage.py runserver

# Database
db-up:
	docker compose up -d

db-down:
	docker compose down

db-logs:
	docker compose logs -f mysql

# Django
check:
	$(PYTHON) back\manage.py check

migrate:
	$(PYTHON) back\manage.py migrate

makemigrations:
	$(PYTHON) back\manage.py makemigrations

shell:
	$(PYTHON) back\manage.py shell

test:
	$(PYTHON) back\manage.py test apps

seed:
	$(PYTHON) back\manage.py seed_data

# Cleanup
clean:
	powershell -Command "Get-ChildItem back -Filter __pycache__ -Recurse -Directory | Remove-Item -Recurse -Force"
