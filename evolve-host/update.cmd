@echo off
chcp 65001 >nul
rem 新しい版の HG3ワードに、これまでの「？」の進化を取り込む。
call "%~dp0get-hg3evolve.cmd"
if errorlevel 1 goto end
echo 新しい版の HG3ワードの writer フォルダー（または展開したフォルダー）を、この窓にドラッグして Enter を押してください。
echo すでに writer フォルダーへ上書きしてしまった場合は、何も入れずに Enter を押してください。
set "SRC="
set /p SRC="> "
"%~dp0hg3evolve\hg3evolve.exe" update -c "%~dp0.." %SRC%
echo chrome://extensions で HG3ワードの「再読み込み」を押してください。
:end
pause
