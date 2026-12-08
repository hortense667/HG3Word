@echo off
chcp 65001 >nul
rem 非常口：直前の「新しい版への取り込み」を取り消して、取り込む前の状態に戻す。
where py >/dev/null 2>nul
if errorlevel 1 goto usepython
py -3 "%~dp0evolve_host.py" --rollback-update
goto done
:usepython
python "%~dp0evolve_host.py" --rollback-update
:done
pause
