"""把讲稿里的代码、公式和符号改写成 TTS 能顺口念出来的中文读法。

沿用课程生产讲稿的符号读法规则。改写后仍残留的
奇怪符号由 leftovers() 报告，供人工在讲稿里改成汉字。
"""
import re

OPS = [  # 顺序重要：长的先换
    ("->", "的"), ("<=", "小于等于"), (">=", "大于等于"), ("==", "等于"), ("!=", "不等于"),
    ("&&", "并且"), ("||", "或者"), ("++", "加加"), ("--", "减减"), ("+=", "加等于"), ("-=", "减等于"),
    ("<<", "左移"), (">>", "右移"), ("..", "到"), ("…", "到"), ("⋯", "到"),
    ("≤", "小于等于"), ("≥", "大于等于"), ("≠", "不等于"), ("×", "乘"), ("÷", "除以"), ("·", "乘"),
]
SINGLE = {"<": "小于", ">": "大于", "=": "等于", "+": "加", "*": "乘", "/": "除以", "%": "模", "!": "非",
          "^": "的", "~": "取反", "&": "取地址", "|": "或"}

UNIT_NAMES = {
    "kN·m": "千牛米", "N·m": "牛米", "kN": "千牛",
    "m/s²": "米每二次方秒", "rad/s": "弧度每秒", "ms": "毫秒",
}
UNIT_SYMBOLS = "|".join(re.escape(unit) for unit in UNIT_NAMES)
QUANTITY_END = re.compile(rf"[0-9][ \t]*(?:{UNIT_SYMBOLS})$")
QUANTITY = re.compile(
    r"(?:(?P<sign>[-−])[ \t]*)?(?<![A-Za-z0-9_.])(?<![eE][+−-])"
    rf"(?P<number>[0-9]+(?:\.[0-9]+)?)[ \t]*(?P<unit>{UNIT_SYMBOLS})"
    r"(?![A-Za-z0-9_⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺])(?![ \t]*[/·^*]|\.[A-Za-z])"
)
# 公式、代码整段交给 read_code，避免把其中的变量名或表达式片段当作单位。
PROSE_OR_MARKUP = re.compile(r"`[^`]+`|\$[^$]+\$|" + QUANTITY.pattern)


def spoken_quantity(match):
    sign = match["sign"] or ""
    if sign:
        before = match.string[:match.start()].rstrip()
        if not before or before[-1] in "为是于：:（(=，,、；;":
            sign = "负"
        elif QUANTITY_END.search(before):
            sign = "减"
    number = match["number"]
    whole, point, fraction = number.partition(".")
    if point:
        # 整数可由配音器按数值读。小数部分必须逐位保留，2.50 和 2.5 的精度不同。
        whole = cn_num(int(whole)) if len(whole) <= 2 else whole
        number = whole + "点" + fraction.translate(str.maketrans("0123456789", "零一二三四五六七八九"))
    return sign + number + UNIT_NAMES[match["unit"]]


def read_code(src: str) -> str:
    """反引号或 $..$ 里的一小段代码/公式 → 读法。"""
    s = src.strip()
    quantity = QUANTITY.fullmatch(s)
    if quantity:
        return spoken_quantity(quantity)
    s = s.replace("\\le", "<=").replace("\\ge", ">=").replace("\\neq", "!=").replace("\\log", "log")
    s = s.replace("\\cdot", "*").replace("\\times", "*").replace("\\ldots", "..").replace("\\dots", "..")
    s = re.sub(r"\\[a-zA-Z]+", "", s).replace("{", "(").replace("}", ")")
    s = s.replace("−", "-")
    # 复杂度 O(...)
    s = re.sub(r"\bO\s*\(", "O 的(", s)
    s = re.sub(r"(\w)\s*\^\s*2\b", r"\1方", s)
    s = re.sub(r"(\w)\s*\^\s*3\b", r"\1的三次方", s)
    s = re.sub(r"(\w)\s*\^\s*(\w+)", r"\1的\2次方", s)
    # sizeof(bool) 之类保留函数名
    # 左闭右开区间 [lo, hi) → lo 到 hi 之前
    s = re.sub(r"\[\s*([^\[\],()]+?)\s*,\s*([^\[\],()]+?)\s*\)", r" \1 到 \2 之前 ", s)
    # 一元负号：前一个非空白字符是开头、运算符、左括号或逗号（seen[-1]、x = -1、f(a, -b)）。
    # 前面是操作数的“n - 1”是减法——曾把 `a[n - 1]` 读成“a n 负 1”。要在去掉方括号之前判断。
    s = re.sub(r"(^|[(\[,=<>+*/!&|:?]|\breturn|\bcase)(\s*)-(?=\s*[\w(])", r"\1\2负", s)   # 集合里不放“-”：--S.top 是自减
    # 下标 a[i] → a i；a[0..n-1] → a 0 到 n 减 1
    s = re.sub(r"\[", " ", s); s = re.sub(r"\]", " ", s)
    # 两边带空格的箭头是图里的弧或路径（s -> a -> t），读“到”；p->next 仍读“的”
    s = re.sub(r"\s+(?:->|→)\s+", " 到 ", s)
    s = re.sub(r"\+\s*(?:\.\.\.|…|⋯)\s*\+", " 一直加到 ", s)
    s = s.replace("C++", "C 加加").replace("...", " 一直到 ")
    for a, b in OPS:
        s = s.replace(a, f" {b} ")
    out = []
    for ch in s:
        out.append(f" {SINGLE[ch]} " if ch in SINGLE else ch)
    s = "".join(out)
    s = s.replace("-", " 减 ")
    s = re.sub(r"O 的\(", "O ", s)
    s = re.sub(r"[(){};]", " ", s)
    s = s.replace(",", "，")
    s = re.sub(r"\s+", " ", s).strip()
    return s

def cn_num(n: int) -> str:
    """0–99 → 汉字读法（10 → 十，12 → 十二，20 → 二十）。"""
    d = "零一二三四五六七八九"
    if n < 10: return d[n]
    a, b = divmod(n, 10)
    return ("" if a == 1 else d[a]) + "十" + (d[b] if b else "")

def speakify(text: str) -> str:
    """一段口播正文（可能含 Markdown、反引号代码、$公式$）→ 纯口语文本。"""
    t = PROSE_OR_MARKUP.sub(lambda m: spoken_quantity(m) if m["unit"] else m[0], text)
    # 数学记号先换成汉字（反引号里外都一样）：∞、⌊x⌋、⌈x⌉、floor()/ceil()、log₂x
    t = t.replace("∞", "无穷大")
    t = re.sub(r"log\s*_?\s*[₂2]\s*(?:\(\s*([^()]+?)\s*\)|([A-Za-z0-9]+))",
               lambda m: f"以 2 为底 {m.group(1) or m.group(2)} 的对数", t)
    t = re.sub(r"\b(min|max)\s*\(\s*([^(),]+?)\s*,\s*([^(),]+?)\s*\)",
               lambda m: f"{m.group(2)} 和 {m.group(3)} 中{'较小' if m.group(1) == 'min' else '较大'}的", t)
    t = re.sub(r"⌊\s*([^⌊⌋]+?)\s*⌋", r"\1 向下取整", t)
    t = re.sub(r"⌈\s*([^⌈⌉]+?)\s*⌉", r"\1 向上取整", t)
    t = re.sub(r"\bfloor\s*\(((?:[^()]|\([^()]*\))+)\)", r"\1 向下取整", t)
    t = re.sub(r"\bceil\s*\(((?:[^()]|\([^()]*\))+)\)", r"\1 向上取整", t)
    t = re.sub(r"`([^`]+)`", lambda m: " " + read_code(m.group(1)) + " ", t)
    t = re.sub(r"\$([^$]+)\$", lambda m: " " + read_code(m.group(1)) + " ", t)
    t = t.replace("**", "").replace("__", "")
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)          # Markdown 链接
    t = t.replace("−", "-")
    t = re.sub(r"\s+->\s+|\s*→\s*", "到", t)                 # 正文里的路径 s -> a、s→a；p->next 不动
    t = t.replace("C++", "C 加加").replace("...", "一直到")
    # 试卷小题号 二.10 → 二点十（原样会被念成“二雄”“二点一零”之类）
    t = re.sub(r"([一二三四五六七八九])\.(\d{1,2})(?!\d)", lambda m: f"{m.group(1)}点{cn_num(int(m.group(2)))}", t)
    # 正文里的 1..n、1…n、n+1、n-1、-1
    t = re.sub(r"(\w)\s*(?:\.\.|…|⋯)\s*(\w)", r"\1到\2", t)
    t = re.sub(r"(?<![\w一-鿿])-(\d)", r"负\1", t)
    t = re.sub(r"(?<=[A-Za-z0-9])\s*\+\s*(?=[A-Za-z0-9])", "加", t)
    t = re.sub(r"(?<=[A-Za-z])\s*-\s*(?=[A-Za-z0-9])", "减", t)
    t = re.sub(r"(?<=[0-9])\s*-\s*(?=[A-Za-z])", "减", t)
    t = re.sub(r"(?<=[A-Za-z0-9])\s*=\s*(?=[A-Za-z0-9])", "等于", t)
    t = re.sub(r"\[([^\]]*)\]", lambda m: " " + m.group(1) + " ", t)   # 正文里的 [3, -1, 2] 之类
    t = re.sub(r"[“”\"「」『』]", "", t)
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r" ?([，。！？；：、]) ?", r"\1", t)
    return t.strip()

def leftovers(text: str):
    """返回合成时可能读错的残留符号。"""
    return sorted(set(re.findall(r"[\[\]{}<>=*/\\^_|&#@~`$]", text)))

def risky(src: str):
    """讲稿原文（转读法之前）里转换后虽不残留符号、但会读得别扭或读错的写法。"""
    out = []
    for code in re.findall(r"`([^`]+)`", src):
        body = code.strip().rstrip(";").strip()
        if len(body) > 28 or ";" in body:
            out.append(f"整行代码会被逐字念出，改成说它在做什么：{code[:30]}")
        if re.search(r"[A-Za-z_]\w*\s+\*\s*[A-Za-z_(]|\(\s*\*\s*\w", code) and not re.search(r"\w\s+\*\s+\w", code):
            out.append(f"指针星号会读成“乘”，改成“指针 x”：{code[:30]}")
        if re.search(r"(?<![&])&(?![&])", code):
            out.append(f"单个 & 会读成“取地址”，引用参数改成“引用参数 x”：{code[:30]}")
        if "%" in code or "printf" in code:
            out.append(f"printf 格式串读不顺，改成说打印什么：{code[:30]}")
    return out

if __name__ == "__main__":
    import sys; sys.stdout.reconfigure(encoding="utf-8")
    for s in ["`O(n + M)`", "`seen[a[i]] = true;`", "`while (answer <= n && seen[answer]) ++answer;`", "`p->next`",
              "数组 `a[0..n-1]` 里", "$O(n^2)$", "[3, -1, 1, 3, 7, 2]", "答案是 n+1，否则在 1..n 中", "`a[i] >= 1 && a[i] <= n`",
              "`long long sum = (long long)a[left] + a[right];`", "`if (!seen[x])`"]:
        print(s, "=>", speakify(s))
