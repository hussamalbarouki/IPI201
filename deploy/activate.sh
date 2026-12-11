#!/usr/bin/env bash
set -euo pipefail
umask 077
release_dir=$(cd "$(dirname "$0")/.." && pwd)
web_dir=${GYM_WEB_ROOT:?}
php_bin=${GYM_PHP_BIN:?}
backup_dir=${GYM_BACKUP_DIR:?}
cd "$release_dir"
"$php_bin" artisan migrate --force
"$php_bin" artisan config:cache
"$php_bin" artisan view:cache
mkdir -p "$backup_dir"
for entry in index.html index.php .htaccess; do
    if [[ -f "$web_dir/$entry" ]]; then cp -p "$web_dir/$entry" "$backup_dir/$entry"; fi
done
mkdir -p "$web_dir/build/assets" "$web_dir/media"
chmod 755 "$web_dir/build" "$web_dir/build/assets" "$web_dir/media"
cp public/build/assets/* "$web_dir/build/assets/"
cp public/media/* "$web_dir/media/"
chmod 644 "$web_dir"/build/assets/* "$web_dir"/media/*
cp public/.htaccess "$web_dir/.htaccess.next"
if [[ -f "$backup_dir/.htaccess" ]]; then
    sed -n '/^# php -- BEGIN cPanel-generated handler/,/^# php -- END cPanel-generated handler/p' "$backup_dir/.htaccess" >> "$web_dir/.htaccess.next"
fi
echo 'DirectoryIndex index.php index.html' >> "$web_dir/.htaccess.next"
printf "<?php\nrequire '%s/public/index.php';\n" "$release_dir" > "$web_dir/index.php.next"
chmod 644 "$web_dir/index.php.next" "$web_dir/.htaccess.next"
mv "$web_dir/index.php.next" "$web_dir/index.php"
mv "$web_dir/.htaccess.next" "$web_dir/.htaccess"
