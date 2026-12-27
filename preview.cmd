@echo off
cd /d "%~dp0"
node preview.mjs 4321
if errorlevel 1 pause
