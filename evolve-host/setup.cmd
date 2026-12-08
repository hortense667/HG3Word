@echo off
chcp 65001 >nul
rem はじめの準備：HG3ワードの「？」を使えるようにする（Chrome と Edge に登録）
call "%~dp0get-hg3evolve.cmd"
if errorlevel 1 goto end
echo chrome://extensions（Edge は edge://extensions）で、HG3ワードのカードに出ている ID（a～p の32文字）をコピーしてください。
set "EXT="
set /p EXT="拡張機能ID: "
if "%EXT%"=="" goto end
"%~dp0hg3evolve\hg3evolve.exe" install-native -c "%~dp0.." -extension %EXT%
if errorlevel 1 goto end
echo.
echo 完了です。chrome://extensions で HG3ワードの「再読み込み」を押してから、書く画面を開いてください。
:end
pause
