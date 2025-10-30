@echo off
echo.
echo ========================================
echo   DEPLOIEMENT ALEMBEX SIMULATOR
echo ========================================
echo.

REM Build l'application
echo [1/2] Build de l'application...
call npm run build

if %errorlevel% neq 0 (
    echo.
    echo [ERREUR] Le build a echoue!
    pause
    exit /b 1
)

echo.
echo [OK] Build reussi!
echo.

REM Créer le ZIP (nécessite PowerShell)
echo [2/2] Creation du package de deploiement...

powershell -Command "Compress-Archive -Path '.\build\*' -DestinationPath '.\alembex-deployment-%date:~-4,4%%date:~-7,2%%date:~-10,2%.zip' -Force"

if %errorlevel% neq 0 (
    echo.
    echo [ERREUR] Erreur lors de la creation du ZIP
    pause
    exit /b 1
)

echo.
echo ========================================
echo   DEPLOIEMENT PRET!
echo ========================================
echo.
echo Instructions pour Hostinger:
echo.
echo 1. Connectez-vous a votre panel Hostinger
echo 2. Allez dans 'File Manager'
echo 3. Naviguez vers le dossier 'public_html'
echo 4. Supprimez les anciens fichiers
echo 5. Uploadez le fichier ZIP cree
echo 6. Clic droit sur le ZIP -^> Extract
echo 7. Supprimez le fichier ZIP apres extraction
echo.
echo Fichier a uploader: alembex-deployment-*.zip
echo.
echo ========================================

pause