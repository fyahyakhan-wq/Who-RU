@echo off
setlocal
title Who RU v1.3 — Fast Windows Builder
echo ====================================================
echo   Who RU — FarFX Games Fast Windows EXE Builder
echo ====================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is not installed!
  echo Install Node.js LTS from https://nodejs.org and run again.
  pause
  exit /b 1
)

echo [1/5] Cleaning previous build output...
if exist release rmdir /s /q release
if exist dist rmdir /s /q dist
if exist server.mjs del /f /q server.mjs

echo [2/5] Checking project dependencies...
if not exist node_modules (
  call npm install --legacy-peer-deps --no-audit --no-fund
  if %errorlevel% neq 0 goto :fail
)

echo [3/5] Building 3D frontend...
call npm run build
if %errorlevel% neq 0 goto :fail

echo [4/5] Bundling minified game server...
call npx esbuild server.ts --bundle --platform=node --format=esm --packages=external --minify --outfile=server.mjs
if %errorlevel% neq 0 goto :fail

if not exist node_modules\electron (
  echo [4b] Installing Electron packager...
  call npm install -D electron electron-builder --legacy-peer-deps --no-audit --no-fund
  if %errorlevel% neq 0 goto :fail
)

echo [5/5] Packaging fast ASAR Windows Installer...
set CSC_IDENTITY_AUTO_DISCOVERY=false
call npx electron-builder --win --publish never
if %errorlevel% neq 0 goto :fail

echo.
echo ====================================================
echo   SUCCESS! Fast Installer is ready in release\
echo ====================================================
explorer release
pause
exit /b 0

:fail
echo.
echo [FAILED] Build stopped due to an error above.
echo Tip: Delete node_modules if dependencies look corrupted and try again.
pause
exit /b 1
