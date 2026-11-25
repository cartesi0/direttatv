@echo off
setlocal
cd /d "%~dp0"
set "TABELLONE_PY=python"
where py >nul 2>nul
if not errorlevel 1 set "TABELLONE_PY=py -3"

%TABELLONE_PY% -c "import playwright" >nul 2>nul
if not errorlevel 1 (
  %TABELLONE_PY% server.py
  if errorlevel 1 pause
  exit /b
)

if not exist ".venv\Scripts\python.exe" (
  %TABELLONE_PY% -m venv .venv
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" -c "import playwright" >nul 2>nul
if errorlevel 1 (
  echo Prima configurazione: installazione di Playwright...
  ".venv\Scripts\python.exe" -m pip install playwright
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" server.py
if errorlevel 1 pause
exit /b

:failed
echo Avvio non riuscito. Verifica che Python 3 sia installato e che il download sia disponibile.
pause
exit /b 1
