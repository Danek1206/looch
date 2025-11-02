# Скрипт автоматической настройки GitHub репозитория для Looch
# Запустите этот скрипт после получения вашего GitHub username

param(
    [Parameter(Mandatory=$true)]
    [string]$GitHubUsername
)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Настройка Looch для GitHub" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Проверка Git
Write-Host "Проверка Git..." -ForegroundColor Yellow
try {
    $gitVersion = git --version
    Write-Host "✓ Git найден: $gitVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ Git не установлен! Установите Git с https://git-scm.com/" -ForegroundColor Red
    exit 1
}

# Обновление package.json
Write-Host ""
Write-Host "Обновление package.json..." -ForegroundColor Yellow

$packageJsonPath = "package.json"
if (Test-Path $packageJsonPath) {
    $packageJson = Get-Content $packageJsonPath -Raw | ConvertFrom-Json
    
    # Обновление repository URL
    $packageJson.repository.url = "https://github.com/$GitHubUsername/looch.git"
    
    # Обновление build.publish.owner
    $packageJson.build.publish.owner = $GitHubUsername
    
    # Сохранение
    $packageJson | ConvertTo-Json -Depth 10 | Set-Content $packageJsonPath
    Write-Host "✓ package.json обновлен с вашим GitHub username: $GitHubUsername" -ForegroundColor Green
} else {
    Write-Host "✗ package.json не найден!" -ForegroundColor Red
    exit 1
}

# Инициализация Git
Write-Host ""
Write-Host "Инициализация Git репозитория..." -ForegroundColor Yellow

if (Test-Path ".git") {
    Write-Host "✓ Git уже инициализирован" -ForegroundColor Green
} else {
    git init
    Write-Host "✓ Git репозиторий инициализирован" -ForegroundColor Green
}

# Добавление файлов
Write-Host ""
Write-Host "Добавление файлов..." -ForegroundColor Yellow
git add .
Write-Host "✓ Файлы добавлены" -ForegroundColor Green

# Commit
Write-Host ""
Write-Host "Создание commit..." -ForegroundColor Yellow
git commit -m "Initial commit: Looch messenger" 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Commit создан" -ForegroundColor Green
} else {
    Write-Host "⚠ Возможно, commit уже был создан ранее" -ForegroundColor Yellow
}

# Создание ветки main
Write-Host ""
Write-Host "Создание ветки main..." -ForegroundColor Yellow
git branch -M main 2>&1 | Out-Null
Write-Host "✓ Ветка main создана" -ForegroundColor Green

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "✅ Настройка завершена!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "📋 Следующие шаги:" -ForegroundColor Yellow
Write-Host ""
Write-Host "1. Создайте репозиторий на GitHub.com:" -ForegroundColor White
Write-Host "   Перейдите: https://github.com/new" -ForegroundColor Gray
Write-Host "   - Название: looch" -ForegroundColor Gray
Write-Host "   - Описание: Looch - Мессенджер для общения" -ForegroundColor Gray
Write-Host "   - Выберите Public (позже можно сделать Private)" -ForegroundColor Gray
Write-Host "   - НЕ ставьте галочку 'Initialize with README'" -ForegroundColor Gray
Write-Host "   - Нажмите 'Create repository'" -ForegroundColor Gray
Write-Host ""
Write-Host "2. После создания репозитория, выполните:" -ForegroundColor White
Write-Host ""
Write-Host "   git remote add origin https://github.com/$GitHubUsername/looch.git" -ForegroundColor Cyan
Write-Host "   git push -u origin main" -ForegroundColor Cyan
Write-Host ""
Write-Host "3. Чтобы сделать репозиторий приватным:" -ForegroundColor White
Write-Host "   Settings → Danger Zone → Change visibility → Make private" -ForegroundColor Gray
Write-Host ""


