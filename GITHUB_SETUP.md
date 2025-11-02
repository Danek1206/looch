# Инструкция по загрузке Looch в GitHub

## Шаг 1: Создание репозитория на GitHub

1. Перейдите на https://github.com
2. Войдите в свой аккаунт (или создайте новый)
3. Нажмите "+" в правом верхнем углу → "New repository"
4. Заполните:
   - **Repository name:** `looch`
   - **Description:** `Looch - Мессенджер для общения`
   - **Visibility:** Выберите **Public** (позже можно сделать Private)
   - **НЕ** ставьте галочку "Initialize with README" (у нас уже есть файлы)
5. Нажмите "Create repository"

## Шаг 2: Обновление package.json

Откройте `package.json` и замените:
```json
"repository": {
  "type": "git",
  "url": "https://github.com/yourusername/looch.git"
}
```

Замените `yourusername` на ваш GitHub username:
```json
"repository": {
  "type": "git",
  "url": "https://github.com/ВАШ_USERNAME/looch.git"
}
```

Также обновите в секции `build.publish`:
```json
"publish": {
  "provider": "github",
  "owner": "ВАШ_USERNAME",
  "repo": "looch"
}
```

## Шаг 3: Инициализация Git (если еще не сделано)

Откройте терминал/командную строку в папке проекта и выполните:

```bash
git init
git add .
git commit -m "Initial commit: Looch messenger"
```

## Шаг 4: Подключение к GitHub репозиторию

```bash
git remote add origin https://github.com/ВАШ_USERNAME/looch.git
```

(Замените `ВАШ_USERNAME` на ваш GitHub username)

## Шаг 5: Загрузка кода

```bash
git branch -M main
git push -u origin main
```

Вас попросят ввести логин и пароль GitHub.

## Шаг 6: Сделать репозиторий приватным (опционально)

После загрузки:
1. Перейдите в ваш репозиторий на GitHub
2. Нажмите "Settings" (вкладка справа)
3. Прокрутите вниз до секции "Danger Zone"
4. Нажмите "Change visibility"
5. Выберите "Make private"
6. Подтвердите действие

## Шаг 7: Настройка автообновлений (для будущего)

1. В репозитории на GitHub перейдите в Settings → Secrets → Actions
2. Убедитесь, что `GITHUB_TOKEN` доступен (обычно доступен автоматически)
3. При создании нового релиза:
   - Перейдите в "Releases" → "Draft a new release"
   - Создайте тег, например `v1.0.0`
   - Загрузите файлы установщика из папки `dist/`
   - Нажмите "Publish release"

## Примечания

- Файл `.gitignore` уже настроен и исключит:
  - `node_modules/`
  - `chatapp.db` (база данных)
  - `uploads/` (загруженные файлы)
  - `dist/` (собранные файлы)

- Не забудьте обновить `yourusername` в `package.json` на ваш реальный GitHub username!

## Проблемы?

Если возникают проблемы с git, убедитесь что:
1. Git установлен на вашем компьютере
2. Вы авторизованы в GitHub (через GitHub CLI или браузер)
3. Правильно указан URL репозитория


