"""Offline regressions. Run with unittest; TEMP/TMP can select a test scratch root."""
import base64
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile


REPO = Path(__file__).resolve().parents[3]
SCRIPTS = REPO / 'plugins/capability-kit-plugin/skills/capability-route/scripts'


def load(name):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / (name + '.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


inv = load('inventory')
env_runner = load('gemini_env')
installer = load('install_gemini_api')
mesh_spec = importlib.util.spec_from_file_location(
    'install_meshcraft', REPO / 'plugins/capability-kit-plugin/skills/meshcraft/scripts/install_meshcraft.py'
)
mesh_installer = importlib.util.module_from_spec(mesh_spec)
mesh_spec.loader.exec_module(mesh_installer)
FAKE_KEY = 'AIza' + 'a' * 35
FAKE_REFRESH = 'test-refresh-value'
ROUTES = ['read', 'figures', 'image', 'mesh3d', 'video', 'music', 'speech', 'transcribe', 'gpu']


class InventoryTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.env = {'LOCALAPPDATA': str(self.root / 'local'), 'APPDATA': str(self.root / 'roaming'),
                    'USERPROFILE': str(self.root), 'HOME': str(self.root), 'PATH': ''}
        self.patch(os, 'environ', self.env)
        self.patch(inv.Path, 'home', return_value=self.root)
        self.patch(inv, 'windows', return_value=True)
        self.patch(inv, 'SKILLS', self.root / 'skills')
        self.command = self.patch(inv, 'run', side_effect=AssertionError('unmocked process'))
        self.patch(inv, 'which', return_value=None)
        self.patch(inv, 'gemini_exe', return_value=None)

    def patch(self, target, name, *args, **kwargs):
        p = patch.object(target, name, *args, **kwargs)
        value = p.start()
        self.addCleanup(p.stop)
        return value

    def file(self, name, contents='test fixture'):
        target = self.root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(contents.encode('utf-8') if isinstance(contents, str) else contents)
        return target

    def gemini(self, source):
        inv.gemini_exe.return_value = 'gemini-api-test'
        self.command.side_effect = None
        masked = json.dumps({'credentials': {'api-key': {'source': source, 'value': FAKE_KEY}}})
        self.command.side_effect = [(0, 'gemini-api v0.5.1'), (0, masked)]

    def test_empty_inventory_and_routes(self):
        data = inv.inventory(inv.GROUPS)
        self.command.assert_not_called()
        self.assertEqual(data['schema'], 'capability-kit.inventory/1')
        self.assertEqual(tuple(data['groups']), inv.GROUPS)
        self.assertEqual([row['id'] for row in data['routes']], ROUTES)
        self.assertEqual(data['groups']['gemini']['cli']['status'], 'MISS')
        self.assertEqual(data['groups']['colab']['token']['status'], 'MISS')
        self.assertEqual(data['groups']['gpt']['login']['status'], 'MISS')
        self.assertEqual(data['groups']['docvision']['entry']['status'], 'MISS')
        self.assertEqual(data['groups']['imagecraft']['binding']['status'], 'MISS')
        self.assertEqual(data['groups']['meshcraft']['sculta']['status'], 'MISS')
        self.assertEqual(data['groups']['meshcraft']['hullyeah']['status'], 'MISS')
        self.assertEqual(data['groups']['meshcraft']['bonedry']['status'], 'MISS')
        self.assertEqual([row['id'] for row in data['routes'] if row['available']], ['image'])
        for group in data['groups'].values():
            for probe in group.values():
                self.assertEqual(set(probe), {'status', 'detail'})
                if probe['status'] == 'MISS':
                    self.assertIn('.md', probe['detail'])

    def test_only_gemini_via_environment_does_not_print_credentials(self):
        self.env['GEMINI_API_KEY'] = FAKE_KEY
        self.gemini('env')
        data = inv.inventory(inv.GROUPS)
        self.assertEqual(data['groups']['gemini']['cli'], {'status': 'OK', 'detail': '0.5.1'})
        self.assertEqual(data['groups']['gemini']['credential']['status'], 'OK')
        self.assertEqual(data['groups']['gemini']['environment']['status'], 'OK')
        self.assertEqual([row['id'] for row in data['routes'] if row['available']],
                         ['figures', 'image', 'video', 'music', 'speech', 'transcribe'])
        self.assertNotIn(FAKE_KEY, json.dumps(data, ensure_ascii=False))

    def test_project_file_supports_a_route_but_needs_loading(self):
        self.gemini('unset')
        file = self.file('gemini.fixture', f'GEMINI_API_KEY={FAKE_KEY}')
        data = inv.inventory(['gemini'], file)
        self.assertEqual(data['groups']['gemini']['credential']['status'], 'MISS')
        self.assertEqual(data['groups']['gemini']['env_file']['status'], 'OK')
        self.assertIn('gemini_env.py', data['routes'][4]['available'][0])

    def test_shared_env_rules_used_for_inventory_and_cli(self):
        alternate = 'AQ.' + 'b' * 35
        valid = [(f'GEMINI_API_KEY={FAKE_KEY}\n', FAKE_KEY),
                 (f'\ufeff# 注释\r\n GEMINI_API_KEY  =  "{FAKE_KEY}" \r\n', FAKE_KEY),
                 (f'\t export GEMINI_API_KEY = \'{FAKE_KEY}\'\r\nOTHER=X\r\n', FAKE_KEY),
                 (f'OTHER="not parsed"\nGEMINI_API_KEY = {alternate}', alternate)]
        invalid = [f'GOOGLE_API_KEY={FAKE_KEY}', FAKE_KEY, f'GEMINI_API_KEY="{FAKE_KEY}\'',
                   f'GEMINI_API_KEY=" {FAKE_KEY}"', f'GEMINI_API_KEY={FAKE_KEY} # inline',
                   f'GEMINI_API_KEY=$(echo {FAKE_KEY})', 'GEMINI_API_KEY=${SECRET}',
                   f'GEMINI_API_KEY={FAKE_KEY}\nexport GEMINI_API_KEY={FAKE_KEY}', b'\xff']
        for content, expected in valid + [(value, None) for value in invalid]:
            with self.subTest(valid=bool(expected), sample=content):
                path = self.file('gemini.fixture', content)  # never reads an actual .env
                status, detail = inv.gemini_env_file(path)
                self.assertNotIn(FAKE_KEY, detail)
                self.assertNotIn(alternate, detail)
                args = ['gemini_env.py', str(path), '--', 'video', 'preview', '--dry-run']
                with patch.object(sys, 'argv', args), patch.object(env_runner, 'gemini_exe', return_value='mock'), \
                        patch.object(env_runner.subprocess, 'call', return_value=0) as run, \
                        contextlib.redirect_stderr(io.StringIO()) as stderr:
                    if expected:
                        self.assertEqual(status, 'OK')
                        self.assertEqual(env_runner.main(), 0)
                        run.assert_called_once_with(['mock', 'video', 'preview', '--dry-run'],
                                                    env=dict(self.env, GEMINI_API_KEY=expected))
                    else:
                        self.assertEqual(status, 'MISS')
                        with self.assertRaises(SystemExit) as stop:
                            env_runner.main()
                        self.assertEqual(stop.exception.code, 2)
                        run.assert_not_called()
                self.assertNotIn(FAKE_KEY, stderr.getvalue())
                self.assertNotIn('GEMINI_API_KEY', self.env)

    def test_global_file_across_projects_and_explicit_override(self):
        other = 'AQ.' + 'b' * 35
        path = self.file('.config/gemini-api/.env', f'GEMINI_API_KEY3={other}\nGEMINI_API_KEY1={FAKE_KEY}')
        project = self.file('project/.env', f'GEMINI_API_KEY1={other}')
        self.gemini('unset')
        data = inv.inventory(['gemini'])
        self.assertIn('GEMINI_API_KEY1', data['groups']['gemini']['env_file']['detail'])
        self.assertIn('gemini_env.py', data['routes'][4]['available'][0])
        for value in [FAKE_KEY, other]:
            self.assertNotIn(value, str(data))
        self.env['GEMINI_API_KEY3'] = 'not-for-child'
        self.env['GEMINI_API_KEY'] = 'unchanged'
        old_cwd = Path.cwd()
        self.addCleanup(os.chdir, old_cwd)
        for cwd, args, expected in [(self.root, [], FAKE_KEY), (project.parent, [], FAKE_KEY),
                                    (self.root, ['--key-index', '3'], other),
                                    (self.root, [str(project)], other)]:
            os.chdir(cwd)
            command = ['video', 'preview', '--dry-run']
            with patch.object(sys, 'argv', ['gemini_env.py', *args, '--', *command]), \
                    patch.object(env_runner, 'gemini_exe', return_value='mock'), \
                    patch.object(env_runner.subprocess, 'call', return_value=3) as run:
                self.assertEqual(env_runner.main(), 3)
                run.assert_called_once()
                self.assertEqual(run.call_args[0][0], ['mock', *command])
                env = run.call_args[1]['env']
                self.assertEqual(env['GEMINI_API_KEY'], expected)
                self.assertNotIn('GEMINI_API_KEY3', env)
                self.assertEqual(self.env['GEMINI_API_KEY'], 'unchanged')
        path.unlink()
        self.assertEqual(inv.gemini_env_file(None)[0], 'INFO')

    def test_explicit_selection_never_falls_back_to_other_credentials(self):
        self.file('.config/gemini-api/.env', f'GEMINI_API_KEY1={FAKE_KEY}')
        for index in [0, -1, 2]:
            self.gemini('keyring')
            data = inv.inventory(['gemini'], key_index=index)
            self.assertEqual(data['groups']['gemini']['env_file']['status'], 'MISS')
            self.assertFalse(data['routes'][4]['available'])
            args = ['gemini_env.py', '--key-index', str(index), '--', 'music', 'test']
            with patch.object(sys, 'argv', args), patch.object(env_runner.subprocess, 'call') as run, \
                    contextlib.redirect_stderr(io.StringIO()) as err, self.assertRaises(SystemExit):
                env_runner.main()
            run.assert_not_called()
            self.assertNotIn(FAKE_KEY, err.getvalue())
        self.gemini('keyring')
        self.assertFalse(inv.inventory(['gemini'], self.root / 'missing')['routes'][4]['available'])

    def test_import_adds_only_gemini_keys_and_preserves_existing_default(self):
        other = 'AQ.' + 'b' * 35
        source = self.file('project/.env', f'OTHER=private\nexport GEMINI_API_KEY1="{FAKE_KEY}"\nGEMINI_API_KEY2={other}')
        before = source.read_bytes()
        target = self.file('.config/gemini-api/.env', f'# keep\nGEMINI_API_KEY={other}')
        target.chmod(0o600)
        original = target.read_bytes()
        with patch.object(sys, 'argv', ['gemini_env.py', '--import-from', str(source)]), \
                patch.object(env_runner.subprocess, 'call') as run, contextlib.redirect_stdout(io.StringIO()) as out:
            self.assertEqual(env_runner.main(), 0)
            run.assert_not_called()
        self.assertNotIn(FAKE_KEY, out.getvalue())
        self.assertNotIn(other, out.getvalue())
        self.assertTrue(target.read_bytes().startswith(original))
        self.assertNotIn('private', target.read_text())
        self.assertEqual(env_runner.key_environment(target, None)['GEMINI_API_KEY'], other)
        self.assertEqual(env_runner.file_keys(target), {0: other, 1: FAKE_KEY, 2: other})
        self.assertEqual(env_runner.import_keys(source), 0)
        self.assertEqual(source.read_bytes(), before)
        saved = target.read_bytes()
        for bad in [f'GEMINI_API_KEY3={FAKE_KEY}\nGEMINI_API_KEY2={FAKE_KEY}',
                    f'GEMINI_API_KEY3={FAKE_KEY}\nGEMINI_API_KEY3={other}', 'GEMINI_API_KEY1=bad']:
            with self.assertRaises(ValueError):
                env_runner.import_keys(self.file('invalid', bad))
            self.assertEqual(target.read_bytes(), saved)

    def test_first_import_does_not_require_an_existing_directory(self):
        source = self.file('project/.env', f'GEMINI_API_KEY1={FAKE_KEY}')
        self.assertEqual(env_runner.import_keys(source), 1)
        target = self.root / '.config/gemini-api/.env'
        self.assertEqual(env_runner.file_keys(target), {1: FAKE_KEY})
        if os.name != 'nt':
            self.assertEqual(target.stat().st_mode & 0o077, 0)

    def test_import_into_existing_settings_and_reject_project_executable(self):
        source = self.file('project/.env', f'GEMINI_API_KEY1={FAKE_KEY}')
        target = self.file('.config/gemini-api/.env', '# existing settings\nOTHER=keep')
        if os.name != 'nt':
            target.chmod(0o644)
            with self.assertRaises(ValueError):
                env_runner.import_keys(source)
        target.chmod(0o600)
        self.assertEqual(env_runner.import_keys(source), 1)
        self.assertIn('OTHER=keep', target.read_text())
        self.assertEqual(env_runner.file_key(target), FAKE_KEY)
        exe = self.file('project/gemini-api.exe' if os.name == 'nt' else 'project/gemini-api')
        exe.chmod(0o700)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(exe.parent)
        with patch.object(os, 'get_exec_path', return_value=['.', str(exe.parent)]):
            self.assertIsNone(env_runner.gemini_exe())

    def test_output_decoding(self):
        text = '权限未配置'
        for encoding, page in [('gbk', 'gbk'), ('utf-16', 'gbk'), ('utf-32', 'gbk'),
                               ('utf-8', 'gbk'), ('utf-8-sig', 'gbk')]:
            with self.subTest(encoding=encoding):
                self.assertEqual(inv.decode_output(text.encode(encoding), page), text)

    def test_windows_python_store_alias_is_skipped(self):
        alias = self.file('Microsoft/WindowsApps/python.exe')
        real = self.file('runtime/python3.exe')
        self.env['PATH'] = str(alias.parent)
        self.assertIsNone(inv.python_on_path())
        self.env['PATH'] += os.pathsep + str(real.parent)
        self.assertEqual(inv.python_on_path(), str(real))

    def test_gpu_inaccessible_and_no_device_are_different(self):
        inv.which.side_effect = {'nvidia-smi': 'mock-smi', 'powershell': 'mock-ps'}.get
        self.command.side_effect = [(1, 'Failed to initialize NVML')]
        self.assertEqual(inv.gpu_probe()[0], 'INFO')
        self.command.side_effect = [(1, 'No devices were found'), (0, '[]')]
        self.assertEqual(inv.gpu_probe()[0], 'MISS')
        self.command.side_effect = [(0, 'NVIDIA Test GPU, 8188')]
        self.assertEqual(inv.gpu_probe(), ('OK', 'NVIDIA Test GPU，8188 MiB'))

    def test_colab_corrupt_file_is_not_a_login(self):
        self.file('local/Python Keyring/wincrypto_pass.cfg', '[bad ini')
        data = inv.inventory(['colab'])
        self.assertEqual(data['groups']['colab']['token']['status'], 'INFO')
        self.assertEqual(data['routes'][-1]['available'], [])
        self.command.assert_not_called()

    def test_colab_scope_count_refresh_and_no_uvx_launch(self):
        ciphertext = base64.b64encode(b'fake dpapi blob').decode('ascii')
        self.file('local/Python Keyring/wincrypto_pass.cfg', f'[google_2Dcolab_2Dcli]\noauth_5ftoken = {ciphertext}\n')
        inv.which.side_effect = {'uv': 'mock-uv', 'uvx': 'mock-uvx'}.get
        for scopes, status in [('one two three', 'MISS'), ('one two three four five six', 'OK')]:
            with self.subTest(scopes=scopes), patch.object(inv, 'decrypt_dpapi', return_value=json.dumps(
                    {'scope': scopes, 'refresh_token': FAKE_REFRESH}).encode()) as decrypt:
                data = inv.inventory(['colab'])
                token = data['groups']['colab']['token']
                self.assertEqual(token['status'], status)
                self.assertIn(f'scopes={len(scopes.split())}, refresh_token=True', token['detail'])
                self.assertNotIn(FAKE_REFRESH, str(data))
                decrypt.assert_called_once_with(b'fake dpapi blob')
        self.command.assert_not_called()

    def test_probe_exceptions_are_isolated_and_redacted(self):
        with patch.object(inv, 'gpu_probe', side_effect=OSError(FAKE_KEY)):
            data = inv.inventory(['local', 'gpt'])
        self.assertEqual(data['groups']['local']['gpu']['status'], 'INFO')
        self.assertIn('OSError', data['groups']['local']['gpu']['detail'])
        self.assertEqual(data['groups']['gpt']['login']['status'], 'MISS')
        self.assertNotIn(FAKE_KEY, str(data))

    def test_json_only_checks_selected_groups(self):
        self.gemini('keyring')
        out = io.StringIO()
        with patch.object(sys, 'argv', ['inventory.py', '--json', '--only', 'gemini,colab']), \
                patch.object(out, 'reconfigure', create=True), contextlib.redirect_stdout(out):
            self.assertEqual(inv.main(), 0)
        data = json.loads(out.getvalue())
        self.assertEqual(list(data['groups']), ['gemini', 'colab'])
        self.assertEqual(len(data['routes']), 9)
        self.assertNotIn(FAKE_KEY, str(data))
        with patch.object(sys, 'argv', ['inventory.py', '--only', 'missing']), \
                contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as exc:
            inv.main()
        self.assertEqual(exc.exception.code, 2)

    def test_codex_login_modes_and_exit_codes(self):
        inv.which.side_effect = {'codex.cmd': 'codex-test.cmd'}.get
        for code, message, status in [(0, 'Logged in using ChatGPT', 'OK'),
                                      (0, 'Logged in using API key: ' + FAKE_KEY, 'MISS'),
                                      (1, 'Not logged in', 'MISS'),
                                      (1, 'Logged in using ChatGPT', 'INFO')]:
            with self.subTest(status=status):
                self.command.side_effect = [(code, message)]
                result = inv.codex_login()
                self.assertEqual(result[0], status)
                self.assertNotIn(FAKE_KEY, result[1])
                self.command.assert_called_with(['codex-test.cmd', 'login', 'status'])

    def test_docvision_pins_and_credential_existence_only(self):
        self.file('skills/docvision/scripts/docvision.py')
        core = self.file('app/core/python.exe')
        mineru = self.file('app/mineru/mineru-kit.exe')
        paddle = self.file('app/paddle/python.exe')
        self.file('roaming/docvision/pinned/mineru/marker')
        self.file('roaming/docvision/config.json', json.dumps({
            'core': {'python': str(core)}, 'engines': {'mineru': {'exe': str(mineru), 'model_home': 'pinned/mineru'},
                                                       'paddleocr': {'python': str(paddle)}}}))
        secret = self.file('local/docvision/credentials.env', b'\xff')
        original = Path.open

        def forbid_credentials(path, *args, **kwargs):
            if path == secret:
                self.fail('credential content must not be opened')
            return original(path, *args, **kwargs)

        with patch.object(Path, 'open', forbid_credentials):
            data = inv.inventory(['docvision'])
        group = data['groups']['docvision']
        self.assertTrue(all(probe['status'] == 'OK' for probe in group.values()), group)
        self.assertEqual(len(data['routes'][0]['available']), 3)
        self.env['DOCVISION_ENV_FILE'] = str(self.root / 'missing.fixture')
        self.assertEqual(inv.dv_credentials()[0], 'MISS')
        self.env['DOCVISION_ENV_FILE'] = str(secret)
        with patch.object(Path, 'open', forbid_credentials):
            self.assertEqual(inv.dv_credentials()[0], 'OK')
        empty_override = self.root / 'empty-models'
        empty_override.mkdir()
        self.env['DOCVISION_MODELS'] = str(empty_override)
        self.assertEqual(inv.dv_models()[0], 'MISS')
        (empty_override / 'paddlex').mkdir()
        self.assertEqual(inv.dv_models()[0], 'OK')

    def test_imagecraft_machine_binding(self):
        comfy = self.root / 'ComfyUI'
        comfy.mkdir()
        cfg = {'schema': 'imagecraft.config/1', 'machine': 'fixture-host', 'comfy_root': str(comfy)}
        self.env['IMAGECRAFT_HOME'] = str(self.root / 'custom-ic')
        self.file('custom-ic/config.json', json.dumps(cfg))
        with patch.object(inv.platform, 'node', return_value='fixture-host'):
            self.assertEqual(inv.comfy_root()[0], 'OK')
        with patch.object(inv.platform, 'node', return_value='other-host'):
            self.assertEqual(inv.comfy_root()[0], 'MISS')

    def test_meshcraft_probes_and_route(self):
        inv.which.side_effect = {'npx.cmd': 'mock-npx.cmd'}.get
        data = inv.inventory(['meshcraft'])
        self.assertEqual(data['groups']['meshcraft']['sculta']['status'], 'INFO')
        self.assertEqual(data['groups']['meshcraft']['hullyeah']['status'], 'MISS')
        self.assertEqual(data['groups']['meshcraft']['bonedry']['status'], 'MISS')
        mesh_route = next(r for r in data['routes'] if r['id'] == 'mesh3d')
        self.assertEqual(len(mesh_route['available']), 1)
        self.assertIn('Sculta', mesh_route['available'][0])

        hy = self.file('local/Programs/meshcraft/hullyeah.exe')
        bd = self.file('local/Programs/meshcraft/bonedry.exe')
        self.command.side_effect = [(0, 'hullyeah 0.4.0'), (0, 'bonedry 0.2.0')]
        data = inv.inventory(['meshcraft'])
        self.assertEqual(data['groups']['meshcraft']['hullyeah'], {'status': 'OK', 'detail': '0.4.0'})
        self.assertEqual(data['groups']['meshcraft']['bonedry'], {'status': 'OK', 'detail': '0.2.0'})
        mesh_route = next(r for r in data['routes'] if r['id'] == 'mesh3d')
        self.assertEqual(len(mesh_route['available']), 3)
        self.assertEqual(mesh_route['missing'], [])
        self.command.assert_any_call([str(hy), '--version'])
        self.command.assert_any_call([str(bd), '--version'])


class InstallerTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.dest = Path(temp.name) / 'install'
        self.name = 'gemini-api_Windows_x86_64.zip'
        self.archive_url = 'https://example.invalid/archive'
        self.sum_url = 'https://example.invalid/checksums'
        self.release = [{'name': self.name, 'browser_download_url': self.archive_url}]

    def run_install(self, checksum, args=(), archive=None):
        calls = []

        def fetch(url):
            calls.append(url)
            if url.endswith('/latest'):
                return json.dumps({'tag_name': 'v0.5.1', 'assets': self.release}).encode()
            if url == self.sum_url:
                if isinstance(checksum, Exception):
                    raise checksum
                return checksum
            self.assertEqual(url, self.archive_url)
            if archive is None:
                self.fail('archive downloaded without authorization')
            return archive

        cli = ['install_gemini_api.py', '--dest', str(self.dest), '--no-path', *args]
        with patch.object(sys, 'argv', cli), patch.object(installer, 'fetch', side_effect=fetch), \
                patch.object(installer.platform, 'system', return_value='Windows'), \
                patch.object(installer, 'asset_name', return_value=self.name), \
                patch.object(installer.subprocess, 'run', return_value=subprocess.CompletedProcess(
                    ['mock'], 0, stdout='gemini-api v0.5.1', stderr='')), \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            try:
                installer.main()
            except SystemExit as exc:
                return exc.code, calls
        return None, calls

    def archive(self):
        stream = io.BytesIO()
        with zipfile.ZipFile(stream, 'w') as archive:
            archive.writestr('gemini-api.exe', b'fixture; never executed')
        return stream.getvalue()

    def test_installer_stops_if_release_has_no_checksums(self):
        result, calls = self.run_install(None)
        self.assertIn('no checksums.txt', result)
        self.assertEqual(len(calls), 1)
        self.assertFalse(self.dest.exists())

    def test_installer_stops_if_checksum_download_fails(self):
        self.release.append({'name': 'checksums.txt', 'browser_download_url': self.sum_url})
        result, calls = self.run_install(OSError('mock unavailable'))
        self.assertIn('could not download checksums.txt', result)
        self.assertEqual(calls[1:], [self.sum_url])
        self.assertFalse(self.dest.exists())

    def test_installer_opt_out_but_never_ignores_mismatch(self):
        self.release.append({'name': 'checksums.txt', 'browser_download_url': self.sum_url})
        flags = ('--allow-unverified',)
        result, _ = self.run_install(b'00 *' + self.name.encode(), flags, self.archive())
        self.assertIn('mismatched checksum', result)
        self.assertFalse(self.dest.exists())
        result, calls = self.run_install(OSError('mock unavailable'), flags, self.archive())
        self.assertIsNone(result)
        self.assertEqual(calls[1:], [self.sum_url, self.archive_url])
        self.assertTrue((self.dest / 'gemini-api.exe').is_file())


class MeshcraftInstallerTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.dest = Path(temp.name) / 'dir with spaces'
        self.asset = 'hullyeah-v0.4.0-windows-x86_64.zip'
        self.base = 'https://github.com/wrong-nebula/hullyeah/releases/download/v0.4.0'

    def archive(self):
        stream = io.BytesIO()
        with zipfile.ZipFile(stream, 'w') as zf:
            zf.writestr('hullyeah-mcp.exe', b'mcp-should-be-ignored')
            zf.writestr('hullyeah.exe', b'real-cli-binary')
        return stream.getvalue()

    def run_mesh_install(self, sums_body, archive_bytes, extra=()):
        calls = []

        def fake_fetch(url):
            calls.append(url)
            self.assertNotIn('api.github.com', url)
            if url.endswith('SHA256SUMS-native.txt') or url.endswith('SHA256SUMS.txt'):
                if isinstance(sums_body, Exception):
                    raise sums_body
                return sums_body
            if url == f'{self.base}/{self.asset}':
                return archive_bytes
            raise AssertionError(f'unexpected url: {url}')

        cli = ['install_meshcraft.py', '--only', 'hullyeah', '--dest', str(self.dest), '--no-path', *extra]
        with patch.object(sys, 'argv', cli), patch.object(mesh_installer, 'fetch', side_effect=fake_fetch), \
                patch.object(mesh_installer.platform, 'system', return_value='Windows'), \
                patch.object(mesh_installer.platform, 'machine', return_value='AMD64'), \
                patch.object(mesh_installer.subprocess, 'run', return_value=subprocess.CompletedProcess(
                    ['mock'], 0, stdout='hullyeah 0.4.0\n', stderr='')), \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            try:
                mesh_installer.main()
            except SystemExit as exc:
                return exc.code, calls
        return 0, calls

    def test_meshcraft_installer_verifies_sha256_and_ignores_mcp_binary(self):
        import hashlib
        blob = self.archive()
        digest = hashlib.sha256(blob).hexdigest()
        sums = f'{digest}  {self.asset}\n'.encode('utf-8')
        rc, calls = self.run_mesh_install(sums, blob)
        self.assertEqual(rc, 0)
        self.assertEqual(calls, [f'{self.base}/SHA256SUMS-native.txt', f'{self.base}/{self.asset}'])
        installed = self.dest / 'hullyeah.exe'
        self.assertEqual(installed.read_bytes(), b'real-cli-binary')
        self.assertFalse((self.dest / 'hullyeah-mcp.exe').exists())

    def test_meshcraft_installer_never_ignores_checksum_mismatch(self):
        blob = self.archive()
        bad_sums = f'{"0" * 64}  {self.asset}\n'.encode('utf-8')
        rc, _ = self.run_mesh_install(bad_sums, blob, extra=('--allow-unverified',))
        self.assertIn('mismatched SHA-256', str(rc))
        self.assertFalse(self.dest.exists())

    def test_meshcraft_installer_stops_on_missing_checksums_unless_opted_out(self):
        blob = self.archive()
        rc, _ = self.run_mesh_install(OSError('offline'), blob)
        self.assertIn('could not download', str(rc))
        self.assertFalse(self.dest.exists())
        rc, _ = self.run_mesh_install(OSError('offline'), blob, extra=('--allow-unverified',))
        self.assertEqual(rc, 0)
        self.assertTrue((self.dest / 'hullyeah.exe').is_file())


if __name__ == '__main__':
    unittest.main()
