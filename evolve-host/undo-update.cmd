@echo off
chcp 65001 >nul
rem 非常口：直前の「新しい版への取り込み」を取り消して、取り込む前の状態に戻す。
call "%~dp0get-hg3evolve.cmd"
if errorlevel 1 goto end
"%~dp0hg3evolve\hg3evolve.exe" rollback-update -c "%~dp0.."
echo chrome://extensions で HG3ワードの「再読み込み」を押してください。
:end
pause
