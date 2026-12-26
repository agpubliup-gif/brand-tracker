@echo off
chcp 65001 >nul
echo ========================================
echo   Push das correções do Brand Tracker
echo ========================================
echo.

cd /d "%USERPROFILE%\Downloads\brand-tracker-deploy\brand-tracker"
if errorlevel 1 (
    echo ERRO: Pasta nao encontrada.
    pause
    exit /b 1
)

echo Instalando @types/crypto-js...
call npm install --save-dev @types/crypto-js
echo.

echo Fazendo commit das correções...
git add -A
git commit -m "fix: corrige erros de TypeScript no pipeline e adiciona @types/crypto-js"
echo.

echo Enviando para o GitHub...
git push origin main
echo.

echo ========================================
echo   Pronto! A Vercel vai fazer o deploy
echo   automaticamente em alguns minutos.
echo ========================================
pause
