@echo off
title GitHub par bhejein
cd /d "%~dp0"
where git >nul 2>nul || winget install -e --id Git.Git --accept-source-agreements --accept-package-agreements
where gh >nul 2>nul || winget install -e --id GitHub.cli --accept-source-agreements --accept-package-agreements
set "PATH=%PATH%;%ProgramFiles%\Git\cmd;%ProgramFiles%\GitHub CLI"
where git >nul 2>nul || (echo Git nahi laga. https://git-scm.com se lagakar dobara chalayein. & pause & exit /b 1)
where gh >nul 2>nul || (echo GitHub CLI nahi laga. https://cli.github.com se lagakar dobara chalayein. & pause & exit /b 1)
gh auth status >nul 2>nul || gh auth login --hostname github.com --git-protocol https --web || (pause & exit /b 1)
gh auth setup-git
for /f "delims=" %%u in ('gh api user --jq .login') do set "GHUSER=%%u"
for /f "delims=" %%i in ('gh api user --jq .id') do set "GHID=%%i"
set "REPO=%GHUSER%/kirana-store-website"
if not exist .git git init -b main
git config user.name "%GHUSER%"
git config user.email "%GHID%+%GHUSER%@users.noreply.github.com"
git add -A
git diff --cached --quiet || git commit -m "Kirana website"
gh repo view %REPO% >nul 2>nul || gh repo create %REPO% --private || (pause & exit /b 1)
git remote get-url origin >nul 2>nul || git remote add origin https://github.com/%REPO%.git
git push -u origin main || (
  echo.
  echo GitHub par isi naam ki jagah me pehle se kuch aur hai. Kuch mitaya nahi gaya.
  pause
  exit /b 1
)
echo.
echo Ho gaya: https://github.com/%REPO%
echo Ab Render khul raha hai. ADMIN_PASSWORD bharein aur Deploy dabayein.
start "" "https://render.com/deploy?repo=https://github.com/%REPO%"
pause
