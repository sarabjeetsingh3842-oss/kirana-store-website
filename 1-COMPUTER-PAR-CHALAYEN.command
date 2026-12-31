#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
if ! command -v node >/dev/null; then echo "Node.js https://nodejs.org se lagayein, phir yeh file dobara chalayein."; open https://nodejs.org; read -r -p "Enter dabayein"; exit 1; fi
[ -d node_modules ] || npm ci --omit=dev || { read -r -p "Internet dekhein aur dobara chalayein. Enter dabayein"; exit 1; }
(sleep 6; open http://localhost:3000) &
echo "Website chal rahi hai. Band karne ke liye yeh khidki band karein."
node server/index.js
