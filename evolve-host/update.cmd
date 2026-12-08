@echo off
chcp 65001 >nul
rem 新しい版の HG3ワードに、これまでの「？」の進化を取り込む。
echo 新しい版の HG3ワードの writer フォルダー（または展開したフォルダー）を、この窓にドラッグして Enter を押してください。
echo すでに writer フォルダーへ上書きしてしまった場合は、何も入れずに Enter を押してください。
set "SRC="
set /p SRC="> "
where py >/dev/null 2>nul
if errorlevel 1 goto usepython
py -3 "%~dp0evolve_host.py" --update %SRC%
goto done
:usepython
python "%~dp0evolve_host.py" --update %SRC%
:done
pause
