#!/usr/bin/env python3
"""Copy the playable Only-Attack arcade game into docs/games/only-attack for GitHub Pages.

Pages serves docs/ as the site root. The game is authored at games/only-attack/
and keeps its tests and README out of the published site. Only the back-to-blog
link is rewritten from ../../docs/index.html to ../../index.html so it stays a
valid relative link inside docs/. The published page retains its noindex meta,
and the blog homepage, navigation, and article lists are not modified.
"""
import argparse
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'games/only-attack'
DEST = ROOT / 'docs/games/only-attack'

FILES = (
    'index.html',
    'style.css',
    'main.mjs',
    'rules.mjs',
    'factions.mjs',
    'render.mjs',
    'sprites.mjs',
    'audio.mjs',
)


def rewrite(name, data):
    if name != 'index.html':
        return data
    text = data.decode('utf-8')
    old = 'href="../../docs/index.html"'
    new = 'href="../../index.html"'
    if text.count(old) != 1:
        raise ValueError('expected exactly one ../../docs/index.html back-link in index.html')
    text = text.replace(old, new)
    if 'name="robots" content="noindex"' not in text:
        raise ValueError('published index.html must retain noindex meta')
    return text.encode('utf-8')


def tree():
    return {Path(name): rewrite(name, (SOURCE / name).read_bytes()) for name in FILES}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        '--check',
        action='store_true',
        help='Fail if docs/games/only-attack does not match games/only-attack',
    )
    args = parser.parse_args()
    expected = tree()
    if args.check:
        actual = {}
        if DEST.exists():
            actual = {p.relative_to(DEST): p.read_bytes() for p in DEST.rglob('*') if p.is_file()}
        stale = [rel.as_posix() for rel, data in expected.items() if actual.get(rel) != data]
        stale.extend(f'extra:{rel.as_posix()}' for rel in sorted(set(actual) - set(expected)))
        if stale:
            print('Only-Attack publish tree is stale: ' + ', '.join(stale), file=sys.stderr)
            return 1
        print(f'Checked Only-Attack publish tree ({len(expected)} files).')
        return 0
    if DEST.exists():
        shutil.rmtree(DEST)
    for rel, data in expected.items():
        path = DEST / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    print(f'Published Only-Attack to docs/games/only-attack ({len(expected)} files).')
    return 0


if __name__ == '__main__':
    sys.exit(main())
