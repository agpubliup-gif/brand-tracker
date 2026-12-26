@echo off
chcp 65001 >nul
echo ========================================
echo   Corrigindo login do Brand Tracker
echo ========================================
echo.

echo Deletando pagina padrao do Next.js...
if exist "src\app\page.tsx" (
    del "src\app\page.tsx"
    echo   OK - page.tsx deletado
) else (
    echo   page.tsx ja nao existe
)

echo.
echo Corrigindo layout.tsx...
(
echo import type { Metadata } from "next";
echo import { Geist, Geist_Mono } from "next/font/google";
echo import "./globals.css";
echo.
echo const geistSans = Geist^({
echo   variable: "--font-geist-sans",
echo   subsets: ["latin"],
echo }^);
echo.
echo const geistMono = Geist_Mono^({
echo   variable: "--font-geist-mono",
echo   subsets: ["latin"],
echo }^);
echo.
echo export const metadata: Metadata = {
echo   title: "Brand Tracker",
echo   description: "Sistema de tracking e CRM multi-cliente",
echo };
echo.
echo export default function RootLayout^({ children }: { children: React.ReactNode }^) {
echo   return ^(
echo     ^<html
echo       lang="en"
echo       className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
echo     ^>
echo       ^<body className="min-h-full flex flex-col"^>{children}^</body^>
echo     ^</html^>
echo   ^);
echo }
) > "src\app\layout.tsx"
echo   OK - layout.tsx corrigido

echo.
echo Fazendo commit e push...
git add -A
git commit -m "fix: remove pagina padrao Next.js para dashboard assumir rota raiz"
git push origin main

echo.
echo ========================================
echo   PRONTO! Vercel vai fazer deploy
echo   automatico em ~30 segundos.
echo ========================================
pause
