@echo off
cd /d "C:\Users\mbran\Downloads\brand-tracker-deploy\brand-tracker"
git config user.email "marcelobellobrandao@gmail.com"
git config user.name "Marcelo Brandao"
echo.
echo Commitando correcoes...
git add -A
git commit -m "fix: corrige erros de TypeScript no pipeline e adiciona types/crypto-js"
echo.
echo Enviando para o GitHub...
git push origin main
echo.
echo Pronto!
pause
