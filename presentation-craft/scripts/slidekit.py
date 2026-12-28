#!/usr/bin/env python3
"""Reusable high-level Python slide kit for serious knowledge-sharing PPTX decks.

Provides a 12-column grid, vertical flow cursor (VStack), CJK-safe typography
(lang="zh-CN" + a:ea font), shadow-free shapes, publication-grade three-line
tables, native charts, synchronized Matplotlib styling, multi-panel callout
cropping, SVG dual-embedding, native OMML math, and semantic step animations.

Third-party packages (python-pptx, matplotlib, Pillow) are imported lazily so
importing this module or inspecting --help never fails in bare Python.
"""
from dataclasses import dataclass, field
import importlib.util
import math
from pathlib import Path
import shutil
import tempfile

from omml import can_convert
from ooxml_post import polish_pptx

CANVAS_W = 13.333333
CANVAS_H = 7.5


@dataclass
class Palette:
    bg: str = 'FBFBF9'
    surface: str = 'F2F4F7'
    surface_alt: str = 'E8EEF5'
    ink: str = '16202A'
    muted: str = '52606D'
    accent: str = '1D4E89'
    accent_soft: str = 'DDE8F5'
    secondary: str = '64748B'
    rule: str = 'CBD5E1'
    warn: str = '9A3412'
    dark: bool = False
    title_cjk: str = 'Microsoft YaHei'
    title_latin: str = 'Georgia'
    body_cjk: str = 'Microsoft YaHei'
    body_latin: str = 'Arial'
    mono: str = 'Consolas'


def _contrast_text_hex(bg_hex, dark_hex='16202A', light_hex='FFFFFF'):
    """Pick whichever of light_hex or dark_hex yields higher WCAG contrast against bg_hex."""
    def _lum(hex_str):
        h = (hex_str or 'FFFFFF').lstrip('#')
        if len(h) != 6:
            return 1.0
        def ch(v):
            v /= 255.0
            return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
        r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
        return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)

    def _ratio(l1, l2):
        return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)

    lb = _lum(bg_hex)
    return light_hex if _ratio(lb, _lum(light_hex)) >= _ratio(lb, _lum(dark_hex)) else dark_hex


@dataclass
class Grid:
    width: float = CANVAS_W
    height: float = CANVAS_H
    margin_x: float = 0.65
    margin_top: float = 0.42
    footer_y: float = None
    cols: int = 12
    gutter: float = 0.22

    def __post_init__(self):
        if self.footer_y is None:
            self.footer_y = round(self.height - 0.46, 3)

    @property
    def content_w(self):
        return self.width - 2 * self.margin_x

    @property
    def col_w(self):
        return (self.content_w - (self.cols - 1) * self.gutter) / self.cols

    def span(self, start_col, count):
        """1-indexed column start and count -> (x, w) in inches."""
        if not 1 <= start_col <= self.cols or start_col + count - 1 > self.cols:
            raise ValueError(f'Column range {start_col}..{start_col + count - 1} outside 1..{self.cols}')
        x = self.margin_x + (start_col - 1) * (self.col_w + self.gutter)
        w = count * self.col_w + (count - 1) * self.gutter
        return round(x, 4), round(w, 4)


def estimate_text_height(text, width_in, size_pt=18.0, line_spacing=1.22, space_after_pt=6.0, bold=False):
    """Conservative height estimate (in inches) for mixed CJK + Latin paragraphs in PowerPoint."""
    if not text:
        return 0.25
    total_lines = 0
    paragraphs = text.split('\n')
    usable_pt = max(24.0, width_in * 72.0 * 0.96)
    cjk_factor = 1.05 if bold else 1.01
    latin_factor = 0.58 if bold else 0.54
    for p in paragraphs:
        if not p.strip():
            total_lines += 0.6
            continue
        width_pt = 0.0
        for ch in p:
            width_pt += size_pt * (cjk_factor if ord(ch) > 127 else latin_factor)
        total_lines += max(1, math.ceil(width_pt / usable_pt))
    # PowerPoint's single-line box is ~1.28x em height for CJK fonts (YaHei / Noto Serif SC).
    h_pt = total_lines * size_pt * max(1.25, line_spacing * 1.12) + max(0, len(paragraphs) - 1) * space_after_pt
    return round(h_pt / 72.0 + 0.10, 3)


def mpl_style(palette, fig_w_in, fig_h_in, base_pt=15.0):
    """Return a clean Matplotlib rcParams dict matched to the deck palette and target inches."""
    cjk_stack = [palette.body_cjk, 'Microsoft YaHei', 'Noto Sans SC', 'PingFang SC', 'SimHei', 'DejaVu Sans']
    return {
        'figure.figsize': (fig_w_in, fig_h_in),
        'figure.dpi': 300,
        'figure.facecolor': '#' + palette.bg,
        'axes.facecolor': '#' + palette.bg,
        'axes.edgecolor': '#' + palette.rule,
        'axes.linewidth': 0.9,
        'axes.labelcolor': '#' + palette.ink,
        'axes.titlecolor': '#' + palette.ink,
        'axes.spines.top': False,
        'axes.spines.right': False,
        'axes.grid': True,
        'grid.color': '#' + palette.rule,
        'grid.alpha': 0.55,
        'grid.linewidth': 0.6,
        'xtick.color': '#' + palette.muted,
        'ytick.color': '#' + palette.muted,
        'font.family': 'sans-serif',
        'font.sans-serif': cjk_stack,
        'axes.unicode_minus': False,
        'font.size': base_pt,
        'axes.labelsize': base_pt,
        'axes.titlesize': base_pt + 1.5,
        'xtick.labelsize': max(13.0, base_pt - 1.0),
        'ytick.labelsize': max(13.0, base_pt - 1.0),
        'legend.fontsize': max(13.0, base_pt - 1.0),
        'legend.frameon': False,
        'text.color': '#' + palette.ink,
    }


def crop_and_callout(image_path, crop_box_norm, out_crop_path, out_locator_path=None,
                     highlight_hex='1D4E89', locator_width_px=420):
    """Crop a sub-panel from a high-res figure and optionally create a locator thumbnail.

    crop_box_norm: (x0, y0, x1, y1) normalized in [0, 1].
    """
    from PIL import Image, ImageDraw
    x0, y0, x1, y1 = crop_box_norm
    with Image.open(image_path) as im:
        rgb = im.convert('RGB')
        w, h = rgb.size
        box = (int(round(x0 * w)), int(round(y0 * h)), int(round(x1 * w)), int(round(y1 * h)))
        Path(out_crop_path).parent.mkdir(parents=True, exist_ok=True)
        rgb.crop(box).save(out_crop_path)
        if out_locator_path:
            scale = locator_width_px / w
            lw, lh = locator_width_px, max(1, int(round(h * scale)))
            loc = rgb.resize((lw, lh), Image.Resampling.LANCZOS)
            # Softly dim outside area and draw crisp highlight frame around zoomed region.
            overlay = Image.new('RGBA', (lw, lh), (255, 255, 255, 110))
            base = loc.convert('RGBA')
            lx0, ly0, lx1, ly1 = [int(round(v * scale)) for v in box]
            # Keep highlighted region crisp (undimmed)
            overlay.paste((0, 0, 0, 0), (lx0, ly0, lx1, ly1))
            comp = Image.alpha_composite(base, overlay).convert('RGB')
            draw = ImageDraw.Draw(comp)
            r, g, b = tuple(int(highlight_hex.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
            draw.rectangle([lx0, ly0, lx1, ly1], outline=(r, g, b), width=4)
            draw.rectangle([0, 0, lw - 1, lh - 1], outline=(180, 190, 200), width=1)
            Path(out_locator_path).parent.mkdir(parents=True, exist_ok=True)
            comp.save(out_locator_path)
    return str(out_crop_path), (str(out_locator_path) if out_locator_path else None)


class VStack:
    """Vertical flow layout cursor that prevents accidental vertical collisions."""

    def __init__(self, slide_builder, x, y, w, gap=0.16, max_y=6.82):
        self.sb = slide_builder
        self.x = x
        self.y = y
        self.w = w
        self.gap = gap
        self.max_y = max_y

    def text(self, s, size=18, bold=False, color=None, line_spacing=1.22, space_after=6,
             role='body', align='l', step=None):
        h = estimate_text_height(s, self.w, size, line_spacing, space_after, bold=bold)
        shape = self.sb.text(self.x, self.y, self.w, h, s, size=size, bold=bold, color=color,
                             line_spacing=line_spacing, space_after=space_after,
                             role=role, align=align, step=step)
        self.y = round(self.y + h + self.gap, 4)
        return shape

    def rule(self, color=None, thickness=0.014, step=None):
        shape = self.sb.rule(self.x, self.y, self.w, color=color, thickness=thickness, step=step)
        self.y = round(self.y + thickness + self.gap, 4)
        return shape

    def callout(self, title, body, accent=None, fill=None, step=None):
        title_h = max(0.28, estimate_text_height(title, self.w - 0.36, 15.0, 1.15, 2.0, bold=True) - 0.04)
        body_h = estimate_text_height(body, self.w - 0.36, 16.5, 1.24, 4)
        h = round(0.12 + title_h + 0.06 + body_h + 0.14, 3)
        shape = self.sb.callout(self.x, self.y, self.w, h, title, body, accent=accent, fill=fill, step=step)
        self.y = round(self.y + h + self.gap, 4)
        return shape

    def spacer(self, delta=0.18):
        self.y = round(self.y + delta, 4)

    @property
    def overflowed(self):
        return self.y > self.max_y


class SlideBuilder:
    def __init__(self, deck, slide, palette, grid, slide_no=1):
        self.deck = deck
        self.slide = slide
        self.p = palette
        self.grid = grid
        self.slide_no = slide_no
        self._obj_idx = 0

    def _next_name(self, prefix, step=None):
        self._obj_idx += 1
        base = f's{self.slide_no}_{prefix}_{self._obj_idx}'
        return f'PC_STEP::{int(step)}::{base}' if step else base

    def _rgb(self, hex_str):
        from pptx.dml.color import RGBColor
        return RGBColor.from_string(hex_str.lstrip('#'))

    def _clear_shadow(self, shape):
        from pptx.oxml.xmlchemy import OxmlElement
        spPr = shape._element.spPr
        if spPr.find('{http://schemas.openxmlformats.org/drawingml/2006/main}effectLst') is None:
            spPr.append(OxmlElement('a:effectLst'))

    def _style_run(self, run, size, color_hex, bold=False, italic=False, role='body'):
        from pptx.oxml.xmlchemy import OxmlElement
        from pptx.util import Pt
        latin = self.p.title_latin if role == 'title' else (self.p.mono if role == 'mono' else self.p.body_latin)
        cjk = self.p.title_cjk if role == 'title' else self.p.body_cjk
        run.font.name = latin
        run.font.size = Pt(size)
        run.font.bold = bold
        run.font.italic = italic
        run.font.color.rgb = self._rgb(color_hex)
        rpr = run._r.get_or_add_rPr()
        rpr.set('lang', 'zh-CN')
        ea = rpr.find('{http://schemas.openxmlformats.org/drawingml/2006/main}ea')
        if ea is None:
            ea = OxmlElement('a:ea')
            rpr.append(ea)
        ea.set('typeface', cjk)

    def vstack(self, x, y, w, gap=0.16, max_y=None):
        limit = round(self.grid.footer_y - 0.22, 3) if max_y is None else max_y
        return VStack(self, x, y, w, gap=gap, max_y=limit)

    def header(self, kicker, title, subtitle=None, title_size=36, accent_bar=False):
        """Standard content slide header; returns body_top y coordinate in inches."""
        mx, cw = self.grid.margin_x, self.grid.content_w
        y = self.grid.margin_top
        if kicker:
            self.text(mx, y, cw, 0.28, kicker, size=13, bold=True, color=self.p.accent, role='mono')
            y += 0.34
        title_h = estimate_text_height(title, cw, title_size, 1.12, 4, bold=True)
        self.text(mx, y, cw, title_h, title, size=title_size, bold=True, color=self.p.ink,
                  line_spacing=1.12, space_after=4, role='title')
        y += title_h
        if accent_bar:
            self.rect(mx, y + 0.04, 0.9, 0.045, fill=self.p.accent)
            y += 0.16
        if subtitle:
            sub_h = estimate_text_height(subtitle, cw, 16, 1.2, 2)
            self.text(mx, y + 0.04, cw, sub_h, subtitle, size=16, color=self.p.muted, line_spacing=1.2)
            y += sub_h + 0.08
        return round(y + 0.16, 3)

    def footer(self, source='', page_label=''):
        mx, cw = self.grid.margin_x, self.grid.content_w
        self.rule(mx, self.grid.footer_y - 0.12, cw, color=self.p.rule, thickness=0.01)
        if source:
            self.text(mx, self.grid.footer_y, cw - 1.3, 0.28, source, size=11, color=self.p.muted)
        if page_label:
            self.text(mx + cw - 1.2, self.grid.footer_y, 1.2, 0.28, page_label,
                      size=11, color=self.p.muted, align='r', role='mono')

    def rect(self, x, y, w, h, fill=None, border=None, lw=0.8, radius=0.0, step=None):
        from pptx.enum.shapes import MSO_SHAPE
        from pptx.util import Inches, Pt
        kind = MSO_SHAPE.ROUNDED_RECTANGLE if radius > 0 else MSO_SHAPE.RECTANGLE
        sp = self.slide.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
        if radius > 0:
            sp.adjustments[0] = min(0.5, radius / max(0.01, min(w, h)))
        if fill:
            sp.fill.solid()
            sp.fill.fore_color.rgb = self._rgb(fill)
        else:
            sp.fill.background()
        if border:
            sp.line.color.rgb = self._rgb(border)
            sp.line.width = Pt(lw)
        else:
            sp.line.fill.background()
        self._clear_shadow(sp)
        sp.name = self._next_name('rect', step)
        return sp

    def rule(self, x, y, w, color=None, thickness=0.014, step=None):
        return self.rect(x, y, w, thickness, fill=color or self.p.rule, step=step)

    def vrule(self, x, y, h, color=None, thickness=0.014, step=None):
        return self.rect(x, y, thickness, h, fill=color or self.p.rule, step=step)

    def text(self, x, y, w, h, s, size=18, bold=False, italic=False, color=None,
             align='l', anchor='t', line_spacing=1.2, space_after=6, role='body', step=None):
        from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
        from pptx.util import Inches, Pt
        align_map = {'l': PP_ALIGN.LEFT, 'c': PP_ALIGN.CENTER, 'r': PP_ALIGN.RIGHT}
        anchor_map = {'t': MSO_ANCHOR.TOP, 'm': MSO_ANCHOR.MIDDLE, 'b': MSO_ANCHOR.BOTTOM}
        box = self.slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
        tf = box.text_frame
        tf.clear()
        tf.word_wrap = True
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        tf.vertical_anchor = anchor_map[anchor]
        for idx, para_text in enumerate(s.split('\n')):
            p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
            p.alignment = align_map[align]
            p.line_spacing = line_spacing
            p.space_after = Pt(space_after)
            run = p.add_run()
            run.text = para_text
            self._style_run(run, size, color or self.p.ink, bold=bold, italic=italic, role=role)
        box.name = self._next_name('text', step)
        return box

    def rich_text(self, x, y, w, h, paragraphs, default_size=18, align='l', anchor='t',
                  line_spacing=1.22, space_after=6, step=None):
        """paragraphs: list of list of (text, {size, bold, italic, color, role})."""
        from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
        from pptx.util import Inches, Pt
        align_map = {'l': PP_ALIGN.LEFT, 'c': PP_ALIGN.CENTER, 'r': PP_ALIGN.RIGHT}
        anchor_map = {'t': MSO_ANCHOR.TOP, 'm': MSO_ANCHOR.MIDDLE, 'b': MSO_ANCHOR.BOTTOM}
        box = self.slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
        tf = box.text_frame
        tf.clear()
        tf.word_wrap = True
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        tf.vertical_anchor = anchor_map[anchor]
        for idx, spans in enumerate(paragraphs):
            p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
            p.alignment = align_map[align]
            p.line_spacing = line_spacing
            p.space_after = Pt(space_after)
            for content, opts in spans:
                run = p.add_run()
                run.text = content
                self._style_run(
                    run,
                    opts.get('size', default_size),
                    opts.get('color', self.p.ink),
                    bold=opts.get('bold', False),
                    italic=opts.get('italic', False),
                    role=opts.get('role', 'body'),
                )
        box.name = self._next_name('rtext', step)
        return box

    def callout(self, x, y, w, h, title, body, accent=None, fill=None, step=None):
        """Left-accented editorial callout panel with dynamic title height (no overlap on 2-line titles)."""
        bar_c = accent or self.p.accent
        bg_c = fill or self.p.surface
        title_h = max(0.28, estimate_text_height(title, w - 0.34, 15.0, 1.15, 2.0, bold=True) - 0.04)
        body_y = y + 0.12 + title_h + 0.06
        body_h = max(0.30, h - (0.18 + title_h + 0.10))
        self.rect(x, y, w, h, fill=bg_c, step=step)
        self.rect(x, y, 0.06, h, fill=bar_c, step=step)
        self.text(x + 0.22, y + 0.12, w - 0.34, title_h, title, size=15, bold=True, color=bar_c,
                  line_spacing=1.15, space_after=2, step=step)
        self.text(x + 0.22, body_y, w - 0.34, body_h, body, size=16.5,
                  color=self.p.ink, line_spacing=1.24, step=step)

    def arrow(self, x1, y1, x2, y2, color=None, width_pt=1.5, step=None):
        from pptx.enum.shapes import MSO_CONNECTOR
        from pptx.oxml.xmlchemy import OxmlElement
        from pptx.util import Inches, Pt
        conn = self.slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
        conn.line.color.rgb = self._rgb(color or self.p.accent)
        conn.line.width = Pt(width_pt)
        self._clear_shadow(conn)
        end = OxmlElement('a:tailEnd')
        end.set('type', 'triangle')
        end.set('w', 'med')
        end.set('len', 'med')
        conn.line._get_or_add_ln().append(end)
        conn.name = self._next_name('arrow', step)
        return conn

    def table(self, x, y, col_w, rows, row_h=None, header_rows=1, size=16.5, header_size=15.5,
              aligns=None, bold_cells=(), highlight_rows=(), spans=(), step=None):
        """Publication-grade three-line academic table (strips PowerPoint default black grid)."""
        from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
        from pptx.oxml.ns import qn
        from pptx.oxml.xmlchemy import OxmlElement
        from pptx.util import Inches
        nrows, ncols = len(rows), len(col_w)
        row_h = row_h or ([0.44] * header_rows + [0.48] * (nrows - header_rows))
        covered = {(r, c0 + k) for (r, c0, n) in spans for k in range(1, n)}
        span_anchors = {(r, c0) for (r, c0, n) in spans if n > 1}
        total_w = sum(col_w)
        total_h = sum(row_h)
        gf = self.slide.shapes.add_table(nrows, ncols, Inches(x), Inches(y), Inches(total_w), Inches(total_h))
        tbl = gf.table
        tblPr = tbl._tbl.tblPr
        tblPr.set('bandRow', '0')
        tblPr.set('firstRow', '0')
        for sid in tblPr.findall(qn('a:tableStyleId')):
            tblPr.remove(sid)
        for j, w in enumerate(col_w):
            tbl.columns[j].width = Inches(w)
        for i, h in enumerate(row_h):
            tbl.rows[i].height = Inches(h)
        for (r, c0, n) in spans:
            if n > 1:
                tbl.cell(r, c0).merge(tbl.cell(r, c0 + n - 1))
        align_map = {'l': PP_ALIGN.LEFT, 'c': PP_ALIGN.CENTER, 'r': PP_ALIGN.RIGHT}

        def set_edge(tcPr, edge_name, color_hex=None, width_emu=0):
            old = tcPr.find(qn('a:' + edge_name))
            if old is not None:
                tcPr.remove(old)
            ln = OxmlElement('a:' + edge_name)
            ln.set('w', str(width_emu))
            if color_hex and width_emu > 0:
                sf = OxmlElement('a:solidFill')
                clr = OxmlElement('a:srgbClr')
                clr.set('val', color_hex.lstrip('#').upper())
                sf.append(clr)
                ln.append(sf)
            else:
                ln.append(OxmlElement('a:noFill'))
            # OOXML schema requires lnL/lnR/lnT/lnB BEFORE solidFill inside <a:tcPr>.
            fill_el = tcPr.find(qn('a:solidFill'))
            if fill_el is not None:
                tcPr.insert(list(tcPr).index(fill_el), ln)
            else:
                tcPr.append(ln)

        for i, row in enumerate(rows):
            for j, val in enumerate(row):
                cell = tbl.cell(i, j)
                cell.margin_left = Inches(0.09)
                cell.margin_right = Inches(0.09)
                cell.margin_top = Inches(0.04)
                cell.margin_bottom = Inches(0.04)
                cell.vertical_anchor = MSO_ANCHOR.MIDDLE
                tcPr = cell._tc.get_or_add_tcPr()
                # Set borders on ALL cells (including hMerge partners) BEFORE fill so schema order is valid.
                set_edge(tcPr, 'lnL')
                set_edge(tcPr, 'lnR')
                set_edge(tcPr, 'lnT', self.p.ink if i == 0 else None, 19050 if i == 0 else 0)
                if i == header_rows - 1:
                    set_edge(tcPr, 'lnB', self.p.muted, 12700)
                elif i == nrows - 1:
                    set_edge(tcPr, 'lnB', self.p.ink, 19050)
                else:
                    set_edge(tcPr, 'lnB', self.p.rule, 6350)
                if i < header_rows:
                    cell.fill.solid()
                    cell.fill.fore_color.rgb = self._rgb(self.p.surface)
                elif i in highlight_rows:
                    cell.fill.solid()
                    cell.fill.fore_color.rgb = self._rgb(self.p.accent_soft)
                else:
                    cell.fill.solid()
                    cell.fill.fore_color.rgb = self._rgb(self.p.bg)
                if (i, j) in covered:
                    continue
                p = cell.text_frame.paragraphs[0]
                if i < header_rows and (i, j) in span_anchors:
                    p.alignment = PP_ALIGN.CENTER
                else:
                    p.alignment = align_map[(aligns[j] if aligns else ('l' if j == 0 else 'r'))]
                run = p.add_run()
                run.text = str(val)
                is_bold = (i < header_rows) or ((i, j) in bold_cells)
                c_hex = self.p.accent if (i in highlight_rows and j == 0) else self.p.ink
                self._style_run(run, header_size if i < header_rows else size, c_hex, bold=is_bold)
        gf.name = self._next_name('table', step)
        return gf

    def image(self, image_path, x, y, w, h, fit='contain', step=None):
        """Insert raster image preserving aspect ratio (never stretched)."""
        from PIL import Image
        from pptx.util import Inches
        with Image.open(image_path) as im:
            iw, ih = im.size
        box_ratio = w / h
        img_ratio = iw / ih
        if fit == 'contain':
            if img_ratio > box_ratio:
                dw, dh = w, w / img_ratio
                dx, dy = x, y + (h - dh) / 2
            else:
                dh, dw = h, h * img_ratio
                dx, dy = x + (w - dw) / 2, y
            pic = self.slide.shapes.add_picture(str(image_path), Inches(dx), Inches(dy), Inches(dw), Inches(dh))
        else:
            pic = self.slide.shapes.add_picture(str(image_path), Inches(x), Inches(y), Inches(w), Inches(h))
        pic.name = self._next_name('img', step)
        return pic

    def chart(self, chart_type, x, y, w, h, categories, series, title=None, show_legend=True,
              colors=None, data_labels=False, step=None):
        """Insert a native editable PowerPoint chart (bar, hbar, line, scatter, doughnut)."""
        from pptx.chart.data import CategoryChartData, XyChartData
        from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION
        from pptx.util import Inches, Pt

        kind = (chart_type or 'bar').lower()
        palette_hex = colors or [self.p.accent, self.p.secondary, self.p.warn, self.p.muted]
        if kind == 'scatter':
            chart_data = XyChartData()
            for idx, s in enumerate(series):
                xs = s.get('x', categories or [])
                ys = s.get('y', s.get('values', []))
                ser = chart_data.add_series(s.get('name', f'S{idx + 1}'))
                for xv, yv in zip(xs, ys):
                    ser.add_data_point(float(xv), float(yv))
            xl_type = XL_CHART_TYPE.XY_SCATTER
        else:
            chart_data = CategoryChartData()
            chart_data.categories = list(categories or [])
            for idx, s in enumerate(series):
                chart_data.add_series(s.get('name', f'S{idx + 1}'), [float(v) for v in s.get('values', [])])
            xl_type = {
                'bar': XL_CHART_TYPE.COLUMN_CLUSTERED,
                'hbar': XL_CHART_TYPE.BAR_CLUSTERED,
                'line': XL_CHART_TYPE.LINE_MARKERS,
                'doughnut': XL_CHART_TYPE.DOUGHNUT,
            }.get(kind, XL_CHART_TYPE.COLUMN_CLUSTERED)

        gf = self.slide.shapes.add_chart(xl_type, Inches(x), Inches(y), Inches(w), Inches(h), chart_data)
        chart = gf.chart
        chart.has_title = bool(title)
        if title:
            chart.chart_title.text_frame.text = str(title)
            for p in chart.chart_title.text_frame.paragraphs:
                for r in p.runs:
                    self._style_run(r, 14, self.p.ink, bold=True)
        chart.has_legend = bool(show_legend and (len(series) > 1 or kind == 'doughnut'))
        if chart.has_legend:
            chart.legend.position = XL_LEGEND_POSITION.TOP
            chart.legend.include_in_layout = False
            chart.legend.font.size = Pt(12)
            chart.legend.font.name = self.p.body_latin
            chart.legend.font.color.rgb = self._rgb(self.p.muted)
        for idx, s in enumerate(chart.series):
            hex_c = palette_hex[idx % len(palette_hex)]
            rgb = self._rgb(hex_c)
            if kind in ('line', 'scatter'):
                s.format.line.color.rgb = rgb
                s.format.line.width = Pt(2.0 if kind == 'line' else 0.0)
                if kind == 'scatter':
                    s.format.line.fill.background()
                    try:
                        s.marker.format.fill.solid()
                        s.marker.format.fill.fore_color.rgb = rgb
                        s.marker.format.line.color.rgb = rgb
                    except Exception:
                        pass
            elif kind == 'doughnut':
                for p_idx, pt in enumerate(s.points):
                    pt.format.fill.solid()
                    pt.format.fill.fore_color.rgb = self._rgb(palette_hex[p_idx % len(palette_hex)])
            else:
                s.format.fill.solid()
                s.format.fill.fore_color.rgb = rgb
        plot = chart.plots[0]
        if data_labels:
            plot.has_data_labels = True
            plot.data_labels.show_value = True
            plot.data_labels.font.size = Pt(12 if kind == 'doughnut' else 11)
            plot.data_labels.font.bold = (kind == 'doughnut')
            plot.data_labels.font.color.rgb = self._rgb(self.p.ink)
            if kind == 'doughnut':
                for s in chart.series:
                    for p_idx, pt in enumerate(s.points):
                        slice_hex = palette_hex[p_idx % len(palette_hex)]
                        lbl_hex = _contrast_text_hex(slice_hex, dark_hex=self.p.ink, light_hex='FFFFFF')
                        pt.data_label.font.size = Pt(12)
                        pt.data_label.font.bold = True
                        pt.data_label.font.color.rgb = self._rgb(lbl_hex)
        if kind != 'doughnut':
            for axis_attr in ('category_axis', 'value_axis'):
                try:
                    axis = getattr(chart, axis_attr, None)
                except (AttributeError, ValueError):
                    continue
                if axis is None:
                    continue
                axis.tick_labels.font.size = Pt(12)
                axis.tick_labels.font.name = self.p.body_latin
                axis.tick_labels.font.color.rgb = self._rgb(self.p.muted)
                try:
                    axis.format.line.color.rgb = self._rgb(self.p.rule)
                    axis.format.line.width = Pt(0.75)
                except Exception:
                    pass
                if axis_attr == 'value_axis' and axis.has_major_gridlines:
                    try:
                        axis.major_gridlines.format.line.color.rgb = self._rgb(self.p.rule)
                        axis.major_gridlines.format.line.width = Pt(0.5)
                    except Exception:
                        pass
        gf.name = self._next_name('chart', step)
        return gf

    def svg_diagram(self, png_fallback_path, svg_path, x, y, w, h, step=None):
        """Embed high-DPI PNG fallback AND attach native <asvg:svgBlip> on save."""
        pic = self.image(png_fallback_path, x, y, w, h, fit='contain', step=step)
        self.deck._svgs[pic.name] = str(Path(svg_path).resolve())
        return pic

    def equation(self, x, y, w, h, latex, size_pt=22.0, color=None, align='l', step=None, fallback_png=True):
        """Insert natively editable OMML math equation; fall back to 300 DPI Matplotlib PNG for unsupported LaTeX."""
        fg = color or self.p.ink
        ok, reason = can_convert(latex)
        if ok:
            box = self.text(x, y, w, h, latex, size=size_pt, color=fg, align=align, step=step)
            self.deck._maths[box.name] = {'latex': latex, 'size_pt': size_pt, 'color': fg, 'align': align}
            return box
        if fallback_png and importlib.util.find_spec('matplotlib'):
            import matplotlib
            matplotlib.use('Agg')
            import matplotlib.pyplot as plt
            tmp_dir = Path(self.deck._ensure_temp_dir())
            png_path = tmp_dir / f'eq_s{self.slide_no}_{self._obj_idx + 1}.png'
            fig = plt.figure(figsize=(max(1.5, w), max(0.5, h)), dpi=300)
            try:
                fig.patch.set_alpha(0.0)
                ha = {'l': 'left', 'c': 'center', 'r': 'right'}.get(align, 'left')
                xpos = {'l': 0.0, 'c': 0.5, 'r': 1.0}.get(align, 0.0)
                fig.text(xpos, 0.5, f'${latex}$', fontsize=size_pt, color='#' + fg.lstrip('#'), ha=ha, va='center')
                fig.savefig(png_path, dpi=300, transparent=True, bbox_inches='tight', pad_inches=0.04)
            except Exception as exc:
                png_path.unlink(missing_ok=True)
                raise ValueError(
                    f'Unsupported LaTeX for native OMML ({reason}) and Matplotlib mathtext PNG fallback failed ({exc}); '
                    'pre-render as SVG/PNG (e.g. via HTML/KaTeX or LaTeX) and insert with sb.image()/sb.svg_diagram().'
                ) from exc
            finally:
                plt.close(fig)
            return self.image(png_path, x, y, w, h, fit='contain', step=step)
        raise ValueError(f'Unsupported LaTeX for native OMML ({reason}) and matplotlib PNG fallback disabled/unavailable: {latex}')

    def notes(self, text):
        self.slide.notes_slide.notes_text_frame.text = text


class Deck:
    def __init__(self, palette=None, grid=None, title='', subject='', template=None):
        from pptx import Presentation
        from pptx.util import Inches
        self.palette = palette or Palette()
        self.template = Path(template).resolve() if template else None
        self.prs = Presentation(str(self.template)) if self.template else Presentation()
        if grid is None and self.template is not None:
            self.grid = Grid(width=round(self.prs.slide_width / 914400, 6),
                             height=round(self.prs.slide_height / 914400, 6))
        else:
            self.grid = grid or Grid()
            if self.template is None:
                self.prs.slide_width = Inches(self.grid.width)
                self.prs.slide_height = Inches(self.grid.height)
        if title:
            self.prs.core_properties.title = title
        if subject:
            self.prs.core_properties.subject = subject
        self._svgs = {}
        self._maths = {}
        self._temp_dir = None

    def _ensure_temp_dir(self):
        if self._temp_dir is None:
            self._temp_dir = tempfile.mkdtemp(prefix='slidekit-assets-')
        return self._temp_dir

    def _pick_layout(self, layout_index):
        layouts = self.prs.slide_layouts
        if layout_index is not None:
            return layouts[layout_index]
        if self.template is not None:
            for lo in layouts:
                name = (lo.name or '').lower()
                if 'blank' in name or '空白' in name:
                    return lo
        return layouts[6] if len(layouts) > 6 else layouts[-1]

    def add_slide(self, palette=None, layout_index=None, inherit_background=False):
        from pptx.dml.color import RGBColor
        pal = palette or self.palette
        slide = self.prs.slides.add_slide(self._pick_layout(layout_index))
        if not inherit_background:
            slide.background.fill.solid()
            slide.background.fill.fore_color.rgb = RGBColor.from_string(pal.bg.lstrip('#'))
        return SlideBuilder(self, slide, pal, self.grid, slide_no=len(self.prs.slides))

    def save(self, path, motion_out=None, apply_motion=False):
        target = Path(path).resolve()
        target.parent.mkdir(parents=True, exist_ok=True)
        try:
            with tempfile.TemporaryDirectory(prefix='.slidekit-', dir=target.parent) as tmp:
                raw = Path(tmp) / 'raw.pptx'
                self.prs.save(raw)
                if target.exists():
                    target.unlink()
                sidecar = {'svgs': self._svgs, 'maths': self._maths}
                return polish_pptx(raw, target, cjk_font=self.palette.body_cjk,
                                   sidecar=sidecar, motion_out=motion_out, apply_motion=apply_motion)
        finally:
            if self._temp_dir:
                shutil.rmtree(self._temp_dir, ignore_errors=True)
                self._temp_dir = None
