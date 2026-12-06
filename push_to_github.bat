@echo off
setlocal EnableExtensions
title R.E.A.R. iOS - Push to GitHub

rem ============================================================
rem  Pushes the R.E.A.R. Master Parking iOS project to GitHub.
rem  Put this file INSIDE the unzipped "REAR-MasterParking-iOS-v1.5"
rem  folder (next to build_ipa.sh) and double-click it.
rem ============================================================

set "REPO_URL=https://github.com/Vldmrt8/rear-ios.git"
set "GIT_EMAIL=neilgomez1208@gmail.com"
set "GIT_NAME=Vldmrt8"
set "BRANCH=main"

cd /d "%~dp0"

echo.
echo === R.E.A.R. iOS -^> %REPO_URL% ===
echo.

rem --- Check Git is installed ---
where git >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Git is not installed. Get it from https://git-scm.com/download/win
  echo         then run this file again.
  goto :fail
)

rem --- Check we are in the project folder ---
if not exist "build_ipa.sh" (
  echo [ERROR] build_ipa.sh not found next to this .bat file.
  echo         Move push_to_github.bat into the REAR-MasterParking-iOS-v1.5 folder.
  goto :fail
)
if not exist ".github\workflows\build-ipa.yml" (
  echo [WARNING] .github\workflows\build-ipa.yml is missing - the cloud IPA build will not run.
  echo           Use the files from REAR-MasterParking-iOS-v1.5-fixed.zip.
  echo.
)

rem --- .gitignore for build output ---
if not exist ".gitignore" (
  > ".gitignore" (
    echo build_out/
    echo DerivedData/
    echo .DS_Store
    echo xcuserdata/
  )
)

rem --- Init repo if needed ---
if not exist ".git" (
  echo [1/5] Creating local Git repository...
  git init -q || goto :fail
) else (
  echo [1/5] Using existing local Git repository.
)

rem --- Identity for this repo only ---
echo [2/5] Setting commit author to %GIT_NAME% ^<%GIT_EMAIL%^>...
git config user.email "%GIT_EMAIL%"
git config user.name "%GIT_NAME%"
rem Keep build_ipa.sh with Unix line endings so the Mac build runner can execute it
git config core.autocrlf false

rem --- Branch ---
git checkout -q -B %BRANCH% || goto :fail

rem --- Commit ---
echo [3/5] Committing files...
git add -A || goto :fail
git update-index --chmod=+x build_ipa.sh >nul 2>&1
git diff --cached --quiet
if errorlevel 1 (
  git commit -q -m "R.E.A.R. Master Parking v1.5 iOS Xcode project with IPA build workflow" || goto :fail
) else (
  echo       Nothing new to commit.
)

rem --- Remote ---
echo [4/5] Pointing origin to %REPO_URL%...
git remote get-url origin >nul 2>&1
if errorlevel 1 (
  git remote add origin "%REPO_URL%" || goto :fail
) else (
  git remote set-url origin "%REPO_URL%" || goto :fail
)

rem --- Push ---
echo [5/5] Pushing to GitHub (a browser sign-in window may open the first time)...
git push -u origin %BRANCH%
if errorlevel 1 (
  echo.
  echo [ERROR] Push failed. Common fixes:
  echo   - Sign in as Vldmrt8 when the Git Credential Manager window appears.
  echo   - If GitHub says the repo already has commits, run:
  echo       git pull --rebase origin %BRANCH%
  echo     in this folder, then run this file again.
  goto :fail
)

echo.
echo === Done! ===
echo Next: open https://github.com/Vldmrt8/rear-ios/actions
echo       click "Build unsigned IPA" - "Run workflow" if it did not start by itself,
echo       then download the .ipa from the finished run.
echo.
start "" "https://github.com/Vldmrt8/rear-ios/actions"
pause
exit /b 0

:fail
echo.
pause
exit /b 1
