@echo off
rem Arranca la app del patio de tiro: doble clic y se abre en el navegador.
rem Compila si hace falta, aplica las migraciones a la base SQLite, arranca el servidor y abre
rem http://127.0.0.1:4000. Para pararla, cierra esta ventana.
setlocal
cd /d "%~dp0"
title Patio y Tiro

set "URL=http://127.0.0.1:4000"

where node >nul 2>nul
if errorlevel 1 (
  echo No se encuentra Node. Instala Node 20 o superior desde https://nodejs.org y vuelve a abrir este archivo.
  pause
  exit /b 1
)

rem Si ya esta en marcha, basta con abrir el navegador.
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing '%URL%/api/v1/health' -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }"
if not errorlevel 1 (
  start "" "%URL%"
  exit /b 0
)

rem Si pnpm no esta instalado, se usa a traves de npx (viene con Node).
set "PNPM=pnpm"
where pnpm >nul 2>nul
if errorlevel 1 set "PNPM=npx --yes pnpm@10.11.0"

if not exist "node_modules" (
  echo Instalando dependencias, solo la primera vez...
  call %PNPM% install --frozen-lockfile
  if errorlevel 1 goto :error
)

call %PNPM% env:init
if errorlevel 1 goto :error

rem Turborepo solo recompila lo que ha cambiado desde la ultima vez.
echo Compilando si hace falta...
call %PNPM% build --ui=stream
if errorlevel 1 goto :error

echo Aplicando migraciones a la base de datos...
call %PNPM% db:deploy
if errorlevel 1 goto :error

rem Abre el navegador en cuanto el servidor responde.
start "" /b powershell -NoProfile -Command "for ($i = 0; $i -lt 60; $i++) { try { Invoke-WebRequest -UseBasicParsing '%URL%/api/v1/health' -TimeoutSec 1 | Out-Null; Start-Process '%URL%'; break } catch { Start-Sleep -Seconds 1 } }"

echo.
echo La app esta en %URL%. Cierra esta ventana para pararla.
cd apps\backend
node dist\main.js
if errorlevel 1 goto :error
exit /b 0

:error
echo.
echo Algo ha fallado. Revisa los mensajes de arriba.
pause
exit /b 1
