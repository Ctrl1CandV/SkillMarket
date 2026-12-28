"""Portable behavior and regression checks for presentation-craft 2.0.

Zero third-party packages required. Synthetic fixtures test script logic and
contracts only; they never replace inspecting real rendered slides or playback.
"""
import copy
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import tempfile
import unittest
import warnings
from xml.etree import ElementTree as ET
import zipfile

sys.dont_write_bytecode = True
SCRIPTS = Path(sys.argv.pop(1)).resolve() if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else Path(__file__).resolve().parents[3] / 'presentation-craft' / 'scripts'
SKILL_ROOT = SCRIPTS.parent
sys.path.insert(0, str(SCRIPTS))

from animate_pptx import animate, inventory
from audit_pptx import audit, NS, sha256
from brief import read_brief
from draw_direction import parse_directions
from finalize import finalize
from inspect_template import inspect_template
from omml import build_alt_content, can_convert, fallback_unicode
from ooxml_post import polish_pptx
from render_pptx import edge_overflow_flags, parse_pdftotext_bbox_xml, text_flags
import slidekit


VALID_BRIEF = """# 汇报简报：多跳 RAG 查询改写两周进展

场景：progress
命题：把查询改写前移到检索之前，在两跳集上能稳定提升召回，但在三跳集上无法命中隐含桥接实体。
听众与场合：课题组导师与 12 名研究生，10 分钟现场投影汇报，需拍板是否转向迭代改写与延迟上限。
核心对象：检索前后数据流图（蓝标改写、灰标固定重排）、三数据集主结果三线表、MuSiQue 60 条错例归因条形图。
关键取舍：同屏对比三数据集与单页可读性互相牵制；先保三数据集同屏对齐比方向，把 MuSiQue 波动拆到下一页专项证明；若表列超过 7 列则拆分。
不做：不做每页三卡片；不把 MuSiQue 的 +1.1 包装成稳定提升；不用空白谢谢页结尾。
代表双页：P01（stage 破题封面）+ P04（evidence 主结果三线表）。

页面清单：
- P01 | stage | 查询改写前移在两跳有效、三跳失灵，代价 3.4 倍延迟 | 本轮 3 seeds 汇总 | 同重排深度 50
- P02 | diagram | 只改动检索前子查询合并，冻结下游重排与生成 | 本轮系统结构 | 同语料同模型
- P03 | evidence | HotpotQA/2Wiki 稳涨 4.5–5.2 pp，MuSiQue 落入波动 | data/main_results.csv | n_seeds=3, mean (SD)
- P04 | decide | 三项待决验证与判别信号，请先定延迟预算 | 本轮错例与延迟诊断 | 无预估上线时间
"""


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
    ct_ns = 'http://schemas.openxmlformats.org/package/2006/content-types'
    return {
        '[Content_Types].xml': f'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="{ct_ns}"><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/></Types>'.encode(),
        'ppt/presentation.xml': f'<p:presentation xmlns:p="{p}" xmlns:r="{r}"><p:sldIdLst><p:sldId id="256" r:id="b"/><p:sldId id="257" r:id="a"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>'.encode(),
        'ppt/_rels/presentation.xml.rels': f'<Relationships xmlns="{rel_ns}"><Relationship Id="b" Target="slides/slide2.xml"/><Relationship Id="a" Target="slides/slide1.xml"/></Relationships>'.encode(),
        'ppt/slides/slide1.xml': slide,
        'ppt/slides/slide2.xml': slide,
        'ppt/slides/_rels/slide2.xml.rels': f'<Relationships xmlns="{rel_ns}"><Relationship Id="image" Target="../media/image.png"/><Relationship Id="notes" Type="{r}/notesSlide" Target="../notesSlides/notes1.xml"/></Relationships>'.encode(),
        'ppt/slides/_rels/slide1.xml.rels': f'<Relationships xmlns="{rel_ns}"><Relationship Id="image" Target="../media/image.png"/></Relationships>'.encode(),
        'ppt/media/image.png': b'synthetic image bytes; not a renderable PNG',
        'ppt/notesSlides/notes1.xml': f'<p:notes xmlns:p="{p}" xmlns:a="{a}"><a:t>notes-sentinel</a:t></p:notes>'.encode(),
        'ppt/charts/chart1.xml': b'untargeted chart sentinel',
    }


class SkillIntegrityChecks(unittest.TestCase):
    def test_no_broken_relative_markdown_links(self):
        md_files = list(SKILL_ROOT.rglob('*.md'))
        self.assertGreaterEqual(len(md_files), 6)
        link_re = re.compile(r'\[[^\]]+\]\(([^)]+)\)')
        for md in md_files:
            content = md.read_text(encoding='utf-8')
            for target in link_re.findall(content):
                if target.startswith(('http://', 'https://', 'mailto:', '#')):
                    continue
                rel = target.split('#', 1)[0]
                if not rel:
                    continue
                resolved = (md.parent / rel).resolve()
                self.assertTrue(resolved.exists(), f'Broken link {target} in {md}')

    def test_no_hardcoded_machine_paths_in_skill(self):
        banned = re.compile(r'(C:\\Users\\|D:\\Program|C:/Users/|/Users/[A-Za-z])')
        for path in SKILL_ROOT.rglob('*'):
            if not path.is_file() or '__pycache__' in path.parts or path.suffix.lower() in ('.png', '.jpg', '.pptx', '.pyc'):
                continue
            text = path.read_text(encoding='utf-8', errors='ignore')
            self.assertIsNone(banned.search(text), f'Hardcoded machine path found in {path}')

    def test_no_pycache_or_bytecode_in_skill(self):
        stray = [p for p in SKILL_ROOT.rglob('*') if p.name == '__pycache__' or p.suffix.lower() == '.pyc']
        self.assertEqual(stray, [], f'Stray bytecode artifacts found inside skill directory: {stray}')

    def test_doctor_reports_expected_fields_without_site_packages(self):
        status = json.loads(subprocess.check_output([sys.executable, '-B', '-S', str(SCRIPTS / 'doctor.py')], text=True, encoding='utf-8'))
        for key in ('python', 'python_modules', 'fonts', 'html_to_pptx_ready', 'recommended_route'):
            self.assertIn(key, status)
        for mod in ('matplotlib', 'numpy', 'pptx'):
            self.assertIs(status['python_modules'][mod], False)

    def test_doctor_handles_chinese_cwd_and_pc_node_modules_without_pythonutf8(self):
        # P1-1 regression: Node emits UTF-8 JSON with Chinese paths even when PYTHONUTF8/PYTHONIOENCODING are unset
        with tempfile.TemporaryDirectory(prefix='开题答辩_') as cn_dir:
            pkg_dir = Path(cn_dir) / 'node_modules' / 'pptxgenjs'
            pkg_dir.mkdir(parents=True)
            (pkg_dir / 'package.json').write_text('{"name":"pptxgenjs","main":"index.js"}', encoding='utf-8')
            (pkg_dir / 'index.js').write_text('module.exports = {};', encoding='utf-8')
            clean_env = {k: v for k, v in os.environ.items() if k.upper() not in ('PYTHONUTF8', 'PYTHONIOENCODING')}
            clean_env['PC_NODE_MODULES'] = cn_dir
            res = subprocess.run(
                [sys.executable, '-B', '-S', str(SCRIPTS / 'doctor.py')],
                cwd=cn_dir, capture_output=True, env=clean_env,
            )
            self.assertEqual(res.returncode, 0, res.stderr.decode('utf-8', 'replace'))
            info = json.loads(res.stdout.decode('utf-8'))
            self.assertIn('node_modules', info)
            if info.get('node'):
                self.assertTrue(info['node_modules'].get('pptxgenjs'))


class BriefAndDirectionGateChecks(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='pc-gate-')
        self.work = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def test_brief_accepts_complete_and_multiline_and_rejects_cliche_or_empty_critique(self):
        ok = self.work / 'good.md'
        ok.write_text(VALID_BRIEF, encoding='utf-8')
        info = read_brief(ok)
        self.assertTrue(info['valid'], info['problems'])
        self.assertEqual(info['scene'], 'progress')
        self.assertEqual(info['valid_slide_count'], 4)

        multiline = self.work / 'multi.md'
        multiline.write_text(VALID_BRIEF.replace(
            '不做：不做每页三卡片；不把 MuSiQue 的 +1.1 包装成稳定提升；不用空白谢谢页结尾。',
            '不做：\n- 不做每页三卡片\n- 不把 MuSiQue 的 +1.1 包装成稳定提升\n- 不用空白谢谢页结尾'
        ) + '\n批评：\n\n重做：\n- 重做 P03 三线表并拆出失败归因\n', encoding='utf-8')
        m_info = read_brief(multiline)
        self.assertTrue(m_info['valid'], m_info['problems'])
        self.assertIn('不用空白谢谢页结尾', m_info['anti_goals'])
        self.assertFalse(m_info['has_critique'])
        self.assertTrue(m_info['has_redo'])

        # Bold markdown keys matching both "- **场景**：..." and "- **场景：** ..." (colon inside bold!)
        bold_md = self.work / 'bold.md'
        bold_md.write_text(
            re.sub(r'^(场景|命题|听众与场合|核心对象|关键取舍|不做|代表双页)：', r'- **\1：** ', VALID_BRIEF, flags=re.MULTILINE).replace(
                '- **不做：** 不做每页三卡片；不把 MuSiQue 的 +1.1 包装成稳定提升；不用空白谢谢页结尾。',
                '- **不做：**\n  - 版式禁忌：不做每页三卡片\n  - 结论禁忌：不把 MuSiQue +1.1 包装成稳定提升'
            ),
            encoding='utf-8',
        )
        b_info = read_brief(bold_md)
        self.assertTrue(b_info['valid'], b_info['problems'])
        self.assertEqual(b_info['scene'], 'progress')
        self.assertFalse(b_info['thesis'].startswith('*'), repr(b_info['thesis']))
        self.assertFalse(b_info['anti_goals'].startswith('*'), repr(b_info['anti_goals']))
        self.assertIn('结论禁忌', b_info['anti_goals'])

        cliche = self.work / 'cliche.md'
        cliche.write_text(VALID_BRIEF.replace(
            '把查询改写前移到检索之前，在两跳集上能稳定提升召回，但在三跳集上无法命中隐含桥接实体。',
            '让这份科研汇报清晰、严谨、专业、逻辑清楚、结构清晰、美观大方。'
        ), encoding='utf-8')
        bad = read_brief(cliche)
        self.assertFalse(bad['valid'])
        self.assertTrue(any('空泛形容词' in p for p in bad['problems']))

    def test_draw_direction_enforces_pilot_a_filters_scene_unfit_hues_and_no_repeat(self):
        brief = self.work / 'deck-brief.md'
        brief.write_text(VALID_BRIEF, encoding='utf-8')
        # Without pilot-a, refuses with exit 2
        res = subprocess.run([sys.executable, '-B', str(SCRIPTS / 'draw_direction.py'), str(brief)], capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(res.returncode, 2)
        self.assertIn('Pilot-A', res.stderr)

        # Create non-trivial pilot-a.html
        pilot_a = self.work / 'pilot-a.html'
        pilot_a.write_text('<!doctype html><section class="slide">' + ('x' * 600) + '</section>', encoding='utf-8')
        res1 = subprocess.run([sys.executable, '-B', str(SCRIPTS / 'draw_direction.py'), str(brief), '--seed', '7'], capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(res1.returncode, 0, res1.stderr)
        self.assertIn('抽中方向牌 B', res1.stdout)
        self.assertIn('--out-dir', res1.stdout)
        drawn1 = read_brief(brief)['drawn']
        self.assertEqual(len(drawn1), 1)
        # Card 08 is marked 不抽给：progress, must never be drawn for progress
        self.assertNotEqual(drawn1[0], '08')
        # Second draw must not repeat first card
        res2 = subprocess.run([sys.executable, '-B', str(SCRIPTS / 'draw_direction.py'), str(brief), '--seed', '7'], capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(res2.returncode, 0, res2.stderr)
        drawn2 = read_brief(brief)['drawn']
        self.assertEqual(len(drawn2), 2)
        self.assertNotEqual(drawn2[0], drawn2[1])

        # Card 04 marks 不配主色：炭墨单色、深靛 — verify parsing and filtering across seeds
        cards, _ = parse_directions((SKILL_ROOT / 'references' / 'directions.md').read_text(encoding='utf-8'))
        c04 = next(c for c in cards if c['id'] == '04')
        self.assertIn('炭墨单色', c04['unfit_hues'])
        self.assertIn('深靛', c04['unfit_hues'])
        exclude_others = ','.join(c['id'] for c in cards if c['id'] != '04')
        for seed in range(25):
            b2 = self.work / f'b04-{seed}.md'
            b2.write_text(VALID_BRIEF.replace('场景：progress', '场景：talk'), encoding='utf-8')
            r = subprocess.run([sys.executable, '-B', str(SCRIPTS / 'draw_direction.py'), str(b2),
                                '--own', str(pilot_a), '--exclude', exclude_others, '--seed', str(seed)],
                               capture_output=True, text=True, encoding='utf-8')
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertNotIn('（炭墨单色）', b2.read_text(encoding='utf-8'))
            self.assertNotIn('（深靛）', b2.read_text(encoding='utf-8'))


class OmmlAndOoxmlPostChecks(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='pc-post-')
        self.work = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def test_omml_converts_academic_formulas_spacing_symbols_and_scripts(self):
        ok, _ = can_convert(r'\pi = \arg\max_{d \in \mathcal{C}_K(q)} \frac{s_\theta(q, d)}{\sqrt{|d|}}')
        self.assertTrue(ok)
        el = build_alt_content(r'\pi = \arg\max_{d \in \mathcal{C}_K(q)} \|x^\prime\|_2^2, \text{ if } x_12 > 0')
        xml = ET.tostring(el, encoding='unicode')
        self.assertIn('AlternateContent', xml)
        self.assertIn('oMathPara', xml)
        self.assertIn('Fallback', xml)
        # Calligraphic C, norm, prime, merged arg max, preserved spaces inside \text
        self.assertIn('𝒞', xml)
        self.assertIn('‖', xml)
        self.assertIn('′', xml)
        self.assertIn('arg\u2009max', xml)
        self.assertIn('space="preserve"> if <', xml)
        # Verify OMML m:val attributes are namespace-qualified (ECMA-376 §22.1) so PowerPoint honors upright Roman
        m_ns = 'http://schemas.openxmlformats.org/officeDocument/2006/math'
        sty_vals = [n.get(f'{{{m_ns}}}val') for n in el.iter(f'{{{m_ns}}}sty')]
        self.assertIn('p', sty_vals)
        self.assertFalse(any(n.get('val') is not None for n in el.iter(f'{{{m_ns}}}sty')))
        # Math operators/numbers must NOT use <m:nor/> (only \text uses <m:nor/>)
        nor_texts = []
        for r_node in el.iter(f'{{{m_ns}}}r'):
            rpr = r_node.find(f'{{{m_ns}}}rPr')
            t_node = r_node.find(f'{{{m_ns}}}t')
            if rpr is not None and rpr.find(f'{{{m_ns}}}nor') is not None and t_node is not None:
                nor_texts.append(t_node.text)
        self.assertEqual(nor_texts, [' if '])
        # Unbraced x_12 binds only '1' to subscript, leaving '2' outside
        sub_nodes = list(el.iter(f'{{{m_ns}}}sSub'))
        sub_texts = [''.join(t.text or '' for t in n.findall(f'.//{{{m_ns}}}sub//{{{m_ns}}}t')) for n in sub_nodes]
        self.assertIn('1', sub_texts)
        self.assertNotIn('12', sub_texts)

        mat_ok, _ = can_convert(r'A = \begin{pmatrix} a & b \\ c & d \end{pmatrix}')
        self.assertTrue(mat_ok)

        bad_ok, reason = can_convert(r'\begin{aligned} a &= b \\ c &= d \end{aligned}')
        self.assertFalse(bad_ok)
        self.assertIn('Complex', reason)

        # Bold/upright Greek commands (\bm, \boldsymbol, \mathbf, \mathrm) must resolve symbols, never literal \theta
        bm_el = build_alt_content(r"\bm{\theta} + \boldsymbol{\alpha} + \mathbf{\Sigma} + \mathrm{\beta} + x'_1")
        bm_xml = ET.tostring(bm_el, encoding='unicode')
        self.assertNotIn('\\theta', bm_xml)
        self.assertNotIn('\\alpha', bm_xml)
        self.assertNotIn('\\Sigma', bm_xml)
        self.assertNotIn('\\beta', bm_xml)
        for ch in ('θ', 'α', 'Σ', 'β', '′'):
            self.assertIn(ch, bm_xml)
        fb = fallback_unicode(r'\bm{\theta} + \boldsymbol{\alpha} + \mathbf{\Sigma}')
        self.assertNotIn('\\bm', fb)
        self.assertNotIn('\\boldsymbol', fb)
        self.assertIn('θ', fb)
        # x'_1 must attach prime + subscript 1 to x as <m:sSubSup>
        self.assertIsNotNone(bm_el.find(f'.//{{{m_ns}}}sSubSup'))

        # P0-1 regression: multi-char \mathrm{CE}, \frac{\mathrm{TP}}{\mathrm{TP}+\mathrm{FP}}, {x+y}^2, \mathbf{a+b}
        # must NEVER emit nested <m:oMath> inside any CT_OMathArg (PowerPoint 16.0 silently drops rest of slide if nested!)
        for expr in (
            r'\mathcal{L}_{\mathrm{CE}} = -\sum_{i=1}^{N} y_i \log \hat{y}_i',
            r'\mathrm{Precision} = \frac{\mathrm{TP}}{\mathrm{TP} + \mathrm{FP}}',
            r'\frac{\mathbf{a + b}}{c} + {x + y}^2 + x_{\mathbf{i + 1}} + \sqrt{\mathrm{Var}(X)}',
            r'f(x) = 1,\ \text{若 } x > 0',
        ):
            alt = build_alt_content(expr)
            omaths = list(alt.iter(f'{{{m_ns}}}oMath'))
            self.assertEqual(len(omaths), 1, f'Nested <m:oMath> found in {expr}')
        # P1-2 & P2-1 regression: CJK inside \text{...} gets lang="zh-CN" and accents/nested braces in fallback_unicode
        cjk_alt = build_alt_content(r'f(x) = 1,\ \text{若 } x > 0')
        for r_node in cjk_alt.iter(f'{{{NS["a"]}}}rPr'):
            pass
        fb_rpr = cjk_alt.find(f'.//{{{NS["a"]}}}r/{{{NS["a"]}}}rPr')
        self.assertEqual(fb_rpr.get('lang'), 'zh-CN')
        fb_acc = fallback_unicode(r'\bm{\hat{\theta}} + \bar{y}')
        self.assertNotIn('\\hat', fb_acc)
        self.assertNotIn('\\bar', fb_acc)
        self.assertNotIn('\\bm', fb_acc)
        self.assertIn('θ', fb_acc)

        # CLI "--" separator regression (P1-2): unary minus and "-h(...)" must never be parsed as argparse flags
        r_neg = subprocess.run([sys.executable, '-B', str(SCRIPTS / 'omml.py'), '--size', '20', '--color', '17202A', '--', r'-\log(p)'],
                               capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(r_neg.returncode, 0, r_neg.stderr)
        self.assertTrue(json.loads(r_neg.stdout)['ok'])
        r_h = subprocess.run([sys.executable, '-B', str(SCRIPTS / 'omml.py'), '--size', '20', '--color', '17202A', '--', r'-h(x) + \begin{aligned} a &= b \end{aligned}'],
                             capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(r_h.returncode, 1)
        self.assertFalse(json.loads(r_h.stdout)['ok'])
        # Truncated \left / \right and empty formula must raise ValueError cleanly (never IndexError or empty ok:true)
        self.assertFalse(can_convert(r'\left')[0])
        self.assertFalse(can_convert(r'\left( x \right')[0])
        self.assertFalse(can_convert('')[0])
        with self.assertRaises(ValueError):
            build_alt_content('')

        # P1-2 regression: omml.py must emit valid UTF-8 JSON even when PYTHONUTF8/PYTHONIOENCODING are unset
        clean_env = {k: v for k, v in os.environ.items() if k.upper() not in ('PYTHONUTF8', 'PYTHONIOENCODING')}
        r_utf8 = subprocess.run(
            [sys.executable, '-B', str(SCRIPTS / 'omml.py'), '--size', '20', '--color', '17202A', '--',
             r'\pi = \arg\max_{d \in \mathcal{C}_K(q)} \mathbb{E}[x],\ \text{若 } x \in \{a, b\}'],
            capture_output=True, env=clean_env,
        )
        self.assertEqual(r_utf8.returncode, 0, r_utf8.stderr.decode('utf-8', 'replace'))
        parsed_utf8 = json.loads(r_utf8.stdout.decode('utf-8'))
        self.assertTrue(parsed_utf8['ok'])
        self.assertIn('{a, b}', parsed_utf8['fallback'])

    def test_slidekit_equation_unpacks_can_convert_tuple_and_rejects_unsupported_early(self):
        class DummyDeck:
            def __init__(self):
                self._maths = {}
                self._svgs = {}
                self._temp_dir = None

        sb = slidekit.SlideBuilder(DummyDeck(), None, slidekit.Palette(), slidekit.Grid(), slide_no=1)
        recorded = []
        sb.text = lambda *a, **kw: type('Box', (), {'name': 'eq_box_1'})()
        sb.image = lambda path, *a, **kw: recorded.append(path) or type('Pic', (), {'name': 'eq_img_1'})()
        # Supported LaTeX populates deck._maths
        sb.equation(1, 1, 4, 1, r'x^2 + y^2 = 1', fallback_png=False)
        self.assertIn('eq_box_1', sb.deck._maths)
        # Unsupported LaTeX with fallback_png=False MUST raise immediately (not silently enqueue into _maths)
        with self.assertRaises(ValueError):
            sb.equation(1, 1, 4, 1, r'\begin{aligned} a &= b \end{aligned}', fallback_png=False)
        self.assertEqual(len(sb.deck._maths), 1)
        # Adaptive slice label contrast + dynamic Grid footer scaling
        self.assertEqual(slidekit._contrast_text_hex('1D4E89'), 'FFFFFF')
        self.assertEqual(slidekit._contrast_text_hex('F8FAFC'), '16202A')
        g_small = slidekit.Grid(width=10.0, height=5.625)
        self.assertLess(g_small.footer_y, 5.625)
        self.assertGreater(g_small.content_w, 8.0)
        self.assertEqual(len(g_small.span(1, 6)), 2)

    def test_ooxml_post_fixes_cjk_svg_sanitize_colspan_table_step_and_omml(self):
        parts = package_parts()
        p, a, r = NS['p'], NS['a'], NS['r']
        slide = f'''<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}">
<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>
<p:sp><p:nvSpPr><p:cNvPr id="10" name="PC_STEP::1::math_1"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="3657600" cy="914400"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr lang="en-US" sz="2000"/><a:t>中文公式说明</a:t></a:r></a:p></p:txBody></p:sp>
<p:pic><p:nvPicPr><p:cNvPr id="11" name="PC_STEP::2::svg_1"/></p:nvPicPr><p:blipFill><a:blip r:embed="image"/></p:blipFill><p:spPr><a:xfrm><a:off x="914400" y="2743200"/><a:ext cx="2743200" cy="1828800"/></a:xfrm></p:spPr></p:pic>
<p:sp><p:nvSpPr><p:cNvPr id="12" name="body_cjk"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="5486400" y="914400"/><a:ext cx="3657600" cy="914400"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr lang="en-US" sz="1800"/><a:t>这是一段没有标记语言的中文正文。</a:t></a:r></a:p></p:txBody></p:sp>
<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="13" name="Table 1"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
<p:xfrm><a:off x="914400" y="4572000"/><a:ext cx="5486400" cy="1371600"/></p:xfrm>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl>
<a:tblPr/><a:tblGrid><a:gridCol w="2743200"/><a:gridCol w="2743200"/></a:tblGrid>
<a:tr h="457200">
  <a:tc gridSpan="2"><a:txBody><a:bodyPr/><a:p><a:r><a:t>Merged Header</a:t></a:r></a:p></a:txBody>
    <a:tcPr><a:lnB w="12700"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:lnB><a:solidFill><a:srgbClr val="F3F6FA"/></a:solidFill></a:tcPr></a:tc>
  <a:tc hMerge="1"><a:txBody><a:bodyPr/><a:p/></a:txBody>
    <a:tcPr><a:solidFill><a:srgbClr val="F3F6FA"/></a:solidFill></a:tcPr></a:tc>
</a:tr>
<a:tr h="457200">
  <a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:t>C1</a:t></a:r></a:p></a:txBody><a:tcPr><a:lnT><a:noFill/></a:lnT><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:tcPr></a:tc>
  <a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:t>C2</a:t></a:r></a:p></a:txBody><a:tcPr><a:lnT><a:noFill/></a:lnT><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:tcPr></a:tc>
</a:tr>
</a:tbl></a:graphicData></a:graphic></p:graphicFrame>
</p:spTree></p:cSld></p:sld>'''.encode()
        parts['ppt/slides/slide2.xml'] = slide
        src = self.work / 'raw.pptx'
        with zipfile.ZipFile(src, 'w') as zf:
            for k, v in parts.items():
                zf.writestr(k, v)
        svg_file = self.work / 'diag.svg'
        svg_file.write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><text font-family="Noto Sans SC, Arial">图</text></svg>', encoding='utf-8')
        out = self.work / 'polished.pptx'
        motion_json = self.work / 'motion.json'
        stats = polish_pptx(
            src, out, cjk_font='Noto Sans SC',
            sidecar={
                'svgs': {'PC_STEP::2::svg_1': str(svg_file)},
                'maths': {'PC_STEP::1::math_1': {'latex': r'\mathcal{L}_{\mathrm{CE}} = x^2,\ \text{若 } x > 0', 'size_pt': 22, 'color': '111827'}},
                'graphic_frame_names': {'1': [{'gf_index': 0, 'name': 'PC_STEP::3::table_1'}]},
            },
            motion_out=motion_json, apply_motion=True,
        )
        self.assertEqual(stats['svgs_attached'], 1)
        self.assertEqual(stats['maths_injected'], 1)
        self.assertEqual(stats['animated_slides'], [1])
        self.assertTrue(motion_json.is_file())
        rep = audit(out)
        self.assertTrue(rep['structural_pass'], rep['findings'])
        self.assertNotIn('cjk_lang_unset', {f['code'] for f in rep['findings']})
        # Step 1 (math), Step 2 (svg), Step 3 (table via graphic_frame_names) = 3 click effects!
        self.assertEqual(rep['pages'][0]['animation']['click_effects'], 3)
        with zipfile.ZipFile(out) as zf:
            self.assertIn('ppt/media/pc_vec_001.svg', zf.namelist())
            # SVG variable CJK font sanitized to Microsoft YaHei
            svg_embedded = zf.read('ppt/media/pc_vec_001.svg').decode('utf-8')
            self.assertNotIn('Noto Sans SC', svg_embedded)
            self.assertIn('Microsoft YaHei', svg_embedded)
            self.assertIn(b'image/svg+xml', zf.read('[Content_Types].xml'))
            s_root = ET.fromstring(zf.read('ppt/slides/slide2.xml'))
            self.assertIsNotNone(s_root.find('.//{http://schemas.openxmlformats.org/officeDocument/2006/math}oMathPara'))
            # Verify colspan partner lnB AND row+1 lnT mirroring + XSD child order (ln* before solidFill)
            trs = s_root.findall('.//a:tbl/a:tr', NS)
            partner_tcpr = trs[0].findall('a:tc', NS)[1].find('a:tcPr', NS)
            tags = [ch.tag.rsplit('}', 1)[-1] for ch in partner_tcpr]
            self.assertIn('lnB', tags)
            self.assertLess(tags.index('lnB'), tags.index('solidFill'))
            row2_cells = trs[1].findall('a:tc', NS)
            for tc in row2_cells:
                tcpr = tc.find('a:tcPr', NS)
                lnt = tcpr.find('a:lnT', NS)
                self.assertIsNotNone(lnt.find('a:solidFill', NS))
                t2 = [ch.tag.rsplit('}', 1)[-1] for ch in tcpr]
                self.assertLess(t2.index('lnT'), t2.index('solidFill'))

    def test_ooxml_post_dedupes_pptxgenjs_duplicate_table_id_2_for_animation(self):
        parts = package_parts()
        p, a, r = NS['p'], NS['a'], NS['r']
        tbl_xml = (
            '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="2" name="Table 1"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>'
            '<p:xfrm><a:off x="914400" y="2000000"/><a:ext cx="3657600" cy="914400"/></p:xfrm>'
            '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl>'
            '<a:tblPr/><a:tblGrid><a:gridCol w="3657600"/></a:tblGrid>'
            '<a:tr h="457200"><a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:t>Cell</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc></a:tr>'
            '</a:tbl></a:graphicData></a:graphic></p:graphicFrame>'
        )
        slide = (
            f'<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}">'
            '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>'
            '<p:sp><p:nvSpPr><p:cNvPr id="2" name="PC_STEP::1::text_1"/></p:nvSpPr>'
            '<p:spPr><a:xfrm><a:off x="914400" y="457200"/><a:ext cx="3657600" cy="600000"/></a:xfrm></p:spPr>'
            '<p:txBody><a:p><a:r><a:rPr sz="2000"/><a:t>Heading</a:t></a:r></a:p></p:txBody></p:sp>'
            + tbl_xml + tbl_xml +
            '</p:spTree></p:cSld></p:sld>'
        ).encode()
        parts['ppt/slides/slide2.xml'] = slide
        src = self.work / 'dup_ids.pptx'
        with zipfile.ZipFile(src, 'w') as zf:
            for k, v in parts.items():
                zf.writestr(k, v)
        out = self.work / 'deduped.pptx'
        stats = polish_pptx(
            src, out,
            sidecar={'graphic_frame_names': {'1': [{'gf_index': 0, 'name': 'PC_STEP::2::t1'}, {'gf_index': 1, 'name': 'PC_STEP::3::t2'}]}},
            apply_motion=True,
        )
        self.assertEqual(stats['ids_deduped'], 2)
        self.assertEqual(stats['animated_slides'], [1])
        rep = audit(out)
        self.assertTrue(rep['structural_pass'], rep['findings'])
        self.assertEqual(rep['pages'][0]['animation']['click_effects'], 3)
        with zipfile.ZipFile(out) as zf:
            s_root = ET.fromstring(zf.read('ppt/slides/slide2.xml'))
            ids = [n.get('id') for n in s_root.findall('.//p:cNvPr', NS)]
            self.assertEqual(len(ids), len(set(ids)), f'Duplicate IDs remained: {ids}')

    def test_ooxml_post_inject_math_removes_extra_multiline_placeholder_paragraphs(self):
        # P1-2 regression: multi-line LaTeX (e.g. pmatrix with \n) creates multiple <a:p> placeholder paragraphs;
        # _inject_math must remove all trailing paragraphs so raw LaTeX lines never leak beneath the equation.
        parts = package_parts()
        p, a, r = NS['p'], NS['a'], NS['r']
        slide = (
            f'<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}">'
            '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>'
            '<p:sp><p:nvSpPr><p:cNvPr id="10" name="math_mat"/></p:nvSpPr>'
            '<p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="3657600" cy="1828800"/></a:xfrm></p:spPr>'
            '<p:txBody><a:bodyPr/>'
            '<a:p><a:r><a:t>A = \\begin{pmatrix}</a:t></a:r></a:p>'
            '<a:p><a:r><a:t>a &amp; b \\\\</a:t></a:r></a:p>'
            '<a:p><a:r><a:t>c &amp; d</a:t></a:r></a:p>'
            '<a:p><a:r><a:t>\\end{pmatrix}</a:t></a:r></a:p>'
            '</p:txBody></p:sp>'
            '</p:spTree></p:cSld></p:sld>'
        ).encode()
        parts['ppt/slides/slide2.xml'] = slide
        src = self.work / 'multiline_math.pptx'
        with zipfile.ZipFile(src, 'w') as zf:
            for k, v in parts.items():
                zf.writestr(k, v)
        out = self.work / 'multiline_math_out.pptx'
        latex = 'A = \\begin{pmatrix}\na & b \\\\\nc & d\n\\end{pmatrix}'
        stats = polish_pptx(src, out, sidecar={'maths': {'math_mat': {'latex': latex, 'size_pt': 20, 'color': '111827'}}})
        self.assertEqual(stats['maths_injected'], 1)
        with zipfile.ZipFile(out) as zf:
            s_root = ET.fromstring(zf.read('ppt/slides/slide2.xml'))
            paras = s_root.findall('.//p:txBody/a:p', NS)
            self.assertEqual(len(paras), 1, f'Trailing placeholder paragraphs leaked: {len(paras)}')
            xml = ET.tostring(s_root, encoding='unicode')
            self.assertNotIn('\\end{pmatrix}', xml)
            self.assertIn('oMathPara', xml)

    def test_inspect_template_reads_theme_and_master_layout_order_over_10_layouts(self):
        p, a, r = NS['p'], NS['a'], NS['r']
        rel_ns = 'http://schemas.openxmlformats.org/package/2006/relationships'
        tpl = self.work / 'tpl.pptx'
        parts = package_parts()
        parts['ppt/presentation.xml'] = (
            f'<p:presentation xmlns:p="{p}" xmlns:r="{r}">'
            '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="m1"/></p:sldMasterIdLst>'
            '<p:sldIdLst><p:sldId id="256" r:id="b"/><p:sldId id="257" r:id="a"/></p:sldIdLst>'
            '<p:sldSz cx="12192000" cy="6858000"/></p:presentation>'
        ).encode()
        parts['ppt/_rels/presentation.xml.rels'] = (
            f'<Relationships xmlns="{rel_ns}">'
            '<Relationship Id="m1" Target="slideMasters/slideMaster1.xml"/>'
            '<Relationship Id="b" Target="slides/slide2.xml"/>'
            '<Relationship Id="a" Target="slides/slide1.xml"/>'
            '</Relationships>'
        ).encode()
        parts['ppt/theme/theme1.xml'] = (
            f'<a:theme xmlns:a="{a}" name="LabTheme"><a:themeElements>'
            '<a:clrScheme name="Lab"><a:dk1><a:srgbClr val="112233"/></a:dk1><a:accent1><a:srgbClr val="1D4E89"/></a:accent1></a:clrScheme>'
            '<a:fontScheme name="LabF"><a:majorFont><a:latin typeface="Georgia"/><a:ea typeface="Noto Serif SC"/></a:majorFont>'
            '<a:minorFont><a:latin typeface="Arial"/><a:ea typeface="Noto Sans SC"/></a:minorFont></a:fontScheme>'
            '</a:themeElements></a:theme>'
        ).encode()
        layout_ids = ''.join(f'<p:sldLayoutId id="{2147483649+i}" r:id="l{i}"/>' for i in range(1, 12))
        layout_rels = ''.join(f'<Relationship Id="l{i}" Target="../slideLayouts/slideLayout{i}.xml"/>' for i in range(1, 12))
        parts['ppt/slideMasters/slideMaster1.xml'] = (
            f'<p:sldMaster xmlns:p="{p}" xmlns:r="{r}"><p:sldLayoutIdLst>{layout_ids}</p:sldLayoutIdLst></p:sldMaster>'
        ).encode()
        parts['ppt/slideMasters/_rels/slideMaster1.xml.rels'] = f'<Relationships xmlns="{rel_ns}">{layout_rels}</Relationships>'.encode()
        names = {1: 'Title Slide', 2: 'Title and Content', 7: 'Blank', 10: 'Title and Vertical Text', 11: 'Vertical Title and Text'}
        for i in range(1, 12):
            lname = names.get(i, f'Layout {i}')
            ph = (
                '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>'
                '<p:spPr><a:xfrm><a:off x="914400" y="457200"/><a:ext cx="10058400" cy="914400"/></a:xfrm></p:spPr></p:sp>'
            ) if i == 2 else ''
            parts[f'ppt/slideLayouts/slideLayout{i}.xml'] = (
                f'<p:sldLayout xmlns:p="{p}" xmlns:a="{a}"><p:cSld name="{lname}"><p:spTree>{ph}</p:spTree></p:cSld></p:sldLayout>'
            ).encode()
        with zipfile.ZipFile(tpl, 'w') as zf:
            for k, v in parts.items():
                zf.writestr(k, v)
        info = inspect_template(tpl)
        self.assertEqual(info['theme']['colors']['accent1'], '1D4E89')
        self.assertEqual(info['theme']['fonts']['majorFont']['ea'], 'Noto Serif SC')
        self.assertEqual(len(info['layouts']), 11)
        self.assertEqual(info['layouts'][1]['name'], 'Title and Content')
        self.assertEqual(info['layouts'][1]['layout_index'], 1)
        self.assertEqual(info['layouts'][1]['placeholders'][0]['type'], 'title')
        self.assertEqual(info['layouts'][6]['name'], 'Blank')
        self.assertEqual(info['layouts'][6]['layout_index'], 6)
        self.assertEqual(info['layouts'][10]['name'], 'Vertical Title and Text')


class BehaviorChecks(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='presentation-craft-check-')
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

    def finish(self, evidence, brief_path=None, strict_brief=False, template_mode=False):
        deck, paths, records = evidence
        for path, record in zip(paths, records):
            path.write_text(json.dumps(record), encoding='utf-8')
        return finalize(deck, *paths, brief_path=brief_path, strict_brief=strict_brief, template_mode=template_mode)

    def test_audit_detects_overlap_connector_occlusion_table_contrast_and_master_bg(self):
        p, a, r = NS['p'], NS['a'], NS['r']
        parts = copy.deepcopy(self.parts)
        parts['ppt/theme/theme1.xml'] = (
            f'<a:theme xmlns:a="{a}" name="Dark"><a:themeElements>'
            '<a:clrScheme name="Dark"><a:dk1><a:srgbClr val="111827"/></a:dk1><a:lt1><a:srgbClr val="F8FAFC"/></a:lt1></a:clrScheme>'
            '</a:themeElements></a:theme>'
        ).encode()
        slide = f'''<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}">
<p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></p:bgPr></p:bg><p:spTree>
<p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>
<p:sp><p:nvSpPr><p:cNvPr id="2" name="card_bg"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="500000" y="500000"/><a:ext cx="4000000" cy="2000000"/></a:xfrm><a:solidFill><a:srgbClr val="F2F4F7"/></a:solidFill></p:spPr></p:sp>
<p:sp><p:nvSpPr><p:cNvPr id="3" name="t1"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="700000" y="700000"/><a:ext cx="2500000" cy="800000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr sz="1800"><a:solidFill><a:srgbClr val="CCCCCC"/></a:solidFill></a:rPr><a:t>Low contrast text</a:t></a:r></a:p></p:txBody></p:sp>
<p:sp><p:nvSpPr><p:cNvPr id="4" name="t2"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="900000" y="850000"/><a:ext cx="2500000" cy="800000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr sz="1800"><a:solidFill><a:srgbClr val="111111"/></a:solidFill></a:rPr><a:t>Colliding text</a:t></a:r></a:p></p:txBody></p:sp>
<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="5" name="h_arrow"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:xfrm><a:off x="600000" y="1000000"/><a:ext cx="3000000" cy="0"/></a:xfrm></p:spPr></p:cxnSp>
<p:sp><p:nvSpPr><p:cNvPr id="6" name="covered_txt"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="5500000" y="700000"/><a:ext cx="2200000" cy="700000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr sz="1800"><a:solidFill><a:srgbClr val="111111"/></a:solidFill></a:rPr><a:t>Hidden under box</a:t></a:r></a:p></p:txBody></p:sp>
<p:sp><p:nvSpPr><p:cNvPr id="7" name="upper_cover"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="5400000" y="650000"/><a:ext cx="2400000" cy="800000"/></a:xfrm><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></p:spPr></p:sp>
<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="8" name="tbl1"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="500000" y="3000000"/><a:ext cx="4000000" cy="1000000"/></p:xfrm>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tr h="500000"><a:tc>
<a:txBody><a:p><a:r><a:rPr sz="1600"><a:solidFill><a:srgbClr val="94A3B8"/></a:solidFill></a:rPr><a:t>Faint cell</a:t></a:r></a:p></a:txBody>
<a:tcPr><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:tcPr></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>
</p:spTree></p:cSld></p:sld>'''.encode()
        parts['ppt/slides/slide2.xml'] = slide
        target = self.work / 'collide.pptx'
        self.write_package(target, parts)
        rep = audit(target)
        codes = {f['code'] for f in rep['findings']}
        self.assertIn('shape_overlap', codes)
        self.assertIn('low_contrast', codes)
        overlaps = rep['pages'][0]['overlaps']
        reasons = {why for _, _, why in overlaps}
        self.assertIn('connector_crosses_text', reasons)
        self.assertIn('container_occludes_text', reasons)
        self.assertTrue(all('card_bg' not in a and 'card_bg' not in b for a, b, _ in overlaps), overlaps)
        low_texts = {c['text'] for c in rep['pages'][0]['low_contrast']}
        self.assertIn('Faint cell', low_texts)

    def test_audit_layout_monotony_distinguishes_2col_vs_3col_and_catches_repeated_cards(self):
        p, a, r = NS['p'], NS['a'], NS['r']
        rel_ns = 'http://schemas.openxmlformats.org/package/2006/relationships'
        ct_ns = 'http://schemas.openxmlformats.org/package/2006/content-types'
        def card_slide(n_cols):
            w_each = int(10500000 / n_cols) - 200000
            boxes = []
            for idx in range(n_cols):
                x = 700000 + idx * (w_each + 200000)
                boxes.append(f'<p:sp><p:nvSpPr><p:cNvPr id="{10+idx}" name="c{idx}"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="{x}" y="2000000"/><a:ext cx="{w_each}" cy="3200000"/></a:xfrm><a:solidFill><a:srgbClr val="F2F4F7"/></a:solidFill></p:spPr></p:sp>')
                boxes.append(f'<p:sp><p:nvSpPr><p:cNvPr id="{30+idx}" name="t{idx}"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="{x+100000}" y="2200000"/><a:ext cx="{w_each-200000}" cy="2400000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr sz="1800"/><a:t>Card {idx} body content</a:t></a:r></a:p></p:txBody></p:sp>')
            return f'<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>{"".join(boxes)}</p:spTree></p:cSld></p:sld>'.encode()

        def build_4slide(cols_list, name):
            sld_ids = ''.join(f'<p:sldId id="{256+i}" r:id="r{i+1}"/>' for i in range(4))
            sld_rels = ''.join(f'<Relationship Id="r{i+1}" Target="slides/slide{i+1}.xml"/>' for i in range(4))
            parts = {
                '[Content_Types].xml': f'<Types xmlns="{ct_ns}"><Default Extension="xml" ContentType="application/xml"/></Types>'.encode(),
                'ppt/presentation.xml': f'<p:presentation xmlns:p="{p}" xmlns:r="{r}"><p:sldIdLst>{sld_ids}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>'.encode(),
                'ppt/_rels/presentation.xml.rels': f'<Relationships xmlns="{rel_ns}">{sld_rels}</Relationships>'.encode(),
            }
            for i, nc in enumerate(cols_list, 1):
                parts[f'ppt/slides/slide{i}.xml'] = card_slide(nc)
            out = self.work / name
            self.write_package(out, parts)
            return audit(out)

        varied = build_4slide([1, 1, 2, 3], 'varied.pptx')
        self.assertNotIn('layout_monotony', {f['code'] for f in varied['findings']})
        mono = build_4slide([1, 3, 3, 3], 'monotone.pptx')
        self.assertIn('layout_monotony', {f['code'] for f in mono['findings']})

    def test_v2_ooxml_morph_dual_ea_bg_hint_and_audit_chrome_clutter(self):
        p, a, r = NS['p'], NS['a'], NS['r']
        parts = copy.deepcopy(self.parts)
        # Slide 2 (presentation page 1) gets a blipFill background, mixed Bahnschrift + CJK text, and PC_STEP::1::
        slide_src = f'''<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}">
<p:cSld name="Slide 1"><p:bg><p:bgPr><a:blipFill><a:blip r:embed="image"/></a:blipFill></p:bgPr></p:bg><p:spTree>
<p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>
<p:pic><p:nvPicPr><p:cNvPr id="2" name="PC_STEP::1::PC_CHROME::142C5E::chrome_1"/></p:nvPicPr><p:blipFill><a:blip r:embed="image"/></p:blipFill><p:spPr><a:xfrm><a:off x="600000" y="600000"/><a:ext cx="3600000" cy="1800000"/></a:xfrm></p:spPr></p:pic>
<p:sp><p:nvSpPr><p:cNvPr id="3" name="PC_STEP::1::text_1"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="800000" y="800000"/><a:ext cx="3000000" cy="1000000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr lang="zh-CN" sz="1800"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Bahnschrift"/><a:ea typeface="Bahnschrift"/></a:rPr><a:t>+5.2 两跳净增益</a:t></a:r></a:p></p:txBody></p:sp>
<p:sp><p:nvSpPr><p:cNvPr id="4" name="dark_on_dark"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="5000000" y="800000"/><a:ext cx="3000000" cy="1000000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr lang="zh-CN" sz="1800"><a:solidFill><a:srgbClr val="191919"/></a:solidFill></a:rPr><a:t>暗底暗字对比不足</a:t></a:r></a:p></p:txBody></p:sp>
</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr><p:extLst><p:ext uri="urn:keep"/></p:extLst></p:sld>'''.encode()
        # Slide 1 (presentation page 2) gets 5 bounded card containers to test web_card_clutter + >520 chars density
        cards = []
        for idx in range(5):
            x = 400000 + idx * 2200000
            cards.append(f'<p:sp><p:nvSpPr><p:cNvPr id="{10+idx}" name="card_{idx}"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="{x}" y="1500000"/><a:ext cx="1950000" cy="2400000"/></a:xfrm><a:solidFill><a:srgbClr val="F2F4F7"/></a:solidFill></p:spPr></p:sp>')
        dense = f'<p:sp><p:nvSpPr><p:cNvPr id="30" name="wall"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="400000" y="4300000"/><a:ext cx="11000000" cy="1800000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr lang="zh-CN" sz="1600"><a:solidFill><a:srgbClr val="111111"/></a:solidFill></a:rPr><a:t>{"密集正文" * 140}</a:t></a:r></a:p></p:txBody></p:sp>'
        slide_clutter = f'<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>{"".join(cards)}{dense}</p:spTree></p:cSld></p:sld>'.encode()
        parts['ppt/slides/slide2.xml'] = slide_src
        parts['ppt/slides/slide1.xml'] = slide_clutter
        raw = self.work / 'v2_raw.pptx'
        polished = self.work / 'v2_polished.pptx'
        self.write_package(raw, parts)

        sidecar = {
            'latin_to_ea': {'Bahnschrift': 'Noto Sans SC'},
            'transitions': {'1': {'type': 'morph', 'duration_ms': 850, 'option': 'byObject'}},
            'bg_hints': {'1': '0E0E0E'},
            'animation_effect': 'fade',
            'animation_duration_ms': 280,
        }
        stats = polish_pptx(raw, polished, cjk_font='Microsoft YaHei', sidecar=sidecar, apply_motion=True)
        self.assertEqual(stats['transitions_injected'], 1)
        self.assertEqual(stats['animated_slides'], [1])
        self.assertGreaterEqual(stats['ea_fonts_paired'], 1)

        with zipfile.ZipFile(polished) as zf:
            s1 = ET.fromstring(zf.read('ppt/slides/slide2.xml'))
            # Strict CT_Slide child order: cSld -> clrMapOvr -> AlternateContent (Morph) -> timing -> extLst
            tags = [ch.tag.rsplit('}', 1)[-1] for ch in list(s1)]
            self.assertEqual(tags, ['cSld', 'clrMapOvr', 'AlternateContent', 'timing', 'extLst'])
            self.assertIn('[bg:#0E0E0E]', s1.find('p:cSld', NS).get('name', ''))
            # Dual-script font pairing preserved Bahnschrift on <a:latin> and set Noto Sans SC on <a:ea>
            sp3 = next(sp for sp in s1.findall('.//p:sp', NS) if sp.find('p:nvSpPr/p:cNvPr', NS).get('id') == '3')
            rpr = sp3.find('.//a:rPr', NS)
            self.assertEqual(rpr.find('a:latin', NS).get('typeface'), 'Bahnschrift')
            self.assertEqual(rpr.find('a:ea', NS).get('typeface'), 'Noto Sans SC')

        rep = audit(polished)
        self.assertTrue(rep['structural_pass'], rep['findings'])
        p1 = rep['pages'][0]
        # PC_CHROME below white text must NOT trigger shape_overlap or false low_contrast,
        # while dark_on_dark on [bg:#0E0E0E] MUST be caught as low_contrast!
        self.assertEqual(p1['overlaps'], [])
        self.assertEqual({c['text'] for c in p1['low_contrast']}, {'暗底暗字对比不足'})
        self.assertTrue(p1['animation']['has_transition'])
        self.assertTrue(p1['animation']['has_timing'])
        p2_codes = {f['code'] for f in rep['findings'] if f.get('page') == 2}
        self.assertIn('web_card_clutter', p2_codes)
        self.assertIn('text_density', p2_codes)

    def test_v2_svg_vf_sanitize_per_shape_ea_morph_renames_omml_align_and_mce(self):
        p, a, r = NS['p'], NS['a'], NS['r']
        mc = 'http://schemas.openxmlformats.org/markup-compatibility/2006'
        m_ns = 'http://schemas.openxmlformats.org/officeDocument/2006/math'
        # 1. OMML explicit alignment via <m:oMathParaPr><m:jc m:val="..."/>
        for align_in, expected_jc in (('left', 'left'), ('center', 'centerGroup'), ('right', 'right')):
            alt = build_alt_content(r'\frac{a}{b}', align=align_in)
            para = alt.find(f'.//{{{m_ns}}}oMathPara')
            self.assertIsNotNone(para)
            kids = [ch.tag.rsplit('}', 1)[-1] for ch in list(para)]
            self.assertEqual(kids[:2], ['oMathParaPr', 'oMath'])
            jc = para.find(f'{{{m_ns}}}oMathParaPr/{{{m_ns}}}jc')
            self.assertEqual(jc.get(f'{{{m_ns}}}val'), expected_jc)

        # 2. Slide-scoped SVG/chrome morph renames, VF SVG font sanitization, per-shape EA, fallback --cjk-font, and mc:Ignorable="p14"
        svg1 = self.work / 's1.svg'
        svg2 = self.work / 's2.svg'
        svg1.write_text('<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Bahnschrift, Noto Sans SC">S1 121 ms</text></svg>', encoding='utf-8')
        svg2.write_text('<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Inter, Cascadia Code">S2 412 ms</text></svg>', encoding='utf-8')

        parts = copy.deepcopy(self.parts)
        parts['ppt/slides/slide2.xml'] = f'''<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}">
<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>
<p:pic><p:nvPicPr><p:cNvPr id="2" name="PC_CHROME::142C5E::chrome_1"/></p:nvPicPr><p:blipFill><a:blip r:embed="image"/></p:blipFill><p:spPr><a:xfrm><a:off x="500000" y="500000"/><a:ext cx="3600000" cy="1800000"/></a:xfrm></p:spPr></p:pic>
<p:sp><p:nvSpPr><p:cNvPr id="3" name="t_serif"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="600000" y="600000"/><a:ext cx="3000000" cy="600000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr lang="zh-CN" sz="1800"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Georgia"/><a:ea typeface="Georgia"/></a:rPr><a:t>衬线体中文</a:t></a:r></a:p></p:txBody></p:sp>
<p:sp><p:nvSpPr><p:cNvPr id="4" name="t_light"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="600000" y="1300000"/><a:ext cx="3000000" cy="600000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr lang="zh-CN" sz="1800"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Georgia"/><a:ea typeface="Georgia"/></a:rPr><a:t>细体中文</a:t></a:r></a:p></p:txBody></p:sp>
<p:sp><p:nvSpPr><p:cNvPr id="5" name="t_fallback"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="4600000" y="600000"/><a:ext cx="3000000" cy="600000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr lang="zh-CN" sz="1800"><a:solidFill><a:srgbClr val="111111"/></a:solidFill><a:latin typeface="Consolas"/><a:ea typeface="Consolas"/></a:rPr><a:t>无回退中文</a:t></a:r></a:p></p:txBody></p:sp>
<p:pic><p:nvPicPr><p:cNvPr id="6" name="svg_1"/></p:nvPicPr><p:blipFill><a:blip r:embed="image"/></p:blipFill><p:spPr><a:xfrm><a:off x="500000" y="2600000"/><a:ext cx="3000000" cy="1200000"/></a:xfrm></p:spPr></p:pic>
<p:sp><p:nvSpPr><p:cNvPr id="7" name="math_1"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="4600000" y="2600000"/><a:ext cx="3000000" cy="800000"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:t>placeholder</a:t></a:r></a:p></p:txBody></p:sp>
</p:spTree></p:cSld></p:sld>'''.encode()
        parts['ppt/slides/slide1.xml'] = f'''<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="{p}" xmlns:a="{a}" xmlns:r="{r}">
<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="root"/></p:nvGrpSpPr>
<p:pic><p:nvPicPr><p:cNvPr id="2" name="svg_2"/></p:nvPicPr><p:blipFill><a:blip r:embed="image"/></p:blipFill><p:spPr><a:xfrm><a:off x="500000" y="2600000"/><a:ext cx="3000000" cy="1200000"/></a:xfrm></p:spPr></p:pic>
</p:spTree></p:cSld></p:sld>'''.encode()
        raw = self.work / 'carbon_raw.pptx'
        out = self.work / 'carbon_out.pptx'
        self.write_package(raw, parts)

        sidecar = {
            'svgs': {'svg_1': str(svg1), 'svg_2': str(svg2)},
            'maths': {'math_1': {'latex': r'x + y', 'size_pt': 19.0, 'color': '171614', 'align': 'left'}},
            'shape_ea_runs': {'1': {'t_serif': ['Noto Serif SC'], 't_light': ['Microsoft YaHei Light']}},
            'morph_renames': {
                '1': {'PC_CHROME::142C5E::chrome_1': '!!hero-chrome', 'svg_1': '!!hero-svg'},
                '2': {'svg_2': '!!hero-svg'},
            },
            'transitions': {'2': {'type': 'morph', 'duration_ms': 800, 'option': 'byObject'}},
        }
        stats = polish_pptx(raw, out, cjk_font='Noto Sans SC', sidecar=sidecar)
        self.assertEqual(stats['svgs_attached'], 2)
        self.assertEqual(stats['morphs_renamed'], 3)

        with zipfile.ZipFile(out) as zf:
            s1 = ET.fromstring(zf.read('ppt/slides/slide2.xml'))
            s2 = ET.fromstring(zf.read('ppt/slides/slide1.xml'))
            # Distinct EA fonts on same Georgia latin lead + fallback --cjk-font on Consolas run without latin_to_ea
            def ea_of(tree, sp_id):
                sp = next(node for node in tree.findall('.//p:sp', NS) if node.find('p:nvSpPr/p:cNvPr', NS).get('id') == sp_id)
                return sp.find('.//a:rPr/a:ea', NS).get('typeface')
            self.assertEqual(ea_of(s1, '3'), 'Noto Serif SC')
            self.assertEqual(ea_of(s1, '4'), 'Microsoft YaHei Light')
            self.assertEqual(ea_of(s1, '5'), 'Noto Sans SC')
            # Morph rename preserved PC_CHROME::HEX in descr while setting pure !!hero-chrome name
            pic2 = next(node for node in s1.findall('.//p:pic', NS) if node.find('p:nvPicPr/p:cNvPr', NS).get('id') == '2')
            self.assertEqual(pic2.find('p:nvPicPr/p:cNvPr', NS).get('name'), '!!hero-chrome')
            self.assertIn('PC_CHROME::142C5E::', pic2.find('p:nvPicPr/p:cNvPr', NS).get('descr', ''))
            # Both slides renamed SVG to !!hero-svg AND attached distinct sanitized SVG payloads (no Bahnschrift/Inter/Cascadia)
            svg_blobs = sorted(n for n in zf.namelist() if n.endswith('.svg'))
            self.assertEqual(len(svg_blobs), 2)
            blob_texts = [zf.read(n).decode('utf-8') for n in svg_blobs]
            self.assertTrue(any('S1 121 ms' in t for t in blob_texts) and any('S2 412 ms' in t for t in blob_texts))
            for txt in blob_texts:
                for vf in ('Bahnschrift', 'Inter', 'Cascadia Code', 'Noto Sans SC'):
                    self.assertNotIn(vf, txt)
            # OMML left alignment injected
            jc = s1.find(f'.//{{{m_ns}}}oMathParaPr/{{{m_ns}}}jc')
            self.assertIsNotNone(jc)
            self.assertEqual(jc.get(f'{{{m_ns}}}val'), 'left')
            # mc:Ignorable includes p14 when p14:dur is present
            self.assertIn('p14', (s2.get(f'{{{mc}}}Ignorable') or '').split())

        # Audit must recognize renamed !!hero-chrome via @descr (no overlap, white text passes contrast on #142C5E)
        rep = audit(out)
        self.assertTrue(rep['structural_pass'], rep['findings'])
        self.assertEqual(rep['pages'][0]['overlaps'], [])
        self.assertEqual(rep['pages'][0]['low_contrast'], [])

        # doctor.py includes pdfplumber
        doc_res = subprocess.run([sys.executable, '-B', str(SCRIPTS / 'doctor.py')], capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(doc_res.returncode, 0)
        self.assertIn('pdfplumber', json.loads(doc_res.stdout)['python_modules'])

    def test_pdftotext_bbox_xml_parser_and_edge_overflow_flags(self):
        xml = '''<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"><doc>
<page width="960.0" height="540.0"><flow><block>
<line xMin="40.0" yMin="60.0" xMax="400.0" yMax="82.0"><word xMin="40.0" yMin="60.0" xMax="200.0" yMax="82.0">Normal</word><word xMin="210.0" yMin="60.0" xMax="400.0" yMax="82.0">line</word></line>
<line xMin="820.0" yMin="120.0" xMax="959.0" yMax="142.0"><word xMin="820.0" yMin="120.0" xMax="959.0" yMax="142.0">Clipped right</word></line>
</block></flow></page></doc></html>'''
        lines, sizes = parse_pdftotext_bbox_xml(xml)
        self.assertEqual(sizes, [(960.0, 540.0)])
        flags = edge_overflow_flags(lines, sizes)
        self.assertEqual(len(flags), 1)
        self.assertEqual(flags[0]['text'], 'Clipped right')

    def test_reveal_uses_presentation_order_and_preserves_other_bytes(self):
        original_hash = sha256(self.deck)
        output = self.work / 'moving.pptx'
        animate(self.deck, output, self.plan)
        self.assertEqual(sha256(self.deck), original_hash)
        with zipfile.ZipFile(output) as package:
            changed = [name for name, data in self.parts.items() if package.read(name) != data]
            self.assertEqual(changed, ['ppt/slides/slide2.xml'])
        result = audit(output)
        self.assertTrue(result['structural_pass'])
        self.assertEqual([p['animation']['click_effects'] for p in result['pages']], [2, 0])
        self.assertEqual([o['id'] for o in inventory(output)['slides'][0]['objects']], [2, 3, 4])

    def test_bad_plans_never_create_output(self):
        variants = [None, {'slides': []}, {'slides': [{'page': True, 'steps': [[2]]}]}, {'slides': [{'page': 3, 'steps': [[2]]}]}, {'slides': [{'page': 1, 'steps': [[999]]}]}, {'slides': [{'page': 1, 'steps': [[2], [2]]}]}, {'slides': [{'page': 1, 'steps': [[True]]}]}, {'slides': [{'page': 1, 'steps': [[2]], 'effect': 'fly'}]}, {'slides': [{'page': 1, 'steps': [[2]], 'duration_ms': 0}]}]
        for i, plan in enumerate(variants):
            with self.subTest(plan=plan):
                output = self.work / f'invalid-{i}.pptx'
                with self.assertRaises(ValueError):
                    animate(self.deck, output, plan)
                self.assertFalse(output.exists())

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
        self.assertEqual(normal['findings'], [])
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
        self.assertEqual(deck_with(2600, title_y='2743200'), ([], None))
        # Monumental short stat (e.g. 120 pt "38%") in upper 65% must be recognized as display anchor
        parts = copy.deepcopy(self.parts)
        stat_run = '<a:r><a:rPr sz="12000"/><a:t>38%</a:t></a:r><a:r><a:rPr sz="1700"/><a:t>' + ('x' * 80) + '</a:t></a:r>'
        parts['ppt/slides/slide2.xml'] = parts['ppt/slides/slide2.xml'].replace(
            b'<a:r><a:t>First evidence</a:t></a:r>', stat_run.encode()
        ).replace(b'<a:off x="914400" y="914400"/>', b'<a:off x="914400" y="2100000"/>')
        stat_deck = self.work / 'stat-hero.pptx'
        self.write_package(stat_deck, parts)
        stat_rep = audit(stat_deck)
        self.assertEqual(stat_rep['pages'][0]['title_pt'], 120.0)
        self.assertNotIn('title_scale_weak', [f['code'] for f in stat_rep['findings'] if f.get('page') == 1])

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
        self.assertEqual(deck_with('<a:rPr lang="zh-CN"/>'), [])
        self.assertEqual(deck_with('', 'zh-CN'), [])

    def test_render_text_flags_only_breaks_inside_one_paragraph(self):
        segments = [['15k 到 77.9，还没走平。', 'Dense+CE', 'depth 固定 50，重测端到端延迟', '合并候选', '甲', '，乙']]
        line = lambda text, top: (text, (0, top, 100, top + 20))
        lines = [[line('15k 到 77.9', 0), line('，还没走平。', 22),
                  line('Dense+C', 60), line('E', 82),
                  line('depth 固定 50，重测端到端延', 120), line('迟', 142),
                  line('合并', 180), line('候选', 202),
                  line('甲', 240), line('，乙', 262),
                  line('15k 到', 300), line('77.9，还没走平。', 300)]]
        found = {(f['text'].split(' | ')[1], tuple(f['kinds'])) for f in text_flags(segments, lines)}
        self.assertEqual(found, {('，还没走平。', ('line_start_punct',)),
                                 ('E', ('split_word', 'short_last_line')),
                                 ('迟', ('short_last_line',))})

    def test_duplicate_zip_and_crc_damage_are_rejected(self):
        with warnings.catch_warnings():
            warnings.simplefilter('ignore', UserWarning)
            with zipfile.ZipFile(self.deck, 'a') as package:
                package.writestr('ppt/media/image.png', b'duplicate')
        self.assertFalse(audit(self.deck)['structural_pass'])

        clean = self.work / 'crc.pptx'
        self.write_package(clean)
        raw = bytearray(clean.read_bytes())
        with zipfile.ZipFile(clean) as package:
            info = package.getinfo('ppt/notesSlides/notes1.xml')
            name_size, extra_size = struct.unpack_from('<HH', raw, info.header_offset + 26)
            payload = info.header_offset + 30 + name_size + extra_size
            raw[payload + 5] ^= 1
        clean.write_bytes(raw)
        self.assertFalse(audit(clean)['structural_pass'])

    def test_finalize_evidence_continuity_text_check_and_strict_brief_gate(self):
        evidence = self.evidence()
        self.assertTrue(self.finish(evidence)['complete'])
        brief = self.work / 'deck-brief.md'
        # Missing drawn card fails strict_brief unless template_mode=True
        brief.write_text(VALID_BRIEF + '\n批评：第 3 页数据表偏密，左侧留白不足。\n重做：重排 P03 改宽三线表并把误差注拆到下方。\n', encoding='utf-8')
        res0 = self.finish(evidence, brief_path=brief, strict_brief=True)
        self.assertFalse(res0['complete'])
        self.assertTrue(any('抽牌：' in f for f in res0['failures']))
        # Same brief passes in --template-mode
        res_tpl = self.finish(evidence, brief_path=brief, strict_brief=True, template_mode=True)
        self.assertTrue(res_tpl['complete'], res_tpl['failures'])

        # Drawn without choice / critique / redo fails strict_brief
        brief.write_text(VALID_BRIEF + '\n抽牌：B=03 暖纸编辑专著（钴蓝）\n批评：\n', encoding='utf-8')
        res = self.finish(evidence, brief_path=brief, strict_brief=True)
        self.assertFalse(res['complete'])
        self.assertTrue(any('选择：' in f for f in res['failures']))
        self.assertTrue(any('批评：' in f for f in res['failures']))
        self.assertTrue(any('重做：' in f for f in res['failures']))

        # Full gate passes
        brief.write_text(
            VALID_BRIEF + '\n抽牌：B=03 暖纸编辑专著（钴蓝）\n选择：选 B，吸收 A 的表头。\n'
            '批评：第 3 页表格行距偏密，右侧结论条偏挤。\n重做：重排 P03 放宽列间距并与旧图对比确认可读。\n',
            encoding='utf-8',
        )
        res2 = self.finish(evidence, brief_path=brief, strict_brief=True)
        self.assertTrue(res2['complete'], res2['failures'])

        # Unresolved edge_overflow in render text_check blocks finalize
        bad_ev = copy.deepcopy(evidence)
        bad_ev[2][1]['text_check'] = {
            'checked': True,
            'flags': [],
            'edge_overflow': [{'page': 2, 'kind': 'edge_clip', 'text': 'Clipped'}],
        }
        res_ov = self.finish(bad_ev, brief_path=brief, strict_brief=True)
        self.assertFalse(res_ov['complete'])
        self.assertTrue(any('edge_overflow' in f for f in res_ov['failures']))

    def test_animation_needs_slideshow_record_and_renderer_refuses_nonempty_dir(self):
        moving = self.work / 'moving.pptx'
        animate(self.deck, moving, self.plan)
        evidence = self.evidence(moving)
        self.assertFalse(self.finish(evidence)['complete'])
        evidence[2][2]['animation_review'] = {
            'status': 'pass', 'method': 'slideshow', 'player': 'PowerPoint 16.0',
            'pages': [1], 'summary': 'Synthetic coverage test only; no real slideshow played',
        }
        self.assertTrue(self.finish(evidence)['complete'])

        output = self.work / 'render'
        output.mkdir()
        (output / 'user.txt').write_text('keep', encoding='utf-8')
        result = subprocess.run([sys.executable, '-B', str(SCRIPTS / 'render_pptx.py'), str(self.deck), '--out-dir', str(output)], capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('not empty', result.stderr)


if __name__ == '__main__':
    unittest.main(verbosity=2)
