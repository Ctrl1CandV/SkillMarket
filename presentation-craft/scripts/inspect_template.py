#!/usr/bin/env python3
"""Inspect a user-supplied .pptx template (theme colors, fonts, slideLayouts, placeholders).

Pure standard library. Helps inherit institutional/lab masters faithfully rather
than covering them with a blank rectangle.
"""
import argparse
import json
from pathlib import Path
import re
import sys
from xml.etree import ElementTree as ET
import zipfile

from audit_pptx import EMU, NS, relationships


def _color_value(node):
    if node is None:
        return None
    srgb = node.find('a:srgbClr', NS)
    if srgb is not None:
        return srgb.get('val')
    sys_c = node.find('a:sysClr', NS)
    if sys_c is not None:
        return sys_c.get('lastClr') or sys_c.get('val')
    return None


def inspect_template(path):
    path = Path(path).resolve()
    with zipfile.ZipFile(path) as archive:
        pres = ET.fromstring(archive.read('ppt/presentation.xml'))
        sz = pres.find('p:sldSz', NS)
        canvas = [round(float(sz.get('cx')) / EMU, 3), round(float(sz.get('cy')) / EMU, 3)] if sz is not None else None

        # Theme colors & fonts
        theme_info = {'colors': {}, 'fonts': {}}
        theme_parts = sorted(n for n in archive.namelist() if n.startswith('ppt/theme/theme') and n.endswith('.xml'))
        if theme_parts:
            troot = ET.fromstring(archive.read(theme_parts[0]))
            scheme = troot.find('.//a:clrScheme', NS)
            if scheme is not None:
                for child in scheme:
                    tag = child.tag.rsplit('}', 1)[-1]
                    theme_info['colors'][tag] = _color_value(child)
            fscheme = troot.find('.//a:fontScheme', NS)
            if fscheme is not None:
                for bucket in ('majorFont', 'minorFont'):
                    node = fscheme.find(f'a:{bucket}', NS)
                    if node is None:
                        continue
                    latin = node.find('a:latin', NS)
                    ea = node.find('a:ea', NS)
                    theme_info['fonts'][bucket] = {
                        'latin': latin.get('typeface') if latin is not None else None,
                        'ea': ea.get('typeface') if ea is not None else None,
                    }

        # Slide layouts & placeholders in exact python-pptx slideMaster sldLayoutIdLst order
        layouts = []
        layout_entries = []
        pres_rels = relationships(archive, 'ppt/presentation.xml')
        seen_layouts = set()
        master_ids = pres.findall('p:sldMasterIdLst/p:sldMasterId', NS)
        for m_idx, master_id in enumerate(master_ids):
            m_rel = pres_rels.get(master_id.get(f'{{{NS["r"]}}}id'))
            if not m_rel or m_rel['external'] or m_rel['target'] not in archive.namelist():
                continue
            m_part = m_rel['target']
            m_root = ET.fromstring(archive.read(m_part))
            m_rels = relationships(archive, m_part)
            l_idx = 0
            for l_id in m_root.findall('p:sldLayoutIdLst/p:sldLayoutId', NS):
                l_rel = m_rels.get(l_id.get(f'{{{NS["r"]}}}id'))
                if l_rel and not l_rel['external'] and l_rel['target'] in archive.namelist():
                    if l_rel['target'] not in seen_layouts:
                        seen_layouts.add(l_rel['target'])
                        layout_entries.append((m_idx, l_idx, l_rel['target']))
                        l_idx += 1
        if not layout_entries:
            def _nat_key(p):
                m = re.search(r'(\d+)\.xml$', p)
                return (int(m.group(1)) if m else 10**9, p)
            fallback_parts = sorted(
                (n for n in archive.namelist() if n.startswith('ppt/slideLayouts/slideLayout') and n.endswith('.xml')),
                key=_nat_key,
            )
            layout_entries = [(0, idx, part) for idx, part in enumerate(fallback_parts)]
        for m_idx, l_idx, lpart in layout_entries:
            lroot = ET.fromstring(archive.read(lpart))
            csld = lroot.find('p:cSld', NS)
            name = (csld.get('name') if csld is not None else '') or Path(lpart).stem
            placeholders = []
            for sp in lroot.findall('.//p:sp', NS):
                ph = sp.find('p:nvSpPr/p:nvPr/p:ph', NS)
                if ph is None:
                    continue
                xfrm = sp.find('p:spPr/a:xfrm', NS)
                box = None
                if xfrm is not None:
                    off = xfrm.find('a:off', NS)
                    ext = xfrm.find('a:ext', NS)
                    if off is not None and ext is not None:
                        box = [round(float(off.get('x', 0)) / EMU, 2), round(float(off.get('y', 0)) / EMU, 2),
                               round(float(ext.get('cx', 0)) / EMU, 2), round(float(ext.get('cy', 0)) / EMU, 2)]
                placeholders.append({
                    'type': ph.get('type', 'body'),
                    'idx': ph.get('idx', '0'),
                    'box_in': box,
                })
            layouts.append({'master_index': m_idx, 'layout_index': l_idx, 'part': lpart, 'name': name, 'placeholders': placeholders})

        # Existing slide count
        slide_count = len(pres.findall('p:sldIdLst/p:sldId', NS))
        return {
            'template': str(path),
            'canvas_inches': canvas,
            'existing_slides': slide_count,
            'theme': theme_info,
            'layouts': layouts,
        }


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('template', type=Path, help='User .pptx template file')
    args = parser.parse_args()
    try:
        print(json.dumps(inspect_template(args.template), ensure_ascii=False, indent=2))
        return 0
    except (OSError, zipfile.BadZipFile, ET.ParseError, KeyError) as exc:
        print(str(exc), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
