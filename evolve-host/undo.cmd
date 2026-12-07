@echo off
chcp 65001 >nul
rem 非常口：HG3ワード（進化版）をひとつ前の世代に戻す。画面が開かなくなったときに使う。
where py >nul 2>nul
if errorlevel 1 goto usepython
py -3 "%~dp0evolve_host.py" --undo
goto done
:usepython
python "%~dp0evolve_host.py" --undo
:done
pause
