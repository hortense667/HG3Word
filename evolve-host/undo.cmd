@echo off
chcp 65001 >nul
rem 非常口：HG3ワード（進化版）をひとつ前の世代に戻す。画面が開かなくなったときに使う。
call "%~dp0get-hg3evolve.cmd"
if errorlevel 1 goto end
"%~dp0hg3evolve\hg3evolve.exe" undo -c "%~dp0.."
echo chrome://extensions で HG3ワードの「再読み込み」を押してください。
:end
pause
