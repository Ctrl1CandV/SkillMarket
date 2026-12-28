#!/usr/bin/env python3
"""Inspect PPTX structure, typography, geometry collisions, contrast and rhythm.

Deterministic structural pre-flight; does not replace inspecting real rendered PNGs.
"""
import argparse
import colorsys
import hashlib
import json
import math
from pathlib import Path
import posixpath
import re
import sys
from xml.etree import ElementTree as ET
import zipfile

NS = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
      'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
      'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      'c': 'http://schemas.openxmlformats.org/drawingml/2006/chart'}
REL = '{http://schemas.openxmlformats.org/package/2006/relationships}'
EMU = 914400
IDENTITY = (1, 0, 0, 1, 0, 0)
CJK = re.compile('[　-〿㐀-鿿豈-﫿＀-￯]')
EAST_ASIAN = ('zh', 'ja', 'ko')


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def multiply(m, n):
    a, b, c, d, e, f = m
    g, h, i, j, k, l = n
    return (a*g+c*h, b*g+d*h, a*i+c*j, b*i+d*j, a*k+c*l+e, b*k+d*l+f)


def point(m, x, y):
    a, b, c, d, e, f = m
    return (a*x+c*y+e, b*x+d*y+f)


def translate(x, y):
    return (1, 0, 0, 1, x, y)


def rotate_flip(xfrm, cx, cy):
    angle = math.radians(float(xfrm.get('rot', 0)) / 60000)
    cosine, sine = math.cos(angle), math.sin(angle)
    fx = -1 if xfrm.get('flipH') in ('1', 'true') else 1
    fy = -1 if xfrm.get('flipV') in ('1', 'true') else 1
    transform = (cosine*fx, sine*fx, -sine*fy, cosine*fy, 0, 0)
    return multiply(multiply(translate(cx, cy), transform), translate(-cx, -cy))


def values(xfrm, name, keys):
    node = xfrm.find('a:' + name, NS)
    if node is None:
        return None
    return tuple(float(node.get(k, 0)) for k in keys)


def geometry(xfrm, parent):
    if xfrm is None:
        return None
    off, ext = values(xfrm, 'off', ('x', 'y')), values(xfrm, 'ext', ('cx', 'cy'))
    if off is None or ext is None:
        return None
    x, y = off
    w, h = ext
    matrix = multiply(parent, rotate_flip(xfrm, x+w/2, y+h/2))
    corners = [point(matrix, xx, yy) for xx, yy in ((x, y), (x+w, y), (x, y+h), (x+w, y+h))]
    return [min(p[0] for p in corners), min(p[1] for p in corners),
            max(p[0] for p in corners), max(p[1] for p in corners)]


def group_matrix(xfrm, parent):
    if xfrm is None:
        return parent
    off, ext = values(xfrm, 'off', ('x', 'y')), values(xfrm, 'ext', ('cx', 'cy'))
    child_off = values(xfrm, 'chOff', ('x', 'y'))
    child_ext = values(xfrm, 'chExt', ('cx', 'cy'))
    if None in (off, ext, child_off, child_ext) or 0 in child_ext:
        return None
    x, y = off
    w, h = ext
    sx, sy = w/child_ext[0], h/child_ext[1]
    mapped = multiply(translate(x, y), multiply((sx, 0, 0, sy, 0, 0), translate(-child_off[0], -child_off[1])))
    rotated = multiply(rotate_flip(xfrm, x+w/2, y+h/2), mapped)
    return multiply(parent, rotated)


def shapes(tree, parent=IDENTITY):
    if tree is None:
        return
    for node in tree:
        kind = node.tag.rsplit('}', 1)[-1]
        if kind == 'grpSp':
            matrix = group_matrix(node.find('p:grpSpPr/a:xfrm', NS), parent)
            if matrix is None:
                yield node, None, 'unmeasured_group'
            else:
                yield from shapes(node, matrix)
        elif kind in ('sp', 'pic', 'graphicFrame', 'cxnSp'):
            xfrm = node.find('p:spPr/a:xfrm', NS)
            if xfrm is None:
                xfrm = node.find('p:xfrm', NS)
            yield node, geometry(xfrm, parent), kind


def relationships(archive, part):
    relpath = posixpath.join(posixpath.dirname(part), '_rels', posixpath.basename(part) + '.rels')
    if relpath not in archive.namelist():
        return {}
    root = ET.fromstring(archive.read(relpath))
    return {r.get('Id'): {
        'target': posixpath.normpath(posixpath.join(posixpath.dirname(part), r.get('Target', ''))).lstrip('/'),
        'type': r.get('Type', ''), 'external': r.get('TargetMode') == 'External'
    } for r in root.findall(REL + 'Relationship')}


def animation_info(slide):
    timing = slide.findall('.//p:timing', NS)
    targets = [node.get('spid') for branch in timing for node in branch.findall('.//p:spTgt', NS)]
    click_effects = [node for branch in timing for node in branch.findall('.//p:cTn', NS)
                     if node.get('nodeType') == 'clickEffect']
    object_ids = []
    for node in slide.iter():
        if node.tag.rsplit('}', 1)[-1] in ('sp', 'pic', 'graphicFrame', 'grpSp', 'cxnSp'):
            identity = node.find('.//p:cNvPr', NS)
            if identity is not None:
                object_ids.append(identity.get('id'))
    time_ids = [[node.get('id') for node in branch.findall('.//p:cTn', NS)] for branch in timing]
    return {'has_timing': bool(timing), 'click_effects': len(click_effects),
            'animated_object_ids': sorted(set(targets)),
            'entrance_effects': len([node for branch in timing for node in branch.findall('.//p:cTn', NS)
                                     if node.get('presetClass') == 'entr']),
            'has_transition': bool(slide.findall('.//p:transition', NS)),
            'invalid_target_ids': sorted(set(targets) - set(object_ids)),
            'duplicate_time_ids': any(len(ids) != len(set(ids)) for ids in time_ids),
            'ambiguous_target_ids': sorted({item for item in targets if object_ids.count(item) > 1})}


def type_scale(slide, canvas_width_in):
    """Characters per explicit run size, scaled to a 13.333 in wide canvas."""
    scale = 13.333 / canvas_width_in if canvas_width_in else 1.0
    by_size, unsized = {}, 0
    for run in slide.findall('.//a:r', NS):
        chars = len(''.join((t.text or '') for t in run.findall('a:t', NS)).strip())
        if not chars:
            continue
        props = run.find('a:rPr', NS)
        size = props.get('sz') if props is not None else None
        if size:
            key = round(int(size) / 100 * scale, 1)
            by_size[key] = by_size.get(key, 0) + chars
        else:
            unsized += chars
    return by_size, unsized


def title_size(page_shapes, canvas_height, scale):
    """Largest explicit run size in the top quarter (4+ chars), or display title (>=32 pt, 4+ chars; or >=48 pt monumental stat, 2+ chars) in the upper 65%."""
    best = None
    for node, bounds, kind in page_shapes:
        if kind != 'sp' or not bounds or bounds[1] > canvas_height * 0.65:
            continue
        in_top_band = bounds[1] <= canvas_height * 0.25
        for run in node.findall('.//a:r', NS):
            props = run.find('a:rPr', NS)
            chars = len(''.join(t.text or '' for t in run.findall('a:t', NS)).strip())
            if props is None or not props.get('sz'):
                continue
            size = round(int(props.get('sz')) / 100 * scale, 1)
            if (chars >= 4 and (in_top_band or size >= 32.0)) or (chars >= 2 and size >= 48.0):
                best = size if best is None else max(best, size)
    return best


def default_language(presentation):
    for path in ('p:defaultTextStyle/a:defPPr/a:defRPr', 'p:defaultTextStyle/a:lvl1pPr/a:defRPr'):
        node = presentation.find(path, NS)
        if node is not None and node.get('lang'):
            return node.get('lang')
    return None


def cjk_runs_without_east_asian_language(slide, default_lang):
    count, example = 0, None
    for run in slide.findall('.//a:r', NS):
        if not CJK.search(''.join(t.text or '' for t in run.findall('a:t', NS))):
            continue
        props = run.find('a:rPr', NS)
        lang = (props.get('lang') if props is not None else None) or default_lang
        if not lang or not lang.lower().startswith(EAST_ASIAN):
            count += 1
            example = example or (lang or 'missing')
    return count, example


def _hex_to_rgb(hex_val):
    if not hex_val or len(hex_val) != 6:
        return None
    try:
        return (int(hex_val[0:2], 16), int(hex_val[2:4], 16), int(hex_val[4:6], 16))
    except ValueError:
        return None


def _rel_lum(rgb):
    def f(v):
        v /= 255.0
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2])


def _contrast_ratio(rgb1, rgb2):
    l1, l2 = _rel_lum(rgb1), _rel_lum(rgb2)
    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)


def _load_theme_colors(archive):
    """Parse ppt/theme/theme1.xml clrScheme into a map of scheme names -> RGB tuples."""
    colors = {}
    candidates = [n for n in archive.namelist() if re.match(r'^ppt/theme/theme\d+\.xml$', n)]
    if not candidates:
        return colors
    candidates.sort()
    try:
        root = ET.fromstring(archive.read(candidates[0]))
    except (KeyError, ET.ParseError):
        return colors
    scheme = root.find('.//a:clrScheme', NS)
    if scheme is None:
        return colors
    for child in scheme:
        key = child.tag.rsplit('}', 1)[-1]
        srgb = child.find('a:srgbClr', NS)
        sysclr = child.find('a:sysClr', NS)
        rgb = None
        if srgb is not None:
            rgb = _hex_to_rgb(srgb.get('val'))
        elif sysclr is not None:
            rgb = _hex_to_rgb(sysclr.get('lastClr'))
        if rgb is not None:
            colors[key] = rgb
    for alias, target in (('tx1', 'dk1'), ('bg1', 'lt1'), ('tx2', 'dk2'), ('bg2', 'lt2')):
        if target in colors and alias not in colors:
            colors[alias] = colors[target]
    return colors


def _apply_color_transforms(rgb, clr_el):
    r, g, b = rgb
    alpha = clr_el.find('a:alpha', NS)
    if alpha is not None:
        try:
            if int(alpha.get('val', '100000')) < 85000:
                return None
        except ValueError:
            pass
    tint = clr_el.find('a:tint', NS)
    if tint is not None:
        try:
            t = int(tint.get('val', '100000')) / 100000.0
            r = round(r * t + 255 * (1 - t))
            g = round(g * t + 255 * (1 - t))
            b = round(b * t + 255 * (1 - t))
        except ValueError:
            pass
    shade = clr_el.find('a:shade', NS)
    if shade is not None:
        try:
            s = int(shade.get('val', '100000')) / 100000.0
            r, g, b = round(r * s), round(g * s), round(b * s)
        except ValueError:
            pass
    lum_mod = clr_el.find('a:lumMod', NS)
    lum_off = clr_el.find('a:lumOff', NS)
    if lum_mod is not None or lum_off is not None:
        try:
            h, l, s = colorsys.rgb_to_hls(r / 255.0, g / 255.0, b / 255.0)
            if lum_mod is not None:
                l *= int(lum_mod.get('val', '100000')) / 100000.0
            if lum_off is not None:
                l += int(lum_off.get('val', '0')) / 100000.0
            l = max(0.0, min(1.0, l))
            rr, gg, bb = colorsys.hls_to_rgb(h, l, s)
            r, g, b = round(rr * 255), round(gg * 255), round(bb * 255)
        except ValueError:
            pass
    return (max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)))


def _color_from_container(node, theme_colors=None):
    if node is None:
        return None
    srgb = node.find('a:srgbClr', NS)
    if srgb is not None:
        rgb = _hex_to_rgb(srgb.get('val'))
        return _apply_color_transforms(rgb, srgb) if rgb is not None else None
    sch = node.find('a:schemeClr', NS)
    if sch is not None and theme_colors:
        base = theme_colors.get(sch.get('val'))
        return _apply_color_transforms(base, sch) if base is not None else None
    return None


def _solid_fill_rgb(node, theme_colors=None):
    if node is None:
        return None
    sf = node.find('a:solidFill', NS)
    if sf is None:
        return None
    return _color_from_container(sf, theme_colors)


def _bg_from_tree(root, theme_colors=None):
    if root is None:
        return None
    csld = root.find('p:cSld', NS)
    if csld is None:
        return None
    bg = csld.find('p:bg', NS)
    if bg is None:
        return None
    bg_pr = bg.find('p:bgPr', NS)
    rgb = _solid_fill_rgb(bg_pr, theme_colors)
    if rgb is not None:
        return rgb
    if bg_pr is not None and bg_pr.find('a:blipFill', NS) is not None:
        m = re.search(r'\[bg:#([0-9A-Fa-f]{6})\]', csld.get('name', ''))
        if m:
            return _hex_to_rgb(m.group(1).upper())
        return 'IMAGE_BG'
    return _color_from_container(bg.find('p:bgRef', NS), theme_colors)


def _chrome_bg_rgb(node):
    """Extract declared fallback RGB from PC_CHROME::<HEX>::... in cNvPr/@name or @descr."""
    cnv = node.find('.//p:cNvPr', NS)
    if cnv is None:
        return None
    for attr in (cnv.get('name', ''), cnv.get('descr', '')):
        m = re.search(r'PC_CHROME::([0-9A-Fa-f]{6})::', attr or '')
        if m:
            return _hex_to_rgb(m.group(1).upper())
    return None


def _is_chrome_surface(node, kind):
    if kind != 'pic':
        return False
    cnv = node.find('.//p:cNvPr', NS)
    if cnv is None:
        return False
    return 'PC_CHROME::' in (cnv.get('name', '') or '') or 'PC_CHROME::' in (cnv.get('descr', '') or '')


def _slide_bg_rgb(archive, slide, slide_rels, theme_colors=None):
    """Resolve slide background color with slide -> slideLayout -> slideMaster fallback."""
    rgb = _bg_from_tree(slide, theme_colors)
    if rgb is not None:
        return rgb
    layout_part = None
    for rel in slide_rels.values():
        if not rel['external'] and rel['type'].endswith('/slideLayout') and rel['target'] in archive.namelist():
            layout_part = rel['target']
            break
    if layout_part:
        try:
            layout = ET.fromstring(archive.read(layout_part))
            rgb = _bg_from_tree(layout, theme_colors)
            if rgb is not None:
                return rgb
            layout_rels = relationships(archive, layout_part)
            for rel in layout_rels.values():
                if not rel['external'] and rel['type'].endswith('/slideMaster') and rel['target'] in archive.namelist():
                    master = ET.fromstring(archive.read(rel['target']))
                    rgb = _bg_from_tree(master, theme_colors)
                    if rgb is not None:
                        return rgb
                    break
        except (KeyError, ET.ParseError):
            pass
    return (255, 255, 255)


def _node_label(node, kind):
    cnv = node.find('.//p:cNvPr', NS)
    name = cnv.get('name', kind) if cnv is not None else kind
    txt = ''.join(t.text or '' for t in node.findall('.//a:t', NS)).strip()
    if txt:
        snippet = txt[:16] + ('…' if len(txt) > 16 else '')
        return f'{name}("{snippet}")'
    return name


def _overlap_area(a, b):
    ow = min(a[2], b[2]) - max(a[0], b[0])
    oh = min(a[3], b[3]) - max(a[1], b[1])
    return (ow, oh, ow * oh) if (ow > 0 and oh > 0) else (0.0, 0.0, 0.0)


def detect_overlaps(page_shapes, width, height, theme_colors=None):
    """Detect genuine foreground AABB collisions while ignoring backdrop containers behind text."""
    canvas_area = width * height
    items = []
    for idx, (node, bounds, kind) in enumerate(page_shapes):
        if not bounds or kind == 'unmeasured_group':
            continue
        eff_bounds = list(bounds)
        if kind == 'cxnSp':
            # Inflate zero/hairline thickness on strictly horizontal or vertical connectors so crossings are measurable.
            min_thick = EMU * 0.06
            if eff_bounds[2] - eff_bounds[0] < min_thick:
                mid = (eff_bounds[0] + eff_bounds[2]) / 2.0
                eff_bounds[0], eff_bounds[2] = mid - min_thick / 2.0, mid + min_thick / 2.0
            if eff_bounds[3] - eff_bounds[1] < min_thick:
                mid = (eff_bounds[1] + eff_bounds[3]) / 2.0
                eff_bounds[1], eff_bounds[3] = mid - min_thick / 2.0, mid + min_thick / 2.0
        w = eff_bounds[2] - eff_bounds[0]
        h = eff_bounds[3] - eff_bounds[1]
        area = w * h
        if area <= 0:
            continue
        # Skip full-slide backgrounds
        if w >= width * 0.90 and h >= height * 0.90:
            continue
        has_text = bool(''.join(t.text or '' for t in node.findall('.//a:t', NS)).strip())
        # Thin rules / accent bars (thickness < 0.08 in) are structural dividers, not collision bodies unless crossing text
        is_thin = (kind != 'cxnSp') and (min(w, h) < EMU * 0.08)
        is_chrome = _is_chrome_surface(node, kind)
        role = 'text' if (kind == 'sp' and has_text) else (
            'connector' if kind == 'cxnSp' else (
                'container' if is_chrome else (
                    'media' if kind in ('pic', 'graphicFrame') else (
                        'rule' if is_thin else 'container'))))
        opaque_fill = (role == 'container') and (is_chrome or _solid_fill_rgb(node.find('p:spPr', NS), theme_colors) is not None)
        items.append({'z': idx, 'node': node, 'bounds': eff_bounds, 'kind': kind,
                      'role': role, 'area': area, 'opaque_fill': opaque_fill, 'label': _node_label(node, kind)})

    collisions = []
    pad = EMU * 0.06
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            a, b = items[i], items[j]
            # Opaque container stacked ABOVE text in z-order occludes the text!
            if a['role'] == 'text' and b['role'] == 'container':
                if b['opaque_fill']:
                    ow, oh, oarea = _overlap_area(a['bounds'], b['bounds'])
                    if ow > pad and oh > pad and oarea / a['area'] > 0.15:
                        collisions.append((b['label'], a['label'], 'container_occludes_text'))
                continue
            if a['role'] == 'container' or b['role'] == 'container':
                continue
            if a['role'] == 'rule' and b['role'] == 'rule':
                continue
            if (a['role'] == 'rule' and b['role'] == 'media') or (b['role'] == 'rule' and a['role'] == 'media'):
                continue
            ow, oh, oarea = _overlap_area(a['bounds'], b['bounds'])
            if oarea <= 0:
                continue
            # Connector crossing text (horizontal, vertical, or diagonal arrow-through-label bug)
            if {a['role'], b['role']} == {'connector', 'text'}:
                text_item = a if a['role'] == 'text' else b
                if min(ow, oh) >= EMU * 0.03 and (oarea / text_item['area'] > 0.04 or max(ow, oh) > EMU * 0.22):
                    collisions.append((a['label'], b['label'], 'connector_crosses_text'))
                continue
            if {a['role'], b['role']} == {'rule', 'text'}:
                text_item = a if a['role'] == 'text' else b
                rule_item = a if a['role'] == 'rule' else b
                ry = (rule_item['bounds'][1] + rule_item['bounds'][3]) / 2
                ty0, ty1 = text_item['bounds'][1], text_item['bounds'][3]
                if ty0 + (ty1 - ty0) * 0.22 < ry < ty1 - (ty1 - ty0) * 0.22 and ow > EMU * 0.2:
                    collisions.append((a['label'], b['label'], 'rule_cuts_text'))
                continue
            if a['role'] == 'connector' or b['role'] == 'connector':
                continue
            # Skip full-bleed cover image (>65% of canvas) behind text
            if {a['role'], b['role']} == {'media', 'text'}:
                media_item = a if a['role'] == 'media' else b
                if media_item['kind'] == 'pic' and media_item['area'] > canvas_area * 0.65 and media_item['z'] < (b['z'] if media_item is a else a['z']):
                    continue
            if ow > pad and oh > pad:
                smaller = min(a['area'], b['area'])
                if oarea / smaller > 0.12:
                    collisions.append((a['label'], b['label'], f'{a["role"]}_vs_{b["role"]}'))
    return collisions[:8]


def detect_low_contrast(page_shapes, canvas_width_in, bg_rgb, theme_colors=None):
    """Check explicit text contrast (shapes, tables, and inline highlights) against effective background."""
    scale = 13.333 / canvas_width_in if canvas_width_in else 1.0
    fills = []
    for z, (node, bounds, kind) in enumerate(page_shapes):
        if not bounds:
            continue
        if kind == 'sp':
            rgb = _solid_fill_rgb(node.find('p:spPr', NS), theme_colors)
            if rgb is not None:
                fills.append((z, bounds, rgb))
        elif _is_chrome_surface(node, kind):
            rgb = _chrome_bg_rgb(node)
            if rgb is not None:
                fills.append((z, bounds, rgb))

    def backdrop_below(z, bounds):
        cx = (bounds[0] + bounds[2]) / 2
        cy = (bounds[1] + bounds[3]) / 2
        for fz, fb, frgb in reversed(fills):
            if fz < z and fb[0] <= cx <= fb[2] and fb[1] <= cy <= fb[3]:
                return frgb
        return None if bg_rgb == 'IMAGE_BG' else bg_rgb

    def check_runs(runs, default_bg, issues):
        for run in runs:
            txt = ''.join(t.text or '' for t in run.findall('a:t', NS)).strip()
            if len(txt) < 2:
                continue
            rpr = run.find('a:rPr', NS)
            fg = _solid_fill_rgb(rpr, theme_colors)
            if fg is None:
                continue
            hl = _color_from_container(rpr.find('a:highlight', NS), theme_colors) if rpr is not None else None
            eff = hl if hl is not None else default_bg
            if eff is None:
                continue
            sz = rpr.get('sz') if rpr is not None else None
            pt = (int(sz) / 100.0 * scale) if sz else 18.0
            bold = (rpr.get('b') in ('1', 'true')) if rpr is not None else False
            large = pt >= 24.0 or (pt >= 18.0 and bold)
            ratio = _contrast_ratio(fg, eff)
            threshold = 3.0 if large else 4.5
            if ratio < threshold:
                issues.append({'text': txt[:18], 'ratio': round(ratio, 2), 'pt': round(pt, 1)})
                if len(issues) >= 5:
                    return True
        return False

    issues = []
    for z, (node, bounds, kind) in enumerate(page_shapes):
        if not bounds:
            continue
        if kind == 'sp':
            own = _solid_fill_rgb(node.find('p:spPr', NS), theme_colors)
            eff_bg = own if own is not None else backdrop_below(z, bounds)
            if check_runs(node.findall('.//a:r', NS), eff_bg, issues):
                return issues
        elif kind == 'graphicFrame':
            tbl = node.find('.//a:tbl', NS)
            if tbl is not None:
                tbl_bg = backdrop_below(z, bounds)
                for tc in tbl.findall('.//a:tc', NS):
                    cell_fill = _solid_fill_rgb(tc.find('a:tcPr', NS), theme_colors)
                    eff_bg = cell_fill if cell_fill is not None else tbl_bg
                    if check_runs(tc.findall('.//a:r', NS), eff_bg, issues):
                        return issues
    return issues


def layout_fingerprint(page_shapes, width, height, theme_colors=None):
    """6x4 occupancy + quantized block-geometry fingerprint for foreground content and card containers."""
    grid = set()
    y0, y1 = height * 0.18, height * 0.88
    band_h = y1 - y0
    cw, ch = width / 6.0, band_h / 4.0
    for node, bounds, kind in page_shapes:
        if not bounds or kind in ('unmeasured_group', 'cxnSp'):
            continue
        w, h = bounds[2] - bounds[0], bounds[3] - bounds[1]
        if w >= width * 0.90 and h >= height * 0.90:
            continue
        if bounds[3] <= y0 or bounds[1] >= y1 or min(w, h) < EMU * 0.08:
            continue
        has_text = bool(''.join(t.text or '' for t in node.findall('.//a:t', NS)).strip())
        if _is_chrome_surface(node, kind):
            if w >= width * 0.12 and h >= height * 0.10 and w <= width * 0.86:
                tag = 'C'
            else:
                continue
        elif kind in ('pic', 'graphicFrame'):
            tag = 'M'
        elif kind == 'sp' and has_text:
            tag = 'T'
        elif kind == 'sp':
            # Bounded card/panel container with explicit fill or border
            spPr = node.find('p:spPr', NS)
            has_fill = _solid_fill_rgb(spPr, theme_colors) is not None
            has_ln = spPr is not None and spPr.find('a:ln/a:solidFill', NS) is not None
            if (has_fill or has_ln) and w >= width * 0.12 and h >= height * 0.10 and w <= width * 0.86:
                tag = 'C'
            else:
                continue
        else:
            continue
        qx = round(bounds[0] / width * 6)
        qw = max(1, round(w / width * 6))
        qy = round(max(0.0, bounds[1] - y0) / band_h * 4)
        grid.add(('B', qx, qw, qy, tag))
        if tag != 'C':
            for c in range(6):
                for r in range(4):
                    cell = [c * cw, y0 + r * ch, (c + 1) * cw, y0 + (r + 1) * ch]
                    _, _, oa = _overlap_area(bounds, cell)
                    if oa > 0.18 * cw * ch:
                        grid.add(('G', c, r, tag))
    return grid


def count_card_containers(page_shapes, width, height, theme_colors=None):
    """Count bounded card-like container boxes on one slide to flag SaaS/webpage card clutter."""
    canvas_area = width * height
    count = 0
    for node, bounds, kind in page_shapes:
        if not bounds or kind in ('unmeasured_group', 'cxnSp', 'graphicFrame'):
            continue
        w, h = bounds[2] - bounds[0], bounds[3] - bounds[1]
        if w < EMU * 1.4 or h < EMU * 0.7 or w > width * 0.85 or h > height * 0.85:
            continue
        if (w * h) < canvas_area * 0.03:
            continue
        if _is_chrome_surface(node, kind):
            count += 1
        elif kind == 'sp':
            has_text = bool(''.join(t.text or '' for t in node.findall('.//a:t', NS)).strip())
            if has_text:
                continue
            spPr = node.find('p:spPr', NS)
            has_fill = _solid_fill_rgb(spPr, theme_colors) is not None
            has_ln = spPr is not None and spPr.find('a:ln/a:solidFill', NS) is not None
            if has_fill or has_ln:
                count += 1
    return count


def audit(path, expected_slides=None, text_warning=520, body_pt=16.0, small_pt=14.0, title_ratio=2.0):
    path = Path(path).resolve()
    findings, pages = [], []
    report = {'deck': str(path), 'deck_sha256': sha256(path), 'pages': pages, 'findings': findings}

    def add(severity, code, message, page=None):
        findings.append({'severity': severity, 'code': code, 'page': page, 'message': message})

    try:
        with zipfile.ZipFile(path) as archive:
            names = archive.namelist()
            if len(names) != len(set(names)):
                add('error', 'duplicate_zip_part', 'Package contains duplicate ZIP member names')
            bad = archive.testzip()
            if bad:
                add('error', 'zip_crc', 'Corrupt ZIP member: ' + bad)
            root = ET.fromstring(archive.read('ppt/presentation.xml'))
            size = root.find('p:sldSz', NS)
            if size is None:
                raise ValueError('Slide canvas dimensions are missing')
            width, height = float(size.get('cx')), float(size.get('cy'))
            if width <= 0 or height <= 0:
                raise ValueError('Invalid slide canvas dimensions')
            report['canvas_inches'] = [round(width/EMU, 4), round(height/EMU, 4)]
            rels = relationships(archive, 'ppt/presentation.xml')
            theme_colors = _load_theme_colors(archive)
            deck_lang = default_language(root)
            untagged_cjk = {}
            fingerprints = []
            ids = root.findall('p:sldIdLst/p:sldId', NS)
            report['slide_count'] = len(ids)
            if not ids:
                add('error', 'no_slides', 'Presentation has no slides')
            if expected_slides is not None and len(ids) != expected_slides:
                add('error', 'slide_count', f'Expected {expected_slides} slides, found {len(ids)}')
            for number, slide_id in enumerate(ids, 1):
                rid = slide_id.get('{' + NS['r'] + '}id')
                relation = rels.get(rid)
                if not relation or relation['external']:
                    add('error', 'missing_slide_relation', f'Invalid slide relation: {rid}', number)
                    continue
                part = relation['target']
                slide = ET.fromstring(archive.read(part))
                slide_rels = relationships(archive, part)
                page_shapes = list(shapes(slide.find('p:cSld/p:spTree', NS)))
                paragraphs = [''.join(t.text or '' for t in p.findall('.//a:t', NS)) for p in slide.findall('.//a:p', NS)]
                text = '\n'.join(p for p in paragraphs if p)
                image_count = sum(kind == 'pic' for _, _, kind in page_shapes)
                chart_count = len(slide.findall('.//c:chart', NS))
                native_text_shapes = sum(bool(node.findall('.//a:t', NS)) for node, _, _ in page_shapes)
                font_sizes = [int(r.get('sz'))/100 for r in slide.findall('.//a:rPr', NS) if r.get('sz')]
                motion = animation_info(slide)
                by_size, unsized = type_scale(slide, width / EMU)
                sized_chars = sum(by_size.values())
                main_pt, seen = None, 0
                for key in sorted(by_size):
                    seen += by_size[key]
                    if seen * 2 >= sized_chars:
                        main_pt = key
                        break
                small_chars = sum(v for k, v in by_size.items() if k < small_pt)
                title_pt = title_size(page_shapes, height, 13.333 / (width / EMU))
                untagged, untagged_example = cjk_runs_without_east_asian_language(slide, deck_lang)
                if untagged:
                    untagged_cjk[number] = (untagged, untagged_example)
                overlaps = detect_overlaps(page_shapes, width, height, theme_colors)
                bg_rgb = _slide_bg_rgb(archive, slide, slide_rels, theme_colors)
                contrast_issues = detect_low_contrast(page_shapes, width / EMU, bg_rgb, theme_colors)
                card_count = count_card_containers(page_shapes, width, height, theme_colors)
                fp = layout_fingerprint(page_shapes, width, height, theme_colors)
                fingerprints.append((number, fp))

                if motion['invalid_target_ids'] or motion['ambiguous_target_ids'] or motion['duplicate_time_ids']:
                    add('error', 'invalid_animation_reference', 'Animation has missing/ambiguous shape targets or duplicate timing IDs', number)
                notes_text = ''
                for relation in slide_rels.values():
                    if not relation['external'] and relation['target'] not in archive.namelist():
                        add('error', 'missing_related_part', 'Slide resource missing: ' + relation['target'], number)
                for relation in slide_rels.values():
                    if relation['type'].endswith('/notesSlide') and not relation['external']:
                        notes = ET.fromstring(archive.read(relation['target']))
                        notes_text = '\n'.join(t.text or '' for t in notes.findall('.//a:t', NS))

                pages.append({
                    'page': number, 'part': part, 'text': text, 'text_characters': len(text),
                    'native_text_shapes': native_text_shapes, 'images': image_count,
                    'native_charts': chart_count, 'notes': notes_text, 'animation': motion,
                    'explicit_min_font_pt': min(font_sizes) if font_sizes else None,
                    'type_chars_by_pt': {str(k): v for k, v in sorted(by_size.items())},
                    'type_chars_unsized': unsized, 'type_median_pt': main_pt,
                    'type_small_chars': small_chars, 'title_pt': title_pt,
                    'cjk_runs_without_east_asian_lang': untagged,
                    'card_containers': card_count,
                    'overlaps': overlaps, 'low_contrast': contrast_issues,
                })

                if main_pt is not None and main_pt < body_pt and sized_chars >= 60:
                    add('warning', 'body_type_small',
                        f'Half of the text on this slide is {main_pt:g} pt or smaller (caption size; threshold {body_pt:g} pt '
                        'on a 13.33 in wide canvas). Shorten, split the slide or move explanation to notes instead of shrinking type.', number)
                elif small_chars > max(80, 0.25 * sized_chars):
                    add('warning', 'small_type',
                        f'{small_chars} characters are below {small_pt:g} pt; keep that size for short source lines only', number)
                if main_pt and title_pt and sized_chars >= 60 and title_pt < title_ratio * main_pt:
                    add('warning', 'title_scale_weak',
                        f'Title {title_pt:g} pt is only {title_pt / main_pt:.1f}x the body text ({main_pt:g} pt); below '
                        f'{title_ratio:g}x the hierarchy reads flat. Enlarge the title (e.g. 34-38 pt) rather than shrinking body.', number)
                if overlaps:
                    desc = '; '.join(f'{a} x {b} ({why})' for a, b, why in overlaps[:3])
                    add('warning', 'shape_overlap',
                        f'{len(overlaps)} foreground geometry overlap(s) detected: {desc}. Inspect rendered slide and separate colliding elements.', number)
                if contrast_issues:
                    desc = '; '.join(f'"{c["text"]}" ({c["ratio"]}:1 at {c["pt"]}pt)' for c in contrast_issues[:3])
                    add('warning', 'low_contrast',
                        f'{len(contrast_issues)} low-contrast text run(s) detected: {desc}. Increase text/background contrast for projection.', number)
                if not page_shapes:
                    add('warning', 'empty_slide', 'No direct slide objects; inspect inherited layout/background', number)
                if len(text) > text_warning and not slide.findall('.//a:tbl', NS):
                    add('warning', 'text_density',
                        f'Slide has {len(text)} characters (threshold {text_warning}); split into two calm single-focus slides or move prose to notes.', number)
                if card_count >= 5:
                    add('warning', 'web_card_clutter',
                        f'{card_count} bounded card containers on one slide read like a web dashboard; remove wrapper boxes and let content breathe on open canvas.', number)
                if image_count and len(text.strip()) < 12 and not chart_count:
                    add('warning', 'image_dominant', 'This may be an image-only slide; check the requested editability', number)
                for node, bounds, kind in page_shapes:
                    if kind == 'unmeasured_group':
                        add('warning', 'unmeasured_group', 'Group geometry could not be measured; inspect rendered result', number)
                    if bounds and (bounds[0] < -EMU*0.02 or bounds[1] < -EMU*0.02 or bounds[2] > width+EMU*0.02 or bounds[3] > height+EMU*0.02):
                        add('warning', 'outside_canvas', f'{kind} bounds outside canvas: {[round(v/EMU, 3) for v in bounds]} inches; bleed may be intentional', number)
                for blip in slide.findall('.//a:blip', NS):
                    rid = blip.get('{' + NS['r'] + '}embed')
                    linked = blip.get('{' + NS['r'] + '}link')
                    if rid:
                        relation = slide_rels.get(rid)
                        if not relation or relation['external'] or relation['target'] not in archive.namelist():
                            add('error', 'missing_media', f'Embedded image missing: {rid}', number)
                    if linked:
                        add('warning', 'linked_media', 'Image depends on an external link; embed for offline delivery', number)

            if untagged_cjk:
                runs = sum(n for n, _ in untagged_cjk.values())
                seen = sorted({example for _, example in untagged_cjk.values()})
                add('warning', 'cjk_lang_unset',
                    f'{runs} text runs with Chinese/Japanese/Korean characters on pages {sorted(untagged_cjk)} have no East Asian '
                    f'language (lang: {", ".join(seen)}). PowerPoint then breaks these lines by Western rules and can start a line '
                    'with ，。；：）. Tag the runs lang="zh-CN" and render again')

            # Cross-slide rhythm check: warn if 3+ consecutive content slides share near-identical layout grid fingerprints.
            streak = []
            for pnum, fp in fingerprints:
                if pnum == 1 or len(fp) < 2:
                    if len(streak) >= 3:
                        p_list = [p for p, _ in streak]
                        add('warning', 'layout_monotony',
                            f'Slides {p_list} share nearly identical layout geometry; vary composition by slide modality unless deliberate side-by-side experiment comparison.')
                    streak = []
                    continue
                if streak:
                    prev_fp = streak[-1][1]
                    union = len(fp | prev_fp)
                    sim = len(fp & prev_fp) / union if union else 0.0
                    if sim >= 0.85:
                        streak.append((pnum, fp))
                    else:
                        if len(streak) >= 3:
                            p_list = [p for p, _ in streak]
                            add('warning', 'layout_monotony',
                                f'Slides {p_list} share nearly identical layout geometry; vary composition by slide modality unless deliberate side-by-side experiment comparison.')
                        streak = [(pnum, fp)]
                else:
                    streak = [(pnum, fp)]
            if len(streak) >= 3:
                p_list = [p for p, _ in streak]
                add('warning', 'layout_monotony',
                    f'Slides {p_list} share nearly identical layout geometry; vary composition by slide modality unless deliberate side-by-side experiment comparison.')

    except (zipfile.BadZipFile, ET.ParseError, KeyError, ValueError, TypeError) as exc:
        add('error', 'invalid_package', str(exc))
    report['structural_pass'] = not any(f['severity'] == 'error' for f in findings)
    sized = [p for p in pages if p.get('type_median_pt') is not None]
    report['type_summary'] = {
        'reference_canvas_width_in': 13.333, 'body_pt_threshold': body_pt, 'small_pt_threshold': small_pt,
        'title_ratio_threshold': title_ratio,
        'pages_median_pt': {str(p['page']): p['type_median_pt'] for p in sized},
        'pages_below_body_threshold': sorted({f['page'] for f in findings if f['code'] == 'body_type_small'}),
        'note': 'Median run size by character count, scaled to a 13.33 in wide canvas. Inherited sizes and text inside pictures are not measured.'}
    report['limitations'] = 'No OOXML schema validation, slideshow playback test, visual judgement, font fit, factual review or guarantee of full editability.'
    return report


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('deck', type=Path)
    parser.add_argument('--report', type=Path, required=True)
    parser.add_argument('--expected-slides', type=int)
    parser.add_argument('--text-warning', type=int, default=520)
    parser.add_argument('--body-pt', type=float, default=16.0)
    parser.add_argument('--small-pt', type=float, default=14.0)
    parser.add_argument('--title-ratio', type=float, default=2.0)
    args = parser.parse_args()
    try:
        result = audit(args.deck, args.expected_slides, args.text_warning, args.body_pt, args.small_pt, args.title_ratio)
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps({
            'structural_pass': result['structural_pass'], 'slides': result.get('slide_count'),
            'errors': sum(f['severity'] == 'error' for f in result['findings']),
            'warnings': sum(f['severity'] == 'warning' for f in result['findings']),
            'warning_codes': sorted({f['code'] for f in result['findings'] if f['severity'] == 'warning'}),
            'pages_below_body_type': result.get('type_summary', {}).get('pages_below_body_threshold', []),
            'report': str(args.report.resolve()),
        }, ensure_ascii=False))
        return 0 if result['structural_pass'] else 1
    except OSError as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())
