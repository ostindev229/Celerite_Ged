# Theme Custom (Celerite GED)

## Objectif
Refonte visuelle complete de l'interface sans modifier la logique metier.

## Activation du theme
1. L'app `theme_custom` est ajoutee dans `INSTALLED_APPS` avant les apps Mayan.
2. Les overrides templates et assets sont charges automatiquement.
3. Desactivation par variable d'environnement:
   - `MAYAN_THEME_CUSTOM_ENABLED=false`
4. Alternative: retirer `theme_custom` de `INSTALLED_APPS`.

## Francisation
Le `LANGUAGE_CODE` par defaut est passe a `fr` dans `mayan/settings/base.py`.
`LOCALE_PATHS` inclut `theme_custom/locale`.

Commandes utiles:

```bash
./manage.py makemessages -l fr
./manage.py compilemessages
```

## Collecte des assets
```bash
./manage.py appearance_prepare_static --settings=mayan.settings.development
```

## Checklist QA non-regression
- Login / logout
- Navigation topbar + menu lateral
- Upload via Dropzone
- OCR / taches async Celery
- Recherche + filtres + tableaux
- Tags / metadonnees Select2
- Permissions / acces refuses
- Modales Bootstrap/Fancybox
- Notifications Toastr + alertes fallback
- Arborescences jstree
- Graphiques Chart.js
- Redaction/crop + signature pad
- Detail document + actions contextuelles
- Pages parametres/admin
- Responsive mobile/tablette/desktop
- Focus clavier visible + contraste
