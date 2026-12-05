"""CC0 HDRIs and PBR textures from Poly Haven, cached on disk (APOLLO_CACHE_DIR, default ~/.cache/apollo).

Real photographed maps beat procedural noise for wood, plaster, fabric and stone. Every download is
recorded in CREDITS so the page can credit it like a photo.
"""
import os, json, urllib.request

API = 'https://api.polyhaven.com'
CREDITS = []


def cache_dir():
    d = os.path.join(os.environ.get('APOLLO_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'apollo'), 'blender')
    os.makedirs(d, exist_ok=True)
    return d


def _get(url, dest):
    if os.path.exists(dest) and os.path.getsize(dest) > 0: return dest
    req = urllib.request.Request(url, headers={'User-Agent': 'apollo-design-plugin/0.1 (blender assets)'})
    with urllib.request.urlopen(req, timeout=60) as r, open(dest + '.part', 'wb') as f:
        while True:
            chunk = r.read(1 << 16)
            if not chunk: break
            f.write(chunk)
    os.replace(dest + '.part', dest)
    return dest


def _files(asset_id):
    p = os.path.join(cache_dir(), f'{asset_id}.files.json')
    if not os.path.exists(p): _get(f'{API}/files/{asset_id}', p)
    with open(p) as f: return json.load(f)


def hdri(asset_id, res='2k'):
    """Path to a Poly Haven HDRI (.hdr). Falls back to None when offline and not cached."""
    dest = os.path.join(cache_dir(), f'{asset_id}_{res}.hdr')
    try:
        if not os.path.exists(dest):
            url = _files(asset_id)['hdri'][res]['hdr']['url']
            _get(url, dest)
        CREDITS.append(f'HDRI "{asset_id}" — Poly Haven (CC0)')
        return dest
    except Exception as e:
        print(f'[apollo] HDRI {asset_id} unavailable: {e}')
        return None


def texture(asset_id, res='2k', maps=('Diffuse', 'Rough', 'nor_gl', 'AO', 'Displacement')):
    """Dict map-name -> local path for a Poly Haven texture set. Missing maps are skipped."""
    out = {}
    try:
        files = _files(asset_id)
    except Exception as e:
        print(f'[apollo] texture {asset_id} unavailable: {e}')
        return out
    for m in maps:
        try:
            url = files[m][res]['jpg']['url']
        except Exception:
            continue
        dest = os.path.join(cache_dir(), os.path.basename(url))
        try: out[m] = _get(url, dest)
        except Exception as e: print(f'[apollo] {asset_id} {m}: {e}')
    if out: CREDITS.append(f'Texture "{asset_id}" — Poly Haven (CC0)')
    return out
