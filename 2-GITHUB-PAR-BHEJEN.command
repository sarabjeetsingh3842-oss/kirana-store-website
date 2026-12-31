#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
stop() { echo "$1"; read -r -p "Enter dabayein"; exit 1; }
git --version >/dev/null 2>&1 || { xcode-select --install; stop "Git lagne ke baad yeh file dobara chalayein."; }
if ! command -v gh >/dev/null; then
  if command -v brew >/dev/null; then brew install gh; else open https://cli.github.com; stop "GitHub CLI https://cli.github.com se lagakar dobara chalayein."; fi
fi
gh auth status >/dev/null 2>&1 || gh auth login --hostname github.com --git-protocol https --web || stop "Login nahi hua."
gh auth setup-git
U=$(gh api user --jq .login) && I=$(gh api user --jq .id) || stop "GitHub se jawab nahi aaya."
R="$U/kirana-store-website"
[ -d .git ] || git init -b main
git config user.name "$U"; git config user.email "$I+$U@users.noreply.github.com"
git add -A; git diff --cached --quiet || git commit -m "Kirana website"
gh repo view "$R" >/dev/null 2>&1 || gh repo create "$R" --private || stop "GitHub par jagah nahi bani."
git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$R.git"
git push -u origin main || stop "GitHub par isi naam ki jagah me pehle se kuch aur hai. Kuch mitaya nahi gaya."
echo "Ho gaya: https://github.com/$R"
echo "Ab Render khul raha hai. ADMIN_PASSWORD bharein aur Deploy dabayein."
open "https://render.com/deploy?repo=https://github.com/$R"
read -r -p "Enter dabayein"
