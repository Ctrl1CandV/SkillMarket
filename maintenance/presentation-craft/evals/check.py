"""Portable behavior checks. Synthetic package/artifact fixtures are not visual reviews."""
import copy
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import unittest
import warnings
from xml.etree import ElementTree as ET
import zipfile

sys.dont_write_bytecode = True
# In dev: maintenance/presentation-craft/evals/check.py -> repository root.
SCRIPTS = Path(sys.argv.pop(1)).resolve() if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else Path(__file__).resolve().parents[3] / 'presentation-craft' / 'scripts'
sys.path.insert(0, str(SCRIPTS))
from animate_pptx import animate, inventory
from audit_pptx import audit, NS, sha256
from build_chart_gallery import trend_axis
from finalize import finalize
from render_pptx import text_flags


def package_parts():
    p, a, r = NS['p'], NS['a'], NS['r']
    slide = f'''<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}" xmlns:q="urn:fixture" q:keep="yes">
<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>
<p:sp><p:nvSpPr><p:cNvPr id="2" name="first"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="1828800" cy="914400"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:t>First evidence</a:t></a:r></a:p></p:txBody></p:sp>
<p:pic><p:nvPicPr><p:cNvPr id="3" name="image"/></p:nvPicPr><p:blipFill><a:blip r:embed="image"/></p:blipFill><p:spPr><a:xfrm><a:off x="914400" y="2743200"/><a:ext cx="1828800" cy="914400"/></a:xfrm></p:spPr></p:pic>
<p:sp><p:nvSpPr><p:cNvPr id="4" name="second"/></p:nvSpPr><p:spPr/><p:txBody><a:p><a:r><a:t>Next explanation</a:t></a:r></a:p></p:txBody></p:sp>
</p:spTree></p:cSld><p:extLst><p:ext uri="urn:fixture"><q:payload>preserve me</q:payload></p:ext></p:extLst></p:sld>'''.encode()
    rel_ns = 'http://schemas.openxmlformats.org/package/2006/relationships'
    return {
        'ppt/presentation.xml': f'<p:presentation xmlns:p="{p}" xmlns:r="{r}"><p:sldIdLst><p:sldId id="256" r:id="b"/><p:sldId id="257" r:id="a"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>'.encode(),
        'ppt/_rels/presentation.xml.rels': f'<Relationships xmlns="{rel_ns}"><Relationship Id="b" Target="slides/slide2.xml"/><Relationship Id="a" Target="slides/slide1.xml"/></Relationships>'.encode(),
        'ppt/slides/slide1.xml': slide,
        'ppt/slides/slide2.xml': slide,
        'ppt/slides/_rels/slide2.xml.rels': f'<Relationships xmlns="{rel_ns}"><Relationship Id="image" Target="../media/image.png"/><Relationship Id="notes" Type="{r}/notesSlide" Target="../notesSlides/notes1.xml"/></Relationships>'.encode(),
        'ppt/slides/_rels/slide1.xml.rels': f'<Relationships xmlns="{rel_ns}"><Relationship Id="image" Target="../media/image.png"/></Relationships>'.encode(),
        'ppt/media/image.png': b'synthetic image bytes; not a renderable PNG',
        'ppt/notesSlides/notes1.xml': f'<p:notes xmlns:p="{p}" xmlns:a="{a}"><a:t>notes-sentinel</a:t></p:notes>'.encode(),
        'ppt/charts/chart1.xml': b'untargeted chart sentinel'
    }


class GalleryChecks(unittest.TestCase):
    def test_trend_axis_uses_both_series_with_rounded_padding(self):
        self.assertEqual(trend_axis([52, 76], [52, 82]), (50, 90, 10))
        self.assertEqual(trend_axis([72, 72], [72]), (71, 73, 1))
        low, high, step = trend_axis([76, 81], [42, 75])
        self.assertLess(low, 42)
        self.assertGreater(high, 81)
        self.assertEqual(low % step, 0)
        self.assertEqual(high % step, 0)

    def test_builders_help_and_missing_dependencies_without_site_packages(self):
        for name, packages in (('style', 'python-pptx'), ('chart', 'python-pptx matplotlib numpy')):
            with self.subTest(builder=name), tempfile.TemporaryDirectory(dir=Path.cwd()) as directory:
                command = [sys.executable, '-S', str(SCRIPTS / f'build_{name}_gallery.py')]
                help_result = subprocess.run([*command, '--help'], capture_output=True, text=True)
                self.assertEqual(help_result.returncode, 0, help_result.stderr)
                self.assertIn('--output', help_result.stdout)
                self.assertFalse(help_result.stderr)
                output = Path(directory) / 'missing.pptx'
                missing = subprocess.run([*command, '--output', str(output)], capture_output=True, text=True)
                self.assertEqual(missing.returncode, 1, missing.stderr)
                self.assertEqual(len(missing.stderr.splitlines()), 1, missing.stderr)
                self.assertIn('task environment', missing.stderr)
                self.assertIn(f'python -m pip install {packages}', missing.stderr)
                self.assertFalse(output.exists())

    def test_doctor_reports_plotting_modules(self):
        command = [sys.executable, '-S', str(SCRIPTS / 'doctor.py')]
        status = json.loads(subprocess.check_output(command, text=True, encoding='utf-8'))
        for name in ('matplotlib', 'numpy'):
            self.assertIs(status['python_modules'][name], False)

    def test_gallery_assets_use_shared_type_and_clear_the_title_warning(self):
        assets = SCRIPTS.parent / 'assets'
        themes = json.loads((assets / 'themes.json').read_text(encoding='utf-8'))['themes']
        self.assertEqual(len(themes), 12)
        self.assertTrue(all(t['fonts'] == themes[0]['fonts'] for t in themes))
        self.assertTrue(all(t['sizes'] == {'title': 36, 'body': 18, 'caption': 14, 'source': 11}
                            for t in themes))
        for name, count in (('style', 24), ('chart', 8)):
            report = audit(assets / f'{name}-gallery.pptx', expected_slides=count)
            self.assertTrue(report['structural_pass'], report['findings'])
            self.assertNotIn('title_scale_weak', {item['code'] for item in report['findings']})

    def test_chart_asset_uses_actual_data_range_but_columns_start_at_zero(self):
        c = {'c': 'http://schemas.openxmlformats.org/drawingml/2006/chart'}
        with zipfile.ZipFile(SCRIPTS.parent / 'assets' / 'chart-gallery.pptx') as deck:
            trend = ET.fromstring(deck.read('ppt/charts/chart1.xml'))
            columns = ET.fromstring(deck.read('ppt/charts/chart2.xml'))
        series = [[float(v.text) for v in ser.findall('./c:val//c:pt/c:v', c)]
                  for ser in trend.findall('.//c:lineChart/c:ser', c)]
        axis = trend.find('.//c:valAx', c)
        actual = tuple(float(axis.find(tag, c).get('val'))
                       for tag in ('c:scaling/c:min', 'c:scaling/c:max', 'c:majorUnit'))
        self.assertEqual(actual, trend_axis(*series))
        self.assertEqual(float(columns.find('.//c:valAx/c:scaling/c:min', c).get('val')), 0)


class BehaviorChecks(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='presentation-craft-check-', dir=Path.cwd())
        self.work = Path(self.temp.name)
        self.deck = self.work / 'fixture.pptx'
        self.parts = package_parts()
        self.write_package(self.deck)
        self.plan = {'slides': [{'page': 1, 'steps': [[2, 3], [4]], 'effect': 'fade', 'duration_ms': 300}]}

    def tearDown(self):
        self.temp.cleanup()

    def write_package(self, target, parts=None):
        with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_STORED) as package:
            for name, data in (parts or self.parts).items():
                package.writestr(name, data)

    def evidence(self, deck=None):
        deck = deck or self.deck
        report = audit(deck, expected_slides=2)
        self.assertTrue(report['structural_pass'], report['findings'])
        digest = sha256(deck)
        render = {'deck_sha256': digest, 'pdf': {'file': 'export.pdf'}, 'pages': [{'page': i, 'file': f'slide-{i}.png'} for i in (1, 2)]}
        for item in [render['pdf']] + render['pages']:
            path = self.work / item['file']
            path.write_bytes(b'synthetic artifact bytes for continuity tests only')
            item['sha256'] = sha256(path)
        review = {'deck_sha256': digest, 'content_review': {'status': 'pass', 'summary': 'Synthetic test record; no real content reviewed'}, 'pages': [{'page': i, 'status': 'pass', 'summary': 'Synthetic test record; no slide viewed'} for i in (1, 2)]}
        paths = [self.work / (name + '.json') for name in ('audit', 'render', 'review')]
        return deck, paths, [report, render, review]

    def finish(self, evidence):
        deck, paths, records = evidence
        for path, record in zip(paths, records):
            path.write_text(json.dumps(record), encoding='utf-8')
        return finalize(deck, *paths)

    def test_reveal_uses_presentation_order_and_preserves_other_bytes(self):
        original_hash = sha256(self.deck)
        output = self.work / 'moving.pptx'
        animate(self.deck, output, self.plan)
        self.assertEqual(sha256(self.deck), original_hash)
        with zipfile.ZipFile(output) as package:
            changed = [name for name, data in self.parts.items() if package.read(name) != data]
            self.assertEqual(changed, ['ppt/slides/slide2.xml'])
            xml = package.read(changed[0])
            root = ET.fromstring(xml)
            self.assertEqual(xml[:xml.index(b'<p:timing')], self.parts[changed[0]][:self.parts[changed[0]].index(b'<p:extLst>')])
            self.assertTrue(xml.endswith(self.parts[changed[0]][self.parts[changed[0]].index(b'<p:extLst>'):]))
            self.assertLess(list(root).index(root.find('p:timing', NS)), list(root).index(root.find('p:extLst', NS)))
        result = audit(output)
        self.assertTrue(result['structural_pass'])
        self.assertEqual([p['animation']['click_effects'] for p in result['pages']], [2, 0])
        self.assertEqual(result['pages'][0]['animation']['entrance_effects'], 3)
        self.assertEqual([p['part'] for p in result['pages']], ['ppt/slides/slide2.xml', 'ppt/slides/slide1.xml'])
        self.assertEqual([o['id'] for o in inventory(output)['slides'][0]['objects']], [2, 3, 4])

    def test_bad_plans_never_create_output(self):
        variants = [None, {'slides': []}, {'slides': [{'page': True, 'steps': [[2]]}]}, {'slides': [{'page': 3, 'steps': [[2]]}]}, {'slides': [{'page': 1, 'steps': [[999]]}]}, {'slides': [{'page': 1, 'steps': [[2], [2]]}]}, {'slides': [{'page': 1, 'steps': [[True]]}]}, {'slides': [{'page': 1, 'steps': [[2]], 'effect': 'fly'}]}, {'slides': [{'page': 1, 'steps': [[2]], 'duration_ms': 0}]}]
        for i, plan in enumerate(variants):
            with self.subTest(plan=plan):
                output = self.work / f'invalid-{i}.pptx'
                with self.assertRaises(ValueError):
                    animate(self.deck, output, plan)
                self.assertFalse(output.exists())

    def test_existing_file_or_timing_is_preserved(self):
        existing = self.work / 'existing.pptx'
        existing.write_bytes(b'preserve user file')
        for output in (existing, self.deck):
            with self.assertRaises(ValueError):
                animate(self.deck, output, self.plan)
        self.assertEqual(existing.read_bytes(), b'preserve user file')
        moving = self.work / 'moving.pptx'
        animate(self.deck, moving, self.plan)
        with self.assertRaises(ValueError):
            animate(moving, self.work / 'again.pptx', self.plan)
        self.assertFalse((self.work / 'again.pptx').exists())

    def test_duplicate_shape_ids_are_rejected(self):
        parts = dict(self.parts)
        parts['ppt/slides/slide2.xml'] = parts['ppt/slides/slide2.xml'].replace(b'id="4"', b'id="2"')
        self.write_package(self.deck, parts)
        with self.assertRaisesRegex(ValueError, 'duplicate object IDs'):
            animate(self.deck, self.work / 'moving.pptx', self.plan)
        self.assertFalse((self.work / 'moving.pptx').exists())

    def test_caption_sized_body_text_is_warned_and_scaled_to_canvas(self):
        def deck_with(size, canvas='12192000'):
            parts = copy.deepcopy(self.parts)
            run = (f'<a:r><a:rPr sz="4000"/><a:t>Main title</a:t></a:r><a:r><a:rPr sz="{size}"/><a:t>{"x" * 120}</a:t></a:r>'
                   '<a:r><a:rPr sz="1100"/><a:t>source line</a:t></a:r>')
            for name in ('ppt/slides/slide1.xml', 'ppt/slides/slide2.xml'):
                parts[name] = parts[name].replace(b'<a:r><a:t>First evidence</a:t></a:r>', run.encode())
            parts['ppt/presentation.xml'] = parts['ppt/presentation.xml'].replace(b'cx="12192000"', f'cx="{canvas}"'.encode())
            target = self.work / f'type-{size}-{canvas}.pptx'
            self.write_package(target, parts)
            return audit(target)
        small, normal = deck_with(1300), deck_with(2000)
        self.assertEqual({f['code'] for f in small['findings']}, {'body_type_small'})
        self.assertTrue(small['structural_pass'])
        self.assertEqual(small['type_summary']['pages_below_body_threshold'], [1, 2])
        self.assertEqual(normal['findings'], [])
        # 13 pt on a 10 in wide canvas equals 17.3 pt on the 13.33 in reference canvas.
        self.assertEqual(deck_with(1300, canvas='9144000')['findings'], [])

    def test_title_smaller_than_twice_the_body_is_warned(self):
        def deck_with(title_size, title_y='914400'):
            parts = copy.deepcopy(self.parts)
            run = f'<a:r><a:rPr sz="{title_size}"/><a:t>Main title</a:t></a:r><a:r><a:rPr sz="1600"/><a:t>{"x" * 120}</a:t></a:r>'
            for name in ('ppt/slides/slide1.xml', 'ppt/slides/slide2.xml'):
                parts[name] = parts[name].replace(b'<a:r><a:t>First evidence</a:t></a:r>', run.encode()).replace(
                    b'<a:off x="914400" y="914400"/>', f'<a:off x="914400" y="{title_y}"/>'.encode())
            target = self.work / f'title-{title_size}-{title_y}.pptx'
            self.write_package(target, parts)
            report = audit(target)
            return [f['page'] for f in report['findings'] if f['code'] == 'title_scale_weak'], report['pages'][0]['title_pt']
        self.assertEqual(deck_with(2600), ([1, 2], 26.0))
        self.assertEqual(deck_with(3600), ([], 36.0))
        # Text that starts below the top quarter of the slide is not a title band.
        self.assertEqual(deck_with(2600, title_y='2743200'), ([], None))

    def test_chinese_text_without_east_asian_language_is_warned(self):
        def deck_with(run_props, default=''):
            parts = copy.deepcopy(self.parts)
            run = f'<a:r>{run_props}<a:t>还没走平。</a:t></a:r>'
            for name in ('ppt/slides/slide1.xml', 'ppt/slides/slide2.xml'):
                parts[name] = parts[name].replace(b'<a:r><a:t>First evidence</a:t></a:r>', run.encode())
            if default:
                style = f'<p:defaultTextStyle><a:defPPr><a:defRPr lang="{default}"/></a:defPPr></p:defaultTextStyle>'
                parts['ppt/presentation.xml'] = parts['ppt/presentation.xml'].replace(
                    b'</p:presentation>', style.encode() + b'</p:presentation>').replace(
                    b'<p:presentation ', f'<p:presentation xmlns:a="{NS["a"]}" '.encode())
            target = self.work / f'lang-{len(run_props)}-{default}.pptx'
            self.write_package(target, parts)
            return [f for f in audit(target)['findings'] if f['code'] == 'cjk_lang_unset']
        for untagged in (deck_with(''), deck_with('<a:rPr lang="en-US"/>'), deck_with('', 'en-US')):
            self.assertEqual(len(untagged), 1)
            self.assertIn('[1, 2]', untagged[0]['message'])
        self.assertEqual(deck_with('<a:rPr lang="zh-CN"/>'), [])
        self.assertEqual(deck_with('', 'zh-CN'), [])

    def test_render_text_flags_only_breaks_inside_one_paragraph(self):
        segments = [['15k 到 77.9，还没走平。', 'Dense+CE', 'depth 固定 50，重测端到端延迟', '合并候选', '甲', '，乙']]
        line = lambda text, top: (text, (0, top, 100, top + 20))
        lines = [[line('15k 到 77.9', 0), line('，还没走平。', 22),
                  line('Dense+C', 60), line('E', 82),
                  line('depth 固定 50，重测端到端延', 120), line('迟', 142),
                  line('合并', 180), line('候选', 202),
                  line('甲', 240), line('，乙', 262),           # separate paragraphs: not a wrap
                  line('15k 到', 300), line('77.9，还没走平。', 300)]]  # same baseline: not a wrap
        found = {(f['text'].split(' | ')[1], tuple(f['kinds'])) for f in text_flags(segments, lines)}
        self.assertEqual(found, {('，还没走平。', ('line_start_punct',)),
                                 ('E', ('split_word', 'short_last_line')),
                                 ('迟', ('short_last_line',))})

    def test_duplicate_zip_parts_are_rejected(self):
        with warnings.catch_warnings():
            warnings.simplefilter('ignore', UserWarning)
            with zipfile.ZipFile(self.deck, 'a') as package:
                package.writestr('ppt/media/image.png', b'duplicate')
        self.assertFalse(audit(self.deck)['structural_pass'])
        with self.assertRaisesRegex(ValueError, 'duplicate ZIP'):
            animate(self.deck, self.work / 'moving.pptx', self.plan)
        self.assertFalse((self.work / 'moving.pptx').exists())

    def test_crc_damage_in_untargeted_part_is_rejected_before_writing(self):
        raw = bytearray(self.deck.read_bytes())
        with zipfile.ZipFile(self.deck) as package:
            info = package.getinfo('ppt/notesSlides/notes1.xml')
            name_size, extra_size = struct.unpack_from('<HH', raw, info.header_offset + 26)
            payload = info.header_offset + 30 + name_size + extra_size
            raw[payload + 5] ^= 1
        self.deck.write_bytes(raw)
        self.assertFalse(audit(self.deck)['structural_pass'])
        with self.assertRaisesRegex(ValueError, 'corrupt ZIP'):
            animate(self.deck, self.work / 'moving.pptx', self.plan)
        self.assertFalse((self.work / 'moving.pptx').exists())

    def test_evidence_continuity_accepts_current_and_rejects_changed_input(self):
        evidence = self.evidence()
        self.assertTrue(self.finish(evidence)['complete'])
        self.deck.write_bytes(self.deck.read_bytes() + b'changed after review')
        self.assertFalse(self.finish(evidence)['complete'])

    def test_legacy_or_null_animation_metadata_cannot_skip_playback_gate(self):
        for value in ('missing', None):
            evidence = self.evidence()
            if value == 'missing':
                del evidence[2][0]['pages'][0]['animation']
            else:
                evidence[2][0]['pages'][0]['animation'] = value
            result = self.finish(evidence)
            self.assertFalse(result['complete'])
            self.assertTrue(any('animation metadata' in f for f in result['failures']))

    def test_boolean_page_missing_duplicate_and_failed_reviews_are_rejected(self):
        original = self.evidence()
        for mode in ('boolean', 'missing', 'duplicate', 'failed'):
            evidence = copy.deepcopy(original)
            pages = evidence[2][2]['pages']
            if mode == 'boolean':
                pages[0]['page'] = True
            elif mode == 'missing':
                pages.pop()
            elif mode == 'duplicate':
                pages.append(copy.deepcopy(pages[0]))
            else:
                pages[0]['status'] = 'needs_fix'
            self.assertFalse(self.finish(evidence)['complete'], mode)

    def test_malformed_records_fail_with_clear_errors(self):
        for record, key, value in ((0, None, []), (0, 'findings', [None]), (1, 'pages', {}), (2, 'pages', [None]), (2, 'content_review', None)):
            evidence = self.evidence()
            if key is None:
                evidence[2][record] = value
            else:
                evidence[2][record][key] = value
            with self.assertRaisesRegex(ValueError, 'must be'):
                self.finish(evidence)

    def test_changed_missing_or_escaping_render_artifact_is_rejected(self):
        for mode in ('changed', 'missing', 'escape'):
            evidence = self.evidence()
            if mode == 'changed':
                (self.work / 'slide-1.png').write_bytes(b'changed')
            elif mode == 'missing':
                (self.work / 'slide-1.png').unlink()
            else:
                evidence[2][1]['pages'][0]['file'] = '../slide-1.png'
            self.assertFalse(self.finish(evidence)['complete'], mode)

    def test_animation_needs_slideshow_record_with_integer_page_coverage(self):
        moving = self.work / 'moving.pptx'
        animate(self.deck, moving, self.plan)
        evidence = self.evidence(moving)
        self.assertFalse(self.finish(evidence)['complete'])
        playback = {'status': 'pass', 'method': 'player_import', 'player': 'synthetic fixture', 'pages': [1], 'summary': 'Synthetic coverage test only; no real slideshow played'}
        evidence[2][2]['animation_review'] = playback
        self.assertFalse(self.finish(evidence)['complete'])
        playback['method'] = 'slideshow'
        playback['pages'] = [True]
        self.assertFalse(self.finish(evidence)['complete'])
        playback['pages'] = [1]
        self.assertTrue(self.finish(evidence)['complete'])

    def test_renderer_refuses_nonempty_directory_without_touching_it(self):
        output = self.work / 'render'
        output.mkdir()
        marker = output / 'user.txt'
        marker.write_text('preserve me', encoding='utf-8')
        result = subprocess.run([sys.executable, str(SCRIPTS / 'render_pptx.py'), str(self.deck), '--out-dir', str(output)], capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('not empty', result.stderr)
        self.assertEqual(marker.read_text(encoding='utf-8'), 'preserve me')


if __name__ == '__main__':
    unittest.main(verbosity=2)
