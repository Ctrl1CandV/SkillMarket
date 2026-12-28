#!/usr/bin/env python3
"""Shared pure-stdlib OOXML post-processor for presentation-craft.

Applies standards-compliant DrawingML/PresentationML fixes to any PPTX produced
by html_to_pptx.mjs or slidekit.py:
  1. CJK typography: tags every CJK run with lang="zh-CN" and explicit <a:ea typeface>.
  2. Shadow hygiene: injects empty <a:effectLst/> on shapes without explicit effects.
  3. Table gridSpan border continuity: propagates merged header horizontal borders
     in strict CT_TableCellProperties XSD child order (lnL/lnR/lnT/lnB BEFORE fills)
     and mirrors visible lnB onto the row below so PowerPoint never erases half a rule.
  4. GraphicFrame naming: applies sidecar table/chart object names before step collection
     so data-step click animations work reliably on native tables and charts.
  5. Dual SVG embedding: sanitizes variable CJK fonts in SVG <text> to stable non-VF
     fallbacks and attaches <asvg:svgBlip> alongside high-DPI PNG fallbacks.
  6. Native OMML math: injects <mc:AlternateContent><mc:Choice Requires="a14"> equations.
  7. Semantic click animation: maps PC_STEP::<step>:: names to exact OOXML shape IDs.
"""
import argparse
import copy
import json
from pathlib import Path
import posixpath
import re
import sys
from xml.etree import ElementTree as ET
import zipfile

from animate_pptx import animate
from audit_pptx import CJK, NS, relationships
from omml import build_alt_content

NS_A = NS['a']
NS_P = NS['p']
NS_R = NS['r']
NS_MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006'
NS_P14 = 'http://schemas.microsoft.com/office/powerpoint/2010/main'
NS_P159 = 'http://schemas.microsoft.com/office/powerpoint/2015/09/main'
NS_REL = 'http://schemas.openxmlformats.org/package/2006/relationships'
NS_CT = 'http://schemas.openxmlformats.org/package/2006/content-types'
NS_ASVG = 'http://schemas.microsoft.com/office/drawing/2016/SVG/main'
SVG_EXT_URI = '{96DAC541-7B7A-43D3-8B79-37D633B846F1}'
IMG_REL_TYPE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'

CJK_FONT_RE = re.compile(
    r'(Noto (Sans|Serif) (SC|TC|JP|KR)|Source Han|Microsoft YaHei|PingFang|Hiragino|'
    r'SimHei|SimSun|NSimSun|STSong|STHeiti|STKaiti|STFangsong|KaiTi|FangSong|'
    r'Sarasa|HarmonyOS|OPPO Sans|MiSans|Alibaba|LXGW|WenQuanYi|DengXian|Yu Gothic|Yu Mincho|BIZ UD)',
    re.IGNORECASE,
)

# Strict PresentationML CT_Slide child ordering.
SLD_ORDER = ['cSld', 'clrMapOvr', 'transition', 'AlternateContent', 'timing', 'extLst']
SLD_RANK = {name: i for i, name in enumerate(SLD_ORDER)}

# Strict DrawingML CT_TableCellProperties child ordering.
TCPR_ORDER = [
    'lnL', 'lnR', 'lnT', 'lnB', 'lnTlToBr', 'lnBlToTr', 'cell3D',
    'noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill',
    'headers', 'extLst',
]
TCPR_RANK = {name: i for i, name in enumerate(TCPR_ORDER)}


def _register_all_namespaces(xml_bytes):
    """Preserve existing namespace prefixes when re-serializing slide XML."""
    seen = {}
    for m in re.finditer(rb'xmlns(?::([A-Za-z0-9_.-]+))?="([^"]+)"', xml_bytes):
        prefix = (m.group(1) or b'').decode('ascii', 'ignore')
        uri = m.group(2).decode('ascii', 'ignore')
        if uri not in seen:
            seen[uri] = prefix
            ET.register_namespace(prefix, uri)
    for prefix, uri in (('p', NS_P), ('a', NS_A), ('r', NS_R), ('asvg', NS_ASVG), ('mc', NS_MC), ('p14', NS_P14), ('p159', NS_P159)):
        if uri not in seen:
            ET.register_namespace(prefix, uri)


def _ensure_svg_content_type(ct_bytes):
    ET.register_namespace('', NS_CT)
    root = ET.fromstring(ct_bytes)
    for node in root.findall(f'{{{NS_CT}}}Default'):
        if (node.get('Extension') or '').lower() == 'svg':
            return ct_bytes
    ET.SubElement(root, f'{{{NS_CT}}}Default', Extension='svg', ContentType='image/svg+xml')
    return ET.tostring(root, encoding='utf-8', xml_declaration=True)


def _next_rel_id(rels_root):
    used = {rel.get('Id') for rel in rels_root.findall(f'{{{NS_REL}}}Relationship')}
    idx = 1
    while f'rId{idx}' in used:
        idx += 1
    return f'rId{idx}'


def _slide_parts(archive):
    root = ET.fromstring(archive.read('ppt/presentation.xml'))
    rels = relationships(archive, 'ppt/presentation.xml')
    parts = []
    for sld in root.findall('p:sldIdLst/p:sldId', NS):
        rel = rels[sld.get(f'{{{NS_R}}}id')]
        parts.append(rel['target'])
    return parts


def _is_visible_line(ln_el):
    if ln_el is None:
        return False
    if ln_el.find('a:noFill', NS) is not None:
        return False
    w = ln_el.get('w')
    if w is not None:
        try:
            if int(w) <= 0:
                return False
        except ValueError:
            pass
    return ln_el.find('a:solidFill', NS) is not None or ln_el.find('a:gradFill', NS) is not None


def _set_tcPr_border(tcPr, edge_name, src_ln):
    """Insert or replace lnL/lnR/lnT/lnB in strict DrawingML CT_TableCellProperties XSD order."""
    tag = f'{{{NS_A}}}{edge_name}'
    old = tcPr.find(tag)
    if old is not None:
        tcPr.remove(old)
    cloned = copy.deepcopy(src_ln)
    cloned.tag = tag
    target_rank = TCPR_RANK.get(edge_name, 0)
    insert_at = len(tcPr)
    for idx, child in enumerate(list(tcPr)):
        local = child.tag.rsplit('}', 1)[-1]
        if TCPR_RANK.get(local, 99) > target_rank:
            insert_at = idx
            break
    tcPr.insert(insert_at, cloned)


def _fix_table_colspan_borders(slide_root):
    """Ensure gridSpan/rowSpan merged header rules stay continuous in PowerPoint (and valid XSD order)."""
    for tbl in slide_root.findall('.//a:tbl', NS):
        rows = tbl.findall('a:tr', NS)
        for r_idx, row in enumerate(rows):
            cells = row.findall('a:tc', NS)
            for c_idx, tc in enumerate(cells):
                rspan = int(tc.get('rowSpan', '1') or '1')
                span = int(tc.get('gridSpan', '1') or '1')
                src_pr = tc.find('a:tcPr', NS)
                if src_pr is None:
                    continue
                below_row = rows[r_idx + rspan].findall('a:tc', NS) if r_idx + rspan < len(rows) else None
                if rspan > 1:
                    src_lnb = src_pr.find('a:lnB', NS)
                    if _is_visible_line(src_lnb):
                        if r_idx + rspan - 1 < len(rows):
                            bot_cells = rows[r_idx + rspan - 1].findall('a:tc', NS)
                            for offset in range(0, max(1, span)):
                                if c_idx + offset >= len(bot_cells):
                                    break
                                b_pr = bot_cells[c_idx + offset].find('a:tcPr', NS)
                                if b_pr is None:
                                    b_pr = ET.SubElement(bot_cells[c_idx + offset], f'{{{NS_A}}}tcPr')
                                if not _is_visible_line(b_pr.find('a:lnB', NS)):
                                    _set_tcPr_border(b_pr, 'lnB', src_lnb)
                        if below_row is not None:
                            for offset in range(0, max(1, span)):
                                if c_idx + offset >= len(below_row):
                                    break
                                below = below_row[c_idx + offset]
                                b_pr = below.find('a:tcPr', NS)
                                if b_pr is None:
                                    b_pr = ET.SubElement(below, f'{{{NS_A}}}tcPr')
                                if not _is_visible_line(b_pr.find('a:lnT', NS)):
                                    _set_tcPr_border(b_pr, 'lnT', src_lnb)
                if span <= 1:
                    continue
                for edge in ('lnT', 'lnB'):
                    if edge == 'lnB' and rspan > 1:
                        continue
                    src_ln = src_pr.find(f'a:{edge}', NS)
                    if not _is_visible_line(src_ln):
                        continue
                    for offset in range(1, span):
                        if c_idx + offset >= len(cells):
                            break
                        partner = cells[c_idx + offset]
                        p_pr = partner.find('a:tcPr', NS)
                        if p_pr is None:
                            p_pr = ET.SubElement(partner, f'{{{NS_A}}}tcPr')
                        _set_tcPr_border(p_pr, edge, src_ln)
                    # PowerPoint lets the row below's explicit <a:lnT><a:noFill/> erase hMerge lnB;
                    # mirror visible lnB onto row r+rspan's top border when that row has no visible lnT.
                    if edge == 'lnB' and below_row is not None:
                        for offset in range(0, span):
                            if c_idx + offset >= len(below_row):
                                break
                            below = below_row[c_idx + offset]
                            b_pr = below.find('a:tcPr', NS)
                            if b_pr is None:
                                b_pr = ET.SubElement(below, f'{{{NS_A}}}tcPr')
                            if not _is_visible_line(b_pr.find('a:lnT', NS)):
                                _set_tcPr_border(b_pr, 'lnT', src_ln)


def _dedupe_shape_ids(slide_root):
    """Ensure every p:cNvPr/@id inside spTree is a unique positive integer (ECMA-376 §19.3.1.12).

    PptxGenJS hardcodes id="2" on every table <p:graphicFrame>, which collides with the
    first shape on slides without notes or when a slide contains 2+ tables.
    """
    tree = slide_root.find('p:cSld/p:spTree', NS)
    if tree is None:
        return 0
    cnvs = list(tree.findall('.//p:cNvPr', NS))
    used = set()
    max_id = 1
    for cnv in cnvs:
        raw = cnv.get('id')
        if raw and raw.isdigit() and int(raw) > max_id:
            max_id = int(raw)
    fixed = 0
    for cnv in cnvs:
        raw = cnv.get('id')
        val = int(raw) if (raw and raw.isdigit() and int(raw) > 0) else None
        if val is None or val in used:
            max_id += 1
            cnv.set('id', str(max_id))
            used.add(max_id)
            fixed += 1
        else:
            used.add(val)
    return fixed


def _apply_graphic_frame_names(slide_root, page_names):
    """Backfill cNvPr/@name on <p:graphicFrame> (tables/charts) for reliable data-step binding."""
    if not page_names:
        return 0
    tree = slide_root.find('p:cSld/p:spTree', NS)
    if tree is None:
        return 0
    gfs = [node for node in tree if node.tag.rsplit('}', 1)[-1] == 'graphicFrame']
    renamed = 0
    for pos, entry in enumerate(page_names):
        if isinstance(entry, str):
            idx, name = pos, entry
        elif isinstance(entry, dict):
            idx, name = entry.get('gf_index'), entry.get('name')
        else:
            continue
        if type(idx) is int and 0 <= idx < len(gfs) and name:
            cnv = gfs[idx].find('p:nvGraphicFramePr/p:cNvPr', NS)
            if cnv is not None:
                cnv.set('name', name)
                renamed += 1
    return renamed


def _fix_cjk_and_shadows(slide_root, default_cjk_font, latin_to_ea=None, shape_ea_runs=None, shape_latin_to_ea=None):
    fixed_runs = 0
    fixed_shadows = 0
    ea_paired = 0
    l2e = latin_to_ea or {}
    s_runs = shape_ea_runs or {}
    s_l2e = shape_latin_to_ea or {}

    def process_runs(runs, per_runs=None, per_l2e=None):
        nonlocal fixed_runs, ea_paired
        use_idx = isinstance(per_runs, list) and len(per_runs) == len(runs)
        pl2e = per_l2e or {}
        for idx, run in enumerate(runs):
            txt = ''.join((t.text or '') for t in run.findall('a:t', NS))
            if not CJK.search(txt):
                continue
            rpr = run.find('a:rPr', NS)
            if rpr is None:
                rpr = ET.Element(f'{{{NS_A}}}rPr')
                run.insert(0, rpr)
            lang = rpr.get('lang') or ''
            if not lang.lower().startswith(('zh', 'ja', 'ko')):
                rpr.set('lang', 'zh-CN')
                fixed_runs += 1
            latin = rpr.find('a:latin', NS)
            latin_face = latin.get('typeface', '') if latin is not None else ''
            desired_ea = None
            explicit_override = False
            if use_idx and per_runs[idx]:
                desired_ea = per_runs[idx]
                explicit_override = True
            elif latin_face and CJK_FONT_RE.search(latin_face):
                desired_ea = latin_face
            elif latin_face and latin_face in pl2e:
                desired_ea = pl2e[latin_face]
                explicit_override = True
            elif latin_face and latin_face in l2e:
                desired_ea = l2e[latin_face]
            elif default_cjk_font:
                desired_ea = default_cjk_font

            ea = rpr.find('a:ea', NS)
            if ea is None and desired_ea:
                # CT_TextCharacterProperties XSD order: ea precedes cs, sym, hlinkClick, hlinkMouseOver, rtl, extLst.
                ea = ET.Element(f'{{{NS_A}}}ea')
                ea.set('typeface', desired_ea)
                insert_at = len(rpr)
                for c_idx, ch in enumerate(list(rpr)):
                    if ch.tag.rsplit('}', 1)[-1] in ('cs', 'sym', 'hlinkClick', 'hlinkMouseOver', 'rtl', 'extLst'):
                        insert_at = c_idx
                        break
                rpr.insert(insert_at, ea)
                ea_paired += 1
            elif ea is not None and desired_ea:
                cur_ea = ea.get('typeface') or ''
                if not cur_ea or not CJK_FONT_RE.search(cur_ea) or (explicit_override and cur_ea != desired_ea):
                    ea.set('typeface', desired_ea)
                    ea_paired += 1

    visited_runs = set()
    for container in list(slide_root.findall('.//p:sp', NS)) + list(slide_root.findall('.//p:graphicFrame', NS)):
        cnv = container.find('.//p:cNvPr', NS)
        obj_name = cnv.get('name', '') if cnv is not None else ''
        c_runs = container.findall('.//a:r', NS)
        for r in c_runs:
            visited_runs.add(id(r))
        process_runs(c_runs, s_runs.get(obj_name), s_l2e.get(obj_name))

    stray_runs = [r for r in slide_root.findall('.//a:r', NS) if id(r) not in visited_runs]
    if stray_runs:
        process_runs(stray_runs)

    for sp in slide_root.findall('.//p:sp', NS):
        spPr = sp.find('p:spPr', NS)
        if spPr is None:
            continue
        if spPr.find('a:effectLst', NS) is None and spPr.find('a:effectDag', NS) is None:
            # CT_ShapeProperties XSD order: effectLst precedes scene3d, sp3d, and extLst.
            eff = ET.Element(f'{{{NS_A}}}effectLst')
            insert_at = len(spPr)
            for idx, ch in enumerate(list(spPr)):
                if ch.tag.rsplit('}', 1)[-1] in ('scene3d', 'sp3d', 'extLst'):
                    insert_at = idx
                    break
            spPr.insert(insert_at, eff)
            fixed_shadows += 1

    _fix_table_colspan_borders(slide_root)
    return fixed_runs, fixed_shadows, ea_paired


def _ensure_mc_ignorable(slide_root, prefix):
    key = f'{{{NS_MC}}}Ignorable'
    tokens = [t for t in (slide_root.get(key) or '').split() if t]
    if prefix not in tokens:
        tokens.append(prefix)
        slide_root.set(key, ' '.join(tokens))


def _inject_transition(slide_root, spec):
    """Inject native PowerPoint Morph (with safe fade fallback) or fade transition in strict CT_Slide XSD order."""
    if not spec or not isinstance(spec, dict):
        return 0
    kind = str(spec.get('type', '')).strip().lower()
    if kind not in ('morph', 'fade'):
        return 0
    dur = max(150, min(3000, int(spec.get('duration_ms', 800))))
    spd = 'fast' if dur <= 450 else ('slow' if dur >= 1200 else 'med')

    # Remove any existing transition / transition AlternateContent first
    for child in list(slide_root):
        local = child.tag.rsplit('}', 1)[-1]
        if local == 'transition':
            slide_root.remove(child)
        elif local == 'AlternateContent' and child.find('.//p:transition', NS) is not None:
            slide_root.remove(child)

    if kind == 'morph':
        option = spec.get('option', 'byObject')
        if option not in ('byObject', 'byWord', 'byChar'):
            option = 'byObject'
        node = ET.Element(f'{{{NS_MC}}}AlternateContent')
        choice = ET.SubElement(node, f'{{{NS_MC}}}Choice', Requires='p159')
        tr = ET.SubElement(choice, f'{{{NS_P}}}transition', spd=spd)
        tr.set(f'{{{NS_P14}}}dur', str(dur))
        ET.SubElement(tr, f'{{{NS_P159}}}morph', option=option)
        fb = ET.SubElement(node, f'{{{NS_MC}}}Fallback')
        fb_tr = ET.SubElement(fb, f'{{{NS_P}}}transition', spd=spd)
        ET.SubElement(fb_tr, f'{{{NS_P}}}fade')
    else:
        node = ET.Element(f'{{{NS_P}}}transition', spd=spd)
        node.set(f'{{{NS_P14}}}dur', str(dur))
        ET.SubElement(node, f'{{{NS_P}}}fade')

    _ensure_mc_ignorable(slide_root, 'p14')

    # Strict CT_Slide order: cSld -> clrMapOvr -> transition/AlternateContent -> timing -> extLst
    insert_at = len(slide_root)
    for idx, ch in enumerate(list(slide_root)):
        local = ch.tag.rsplit('}', 1)[-1]
        if local in ('timing', 'extLst'):
            insert_at = idx
            break
    slide_root.insert(insert_at, node)
    return 1


def _apply_morph_renames(slide_root, page_morphs):
    """Apply !! PowerPoint Morph matching names AFTER SVG/math/EA/step binding via unique internal names."""
    if not page_morphs:
        return 0
    renamed = 0
    for cnv in slide_root.findall('.//p:cNvPr', NS):
        old_name = cnv.get('name', '')
        target = page_morphs.get(old_name)
        if not target:
            continue
        m = re.search(r'(PC_CHROME::(?:[0-9A-Fa-f]{6}|NONE)::)', old_name)
        if m:
            cur_descr = (cnv.get('descr') or '').strip()
            if m.group(1) not in cur_descr:
                cnv.set('descr', f'{cur_descr} {m.group(1)}'.strip())
        cnv.set('name', target)
        renamed += 1
    return renamed


def _tag_slide_bg_hint(slide_root, bg_hex):
    """Store base scenic backdrop RGB hint in p:cSld/@name so audit_pptx can verify contrast over blipFill."""
    if not bg_hex:
        return
    clean = re.sub(r'^#', '', str(bg_hex)).strip().upper()
    if not re.fullmatch(r'[0-9A-F]{6}', clean):
        return
    csld = slide_root.find('p:cSld', NS)
    if csld is None:
        return
    if csld.find('p:bg/p:bgPr/a:blipFill', NS) is None:
        return
    cur = csld.get('name', '').strip()
    base = re.sub(r'\s*\[bg:#[0-9A-Fa-f]{6}\]$', '', cur)
    csld.set('name', f'{base} [bg:#{clean}]'.strip())


def _inject_math(slide_root, math_map, cjk_font='Microsoft YaHei'):
    injected = 0
    for sp in slide_root.findall('.//p:sp', NS):
        cnv = sp.find('p:nvSpPr/p:cNvPr', NS)
        if cnv is None:
            continue
        name = cnv.get('name', '')
        spec = math_map.get(name)
        if not spec:
            continue
        tx = sp.find('p:txBody', NS)
        if tx is None:
            continue
        paras = tx.findall('a:p', NS)
        para = paras[0] if paras else ET.SubElement(tx, f'{{{NS_A}}}p')
        for extra in paras[1:]:
            tx.remove(extra)
        for child in list(para):
            if child.tag != f'{{{NS_A}}}pPr':
                para.remove(child)
        alt = build_alt_content(spec['latex'], size_pt=spec.get('size_pt', 20.0),
                                color_hex=spec.get('color', '17202A'), cjk_font=cjk_font,
                                align=spec.get('align', 'left'))
        para.append(alt)
        injected += 1
    return injected


def _sanitize_svg_bytes(raw_bytes):
    """Replace variable CJK and Latin fonts that Windows PowerPoint's <asvg:svgBlip> renderer mangles."""
    try:
        text = raw_bytes.decode('utf-8')
        sanitized = re.sub(r'Noto Sans SC|Noto Serif SC|Source Han Sans SC|Source Han Serif SC', 'Microsoft YaHei', text, flags=re.IGNORECASE)
        sanitized = re.sub(r'\b(?:Bahnschrift(?:\s+(?:Light|SemiLight|SemiBold|Bold|Condensed|SemiCondensed))?|Inter|Segoe UI Variable(?:\s+\w+)?)\b', 'Segoe UI', sanitized, flags=re.IGNORECASE)
        sanitized = re.sub(r'\b(?:Cascadia Code|Cascadia Mono)\b', 'Consolas', sanitized, flags=re.IGNORECASE)
        return sanitized.encode('utf-8')
    except UnicodeDecodeError:
        return raw_bytes


def _attach_svgs(slide_root, slide_part, rels_bytes, svg_map, added_media):
    """Attach <asvg:svgBlip> inside <a:blip> for tagged pictures (with VF font sanitization)."""
    if not svg_map:
        return rels_bytes, 0
    ET.register_namespace('', NS_REL)
    rels_root = ET.fromstring(rels_bytes) if rels_bytes else ET.Element(f'{{{NS_REL}}}Relationships')
    attached = 0
    for pic in slide_root.findall('.//p:pic', NS):
        cnv = pic.find('p:nvPicPr/p:cNvPr', NS)
        if cnv is None:
            continue
        svg_path_str = svg_map.get(cnv.get('name', ''))
        if not svg_path_str:
            continue
        svg_file = Path(svg_path_str)
        if not svg_file.is_file():
            continue
        blip = pic.find('p:blipFill/a:blip', NS)
        if blip is None:
            continue
        media_name = f'ppt/media/pc_vec_{len(added_media) + 1:03d}.svg'
        added_media[media_name] = _sanitize_svg_bytes(svg_file.read_bytes())
        rid = _next_rel_id(rels_root)
        rel_target = posixpath.relpath(media_name, posixpath.dirname(slide_part))
        ET.SubElement(rels_root, f'{{{NS_REL}}}Relationship', Id=rid, Type=IMG_REL_TYPE, Target=rel_target)
        ext_lst = blip.find('a:extLst', NS)
        if ext_lst is None:
            ext_lst = ET.SubElement(blip, f'{{{NS_A}}}extLst')
        ext = ET.SubElement(ext_lst, f'{{{NS_A}}}ext', uri=SVG_EXT_URI)
        ET.SubElement(ext, f'{{{NS_ASVG}}}svgBlip', {f'{{{NS_R}}}embed': rid})
        attached += 1
    if not attached:
        return rels_bytes, 0
    return ET.tostring(rels_root, encoding='utf-8', xml_declaration=True), attached


def _collect_step_plan(slide_root, page_num, default_effect='fade', default_duration=280):
    tree = slide_root.find('p:cSld/p:spTree', NS)
    if tree is None:
        return None
    buckets = {}
    for node in tree:
        kind = node.tag.rsplit('}', 1)[-1]
        if kind not in ('sp', 'pic', 'graphicFrame', 'grpSp', 'cxnSp'):
            continue
        cnv = node.find('.//p:cNvPr', NS)
        if cnv is None:
            continue
        name = cnv.get('name', '')
        m = re.match(r'^PC_STEP::(\d+)::', name)
        if not m:
            continue
        step_no = int(m.group(1))
        if step_no <= 0:
            continue
        buckets.setdefault(step_no, []).append(int(cnv.get('id')))
    if not buckets:
        return None
    steps = [buckets[k] for k in sorted(buckets)]
    return {'page': page_num, 'effect': default_effect, 'duration_ms': default_duration, 'steps': steps}


def polish_pptx(source, output, cjk_font='Microsoft YaHei', sidecar=None, motion_out=None, apply_motion=False):
    source = Path(source).resolve()
    output = Path(output).resolve()
    if source == output or output.exists():
        raise ValueError('Output must be a new file distinct from source')
    meta = sidecar or {}
    svg_map = meta.get('svgs', {})
    math_map = meta.get('maths', {})
    gf_names = meta.get('graphic_frame_names', {})
    latin_to_ea = meta.get('latin_to_ea', {})
    shape_ea_runs = meta.get('shape_ea_runs', {})
    shape_latin_to_ea = meta.get('shape_latin_to_ea', {})
    morph_renames = meta.get('morph_renames', {})
    transitions = meta.get('transitions', {})
    bg_hints = meta.get('bg_hints', {})
    anim_effect = meta.get('animation_effect', 'fade')
    anim_dur = int(meta.get('animation_duration_ms', 280))

    changed = {}
    added_media = {}
    motion_slides = []
    stats = {
        'cjk_runs_fixed': 0, 'shadows_cleared': 0, 'ea_fonts_paired': 0,
        'svgs_attached': 0, 'maths_injected': 0, 'gf_renamed': 0,
        'ids_deduped': 0, 'transitions_injected': 0, 'morphs_renamed': 0,
    }

    with zipfile.ZipFile(source) as archive:
        parts = _slide_parts(archive)
        existing_names = set(archive.namelist())
        for page_num, part in enumerate(parts, 1):
            raw = archive.read(part)
            _register_all_namespaces(raw)
            root = ET.fromstring(raw)
            p_key = str(page_num)
            stats['gf_renamed'] += _apply_graphic_frame_names(root, gf_names.get(p_key))
            stats['maths_injected'] += _inject_math(root, math_map, cjk_font=cjk_font)
            r_fix, s_fix, ea_fix = _fix_cjk_and_shadows(
                root, cjk_font, latin_to_ea=latin_to_ea,
                shape_ea_runs=shape_ea_runs.get(p_key),
                shape_latin_to_ea=shape_latin_to_ea.get(p_key),
            )
            stats['cjk_runs_fixed'] += r_fix
            stats['shadows_cleared'] += s_fix
            stats['ea_fonts_paired'] += ea_fix
            stats['ids_deduped'] += _dedupe_shape_ids(root)
            stats['transitions_injected'] += _inject_transition(root, transitions.get(p_key))
            _tag_slide_bg_hint(root, bg_hints.get(p_key))

            rel_part = posixpath.join(posixpath.dirname(part), '_rels', posixpath.basename(part) + '.rels')
            rel_raw = archive.read(rel_part) if rel_part in existing_names else None
            new_rel_raw, svg_count = _attach_svgs(root, part, rel_raw, svg_map, added_media)
            stats['svgs_attached'] += svg_count
            if svg_count:
                changed[rel_part] = new_rel_raw

            plan_entry = _collect_step_plan(root, page_num, anim_effect, anim_dur)
            if plan_entry:
                motion_slides.append(plan_entry)

            stats['morphs_renamed'] += _apply_morph_renames(root, morph_renames.get(p_key))

            changed[part] = ET.tostring(root, encoding='utf-8', xml_declaration=True)

        if added_media:
            changed['[Content_Types].xml'] = _ensure_svg_content_type(archive.read('[Content_Types].xml'))

        needs_anim = bool(apply_motion and motion_slides)
        stage_out = output if not needs_anim else output.with_name(output.stem + '.__pre_anim.pptx')
        stage_out.parent.mkdir(parents=True, exist_ok=True)
        try:
            with zipfile.ZipFile(stage_out, 'w', compression=zipfile.ZIP_DEFLATED) as out_zip:
                for item in archive.infolist():
                    out_zip.writestr(item, changed.get(item.filename, archive.read(item.filename)))
                for rel_part, data in changed.items():
                    if rel_part not in existing_names:
                        out_zip.writestr(rel_part, data)
                for media_name, data in added_media.items():
                    out_zip.writestr(media_name, data)

            motion_plan = {'slides': motion_slides} if motion_slides else None
            if motion_out:
                mpath = Path(motion_out)
                if motion_plan:
                    mpath.parent.mkdir(parents=True, exist_ok=True)
                    mpath.write_text(json.dumps(motion_plan, ensure_ascii=False, indent=2), encoding='utf-8')
                elif mpath.exists():
                    mpath.unlink()
            if needs_anim:
                animate(stage_out, output, motion_plan)
                stats['animated_slides'] = [s['page'] for s in motion_slides]
            else:
                stats['animated_slides'] = []
        finally:
            if needs_anim and stage_out.exists():
                stage_out.unlink(missing_ok=True)

    stats['output'] = str(output)
    return stats


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('-o', '--output', type=Path, required=True)
    parser.add_argument('--cjk-font', default='Microsoft YaHei')
    parser.add_argument('--sidecar', type=Path, help='Optional JSON manifest of svgs/maths/graphic_frame_names/animation')
    parser.add_argument('--motion-out', type=Path, help='Optional path to write derived motion.json')
    parser.add_argument('--apply-motion', action='store_true', help='Inject native click animations automatically')
    args = parser.parse_args()
    sidecar = json.loads(args.sidecar.read_text(encoding='utf-8')) if args.sidecar else None
    result = polish_pptx(args.source, args.output, args.cjk_font, sidecar, args.motion_out, args.apply_motion)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
