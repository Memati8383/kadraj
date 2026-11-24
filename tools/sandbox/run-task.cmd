@echo off
rem Zamanlanmis gorev icin sarmalayici: depo kokune gecer ve testi loglar.
cd /d "%~dp0..\.."
if not exist "out\sandbox" mkdir "out\sandbox"
echo [%DATE% %TIME%] Kadraj sandbox testi basliyor >> "out\sandbox\task.log"
node "tools\sandbox\run-sandbox.mjs" --timeout 20 --force-clean >> "out\sandbox\task.log" 2>&1
echo [%DATE% %TIME%] cikis kodu %ERRORLEVEL% >> "out\sandbox\task.log"
