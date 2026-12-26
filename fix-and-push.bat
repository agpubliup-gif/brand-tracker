@echo off
chcp 65001 >nul
echo.
echo ==========================================
echo   Corrigindo e enviando Brand Tracker
echo ==========================================
echo.

cd /d "C:\Users\mbran\Downloads\brand-tracker-deploy\brand-tracker"

echo [1/3] Instalando dependencia...
call npm install --save-dev @types/crypto-js

echo.
echo [2/3] Commitando correcoes...
git add -A
git commit -m "fix: corrige erros de TypeScript no pipeline e adiciona @types/crypto-js"

echo.
echo [3/3] Enviando para o GitHub...
git push origin main

echo.
echo ==========================================
if %ERRORLEVEL% EQU 0 (
    echo   SUCESSO! Correcoes enviadas!
    echo   A Vercel vai fazer o deploy automatico.
) else (
    echo   Houve um erro. Verifique acima.
)
echo ==========================================
echo.
pause
