# Быстрый старт - GitHub

## Быстрая загрузка в GitHub

### Вариант 1: Через GitHub Desktop (рекомендуется для новичков)

1. Скачайте GitHub Desktop: https://desktop.github.com/
2. Установите и войдите в свой GitHub аккаунт
3. В GitHub Desktop: File → Add Local Repository
4. Выберите папку проекта
5. Введите commit message: "Initial commit: Looch messenger"
6. Нажмите "Commit to main"
7. Нажмите "Publish repository"
8. Название: `looch`, описание: `Looch - Мессенджер для общения`
9. Выберите Public (позже можно сделать Private)
10. Нажмите "Publish Repository"

### Вариант 2: Через командную строку

1. Создайте репозиторий на GitHub (см. GITHUB_SETUP.md)

2. Обновите `package.json`:
   - Замените `yourusername` на ваш GitHub username в двух местах:
     - `repository.url`
     - `build.publish.owner`

3. Выполните команды:

```bash
git init
git add .
git commit -m "Initial commit: Looch messenger"
git remote add origin https://github.com/ВАШ_USERNAME/looch.git
git branch -M main
git push -u origin main
```

### После загрузки

1. Перейдите в Settings репозитория
2. Сделайте репозиторий Private (если нужно)
3. Готово! Ваш код защищен и доступен только вам.

## Обновление кода

При изменении кода:

```bash
git add .
git commit -m "Описание изменений"
git push
```


