@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0"
if errorlevel 1 (
  echo [ERROR] Cannot open the MLN installation directory.
  pause
  exit /b 1
)

echo ============================================================
echo   Modern Life Network (MLN) — ATLAS Content Studio
echo   Local-only workstation mode (127.0.0.1)
echo   Online publishing remains disabled unless separately enabled
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js 24 or newer is not installed or not on PATH.
  echo Please ask your IT administrator to install Node.js 24 LTS,
  echo then reopen this launcher.
  echo.
  pause
  goto :failed
)

set "NODE_MAJOR="
for /f "delims=" %%v in ('node -p "process.versions.node.split('.')[0]" 2^>nul') do set "NODE_MAJOR=%%v"
if not defined NODE_MAJOR (
  echo [ERROR] Unable to verify the installed Node.js version.
  echo Please contact your IT administrator.
  echo.
  pause
  goto :failed
)
if %NODE_MAJOR% LSS 24 (
  echo [ERROR] Node.js 24 or newer is required. Detected major version: %NODE_MAJOR%.
  echo Please ask your IT administrator to upgrade Node.js to 24 LTS.
  echo.
  pause
  goto :failed
)

if not exist "node_modules\next\package.json" (
  echo [ERROR] Application dependencies are not installed in this folder.
  echo This launcher does not install packages automatically.
  echo Please ask your IT administrator to open a terminal in this folder and run:
  echo   npm ci
  echo.
  pause
  goto :failed
)

if not exist "studio\server.mjs" (
  echo [ERROR] Studio runtime files are missing from this installation folder.
  echo Please verify the MLN installation directory with your IT administrator.
  echo.
  pause
  goto :failed
)

echo Starting Content Studio on this computer only (127.0.0.1)...
echo Keep this window open while editing. Press Ctrl+C or close this window to stop safely.
echo.

node "studio\server.mjs" --open
set "STUDIO_EXIT=%ERRORLEVEL%"

if not "%STUDIO_EXIT%"=="0" (
  echo.
  echo [STOPPED] Content Studio exited with code %STUDIO_EXIT%.
  echo Common causes:
  echo   - Another Content Studio window is already open for this folder.
  echo   - The requested local port ^(MLN_STUDIO_PORT^) is already in use.
  echo   - A required local file or state directory needs administrator review.
  echo.
  pause
)
popd
exit /b %STUDIO_EXIT%

:failed
popd
exit /b 1
