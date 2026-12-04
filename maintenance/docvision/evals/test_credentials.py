"""Credential loading contracts, using fake values and temporary files only."""
import importlib
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'plugins/capability-kit-plugin/skills/docvision/scripts'))
from dv import cli, config, util
from dv.base import DocVisionError
from dv.providers import paddle_cloud


class CredentialTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='docvision-fake-credentials-')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.data = self.root / 'user' / 'docvision'
        self.legacy = self.root / 'skill' / '.credentials.env'
        env = {key: value for key, value in os.environ.items() if not key.startswith('DOCVISION_')}
        env['DOCVISION_CONFIG'] = str(self.root / 'user' / 'config.json')
        env['LOCALAPPDATA' if os.name == 'nt' else 'XDG_DATA_HOME'] = str(self.data.parent)
        for fixture in (patch.dict(os.environ, env, clear=True),
                        patch.object(util, 'skill_dir', return_value=self.legacy.parent),
                        patch.object(Path, 'cwd', return_value=self.root)):
            fixture.start()
            self.addCleanup(fixture.stop)

    def invoke(self, argv, value='FAKE_PRIVATE_TOKEN\n'):
        with patch.object(sys, 'stdin', io.StringIO(value)), redirect_stdout(io.StringIO()) as out, \
             redirect_stderr(io.StringIO()) as err:
            code = cli.main(argv)
        self.assertNotIn(value.strip(), out.getvalue() + err.getvalue())
        return code, out.getvalue(), err.getvalue()

    def credentials(self):
        self.assertIsNotNone(importlib.util.find_spec('dv.credentials'), 'credential loader is not implemented')
        return importlib.import_module('dv.credentials')

    def write_env(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding='utf-8')
        return path

    def test_parser_handles_bom_quotes_comments_and_equals(self):
        result = self.credentials().parse_env('\ufeff# comment\n'
            'export PADDLEAPIKEY = "fake=a#b" # trailing\n'
            "DOCVISION_VLM_API_KEY='fake literal # value'\n"
            'DOCVISION_OPENAI_MODEL = fake-vlm # model\n'
            'OPENAI_BASE_URL=https://example.invalid/v1#fragment\n')
        self.assertEqual(result, {'PADDLEAPIKEY': 'fake=a#b', 'DOCVISION_VLM_API_KEY': 'fake literal # value',
                                  'DOCVISION_OPENAI_MODEL': 'fake-vlm',
                                  'OPENAI_BASE_URL': 'https://example.invalid/v1#fragment'})

    def test_parser_does_not_expand_or_execute_values(self):
        text = 'PADDLEAPIKEY="$(echo FAKE) ${HOME} `fake` %USERPROFILE%"\nDOCVISION_VLM_API_KEY=literal$HOME\n'
        result = self.credentials().parse_env(text)
        self.assertEqual(result['PADDLEAPIKEY'], '$(echo FAKE) ${HOME} `fake` %USERPROFILE%')
        self.assertEqual(result['DOCVISION_VLM_API_KEY'], 'literal$HOME')

    def test_arbitrary_environment_injection_is_filtered(self):
        result = self.credentials().parse_env('PATH=evil\nPYTHONPATH=evil\nDOCVISION_CONFIG=evil\n'
            'DOCVISION_ENV_FILE=evil\nDOCVISION_CORE_ACTIVE=1\nOPENAI_MODEL=fake-model\n')
        self.assertEqual(result, {'OPENAI_MODEL': 'fake-model'})

    def test_explicit_file_wins_over_environment_path_and_default(self):
        explicit = self.write_env('explicit.env', 'PADDLEAPIKEY=explicit-fake')
        fallback = self.write_env('configured.env', 'PADDLEAPIKEY=configured-fake')
        self.write_env('.env', 'PADDLEAPIKEY=default-fake')
        env = {'DOCVISION_ENV_FILE': str(fallback)}
        self.credentials().load_env_file(explicit, environ=env, cwd=self.root)
        self.assertEqual(env['PADDLEAPIKEY'], 'explicit-fake')

    def test_environment_path_is_used_without_recursive_search(self):
        file = self.write_env('nested/credentials.env', 'PADDLEAPIKEY=configured-fake')
        env = {'DOCVISION_ENV_FILE': str(file)}
        self.credentials().load_env_file(environ=env, cwd=self.root)
        self.assertEqual(env['PADDLEAPIKEY'], 'configured-fake')
        child = self.root / 'child'
        child.mkdir()
        self.write_env('.env', 'PADDLEAPIKEY=parent-fake')
        empty = {}
        self.assertIsNone(self.credentials().load_env_file(environ=empty, cwd=child))
        self.assertEqual(empty, {})

    def test_all_read_sources_in_order_and_legacy_warning(self):
        token = 'PADDLEOCR_ACCESS_TOKEN'
        cred = self.credentials()
        override = self.root / 'custom.env'
        cwd = self.root / '.env'
        default = self.data / 'credentials.env'
        arg = self.write_env('explicit.env', f'{token}=arg-fake')
        configured = self.write_env('selected.env', f'{token}=selected-fake')
        for path, value in [(override, 'custom-fake'), (default, 'user-fake'),
                            (self.legacy, 'legacy-fake'), (cwd, 'cwd-fake')]:
            cred.save_credentials({token: value}, path)
        choices = {'DOCVISION_CREDENTIALS': str(override), 'DOCVISION_ENV_FILE': str(configured)}
        for path, value in [(arg, 'arg-fake'), (configured, 'selected-fake'), (override, 'custom-fake'),
                            (default, 'user-fake'), (self.legacy, 'legacy-fake'), (cwd, 'cwd-fake')]:
            env = choices.copy()
            with self.subTest(value=value), redirect_stderr(io.StringIO()) as stderr:
                self.assertEqual(cred.load_env_file(arg if path == arg else None, environ=env), path)
                self.assertEqual(env[token], value)
                lines = stderr.getvalue().splitlines()
                self.assertNotIn(value, stderr.getvalue())
                self.assertEqual(len(lines), int(path == self.legacy))
                if path == self.legacy:
                    self.assertIn('credentials migrate', lines[0])
            if path == configured:
                del choices['DOCVISION_ENV_FILE']
            elif path not in {arg, override}:
                path.unlink()
            elif path == override:
                path.unlink()  # An absent write override must allow fallback to user data.

    def test_cli_set_show_and_remove_use_new_data_location(self):
        default = self.data / 'credentials.env'
        self.assertEqual(self.invoke(['credentials', 'set', '--stdin', '--local-only'])[0], 0)
        self.assertTrue(default.is_file())
        self.assertFalse(self.legacy.exists())
        selected = self.write_env('explicit.env', 'PADDLEOCR_ACCESS_TOKEN=FAKE_PRIVATE_TOKEN')
        code, out, _ = self.invoke(['--env-file', str(selected), 'credentials', 'show', '--json'])
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(out), {'path': str(selected), 'present': True, 'active_path': str(selected),
                                          'storage_path': str(default), 'storage_present': True})
        self.assertEqual(self.invoke(['credentials', 'remove'])[0], 0)
        self.assertFalse(default.exists())
        self.assertTrue(selected.exists())
        self.assertEqual(config.remote_consent(), 'local-only')

    def test_show_distinguishes_a_file_shadowed_by_process_credentials(self):
        selected = self.write_env('explicit.env', 'PADDLEOCR_ACCESS_TOKEN=FAKE_PRIVATE_TOKEN')
        with patch.dict(os.environ, {'PADDLEAPIKEY': 'FAKE_PROCESS_OVERRIDE'}):
            code, out, err = self.invoke(['--env-file', str(selected), 'credentials', 'show', '--json'])
        self.assertEqual(code, 0)
        self.assertTrue(json.loads(out)['present'])
        self.assertIsNone(json.loads(out)['active_path'])
        self.assertNotIn('FAKE_PROCESS_OVERRIDE', out + err)

    def save_fake_legacy(self):
        self.credentials().save_credentials({'PADDLEOCR_ACCESS_TOKEN': 'FAKE_PRIVATE_TOKEN'}, self.legacy)

    def test_migrate_dry_run_does_not_read_or_write(self):
        self.save_fake_legacy()
        with patch.object(self.credentials(), '_read_file_data', side_effect=AssertionError('read during dry run')):
            code, out, _ = self.invoke(['credentials', 'migrate', '--dry-run'])
        self.assertEqual(code, 0)
        self.assertIn('Would move', out)
        self.assertTrue(self.legacy.exists())
        self.assertFalse(self.data.exists())

    def test_migration_preserves_bound_bytes_and_private_mode(self):
        self.save_fake_legacy()
        raw = self.legacy.read_bytes()
        self.assertEqual(self.invoke(['credentials', 'migrate'])[0], 0)
        self.assertFalse(self.legacy.exists())
        target = self.data / 'credentials.env'
        self.assertEqual(target.read_bytes(), raw)
        # Automatic read checks the current binding and private ACL/mode.
        self.assertEqual(self.credentials().read_credentials(target)['PADDLEOCR_ACCESS_TOKEN'], 'FAKE_PRIVATE_TOKEN')
        self.assertEqual(list(self.data.iterdir()), [target])

    def test_migration_never_replaces_an_existing_target(self):
        self.save_fake_legacy()
        target = self.write_env('user/docvision/credentials.env', 'unchanged')
        code, _, err = self.invoke(['credentials', 'migrate'])
        self.assertEqual(code, 1)
        self.assertIn('target already exists', err)
        self.assertEqual(target.read_text(encoding='utf-8'), 'unchanged')
        self.assertTrue(self.legacy.exists())

    def test_migration_missing_legacy_is_a_noop(self):
        code, out, _ = self.invoke(['credentials', 'migrate'])
        self.assertEqual(code, 0)
        self.assertIn('nothing to migrate', out)
        self.assertFalse(self.data.exists())

    def test_migration_refuses_unbound_or_foreign_file(self):
        self.write_env('skill/.credentials.env', 'PADDLEOCR_ACCESS_TOKEN=FAKE_PRIVATE_TOKEN')
        self.assertEqual(self.invoke(['credentials', 'migrate'])[0], 1)
        self.legacy.unlink()
        self.save_fake_legacy()
        with patch.object(self.credentials(), '_identity', return_value='foreign'):
            self.assertEqual(self.invoke(['credentials', 'migrate'])[0], 1)
        self.assertTrue(self.legacy.exists())
        self.assertFalse(self.data.exists())

    def test_saved_file_is_restrictive_and_only_holds_recognized_names(self):
        path = self.credentials().save_credentials(
            {'PADDLEOCR_ACCESS_TOKEN': 'fake-token', 'PATH': '/evil', 'DOCVISION_CONFIG': '/evil'})
        self.assertEqual(self.credentials().read_credentials(path), {'PADDLEOCR_ACCESS_TOKEN': 'fake-token'})
        text = path.read_text(encoding='utf-8')
        self.assertNotIn('/evil', text)
        if os.name != 'nt':
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)

    def test_save_refuses_a_git_work_tree_without_ignore(self):
        if not __import__('shutil').which('git'):
            self.skipTest('git is not installed')
        import subprocess
        repo = self.root / 'repo'
        repo.mkdir()
        subprocess.run(['git', 'init', '-q', str(repo)], check=True)
        target = repo / '.credentials.env'
        with self.assertRaises(DocVisionError) as error:
            self.credentials().save_credentials({'PADDLEOCR_ACCESS_TOKEN': 'fake-token'}, target)
        self.assertIn('.gitignore', error.exception.hint or '')
        (repo / '.gitignore').write_text('.credentials.env\n.credentials.env.*\n', encoding='utf-8')
        self.assertTrue(self.credentials().save_credentials({'PADDLEOCR_ACCESS_TOKEN': 'fake-token'}, target).is_file())

    def test_remove_deletes_file_and_reports_count(self):
        self.credentials().save_credentials({'PADDLEOCR_ACCESS_TOKEN': 'fake-token'})
        self.assertEqual(self.credentials().remove_credentials(), 1)
        self.assertEqual(self.credentials().remove_credentials(), 0)
        self.assertFalse(util.credentials_path().exists())

    def test_existing_environment_credentials_win_across_aliases(self):
        file = self.write_env('fake.env', 'DOCVISION_PADDLE_TOKEN=file-fake\nPADDLEAPIKEY=alias-fake\n'
            'DOCVISION_OPENAI_BASE_URL=https://file.invalid\n')
        env = {'PADDLEOCR_ACCESS_TOKEN': 'existing-fake', 'OPENAI_BASE_URL': 'https://existing.invalid'}
        self.credentials().load_env_file(file, environ=env)
        self.assertEqual(env, {'PADDLEOCR_ACCESS_TOKEN': 'existing-fake', 'OPENAI_BASE_URL': 'https://existing.invalid'})

    def test_existing_alias_is_not_replaced_by_official_name_from_file(self):
        file = self.write_env('fake.env', 'PADDLEOCR_ACCESS_TOKEN=file-fake\n')
        env = {'PADDLEAPIKEY': 'existing-alias-fake'}
        self.credentials().load_env_file(file, environ=env)
        self.assertEqual(env, {'PADDLEAPIKEY': 'existing-alias-fake'})

    def test_official_paddle_name_wins_over_legacy_alias_in_same_file(self):
        file = self.write_env('fake.env', 'PADDLEAPIKEY=alias-fake\nPADDLEOCR_ACCESS_TOKEN=official-fake\n')
        with patch.dict(os.environ, {}, clear=True):
            self.credentials().load_env_file(file)
            self.assertEqual(config.remote_keys()['paddle'], 'official-fake')
            self.assertEqual(util.env_value(*paddle_cloud.TOKEN_NAMES), 'official-fake')

    def test_legacy_paddle_alias_works_without_renaming(self):
        with patch.dict(os.environ, {'PADDLEAPIKEY': 'legacy-fake'}, clear=True):
            self.assertEqual(config.remote_keys()['paddle'], 'legacy-fake')
            self.assertEqual(util.env_value(*paddle_cloud.TOKEN_NAMES), 'legacy-fake')

    def test_malformed_file_is_atomic_and_error_omits_secret_contents(self):
        file = self.write_env('fake.env', 'DOCVISION_VLM_API_KEY=first-fake\nPADDLEAPIKEY="FAKE_SECRET_UNCLOSED\n')
        env = {}
        with self.assertRaises(DocVisionError) as error:
            self.credentials().load_env_file(file, environ=env)
        self.assertEqual(env, {})
        self.assertNotIn('FAKE_SECRET_UNCLOSED', str(error.exception))
        self.assertIn('line 2', str(error.exception))

    def test_explicit_missing_file_fails_without_disclosing_contents(self):
        with self.assertRaises(DocVisionError):
            self.credentials().load_env_file(self.root / 'absent.env', environ={})

    def test_global_flag_before_subcommand_loads_fake_file(self):
        file = self.write_env('fake.env', 'PADDLEAPIKEY=cli-fake')
        def doctor(args):
            self.assertEqual(config.remote_keys()['paddle'], 'cli-fake')
            return 0
        with patch.dict(os.environ, {}, clear=True), patch.object(cli, 'cmd_doctor', side_effect=doctor), \
             redirect_stderr(io.StringIO()), redirect_stdout(io.StringIO()):
            self.assertEqual(cli.main(['--env-file', str(file), 'doctor', '--json']), 0)


if __name__ == '__main__':
    unittest.main(verbosity=2)
