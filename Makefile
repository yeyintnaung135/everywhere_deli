.PHONY: install dev front api migrate test seed db-up db-down db-logs clean

install:
	cd api && npm install
	cd front && npm install

dev:
	make -j2 front api

front:
	cd front && npm run dev

api:
	cd api && npm run start:dev

# Database
db-up:
	docker compose up -d

db-down:
	docker compose down

db-logs:
	docker compose logs -f mysql

migrate:
	cd api && npm run prisma:adopt

test:
	cd api && npm test && npm run test:e2e
	cd front && npm test

seed:
	cd api && npm run prisma:seed

clean:
	powershell -Command "Remove-Item -Recurse -Force api\dist, api\coverage, front\.next -ErrorAction SilentlyContinue"
