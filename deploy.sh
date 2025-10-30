#!/bin/bash

# Script de déploiement manuel pour Hostinger
# Usage: ./deploy.sh

echo "🚀 Début du déploiement..."

# Couleurs
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 1. Build l'application
echo -e "${YELLOW}📦 Build de l'application...${NC}"
npm run build

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Erreur lors du build${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Build réussi${NC}"

# 2. Créer un fichier zip
echo -e "${YELLOW}📁 Création du package de déploiement...${NC}"
cd build
zip -r ../alembex-deployment-$(date +%Y%m%d-%H%M%S).zip .
cd ..

echo -e "${GREEN}✅ Package créé${NC}"

# 3. Instructions
echo ""
echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ Déploiement prêt!${NC}"
echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
echo ""
echo -e "${YELLOW}📋 Instructions pour Hostinger:${NC}"
echo ""
echo "1. Connectez-vous à votre panel Hostinger"
echo "2. Allez dans 'File Manager'"
echo "3. Naviguez vers le dossier 'public_html'"
echo "4. Supprimez les anciens fichiers (sauf .htaccess si vous en avez un)"
echo "5. Uploadez le fichier ZIP créé"
echo "6. Faites un clic droit sur le ZIP → Extract"
echo "7. Supprimez le fichier ZIP après extraction"
echo ""
echo -e "${YELLOW}📦 Fichier à uploader: ${NC}alembex-deployment-*.zip"
echo ""
echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"