@echo off
setlocal
pushd "%~dp0" || goto location_error
if not exist "env\Scripts\python.exe" (
    echo Missing project Python environment. Restore env first.
    goto failed
)
if not exist "tools\lock_cases.py" (
    echo Missing password changer. Restore tools\lock_cases.py first.
    goto failed
)
"env\Scripts\python.exe" -I -B "tools\lock_cases.py"
if errorlevel 1 goto failed
popd
pause
exit /b 0

:failed
popd
echo Password change did not finish. Check the error above before publishing.
pause
exit /b 1

:location_error
echo Cannot open the project folder.
pause
exit /b 1
