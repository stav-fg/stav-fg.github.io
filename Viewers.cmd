@echo off
setlocal
pushd "%~dp0" || goto location_error
if not exist "env\Scripts\python.exe" (
    echo Missing project Python environment. Restore env first.
    goto failed
)
if not exist "tools\viewers.py" (
    echo Missing viewer tool. Restore tools\viewers.py first.
    goto failed
)
"env\Scripts\python.exe" -I -B "tools\viewers.py"
if errorlevel 1 goto failed
popd
exit /b 0

:failed
popd
echo Something went wrong. Check the error above.
pause
exit /b 1

:location_error
echo Cannot open the project folder.
pause
exit /b 1
