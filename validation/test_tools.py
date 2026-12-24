"""Behavior tests for the portable local tools. No live website mutation."""
import copy
import importlib.util
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]


def module(name, relative):
    spec = importlib.util.spec_from_file_location(name, BASE / relative)
    obj = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(obj)
    return obj


AUDIT = module('audit_summary', 'skills/site-performance-qa/scripts/summarize_audits.py')
RELEASE = module('release_files', 'skills/site-release-ops/scripts/release_manifest.py')
WORKFLOW = BASE / 'skills/website-delivery-agentic/scripts/workflow_state.py'


def samples():
    data = {'deployment': 'synthetic-release-1', 'locales': ['en', 'zh'], 'samples_per_locale': 2, 'target': 90, 'samples': []}
    for locale in data['locales']:
        for round_no in [1, 2]:
            data['samples'].append({'locale': locale, 'round': round_no, 'url': 'https://example.test/' + locale, 'strategy': 'mobile', 'measured_at': '2026-10-17T00:00:00Z', 'deployment': data['deployment'], 'performance': 90 if locale == 'en' else 88, 'lcp_ms': 3000, 'fcp_ms': 1800, 'tbt_ms': 0, 'cls': 0, 'speed_index_ms': 4000})
    return data


class AuditTests(unittest.TestCase):
    def test_low_locale_keeps_overall_failure(self):
        result = AUDIT.summarize(samples())
        self.assertFalse(result['accepted_finite_sample'])
        self.assertEqual(result['locales']['zh']['scores'], [88, 88])
        self.assertTrue(result['locales']['en']['all_at_least_target'])
        self.assertFalse(result['locales']['en']['all_strictly_above_target'])

    def test_missing_or_duplicate_round_rejected(self):
        data = samples()
        data['samples'][1]['round'] = 1
        with self.assertRaises(ValueError):
            AUDIT.summarize(data)
        data = samples()
        data['samples'].pop()
        with self.assertRaises(ValueError):
            AUDIT.summarize(data)

    def test_mixed_release_and_strategy_rejected(self):
        for key, value in [('deployment', 'old-release'), ('strategy', 'desktop')]:
            data = samples()
            data['samples'][0][key] = value
            with self.assertRaises(ValueError):
                AUDIT.summarize(data)

    def test_missing_metrics_not_zero(self):
        data = samples()
        data['samples'][0]['lcp_ms'] = None
        with self.assertRaises(ValueError):
            AUDIT.summarize(data)

    def test_unexpected_locale_rejected(self):
        data = samples()
        data['samples'][0]['locale'] = 'es'
        with self.assertRaises(ValueError):
            AUDIT.summarize(data)


class LocalWorkspace(unittest.TestCase):
    def setUp(self):
        self.safe_root = (BASE / 'validation').resolve()
        self.root = Path(tempfile.mkdtemp(prefix='test-', dir=self.safe_root)).resolve()
        self.root.relative_to(self.safe_root)

    def tearDown(self):
        self.root.resolve().relative_to(self.safe_root)
        self.assertNotEqual(self.root, self.safe_root)
        shutil.rmtree(self.root)


class ReleaseTests(LocalWorkspace):
    def test_content_change_detected_and_order_stable(self):
        (self.root / 'index.html').write_text('one')
        original = RELEASE.collect(self.root)
        self.assertEqual(original, RELEASE.collect(self.root))
        (self.root / 'index.html').write_text('two')
        self.assertNotEqual(original['files'], RELEASE.collect(self.root)['files'])

    def test_credentials_and_private_directories_rejected(self):
        (self.root / '.env.local').write_text('SYNTHETIC_TEST_ONLY')
        with self.assertRaises(ValueError):
            RELEASE.collect(self.root)
        (self.root / '.env.local').unlink()
        (self.root / 'docs').mkdir()
        with self.assertRaises(ValueError):
            RELEASE.collect(self.root)

    def test_manifest_cannot_be_inside_upload_root(self):
        (self.root / 'index.html').write_text('safe')
        script = BASE / 'skills/site-release-ops/scripts/release_manifest.py'
        p = subprocess.run([sys.executable, str(script), 'create', '--public', str(self.root), '--manifest', str(self.root / 'manifest.json')], capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)
        self.assertFalse((self.root / 'manifest.json').exists())


class WorkflowTests(LocalWorkspace):
    def call(self, *args, expected=0):
        p = subprocess.run([sys.executable, str(WORKFLOW), *args, '--project-root', str(self.root)], capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(p.returncode, expected, p.stdout + p.stderr)
        return p

    def setup_state(self):
        self.call('init', '--name', 'Synthetic site', '--scope', 'Local test only', '--stages', 'brand-ui,build-i18n,release-ops')
        (self.root / 'evidence.txt').write_text('synthetic evidence v1')

    def test_init_and_repeat_record_are_idempotent(self):
        self.setup_state()
        state = self.root / '.website-workflow/state.json'
        before = state.read_bytes()
        self.call('init', '--name', 'Replacement', '--scope', 'Must not overwrite')
        self.assertEqual(before, state.read_bytes())
        args = ('record', '--stage', 'brand-ui', '--status', 'done', '--summary', 'Local proof', '--evidence', 'evidence.txt')
        self.call(*args)
        after = state.read_bytes()
        self.call(*args)
        self.assertEqual(after, state.read_bytes())
        self.assertEqual(len(list(state.parent.glob('state.json.before-*'))), 1)

    def test_evidence_and_prerequisites_required(self):
        self.setup_state()
        self.call('record', '--stage', 'brand-ui', '--status', 'done', '--summary', 'No proof', expected=2)
        self.call('record', '--stage', 'build-i18n', '--status', 'done', '--summary', 'Out of order', '--evidence', 'evidence.txt', expected=2)

    def test_stale_evidence_blocks_downstream_completion(self):
        self.setup_state()
        self.call('record', '--stage', 'brand-ui', '--status', 'done', '--summary', 'Local proof', '--evidence', 'evidence.txt')
        (self.root / 'evidence.txt').write_text('changed after review')
        self.call('verify', expected=2)
        self.call('record', '--stage', 'build-i18n', '--status', 'done', '--summary', 'Should block', '--evidence', 'evidence.txt', expected=2)

    def test_scope_and_authorization_record_enforced(self):
        self.setup_state()
        self.call('record', '--stage', 'brand-ui', '--status', 'done', '--summary', 'Outside file', '--evidence', '../outside.txt', expected=2)
        for stage in ['brand-ui', 'build-i18n']:
            self.call('record', '--stage', stage, '--status', 'done', '--summary', 'Synthetic proof', '--evidence', 'evidence.txt')
        self.call('record', '--stage', 'release-ops', '--status', 'done', '--summary', 'No authorization', '--evidence', 'evidence.txt', expected=2)

    def test_upstream_change_invalidates_downstream(self):
        self.setup_state()
        for stage in ['brand-ui', 'build-i18n']:
            self.call('record', '--stage', stage, '--status', 'done', '--summary', 'Synthetic proof', '--evidence', 'evidence.txt')
        self.call('record', '--stage', 'brand-ui', '--status', 'doing', '--summary', 'Design change requested')
        state = json.loads((self.root / '.website-workflow/state.json').read_text())
        self.assertEqual(state['stages'][1]['status'], 'blocked')


if __name__ == '__main__':
    unittest.main(verbosity=2)
