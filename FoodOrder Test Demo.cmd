@echo off
cd /d "%~dp0"
node tests/demo.cjs
if errorlevel 1 pause
