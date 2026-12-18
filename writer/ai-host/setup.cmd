@echo off
chcp 65001 >nul
where py >nul 2>nul
if errorlevel 1 goto usepython
py -3 "%~dp0install.py"
goto done
:usepython
python -c "import sys" >nul 2>nul
if errorlevel 1 goto nopython
python "%~dp0install.py"
goto done
:nopython
echo Python 3 が見つかりません。次のコマンドで入れてから、もう一度 setup.cmd を実行してください。
echo   winget install Python.Python.3.13
:done
pause
