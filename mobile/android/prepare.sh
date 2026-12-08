#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# Run npm ci in repository root before invoking this script.
npm run typecheck
npm exec -- vite build --config vite.android.config.ts
test -f mobile/android/www/index.html
cd mobile/android
npm install --no-audit --no-fund
if [ ! -d android ]; then
  npm exec -- cap add android
fi
npm exec -- cap sync android

# Reapply the app-specific manifest settings on every generated project.
python3 - <<'PY'
import xml.etree.ElementTree as ET
from pathlib import Path

manifest = Path('android/app/src/main/AndroidManifest.xml')
ns = 'http://schemas.android.com/apk/res/android'
ET.register_namespace('android', ns)
def attr(key): return '{' + ns + '}' + key
tree = ET.parse(manifest)
root = tree.getroot()
app = root.find('application')
app.set(attr('allowBackup'), 'false')
app.set(attr('usesCleartextTraffic'), 'false')
activity = next(a for a in app.findall('activity') if a.get(attr('name'), '').endswith('MainActivity'))
activity.set(attr('screenOrientation'), 'sensorLandscape')
# The game uses packaged assets via Capacitor's intercepted HTTPS origin.
# Disallow real network requests and unnecessary child data collection.
for perm in list(root.findall('uses-permission')):
    if perm.get(attr('name')) == 'android.permission.INTERNET':
        root.remove(perm)
ET.indent(tree, space='    ')
tree.write(manifest, encoding='utf-8', xml_declaration=True)

# Use the existing Leo Racer icon, rather than the default Capacitor icon.
icon = Path('../../public/icons/leo-favicon.png')
if not icon.is_file():
    raise FileNotFoundError(icon)
from PIL import Image
source = Image.open(icon).convert('RGBA')
res = Path('android/app/src/main/res')
for density, size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    folder = res / ('mipmap-' + density)
    folder.mkdir(exist_ok=True)
    for name in ('ic_launcher', 'ic_launcher_round'):
        source.resize((size,size), Image.Resampling.LANCZOS).save(folder / (name + '.png'))
# Avoid template adaptive icons overriding the branded fallback.
for name in ('ic_launcher.xml', 'ic_launcher_round.xml'):
    (res / 'mipmap-anydpi-v26' / name).unlink(missing_ok=True)
PY
# Native activity: keep the screen on while playing and use immersive landscape.
cp MainActivity.java android/app/src/main/java/info/kramarenko/leoracer/MainActivity.java
