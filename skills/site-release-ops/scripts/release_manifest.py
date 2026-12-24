#!/usr/bin/env python3
"""Create or verify a public-directory manifest. Never uploads or deploys."""
import argparse
import hashlib
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

DENIED_DIRS = {'.git', '.aws', '.codex', '.agents', 'node_modules', 'docs', 'backups', 'backup', 'private', 'src', 'source', '__pycache__'}
DENIED_EXTS = {'.pem', '.key', '.p12', '.pfx', '.sqlite', '.sqlite3', '.db', '.log'}


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def collect(root):
    root = Path(root).resolve(strict=True)
    if not root.is_dir():
        raise ValueError('Public root must be a directory')
    rows = []
    for file in sorted(root.rglob('*')):
        rel = file.relative_to(root)
        if file.is_symlink():
            raise ValueError('Review symlink before packaging: ' + str(rel))
        if any(part.lower() in DENIED_DIRS for part in rel.parts):
            raise ValueError('Private/source directory in release: ' + str(rel))
        if not file.is_file():
            continue
        lower = file.name.lower()
        if lower.startswith('.env') or file.suffix.lower() in DENIED_EXTS or lower in {'credentials', 'credentials.json', 'secrets.json', 'cookies.txt', 'id_rsa', 'id_ed25519'}:
            raise ValueError('Sensitive file name in release: ' + str(rel))
        file.resolve(strict=True).relative_to(root)
        rows.append({'path': rel.as_posix(), 'bytes': file.stat().st_size, 'sha256': digest(file)})
    if not rows:
        raise ValueError('Empty public root')
    return {'schema_version': 1, 'files': rows, 'file_count': len(rows), 'total_bytes': sum(x['bytes'] for x in rows), 'limit': 'Filename/path checks and hashes only; manually review content for private data and secrets before upload.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['create', 'verify'])
    parser.add_argument('--public', required=True, type=Path)
    parser.add_argument('--manifest', required=True, type=Path)
    args = parser.parse_args()
    try:
        root = args.public.resolve(strict=True)
        target = args.manifest.resolve()
        if target == root or root in target.parents:
            raise ValueError('Keep the review manifest outside the uploaded directory')
        actual = collect(root)
        if args.mode == 'verify':
            expected = json.loads(target.read_text(encoding='utf-8-sig'))
            if actual['files'] != expected['files']:
                raise ValueError('Release differs from approved manifest; inspect added, changed, or missing files')
            print(json.dumps({'verified': True, 'files': actual['file_count']}))
            return
        text = json.dumps(actual, ensure_ascii=False, indent=2) + '\n'
        if target.exists() and target.read_text(encoding='utf-8') != text:
            stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
            shutil.copy2(target, target.with_name(target.name + '.before-' + stamp))
        if not target.exists() or target.read_text(encoding='utf-8') != text:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text, encoding='utf-8')
        print(json.dumps({'created': str(target), 'files': actual['file_count'], 'bytes': actual['total_bytes']}))
    except (ValueError, OSError, KeyError) as exc:
        parser.exit(2, str(exc) + '\n')


if __name__ == '__main__':
    main()
