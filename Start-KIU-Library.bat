@echo off
setlocal
cd /d "%~dp0"
title KIU Smart Library Server

set "URL=http://127.0.0.1:8000/"

:: Check if KIU Smart Library is already running on port 8000
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8000/api/stats' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %errorlevel%==0 (
  echo KIU Smart Library server is already running at %URL%
  echo Opening in your default browser...
  start "" "%URL%"
  timeout /t 2 /nobreak >nul
  exit /b 0
)

:: Locate a working Python 3 executable (avoiding empty WindowsApps alias)
set "PY_CMD="
for %%P in (python py "%LOCALAPPDATA%\Programs\Python\Python314\python.exe" "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" "%LOCALAPPDATA%\Programs\Python\Python312\python.exe") do (
  if not defined PY_CMD (
    %%~P --version >nul 2>&1
    if not errorlevel 1 set "PY_CMD=%%~P"
  )
)

if not defined PY_CMD (
  echo [ERROR] Python 3 was not found on this system.
  echo Please install Python 3 from https://www.python.org/downloads/ and try again.
  pause
  exit /b 1
)

echo Starting KIU Smart Library server on %URL% ...
start "" cmd /c "powershell -NoProfile -Command \"for($i=0;$i -lt 20;$i++){ try{ $r=Invoke-WebRequest -Uri 'http://127.0.0.1:8000/api/stats' -UseBasicParsing -TimeoutSec 1; if($r.StatusCode -eq 200){ exit 0 } }catch{}; Start-Sleep -Milliseconds 300 }\" & start \"\" \"%URL%\""

%PY_CMD% -u server.py
if errorlevel 1 (
  echo.
  echo Server stopped with an error. Press any key to close...
  pause
)
