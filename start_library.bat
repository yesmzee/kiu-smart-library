@echo off
cd /d "%~dp0"
set KIU_PORT=5000

python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed or not added to PATH.
    echo Please install Python 3.10+ from https://www.python.org/downloads/ and check "Add Python to PATH".
    pause
    exit /b 1
)

python -c "import flask" >nul 2>&1
if errorlevel 1 (
    echo Flask is not installed. Installing dependencies from requirements.txt...
    python -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] Failed to install Flask. Please check your Python/pip setup.
        pause
        exit /b 1
    )
)

echo Starting KIU Smart Library server at http://127.0.0.1:5000/ ...
start "" cmd /c "ping -n 3 127.0.0.1 >nul && start http://127.0.0.1:5000/"
python server.py
pause
