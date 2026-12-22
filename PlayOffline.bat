@echo off
setlocal
rem Keep Windows Python launchers from auto-installing a missing interpreter.
set "PYTHON_MANAGER_AUTOMATIC_INSTALL=false"
set "PYLAUNCHER_ALLOW_INSTALL="
cd /d "%~dp0" || goto failed

where py.exe >nul 2>&1
if errorlevel 1 goto try_python
py -3 -c "import sys; sys.exit(0 if sys.version_info >= (3,8) else 1)" >nul 2>&1
if errorlevel 1 goto try_python
py -3 "%~dp0scripts\play_offline.py" %*
goto finished

:try_python
where python.exe >nul 2>&1
if errorlevel 1 goto missing
python -c "import sys; sys.exit(0 if sys.version_info >= (3,8) else 1)" >nul 2>&1
if errorlevel 1 goto missing
python "%~dp0scripts\play_offline.py" %*
goto finished

:missing
echo Python 3.8 or newer was not found.
echo Install Python before going offline, then double-click this file again.
echo The game launcher does not download or install anything.
pause
exit /b 1

:failed
echo Could not open the game folder.
pause
exit /b 1

:finished
set "status=%errorlevel%"
if not "%status%"=="0" pause
exit /b %status%
