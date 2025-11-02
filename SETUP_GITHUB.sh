#!/bin/bash
# Скрипт для настройки GitHub репозитория
# Замените YOUR_USERNAME на ваш GitHub username

# Настройка Git (если еще не настроено)
git init

# Добавление всех файлов
git add .

# Первый commit
git commit -m "Initial commit: Looch messenger"

# Создание ветки main
git branch -M main

echo "✅ Git репозиторий инициализирован локально!"
echo ""
echo "📋 Следующие шаги:"
echo "1. Создайте репозиторий на GitHub.com:"
echo "   - Идите на https://github.com/new"
echo "   - Название: looch"
echo "   - Описание: Looch - Мессенджер для общения"
echo "   - Выберите Public (позже можно сделать Private)"
echo "   - НЕ ставьте галочку 'Initialize with README'"
echo "   - Нажмите 'Create repository'"
echo ""
echo "2. Затем выполните:"
echo "   git remote add origin https://github.com/YOUR_USERNAME/looch.git"
echo "   git push -u origin main"
echo ""
echo "   (Замените YOUR_USERNAME на ваш GitHub username)"


