@echo off
title Who RU — FarFX Games EXE Builder
echo ============================================
echo   Building Who RU Windows (.exe) Package
echo ============================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is not installed!
  echo Please install Node.js LTS from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

echo [1/5] Installing dependencies...
call npm install --legacy-peer-deps --no-audit --no-fund
if %errorlevel% neq 0 goto :fail

echo [2/5] Building 3D game frontend...
call npm run build
if %errorlevel% neq 0 goto :fail

echo [3/5] Bundling game server...
call npx esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=server.mjs
if %errorlevel% neq 0 goto :fail

echo [4/5] Installing Electron packager...
call npm install -D electron electron-builder --legacy-peer-deps --no-audit --no-fund
if %errorlevel% neq 0 goto :fail

echo [5/5] Creating Windows .exe...
set CSC_IDENTITY_AUTO_DISCOVERY=false
call npx electron-builder --win --publish never
if %errorlevel% neq 0 goto :fail

echo.
echo ============================================
echo   DONE! Your .exe is inside the release folder!
echo ============================================
explorer release
pause
exit /b 0

:fail
echo.
echo [FAILED] Build stopped due to an error above.
pause
exit /b 1
