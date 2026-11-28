# Влезет?

Приложение на LeCodes: примерка покупки у себя дома. Ставишь в комнату коробку настоящего размера и видишь, влезет ли диван в нишу и пройдёт ли холодильник в дверь.

План и договорённости команды лежат в [docs/plan.pdf](docs/plan.pdf) и [docs/CONTEXT.md](docs/CONTEXT.md).

## Запуск

```
npm i -g lecodes-cli
lecodes update
lecodes dev
```

`lecodes dev` покажет QR, его нужно открыть в приложении LeCodes на телефоне.

## Проверка

```
lecodes test
npx -p typescript@5 tsc --noEmit
```
