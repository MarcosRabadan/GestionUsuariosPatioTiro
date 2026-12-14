@echo off
rem Instala o actualiza la app Patio y Tiro: doble clic y listo.
rem - Instala Node si falta (con winget, puede pedir permiso una vez).
rem - Descarga la ultima version de GitHub en %LOCALAPPDATA%\PatioTiro.
rem - Conserva la base de datos (antes hace una copia en apps\backend\data\copias).
rem - Crea en el escritorio los accesos "Patio y Tiro" y "Actualizar Patio y Tiro".
setlocal
title Instalar Patio y Tiro

set "REPO=MarcosRabadan/GestionUsuariosPatioTiro"
if not defined PATIO_RAMA set "PATIO_RAMA=main"
if not defined PATIO_DIR set "PATIO_DIR=%LOCALAPPDATA%\PatioTiro"
set "URL=http://127.0.0.1:4000"

rem Al actualizar, este archivo se sustituye mientras se ejecuta: se trabaja con una copia en TEMP.
if /i not "%~1"=="--copia" (
  copy /y "%~f0" "%TEMP%\patio-tiro-instalar.bat" >nul
  "%TEMP%\patio-tiro-instalar.bat" --copia
)

echo.
echo  Patio y Tiro: instalacion y actualizacion
echo  =========================================
echo.

rem --- Node ---------------------------------------------------------------
where node >nul 2>nul
if not errorlevel 1 goto :node_version
echo Instalando Node...
where winget >nul 2>nul
if errorlevel 1 goto :sin_winget
winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 goto :sin_node

:node_version
node -e "process.exit(+process.versions.node.split('.')[0] >= 22 ? 0 : 1)"
if not errorlevel 1 goto :node_ok
echo Actualizando Node a una version reciente...
where winget >nul 2>nul
if errorlevel 1 goto :sin_winget
winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
set "PATH=%ProgramFiles%\nodejs;%PATH%"
node -e "process.exit(+process.versions.node.split('.')[0] >= 22 ? 0 : 1)"
if errorlevel 1 goto :sin_node
:node_ok

rem --- La app no puede estar abierta mientras se actualiza ---------------
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing '%URL%/api/v1/health' -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 goto :cerrada
echo La app esta abierta. Cierra la ventana negra de "Patio y Tiro" y vuelve a abrir este archivo.
goto :fin_con_pausa
:cerrada

rem --- Copia de seguridad de la base de datos ----------------------------
set "BD=%PATIO_DIR%\apps\backend\data\patio-tiro.db"
if not exist "%BD%" goto :sin_copia
echo Haciendo una copia de seguridad de los datos...
powershell -NoProfile -Command "$d = Join-Path '%PATIO_DIR%\apps\backend\data' 'copias'; New-Item -ItemType Directory -Force $d | Out-Null; Copy-Item '%BD%' (Join-Path $d ('patio-tiro-' + (Get-Date -Format 'yyyy-MM-dd_HHmm') + '.db'))"
if errorlevel 1 goto :error
:sin_copia

rem --- Descarga ----------------------------------------------------------
set "TMPZIP=%TEMP%\patio-tiro.zip"
set "TMPDIR=%TEMP%\patio-tiro-descarga"
if exist "%TMPDIR%" rmdir /s /q "%TMPDIR%"
mkdir "%TMPDIR%"
echo Descargando la ultima version...
"%SystemRoot%\System32\curl.exe" -fsSL -o "%TMPZIP%" "https://github.com/%REPO%/archive/refs/heads/%PATIO_RAMA%.zip"
if errorlevel 1 goto :error
"%SystemRoot%\System32\tar.exe" -xf "%TMPZIP%" -C "%TMPDIR%"
if errorlevel 1 goto :error
set "FUENTE="
for /d %%D in ("%TMPDIR%\*") do set "FUENTE=%%D"
if not defined FUENTE goto :error

rem Copia la version nueva sin tocar los datos, la configuracion ni lo ya instalado.
robocopy "%FUENTE%" "%PATIO_DIR%" /MIR /XD node_modules data .turbo dist /XF .env.local /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto :error
rmdir /s /q "%TMPDIR%"
del "%TMPZIP%"

rem --- Dependencias, compilacion y base de datos -------------------------
cd /d "%PATIO_DIR%"
set "PNPM=pnpm"
where pnpm >nul 2>nul
if errorlevel 1 set "PNPM=npx --yes pnpm@10.11.0"

echo Instalando dependencias (puede tardar unos minutos)...
call %PNPM% install --frozen-lockfile
if errorlevel 1 goto :error
call %PNPM% env:init
if errorlevel 1 goto :error
echo Compilando...
call %PNPM% build --ui=stream
if errorlevel 1 goto :error
echo Preparando la base de datos...
call %PNPM% db:deploy
if errorlevel 1 goto :error

rem --- Accesos directos en el escritorio ---------------------------------
powershell -NoProfile -Command "$e = [Environment]::GetFolderPath('Desktop'); $w = New-Object -ComObject WScript.Shell; foreach ($p in @(@('Patio y Tiro', 'iniciar.bat'), @('Actualizar Patio y Tiro', 'instalar.bat'))) { $a = $w.CreateShortcut((Join-Path $e ($p[0] + '.lnk'))); $a.TargetPath = Join-Path '%PATIO_DIR%' $p[1]; $a.WorkingDirectory = '%PATIO_DIR%'; $a.IconLocation = (Join-Path '%PATIO_DIR%' 'patio-tiro.ico') + ',0'; $a.Save() }"
if errorlevel 1 goto :error

echo.
echo Listo. Para usar la app, abre "Patio y Tiro" desde el escritorio.
echo Para actualizarla mas adelante, abre "Actualizar Patio y Tiro".
goto :fin_con_pausa

:sin_winget
echo No se ha podido instalar Node automaticamente.
echo Instala Node (version LTS) desde https://nodejs.org y vuelve a abrir este archivo.
goto :fin_con_pausa

:sin_node
echo Node se ha instalado, pero hace falta cerrar esta ventana y volver a abrir este archivo.
goto :fin_con_pausa

:error
echo.
echo Algo ha fallado. Revisa los mensajes de arriba o haz una captura y enviasela a quien te paso la app.

:fin_con_pausa
echo.
pause
if /i "%~1"=="--copia" exit
exit /b
