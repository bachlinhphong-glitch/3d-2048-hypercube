#!/usr/bin/env python3
"""Comprehensive v8.0 static quality gate for 3D 2048 & Hypercube."""
import os
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAX_JS_LINES = 1000
MAX_METHOD_LINES = 120
MAX_IMPORTANT = 30


def run_audit():
    errors = 0

    # 1. Service Worker CACHE_URLS existence & full src/ coverage
    sw_text = (ROOT / 'sw.js').read_text(encoding='utf-8')
    sw_urls = re.findall(r"'(\./[^']+)'", sw_text)
    for rel in sw_urls:
        if not (ROOT / rel).exists():
            print('MISSING SW ASSET:', rel)
            errors += 1
    for fp in sorted((ROOT / 'src').rglob('*')):
        if fp.is_file() and fp.suffix in ('.js', '.css'):
            rel = './' + fp.relative_to(ROOT).as_posix()
            if rel not in sw_urls:
                print('UNCACHED SRC ASSET in sw.js:', rel)
                errors += 1

    # 2. index.html local asset links
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    for rel in re.findall(r'(?:href|src)="(\./[^"?]+)', html):
        if not (ROOT / rel).exists():
            print('MISSING HTML ASSET:', rel)
            errors += 1

    # 3. ES module relative imports & named/default export resolution across src/**/*.js
    js_files = sorted(fp for fp in (ROOT / 'src').rglob('*.js') if fp.is_file())
    top_js_files = sorted(fp for fp in (ROOT / 'src').glob('*.js') if fp.is_file())
    exports_map = {}
    for fp in js_files:
        src = fp.read_text(encoding='utf-8')
        ex = set(re.findall(r'export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)', src))
        for blk in re.findall(r'export\s*\{([^}]+)\}', src):
            for item in blk.split(','):
                item = item.strip()
                if item:
                    ex.add(re.split(r'\s+as\s+', item)[-1].strip())
        if re.search(r'\bexport\s+default\b', src):
            ex.add('default')
        exports_map[os.path.normpath(str(fp))] = ex

    for fp in js_files:
        src = fp.read_text(encoding='utf-8')
        for m in re.finditer(r"import\s+(?:(\*\s+as\s+\w+)|\{([^}]+)\}|([A-Za-z_$][\w$]*))\s+from\s+['\"](\./[^'\"]+)['\"]", src):
            _, named, def_imp, rel = m.groups()
            target = os.path.normpath(os.path.join(str(fp.parent), rel))
            if not os.path.exists(target):
                print('MISSING IMPORT:', fp.name, '->', rel)
                errors += 1
                continue
            target_ex = exports_map.get(target, set())
            if def_imp and 'default' not in target_ex:
                print('MISSING DEFAULT EXPORT:', target, 'from', fp.name)
                errors += 1
            if named:
                for item in named.split(','):
                    item = item.strip()
                    if not item:
                        continue
                    orig = re.split(r'\s+as\s+', item)[0].strip()
                    if orig not in target_ex:
                        print('MISSING NAMED EXPORT:', orig, 'in', target, 'from', fp.name)
                        errors += 1

    # 4. Modular CSS integrity (braces, keyframes, vars, dead classes, empty blocks, !important cap)
    css_files = sorted((ROOT / 'src/styles').glob('*.css'))
    css_parts = []
    for cf in css_files:
        c = cf.read_text(encoding='utf-8')
        css_parts.append(c)
        if c.count('{') != c.count('}'):
            print('UNBALANCED CSS BRACES:', cf.name)
            errors += 1
        if 'zen_clay' in c or 'modern_slate' in c:
            print('LEGACY THEME ALIAS in CSS:', cf.name)
            errors += 1
    css = '\n'.join(css_parts)
    kf_defs = set(re.findall(r'@keyframes\s+([a-zA-Z0-9_-]+)', css))
    kf_uses = set(re.findall(r'animation(?:-name)?:\s*([a-zA-Z0-9_-]+)', css))
    for m in re.findall(r'animation:\s*([^;}{]+);', css):
        for part in m.split(','):
            toks = part.strip().split()
            if toks and not re.match(r'^(\d|none|infinite|linear|ease|alternate|forwards)', toks[0]):
                kf_uses.add(toks[0])
    missing_kf = kf_uses - kf_defs - {'none'}
    missing_vars = set(re.findall(r'var\((--[a-zA-Z0-9_-]+)\)', css)) - set(re.findall(r'(--[a-zA-Z0-9_-]+)\s*:', css))
    if missing_kf:
        print('MISSING KEYFRAMES:', sorted(missing_kf))
        errors += len(missing_kf)
    if missing_vars:
        print('MISSING CSS VARS:', sorted(missing_vars))
        errors += len(missing_vars)

    no_cmt_css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    all_js_text = '\n'.join(fp.read_text(encoding='utf-8') for fp in js_files)
    all_src_comb = html + '\n' + all_js_text
    src_toks = set(re.findall(r'[a-zA-Z_-][a-zA-Z0-9_-]*', all_src_comb))
    dyn_prefixes = ('heat-lvl-', 'theme-', 'bgm-', 'phase-', 'lang-', 'tier-', 'combo-', 'status-', 'active-')
    dead_css_cls = [
        c for c in sorted(set(re.findall(r'\.([a-zA-Z_-][a-zA-Z0-9_-]*)(?=[^a-zA-Z0-9_-])', no_cmt_css)))
        if not re.match(r'^\d', c) and c not in src_toks and c not in all_src_comb and not any(c.startswith(p) for p in dyn_prefixes)
    ]
    dead_kf = [k for k in sorted(kf_defs) if len(re.findall(r'\b' + re.escape(k) + r'\b', no_cmt_css + '\n' + all_src_comb)) <= 1]
    empty_blocks = len(re.findall(r'\{\s*\}', no_cmt_css))
    for label, val in (('DEAD CSS CLASSES', dead_css_cls), ('UNUSED KEYFRAMES', dead_kf)):
        if val:
            print(label + ':', val)
            errors += len(val)
    if empty_blocks:
        print('EMPTY CSS BLOCKS:', empty_blocks)
        errors += empty_blocks

    imp_count = css.count('!important')
    if imp_count > MAX_IMPORTANT:
        print(f'EXCESS CSS !important: {imp_count} > {MAX_IMPORTANT}')
        errors += 1

    # 5. Locale packs 4-language parity + placeholder parity + HTML/JS t() coverage
    lang_map = {}
    for lang in ('vi', 'en', 'ja', 'ko'):
        lp = ROOT / 'src/locales' / f'{lang}.js'
        if not lp.exists():
            print('MISSING LOCALE FILE:', lp.name)
            errors += 1
            continue
        sec = lp.read_text(encoding='utf-8')
        lang_map[lang] = {
            m.group(1): (m.group(2) if m.group(2) is not None else m.group(3))
            for m in re.finditer(r"^\s{2}([a-zA-Z0-9_]+)\s*:\s*(?:'((?:\\'|[^'])*)'|\"((?:\\\"|[^\"])*)\")", sec, re.M)
        }
    base_keys = set(lang_map.get('vi', {}).keys())
    for lang in ('en', 'ja', 'ko'):
        ks = set(lang_map.get(lang, {}).keys())
        if ks != base_keys:
            print(f'I18N KEY MISMATCH vi vs {lang}: -{sorted(base_keys - ks)} +{sorted(ks - base_keys)}')
            errors += len(base_keys ^ ks)
        for k in base_keys & ks:
            ph1 = set(re.findall(r'\{[a-zA-Z0-9_]+\}', lang_map['vi'][k]))
            ph2 = set(re.findall(r'\{[a-zA-Z0-9_]+\}', lang_map[lang][k]))
            if ph1 != ph2:
                print(f'I18N PLACEHOLDER MISMATCH {lang}.{k}: {ph1} vs {ph2}')
                errors += 1

    html_i18n = set(re.findall(r'data-i18n(?:-title|-placeholder|-html|-label)?="([^"]+)"', html))
    js_i18n = set()
    for fp in top_js_files:
        if fp.name != 'i18n.js':
            js_i18n.update(re.findall(r"\bt\s*\(\s*'([a-zA-Z0-9_]+)'", fp.read_text(encoding='utf-8')))
    for label, missing in (('MISSING HTML i18n', html_i18n - base_keys), ('MISSING JS i18n', js_i18n - base_keys)):
        if missing:
            print(label + ':', sorted(missing))
            errors += len(missing)

    long_vi = [k for k, v in lang_map.get('vi', {}).items() if len(v) > 95]
    if long_vi:
        print('VERBOSE VI STRINGS (>95 chars):', long_vi)
        errors += len(long_vi)

    # 6. File size cap (<= 1,000L), method size cap (< 120L), unguarded localStorage, dead methods
    ignore_methods = {'constructor', 'render', 'update', 'dispose', 'init', 'start', 'stop', 'destroy', 'reset', 'handleContextRestored'}
    method_pat = re.compile(r'^(?:  )?(?:async\s+)?([A-Za-z_]\w*)\s*\([^;]*\)\s*\{')
    oversized_files = []
    oversized_methods = []
    dead_methods = []
    for fp in js_files:
        lines = fp.read_text(encoding='utf-8').splitlines()
        if len(lines) > MAX_JS_LINES:
            oversized_files.append((len(lines), fp.relative_to(ROOT).as_posix()))
        for idx, line in enumerate(lines):
            if 'localStorage.' in line:
                ctx = '\n'.join(lines[max(0, idx - 10):idx + 2])
                if 'try' not in ctx and 'safeStorage' not in line:
                    print('UNGUARDED localStorage:', fp.name, idx + 1)
                    errors += 1
        if fp.parent.name == 'locales':
            continue
        starts = []
        for ln, l in enumerate(lines, 1):
            m = method_pat.match(l)
            if m and m.group(1) not in ('if', 'for', 'while', 'switch', 'catch', 'else', 'return', 'const', 'let', 'function', 'get', 'set'):
                starts.append((ln, m.group(1)))
                name = m.group(1)
                if name not in ignore_methods and len(re.findall(r'\b' + re.escape(name) + r'\b', all_src_comb)) <= 1:
                    dead_methods.append((fp.name, name))
        for idx, (ln, name) in enumerate(starts):
            end = starts[idx + 1][0] - 1 if idx + 1 < len(starts) else len(lines)
            if end - ln + 1 >= MAX_METHOD_LINES:
                oversized_methods.append((end - ln + 1, fp.name, name, ln))

    if oversized_files:
        print(f'OVERSIZED JS FILES (>{MAX_JS_LINES}L):', oversized_files)
        errors += len(oversized_files)
    if dead_methods:
        print('DEAD METHODS:', dead_methods)
        errors += len(dead_methods)
    if oversized_methods:
        print(f'OVERSIZED METHODS (>={MAX_METHOD_LINES}L):', oversized_methods)
        errors += len(oversized_methods)

    # 7. Missing cross-module import check (catches forgotten imports after refactors)
    exported_syms = {}
    for fp in top_js_files:
        txt = fp.read_text(encoding='utf-8')
        for m in re.finditer(r'export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)', txt):
            exported_syms.setdefault(m.group(1), []).append(fp.name)
        for m in re.finditer(r'export\s*\{([^}]+)\}', txt):
            for part in m.group(1).split(','):
                nm = part.strip().split(' as ')[-1].strip()
                if nm:
                    exported_syms.setdefault(nm, []).append(fp.name)
    skip_syms = {'t', 'init', 'dispose', 'update', 'render', 'clear', 'start', 'stop', 'reset', 'save', 'load', 'state', 'config', 'default'}
    for fp in top_js_files:
        txt = fp.read_text(encoding='utf-8')
        code = re.sub(r'//.*', '', txt)
        code = re.sub(r'/\*.*?\*/', '', code, flags=re.S)
        code = re.sub(r"'[^'\\]*(?:\\.[^'\\]*)*'", "''", code)
        code = re.sub(r'"[^"\\]*(?:\\.[^"\\]*)*"', '""', code)
        declared = set()
        for m in re.finditer(r'import\s+(.+?)\s+from\s+', txt, flags=re.S):
            declared.update(nm for nm in re.findall(r'\b([A-Za-z_$][\w$]*)\b', m.group(1)) if nm not in ('as', 'default', 'type'))
        for m in re.finditer(r'\b(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)', code):
            declared.add(m.group(1))
        for m in re.finditer(r'(?:const|let|var)\s*\{([^}]+)\}', code):
            declared.update(re.findall(r'\b([A-Za-z_$][\w$]*)\b', m.group(1)))
        for sym, origins in exported_syms.items():
            if sym in skip_syms or sym in declared:
                continue
            for m in re.finditer(rf'(?<![.\w$]){re.escape(sym)}(?![\w$:])', code):
                ls = code.rfind('\n', 0, m.start()) + 1
                le = code.find('\n', m.start())
                line = code[ls:le if le != -1 else len(code)]
                if re.match(rf'^\s*(?:async\s+)?(?:get\s+|set\s+|static\s+)?{re.escape(sym)}\s*\(', line):
                    continue
                if re.search(r'(?:function\s*\w*\s*|=>|\bcatch\s*)\([^)]*$', line[:m.start() - ls]):
                    continue
                print(f'MISSING IMPORT: {fp.name} uses {sym} (exported by {origins})')
                errors += 1
                break

    max_js_l = max(len(fp.read_text(encoding='utf-8').splitlines()) for fp in js_files)
    print(f'SW cache: {len(sw_urls)} | JS modules: {len(js_files)} (max {max_js_l}L) | CSS files: {len(css_files)} ({imp_count} !important)')
    print(f'i18n: {len(base_keys)} keys x 4 lazy locales | Oversized files/methods: {len(oversized_files)}/{len(oversized_methods)} | Dead methods: {len(dead_methods)}')
    print(f'STATIC_AUDIT_ERRORS = {errors}')
    return errors


if __name__ == '__main__':
    sys.exit(1 if run_audit() else 0)
