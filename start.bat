@echo off
setlocal
cd /d "%~dp0"

echo ===================================================
echo   THROTTLEX - Starting Full Stack
echo ===================================================
echo.

echo [1/3] Starting PostgreSQL, Redis, Backend (:8080) and Gateway (:9090)...
docker compose up -d --build
if errorlevel 1 (
    echo.
    echo [ERROR] Docker Compose failed to start. Make sure Docker Desktop is running.
    pause
    exit /b 1
)

echo.
echo [2/3] Checking frontend dependencies...
if not exist "frontend\node_modules" (
    echo Installing frontend packages...
    pushd frontend
    call npm install
    if errorlevel 1 (
        popd
        echo [ERROR] Frontend dependency installation failed.
        pause
        exit /b 1
    )
    popd
)

echo.
echo [3/3] Starting THROTTLEX Frontend (:5173)...
start "THROTTLEX Frontend" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"

echo.
echo Waiting briefly for Vite dev server...
timeout /t 3 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo ===================================================
echo   THROTTLEX is starting up!
echo   - Dashboard : http://localhost:5173
echo   - Backend   : http://localhost:8080/health
echo   - Gateway   : http://localhost:9090
echo   To stop backend containers, run stop.bat
echo   (Close the "THROTTLEX Frontend" window to stop UI)
echo ===================================================
pause
