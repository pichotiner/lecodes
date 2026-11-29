# Как работать в этом репозитории (для OpenCode)

Это дополнение к `AGENTS.md`. Сначала прочитай `docs/CONTEXT.md`: продукт, кто за какую папку отвечает, правила команды.

## Где лежит код

- Источник правды — GitHub `pichotiner/lecodes`, ветка `main`.
- Папку синхронизирует ещё и Syncthing, но код через него не передаётся: он оставляет пустые файлы `.syncthing.*.tmp`. Не полагайся на Syncthing, передавай работу только через git.
- Файлы `.syncthing.*.tmp` никогда не коммить и не отправляй в LeCodes. Они уже в `.lecodesignore`. Если `git status` их показывает, добавь `.syncthing.*.tmp` в `.git/info/exclude`.

## Перед началом

```
git checkout main
git pull --ff-only
```

Если `git pull` пишет о конфликте или о локальных изменениях, остановись и спроси человека, ничего не удаляй.

Затем прочитай `team.md` и спроси человека, в какой роли ты работаешь, если он не сказал сам (правило в `AGENTS.md`).

## Своя работа

1. Отдельная ветка: `git checkout -b opencode/<коротко-о-задаче>`.
2. Меняй только папки своей зоны из таблицы в `docs/CONTEXT.md`. Общее (`src/shared/`) — только по договорённости.
3. Перед коммитом: `lecodes test` и `npx -p typescript@5 tsc --noEmit`. Нужен Node 20.10 или новее.
4. Коммит — одна мысль, по-русски, в повелительном наклонении, как в истории: «Исправить расчёт для упаковки».
5. Отправь ветку: `git push -u origin opencode/<…>` и открой pull request в `main`. В `main` напрямую не пушь.

Незаконченное тоже отправляй веткой: так работа не потеряется и её увидят с другого компьютера.

## LeCodes

- Проект на платформе: `vlezet`, https://le.codes/app/projects/4yiov6lr.
- В LeCodes отправляет и публикует только Тимофей, из `main`. Не запускай `lecodes push` и `lecodes publish` сам.
- Если нет `.lecodes/manifest.json` (`lecodes status` пишет «Not inside a lecodes project»), подключи папку к существующему проекту: `lecodes link --project https://le.codes/app/projects/4yiov6lr`. Без `--project` создастся второй проект.
- Нет `.lecodes/types/` — запусти `lecodes update`. Папку `.lecodes/` не коммить.

## Нельзя

- `git push --force`, переписывать историю `main`, удалять чужие ветки.
- Коммитить `.env`, токены, `.lecodes/`.
- Менять чужую зону без договорённости.
