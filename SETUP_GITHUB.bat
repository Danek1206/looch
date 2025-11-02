@echo off
REM Скрипт для настройки GitHub репозитория на Windows
REM Замените YOUR_USERNAME на ваш GitHub username

echo Настройка Git репозитория...

REM Инициализация Git
git init

REM Добавление всех файлов
git add .

REM Первый commit
git commit -m "Initial commit: Looch messenger"

REM Создание ветки main
git branch -M main

echo.
echo ========================================
echo Git репозиторий инициализирован!
echo ========================================
echo.
echo Следующие шаги:
echo.
echo 1. Создайте репозиторий на GitHub.com:
echo    - Идите на https://github.com/new
echo    - Название: looch
echo    - Описание: Looch - Мессенджер для общения
echo    - Выберите Public (позже можно сделать Private)
echo    - НЕ ставьте галочку 'Initialize with README'
echo    - Нажмите 'Create repository'
echo.
echo 2. Затем выполните:
echo    git remote add origin https://github.com/YOUR_USERNAME/looch.git
echo    git push -u origin main
echo.
echo    (Замените YOUR_USERNAME на ваш GitHub username)
echo.
pause


