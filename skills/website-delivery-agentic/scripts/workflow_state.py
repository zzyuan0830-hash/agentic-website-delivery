#!/usr/bin/env python3
"""Maintain local website workflow evidence; never executes stage work or external actions."""
import argparse
import hashlib
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

STAGES = ['project-intake', 'brand-ui', 'build-i18n', 'local-inquiry', 'search-readiness', 'performance-qa', 'release-ops']
STATUSES = ['todo', 'doing', 'ready', 'blocked', 'done', 'skipped']


def now():
    return datetime.now(timezone.utc).isoformat()


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def evidence(root, value):
    relative = Path(value)
    if relative.is_absolute() or '..' in relative.parts:
        raise ValueError('Evidence must be a project-relative file')
    file = (root / relative).resolve(strict=True)
    file.relative_to(root)
    if not file.is_file():
        raise ValueError('Evidence must be a file')
    if file.name.lower().startswith('.env') or file.suffix.lower() in {'.pem', '.key', '.p12'}:
        raise ValueError('Do not record credentials as evidence')
    return {'path': file.relative_to(root).as_posix(), 'sha256': digest(file)}


def verification(root, state):
    issues = []
    for stage in state['stages']:
        for item in stage.get('evidence', []):
            try:
                current = evidence(root, item['path'])
                if current['sha256'] != item['sha256']:
                    issues.append({'stage': stage['id'], 'path': item['path'], 'problem': 'changed'})
            except (ValueError, OSError):
                issues.append({'stage': stage['id'], 'path': item['path'], 'problem': 'missing-or-invalid'})
    return issues


def save(file, state):
    text = json.dumps(state, ensure_ascii=False, indent=2) + '\n'
    if file.exists():
        if file.read_text(encoding='utf-8') == text:
            return
        stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
        shutil.copy2(file, file.with_name(file.name + '.before-' + stamp))
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(text, encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['init', 'status', 'record', 'verify'])
    parser.add_argument('--project-root', required=True, type=Path)
    parser.add_argument('--name')
    parser.add_argument('--scope')
    parser.add_argument('--stages', help='Comma-separated relevant stages; preserve canonical order')
    parser.add_argument('--stage', choices=STAGES)
    parser.add_argument('--status', choices=STATUSES)
    parser.add_argument('--summary')
    parser.add_argument('--evidence', action='append', default=[])
    parser.add_argument('--authorization-note', help='Record only actual user authorization; this field never grants permission')
    args = parser.parse_args()
    try:
        root = args.project_root.resolve(strict=True)
        if not root.is_dir():
            raise ValueError('Project root must be a directory')
        state_dir = root / '.website-workflow'
        if state_dir.is_symlink():
            raise ValueError('State directory must not be a symlink')
        file = state_dir / 'state.json'
        if file.is_symlink():
            raise ValueError('State file must not be a symlink')
        if args.command == 'init':
            if file.exists():
                print('Existing state preserved: ' + str(file))
                return
            if not args.name or not args.scope:
                raise ValueError('init requires --name and --scope')
            selected = args.stages.split(',') if args.stages else STAGES
            if not selected or any(x not in STAGES for x in selected) or len(set(selected)) != len(selected):
                raise ValueError('Invalid stage selection')
            selected = [x for x in STAGES if x in selected]
            state = {'schema_version': 1, 'name': args.name, 'scope': args.scope, 'created_at': now(), 'stages': [{'id': x, 'status': 'todo', 'summary': '', 'evidence': []} for x in selected], 'limitations': 'Agent-maintained progress. File hashes verify integrity, not correctness or permission. No automatic external operations.'}
            save(file, state)
        else:
            state = json.loads(file.read_text(encoding='utf-8-sig'))
        if args.command == 'record':
            if not args.stage or not args.status or not args.summary:
                raise ValueError('record requires --stage, --status and --summary')
            index = next((i for i, item in enumerate(state['stages']) if item['id'] == args.stage), None)
            if index is None:
                raise ValueError('Stage not selected in this workflow')
            if args.status == 'done':
                if not args.evidence:
                    raise ValueError('Done requires evidence files and an honest summary')
                if any(item['status'] not in ('done', 'skipped') for item in state['stages'][:index]):
                    raise ValueError('Prior selected stages are not done or explicitly skipped')
                if verification(root, {'stages': state['stages'][:index]}):
                    raise ValueError('Prior evidence is stale; verify and record it again before completion')
                if args.stage == 'release-ops' and not args.authorization_note:
                    raise ValueError('Release completion must record the actual user authorization plus production evidence')
            records = [evidence(root, value) for value in args.evidence]
            stage = state['stages'][index]
            update = {'id': args.stage, 'status': args.status, 'summary': args.summary, 'evidence': records}
            if args.authorization_note:
                update['authorization_note'] = args.authorization_note
            existing = {k: v for k, v in stage.items() if k != 'updated_at'}
            if update != existing:
                update['updated_at'] = now()
                state['stages'][index] = update
                # Changed upstream evidence invalidates completed downstream acceptance.
                for downstream in state['stages'][index + 1:]:
                    if downstream['status'] in ('done', 'ready'):
                        downstream['status'] = 'blocked'
                        downstream['recheck_reason'] = 'Upstream stage changed: ' + args.stage
                save(file, state)
        issues = verification(root, state)
        print(json.dumps({'state_file': str(file), 'name': state['name'], 'stages': state['stages'], 'evidence_issues': issues, 'all_selected_stages_done': all(x['status'] in ('done', 'skipped') for x in state['stages']) and not issues}, ensure_ascii=False, indent=2))
        if args.command == 'verify' and issues:
            raise ValueError('Evidence changed or missing; re-validate affected stages before resuming')
    except (ValueError, OSError, KeyError) as exc:
        parser.exit(2, str(exc) + '\n')


if __name__ == '__main__':
    main()
