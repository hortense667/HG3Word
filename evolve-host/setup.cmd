@echo off
chcp 65001 >nul
where py >nul 2>nul
if errorlevel 1 goto usepython
py -3 "%~dp0install.py"
goto done
:usepython
python "%~dp0install.py"
:done
pause
