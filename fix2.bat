@echo off
cd /d "C:\Users\mbran\Downloads\brand-tracker-deploy\brand-tracker"
if not exist package.json (
  echo ERRO: Pasta nao encontrada.
  pause
  exit /b 1
)
echo.
echo Instalando dependencia...
call npm install --save-dev @types/crypto-js
echo.
echo Commitando correcoes...
git add -A
git commit -m "fix: corrige erros de TypeScript no pipeline e adiciona types/crypto-js"
echo.
echo Enviando para o GitHub...
git push origin main
echo.
echo Pronto! Verifique o resultado acima.
pause
