@echo off
rem HG3 Evolve（「？」のエンジン）がなければ、GitHub から取ってくる（初回だけ）
if exist "%~dp0hg3evolve\hg3evolve.exe" exit /b 0
echo HG3 Evolve（「？」のエンジン。Git 入り、約58MB）をダウンロードします（初回だけ）...
curl -fL -o "%TEMP%\hg3evolve-windows-x64.zip" https://github.com/hortense667/HG3Evolve/releases/latest/download/hg3evolve-windows-x64.zip
if errorlevel 1 goto failed
tar -xf "%TEMP%\hg3evolve-windows-x64.zip" -C "%~dp0."
del "%TEMP%\hg3evolve-windows-x64.zip"
if exist "%~dp0hg3evolve\hg3evolve.exe" exit /b 0
:failed
echo ダウンロードできませんでした。https://github.com/hortense667/HG3Evolve/releases から hg3evolve-windows-x64.zip を入手し、この evolve-host フォルダーに展開してください。
exit /b 1
