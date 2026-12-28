#!/usr/bin/env python3
"""Pure-Python LaTeX -> Office Math (OMML) converter with AlternateContent fallback.

Converts common academic math (fractions, roots, sub/superscripts, sums/integrals,
delimiters, accents, operators, norms, Greek/calligraphic letters, matrices) into
valid OOXML <mc:AlternateContent><mc:Choice Requires="a14"><a14:m>...</a14:m></mc:Choice>
<mc:Fallback>...</mc:Fallback></mc:AlternateContent> with proper math spacing.
"""
import argparse
import json
import re
import sys
from xml.etree import ElementTree as ET

NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
NS_M = 'http://schemas.openxmlformats.org/officeDocument/2006/math'
NS_A14 = 'http://schemas.microsoft.com/office/drawing/2010/main'
NS_MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006'
NS_XML = 'http://www.w3.org/XML/1998/namespace'

ET.register_namespace('a', NS_A)
ET.register_namespace('m', NS_M)
ET.register_namespace('a14', NS_A14)
ET.register_namespace('mc', NS_MC)

SYMBOLS = {
    'alpha': 'α', 'beta': 'β', 'gamma': 'γ', 'delta': 'δ', 'epsilon': 'ϵ', 'varepsilon': 'ε',
    'zeta': 'ζ', 'eta': 'η', 'theta': 'θ', 'vartheta': 'ϑ', 'iota': 'ι', 'kappa': 'κ',
    'lambda': 'λ', 'mu': 'μ', 'nu': 'ν', 'xi': 'ξ', 'pi': 'π', 'varpi': 'ϖ',
    'rho': 'ρ', 'varrho': 'ϱ', 'sigma': 'σ', 'varsigma': 'ς', 'tau': 'τ', 'upsilon': 'υ',
    'phi': 'ϕ', 'varphi': 'φ', 'chi': 'χ', 'psi': 'ψ', 'omega': 'ω',
    'Gamma': 'Γ', 'Delta': 'Δ', 'Theta': 'Θ', 'Lambda': 'Λ', 'Xi': 'Ξ', 'Pi': 'Π',
    'Sigma': 'Σ', 'Upsilon': 'Υ', 'Phi': 'Φ', 'Psi': 'Ψ', 'Omega': 'Ω',
    'in': '∈', 'notin': '∉', 'ni': '∋', 'subset': '⊂', 'subseteq': '⊆', 'supset': '⊃', 'supseteq': '⊇',
    'cup': '∪', 'cap': '∩', 'setminus': '∖', 'emptyset': '∅', 'varnothing': '∅',
    'to': '→', 'rightarrow': '→', 'leftarrow': '←', 'leftrightarrow': '↔',
    'Rightarrow': '⇒', 'Leftarrow': '⇐', 'Leftrightarrow': '⇔', 'mapsto': '↦', 'implies': '⇒',
    'le': '≤', 'leq': '≤', 'ge': '≥', 'geq': '≥', 'ne': '≠', 'neq': '≠',
    'approx': '≈', 'equiv': '≡', 'sim': '∼', 'simeq': '≃', 'cong': '≅', 'propto': '∝', 'triangleq': '≜',
    'll': '≪', 'gg': '≫', 'pm': '±', 'mp': '∓', 'times': '×', 'div': '÷', 'cdot': '·',
    'circ': '∘', 'bullet': '•', 'star': '⋆', 'ast': '∗', 'otimes': '⊗', 'oplus': '⊕', 'odot': '⊙',
    'nabla': '∇', 'partial': '∂', 'infty': '∞', 'forall': '∀', 'exists': '∃', 'neg': '¬', 'lnot': '¬',
    'land': '∧', 'lor': '∨', 'top': '⊤', 'bot': '⊥', 'perp': '⊥', 'parallel': '∥', 'angle': '∠',
    'ell': 'ℓ', 'hbar': 'ℏ', 'Re': 'ℜ', 'Im': 'ℑ', 'aleph': 'ℵ', 'prime': '′', 'dagger': '†', 'ddagger': '‡',
    'dots': '…', 'ldots': '…', 'cdots': '⋯', 'vdots': '⋮', 'ddots': '⋱',
    'langle': '⟨', 'rangle': '⟩', 'lfloor': '⌊', 'rfloor': '⌋', 'lceil': '⌈', 'rceil': '⌉',
    'mid': '∣', 'vert': '|', 'Vert': '‖', 'lVert': '‖', 'rVert': '‖', '|': '‖', 'colon': ':',
    'quad': ' ', 'qquad': '  ', ',': ' ', ';': ' ', ':': ' ', ' ': ' ', '!': '',
    '{': '{', '}': '}', '%': '%', '_': '_', '#': '#', '&': '&', '$': '$',
}

NARY_OPS = {
    'sum': '∑', 'prod': '∏', 'coprod': '∐', 'int': '∫', 'iint': '∬', 'iiint': '∭', 'oint': '∮',
    'bigcup': '⋃', 'bigcap': '⋂', 'bigoplus': '⨁', 'bigotimes': '⨂', 'bigvee': '⋁', 'bigwedge': '⋀',
}

FUNC_OPS = {
    'arg', 'max', 'min', 'argmax', 'argmin', 'argsort', 'log', 'ln', 'exp', 'sin', 'cos', 'tan',
    'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'lim', 'limsup',
    'liminf', 'sup', 'inf', 'det', 'dim', 'ker', 'hom', 'deg', 'gcd', 'Pr', 'tr', 'rank', 'diag',
    'softmax', 'sigmoid', 'ReLU', 'KL',
}

ACCENTS = {
    'hat': '\u0302', 'widehat': '\u0302', 'bar': '\u0304', 'overline': '\u0304',
    'tilde': '\u0303', 'widetilde': '\u0303', 'vec': '\u20D7', 'dot': '\u0307', 'ddot': '\u0308',
}

DOUBLE_STRUCK = {
    'A': '𝔸', 'B': '𝔹', 'C': 'ℂ', 'D': '𝔻', 'E': '𝔼', 'F': '𝔽', 'G': '𝔾', 'H': 'ℍ',
    'I': '𝕀', 'J': '𝕁', 'K': '𝕂', 'L': '𝕃', 'M': '𝕄', 'N': 'ℕ', 'O': '𝕆', 'P': 'ℙ',
    'Q': 'ℚ', 'R': 'ℝ', 'S': '𝕊', 'T': '𝕋', 'U': '𝕌', 'V': '𝕍', 'W': '𝕎', 'X': '𝕏',
    'Y': '𝕐', 'Z': 'ℤ', '1': '𝟙',
}

CALLIGRAPHIC = {
    'A': '𝒜', 'B': 'ℬ', 'C': '𝒞', 'D': '𝒟', 'E': 'ℰ', 'F': 'ℱ', 'G': '𝒢', 'H': 'ℋ',
    'I': 'ℐ', 'J': '𝒥', 'K': '𝒦', 'L': 'ℒ', 'M': 'ℳ', 'N': '𝒩', 'O': '𝒪', 'P': '𝒫',
    'Q': '𝒬', 'R': 'ℛ', 'S': '𝒮', 'T': '𝒯', 'U': '𝒰', 'V': '𝒱', 'W': '𝒲', 'X': '𝒳',
    'Y': '𝒴', 'Z': '𝒵',
}

RAW_TEXT_CMDS = {'text', 'textrm', 'operatorname', 'mathbb', 'mathcal', 'begin', 'end'}
UNSUPPORTED_HINTS = ('\\tikz', '\\draw', '\\begin{aligned}', '\\begin{align}', '\\begin{array}', '\\stackrel', '\\overset', '\\underset', '\\underbrace', '\\overbrace')
CJK_RE = re.compile(r'[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]')


def _m(tag):
    return f'{{{NS_M}}}{tag}'


def _a(tag):
    return f'{{{NS_A}}}{tag}'


def _read_braced_raw(src, start):
    """Read raw characters inside {...} preserving all whitespace."""
    n = len(src)
    i = start
    while i < n and src[i].isspace():
        i += 1
    if i >= n or src[i] != '{':
        return None, start
    i += 1
    depth = 1
    buf = []
    while i < n and depth > 0:
        ch = src[i]
        if ch == '\\' and i + 1 < n and src[i + 1] in '{}':
            buf.append(src[i + 1])
            i += 2
            continue
        if ch == '{':
            depth += 1
            buf.append(ch)
        elif ch == '}':
            depth -= 1
            if depth == 0:
                i += 1
                break
            buf.append(ch)
        else:
            buf.append(ch)
        i += 1
    return ''.join(buf), i


def _tokenize(src):
    tokens = []
    i, n = 0, len(src)
    while i < n:
        ch = src[i]
        if ch.isspace():
            i += 1
            continue
        if ch == '\\':
            if i + 1 < n and src[i + 1] == '\\':
                tokens.append(('ROWSEP', '\\\\'))
                i += 2
                continue
            if i + 1 < n and not src[i + 1].isalpha():
                tokens.append(('CMD', src[i + 1]))
                i += 2
                continue
            j = i + 1
            while j < n and src[j].isalpha():
                j += 1
            cmd = src[i + 1:j]
            tokens.append(('CMD', cmd))
            i = j
            if cmd in RAW_TEXT_CMDS:
                raw, next_i = _read_braced_raw(src, i)
                if raw is not None:
                    tokens.append(('RAW', raw))
                    i = next_i
        elif ch in '{}[]()^_&':
            tokens.append((ch, ch))
            i += 1
        elif ch.isdigit() or ch == '.':
            j = i + 1
            while j < n and (src[j].isdigit() or src[j] == '.'):
                j += 1
            tokens.append(('NUM', src[i:j]))
            i = j
        else:
            tokens.append(('CHAR', ch))
            i += 1
    return tokens


def _make_run(text, size_pt=20.0, color_hex='17202A', upright=False, plain_text=False, bold=False,
              font='Cambria Math', cjk_font='Microsoft YaHei'):
    """Create an OMML <m:r>.

    IMPORTANT: <m:nor/> suppresses mathematical operator spacing in PowerPoint, so
    reserve <m:nor/> strictly for plain prose (\\text{...}). Math operators, digits,
    and upright function names (sin, log, max) use <m:sty m:val="p"/> WITHOUT <m:nor/>
    so Cambria Math applies proper spacing around =, +, -, ∈, etc.
    """
    r = ET.Element(_m('r'))
    if plain_text or upright or bold:
        mrpr = ET.SubElement(r, _m('rPr'))
        if plain_text:
            ET.SubElement(mrpr, _m('nor'))
        if bold and (upright or plain_text):
            ET.SubElement(mrpr, _m('sty'), {_m('val'): 'b'})
        elif bold:
            ET.SubElement(mrpr, _m('sty'), {_m('val'): 'bi'})
        elif upright or plain_text:
            ET.SubElement(mrpr, _m('sty'), {_m('val'): 'p'})
    has_cjk = bool(CJK_RE.search(text))
    arpr = ET.SubElement(r, _a('rPr'), lang='zh-CN' if has_cjk else 'en-US', sz=str(int(round(size_pt * 100))))
    if bold:
        arpr.set('b', '1')
    sf = ET.SubElement(arpr, _a('solidFill'))
    ET.SubElement(sf, _a('srgbClr'), val=color_hex.lstrip('#').upper())
    ET.SubElement(arpr, _a('latin'), typeface=font)
    ET.SubElement(arpr, _a('ea'), typeface=cjk_font if has_cjk else font)
    t = ET.SubElement(r, _m('t'))
    if text.startswith(' ') or text.endswith(' ') or '  ' in text:
        t.set(f'{{{NS_XML}}}space', 'preserve')
    t.text = text
    return r


class _Parser:
    def __init__(self, tokens, size_pt, color_hex, cjk_font='Microsoft YaHei'):
        self.tokens = tokens
        self.pos = 0
        self.size_pt = size_pt
        self.color_hex = color_hex
        self.cjk_font = cjk_font

    def peek(self):
        return self.tokens[self.pos] if self.pos < len(self.tokens) else None

    def pop(self):
        tok = self.tokens[self.pos]
        self.pos += 1
        return tok

    def run(self, text, upright=False, plain_text=False, bold=False):
        return _make_run(text, self.size_pt, self.color_hex, upright=upright, plain_text=plain_text,
                         bold=bold, cjk_font=self.cjk_font)

    def parse_seq(self, stop_kinds=()):
        nodes = []
        while self.peek() is not None:
            kind, val = self.peek()
            if kind in stop_kinds:
                break
            if kind == 'CMD' and val in ('right', 'end'):
                break
            nodes.append(self.parse_atom_with_scripts())
        return nodes

    def parse_group_nodes(self, single_char_script=False):
        tok = self.peek()
        if tok is None:
            return []
        if tok[0] == '{':
            self.pop()
            nodes = self.parse_seq(stop_kinds=('}',))
            if self.peek() and self.peek()[0] == '}':
                self.pop()
            return nodes
        # In standard LaTeX, unbraced x_12 subscripts only '1' and leaves '2' in the stream.
        if single_char_script and tok[0] == 'NUM' and len(tok[1]) > 1:
            self.tokens[self.pos] = ('NUM', tok[1][1:])
            return [self.run(tok[1][0], upright=True)]
        return [self.parse_atom()]

    def parse_raw_text_group(self):
        tok = self.peek()
        if tok is None:
            return ''
        if tok[0] == 'RAW':
            return self.pop()[1]
        if tok[0] != '{':
            return self.pop()[1]
        self.pop()
        parts = []
        depth = 1
        while self.peek() is not None and depth > 0:
            k, v = self.pop()
            if k == '{':
                depth += 1
            elif k == '}':
                depth -= 1
                if depth == 0:
                    break
            elif k == 'CMD':
                parts.append(SYMBOLS.get(v, v))
            else:
                parts.append(v)
        return ''.join(parts)

    def parse_atom_with_scripts(self):
        base = self.parse_atom()
        if base.tag == _m('nary'):
            sub_nodes, sup_nodes = None, None
            while self.peek() and self.peek()[0] in ('_', '^'):
                k, _ = self.pop()
                grp = self.parse_group_nodes(single_char_script=True)
                if k == '_':
                    sub_nodes = grp
                else:
                    sup_nodes = grp
            pr = base.find(_m('naryPr'))
            if sub_nodes is None:
                ET.SubElement(pr, _m('subHide'), {_m('val'): '1'})
            if sup_nodes is None:
                ET.SubElement(pr, _m('supHide'), {_m('val'): '1'})
            sub_el = ET.SubElement(base, _m('sub'))
            _flatten_children(sub_el, sub_nodes or [])
            sup_el = ET.SubElement(base, _m('sup'))
            _flatten_children(sup_el, sup_nodes or [])
            e_el = ET.SubElement(base, _m('e'))
            if self.peek() and self.peek()[0] not in ('}', ')', ']', '&', 'ROWSEP') and not (self.peek()[0] == 'CMD' and self.peek()[1] in ('right', 'end')):
                _flatten_children(e_el, [self.parse_atom_with_scripts()])
            return base

        sub_nodes, sup_nodes = None, None
        while self.peek() and (self.peek()[0] in ('_', '^') or (self.peek()[0] == 'CHAR' and self.peek()[1] == "'")):
            tok = self.pop()
            if tok[0] == 'CHAR' and tok[1] == "'":
                prime_run = self.run('′', upright=False)
                sup_nodes = (sup_nodes or []) + [prime_run]
                continue
            k = tok[0]
            grp = self.parse_group_nodes(single_char_script=True)
            if k == '_':
                sub_nodes = (sub_nodes or []) + grp
            else:
                sup_nodes = (sup_nodes or []) + grp
        if sub_nodes is not None and sup_nodes is not None:
            el = ET.Element(_m('sSubSup'))
            e = ET.SubElement(el, _m('e'))
            _flatten_children(e, [base])
            s1 = ET.SubElement(el, _m('sub'))
            _flatten_children(s1, sub_nodes)
            s2 = ET.SubElement(el, _m('sup'))
            _flatten_children(s2, sup_nodes)
            return el
        if sub_nodes is not None:
            el = ET.Element(_m('sSub'))
            e = ET.SubElement(el, _m('e'))
            _flatten_children(e, [base])
            s1 = ET.SubElement(el, _m('sub'))
            _flatten_children(s1, sub_nodes)
            return el
        if sup_nodes is not None:
            el = ET.Element(_m('sSup'))
            e = ET.SubElement(el, _m('e'))
            _flatten_children(e, [base])
            s2 = ET.SubElement(el, _m('sup'))
            _flatten_children(s2, sup_nodes)
            return el
        return base

    def _delim_char(self):
        if self.peek() is None:
            raise ValueError('Expected delimiter after \\left/\\right')
        tok = self.pop()
        if tok[0] == 'CMD':
            return SYMBOLS.get(tok[1], '' if tok[1] == '.' else tok[1])
        return '' if tok[1] == '.' else tok[1]

    def parse_atom(self):
        tok = self.pop()
        kind, val = tok
        if kind == '{':
            nodes = self.parse_seq(stop_kinds=('}',))
            if self.peek() and self.peek()[0] == '}':
                self.pop()
            if len(nodes) == 1:
                return nodes[0]
            grp = ET.Element(_m('oMath'))
            for n in nodes:
                grp.append(n)
            return grp
        if kind == 'NUM':
            return self.run(val, upright=True)
        if kind in ('CHAR', '(', ')', '[', ']'):
            if val == "'":
                return self.run('′', upright=False)
            # Math operators & punctuation: leave upright=False & plain_text=False so OMML keeps math spacing.
            return self.run(val, upright=False)
        if kind == 'CMD':
            if val in ('frac', 'dfrac', 'tfrac'):
                num = self.parse_group_nodes()
                den = self.parse_group_nodes()
                f = ET.Element(_m('f'))
                n_el = ET.SubElement(f, _m('num'))
                _flatten_children(n_el, num)
                d_el = ET.SubElement(f, _m('den'))
                _flatten_children(d_el, den)
                return f
            if val == 'sqrt':
                deg = None
                if self.peek() and self.peek()[0] == '[':
                    self.pop()
                    deg = self.parse_seq(stop_kinds=(']',))
                    if self.peek() and self.peek()[0] == ']':
                        self.pop()
                body = self.parse_group_nodes()
                rad = ET.Element(_m('rad'))
                pr = ET.SubElement(rad, _m('radPr'))
                if deg is None:
                    ET.SubElement(pr, _m('degHide'), {_m('val'): '1'})
                deg_el = ET.SubElement(rad, _m('deg'))
                _flatten_children(deg_el, deg or [])
                e_el = ET.SubElement(rad, _m('e'))
                _flatten_children(e_el, body)
                return rad
            if val in NARY_OPS:
                nary = ET.Element(_m('nary'))
                pr = ET.SubElement(nary, _m('naryPr'))
                ET.SubElement(pr, _m('chr'), {_m('val'): NARY_OPS[val]})
                ET.SubElement(pr, _m('limLoc'), {_m('val'): 'undOvr' if val != 'int' else 'subSup'})
                return nary
            if val in ACCENTS:
                body = self.parse_group_nodes()
                acc = ET.Element(_m('acc'))
                pr = ET.SubElement(acc, _m('accPr'))
                ET.SubElement(pr, _m('chr'), {_m('val'): ACCENTS[val]})
                e_el = ET.SubElement(acc, _m('e'))
                _flatten_children(e_el, body)
                return acc
            if val == 'left':
                beg = self._delim_char()
                inner = self.parse_seq()
                end = ''
                if self.peek() and self.peek()[0] == 'CMD' and self.peek()[1] == 'right':
                    self.pop()
                    end = self._delim_char()
                d = ET.Element(_m('d'))
                pr = ET.SubElement(d, _m('dPr'))
                ET.SubElement(pr, _m('begChr'), {_m('val'): beg})
                ET.SubElement(pr, _m('endChr'), {_m('val'): end})
                e_el = ET.SubElement(d, _m('e'))
                _flatten_children(e_el, inner)
                return d
            if val == 'begin':
                env = self.parse_raw_text_group()
                delims = {'pmatrix': ('(', ')'), 'bmatrix': ('[', ']'), 'Bmatrix': ('{', '}'),
                          'vmatrix': ('|', '|'), 'Vmatrix': ('‖', '‖'), 'cases': ('{', ''), 'matrix': ('', '')}
                if env not in delims:
                    raise ValueError(f'Unsupported LaTeX environment: {env}')
                rows = [[]]
                while self.peek() is not None:
                    if self.peek()[0] == 'CMD' and self.peek()[1] == 'end':
                        self.pop()
                        self.parse_raw_text_group()
                        break
                    cell = self.parse_seq(stop_kinds=('&', 'ROWSEP'))
                    rows[-1].append(cell)
                    if self.peek() and self.peek()[0] == '&':
                        self.pop()
                    elif self.peek() and self.peek()[0] == 'ROWSEP':
                        self.pop()
                        rows.append([])
                mat = ET.Element(_m('m'))
                for row in rows:
                    mr = ET.SubElement(mat, _m('mr'))
                    for cell in row:
                        e_el = ET.SubElement(mr, _m('e'))
                        _flatten_children(e_el, cell)
                beg, end = delims[env]
                if beg or end:
                    d = ET.Element(_m('d'))
                    pr = ET.SubElement(d, _m('dPr'))
                    ET.SubElement(pr, _m('begChr'), {_m('val'): beg})
                    ET.SubElement(pr, _m('endChr'), {_m('val'): end})
                    e_el = ET.SubElement(d, _m('e'))
                    e_el.append(mat)
                    return d
                return mat
            if val in ('text', 'textrm'):
                return self.run(self.parse_raw_text_group(), plain_text=True)
            if val == 'operatorname':
                return self.run(self.parse_raw_text_group(), upright=True)
            if val in ('mathrm', 'mathbf', 'boldsymbol', 'bm'):
                nodes = self.parse_group_nodes()
                upright = val in ('mathrm', 'mathbf')
                bold = val in ('mathbf', 'boldsymbol', 'bm')
                _apply_run_style(nodes, upright=upright, bold=bold)
                if len(nodes) == 1:
                    return nodes[0]
                grp = ET.Element(_m('oMath'))
                for n in nodes:
                    grp.append(n)
                return grp
            if val == 'mathbb':
                raw = self.parse_raw_text_group()
                mapped = ''.join(DOUBLE_STRUCK.get(ch, ch) for ch in raw)
                return self.run(mapped, upright=True)
            if val == 'mathcal':
                raw = self.parse_raw_text_group()
                mapped = ''.join(CALLIGRAPHIC.get(ch, ch) for ch in raw)
                return self.run(mapped, upright=False)
            if val in FUNC_OPS:
                # Merge \arg \max / \arg \min cleanly with a thin mathematical space.
                if val == 'arg' and self.peek() and self.peek()[0] == 'CMD' and self.peek()[1] in ('max', 'min'):
                    nxt = self.pop()[1]
                    return self.run(f'arg\u2009{nxt}', upright=True)
                return self.run(val, upright=True)
            if val in SYMBOLS:
                # Do NOT mark math symbols as <m:nor/> so operators like ∈, ≤, → keep math spacing.
                return self.run(SYMBOLS[val], upright=False)
            raise ValueError(f'Unsupported LaTeX command: \\{val}')
        raise ValueError(f'Unexpected token: {tok}')


def _apply_run_style(nodes, upright=False, bold=False):
    """Apply upright / bold OMML run styles recursively to parsed math nodes."""
    sty_val = 'b' if (bold and upright) else ('bi' if bold else ('p' if upright else None))
    for root in nodes:
        for r in root.iter(_m('r')):
            mrpr = r.find(_m('rPr'))
            if sty_val:
                if mrpr is None:
                    mrpr = ET.Element(_m('rPr'))
                    r.insert(0, mrpr)
                sty = mrpr.find(_m('sty'))
                if sty is None:
                    sty = ET.SubElement(mrpr, _m('sty'))
                sty.set(_m('val'), sty_val)
            if bold:
                arpr = r.find(_a('rPr'))
                if arpr is not None:
                    arpr.set('b', '1')


def _flatten_children(parent, nodes):
    for node in nodes:
        if node.tag == _m('oMath'):
            _flatten_children(parent, list(node))
        else:
            parent.append(node)


def fallback_unicode(latex):
    """Readable Unicode plain-text representation for <mc:Fallback>."""
    text = latex.strip()
    text = re.sub(r'\\(?:left|right)\s*\.', '', text)
    text = re.sub(r'\\(?:left|right)\s*', '', text)
    text = re.sub(r'\\begin\{[a-zA-Z]+\}', '[', text)
    text = re.sub(r'\\end\{[a-zA-Z]+\}', ']', text)
    text = text.replace('\\\\', '; ').replace('&', ', ')
    text = text.replace('\\{', '\uE001').replace('\\}', '\uE002')
    text = text.replace('\\|', '‖')
    text = re.sub(r'\\(?:qquad|quad|[,;:! ])', ' ', text)
    text = re.sub(r'\\arg\s*\\(max|min)(?![A-Za-z])', r'arg \1', text)
    for fn in sorted(FUNC_OPS, key=len, reverse=True):
        text = re.sub(rf'\\{fn}(?![A-Za-z])', fn, text)
    for cmd, sym in sorted({**NARY_OPS, **SYMBOLS}.items(), key=lambda kv: -len(kv[0])):
        if cmd.isalpha():
            text = re.sub(rf'\\{cmd}(?![A-Za-z])', sym, text)
    # Iteratively unwrap nested braces for style macros, accents, sqrt, and frac.
    accent_names = '|'.join(sorted(ACCENTS.keys(), key=len, reverse=True))
    for _ in range(5):
        prev = text
        text = re.sub(rf'\\({accent_names})\{{([^{{}}]*)\}}', lambda m: m.group(2) + ACCENTS[m.group(1)], text)
        text = re.sub(rf'\\({accent_names})\s+([A-Za-z0-9α-ωΑ-Ω])', lambda m: m.group(2) + ACCENTS[m.group(1)], text)
        text = re.sub(r'\\(?:text|textrm|mathrm|mathbf|boldsymbol|bm|operatorname)\{([^{}]*)\}', r'\1', text)
        text = re.sub(r'\\mathbb\{([^{}]*)\}', lambda m: ''.join(DOUBLE_STRUCK.get(c, c) for c in m.group(1)), text)
        text = re.sub(r'\\mathcal\{([^{}]*)\}', lambda m: ''.join(CALLIGRAPHIC.get(c, c) for c in m.group(1)), text)
        text = re.sub(r'\\sqrt\[([^\]]+)\]\{([^{}]*)\}', r'(\2)^(1/\1)', text)
        text = re.sub(r'\\sqrt\{([^{}]*)\}', r'√(\1)', text)
        text = re.sub(r'\\(?:d|t)?frac\{([^{}]*)\}\{([^{}]*)\}', r'(\1)/(\2)', text)
        text = re.sub(r'\\(?:d|t)?frac([A-Za-z0-9])([A-Za-z0-9])', r'(\1)/(\2)', text)
        if text == prev:
            break
    text = text.replace('{', '').replace('}', '')
    text = text.replace('\uE001', '{').replace('\uE002', '}')
    return re.sub(r'\s+', ' ', text).strip()


def can_convert(latex):
    cleaned = (latex or '').strip().strip('$')
    if not cleaned:
        return False, 'Empty formula'
    for hint in UNSUPPORTED_HINTS:
        if hint in cleaned:
            return False, f'Complex LaTeX construct ({hint}); use SVG/PNG math rendering'
    try:
        build_alt_content(cleaned)
        return True, 'ok'
    except ValueError as exc:
        return False, str(exc)


def build_alt_content(latex, size_pt=20.0, color_hex='17202A', cjk_font='Microsoft YaHei', align='left'):
    """Build an <mc:AlternateContent> XML element ready to place inside an <a:p>."""
    cleaned = (latex or '').strip().strip('$')
    if not cleaned:
        raise ValueError('Empty formula')
    for hint in UNSUPPORTED_HINTS:
        if hint in cleaned:
            raise ValueError(f'Unsupported complex LaTeX construct: {hint}')
    tokens = _tokenize(cleaned)
    parser = _Parser(tokens, size_pt=size_pt, color_hex=color_hex, cjk_font=cjk_font)
    nodes = parser.parse_seq()
    if parser.pos < len(tokens):
        raise ValueError(f'Unconsumed LaTeX tokens starting at {tokens[parser.pos]}')

    jc_map = {'l': 'left', 'left': 'left', 'r': 'right', 'right': 'right', 'c': 'centerGroup', 'center': 'centerGroup', 'ctr': 'centerGroup'}
    jc_val = jc_map.get(str(align or 'left').strip().lower(), 'left')

    alt = ET.Element(f'{{{NS_MC}}}AlternateContent')
    choice = ET.SubElement(alt, f'{{{NS_MC}}}Choice', Requires='a14')
    a14m = ET.SubElement(choice, f'{{{NS_A14}}}m')
    para = ET.SubElement(a14m, _m('oMathPara'))
    para_pr = ET.SubElement(para, _m('oMathParaPr'))
    ET.SubElement(para_pr, _m('jc'), {f'{{{NS_M}}}val': jc_val})
    omath = ET.SubElement(para, _m('oMath'))
    _flatten_children(omath, nodes)
    # Invariant: ECMA-376 CT_OMathArg forbids nested <m:oMath>; PowerPoint silently drops subsequent shapes if violated.
    if omath.find(f'.//{_m("oMath")}') is not None:
        raise ValueError('Internal OMML error: nested <m:oMath> inside math argument')

    fb = ET.SubElement(alt, f'{{{NS_MC}}}Fallback')
    fb_text = fallback_unicode(cleaned)
    fb_has_cjk = bool(CJK_RE.search(fb_text))
    r = ET.SubElement(fb, _a('r'))
    rpr = ET.SubElement(r, _a('rPr'), lang='zh-CN' if fb_has_cjk else 'en-US', sz=str(int(round(size_pt * 100))))
    sf = ET.SubElement(rpr, _a('solidFill'))
    ET.SubElement(sf, _a('srgbClr'), val=color_hex.lstrip('#').upper())
    ET.SubElement(rpr, _a('latin'), typeface='Cambria Math')
    if fb_has_cjk:
        ET.SubElement(rpr, _a('ea'), typeface=cjk_font)
    t = ET.SubElement(r, _a('t'))
    t.text = fb_text

    ET.fromstring(ET.tostring(alt, encoding='utf-8'))
    return alt


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('latex', help='LaTeX math expression')
    parser.add_argument('--size', type=float, default=20.0)
    parser.add_argument('--color', default='17202A')
    parser.add_argument('--align', default='left')
    args = parser.parse_args()
    try:
        el = build_alt_content(args.latex, args.size, args.color, align=args.align)
    except ValueError as exc:
        print(json.dumps({'ok': False, 'error': str(exc)}, ensure_ascii=False))
        return 1
    print(json.dumps({
        'ok': True,
        'fallback': fallback_unicode(args.latex),
        'xml': ET.tostring(el, encoding='unicode'),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
