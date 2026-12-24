#!/usr/bin/env python3
"""Summarize real, supplied measurements. No network calls or score generation."""
import argparse
import json
import math
import shutil
import statistics
from datetime import datetime, timezone
from pathlib import Path


def summarize(data):
    expected = data['locales']
    count = data['samples_per_locale']
    deployment = data['deployment']
    target = data.get('target', 90)
    if not expected or len(set(expected)) != len(expected):
        raise ValueError('locales must be a non-empty unique list')
    if not isinstance(count, int) or isinstance(count, bool) or count < 1:
        raise ValueError('samples_per_locale must be a positive integer')
    if not deployment or not isinstance(target, (int, float)) or not 0 <= target <= 100:
        raise ValueError('deployment and a target in 0..100 are required')
    samples = data['samples']
    if len(samples) != count * len(expected):
        raise ValueError('Incomplete or extra samples; retain failures and report the incomplete protocol')
    result = {}
    strategies = set()
    for locale in expected:
        rows = [r for r in samples if r.get('locale') == locale]
        if len(rows) != count or {r.get('round') for r in rows} != set(range(1, count + 1)):
            raise ValueError('Missing or duplicate rounds for ' + locale)
        if len({r['url'] for r in rows}) != 1:
            raise ValueError('Mixed URLs within locale ' + locale)
        for row in rows:
            if row.get('error') or row.get('deployment') != deployment:
                raise ValueError('Failed audit or mixed deployment')
            if not row.get('measured_at') or row.get('strategy') not in ('mobile', 'desktop'):
                raise ValueError('Measurement time and device strategy required')
            strategies.add(row['strategy'])
            for key in ('performance', 'lcp_ms', 'fcp_ms', 'tbt_ms', 'cls', 'speed_index_ms'):
                value = row.get(key)
                if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0:
                    raise ValueError('Missing/invalid metric ' + key + '; unknown is not zero')
            if row['performance'] > 100:
                raise ValueError('Performance score must be in 0..100')
        rows.sort(key=lambda r: r['round'])
        scores = [r['performance'] for r in rows]
        result[locale] = {'scores': scores, 'minimum': min(scores), 'median': statistics.median(scores), 'maximum': max(scores), 'all_at_least_target': all(s >= target for s in scores), 'all_strictly_above_target': all(s > target for s in scores), 'lcp_ms': [r['lcp_ms'] for r in rows]}
    if len(strategies) != 1:
        raise ValueError('Mixed device strategies; summarize separately')
    return {'deployment': deployment, 'strategy': next(iter(strategies)), 'target': target, 'sample_count': len(samples), 'locales': result, 'accepted_finite_sample': all(r['all_at_least_target'] for r in result.values()), 'scope': 'Supplied finite lab samples only. Does not validate source authenticity, cache freshness, field performance, or future scores.'}


def save(path, text):
    path = Path(path)
    if path.exists():
        if path.read_text(encoding='utf-8') == text:
            return
        stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
        shutil.copy2(path, path.with_name(path.name + '.before-' + stamp))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.output and args.output.resolve() == args.input.resolve():
        parser.error('Output must not overwrite raw measurements')
    try:
        result = summarize(json.loads(args.input.read_text(encoding='utf-8-sig')))
    except (ValueError, KeyError, TypeError) as exc:
        parser.exit(2, str(exc) + '\n')
    text = json.dumps(result, ensure_ascii=False, indent=2) + '\n'
    if args.output:
        save(args.output, text)
    print(text, end='')


if __name__ == '__main__':
    main()
