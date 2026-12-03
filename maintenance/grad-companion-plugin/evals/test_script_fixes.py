"""插件脚本回归：使用合成项目、评分和 HTML，不联网。"""
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

WORKSPACE = Path(__file__).resolve().parents[3]
PLUGIN = Path(os.environ.get('GRAD_PLUGIN_ROOT', WORKSPACE / 'plugins/grad-companion-plugin')).resolve()
TMP = Path(os.environ.get('GRAD_EVAL_TEMP', tempfile.gettempdir())).resolve()
TMP.mkdir(parents=True, exist_ok=True)


class ScriptFixTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='grad-fix-eval-', dir=TMP)
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        self.repo = self.root / 'project'
        self.repo.mkdir()
        self.grad = self.repo / '.grad'

    def cli(self, skill, script, *args, code=0):
        command = [sys.executable, '-B', str(PLUGIN / 'skills' / skill / 'scripts' / script), *map(str, args)]
        out = subprocess.run(command, cwd=self.repo, capture_output=True, text=True,
                             encoding='utf-8', env={**os.environ, 'PYTHONUTF8': '1'}, timeout=30)
        self.assertEqual(out.returncode, code, out.stdout + out.stderr)
        self.assertEqual(out.stderr, '')
        return json.loads(out.stdout)

    def put_json(self, path, value):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(value) + '\n', encoding='utf-8')
        return path

    def put_run(self, rid, metrics, *, runs_dir=None, **meta):
        run = (self.grad / 'runs' if runs_dir is None else runs_dir) / rid
        self.put_json(run / 'meta.json', {'run_id': rid, 'method': 'method_1', 'benchmark': 'bench',
                                          'experiment_group': 'group_1', **meta})
        self.put_json(run / 'metrics.json', metrics)
        return run

    def test_latex_caption_balanced_and_fixed_text_ascii(self):
        self.put_run('run-a', {'score_1': 1, 'score_2': 2}, config={'sha256': 'aaaa'})
        self.put_run('run-b', {'score_1': 2, 'score_2': 3})
        self.put_run('run-c', {'score_1': 3}, experiment_group='')
        self.put_run('run-d', {'score_1': 4}, experiment_group='', config={'sha256': 'bbbb'})
        self.put_run('run-e', {'score_2': 4}, method='other')
        tables = self.cli('run-provenance', 'table_gen.py', '--json')['data']['tables']
        self.assertEqual(len(tables), 2)
        for table in tables:
            latex = table['latex']
            with self.subTest(metric=table['metric'], check='brace balance'):
                depth = 0
                for brace in re.findall(r'(?<!\\)[{}]', latex):
                    depth += 1 if brace == '{' else -1
                    self.assertGreaterEqual(depth, 0, latex)
                self.assertEqual(depth, 0, latex)
            with self.subTest(metric=table['metric'], check='ASCII and escaped input'):
                self.assertTrue(latex.isascii(), latex)
                self.assertIn(r'score\_', latex)
                self.assertIn(r'method\_1', latex)
                self.assertIn(r'group\_1', latex)

    def score_files(self, left, right):
        return [self.put_json(self.repo / f'{name}.json', [{'id': i, 'value': v} for i, v in enumerate(scores)])
                for name, scores in [('a', left), ('b', right)]]

    def test_boolean_scores_pair_and_do_not_mix_with_numbers(self):
        a, b = self.score_files([True, False, True], [True, False, False])
        data = self.cli('run-provenance', 'judge_agreement.py', '--a', a, '--b', b, '--json')['data']
        self.assertEqual((data['n_paired'], data['agreement_rate']), (3, 0.6667))
        a, b = self.score_files([True], [1])
        data = self.cli('run-provenance', 'judge_agreement.py', '--a', a, '--b', b, '--json')['data']
        self.assertEqual((data['n_paired'], data['n_type_mismatch_excluded']), (0, 1))

    def test_mixed_score_labels_return_structured_error(self):
        for labels in [('pass', 1), (True, 1)]:
            with self.subTest(labels=labels):
                a, b = self.score_files(labels, labels)
                error = self.cli('run-provenance', 'judge_agreement.py', '--a', a, '--b', b, '--json', code=1)
                self.assertFalse(error['ok'])
                self.assertEqual(error['error'], 'BAD_SCORES')

    def test_math_in_list_marker_does_not_hide_body(self):
        source = PLUGIN / 'skills/grad-radar/scripts/arxiv_html.py'
        spec = importlib.util.spec_from_file_location('arxiv_html', source)
        html = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(html)
        parser = html.LatexmlReader()
        parser.feed('''<section id="S1"><ul>
          <li><span class="ltx_tag">1.</span><p>Plain item.</p></li>
          <li><span class="ltx_tag"><math alttext="marker"><mi>x</mi></math></span>
            <p>Math-tagged item.</p></li></ul>
          <p>Ordinary math <math alttext="y"><mi>y</mi></math> stays.</p></section>''')
        parser.close()
        self.assertEqual(parser.sections[0]['blocks'], ['Plain item.', 'Math-tagged item.', 'Ordinary math $y$ stays.'])

    def test_repro_pack_documented_out_and_json(self):
        self.put_run('run-a', {'score': 2})
        self.put_json(self.grad / 'claims.jsonl', {'claim_text': 'Score 2', 'run_ids': ['run-a'], 'metric_path': 'score'})
        args = ('--runs-dir', '.grad/runs', '--claims', '.grad/claims.jsonl', '--out', 'REPRODUCING.md', '--json')
        result = self.cli('run-provenance', 'repro_pack.py', *args)
        self.assertTrue(result['ok'])
        self.assertEqual((result['data']['n_runs'], result['data']['n_claims']), (1, 1))
        output = self.repo / 'REPRODUCING.md'
        before = output.read_bytes()
        self.assertIn('Score 2', before.decode('utf-8'))
        self.assertEqual(self.cli('run-provenance', 'repro_pack.py', *args, code=1)['error'], 'CONFLICT')
        self.assertEqual(output.read_bytes(), before)
        output.write_text('old', encoding='utf-8')
        self.assertTrue(self.cli('run-provenance', 'repro_pack.py', *args, '--force')['ok'])
        self.assertTrue(output.read_text(encoding='utf-8').startswith('# REPRODUCING'))

    def test_claim_excludes_failed_before_checking_metrics(self):
        for rid, value in [('run-a', 1), ('run-b', 2), ('run-c', 3)]:
            self.put_run(rid, {'score': value})
        self.put_run('run-f', {}, status='failed', method='different')
        self.put_json(self.grad / 'claims.jsonl', {'claim_text': 'Score is 2', 'metric_path': 'score',
                                                   'run_ids': ['run-a', 'run-b', 'run-c', 'run-f']})
        args = ('--json',)
        claim = self.cli('run-provenance', 'claim_check.py', *args)['data']['claims'][0]
        self.assertEqual(claim['evidence'], 'verified')
        self.assertEqual((claim['detail']['n'], claim['detail']['mean']), (3, 2))
        self.assertEqual(claim['detail']['excluded_failed'], ['run-f'])
        self.assertEqual(claim['detail']['placeholder_runs'], [])
        self.assertTrue(any('run-f' in w for w in claim['detail']['warnings']))
        included = self.cli('run-provenance', 'claim_check.py', *args, '--include-failed')['data']['claims'][0]
        self.assertEqual(included['evidence'], 'pending')
        self.put_run('run-c', {})
        pending = self.cli('run-provenance', 'claim_check.py', *args)['data']['claims'][0]
        self.assertEqual(pending['evidence'], 'pending')
        self.assertEqual(pending['detail']['placeholder_runs'], ['run-c'])
        self.assertEqual(pending['detail']['excluded_failed'], ['run-f'])
        self.put_run('run-c', {'other_metric': 3})
        missing = self.cli('run-provenance', 'claim_check.py', *args)['data']['claims'][0]
        self.assertEqual(missing['evidence'], 'metric_missing')
        self.assertEqual(missing['detail']['metric_missing_runs'], ['run-c'])

    def test_shared_config_validates_with_defaults_and_init_merges(self):
        other = {'other_setting': {'keep': True}}
        config = self.put_json(self.grad / 'config.json', other)
        before = config.read_bytes()
        for action in ('validate', 'init'):
            with self.subTest(action=action):
                data = self.cli('grad-radar', 'radar_config.py', action, '--json')['data']
                radar = data['radar' if action == 'validate' else 'config_data']
                self.assertEqual((radar['keywords'], radar['categories'], radar['days']), ([], [], 3))
                self.assertEqual(radar['daily_caps'], {'must_read': 1, 'skim': 2})
                self.assertIsNone(radar['reading_profile']['direction'])
                if action == 'validate':
                    self.assertEqual(config.read_bytes(), before)
                else:
                    self.assertFalse(data['created'])
                    self.assertEqual(json.loads(config.read_text(encoding='utf-8')), {**other, **radar})
                    self.assertEqual(self.cli('grad-radar', 'radar_config.py', 'init', '--json', code=1)['error'],
                                     'CONFLICT')
        self.put_json(config, {**other, 'days': 7})
        partial = self.cli('grad-radar', 'radar_config.py', 'init', '--json')['data']['config_data']
        self.assertEqual(partial['days'], 7)
        self.assertEqual(partial['other_setting'], other['other_setting'])
        self.put_json(config, {**other, 'keywords': None})
        invalid = config.read_bytes()
        self.assertEqual(self.cli('grad-radar', 'radar_config.py', 'init', '--json', code=1)['error'],
                         'INVALID_CONFIG')
        self.assertEqual(config.read_bytes(), invalid)

    def test_missing_paper_hint_names_current_skill(self):
        result = self.cli('grad-radar', 'reading_record.py', 'show', '--paper', '2404.13501', '--json', code=1)
        self.assertEqual(result['error'], 'NOT_FOUND')
        self.assertIn('grad-radar', result['detail'])
        self.assertNotIn('/grad:', result['detail'])

    def test_run_update_requires_path_in_project_grad(self):
        outside = self.root / 'other' / '.grad/runs'
        run = self.put_run('run-a', {'score': 1}, runs_dir=outside)
        args = ('--run-id', 'run-a', '--metrics', '{"score": 2}', '--json')
        error = self.cli('run-provenance', 'run_update.py', *args, '--runs-dir', outside, code=1)
        self.assertEqual(error['error'], 'BAD_ARGS')
        self.assertEqual(json.loads((run / 'metrics.json').read_text(encoding='utf-8')), {'score': 1})
        self.assertEqual(self.cli('run-provenance', 'run_update.py', *args,
                                  '--runs-dir', '.grad', code=1)['error'], 'BAD_ARGS')
        self.put_run('run-a', {'score': 1})
        self.assertTrue(self.cli('run-provenance', 'run_update.py', *args)['ok'])
        self.assertTrue(self.cli('run-provenance', 'run_update.py', *args, '--repo', outside.parents[1])['ok'])

    def test_claim_write_requires_path_in_project_grad(self):
        outside = self.root / 'other' / '.grad/claims.jsonl'
        args = ('add', '--claim', 'Score is 2', '--runs', 'run-a', '--metric', 'score', '--json')
        error = self.cli('run-provenance', 'claim_register.py', *args, '--claims-file', outside, code=1)
        self.assertEqual(error['error'], 'BAD_ARGS')
        self.assertFalse(outside.exists())
        self.assertTrue(self.cli('run-provenance', 'claim_register.py', *args)['ok'])
        added = self.cli('run-provenance', 'claim_register.py', *args, '--repo', outside.parents[1])
        self.assertTrue(outside.is_file())
        support = self.cli('run-provenance', 'claim_register.py', 'support', '--repo', outside.parents[1],
                           '--id', added['data']['claim_id'], '--verdict', 'supported', '--by', 'fixture', '--json')
        self.assertTrue(support['ok'])

    def test_idea_write_requires_path_in_project_grad(self):
        outside = self.root / 'other' / '.grad/ideas.jsonl'
        args = ('add', '--text', 'Synthetic idea', '--json')
        error = self.cli('idea-ledger', 'idea_ledger.py', *args, '--ideas-file', outside, code=1)
        self.assertEqual(error['error'], 'BAD_ARGS')
        self.assertFalse(outside.exists())
        local = self.cli('idea-ledger', 'idea_ledger.py', *args)['data']
        self.assertEqual(local['ideas_file'], str(Path('.grad/ideas.jsonl')))
        added = self.cli('idea-ledger', 'idea_ledger.py', *args, '--repo', outside.parents[1])['data']
        self.assertTrue(outside.is_file())
        update = self.cli('idea-ledger', 'idea_ledger.py', 'update', '--repo', outside.parents[1],
                          '--id', added['idea_id'], '--status', 'selected', '--json')
        self.assertEqual(update['data']['status'], 'selected')


if __name__ == '__main__':
    unittest.main(verbosity=2)
