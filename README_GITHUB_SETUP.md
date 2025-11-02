# 🚀 Автоматическая настройка GitHub для Looch

## Ваш GitHub username

**Скажите мне ваш GitHub username, и я обновлю все настройки автоматически!**

## Как это работает:

1. Вы говорите мне ваш GitHub username
2. Я обновлю `package.json` с вашим username
3. Вы запускаете скрипт `setup-github.ps1`
4. Скрипт автоматически:
   - Обновит package.json
   - Инициализирует Git
   - Создаст commit
   - Подготовит всё для загрузки

## Инструкция (после получения username):

### Вариант 1: Автоматический скрипт (рекомендуется)

1. **Откройте PowerShell в папке проекта:**
   ```
   C:\Users\kzdan\проэкт
   ```

2. **Запустите скрипт:**
   ```powershell
   .\setup-github.ps1 -GitHubUsername ВАШ_USERNAME
   ```
   
   (Замените `ВАШ_USERNAME` на ваш реальный GitHub username)

3. **Скрипт всё настроит автоматически!**

4. **Создайте репозиторий на GitHub:**
   - Идите на https://github.com/new
   - Название: `looch`
   - Описание: `Looch - Мессенджер для общения`
   - Выберите **Public**
   - **НЕ** ставьте галочку "Initialize with README"
   - Нажмите "Create repository"

5. **Загрузите код:**
   ```powershell
   git remote add origin https://github.com/ВАШ_USERNAME/looch.git
   git push -u origin main
   ```

### Вариант 2: Вручную

Если скрипт не работает, я просто обновлю `package.json` с вашим username, и вы сделаете вручную по инструкции выше.

---

**Просто скажите мне ваш GitHub username!** 📝


