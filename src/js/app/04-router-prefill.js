// ---------- QUESTION ROUTER PREFILL: deterministic value extraction & solver prefilling ----------
// 100% offline, 100% deterministic & algorithmic (zero ML). Pure planning core + DOM apply glue.
// No DOM access in extractQuantities / classifyField / planPrefill, so Node can test them directly.

const QRPrefill = (() => {
  const MAX_CHARS = 4000;

  // Strip MCQ option blocks (including bilingual Svarmuligheder/Options and 2-option inline "A) ... B) ...")
  // so answer distractors never leak into prefilled values.
  function stripOptionBlocks(raw) {
    let s = raw;
    if (typeof QR !== 'undefined' && typeof QR.splitZones === 'function') {
      const z = QR.splitZones(s);
      s = [z.setup, z.ask].filter(Boolean).join('\n\n');
    }
    // Strip any leftover bilingual option header block ("**Svarmuligheder (Dansk):** ..." up to next Question/End)
    s = s.replace(/\*{0,2}(?:Svarmuligheder|Options)\s*(?:\([^)]*\))?\s*:\*{0,2}[\s\S]*?(?=\*{0,2}(?:Question|Spørgsmål)\s+\d|$)/gi, '\n\n');
    // Strip inline 2+ option runs ("A) <val> B) <val>" at sentence end or after punctuation)
    s = s.replace(/(?:^|(?<=[.?!:;]\s+))A\)\s+[^.\n]{1,60}?\s+B\)\s+[^?\n]{1,60}?(?=\s+(?:Hvad|Hvilke|What|Which|Find|Bestem|Beregn|Calculate|Determine)\b|$|\n)/g, ' ');
    return s;
  }

  // ---- Case-preserving preprocessor (preserves SI prefix/unit case: mT vs MT, V vs v, T vs t) ----
  const DA_WORDS = /(?<![\wæøå])(?:og|er|du|vi|man|hvis|når|skal|vil|mellem|uden|en|et|den|det|der|med|på|som|til|af|fra|har|hvad|hvor|hvilke[nt]?|ikke|bliver|sig|efter|ved|kan)(?![\wæøå])/gi;
  const EN_WORDS = /\b(?:the|is|are|an|and|of|with|from|to|in|on|has|have|what|which|how|that|it|by)\b/gi;
  // A question pasted in Danish and English on one line (a text input turns line breaks into spaces):
  // drop the Danish sentences whose numbers all occur in the English ones too, so no data is lost.
  function dropDanishTwin(raw) {
    const count = (re, t) => (t.match(re) || []).length;
    const numbers = t => (t.match(/\d+(?:[.,]\d+)?/g) || []).map(n => Number(n.replace(',', '.')));
    const parts = raw.split(/(?<=[.?!])\s+/).map(t => {
      const da = count(DA_WORDS, t) + count(/[æøå]/gi, t), en = count(EN_WORDS, t);
      return { t, lang: da > en ? 'da' : en >= 2 ? 'en' : null };
    });
    const english = new Set(numbers(parts.filter(p => p.lang === 'en').map(p => p.t).join(' ')));
    if (!parts.some(p => p.lang === 'en')) return raw;
    return parts.filter(p => p.lang !== 'da' || !numbers(p.t.replace(/Spørgsmål\s*\/\s*Question\s+\d+/gi, '')).every(n => english.has(n)))
      .map(p => p.t).join(' ');
  }

  // Thousands separators: Danish "1.200,5 kg" and "2.000 V/m", English "1,200.5 kg" and "12,000 N".
  // A single group of three is also a valid decimal ("1.000 kg" in a DTU exam), so it is only joined when the
  // text writes its decimals with the other sign; readAsDecimal() names the ones that stay unclear.
  const GROUP = sep => String.raw`(?<![\w.,^])[1-9]\d{0,2}(?:[${sep}]\d{3})`, NOT_EXP = String.raw`(?!\d|[eE][-+]?\d)(?!\s*(?:\*|x)\s*10\b)`;
  const isDanish = s => (s.match(DA_WORDS) || []).length > (s.match(EN_WORDS) || []).length;
  function decimalSign(s) {
    const comma = /\d,\d{1,2}(?!\d)/.test(s) || /\d,\d+\s*(?:\*|x)\s*10\b|(?<!\d)0,\d/.test(s), dot = /\d\.\d{1,2}(?!\d)|(?<!\d)0\.\d/.test(s);
    return comma === dot ? null : comma ? ',' : '.';
  }
  function joinThousands(s) {
    const strip = sep => m => m.split(sep).join('');
    s = s.replace(new RegExp(GROUP('.') + String.raw`+(?=,\d)`, 'g'), strip('.')).replace(new RegExp(GROUP(',') + String.raw`+(?=\.\d)`, 'g'), strip(','));
    s = s.replace(new RegExp(GROUP('.') + '{2,}' + NOT_EXP, 'g'), strip('.')).replace(new RegExp(GROUP(',') + '{2,}' + NOT_EXP, 'g'), strip(','));
    // "6.371 km" next to "6371 km": the same length, so the dot separates thousands (not "1.200 kg = 1200 g")
    s = s.replace(new RegExp(GROUP('.') + NOT_EXP + String.raw`(?![.,]\d)(\s*)([a-zA-Zμ°]+)`, 'g'), (m, sp, unit) => {
      const n = m.slice(0, m.length - sp.length - unit.length).replace('.', '');
      return new RegExp(String.raw`(?<![\w.,])${n}\s*${unit}(?![\w.,]\w)(?!\w)`).test(s) ? n + sp + unit : m;
    });
    const sign = decimalSign(s);
    if (sign === ',' && isDanish(s)) s = s.replace(new RegExp(GROUP('.') + NOT_EXP + String.raw`(?![.,]\d)`, 'g'), strip('.'));
    if (sign !== ',' && !isDanish(s)) s = s.replace(new RegExp(GROUP(',') + NOT_EXP + String.raw`(?![.,]\d)`, 'g'), strip(','));
    return s;
  }
  // "En vogn på 1.000 g": nothing in the text tells if this is one gram or one kilogram
  function readAsDecimal(rawText) {
    const found = [];
    prepStem(rawText, s => { if (isDanish(s) && !decimalSign(s)) found.push(...(s.match(new RegExp(GROUP('.') + NOT_EXP + String.raw`(?![.,]\d)`, 'g')) || [])); });
    return [...new Set(found)];
  }

  function prepStem(rawText, seeNumbers) {
    let raw = stripOptionBlocks(String(rawText || '').slice(0, MAX_CHARS));
    // Bilingual exam pastes: keep the English half so every number isn't extracted twice.
    const enSplit = raw.match(/(?:\*\*)?Question\s+\d+\s*\(English\)\s*:?(?:\*\*)?/i);
    if (enSplit && /Spørgsmål\s+\d+/i.test(raw.slice(0, enSplit.index))) {
      raw = raw.slice(enSplit.index + enSplit[0].length);
    } else if (!/\n[ \t]*\r?\n/.test(String(rawText || '').trim())) {
      raw = dropDanishTwin(raw);
    } else if (/Spørgsmål\s*\/\s*Question/i.test(raw) && /[æøåÆØÅ]/.test(raw)) {
      const paras = raw.split(/\n{2,}/).filter(p => p.trim() && !/^\*?Spørgsmål\s*\/\s*Question/i.test(p.trim()));
      const enParas = paras.filter(p => !/[æøåÆØÅ]/.test(p) && /\b(?:the|is|are|with|from|what|find|how|a|an)\b/i.test(p));
      if (enParas.length) raw = enParas.join('\n\n');
    }
    let s = raw;
    // Normalize Unicode Mathematical Alphanumeric Symbols (PDF copy-paste: 𝐿 -> L, 𝑡 -> t, 𝑣 -> v, 𝛿 -> δ)
    s = s.replace(/[\u{1D400}-\u{1D7FF}]/gu, c => c.normalize('NFKC'));
    s = s.replace(/[∘˚º]/g, '°');
    s = s.replace(/µ/g, 'μ').replace(/℃/g, '°C').replace(/Ω/g, 'Ω');
    // KaTeX copy-paste writes a fraction as "denominator\nnumerator\n\u200b": drop coefficient-symbol ones
    // ("2l / 3g" from 3g/(2l)) so "3g" is not read as 3 grams; unit fractions ("s\nm") have no digit and stay
    s = s.replace(/(^|\n)[ \t]*(\d*[A-Za-zα-ωθ]{1,3})[ \t]*\n[ \t]*(\d*[A-Za-zα-ωθ]{1,3})[ \t]*\n[ \t]*\u200b[ \t]*(?=\n|$)/g,
      (all, lead, a, b) => (/^\d/.test(a) || /^\d/.test(b) ? lead + ' ' : all));
    s = s.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '');
    s = s.replace(/[−–—]/g, '-').replace(/[×✕]/g, ' * ').replace(/[∗·⋅]/g, ' * ');
    // Convert ANY contiguous Unicode superscript run (e.g. 10⁻¹⁹, 10⁴, m⁻³, m²) to ^<ascii>
    const SUP_MAP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };
    s = s.replace(/[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + [...m].map(c => SUP_MAP[c]).join(''));
    s = s.replace(/\*\*/g, '^');
    // Typst math
    s = s.replace(/\b(?:upright|bold|italic|op|vec|hat|arrow|overline|text)\(([^()]*)\)/g, ' $1 ');
    s = s.replace(/(\d)\s*(?:times|dot|dot\.op|ast)\s*(?=10\b)/g, '$1 * ');
    s = s.replace(/\bdegree\.c\b/gi, '°C').replace(/\bplus\.minus\b/gi, '±');
    // Remove algebraic fractions like \frac{3g}{2l} before stripping braces so "3g" doesn't parse as 3 grams
    s = s.replace(/\\frac\s*\{\s*\d+\s*[a-zA-Z]\s*\}\s*\{[^}]*\}/g, ' ');
    // LaTeX decimal comma "0{,}50" -> "0.50" before braces are stripped (with decimal points elsewhere it groups thousands)
    s = s.replace(/(\d)\s*\{\s*,\s*\}\s*(\d)/g, (all, a, b, at, str) => (/\d\.\d/.test(str) ? `${a},${b}` : `${a}.${b}`));
    // LaTeX commands
    s = s.replace(/\^\s*\{?\s*\\circ\s*\}?/g, '°').replace(/\\circ\b/g, '°').replace(/\\(?:degree|textdegree)\b/g, '°');
    s = s.replace(/\\pm\b|\\mp\b/g, ' ± ');
    s = s.replace(/\\(?:text|mathrm|mathbf|boldsymbol|vec|hat|operatorname)\s*\{([^}]*)\}/g, ' $1 ');
    // No \b after the command: "\times10^{24}" has no word boundary between "s" and "1"
    s = s.replace(/\\(?:times|cdot)(?![A-Za-z])/g, ' * ');
    s = s.replace(/\\(?:quad|qquad|left|right|,|;|!)/g, ' ');
    s = s.replace(/\\mu\b/g, 'μ').replace(/\\Omega\b/g, 'Ω').replace(/\\theta\b/g, 'θ')
         .replace(/\\phi\b/g, 'φ').replace(/\\omega\b/g, 'ω').replace(/\\alpha\b/g, 'α')
         .replace(/\\gamma\b/g, 'γ').replace(/\\rho\b/g, 'ρ').replace(/\\sigma\b/g, 'σ')
         .replace(/\\eta\b/g, 'η').replace(/\\tau\b/g, 'τ').replace(/\\Delta\b/g, 'Δ')
         .replace(/\\chi\b/g, 'χ');
    s = s.replace(/[${}\\]/g, ' ');
    // Rejoin subscripts & split LaTeX prefix+unit ("1.0 μ C" -> "1.0 μC", "35.0 m Ω" -> "35.0 mΩ", "m ^2" -> "m^2")
    s = s.replace(/([A-Za-zμθφωαγρσητΔ])_\s+([A-Za-z0-9]+)/g, '$1_$2');
    s = s.replace(/\s+\^\s*/g, '^');
    // Close space after unary minus ("- 4.0 m/s" -> "-4.0 m/s", "= - 20 °C" -> "= -20 °C")
    s = s.replace(/(?:^|(?<=[=(,:\s]))-\s+(?=\d)/g, '-');
    s = s.replace(/(\d\.?)\s+([pnuμmkMGc])\s+(C(?:\/m\^2|\/m|\*m)?|Ω|T|V|A|W|J|N|Pa|Hz|F|s|m)\b/g, '$1 $2$3');
    s = s.replace(/(\d\.?)\s+([pnuμmkMGc])\s+Ω/g, '$1 $2Ω');
    if (seeNumbers) seeNumbers(s);
    s = joinThousands(s);
    // Convert scientific notation: "(2.5 ± 0.1) * 10^-3", "1.6 * 10^-19", "1.6x10^-19", and PDF-broken "1.5 * 10 -19"
    s = s.replace(/\(\s*(-?(?:\d+(?:[.,]\d*)?|\.\d+))\s*±\s*((?:\d+(?:[.,]\d*)?|\.\d+))\s*\)\s*(?:\*|x)\s*10\s*\^\s*([-+]?\s*\d+)/gi,
      (_, a, b, e) => { const exp = e.replace(/\s+/g, ''); return `${a}e${exp} ± ${b}e${exp}`; });
    s = s.replace(/(\d(?:[.,]\d*)?)\s*(?:\*|x)\s*10\s*\^\s*([-+]?\s*\d+)/gi, (_, m, e) => `${m}e${e.replace(/\s+/g, '')}`);
    s = s.replace(/(\d(?:[.,]\d*)?)\s*\*\s*10\s+([-+]\d+)/g, (_, m, e) => `${m}e${e}`);
    s = s.replace(/(?<![A-Za-z0-9.])10\s*\^\s*([-+]?\s*\d+)/g, (_, e) => `1e${e.replace(/\s+/g, '')}`);
    // Danish decimal comma (with or without unit: "1,5 kg", "μ_s = 0,4,", "γ = 1,4"; space-separated "0, 2" stays untouched)
    // Also before an exponent: "2,0·10^7" became "2,0e7" above and must read 2.0e7, not 0e7
    s = s.replace(/(?<![A-Za-z0-9.])(\d+),(\d+)(?=[eE][-+]?\d|(?![A-Za-z0-9]|\.\d))/g, '$1.$2');
    // Unwrap parenthesized uncertainties: "m = (248.0 ± 1.5) g" -> "m = 248.0 ± 1.5 g"
    s = s.replace(/\(\s*(-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?\s*±\s*(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)\s*\)/g, '$1');
    // Elided temperature ranges: "from 20 to 80 °C" / "fra 80 til 20 °C" -> "from 20 °C to 80 °C"
    s = s.replace(/\b(from|fra)\s+(-?\d+(?:\.\d+)?)\s+(to|til)\s+(-?\d+(?:\.\d+)?)\s*(°\s*C|K)\b/gi, '$1 $2 $5 $3 $4 $5');
    //   …and any other unit: "from 3.0 to 1.2 kg·m²" -> "from 3.0 kg·m² to 1.2 kg·m²"
    s = s.replace(/\b(from|fra|between|mellem)\s+(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)\s+(to|til|and|og)\s+(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)\s*([a-zA-Zμ°Ω][A-Za-z0-9μΩ°·\/^²³]*(?:\s*\*\s*[A-Za-zμΩ][A-Za-z0-9\/^²³]*)*)/g,
      (all, a, x, b, y, u) => (/^(?:the|a|an|of|in|at|and|times|percent|per)$/i.test(u) ? all : `${a} ${x} ${u} ${b} ${y} ${u}`));
    // "8500 times the acceleration of gravity" is an acceleration of 8500 g
    s = s.replace(/(\d(?:\.\d*)?(?:e[-+]?\d+)?)\s*(?:times|gange|\*)\s+(?:the\s+)?(?:acceleration\s+(?:of|due\s+to)\s+gravity|gravitational\s+acceleration|gravity(?:'s)?\s+acceleration|tyngdeaccelerationen)/gi, '$1 g acceleration');
    return s.replace(/\s+/g, ' ').trim();
  }

  // ---- Unit conversion table (case-sensitive where needed; compound units before simple) ----
  // Allows DTU trailing decimal dots (e.g. "50. g", "20. N", "150. °C") and "val ± unc unit".
  // Never start at an exponent ("pi^2 L" is not 2 litres, "T^-2 s" is not -2 s)
  const NUM_PART = String.raw`(?<![A-Za-z0-9_.^])(?<!\^-)(-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)(?:\s*±\s*(\d+(?:\.\d*)?(?:[eE][-+]?\d+)?))?\s*`;
  const END_W = String.raw`(?![A-Za-z0-9_])`;

  const UNIT_SPECS = [
    // Compound units first
    [String.raw`Pa\s*\*?\s*m\^6\s*\/\s*mol\^2\b`, 'vdw_a', v => v, 'pam6/mol2', ''],
    [String.raw`m\^3\s*\/\s*mol\b`, 'vdw_b', v => v, 'm3/mol', ''],
    [String.raw`kW\s*\/\s*\(?\s*(?:m\s*\*?\s*K|K\s*\*?\s*m)\s*\)?`, 'thermcond', v => v * 1e3, 'kw/mk', ''],
    [String.raw`W\s*\/\s*\(?\s*(?:m\s*\*?\s*(?:K|°C)|(?:K|°C)\s*\*?\s*m)\s*\)?`, 'thermcond', v => v, 'w/mk', ''],
    [String.raw`kJ\s*\/\s*\(?\s*kg\s*\*?\s*(?:K|°C)\s*\)?`, 'specheat', v => v * 1e3, 'kj/kgk', ''],
    [String.raw`J\s*\/\s*\(?\s*kg\s*\*?\s*(?:K|°C)\s*\)?`, 'specheat', v => v, 'j/kgk', ''],
    [String.raw`J\s*\/\s*\(?\s*g\s*\*?\s*(?:K|°C)\s*\)?`, 'specheat', v => v * 1e3, 'j/gk', ''],
    [String.raw`MJ\s*\/\s*kg\b`, 'latent', v => v * 1e6, 'mj/kg', ''],
    [String.raw`kJ\s*\/\s*kg\b`, 'latent', v => v * 1e3, 'kj/kg', ''],
    [String.raw`J\s*\/\s*kg\b`, 'latent', v => v, 'j/kg', ''],
    [String.raw`kg\s*\/\s*mol\b`, 'molarmass', v => v * 1e3, 'kg/mol', ''],
    [String.raw`g\s*\/\s*mol\b`, 'molarmass', v => v, 'g/mol', ''],
    [String.raw`MJ\s*\/\s*m\^3\b`, 'edens', v => v * 1e6, 'mj/m3', ''],
    [String.raw`kJ\s*\/\s*m\^3\b`, 'edens', v => v * 1e3, 'kj/m3', ''],
    [String.raw`J\s*\/\s*m\^3\b`, 'edens', v => v, 'j/m3', ''],
    [String.raw`(?:Ω|ohm)\s*\*?\s*m\b`, 'resistivity', v => v, 'ohmm', 'i'],
    [String.raw`nC\s*\/\s*m\^2\b`, 'sigma', v => v * 1e-9, 'nc/m2', ''],
    [String.raw`[μu]C\s*\/\s*m\^2\b`, 'sigma', v => v * 1e-6, 'uc/m2', ''],
    [String.raw`mC\s*\/\s*m\^2\b`, 'sigma', v => v * 1e-3, 'mc/m2', ''],
    [String.raw`C\s*\/\s*m\^2\b`, 'sigma', v => v, 'c/m2', ''],
    [String.raw`nC\s*\/\s*m\b`, 'lambda_q', v => v * 1e-9, 'nc/m', ''],
    [String.raw`[μu]C\s*\/\s*m\b`, 'lambda_q', v => v * 1e-6, 'uc/m', ''],
    [String.raw`mC\s*\/\s*m\b`, 'lambda_q', v => v * 1e-3, 'mc/m', ''],
    [String.raw`C\s*\/\s*m\b`, 'lambda_q', v => v, 'c/m', ''],
    [String.raw`C\s*\*\s*m\b`, 'dipole', v => v, 'cm_dip', ''],
    [String.raw`J\s*\/\s*T\b`, 'magmom', v => v, 'j/t', ''],
    [String.raw`kg\s*\/\s*m\^3\b`, 'density', v => v, 'kg/m3', ''],
    [String.raw`g\s*\/\s*cm\^3\b`, 'density', v => v * 1e3, 'g/cm3', ''],
    [String.raw`kg\s*\/\s*s\b`, 'damping', v => v, 'kg/s', ''],
    [String.raw`kg\s*\*?\s*m\^2\b`, 'moi', v => v, 'kgm2', ''],
    [String.raw`kN\s*\*\s*m\b`, 'torque', v => v * 1e3, 'knm', ''],
    [String.raw`N\s*\*\s*m\b`, 'torque', v => v, 'n*m', ''],
    [String.raw`mT\s*\/\s*s\b`, 'dbdt', v => v * 1e-3, 'mt/s', ''],
    [String.raw`T\s*\/\s*s\b`, 'dbdt', v => v, 't/s', ''],
    [String.raw`rad\s*\/\s*s\s*\^?2\b`, 'angacc', v => v, 'rad/s2', ''],
    [String.raw`mrad\s*\/\s*s\b(?!\s*\^?2)`, 'angvel', v => v * 1e-3, 'mrad/s', ''],
    [String.raw`rad\s*\/\s*s\b(?!\s*\^?2)`, 'angvel', v => v, 'rad/s', ''],
    [String.raw`cm\s*\/\s*s\s*\^?2\b`, 'accel', v => v * 1e-2, 'cm/s2', ''],
    [String.raw`m\s*\/\s*s\s*\^?2\b|m\s*\/\s*s\s*\/\s*s\b|m\s*\*?\s*s\^-2\b`, 'accel', v => v, 'm/s2', ''],
    [String.raw`km\s*\/\s*[ht]\b`, 'vel', v => v / 3.6, 'km/h', 'i'],
    [String.raw`km\s*\/\s*s\b`, 'vel', v => v * 1e3, 'km/s', ''],
    [String.raw`cm\s*\/\s*s\b`, 'vel', v => v * 1e-2, 'cm/s', ''],
    [String.raw`mm\s*\/\s*s\b`, 'vel', v => v * 1e-3, 'mm/s', ''],
    [String.raw`m\s*\/\s*s\b(?!\s*\^)|m\s*\*?\s*s\^-1\b`, 'vel', v => v, 'm/s', ''],
    [String.raw`rpm\b|omdr\.?\s*\/\s*min\b|(?:rev(?:olution)?s?|omdrejninger|omgange)\s*(?:\/|per|pr\.?|i)\s*min(?:ut(?:e|es|ter|tet)?)?\b`, 'rpm', v => v, 'rpm', 'i'],
    [String.raw`(?:rev(?:olution)?s?|omdrejninger|omgange)\s*(?:\/|per|pr\.?|i)\s*s(?:ec(?:ond)?|ekund(?:et)?)?\b`, 'freq', v => v, 'hz', 'i'],
    [String.raw`kN\s*\/\s*m\b`, 'springk', v => v * 1e3, 'kn/m', ''],
    [String.raw`N\s*\/\s*cm\b`, 'springk', v => v * 100, 'n/cm', ''],
    [String.raw`N\s*\/\s*mm\b`, 'springk', v => v * 1e3, 'n/mm', ''],
    [String.raw`N\s*\/\s*m\b`, 'springk', v => v, 'n/m', ''],
    [String.raw`MV\s*\/\s*m\b`, 'efield', v => v * 1e6, 'mv/m', ''],
    [String.raw`k(?:V\s*\/\s*m|N\s*\/\s*C)\b`, 'efield', v => v * 1e3, 'kv/m', ''],
    [String.raw`V\s*\/\s*cm\b`, 'efield', v => v * 100, 'v/cm', ''],
    [String.raw`(?:V\s*\/\s*m|N\s*\/\s*C)\b`, 'efield', v => v, 'v/m', ''],
    [String.raw`kJ\s*\/\s*K\b`, 'entropy', v => v * 1e3, 'kj/k', ''],
    [String.raw`J\s*\/\s*K\b`, 'entropy', v => v, 'j/k', ''],
    [String.raw`mPa\s*\*?\s*s\b`, 'visc', v => v * 1e-3, 'mpas', ''],
    [String.raw`Pa\s*\*?\s*s\b`, 'visc', v => v, 'pas', ''],
    [String.raw`(?:1\s*\/\s*K|\/\s*K|K\^-1|°C\^-1)` + END_W, 'invtemp', v => v, '1/k', ''],
    [String.raw`s\^-1` + END_W, 'angvel', v => v, '1/s', ''],
    [String.raw`m\^-3|1\s*\/\s*m\^3` + END_W, 'numdens', v => v, '1/m3', ''],
    [String.raw`m\^-1|1\s*\/\s*m` + END_W, 'invlen', v => v, '1/m', ''],
    [String.raw`cm\^3\b(?!\s*\/)`, 'vol', v => v * 1e-6, 'cm3', ''],
    [String.raw`mm\^3\b(?!\s*\/)`, 'vol', v => v * 1e-9, 'mm3', ''],
    [String.raw`dm\^3\b(?!\s*\/)`, 'vol', v => v * 1e-3, 'l', ''],
    [String.raw`m\^3\b(?!\s*\/)`, 'vol', v => v, 'm3', ''],
    [String.raw`m[Ll]\b`, 'vol', v => v * 1e-6, 'ml', ''],
    [String.raw`(?:L|liters?|litres?)\b`, 'vol', v => v * 1e-3, 'l', ''],
    [String.raw`km\^2\b`, 'area', v => v * 1e6, 'km2', ''],
    [String.raw`cm\^2\b`, 'area', v => v * 1e-4, 'cm2', ''],
    [String.raw`mm\^2\b`, 'area', v => v * 1e-6, 'mm2', ''],
    [String.raw`m\^2\b`, 'area', v => v, 'm2', ''],
    // Pressure / Stress (guard against Pa*m^6/mol^2)
    [String.raw`GPa\b(?!\s*[/*])`, 'press', v => v * 1e9, 'gpa', ''],
    [String.raw`MPa\b(?!\s*[/*])`, 'press', v => v * 1e6, 'mpa', ''],
    [String.raw`kPa\b(?!\s*[/*])`, 'press', v => v * 1e3, 'kpa', ''],
    [String.raw`Pa\b(?!\s*[/*])`, 'press', v => v, 'pa', ''],
    [String.raw`atm\b`, 'press', v => v * 101325, 'atm', 'i'],
    [String.raw`mbar\b`, 'press', v => v * 100, 'mbar', 'i'],
    [String.raw`bar\b`, 'press', v => v * 1e5, 'bar', 'i'],
    [String.raw`mmHg\b|torr\b`, 'press', v => v * 133.322368, 'mmhg', 'i'],
    [String.raw`psi\b`, 'press', v => v * 6894.757, 'psi', 'i'],
    // Temperature (guard K against K^-1; include "degrees Celsius", "grader Celsius", "deg. C")
    [String.raw`°\s*C\b(?!\s*\^)|(?:deg\.?|degrees?|grader)\s*(?:C|Celsius)\b|Celsius\b`, 'temp', v => v + 273.15, 'degc', 'i'],
    [String.raw`(?:K|Kelvin)\b(?!\s*[g/^])`, 'temp', v => v, 'k', ''],
    // Resistance (use END_W instead of \b because Ω is non-ASCII!)
    [String.raw`G(?:Ω|ohm)` + END_W, 'resist', v => v * 1e9, 'gohm', ''],
    [String.raw`M(?:Ω|ohm)` + END_W, 'resist', v => v * 1e6, 'mohm_mega', ''],
    [String.raw`k(?:Ω|ohm)` + END_W, 'resist', v => v * 1e3, 'kohm', 'i'],
    [String.raw`m(?:Ω|ohm)` + END_W, 'resist', v => v * 1e-3, 'mohm', ''],
    [String.raw`(?:Ω|ohm)` + END_W, 'resist', v => v, 'ohm', 'i'],
    // Force
    [String.raw`MN\b(?!\s*[/*])`, 'force', v => v * 1e6, 'mn', ''],
    [String.raw`kN\b(?!\s*[/*])`, 'force', v => v * 1e3, 'kn', ''],
    [String.raw`mN\b(?!\s*[/*])`, 'force', v => v * 1e-3, 'mn_milli', ''],
    [String.raw`N\b(?!\s*[/*])`, 'force', v => v, 'n', ''],
    // Mass (AMU case-insensitive)
    [String.raw`kg\b(?!\s*[/*])`, 'mass', v => v, 'kg', ''],
    [String.raw`mg\b(?!\s*[/*])`, 'mass', v => v * 1e-6, 'mg', ''],
    [String.raw`g\b(?!\s*[/*])`, 'mass', v => v * 1e-3, 'g', ''],
    [String.raw`(?:tons?|tonnes?)\b`, 'mass', v => v * 1e3, 't', 'i'],
    [String.raw`(?:AMU|amu|u)\b(?!\s*[/*])`, 'mass', v => v * 1.6605390666e-27, 'u', ''],
    // Energy (guard all prefixes against /kg, /m^3, /K)
    [String.raw`GJ\b(?!\s*\/)`, 'energy', v => v * 1e9, 'gj', ''],
    [String.raw`MJ\b(?!\s*\/)`, 'energy', v => v * 1e6, 'mj', ''],
    [String.raw`kJ\b(?!\s*\/)`, 'energy', v => v * 1e3, 'kj', ''],
    [String.raw`mJ\b(?!\s*\/)`, 'energy', v => v * 1e-3, 'mj_milli', ''],
    [String.raw`J\b(?!\s*\/)`, 'energy', v => v, 'j', ''],
    [String.raw`GeV\b`, 'energy', v => v * 1.602176634e-10, 'gev', ''],
    [String.raw`MeV\b`, 'energy', v => v * 1.602176634e-13, 'mev', ''],
    [String.raw`keV\b`, 'energy', v => v * 1.602176634e-16, 'kev', ''],
    [String.raw`eV\b`, 'energy', v => v * 1.602176634e-19, 'ev', ''],
    [String.raw`kWh\b`, 'energy', v => v * 3.6e6, 'kwh', 'i'],
    [String.raw`kcal\b`, 'energy', v => v * 4184, 'kcal', 'i'],
    [String.raw`cal\b`, 'energy', v => v * 4.184, 'cal', 'i'],
    // Power
    [String.raw`GW\b(?!\s*\/)`, 'power', v => v * 1e9, 'gw', ''],
    [String.raw`MW\b(?!\s*\/)`, 'power', v => v * 1e6, 'mw', ''],
    [String.raw`kW\b(?!\s*\/)`, 'power', v => v * 1e3, 'kw', ''],
    [String.raw`mW\b(?!\s*\/)`, 'power', v => v * 1e-3, 'mw_milli', ''],
    [String.raw`W\b(?!\s*\/)`, 'power', v => v, 'w', ''],
    // Moles
    [String.raw`mmol\b`, 'mol', v => v * 1e-3, 'mmol', ''],
    [String.raw`mol\b`, 'mol', v => v, 'mol', 'i'],
    // Capacitance
    [String.raw`mF\b(?!\s*\/)`, 'cap', v => v * 1e-3, 'mf', ''],
    [String.raw`[μu]F\b(?!\s*\/)`, 'cap', v => v * 1e-6, 'uf', ''],
    [String.raw`nF\b(?!\s*\/)`, 'cap', v => v * 1e-9, 'nf', ''],
    [String.raw`pF\b(?!\s*\/)`, 'cap', v => v * 1e-12, 'pf', ''],
    [String.raw`(?:F|farads?)\b(?!\s*\/)`, 'cap', v => v, 'f', ''],
    // Charge
    [String.raw`mC\b(?!\s*[/*])`, 'charge', v => v * 1e-3, 'mc', ''],
    [String.raw`[μu]C\b(?!\s*[/*])`, 'charge', v => v * 1e-6, 'uc', ''],
    [String.raw`nC\b(?!\s*[/*])`, 'charge', v => v * 1e-9, 'nc', ''],
    [String.raw`pC\b(?!\s*[/*])`, 'charge', v => v * 1e-12, 'pc', ''],
    [String.raw`C\b(?!\s*[/*])`, 'charge', v => v, 'c', ''],
    // Voltage
    [String.raw`MV\b(?!\s*\/)`, 'voltage', v => v * 1e6, 'mv_mega', ''],
    [String.raw`kV\b(?!\s*\/)`, 'voltage', v => v * 1e3, 'kv', ''],
    [String.raw`mV\b(?!\s*\/)`, 'voltage', v => v * 1e-3, 'mv', ''],
    [String.raw`[μu]V\b(?!\s*\/)`, 'voltage', v => v * 1e-6, 'uv', ''],
    [String.raw`V\b(?!\s*\/)`, 'voltage', v => v, 'v', ''],
    // Current
    [String.raw`kA\b(?!\s*\/)`, 'current', v => v * 1e3, 'ka', ''],
    [String.raw`mA\b(?!\s*\/)`, 'current', v => v * 1e-3, 'ma', ''],
    [String.raw`[μu]A\b(?!\s*\/)`, 'current', v => v * 1e-6, 'ua', ''],
    [String.raw`nA\b(?!\s*\/)`, 'current', v => v * 1e-9, 'na', ''],
    [String.raw`A\b(?!\s*\/)`, 'current', v => v, 'a', ''],
    // Magnetic field
    [String.raw`mT\b(?!\s*\/)`, 'bfield', v => v * 1e-3, 'mt', ''],
    [String.raw`[μu]T\b(?!\s*\/)`, 'bfield', v => v * 1e-6, 'ut', ''],
    [String.raw`nT\b(?!\s*\/)`, 'bfield', v => v * 1e-9, 'nt', ''],
    [String.raw`(?:T|tesla)\b(?!\s*\/)`, 'bfield', v => v, 't', ''],
    [String.raw`gauss\b`, 'bfield', v => v * 1e-4, 'gauss', 'i'],
    // Frequency
    [String.raw`GHz\b`, 'freq', v => v * 1e9, 'ghz', 'i'],
    [String.raw`MHz\b`, 'freq', v => v * 1e6, 'mhz', 'i'],
    [String.raw`kHz\b`, 'freq', v => v * 1e3, 'khz', 'i'],
    [String.raw`Hz\b`, 'freq', v => v, 'hz', 'i'],
    // Angle (canonical = deg; guard "grader" against "grader Celsius")
    [String.raw`°(?!\s*[CFK]\b)|deg(?:rees?)?\b(?!\.?\s*(?:C|F|K|Celsius)\b)|grader\b(?!\s*(?:C|Celsius)\b)`, 'angle', v => v, 'deg', 'i'],
    [String.raw`rad\b(?!\s*\/)`, 'angle', v => v * 180 / Math.PI, 'rad', ''],
    [String.raw`rev(?:olutions?)?\b`, 'angle', v => v * 360, 'rev', 'i'],
    // Length / Position
    [String.raw`km\b(?!\s*[/*^])`, 'pos', v => v * 1e3, 'km', ''],
    [String.raw`cm\b(?!\s*[/*^])`, 'pos', v => v * 1e-2, 'cm', ''],
    [String.raw`mm\b(?!\s*[/*^])`, 'pos', v => v * 1e-3, 'mm', ''],
    [String.raw`[μu]m\b(?!\s*[/*^])`, 'pos', v => v * 1e-6, 'um', ''],
    [String.raw`nm\b(?!\s*[/*^])`, 'pos', v => v * 1e-9, 'nm', ''],
    [String.raw`pm\b(?!\s*[/*^])`, 'pos', v => v * 1e-12, 'pm', ''],
    [String.raw`AU\b`, 'pos', v => v * 1.495978707e11, 'au', ''],
    [String.raw`m\b(?!\s*(?:\/|\^|\*\s*s))`, 'pos', v => v, 'm', ''],
    [String.raw`(?:meters|metres)\b(?!\s*(?:\/|per\b))`, 'pos', v => v, 'm', 'i'],
    // Time (includes Danish "sekunder"/"sek")
    [String.raw`ms\b(?!\s*\/)`, 'time', v => v * 1e-3, 'ms', ''],
    [String.raw`[μu]s\b(?!\s*\/)`, 'time', v => v * 1e-6, 'us', ''],
    [String.raw`ns\b(?!\s*\/)`, 'time', v => v * 1e-9, 'ns', ''],
    [String.raw`(?:min(?:utes?|utter)?)\b`, 'time', v => v * 60, 'min', 'i'],
    [String.raw`(?:hours?|timer)\b`, 'time', v => v * 3600, 'h', 'i'],
    [String.raw`h\b(?!\s*[\/^])`, 'time', v => v * 3600, 'h', ''],
    [String.raw`(?:days?|døgn|doegn)\b`, 'time', v => v * 86400, 'day', 'i'],
    [String.raw`(?:years?|yr|år)\b`, 'time', v => v * 31557600, 'yr', 'i'],
    [String.raw`(?:s|sec(?:onds?)?|sek(?:under)?)\b(?!\s*[\/^])`, 'time', v => v, 's', ''],
    // Percentage
    [String.raw`(?:%|percent\b|per\s+cent\b|procent\b)`, 'pct', v => v, 'pct', 'i'],
  ].map(([u, dim, toSI, code, flags]) => [new RegExp(NUM_PART + '(?:' + u + ')', 'g' + flags), dim, toSI, code]);

  // ---- Infer preceding symbol (case-preserved + lowercase) & local prose role ----
  function inferContext(s, start, end, dim) {
    const before = s.slice(Math.max(0, start - 36), start);
    const after = s.slice(end, Math.min(s.length, end + 16));
    const win = (before + ' ' + after).toLowerCase();
    const befLow = before.toLowerCase();

    // Direct symbol assignment immediately before: "m_1 = ", "M = ", "I = ", "i = ", "ΔT = "
    let rawSymbol = null, symbol = null;
    const symM = before.match(/(?:^|[^A-Za-z0-9_])((?:Δ|delta\s*)?[A-Za-zμθφωαγρσητ](?:_[A-Za-z0-9]{1,3}|[012])?)\s*(?:=|≈|is)\s*$/);
    if (symM) {
      rawSymbol = symM[1].replace(/[\s_]/g, '');
      symbol = rawSymbol.toLowerCase();
    }

    const roles = new Set();
    if (/\b(?:initial|initially|start|starts|starting|before|at t\s*=\s*0|orig|begyndelses|fra start|from|fra)\s*(?:a\s+|an\s+|the\s+|en\s+|et\s+)?(?:[a-z]+\s+(?:of|på)\s+)?$/.test(befLow) || /\b(?:initial|initially|begyndelses)\b/.test(befLow)) roles.add('initial');
    if (/\b(?:final|finally|after|reaches|ends|slut|(?<!\b(?:perpendicular|parallel|parallelt|normal|equal|attached|connected|fastened|applied|exposed|subjected|relative|vinkelret|close|next)\s+)(?:to|til)|over|lands?\s+on)\s*(?:a\s+|an\s+|the\s+|en\s+|et\s+)?(?:[a-z]+\s+(?:of|på)\s+)?$/.test(befLow) || /\b(?:final|finally|reaches|slut|lands?\s+on)\b/.test(befLow)) roles.add('final');
    // Tight preceding-only window for hot/cold so upcoming clauses ("and a cold reservoir") never cross-contaminate
    const befTemp = s.slice(Math.max(0, start - 26), start).toLowerCase();
    if (/\b(?:hot|warm|varm|varme|high(?:er)?\s+temp|hob|heater|absorbs?|takes?\s+in)\b/.test(befTemp) || (dim === 'temp' && /\bsource\b/.test(befTemp))) roles.add('hot');
    if (/\b(?:cold|cool|kold|sink|low(?:er)?\s+temp|freezer|fridge|rejects?|removes?|waste\s+heat|exhaust)\b/.test(befTemp)) roles.add('cold');
    if ((dim === 'energy' || dim === 'power') && /\b(?:outputs?|mechanical\s+power|work\s+done)\b/.test(befLow)) roles.add('work_out');
    else if ((dim === 'energy' || dim === 'power') && /\bdelivers?\b/.test(befLow)) {
      if (/\b(?:of\s+)?heat\b|\bvarme\b/.test(after.toLowerCase())) roles.add('hot');
      else roles.add('work_out');
    }
    if (dim === 'energy' && /^\s*(?:of\s+)?(?:(?:mechanical|useful|mekanisk)\s+)?(?:work|arbejde)\b/i.test(after)) { roles.add('work_out'); roles.delete('hot'); }
    if (dim === 'power' || dim === 'energy') {
      if (/\b(?:uses?|consum\w*|draws?|bruger|forbruger)\s*(?:an?\s+)?(?:power\s+of\s+)?$/.test(befLow) && !/^\s*(?:of\s+)?(?:heat|varme)\b/.test(after.toLowerCase())) roles.add('work_out');
      else if (/\b(?:cools|cooling|køler)\s+(?:at|with|med)\s*$/.test(befLow)) roles.add('cold');
    }
    // A speed "at impact" / on landing is the end state, whatever came before it
    if (dim === 'vel' && (/^\s*(?:at|on|upon)\s+(?:impact|landing)\b/i.test(after) ||
        /\b(?:lands?|landing|impact|strikes?|hits?\s+the)\b[^.?!]{0,60}\b(?:with\s+(?:a\s+)?(?:speed|velocity)\s+of|at)\s*$/.test(s.slice(Math.max(0, start - 90), start).toLowerCase()))) {
      roles.add('final'); roles.delete('initial');
    }
    if (dim === 'mass') {
      const nearM = s.slice(Math.max(0, start - 22), Math.min(s.length, end + 16)).toLowerCase();
      if (rawSymbol === 'M' || /\b(?:planet|star|stjerne|earth|jorden|sun|solen|central)\b/.test(befLow)) roles.add('central');
      else if (/\b(?:satellite|satellit|rocket|raket|spacecraft|probe|orbiting)\b/.test(nearM)) roles.add('sat');
    }
    if (/\b(?:static|statisk)\b/.test(befLow)) roles.add('static');
    if (/\b(?:kinetic|kinetisk|sliding|glidende)\b/.test(befLow)) roles.add('kinetic');
    if (dim === 'pos') {
      if (/\b(?:diameter|diametre)\b/.test(befLow)) roles.add('diameter');
      if (/\b(?:radius|radii)\b/.test(befLow)) roles.add('radius');
      if (/\b(?:height|altitude|above|hoejde|højde|cliff|tower|roof|drop(?:ped)?\s+from)\b/.test(befLow)) roles.add('height');
      if (/\b(?:length|long|laengde|længde|wire|rod|beam|ladder|string|rope)\b/.test(befLow)) roles.add('length');
      if (/\b(?:distance|apart|away|far|travel|stopping|runway|range|afstand|vejlaengde)\b/.test(befLow)) roles.add('distance');
      if (/\b(?:thick(?:ness)?|tykkelse)\b/.test(befLow)) roles.add('thickness');
      if (/\b(?:width|wide|bredde)\b/.test(befLow)) roles.add('width');
      // Cue right AFTER the number: "a 20 m high cliff", "30 m away horizontally", "a 2 m long rod"
      const aft = after.toLowerCase();
      if (/^\s*(?:high|tall|høj|hoej|above\s+(?:the\s+)?(?:ground|floor|water)|(?:height|altitude|højde)\b|up\b|(?:vertical(?:ly)?)\b|(?:cliff|tower|building|roof|bridge|balcony|ledge)\b)/.test(aft) || /\btop\s+of\s+(?:a|an|the)\s*$/.test(befLow)) { roles.add('height'); roles.delete('distance'); roles.delete('length'); }
      else if (/^\s*(?:away|apart|horizontally|downrange|from\s+the\s+(?:base|edge|foot))\b/.test(aft)) { roles.add('distance'); roles.delete('height'); }
      else if (/^\s*(?:long|lang)\b/.test(aft)) roles.add('length');
      else if (/^\s*(?:wide|bred)\b/.test(aft)) roles.add('width');
      else if (/^\s*(?:thick|tyk)\b/.test(aft)) roles.add('thickness');
    }
    if (/\b(?:first|1st|første|foerste|top|object\s*1|mass\s*1|block\s*1|car\s*1|cart\s*1)\b/.test(befLow)) roles.add('index1');
    if (/\b(?:second|2nd|anden|andet|bottom|hanging|object\s*2|mass\s*2|block\s*2|car\s*2|cart\s*2)\b/.test(befLow)) roles.add('index2');
    if (dim === 'pct' && /\b(?:decreas|reduc|drop|compress|less|smaller|mindsk|mindre|fald|reduk)\w*\b/.test(win)) roles.add('neg_delta');
    if (dim === 'pct' && /\b(?:efficien|virkningsgrad)\w*\b/.test(win)) roles.add('eff_pct');
    if (dim === 'temp' && (/\b(?:change|difference|increase|decrease|rise|rises|drop|drops|heated\s+by|cooled\s+by|warms?\s+by|temperatur(?:ændring|forskel|stigning|fald)|(?:opvarmes|afkøles|stiger|falder)\s+(?:det\s+|den\s+)?med)\b/.test(befLow) || (symbol && (symbol === 'δt' || symbol === 'deltat')))) {
      roles.add('delta');
    }
    if (dim === 'accel' && /\b(?:decelerat|retard|braking|slow(?:s|ing)?\s+down)\w*\b/.test(befLow)) roles.add('neg_sign');
    if (dim === 'vel' && /\b(?:moving\s+left|to\s+the\s+left|opposite\s+direction|mod\s+venstre)\b/.test(befLow)) roles.add('neg_sign');
    if (dim === 'angle' && /\b(?:below\s+(?:the\s+)?horizontal|under\s+vandret)\b/.test((before + ' ' + s.slice(end, Math.min(s.length, end + 28))).toLowerCase())) roles.add('neg_sign');

    // Derive roles from explicit symbol (guarded by physical dimension!)
    if (symbol) {
      if (/^[a-z]0$/.test(symbol) || symbol === 'vi') roles.add('initial');
      if (/^[a-z]f$/.test(symbol) && dim !== 'latent') roles.add('final');
      if (/^[a-z]1$/.test(symbol)) roles.add('index1');
      if (/^[a-z]2$/.test(symbol)) roles.add('index2');
      if (symbol === 'th' || symbol === 'qh') { roles.add('hot'); roles.delete('cold'); }
      if (symbol === 'tc' || symbol === 'qc') { roles.add('cold'); roles.delete('hot'); }
      if (symbol === 'μs' || symbol === 'mus') roles.add('static');
      if (symbol === 'μk' || symbol === 'muk') roles.add('kinetic');
      if (dim === 'pos') {
        if (symbol === 'r') roles.add('radius');
        if (symbol === 'h' || symbol === 'y0' || symbol === 'y') roles.add('height');
        if (symbol === 'l') roles.add('length');
      }
    }
    // "Find the final temperature (c_Al = 900 ...": a material constant has no start or end
    if (dim === 'specheat') { roles.delete('initial'); roles.delete('final'); }
    return { rawSymbol, symbol, roles };
  }

  // ---- Stage 1: Extract all physical quantities from stem (setup + ask, never MCQ options) ----
  function extractQuantities(rawQuestion) {
    const s = prepStem(rawQuestion);
    const claimed = [];
    const overlaps = (a, b) => claimed.some(([x, y]) => a < y && b > x);
    const out = [];

    // A formula such as "I = 2/5 m r²" holds no quantity
    for (const m of s.matchAll(/\d+\s*\/\s*\d+\s*\*?\s*[mM]\s*\*?\s*[rRlL](?:\^2)?(?![A-Za-z])/g)) claimed.push([m.index, m.index + m[0].length]);
    // 1. Number + Unit matches (compound before simple)
    for (const [re, dim, toSI, rawUnit] of UNIT_SPECS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(s)) !== null) {
        const start = m.index, end = start + m[0].length;
        if (overlaps(start, end)) continue;
        // Skip stray MCQ letter "0 G)" only when ')' does NOT close an earlier '('
        if (s[end] === ')') {
          let open = 0;
          for (const ch of s.slice(0, start)) open = ch === '(' ? open + 1 : ch === ')' ? Math.max(0, open - 1) : open;
          if (!open) continue;
        }
        // Skip unit conversion definitions like "1 AMU = 1.661e-27 kg"
        const beforeShort = s.slice(Math.max(0, start - 16), start);
        if (/\b1\s*(?:AMU|amu|u|eV|atm|bar|cal)\s*=\s*$/i.test(beforeShort)) continue;
        if (/^\s*=\s*\d/.test(s.slice(end, end + 12)) && rawUnit === 'u' && m[1] === '1') continue;

        const rawVal = parseFloat(m[1]);
        if (!Number.isFinite(rawVal)) continue;

        // Guard algebraic multiples without space ("4m", "2T") when single-letter unit is glued to digit
        // except common typed forms ("300K", "5A", "50g", "20cm", "3uC", "450mT")
        const matchStr = m[0];
        if ((rawUnit === 'm' || rawUnit === 't') && /^\d+[mT]$/.test(matchStr.trim())) continue;

        const unc = m[2] !== undefined ? parseFloat(m[2]) : null;
        const ctx = inferContext(s, start, end, dim);

        // Skip gravitational constant declarations ("g = 9.82 m/s²", "gravitational acceleration 9.81 m/s²")
        // UNLESS it has an explicit uncertainty (±) — needed for error propagation like Summer 2024 Q1!
        let isGravity = false;
        if (dim === 'accel') {
          const nearG = s.slice(Math.max(0, start - 32), start).toLowerCase();
          if (ctx.symbol === 'g' || /\b(?:gravitational\s+accel|gravity|tyngdeaccel)\w*\b/.test(nearG)) {
            isGravity = true;
            if (unc === null) {
              claimed.push([start, end]);
              continue;
            }
          }
        }

        // Reinterpret "5 g" / "8500 g" in acceleration context as g-force acceleration, not grams!
        let effDim = dim, effUnit = rawUnit, siVal = toSI(rawVal);
        if (dim === 'mass' && rawUnit === 'g') {
          const nearA = (s.slice(Math.max(0, start - 28), start) + ' ' + s.slice(end, end + 16)).toLowerCase();
          if (ctx.symbol === 'ac' || ctx.symbol === 'a' || /\b(?:accelerat|centripetal|g-force|centrifuge|decelerat)\w*\b/.test(nearA)) {
            effDim = 'accel';
            effUnit = 'g_acc';
            siVal = rawVal * 9.82;
          }
        }

        // Temperature difference ΔT in °C: NO +273.15 offset!
        if (effDim === 'temp' && effUnit === 'degc' && ctx.roles.has('delta')) {
          siVal = rawVal;
        }
        // Negative sign for decreases / decelerations / below horizontal
        if ((effDim === 'pct' && ctx.roles.has('neg_delta') && siVal > 0) ||
            (ctx.roles.has('neg_sign') && siVal > 0)) {
          siVal = -siVal;
        }

        // Convert uncertainty to the same SI scale as siVal (linear scale; temperature offset doesn't affect unc)
        const siUnc = unc !== null ? Math.abs(toSI(rawVal + unc) - toSI(rawVal)) : null;

        claimed.push([start, end]);
        out.push({
          dim: effDim,
          siVal,
          rawVal: ctx.roles.has('neg_sign') && rawVal > 0 ? -rawVal : rawVal,
          rawUnit: effUnit,
          tempC: effUnit === 'degc' ? rawVal : null,
          unc,
          siUnc,
          isGravity,
          rawSymbol: ctx.rawSymbol,
          symbol: ctx.symbol,
          roles: ctx.roles,
          implicit: false,
          pos: start,
          rawText: matchStr.trim(),
        });
      }
    }

    // 2. Dimensionless named / symbol-assigned quantities (μ_s, μ_k, μ, γ, C_D, e, COP, turns N, ratios)
    const DIMLESS = [
      [/(?:μ_?s|mu_?s)\s*(?:=|≈|is)?\s*(\d+(?:\.\d*)?)(?![eE][-+]?\d)/gi, 'mu', 'mus', ['static']],
      [/(?:μ_?k|mu_?k)\s*(?:=|≈|is)?\s*(\d+(?:\.\d*)?)(?![eE][-+]?\d)/gi, 'mu', 'muk', ['kinetic']],
      [/\bstatic\s+friction(?:\s+coeff(?:icient)?)?(?:\s+(?:is|of|=|på))?\s*(\d+(?:\.\d*)?)/gi, 'mu', 'mus', ['static']],
      [/\bkinetic\s+friction(?:\s+coeff(?:icient)?)?(?:\s+(?:is|of|=|på))?\s*(\d+(?:\.\d*)?)/gi, 'mu', 'muk', ['kinetic']],
      [/\bstatic\s+friction\s+between\b[^.;?\d]{0,40}?(?:\bis\b|=)\s*(\d+(?:\.\d*)?)(?![eE\d]|\s*N\b)/gi, 'mu', 'mus', ['static']],
      [/\bkinetic\s+friction\s+between\b[^.;?\d]{0,40}?(?:\bis\b|=)\s*(\d+(?:\.\d*)?)(?![eE\d]|\s*N\b)/gi, 'mu', 'muk', ['kinetic']],
      // "kinematic friction coefficient between snow and skis is 0.100", "kinetic coefficient of friction ... is 0.1"
      [/\b(?:kine(?:tic|matic)\s+(?:friction[\s-]+coefficient|coefficient\s+of\s+friction)|kinetisk\w*\s+(?:friktions|gnidnings)koefficient\w*)[^.;?\d]{0,60}?(?:\bis\b|\ber\b|=)\s*(\d+(?:\.\d*)?)(?![eE][-+]?\d)/gi, 'mu', 'muk', ['kinetic']],
      [/\b(?:static\s+(?:friction[\s-]+coefficient|coefficient\s+of\s+friction)|statisk\w*\s+(?:friktions|gnidnings)koefficient\w*)[^.;?\d]{0,60}?(?:\bis\b|\ber\b|=)\s*(\d+(?:\.\d*)?)(?![eE][-+]?\d)/gi, 'mu', 'mus', ['static']],
      [/(?:(?:coefficient\s+of\s+(?:static\s+)?friction|friction\s+coefficient|friktionskoefficient\w*)\s*(?:is|of|=|på|er)?\s*|(?:^|[^A-Za-z])μ\s*(?:=|≈)\s*)(\d+(?:\.\d*)?)(?![eE][-+]?\d)/gi, 'mu', 'mu', []],
      [/\b(?:friction[\s-]+coefficient|coefficient\s+of\s+friction|(?:friktions|gnidnings)koefficient\w*)\s+(?:between|mellem)\b[^.;?\d]{0,40}?(?:\bis\b|\ber\b|=)\s*(\d+(?:\.\d*)?)(?![eE\d])/gi, 'mu', 'mu', []],
      [/(?:γ|gamma)\s*(?:=|≈)\s*(\d+(?:\.\d*)?)/gi, 'gamma', 'gamma', []],
      [/(?:C_?D|drag\s+coeff(?:icient)?)\s*(?:=|≈|is|of)?\s*(\d+(?:\.\d*)?)/gi, 'cd', 'cd', []],
      [/\bemissivity\s*(?:e\s*)?(?:=|≈|is|of)?\s*(\d+(?:\.\d*)?)/gi, 'emiss', 'e', []],
      [/\b(?:restitution\s*(?:coeff(?:icient)?)?\s*(?:e\s*)?(?:=|≈|is|of)?)\s*(0(?:\.\d+)?|1(?:\.0+)?)(?!\.\d)/gi, 'restitution', 'e', []],
      [/\b(?:efficien\w*|virkningsgrad\w*)\s*(?:e\s*)?(?:=|≈|is|of|på)?\s*(0\.\d+)(?!\.\d|%)/gi, 'cop', 'eff', ['eff_frac']],
      [/\b(?:COP|K_?[RP])(?:\s+K_?[RP])?\s*(?:=|≈|is|of|på)?\s*(\d+(?:\.\d*)?)(?!\.\d)/gi, 'cop', 'cop', []],
      [/\b(?:compression\s+ratio|kompressionsforhold(?:et)?)\s*(?:r\s*)?(?:=|≈|is|of|er|på)?\s*(\d+(?:\.\d*)?)/gi, 'comp_r', 'r', []],
      [/\bcutoff\s+ratio\s*(?:r_?c\s*)?(?:=|≈|is|of)?\s*(\d+(?:\.\d*)?)/gi, 'cutoff_rc', 'rc', []],
      [/(?:χ|chi|susceptibility)\s*(?:=|≈|is|of)?\s*(-?\d+(?:\.\d*)?(?:[eE][-+]?\d+)?)/gi, 'chi', 'chi', []],
      [/\b(\d+)\s*[-]?\s*(?:turns?|loops?|windings?|vindinger)\b/gi, 'count', 'n', []],
      [/(?:^|[^A-Za-z])N\s*=\s*(\d+)\b/g, 'count', 'n', []],
      [/\bV_?2\s*\/\s*V_?1\s*=\s*(\d+(?:\.\d*)?)/gi, 'vratio', 'vratio', []],
      [/\bp_?2\s*\/\s*p_?1\s*=\s*(\d+(?:\.\d*)?)/gi, 'pratio', 'pratio', []],
    ];
    for (const [re, dim, sym, roleArr] of DIMLESS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(s)) !== null) {
        const start = m.index, end = start + m[0].length;
        if (overlaps(start, end)) continue;
        const val = parseFloat(m[1]);
        if (!Number.isFinite(val)) continue;
        claimed.push([start, end]);
        out.push({
          dim, siVal: val, rawVal: val, rawUnit: '', tempC: null, unc: null,
          rawSymbol: sym, symbol: sym, roles: new Set(roleArr), implicit: false, pos: start, rawText: m[0].trim(),
        });
      }
    }

    // 3. Implicit physics zeros & keywords from prose
    const low = s.toLowerCase();
    // "dropped from a plane flying at speed v" does not start at rest
    const carried = /\b(?:speed|velocity|fart|hastighed(?:en)?)\s+(?:of\s+)?v(?:_?0)?\b(?!\s*(?:=|≈|is\b)\s*\d)/.test(low) ||
      /\bdropped\s+from\s+(?:a|an|the)\s+(?:(?:moving|flying)\s+)?(?:plane|air ?plane|aircraft|helicopter|drone|car|truck|train)\b/.test(low);
    if (/\b(?:starts?\s+from\s+rest|from\s+rest|initially\s+at\s+rest|released\s+from\s+rest|is\s+stationary|står\s+stille|fra\s+hvile|start(?:er)?\s+fra\s+hvile|starts?\s+(?:\w+\s+){0,3}?at\s+rest)\b/.test(low) ||
        (!carried && /\bdropped\s+from\b/.test(low))) {
      out.push({ dim: 'vel', siVal: 0, rawVal: 0, rawUnit: 'm/s', tempC: null, unc: null, rawSymbol: 'v0', symbol: 'v0', roles: new Set(['initial']), implicit: true, pos: 99990, rawText: 'from rest (0 m/s)' });
      out.push({ dim: 'angvel', siVal: 0, rawVal: 0, rawUnit: 'rad/s', tempC: null, unc: null, rawSymbol: 'ω0', symbol: 'ω0', roles: new Set(['initial']), implicit: true, pos: 99990, rawText: 'from rest (0 rad/s)' });
    }
    if (/\b(?:comes?\s+to\s+(?:a\s+)?(?:complete\s+)?(?:stop|rest)|brought\s+to\s+(?:a\s+)?(?:stop|rest)|to\s+a\s+(?:complete\s+)?stop|(?:before|until|when)\s+(?:it|they|the\s+\w+)\s+(?:stops|halts|comes\s+to\s+rest)|til\s+(?:standsning|stilstand)|stanser)\b/.test(low)) {
      out.push({ dim: 'vel', siVal: 0, rawVal: 0, rawUnit: 'm/s', tempC: null, unc: null, rawSymbol: 'v', symbol: 'v', roles: new Set(['final']), implicit: true, pos: 99991, rawText: 'stops (0 m/s)' });
      out.push({ dim: 'angvel', siVal: 0, rawVal: 0, rawUnit: 'rad/s', tempC: null, unc: null, rawSymbol: 'ω', symbol: 'ω', roles: new Set(['final']), implicit: true, pos: 99991, rawText: 'stops (0 rad/s)' });
    }
    // Zero friction stated in prose: "friktionen mellem dæk og vej er nul", "friction is negligible", "se bort fra friktion"
    const ZERO_FRICTION = /\b(?:friction|friktion(?:en)?|gnidning(?:en)?)\b[^.;?]{0,40}?\b(?:is\s+|er\s+)?(?:zero|nul|0(?![.,]\d)|negligible|neglected|ignored|ignoreres|negligeres|kan\s+ses\s+bort\s+fra)\b|\b(?:neglect(?:ing)?|ignor(?:e|ing)|se\s+bort\s+fra|ignorer)\s+(?:all\s+|any\s+)?(?:the\s+)?(?:friction|friktion(?:en)?|gnidning(?:en)?)\b/;
    const PART = String.raw`(?:pulleys?|axles?|bearings?|pivots?|trisser?n?e?|aksel|akslen|leje(?:t|r)?)`;
    const surfaces = low
      .replace(new RegExp(String.raw`\b(?:frictionless|smooth|glat(?:te)?|gnidningsfri\w*|friktionsfri\w*)(?:\s*(?:,|and|og)\s*(?:massless|light|ideal|masseløs\w*|let))*\s+(?:(?:massless|light|ideal|small|fixed|movable)\s+)*${PART}`, 'g'), ' ')
      .replace(new RegExp(String.raw`\b${PART}\s+(?:is|are|er)\s+(?:(?:massless|light|ideal)\s+and\s+)?(?:frictionless|smooth|gnidningsfri\w*|friktionsfri\w*)`, 'g'), ' ');
    // A rough surface or a friction coefficient elsewhere in the text overrides a part's "frictionless"
    const rough = surfaces !== low && /\brough\b|\bru\s+(?:overflade|bord|underlag)|\b(?:friction[\s-]+coefficient|coefficient\s+of\s+(?:\w+\s+)?friction|friktionskoefficient\w*|gnidningskoefficient\w*)/.test(low);
    if (!rough && (/\b(?:frictionless|smooth|glat|gnidningsfri\w*|friktionsfri\w*|(?:no|zero|without|ingen|uden)\s+(?:friction|friktion|gnidning))\b/.test(surfaces) || ZERO_FRICTION.test(surfaces))) {
      // "frictionless wall" / "glat væg" only zeroes the wall's friction (and "smooth floor" only the floor's)
      const FR = String.raw`(?:frictionless|smooth|glat(?:te)?|gnidningsfri[a-zæøå]*|friktionsfri[a-zæøå]*)`;
      const surf = [...low.matchAll(new RegExp(String.raw`\b${FR}\s+(?:vertical\s+|lodrette?\s+)?([a-zæøå]+)|\b([a-zæøå]+)\s+(?:is|er)\s+(?:completely\s+|helt\s+)?${FR}`, 'g'))].map(m =>
        /^(?:walls?|væg(?:gen)?)$/.test(m[1] || m[2]) ? 'wall' : /^(?:floor|ground|gulv(?:et)?|jorden?)$/.test(m[1] || m[2]) ? 'floor' : 'other');
      const only = surf.length && surf.every(x => x === surf[0]) && surf[0] !== 'other' ? surf[0] : null;
      const mk = (sym, symbol, role, pos) => ({ dim: 'mu', siVal: 0, rawVal: 0, rawUnit: '', tempC: null, unc: null, rawSymbol: sym, symbol, roles: new Set(only ? [role, only] : [role]), implicit: true, pos, rawText: only ? `frictionless ${only} (0)` : 'frictionless (0)' });
      out.push(mk('μs', 'mus', 'static', 99992));
      out.push(mk('μk', 'muk', 'kinetic', 99993));
    }
    if (/\b(?:constant\s+(?:speed|velocity)|konstant\s+(?:fart|hastighed))\b/.test(low)) {
      out.push({ dim: 'accel', siVal: 0, rawVal: 0, rawUnit: 'm/s2', tempC: null, unc: null, rawSymbol: 'a', symbol: 'a', roles: new Set(['target']), implicit: true, pos: 99994, rawText: 'constant v (a=0)' });
    }
    if (/\b(?:stick\s+together|sticks\s+together|lock\s+together|perfectly\s+inelastic|embeds?\s+in|hænger\s+sammen|fuldstændig\s+uelastisk)\b/.test(low)) {
      out.push({ dim: 'restitution', siVal: 0, rawVal: 0, rawUnit: '', tempC: null, unc: null, rawSymbol: 'e', symbol: 'e', roles: new Set(), implicit: true, pos: 99995, rawText: 'inelastic (e=0)' });
    } else if (/\b(?:elastic\s+(?:head-?on\s+)?collision|elastisk\s+stød|(?:struck|hits?|collides?|bounces?|strikes)\s+(?:\w+\s+){0,3}?elastically|collide\s+elastically|støder\s+elastisk)\b/.test(low)) {
      out.push({ dim: 'restitution', siVal: 1, rawVal: 1, rawUnit: '', tempC: null, unc: null, rawSymbol: 'e', symbol: 'e', roles: new Set(), implicit: true, pos: 99995, rawText: 'elastic (e=1)' });
    }

    // Volume ratio V2/V1 from words: "en tredjedel af startvolumenet", "to half its initial volume", "volumet halveres"
    if (!out.some(q => q.dim === 'vratio')) {
      const FRAC = { halvdel: 1 / 2, half: 1 / 2, tredjedel: 1 / 3, third: 1 / 3, fjerdedel: 1 / 4, quarter: 1 / 4, fourth: 1 / 4, femtedel: 1 / 5, fifth: 1 / 5 };
      const MULT = { halveres: 0.5, halverer: 0.5, halved: 0.5, halves: 0.5, halving: 0.5, fordobles: 2, fordobler: 2, doubled: 2, doubles: 2, doubling: 2,
        tredobles: 3, tredobler: 3, tripled: 3, triples: 3, tripling: 3, firdobles: 4, firdobler: 4, quadrupled: 4, quadruples: 4, quadrupling: 4 };
      const VOL = String.raw`(?:start|initial|begyndelses)?(?:volum|rumfang)`;
      const fm = low.match(new RegExp(String.raw`\b(?:(?:en|et|one|a)\s+)?(halvdel|half|tredjedel|third|fjerdedel|quarter|fourth|femtedel|fifth)\s+(?:af\s+|of\s+)?(?:(?:its|the|dets?|dens?|gassens|initial|original|oprindelige|starting)\s+){0,3}` + VOL));
      const mm = low.match(new RegExp(VOL + String.raw`\w*\s+(?:\w+\s+){0,3}?(?:is\s+|bliver\s+)?(halveres|halved|halves|fordobles|doubled|doubles|tredobles|tripled|triples|firdobles|quadrupled|quadruples)\b`)) ||
        low.match(new RegExp(String.raw`\b(halving|halverer|doubling|fordobler|tripling|tredobler|quadrupling|firdobler)\s+(?:(?:the|its|of|gassens|dets?|dens?)\s+){0,2}` + VOL));
      const vr = fm ? FRAC[fm[1]] : (mm ? MULT[mm[1]] : null);
      if (vr) {
        out.push({ dim: 'vratio', siVal: vr, rawVal: vr, rawUnit: '', tempC: null, unc: null, rawSymbol: 'vratio', symbol: 'vratio', roles: new Set(), implicit: false, pos: (fm || mm).index, rawText: (fm || mm)[0] });
        out.sort((a, b) => a.pos - b.pos);
      }
    }

    // Named gas without a stated molar mass -> standard molar mass (g/mol)
    if (!out.some(q => q.dim === 'molarmass')) {
      const GAS = [
        [/\b(?:oxygen|o2|o₂|ilt)\b(?!\s+atoms?)/, 32.00, 'O₂'], [/\b(?:nitrogen|n2|n₂|kvælstof|kvaelstof)\b(?!\s+atoms?)/, 28.01, 'N₂'],
        [/\b(?:hydrogen|h2|h₂|brint)\b(?!\s+atoms?)/, 2.016, 'H₂'], [/\b(?:helium|he)\b/, 4.003, 'He'], [/\b(?:argon|ar)\b/, 39.95, 'Ar'],
        [/\b(?:neon)\b/, 20.18, 'Ne'], [/\b(?:carbon\s+dioxide|co2|co₂|kuldioxid)\b/, 44.01, 'CO₂'], [/\b(?:methane|ch4|ch₄|metan)\b/, 16.04, 'CH₄'],
        [/\b(?:water\s+vapou?r|steam|h2o|h₂o|vanddamp)\b/, 18.02, 'H₂O'], [/\b(?:air|luft)\b/, 28.97, 'air'],
      ];
      const hits = GAS.filter(([re]) => re.test(low));
      if (hits.length === 1) {
        const [, M, name] = hits[0];
        out.push({ dim: 'molarmass', siVal: M, rawVal: M, rawUnit: 'g/mol', tempC: null, unc: null, rawSymbol: 'M', symbol: 'm', roles: new Set(), implicit: true, pos: 99997, rawText: `${name} (${M} g/mol)` });
      }
    }

    // Horizontal launch / force along the motion -> angle 0 (otherwise the card's demo angle would stay)
    if (!out.some(q => q.dim === 'angle') &&
        /\b(?:thrown|launched|fired|kicked|projected|shot|leaves?|rolls?\s+off|flies\s+off|moving)\s+(?:\w+\s+)?horizontally\b|\bhorizontal(?:ly)?\s+(?:launch|throw)\b|(?<![a-zæøå])(?:kastes|kastet|skydes|skudt|affyres|sendes)\s+(?:[a-zæøå]+\s+){0,2}?vandret\b|\bvandret\s+kast\b|\bi\s+(?:kraftens|bevægelsens)\s+retning\b|\b(?:along|in)\s+(?:its|the)\s+direction\s+of\s+(?:motion|travel|the\s+displacement)\b|\bparallel\s+to\s+the\s+(?:displacement|motion)\b/.test(low)) {
      out.push({ dim: 'angle', siVal: 0, rawVal: 0, rawUnit: 'deg', tempC: null, unc: null, rawSymbol: 'θ', symbol: 'θ', roles: new Set(), implicit: true, pos: 99996, rawText: 'horizontal / along motion (0°)' });
    }
    // Small counts written as words: "two strands", "three valence electrons per atom"
    const WORDNUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, single: 1, double: 2 };
    const cm = low.match(/\b(one|two|three|four|five|six|single|double|\d+)\s+(?:parallel\s+|identical\s+)?(?:strands?|wires?\s+(?:segments?|strands?)|(?:conduction|valence|free)\s+electrons?(?:\s+per\s+atom)?)\b/);
    if (cm && !out.some(q => q.dim === 'count')) {
      const v = WORDNUM[cm[1]] !== undefined ? WORDNUM[cm[1]] : parseInt(cm[1], 10);
      out.push({ dim: 'count', siVal: v, rawVal: v, rawUnit: '', tempC: null, unc: null, rawSymbol: 'n', symbol: 'n', roles: new Set(), implicit: false, pos: cm.index, rawText: cm[0] });
    }

    out.sort((a, b) => a.pos - b.pos);
    return out;
  }

  // ---- Target unit conversion: SI -> field's expected unit ----
  const FROM_SI = {
    m: v => v, km: v => v / 1e3, cm: v => v * 1e2, mm: v => v * 1e3, um: v => v * 1e6, nm: v => v * 1e9, pm: v => v * 1e12, au: v => v / 1.495978707e11,
    'm/s': v => v, 'km/h': v => v * 3.6, 'cm/s': v => v * 100, 'mm/s': v => v * 1e3, 'km/s': v => v / 1e3,
    'm/s2': v => v, 'cm/s2': v => v * 100, g_acc: v => v / 9.82,
    s: v => v, ms: v => v * 1e3, us: v => v * 1e6, ns: v => v * 1e9, min: v => v / 60, h: v => v / 3600, day: v => v / 86400, yr: v => v / 31557600,
    kg: v => v, g: v => v * 1e3, mg: v => v * 1e6, t: v => v / 1e3, u: v => v / 1.6605390666e-27,
    n: v => v, kn: v => v / 1e3, mn: v => v / 1e6,
    j: v => v, kj: v => v / 1e3, mj: v => v / 1e6, gj: v => v / 1e9, ev: v => v / 1.602176634e-19, kev: v => v / 1.602176634e-16, mev: v => v / 1.602176634e-13,
    w: v => v, kw: v => v / 1e3, mw: v => v / 1e6, gw: v => v / 1e9,
    pa: v => v, kpa: v => v / 1e3, mpa: v => v / 1e6, gpa: v => v / 1e9, atm: v => v / 101325, bar: v => v / 1e5, mmhg: v => v / 133.322368, psi: v => v / 6894.757,
    m3: v => v, l: v => v * 1e3, ml: v => v * 1e6, cm3: v => v * 1e6,
    m2: v => v, cm2: v => v * 1e4, mm2: v => v * 1e6,
    k: v => v, degc: v => v - 273.15,
    mol: v => v, mmol: v => v * 1e3,
    c: v => v, mc: v => v * 1e3, uc: v => v * 1e6, nc: v => v * 1e9, pc: v => v * 1e12,
    f: v => v, mf: v => v * 1e3, uf: v => v * 1e6, nf: v => v * 1e9, pf: v => v * 1e12,
    v: v => v, kv: v => v / 1e3, mv: v => v * 1e3,
    a: v => v, ka: v => v / 1e3, ma: v => v * 1e3, ua: v => v * 1e6,
    t_bfield: v => v, mt: v => v * 1e3, ut: v => v * 1e6, gauss: v => v * 1e4,
    ohm: v => v, kohm: v => v / 1e3, mohm_mega: v => v / 1e6,
    hz: v => v, khz: v => v / 1e3, mhz: v => v / 1e6, ghz: v => v / 1e9,
    deg: v => v, rad: v => v * Math.PI / 180, rev: v => v / 360,
    'n/m': v => v, 'kn/m': v => v / 1e3, 'v/m': v => v, 'kv/m': v => v / 1e3,
    'j/k': v => v, 'w/mk': v => v, 'j/kgk': v => v, 'kj/kg': v => v / 1e3, 'j/kg': v => v,
    'g/mol': v => v, 'kg/mol': v => v / 1e3, '1/k': v => v, '1/s': v => v, '1/m3': v => v, '1/m': v => v,
    'kg/m3': v => v, 'g/cm3': v => v / 1e3, 'kg/s': v => v, 'mj/m3': v => v / 1e6, 'ohmm': v => v,
    'c/m2': v => v, 'uc/m2': v => v * 1e6, 'c/m': v => v, 'uc/m': v => v * 1e6, 'cm_dip': v => v, 'j/t': v => v,
    'kgm2': v => v, 'n*m': v => v, 'pas': v => v, 't/s': v => v, 'rad/s': v => v, 'rad/s2': v => v,
    'pam6/mol2': v => v, 'm3/mol': v => v, rpm: v => v, pct: v => v, '': v => v,
  };

  const PRETTY_UNIT = {
    m: 'm', km: 'km', cm: 'cm', mm: 'mm', um: 'μm', nm: 'nm', pm: 'pm', au: 'AU',
    'm/s': 'm/s', 'km/h': 'km/h', 'cm/s': 'cm/s', 'mm/s': 'mm/s', 'km/s': 'km/s',
    'm/s2': 'm/s²', 'cm/s2': 'cm/s²', g_acc: 'g',
    s: 's', ms: 'ms', us: 'μs', ns: 'ns', min: 'min', h: 'h', day: 'days', yr: 'yr',
    kg: 'kg', g: 'g', mg: 'mg', t: 't', u: 'u',
    n: 'N', kn: 'kN', mn: 'MN',
    j: 'J', kj: 'kJ', mj: 'MJ', gj: 'GJ', ev: 'eV', kev: 'keV', mev: 'MeV',
    w: 'W', kw: 'kW', mw: 'MW', gw: 'GW',
    pa: 'Pa', kpa: 'kPa', mpa: 'MPa', gpa: 'GPa', atm: 'atm', bar: 'bar', mmhg: 'mmHg', psi: 'psi',
    m3: 'm³', l: 'L', ml: 'mL', cm3: 'cm³', m2: 'm²', cm2: 'cm²', mm2: 'mm²',
    k: 'K', degc: '°C', mol: 'mol', mmol: 'mmol',
    c: 'C', mc: 'mC', uc: 'μC', nc: 'nC', pc: 'pC',
    f: 'F', mf: 'mF', uf: 'μF', nf: 'nF', pf: 'pF',
    v: 'V', kv: 'kV', mv: 'mV', a: 'A', ka: 'kA', ma: 'mA', ua: 'μA',
    t_bfield: 'T', mt: 'mT', ut: 'μT', gauss: 'G',
    ohm: 'Ω', kohm: 'kΩ', mohm_mega: 'MΩ',
    hz: 'Hz', khz: 'kHz', mhz: 'MHz', ghz: 'GHz',
    deg: '°', rad: 'rad', rev: 'rev', pct: '%',
    'n/m': 'N/m', 'kn/m': 'kN/m', 'v/m': 'V/m', 'kv/m': 'kV/m',
    'j/k': 'J/K', 'w/mk': 'W/(m·K)', 'j/kgk': 'J/(kg·K)', 'kj/kg': 'kJ/kg', 'j/kg': 'J/kg',
    'g/mol': 'g/mol', 'kg/mol': 'kg/mol', '1/k': '1/K', '1/s': 's⁻¹', '1/m3': 'm⁻³', '1/m': 'm⁻¹',
    'kg/m3': 'kg/m³', 'g/cm3': 'g/cm³', 'kg/s': 'kg/s', 'mj/m3': 'MJ/m³', 'ohmm': 'Ω·m',
    'c/m2': 'C/m²', 'uc/m2': 'μC/m²', 'c/m': 'C/m', 'uc/m': 'μC/m', 'cm_dip': 'C·m', 'j/t': 'J/T',
    kgm2: 'kg·m²', 'n*m': 'N·m', pas: 'Pa·s', 't/s': 'T/s', 'rad/s': 'rad/s', 'rad/s2': 'rad/s²',
    'pam6/mol2': 'Pa·m⁶/mol²', 'm3/mol': 'm³/mol', rpm: 'rpm', '': '',
  };

  function cleanNum(x) {
    if (!Number.isFinite(x)) return '';
    if (x === 0) return '0';
    return String(Number(x.toPrecision(7)));
  }

  // Parse a single unit label string — preserves compound parens like J/(kg·K) and W/(m·K)!
  function parseFieldUnit(uRaw) {
    let u = String(uRaw || '').replace(/\$[^$]*\$/g, ' ').replace(/µ/g, 'μ');
    // Convert negative superscripts BEFORE positive ones so m⁻³ -> m^-3 (not m⁻^3!)
    u = u.replace(/⁻¹/g, '^-1').replace(/⁻²/g, '^-2').replace(/⁻³/g, '^-3')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁶/g, '^6')
      .replace(/[·⋅]/g, '*').trim();
    // Strip trailing note parens like "(opt)", "(blank = solve)", "(Cu=0.0039)" — NOT denominator parens "/(kg*K)"!
    u = u.replace(/(?<!\/)\s*\([^)]*\)/g, ' ').replace(/\bopt(?:ional)?\b.*$/i, '').replace(/→.*$/, '').trim();
    if (!u) return null;
    const tests = [
      [/^(?:u|amu)$/i, 'mass', 'u'],
      [/^Pa\*?m\^6\/mol\^2$/i, 'vdw_a', 'pam6/mol2'],
      [/^m\^3\/mol$/i, 'vdw_b', 'm3/mol'],
      [/^W\s*\/\s*\(?m\*?K\)?$/i, 'thermcond', 'w/mk'],
      [/^J\s*\/\s*\(?kg\*?K\)?$/i, 'specheat', 'j/kgk'],
      [/^kJ\s*\/\s*kg$/i, 'latent', 'kj/kg'],
      [/^J\s*\/\s*kg$/i, 'latent', 'j/kg'],
      [/^kg\s*\/\s*mol$/i, 'molarmass', 'kg/mol'],
      [/^g\s*\/\s*mol$/i, 'molarmass', 'g/mol'],
      [/^MJ\s*\/\s*m\^3$/i, 'edens', 'mj/m3'],
      [/^(?:Ω|ohm)\*?m$/i, 'resistivity', 'ohmm'],
      [/^[μu]C\s*\/\s*m\^2$/i, 'sigma', 'uc/m2'],
      [/^C\s*\/\s*m\^2$/i, 'sigma', 'c/m2'],
      [/^[μu]C\s*\/\s*m$/i, 'lambda_q', 'uc/m'],
      [/^C\s*\/\s*m$/i, 'lambda_q', 'c/m'],
      [/^C\*m$/i, 'dipole', 'cm_dip'],
      [/^J\s*\/\s*T$/i, 'magmom', 'j/t'],
      [/^kg\s*\/\s*m\^3$/i, 'density', 'kg/m3'],
      [/^g\s*\/\s*cm\^3$/i, 'density', 'g/cm3'],
      [/^kg\s*\/\s*s$/i, 'damping', 'kg/s'],
      [/^kg\*?m\^2$/i, 'moi', 'kgm2'],
      [/^N\*m$/i, 'torque', 'n*m'],
      [/^T\s*\/\s*s$/i, 'dbdt', 't/s'],
      [/^rad\s*\/\s*s\^2$/i, 'angacc', 'rad/s2'],
      [/^rad\s*\/\s*s$/i, 'angvel', 'rad/s'],
      [/^m\s*\/\s*s\^2$/i, 'accel', 'm/s2'],
      [/^cm\s*\/\s*s\^2$/i, 'accel', 'cm/s2'],
      [/^g$/i, null, null], // handled below with case sensitivity
      [/^km\s*\/\s*s$/i, 'vel', 'km/s'],
      [/^km\s*\/\s*h$/i, 'vel', 'km/h'],
      [/^cm\s*\/\s*s$/i, 'vel', 'cm/s'],
      [/^m\s*\/\s*s$/i, 'vel', 'm/s'],
      [/^rpm$/i, 'rpm', 'rpm'],
      [/^kN\s*\/\s*m$/i, 'springk', 'kn/m'],
      [/^N\s*\/\s*m$/i, 'springk', 'n/m'],
      [/^kV\s*\/\s*m$/i, 'efield', 'kv/m'],
      [/^(?:V\s*\/\s*m|N\s*\/\s*C)$/i, 'efield', 'v/m'],
      [/^J\s*\/\s*K$/i, 'entropy', 'j/k'],
      [/^Pa\*?s$/i, 'visc', 'pas'],
      [/^(?:1\/K|K\^-1)$/i, 'invtemp', '1/k'],
      [/^(?:1\/s|s\^-1)$/i, 'angvel', '1/s'],
      [/^(?:1\/m\^3|m\^-3)$/i, 'numdens', '1/m3'],
      [/^(?:1\/m|m\^-1)$/i, 'invlen', '1/m'],
      [/^m\^3$/i, 'vol', 'm3'],
      [/^cm\^3$/i, 'vol', 'cm3'],
      [/^mL$/i, 'vol', 'ml'],
      [/^L$/i, 'vol', 'l'],
      [/^m\^2$/i, 'area', 'm2'],
      [/^cm\^2$/i, 'area', 'cm2'],
      [/^GPa$/, 'press', 'gpa'],
      [/^MPa$/, 'press', 'mpa'],
      [/^kPa$/i, 'press', 'kpa'],
      [/^Pa$/i, 'press', 'pa'],
      [/^atm$/i, 'press', 'atm'],
      [/^bar$/i, 'press', 'bar'],
      [/^(?:mmHg|Torr)(?:\s*\/\s*Torr)?$/i, 'press', 'mmhg'],
      [/^psi$/i, 'press', 'psi'],
      [/^°C$/i, 'temp', 'degc'],
      [/^K$/, 'temp', 'k'],
      [/^(?:K\s+or\s+°C|°C\s+or\s+K)$/i, 'temp', 'k'],
      [/^MN$/, 'force', 'mn'],
      [/^kN$/i, 'force', 'kn'],
      [/^N$/, 'force', 'n'],
      [/^kg$/i, 'mass', 'kg'],
      [/^t$/, 'mass', 't'],
      [/^MeV$/, 'energy', 'mev'],
      [/^keV$/i, 'energy', 'kev'],
      [/^eV$/i, 'energy', 'ev'],
      [/^MJ$/, 'energy', 'mj'],
      [/^kJ$/i, 'energy', 'kj'],
      [/^J$/, 'energy', 'j'],
      [/^MW$/, 'power', 'mw'],
      [/^kW$/i, 'power', 'kw'],
      [/^W$/, 'power', 'w'],
      [/^mol$/i, 'mol', 'mol'],
      [/^[μu]F$/, 'cap', 'uf'],
      [/^nF$/, 'cap', 'nf'],
      [/^pF$/, 'cap', 'pf'],
      [/^mF$/, 'cap', 'mf'],
      [/^F$/, 'cap', 'f'],
      [/^[μu]C$/i, 'charge', 'uc'],
      [/^nC$/i, 'charge', 'nc'],
      [/^mC$/, 'charge', 'mc'],
      [/^C$/, 'charge', 'c'],
      [/^kV$/i, 'voltage', 'kv'],
      [/^mV$/, 'voltage', 'mv'],
      [/^V$/, 'voltage', 'v'],
      [/^mA$/, 'current', 'ma'],
      [/^[μu]A$/i, 'current', 'ua'],
      [/^A$/, 'current', 'a'],
      [/^mT$/, 'bfield', 'mt'],
      [/^[μu]T$/i, 'bfield', 'ut'],
      [/^T$/, 'bfield', 't_bfield'],
      [/^k(?:Ω|ohm)$/i, 'resist', 'kohm'],
      [/^(?:Ω|ohm)$/i, 'resist', 'ohm'],
      [/^MHz$/i, 'freq', 'mhz'],
      [/^kHz$/i, 'freq', 'khz'],
      [/^Hz$/i, 'freq', 'hz'],
      [/^(?:deg|°)$/i, 'angle', 'deg'],
      [/^rad$/i, 'angle', 'rad'],
      [/^rev$/i, 'angle', 'rev'],
      [/^km$/i, 'pos', 'km'],
      [/^cm$/i, 'pos', 'cm'],
      [/^mm$/i, 'pos', 'mm'],
      [/^[μu]m$/i, 'pos', 'um'],
      [/^nm$/i, 'pos', 'nm'],
      [/^pm$/i, 'pos', 'pm'],
      [/^AU$/i, 'pos', 'au'],
      [/^m(?:\s+or\s+m\^3)?$/, 'pos', 'm'],
      [/^ms$/i, 'time', 'ms'],
      [/^min$/i, 'time', 'min'],
      [/^h$/i, 'time', 'h'],
      [/^days?$/i, 'time', 'day'],
      [/^(?:yr|years?)$/i, 'time', 'yr'],
      [/^s$/i, 'time', 's'],
      [/^%$/, 'pct', 'pct'],
    ];
    for (const [re, dim, code] of tests) {
      if (re.test(u)) {
        if (dim === null) return { dim: 'mass', unitCode: 'g' };
        return { dim, unitCode: code };
      }
    }
    return null;
  }

  // ---- Stage 2: Generic field classifier (works across all 117 cards from DOM metadata) ----
  const OPT_EXTRA_RE = /\b(?:opt|optional)\b|^\s*or\b|\bor\s+(?:direct|use|volume|pressure|start)\b/i;

  function classifyField(fl) {
    if (!fl || !fl.id) return null;
    const isNum = fl.type === 'number';
    const isSel = fl.type === 'select';
    if (!isNum && !isSel) return null;

    // KaTeX-rendered labels carry zero-width spaces ("T2\u200b") that break \b-anchored label regexes
    const ZW = /[\u200b-\u200d\u2060\ufeff]/g;
    const rawLabel = String(fl.label || '').replace(ZW, '');
    fl = { ...fl, units: (fl.units || []).map(u => String(u).replace(ZW, '')) };
    const unitJoined = fl.units.join(' ');
    const ph = String(fl.ph || '');
    const isOptExtra = OPT_EXTRA_RE.test(rawLabel) || OPT_EXTRA_RE.test(unitJoined) || /\boptional\b/i.test(ph);

    if (isSel) {
      return { id: fl.id, isSelect: true, isNumeric: false, label: rawLabel, options: fl.selectOptions || [], hidden: !!fl.hidden };
    }

    // Parse dim + target unit from first matching unit entry (preferring .unit or first unitOption)
    let dim = null, targetUnit = '';
    const unitCandidates = fl.unitOptions && fl.unitOptions.length
      ? [fl.unitOptions[0].label, ...(fl.units || [])]
      : (fl.units || []);
    for (const u of unitCandidates) {
      const parsed = parseFieldUnit(u);
      if (parsed) { dim = parsed.dim; targetUnit = parsed.unitCode; break; }
    }

    // Clean label for symbol & role extraction (and strip trailing .unit text for concise display)
    let displayLab = rawLabel;
    for (const u of (fl.units || [])) {
      if (u && displayLab.endsWith(u)) displayLab = displayLab.slice(0, -u.length).trim();
    }
    const SUB_MAP = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
    const cleanStr = s => s
      .replace(/[₀-₉]/g, c => SUB_MAP[c])
      .replace(/\\(?:text|mathrm|mathbf)\s*\{([^}]*)\}/g, '$1')
      .replace(/\\[,;!]/g, '')
      .replace(/\\mu\b/g, 'mu').replace(/\\theta\b/g, 'θ').replace(/\\phi\b/g, 'φ')
      .replace(/\\omega\b/g, 'ω').replace(/\\alpha\b/g, 'α').replace(/\\gamma\b/g, 'γ')
      .replace(/\\rho\b/g, 'ρ').replace(/\\sigma\b/g, 'σ').replace(/\\eta\b/g, 'η')
      .replace(/\\tau\b/g, 'τ').replace(/\\Delta\b/g, 'Δ').replace(/\\chi\b/g, 'χ')
      .replace(/[$\\{}]/g, '').replace(/\s+/g, ' ').trim();
    const cleanLab = cleanStr(rawLabel);
    const shortLab = cleanStr(displayLab) || cleanLab;
    const lowLab = cleanLab.replace(/_/g, ' ').toLowerCase();

    // Fallback dim from label if no unit span parsed
    if (!dim) {
      if (fl.id === 'emField') { dim = 'efield'; targetUnit = 'v/m'; }
      else if (fl.id === 'ew3K') { dim = 'energy'; targetUnit = 'ev'; }
      else if (/\brestitution\b/.test(lowLab)) { dim = 'restitution'; targetUnit = ''; }
      else if (/\bcop\b|\bperformance\s+metric\b/.test(lowLab)) { dim = 'cop'; targetUnit = ''; }
      else if (/\bcompression\s+ratio\b/.test(lowLab)) { dim = 'comp_r'; targetUnit = ''; }
      else if (/\bcutoff\s+ratio\b/.test(lowLab)) { dim = 'cutoff_rc'; targetUnit = ''; }
      else if (/\bsusceptibility\b|χ/.test(lowLab)) { dim = 'chi'; targetUnit = ''; }
      else if (/\bvolume\s+ratio\b/.test(lowLab)) { dim = 'vratio'; targetUnit = ''; }
      else if (/\bpressure\s+ratio\b/.test(lowLab)) { dim = 'pratio'; targetUnit = ''; }
      else if (/\b(?:friction|mu\s*[skf])\b|(?:^|[^a-z])μ(?:\s*[skf])?(?![a-z])/.test(lowLab)) { dim = 'mu'; targetUnit = ''; }
      else if (/(?:γ|gamma)/.test(lowLab)) { dim = 'gamma'; targetUnit = ''; }
      else if (/\bdrag\s*coeff|\bc\s*d\b/.test(lowLab)) { dim = 'cd'; targetUnit = ''; }
      else if (/\bemissiv/.test(lowLab)) { dim = 'emiss'; targetUnit = ''; }
      else if (/\b(?:turns|loops|count|number of|strands?|valence)\b/.test(lowLab)) { dim = 'count'; targetUnit = ''; }
      else if (/^(?:l|d)\s*[ab]\b/.test(lowLab) && /\b(?:any unit|same as|diameter)\b/.test(lowLab)) { dim = 'pos'; targetUnit = 'm'; }
      else if (/%|percent/.test(lowLab)) { dim = 'pct'; targetUnit = 'pct'; }
      else if (/\blatent\s+heat\b/.test(lowLab)) { dim = 'latent'; targetUnit = 'kj/kg'; }
      else if (/\bspecific\s+heat\b/.test(lowLab)) { dim = 'specheat'; targetUnit = 'j/kgk'; }
      else if (/\bmolar\s+mass\b/.test(lowLab)) { dim = 'molarmass'; targetUnit = 'g/mol'; }
      else if (/\btemp(?:erature)?\b|\bt\s*[1230hcab]\b|\bt\s*(?:hot|cold|max|min)\b|\bδ\s*t\b/.test(lowLab)) { dim = 'temp'; targetUnit = 'k'; }
      else if (/\bpressure\b|\bp\s*[12]\b/.test(lowLab)) { dim = 'press'; targetUnit = 'pa'; }
      else if (/\bvolume\b|\bv\s*[12]\b/.test(lowLab) && !/\b(?:speed|velocity|initial|final)\b/.test(lowLab) && !/v_?[12]\s*(?:initial|final)/i.test(cleanLab)) { dim = 'vol'; targetUnit = 'm3'; }
      else if (/\bmoles?\b|\(mol\)/.test(lowLab)) { dim = 'mol'; targetUnit = 'mol'; }
      else if (/\bangle\b|[θφ]/.test(lowLab)) { dim = 'angle'; targetUnit = 'deg'; }
      else if (/\bmass\b/.test(lowLab)) { dim = 'mass'; targetUnit = 'kg'; }
      else if (/\bspeed\b|\bvelocity\b|^v\s*[012]\b/.test(lowLab)) { dim = 'vel'; targetUnit = 'm/s'; }
      else if (/\bq\s*[hc]\b|\bwork\b|\bheat\b|\benergy\b/.test(lowLab)) { dim = 'energy'; targetUnit = 'j'; }
    }

    // Extract symbol candidates (both case-preserved and lowercase) from $...$ OR Unicode labels (e.g. "Mass m", "v₀", "T_hot", "μ_k")
    const symbols = new Set();
    const rawSymbols = new Set();
    for (const m of displayLab.matchAll(/\$([^$]+)\$/g)) {
      const tokRaw = m[1].replace(/\\(?:text|mathrm|mathbf)\s*\{([^}]*)\}/g, '$1')
        .replace(/\\[,;!]/g, '')
        .replace(/\\mu\b/g, 'mu').replace(/\\theta\b/g, 'theta').replace(/\\phi\b/g, 'phi')
        .replace(/\\omega\b/g, 'omega').replace(/\\gamma\b/g, 'gamma').replace(/\\rho\b/g, 'rho')
        .replace(/\\sigma\b/g, 'sigma').replace(/\\eta\b/g, 'eta').replace(/\\tau\b/g, 'tau')
        .replace(/\\Delta\b/g, 'delta').replace(/[\\{}\s_|]/g, '');
      const tok = tokRaw.toLowerCase();
      if (tok && tok.length <= 8) { symbols.add(tok); rawSymbols.add(tokRaw); }
    }
    if (!symbols.size) {
      // Plain Unicode label fallback (for builds without KaTeX $...$ delimiters)
      const normUni = shortLab.replace(/[|]/g, '');
      for (const m of normUni.matchAll(/(?:^|[\s(])([A-Za-zμθφωαγρσητΔ](?:_[A-Za-z0-9]{1,4}|[0-3])?)(?=$|[\s),:/])/g)) {
        const tokRaw = m[1].replace(/_/g, '');
        const tok = tokRaw.toLowerCase().replace(/^μ/, 'mu');
        if (tok && tok.length <= 6 && !/^(?:a|or|of|to|in|at|by|on|is|if|no|up)$/.test(tok)) {
          symbols.add(tok); rawSymbols.add(tokRaw);
        }
      }
    }
    if (symbols.has('thot')) symbols.add('th');
    if (symbols.has('tcold')) symbols.add('tc');
    if (symbols.has('μs')) symbols.add('mus');
    if (symbols.has('μk')) symbols.add('muk');

    // Unsigned magnitude field? (e.g. "$|q|$", "Charge $|q|$")
    const absOnly = /\|\s*[qQ]\s*\|/.test(cleanLab);

    // Infer field roles (guarded by dim!)
    const roles = new Set();
    if (/\b(?:initial|start|orig)\b/.test(lowLab) || [...symbols].some(x => /^[a-z]0$|^[a-z]10$|^[a-z]i$/.test(x))) roles.add('initial');
    if (/\b(?:final|end|landing|target)\b/.test(lowLab) || [...symbols].some(x => /^[a-z]f$/.test(x))) roles.add('final');
    if (/\b(?:hot|warm|high|thot|th)\b/.test(lowLab) || symbols.has('th') || symbols.has('qh')) roles.add('hot');
    if (/\b(?:cold|cool|low|tcold|tc)\b/.test(lowLab) || symbols.has('tc') || symbols.has('qc')) roles.add('cold');
    if (fl.id === 'engW') roles.add('work_out');
    if (dim === 'mass') {
      if (/\b(?:satellite|orbiting|rocket)\b/.test(lowLab)) roles.add('sat');
      if (/\b(?:central|planet|star)\b/.test(lowLab)) roles.add('central');
    }
    if (/\bstatic\b/.test(lowLab) || symbols.has('mus')) roles.add('static');
    if (dim === 'mu' && /\bwall\b/.test(lowLab)) roles.add('wall');
    if (dim === 'mu' && /\b(?:floor|ground)\b/.test(lowLab)) roles.add('floor');
    if (/\bkinetic\b/.test(lowLab) || symbols.has('muk')) roles.add('kinetic');
    if (/(?:^|[^a-z])δ\s*t\b|\bdelta\s*t\b|\btemp(?:erature)?\s*(?:change|diff)/i.test(lowLab)) roles.add('delta');
    if (dim === 'pos') {
      if (/\bdiameter\b/.test(lowLab)) roles.add('diameter');
      if (/\bradius\b/.test(lowLab) || (symbols.has('r') && !/\baltitude\b/.test(lowLab))) roles.add('radius');
      if (/\bheight\b|\baltitude\b|^y\s*[0-2f]?\b/.test(lowLab) || symbols.has('h') || symbols.has('y0') || symbols.has('y1')) roles.add('height');
      if (/\blength\b/.test(lowLab) || symbols.has('l')) roles.add('length');
      if (/\bdistance\b|\brange\b|\bposition\b/.test(lowLab)) roles.add('distance');
      if (/\bthick/.test(lowLab)) roles.add('thickness');
      if (/\bwidth\b/.test(lowLab)) roles.add('width');
    }
    if (/\btarget\b/.test(lowLab)) roles.add('target');
    const shortLow = shortLab.replace(/_/g, ' ').toLowerCase();
    if (/[a-z]\s*1\b|obj\s*1|mass\s*1|state\s*1|\(1\)/.test(shortLow) || [...symbols].some(x => /^[a-z]1$/.test(x))) roles.add('index1');
    if (/[a-z]\s*2\b|obj\s*2|mass\s*2|state\s*2|\(2\)/.test(shortLow) || [...symbols].some(x => /^[a-z]2$/.test(x))) roles.add('index2');

    // Companion unit <select>
    const unitOptions = (fl.unitOptions || []).map(o => ({
      value: o.value,
      label: o.label,
      parsed: (dim === 'accel' && o.value === 'g') ? { dim: 'accel', unitCode: 'g_acc' } : parseFieldUnit(o.label),
    }));

    return {
      id: fl.id,
      isNumeric: true,
      isSelect: false,
      label: shortLab,
      dim,
      targetUnit,
      unitSelectId: fl.unitSelectId || null,
      unitOptions,
      rawSymbols,
      symbols,
      roles,
      absOnly,
      isOptExtra,
      // "T2 (same unit as T1)": no own unit select, follows the sibling's companion select
      sameUnit: dim === 'temp' && /\bsame\s+unit\s+as\b/i.test(rawLabel + ' ' + unitJoined),
      hidden: !!fl.hidden,
      defaultVal: fl.defaultVal,
    };
  }

  // ---- Blank-to-solve cards & conditional field reveals ----
  const CLEAR_UNFILLED_CARDS = new Set([
    'suvOut', 'igOut', 'cgOut', 'oiOut', 'engOut',
    'geOut', 'rsOut', 'circOut', 'ohmOut', 'bpOut', 'tpOut', 'bnkOut',
  ]);
  const KEEP_DEFAULT_IDS = new Set(['suvX0', 'enY2', 'enX1', 'enX2', 'enI', 'enW1', 'enW2', 'enWother', 'tpN', 'tpP1']);

  // ---- Hinged beam + angled cable (eqOut hinge mode) ----
  const EQ_HINGE_IDS = ['eqHd', 'eqHth', 'eqHm', 'eqHx', 'eqHb'];
  const EQ_BEAM_LADDER_IDS = ['eqXa', 'eqXb', 'eqLoadUnit', 'eqLoads', 'eqTh', 'eqMp', 'eqDp', 'eqMuw', 'eqMuf'];
  const HB_CABLE = String.raw`\b(?:cables?|wires?|ropes?|strings?|cords?|kabel(?:et)?|kablet|wiren|snor(?:en)?|tov(?:et)?|reb(?:et)?)\b`;
  const HB_LOAD = String.raw`\b(?:loads?|signs?|lamps?|box(?:es)?|crates?|blocks?|weights?|bucket|person|man|woman|child|worker|painter|last(?:en)?|lod(?:det)?|skilt(?:et)?|lampen?|kassen?|klods(?:en)?|byrden?|spand(?:en)?|hangs?|hanging|suspended|hænger|ophængt)\b`;
  const HB_BEAM = String.raw`\b(?:beam|rod|bar|boom|plank|strut|bjælke\w*|bom(?:men)?|stang(?:en)?|planken?)\b`;

  function isHingeBeamText(low) {
    return /\b(?:hinged?|hinges|hængsel\w*|hængslet)\b/.test(low) && new RegExp(HB_CABLE).test(low) && !/\b(?:ladder|stige)\b/.test(low);
  }

  // Assign each quantity to the object its sentence talks about: beam (L, m_beam), cable (d, θ) or load (m, x).
  function planHingeBeam(rawQuestion, quantities) {
    const s = prepStem(rawQuestion), low = s.toLowerCase();
    const bounds = [0];
    for (const m of low.matchAll(/[.!?](?=\s+[a-zæøå0-9(]|\s*$)|;/g)) {
      // Decimal points never end a sentence ("3.0 m"); a period only does when a space follows
      if (m[0] === '.' && /\d/.test(low[m.index + 1] || '')) continue;
      bounds.push(m.index + 1);
    }
    bounds.push(low.length);
    const sentOf = pos => { for (let i = 0; i < bounds.length - 1; i++) if (pos >= bounds[i] && pos < bounds[i + 1]) return [bounds[i], bounds[i + 1]]; return [0, low.length]; };
    const SETS = { beam: HB_BEAM, cable: HB_CABLE, load: HB_LOAD };
    const nearest = (start, end, names) => {
      const [a, b] = sentOf(start);
      let best = null, bestD = Infinity;
      for (const n of names) {
        for (const m of low.slice(a, b).matchAll(new RegExp(SETS[n], 'g'))) {
          const ms = a + m.index, me = ms + m[0].length;
          const dist = me <= start ? start - me : (ms >= end && ms - end <= 30 ? ms - end + 3 : Infinity);
          if (dist < bestD) { bestD = dist; best = n; }
        }
      }
      return best;
    };
    const out = {};
    const take = (key, q, val, note = '') => { if (!(key in out)) out[key] = { val, rawText: q ? q.rawText : note, note }; };
    const masses = [], poss = [];
    for (const q of quantities) {
      if (q.implicit) continue;
      const end = q.pos + q.rawText.length;
      const before = low.slice(Math.max(0, q.pos - 26), q.pos), after = low.slice(end, end + 40);
      if (q.dim === 'mass') {
        const kw = nearest(q.pos, end, ['beam', 'load']);
        if (kw === 'beam') take('mb', q, q.siVal); else if (kw === 'load') take('m', q, q.siVal); else masses.push(q);
      } else if (q.dim === 'pos') {
        const isLen = q.rawSymbol === 'L' || /\b(?:length|længde\w*)\b[^.]{0,8}$/.test(before) ||
          /^\s*(?:long|lang)\b/.test(after) || new RegExp(String.raw`^\s*(?:-\s*)?(?:(?:long|lang|uniform|homogen|horizontal|vandret)\s+)*` + HB_BEAM.slice(2)).test(after);
        if (isLen && !('L' in out)) { take('L', q, q.siVal); continue; }
        const kw = nearest(q.pos, end, ['cable', 'load']);
        if (kw === 'cable') take('d', q, q.siVal); else if (kw === 'load') take('x', q, q.siVal); else poss.push(q);
      } else if (q.dim === 'angle') {
        const kw = nearest(q.pos, end, ['beam', 'cable']);
        const ref = /^[^.;]{0,30}?\b(?:horizontal|vandret\w*)/.test(after) ? 'h' : /^[^.;]{0,30}?\b(?:wall|vertical|væg\w*|lodret\w*)/.test(after) ? 'v' : 'beam';
        if (kw === 'beam' && ref === 'h' && !('beta' in out)) take('beta', q, q.siVal);
        else if (!('th' in out)) out.th = { val: q.siVal, rawText: q.rawText, note: '', ref };
      }
    }
    // Unlabelled leftovers in reading order: beam mass before load mass, load position before cable distance
    for (const q of masses) { if (!('mb' in out)) take('mb', q, q.siVal); else take('m', q, q.siVal); }
    for (const q of poss) { if (!('L' in out)) take('L', q, q.siVal); else if (!('x' in out)) take('x', q, q.siVal); else take('d', q, q.siVal); }
    if (!('mb' in out) && new RegExp(String.raw`\b(?:light|massless|weightless|masseløs|vægtløs|let)\s+(?:\w+\s+)?` + HB_BEAM.slice(2)).test(low)) take('mb', null, 0, 'light beam (0)');
    // "attached to its right (free) end" / "i den frie ende" / "yderste ende": the owner's distance is L
    if ('L' in out) {
      const END_RE = /\b(?:(?:free|far|outer|right|other|opposite)\s+(?:\(\s*free\s*\)\s+)?end|(?:its|the)\s+end|end\s+of\s+the\s+\w+|frie\s+ende|yderste\s+ende|enden|endepunkt\w*)\b/g;
      for (const m of low.matchAll(END_RE)) {
        const kw = nearest(m.index, m.index + m[0].length, ['cable', 'load']);
        if (kw === 'cable') take('d', null, out.L.val, 'free end = L');
        else if (kw === 'load') take('x', null, out.L.val, 'end = L');
      }
    }
    // Cable angle measured from the horizontal or the wall -> angle to the beam
    if (out.th) {
      const beta = out.beta ? out.beta.val : 0;
      if (out.th.ref === 'h') { out.th.val = out.th.val + beta; out.th.note = 'θ_h + β'; }
      else if (out.th.ref === 'v') { out.th.val = 90 - out.th.val + beta; out.th.note = '90° − φ_wall + β'; }
    }
    return out;
  }

  // Danish "is" (ice) is also the English verb: only "50 g is", "isterning" and the like count
  const ICE_RE = /\b(?:ice|melt\w*|smelt\w*|isen|isterning\w*|isklump\w*|isblok\w*)\b|\b(?:g|kg|gram|kilogram)\s+is\b(?!\s+(?:the|a|an|at|to|in|on|placed|put|mixed|added|heated|dropped|(?!ved\b|med\b)\w+ed)\b)/;
  const BOIL_RE = /\b(?:boil|boils|boiled|boiling|kog|koge|koger|kogt)\b(?!\s+point)/;
  const VAPORISE_RE = /\b(?:boil\w*\s+(?:\w+\s+){0,2}?(?:away|off|dry)|evaporat\w*|vapori[sz]\w*|fordamp\w*|(?:in)?to\s+(?:steam|vapou?r)|til\s+damp|(?:koger|koge|kogt)\s+(?:\w+\s+)?(?:væk|tør)\w*)\b/;

  // Which coefficient of performance the given number is: its own symbol first, then the device
  function copKind(q, low) {
    const t = q ? q.rawText.toLowerCase() : '';
    if (/k_?p\b/.test(t)) return 'kp';
    if (/k_?r\b/.test(t)) return 'kr';
    if (q && /\b(?:heat\s+pump|varmepumpe\w*)\b/.test(low)) return 'kp';
    if (/\b(?:k_?r|fridge|freezer|refrigerator|køleskab|fryser)\b/.test(low)) return 'kr';
    return null;
  }

  // Sentence of the prepped text around a position
  function sentenceAt(s, pos) {
    let a = 0;
    for (const m of s.matchAll(/[.!?]\s+(?=[A-ZÆØÅ])/g)) {
      if (m.index >= pos) return s.slice(a, m.index + 1);
      a = m.index + m[0].length;
    }
    return s.slice(a);
  }

  // "10 m/s, 11 m/s or 12 m/s", "40°, 50° and 60°", "20.1 g, 20.2 g and 19.8 g": one list, not one value
  const LIST_UNITS = { vel: String.raw`km\/h|m\/s`, angle: String.raw`°|degrees|grader`, mass: String.raw`kg|g\b`, pos: String.raw`cm\b|mm\b|m\b(?!\/)`, time: String.raw`s\b` };
  function findLists(s) {
    const out = [];
    for (const [dim, u] of Object.entries(LIST_UNITS)) {
      const item = String.raw`(?<![\d.A-Za-z_])\d+(?:\.\d+)?(?:\s*(?:${u}))?`;
      const re = new RegExp(String.raw`(?:${item}\s*,\s*)*${item}\s*,?\s*\b(or|and|eller|og)\s+\d+(?:\.\d+)?\s*(${u})`, 'g');
      for (const m of s.matchAll(re)) {
        const values = (m[0].match(/\d+(?:\.\d+)?/g) || []).map(Number);
        if (values.length >= 3 || (values.length === 2 && /^(?:or|eller)$/.test(m[1]))) {
          out.push({ dim, unit: m[2], values, start: m.index, end: m.index + m[0].length });
        }
      }
    }
    return out;
  }

  // Remove "[Diagram: ...]" notes, which may nest brackets and sit mid-line in a pasted one-liner
  function stripDiagrams(text) {
    let s = String(text || ''), i;
    while ((i = s.indexOf('[Diagram:')) >= 0) {
      let depth = 0, j = i;
      for (; j < s.length; j++) {
        if (s[j] === '[') depth++;
        else if (s[j] === ']' && !--depth) break;
      }
      s = s.slice(0, i) + ' ' + s.slice(j + 1);
    }
    return s;
  }

  const emptyPlan = card => ({ key: card.key, fills: [], textFills: [], selects: [], clearIds: [], filledCount: 0, totalVars: 0, summary: '' });
  const textPlan = (card, textFills, clearIds, totalVars) => ({ key: card.key, fills: [], textFills, selects: [], clearIds, filledCount: textFills.length, totalVars,
    summary: textFills.map(t => `${t.label} = ${t.value}`).join(', ') });

  // ---- Measurement series (statOut): the list is the data, a lone "new" value is the one to test ----
  function planStatPrefill(rawQuestion, card) {
    const s = prepStem(rawQuestion);
    const list = findLists(s).filter(l => l.values.length >= 3).sort((a, b) => b.values.length - a.values.length)[0];
    if (!list) return emptyPlan(card);
    const textFills = [{ id: 'statData', label: 'Data', value: list.values.join(', ') }];
    const rest = extractQuantities(rawQuestion).filter(q => q.dim === list.dim && !q.implicit && (q.pos < list.start || q.pos >= list.end));
    if (rest.length === 1 && /\b(?:new|another|ny|nyt)\b/i.test(s)) textFills.push({ id: 'statNew', label: 'x_new', value: String(rest[0].rawVal) });
    return textPlan(card, textFills, textFills.length > 1 ? [] : ['statNew'], 2);
  }

  // ---- Curve fit (fitOut): "k = np.array([...])" / "T = [...]" blocks; first (or x) is the independent one ----
  function planFitPrefill(rawQuestion, card) {
    const arrays = new Map();
    for (const m of String(rawQuestion || '').matchAll(/([A-Za-z_]\w*)\s*=\s*(?:(?:np|numpy)\s*\.\s*)?(?:array\s*\(\s*)?\[([-+\d.eE,;\s]+)\]/g)) {
      const vals = m[2].split(/[,;\s]+/).filter(Boolean).map(Number);
      if (vals.length >= 2 && vals.every(Number.isFinite) && !arrays.has(m[1])) arrays.set(m[1], vals);
    }
    let list = [...arrays];
    if (arrays.has('x') && arrays.has('y')) list = [['x', arrays.get('x')], ['y', arrays.get('y')]];
    if (list.length !== 2 || list[0][1].length !== list[1][1].length) return emptyPlan(card);
    return textPlan(card, [
      { id: 'fitX', label: `x (${list[0][0]})`, value: list[0][1].join(', ') },
      { id: 'fitY', label: `y (${list[1][0]})`, value: list[1][1].join(', ') },
    ], [], 2);
  }

  // ---- Meeting of a dropped body and a thrown one (meetOut): two objects, both with a = -g ----
  function planFreeFallMeet(rawQuestion, card) {
    const s = prepStem(rawQuestion), low = s.toLowerCase();
    const DROP = /\b(?:dropped|released|let\s+(?:go|fall)|falls?\s+from\s+rest|slippes|slippe|tabes|falder\s+fra\s+hvile)\b/;
    const UP = /\b(?:thrown|shot|launched|fired|kicked|tossed)\s+(?:(?:vertically|straight|directly)\s+)*(?:up(?:wards?)?\b|vertically\s+from\s+the\s+(?:ground|floor))|\bkastes\s+(?:lodret\s+)?op(?:ad)?\b/;
    if (!DROP.test(low) || !UP.test(low)) return null;
    const all = extractQuantities(rawQuestion).filter(q => !q.isGravity && !q.implicit);
    const hs = all.filter(q => q.dim === 'pos'), vs = all.filter(q => q.dim === 'vel');
    // Anything else (two heights, a slanted throw, a delay) is not this setup: fill nothing rather than guess
    if (hs.length !== 1 || vs.length !== 1 || all.some(q => q.dim === 'angle' || q.dim === 'time')) return emptyPlan(card);
    const g = extractGravity(rawQuestion);
    const F = (id, label, v, unit, note) => ({ id, label, value: cleanNum(v), numValue: Number(cleanNum(v)), unit, unitSelectId: null, unitSelectVal: null, rawText: note, implicit: false, note });
    const acc = id => ({ ...F(id, 'a', -(g != null ? g : 9.82), 'm/s²', 'free fall'), useG: g == null });
    const fills = [F('m1X0', 'thrown x₀', 0, 'm', 'ground'), F('m1V0', 'thrown v₀', Math.abs(vs[0].siVal), 'm/s', vs[0].rawText), acc('m1A'),
      F('m2X0', 'dropped x₀', hs[0].siVal, 'm', hs[0].rawText), F('m2V0', 'dropped v₀', 0, 'm/s', 'dropped'), acc('m2A')];
    return { key: card.key, fills, textFills: [], selects: [], checks: [], clearIds: [], filledCount: 6, totalVars: 6, gravity: g, followUp: false,
      summary: fills.map(f => `${f.label} = ${f.value} ${f.unit}`).join(', ') };
  }

  // ---- Card-specific wording rules applied to the quantities before they are paired with fields ----
  function refineQuantities(key, rawQuestion, qs) {
    const s = prepStem(rawQuestion), low = s.toLowerCase();
    const sent = q => sentenceAt(s, q.pos).toLowerCase();

    // "2 engines, each providing 200 kN": forces (and, for a single accelerating body, masses) add up
    if (key === 'suvOut' && !qs.some(q => q.dim === 'angle')) {
      const N = { two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, to: 2, tre: 3, fire: 4, fem: 5, seks: 6 };
      const W = String.raw`(two|three|four|five|six|eight|to|tre|fire|fem|seks|\d+)`;
      const re = new RegExp(String.raw`(?:\b${W}\s+(?:(?:identical|ens)\s+)?[a-zæøå]{3,}[.,]?\s*(?:(?:der|som|that|and|which|og|of\s+which)\s+)?(?:each|hver)\b|\beach\s+of\s+(?:the\s+|its\s+)?${W}\s+[a-zæøå]{3,})[^.;?]{0,45}$`);
      for (const q of qs) {
        if ((q.dim !== 'force' && q.dim !== 'mass') || q.implicit) continue;
        const m = low.slice(Math.max(0, q.pos - 110), q.pos).match(re);
        const n = m ? (N[m[1] || m[2]] || Number(m[1] || m[2])) : 0;
        if (n > 1) { q.siVal *= n; q.rawVal *= n; q.rawText = `${n} × ${q.rawText}`; }
      }
    }

    // Planet data is astronomical (>= 1 km) and only an orbit has a period
    if (key === 'grOut') {
      return qs.filter(q => !(q.dim === 'pos' && q.siVal < 1e3) &&
        !(q.dim === 'time' && !/\b(?:period|orbit\w*|revolution\w*|omløb\w*|kredsløb\w*|circles?)\b/.test(sent(q))));
    }
    if (key === 'rcOut') {
      const total = /\b(?:total|combined|samlede)\s+(?:mass|masse)\b/.test(low);
      const particle = /\b(?:bullet|projectile|particle|pellet|ball|clay|putty|child|kugle\w*|projektil\w*|partikel\w*)\b/g;
      const body = /\b(?:cylinder\w*|disc|disk|rod|wheel|door|platform|merry|beam|skive\w*|stang\w*|hjul\w*|dør\w*)\b/g;
      const last = (re, t) => { let i = -1; for (const m of t.matchAll(re)) i = m.index; return i; };
      return qs.filter(q => {
        // ω after the collision is the result, not the body's initial ω0
        if (q.dim === 'angvel' && !q.implicit && /\b(?:after|following|efter)\s+(?:the\s+)?(?:collision|impact|stødet|sammenstødet)\b/.test(sent(q))) return false;
        if (q.dim !== 'mass' || total) return true;
        const before = low.slice(Math.max(0, q.pos - 70), q.pos);
        return last(body, before) <= last(particle, before);
      });
    }
    if (key === 'incOut' && !/\b(?:inclined?|ramp|slope|sloping|hill|plane|skråning\w*|bakke\w*|rampe\w*)\b|skråplan/.test(low) &&
        (/\b(?:horizontal|level|flat|vandret)\s+(?:surface|floor|table|ground|road|track|overflade|bord|gulv|underlag|vej)\b/.test(low) ||
         (!qs.some(q => q.dim === 'angle') && /\b(?:floor|table|desk|ground|road|bord(?:et)?|gulv(?:et)?|jorden|vej(?:en)?)\b/.test(low)))) {
      // Level ground: an angle belongs to the pulling force, the incline angle is 0
      const phi = qs.find(q => q.dim === 'angle' && !q.implicit);
      const out = qs.filter(q => q.dim !== 'angle');
      const zero = { dim: 'angle', siVal: 0, rawVal: 0, rawUnit: 'deg', unc: null, rawSymbol: null, symbol: null, roles: new Set(), implicit: true, pos: 99996, rawText: 'level surface (0°)' };
      out.push(zero);
      if (phi && qs.some(q => q.dim === 'force')) out.push({ ...phi, dim: 'phi', siVal: phi.roles.has('neg_sign') ? -Math.abs(phi.siVal) : phi.siVal });
      return out;
    }

    // Rolling up or down a hill: the height difference belongs to the end that is higher
    if (key === 'enOut') {
      // A Danish + English paste states each height twice: keep the first
      const seen = new Set();
      qs = qs.filter(q => q.dim !== 'pos' || q.implicit || q.rawSymbol || (!seen.has(q.siVal) && seen.add(q.siVal)));
      const hs = qs.filter(q => q.dim === 'pos' && !q.implicit);
      const verb = String.raw`\b(?:rolls?|coasts?|slides?|rides?|goes|moves?|runs?|climbs?|drives?|cycles?|continues?|skis?)\s+(?:\w+\s+){0,2}?`;
      const up = new RegExp(verb + String.raw`(?:up|uphill)\b|\b(?:ruller|kører|glider|triller)\b[^.]{0,30}\bop\s+(?:ad|over)\b`).test(low);
      const down = new RegExp(verb + String.raw`(?:down|downhill)\b`).test(low) || /\bm(?:eters?|etres?)?\s+(?:below|lower|further\s+down)\b/.test(low);
      if (hs.length === 1 && up !== down) {
        const h = hs[0];
        const about = low.slice(Math.max(0, h.pos - 70), h.pos + h.rawText.length + 30);
        if (/\b(?:height|altitude|higher|lower|below|above|højde\w*|højere|lavere)\b|højdeforskel/.test(about)) {
          h.dim = up ? 'y2' : 'y1';
          qs.push({ ...h, dim: up ? 'y1' : 'y2', siVal: 0, rawVal: 0, roles: new Set(), implicit: true, rawText: 'lower point (y = 0)' });
        }
      }
    }
    return qs;
  }

  // Product masses of a fusion / alpha decay, in mass numbers, from the particles the text names
  function decayMasses(rawQuestion) {
    const low = prepStem(rawQuestion).toLowerCase()
      .replace(/\b(?:consisting\s+of|made\s+(?:up\s+)?of|bestående\s+af)\b[^).;]*/g, ' ');
    if (!/\b(?:fusion\w*|fuse[sd]?|decay\w*|henfald\w*|fission\w*)\b/.test(low)) return null;
    const found = [[/\b(?:helium|he-?4|alpha|alfa)\b|α/, 4, 'He-4'], [/\bneutron/, 1, 'neutron'], [/\bproton/, 1, 'proton']]
      .map(([re, A, name]) => ({ A, name, at: low.search(re) })).filter(p => p.at >= 0);
    if (found.length === 1 && found[0].A === 4) {
      const d = [...low.matchAll(/\b(?:uranium|thorium|radium|radon|polonium|lead|bismuth|americium|plutonium|neptunium)[- ](\d{2,3})\b/g)].map(m => Number(m[1]));
      // alpha decay: the daughter is 4 lighter than the parent
      const pair = d.find(x => d.includes(x + 4)) || (d.length === 1 && /\b(?:into|to|daughter)\b/.test(low) ? d[0] : null);
      if (pair) found.push({ A: pair, name: 'daughter', at: 1e9 });
    }
    return found.length === 2 ? found.sort((a, b) => a.at - b.at) : [];
  }

  // Plan <select> switches from question keywords (gas atomicity, thermo process, pulley, drag, incline, Faraday, EM, units)
  function planSelects(rawQuestion, classifiedFields, quantities) {
    const low = prepStem(rawQuestion).toLowerCase();
    const selects = [];
    const revealedIds = new Set();
    const hiddenIds = new Set();

    for (const f of classifiedFields) {
      if (!f.isSelect || !f.options.length) continue;
      const optVals = new Set(f.options.map(o => o.value));

      // Gas degrees of freedom (3 = monatomic, 5 = diatomic, 6 = polyatomic)
      if (optVals.has('3') && optVals.has('5') && /gas|d\b/i.test(f.label)) {
        // Heat capacity given as a fraction of R: C_V = 3/2 R or C_p = 5/2 R -> d = 3; C_V = 5/2 R or C_p = 7/2 R -> d = 5
        const cvM = low.match(/\bc_?([vp])\s*=\s*\(?\s*(?:[td]?frac\s*)?([357])\s*\/?\s*2\s*\)?\s*\*?\s*r\b/) ||
          low.match(/\bc_?([vp])\s*=\s*([357])\s*\*?\s*r\s*\/\s*2\b/);
        const cvD = cvM ? String(Number(cvM[2]) - (cvM[1] === 'p' ? 2 : 0)) : null;
        if (cvD === '3' || /(?<![a-zæøå])(?:mono?atomic|mono?atomisk|[eé]n-?atomig|helium|argon|neon|krypton|xenon)\b/.test(low)) {
          selects.push({ id: f.id, value: '3', label: 'Monatomic (d=3)' });
        } else if (cvD === '5' || /\b(?:diatomic|diatomisk|to-?atomig|air|luft|nitrogen|oxygen|hydrogen|n2|o2|h2)\b/.test(low)) {
          selects.push({ id: f.id, value: '5', label: 'Diatomic (d=5)' });
        } else if (optVals.has('6') && /\b(?:polyatomic|polyatomisk|fler-?atomig|co2|ch4|methane)\b/.test(low)) {
          selects.push({ id: f.id, value: '6', label: 'Polyatomic (d=6)' });
        }
      }

      // Single thermo process type (tpType)
      if (f.id === 'tpType') {
        const hasRatioOrPct = quantities.some(q => q.dim === 'pct' || q.dim === 'vratio' || q.dim === 'pratio');
        // Ratio-only mode needs no absolute volume or pressure; moles stay usable there (W = n C_V ΔT)
        const hasVolOrP = quantities.some(q => q.dim === 'vol' || q.dim === 'press');
        const hasMol = quantities.some(q => q.dim === 'mol');
        if (/\b(?:adiabatic\w*|adiabatisk\w*|thermally insulated|no heat|uden varmeudveksling)\b/.test(low)) {
          if (hasRatioOrPct && !hasVolOrP) {
            selects.push({ id: 'tpType', value: 'adiab_ratio', label: 'Adiabatic Ratio-Only' });
            revealedIds.add('tpVpct'); revealedIds.add('tpVratio'); revealedIds.add('tpPratio');
            ['tpV1', 'tpV2', 'tpP2', 'tpT2'].forEach(id => hiddenIds.add(id));
            if (!hasMol) hiddenIds.add('tpN');
          } else {
            selects.push({ id: 'tpType', value: 'adiabatic', label: 'Adiabatic' });
          }
        } else if (/\b(?:isothermal\w*|isoterm\w*|constant temperature|konstant temperatur)\b/.test(low)) {
          selects.push({ id: 'tpType', value: 'isothermal', label: 'Isothermal' });
        } else if (/\b(?:isobaric\w*|isobar\w*|constant pressure|konstant tryk)\b/.test(low)) {
          selects.push({ id: 'tpType', value: 'isobaric', label: 'Isobaric' });
        } else if (/\b(?:isochoric\w*|isokor\w*|constant volume|rigid|konstant volumen)\b/.test(low)) {
          selects.push({ id: 'tpType', value: 'isochoric', label: 'Isochoric' });
        }
      }

      // Engine energy/power unit selector (engUnit) & metric type (engMetricType)
      if (f.id === 'engUnit') {
        const eQ = quantities.find(q => q.dim === 'energy' || q.dim === 'power');
        if (eQ) {
          const map = { j: 'J', kj: 'kJ', mj: 'MJ', w: 'W', kw: 'kW', mw: 'MW' };
          const v = map[eQ.rawUnit];
          if (v && optVals.has(v)) selects.push({ id: 'engUnit', value: v, label: v });
        }
      }
      if (f.id === 'engMetricType') {
        if (quantities.some(q => q.dim === 'pct' && q.roles.has('eff_pct')) && optVals.has('epct')) {
          selects.push({ id: 'engMetricType', value: 'epct', label: 'Engine e (%)' });
        } else if (quantities.some(q => q.dim === 'cop' && q.roles.has('eff_frac')) && optVals.has('e')) {
          selects.push({ id: 'engMetricType', value: 'e', label: 'Engine e (0-1)' });
        } else {
          const kind = copKind(quantities.find(q => q.dim === 'cop'), low);
          if (kind && optVals.has(kind)) selects.push({ id: 'engMetricType', value: kind, label: kind === 'kp' ? 'Heat Pump K_P' : 'Fridge K_R' });
        }
      }

      // Calorimetry phase selector (calPhase)
      if (f.id === 'calPhase') {
        // Bringing water to the boil stops at 100 °C; only boiling it away adds the vaporisation heat
        if (VAPORISE_RE.test(low) && optVals.has('boil')) {
          selects.push({ id: 'calPhase', value: 'boil', label: 'Boil' });
        } else if (BOIL_RE.test(low) && optVals.has('auto')) {
          selects.push({ id: 'calPhase', value: 'auto', label: 'Heat to 100 °C' });
        } else if (/\b(?:freeze|freezes|freezing|frys\w*)\b/.test(low) && optVals.has('freeze')) {
          selects.push({ id: 'calPhase', value: 'freeze', label: 'Freeze' });
        } else if (/\b(?:melt|melts|melting|smelt\w*)\b/.test(low) && optVals.has('melt')) {
          selects.push({ id: 'calPhase', value: 'melt', label: 'Melt' });
        } else if (ICE_RE.test(low) && optVals.has('freeze')) {
          selects.push({ id: 'calPhase', value: 'freeze', label: 'Melt at 0 °C' });
        } else if (optVals.has('auto') && !/\b(?:steam|damp)\b/.test(low)) {
          selects.push({ id: 'calPhase', value: 'auto', label: 'No phase change at 0 °C' });
        } else if (optVals.has('none') && !ICE_RE.test(low) && !/\b(?:steam|damp)\b/.test(low)) {
          selects.push({ id: 'calPhase', value: 'none', label: 'No phase change' });
        }
      }

      // Mixing & Entropy & Equilibrium mode selectors
      if (f.id === 'mixMode') {
        if (ICE_RE.test(low) && optVals.has('melt')) selects.push({ id: 'mixMode', value: 'melt', label: 'Ice Melting' });
        else if (/\b(?:steam|condens\w*|damp)\b/.test(low) && optVals.has('condense')) selects.push({ id: 'mixMode', value: 'condense', label: 'Steam Condensing' });
      }
      if (f.id === 'entMode') {
        if (/\b(?:melt|freeze|boil|latent|smelt|frys|kog)\w*\b/.test(low) && optVals.has('phase')) selects.push({ id: 'entMode', value: 'phase', label: 'Phase Change' });
        else if ((/\b(?:reservoir|isothermal\s+reservoir)\b/.test(low) || (quantities.some(q => q.dim === 'energy') &&
            /\bisothermal\w*|\bisoterm\w*|temperature\b[^.?!]{0,30}?(?:does\s+not\s+change|(?:is\s+)?(?:constant|unchanged)|remains?\s+(?:the\s+)?(?:constant|same)|stays?\s+(?:constant|the\s+same))|constant\s+temperature|temperaturen\s+(?:ikke\s+ændres|ændres\s+ikke|er\s+konstant)/.test(low))) && optVals.has('iso')) selects.push({ id: 'entMode', value: 'iso', label: 'Isothermal Reservoir' });
        else if (quantities.some(q => q.dim === 'specheat') && optVals.has('heat')) selects.push({ id: 'entMode', value: 'heat', label: 'Solid/Liquid Heating' });
      }
      if (f.id === 'eqMode') {
        if (optVals.has('hinge') && isHingeBeamText(low)) {
          selects.push({ id: 'eqMode', value: 'hinge', label: 'Hinged Beam + Angled Cable' });
          EQ_BEAM_LADDER_IDS.forEach(id => hiddenIds.add(id));
        } else {
          EQ_HINGE_IDS.forEach(id => hiddenIds.add(id));
          if (/\b(?:ladder|stige)\b/.test(low) && optVals.has('ladder')) {
            selects.push({ id: 'eqMode', value: 'ladder', label: 'Leaning Ladder' });
          }
        }
      }

      // Ohm card RC modes (ohmMode): capacitor / time-constant questions; discharge when the text says so
      if (f.id === 'ohmMode') {
        const isRC = quantities.some(q => q.dim === 'cap') ||
          /\b(?:capacitors?|kondensator\w*|capacitance|kapacitans|rc[- ]?(?:circuit|kreds\w*)|time\s+constant|tidskonstant\w*)\b/.test(low);
        if (isRC && optVals.has('charge')) {
          const dis = /\b(?:discharg\w*|aflad\w*)\b/.test(low);
          selects.push(dis ? { id: 'ohmMode', value: 'discharge', label: 'RC discharging' } : { id: 'ohmMode', value: 'charge', label: 'RC charging' });
          ['ohmI', 'ohmP'].forEach(id => hiddenIds.add(id));
        } else {
          ['ohmC', 'ohmT', 'ohmVc'].forEach(id => hiddenIds.add(id));
        }
      }

      // Speed unit selector on enOut (enVu)
      if (f.id === 'enVu') {
        const vQ = quantities.find(q => q.dim === 'vel' && !q.implicit);
        if (vQ && vQ.rawUnit === 'km/h' && optVals.has('kmh')) {
          selects.push({ id: 'enVu', value: 'kmh', label: 'km/h' });
        }
      }

      // Temperature unit selector (K vs °C)
      if (optVals.has('K') && optVals.has('C') && /temp/i.test(f.label)) {
        const absTemps = quantities.filter(q => q.dim === 'temp' && !q.roles.has('delta'));
        const hasDegC = absTemps.some(q => q.rawUnit === 'degc');
        const hasK = absTemps.some(q => q.rawUnit === 'k');
        if (hasDegC && !hasK) selects.push({ id: f.id, value: 'C', label: '°C' });
        else if (hasK) selects.push({ id: f.id, value: 'K', label: 'K' });
      }

      // Incline force direction (incFMode, incDir)
      if (f.id === 'incFMode' && /\b(?:horizontal\s+(?:force|push|pull)|horizontally|vandret\s+kraft)\b/.test(low)) {
        selects.push({ id: 'incFMode', value: 'horiz', label: 'Horizontal' });
      }
      if (f.id === 'incDir' && /\b(?:up(?:hill|\s+the\s+(?:ramp|incline|slope))|op\s+ad)\b/.test(low)) {
        selects.push({ id: 'incDir', value: 'up', label: 'Sliding Uphill' });
      }

      // Hanging mass + rolling cylinder mode (hrMode)
      if (f.id === 'hrMode' && /\b(?:incline|inclined|ramp|slope|skråplan)\b/.test(low)) {
        selects.push({ id: 'hrMode', value: 'incline', label: 'Rolling Incline' });
        revealedIds.add('hrTh');
      }

      // Pulley / Atwood / Elevator selectors
      if (f.id === 'pulType') {
        if (/\b(?:elevator|lift|cab|kabine)\b/.test(low)) {
          selects.push({ id: 'pulType', value: 'elevator', label: 'Elevator' });
        } else if (/\batwood\b/.test(low) || (/(?:\b(?:hang\w*|suspended|connected|tied|string|rope|snor\w*)\b|hænger|ophængt)[^.]{0,60}\b(?:pulley|trisse\w*)/.test(low) &&
            !/\b(?:table|incline\w*|surface|ramp|slope|floor|desk|bord\w*|skråplan\w*|underlag\w*|overflade\w*|horizontal|vandret)\b|skråplan/.test(low) && quantities.filter(q => q.dim === 'mass').length === 2)) {
          selects.push({ id: 'pulType', value: 'atwood', label: 'Atwood' });
        }
      }
      if (f.id === 'pulElevDir') {
        // Direction of travel — "slowing down" / "speeding up" describe the speed change, not the direction
        const dirLow = low.replace(/\b(?:slow(?:s|ing|ed)?|speed(?:s|ing)?|sett(?:les|ling))\s+(?:down|up)\b/g, ' ');
        if (/\b(?:down|downwards?|descend\w*|lowered|ned|nedad)\b/.test(dirLow) && !/\b(?:up|upwards?|ascend\w*|rising|op|opad)\b/.test(dirLow) && optVals.has('down')) {
          selects.push({ id: 'pulElevDir', value: 'down', label: 'Downward' });
        } else if (/\b(?:up|upwards?|ascend\w*|rising|op|opad)\b/.test(dirLow) && optVals.has('up')) {
          selects.push({ id: 'pulElevDir', value: 'up', label: 'Upward' });
        }
      }
      if (f.id === 'pulElevSense') {
        if (/\b(?:slow(?:s|ing|ed)?\s+down|slowing|decelerat\w*|braking|bremser|coming\s+to\s+(?:a\s+)?(?:stop|rest))\b/.test(low) && optVals.has('slow')) {
          selects.push({ id: 'pulElevSense', value: 'slow', label: 'Slowing down' });
        } else if (/\b(?:constant\s+(?:speed|velocity)|konstant\s+(?:fart|hastighed))\b/.test(low) && optVals.has('const')) {
          selects.push({ id: 'pulElevSense', value: 'const', label: 'Constant speed' });
        } else if (/\b(?:speed(?:s|ing)?\s+up|accelerat\w*|starts?\s+(?:moving|from\s+rest))\b/.test(low) && optVals.has('speed')) {
          selects.push({ id: 'pulElevSense', value: 'speed', label: 'Speeding up' });
        }
      }

      // Drag model selector (drgMode)
      if (f.id === 'drgMode' && (quantities.some(q => q.dim === 'visc') || /\b(?:stokes|viscosity|viskositet|viscous)\b/.test(low))) {
        selects.push({ id: 'drgMode', value: 'stokes', label: 'Stokes Linear' });
      }

      // Spring-release / decay mode (srMode)
      if (f.id === 'srMode' && quantities.some(q => q.dim === 'energy') && optVals.has('E')) {
        selects.push({ id: 'srMode', value: 'E', label: 'Total Energy E' });
      }

      // Rolling body shape (rollC)
      if (f.id === 'rollC') {
        if (/\b(?:solid\s+cylinder|disk|disc|massiv\s+cylinder|skive)\b/.test(low) && optVals.has('0.5')) {
          selects.push({ id: 'rollC', value: '0.5', label: 'Solid Cylinder (c=1/2)' });
        } else if (/\b(?:hollow\s+spher|spherical\s+shell|hul\s+kugle|kugleskal)\b/.test(low) && optVals.has('0.6666667')) {
          selects.push({ id: 'rollC', value: '0.6666667', label: 'Hollow Sphere (c=2/3)' });
        } else if (/\b(?:hoop|ring|hollow\s+cylinder|cylindrical\s+shell|hul\s+cylinder)\b/.test(low) && optVals.has('1')) {
          selects.push({ id: 'rollC', value: '1', label: 'Hoop / Ring (c=1)' });
        } else if (/\b(?:solid\s+sphere|massiv\s+kugle|bowling\s+ball|marble)\b/.test(low) && optVals.has('0.4')) {
          selects.push({ id: 'rollC', value: '0.4', label: 'Solid Sphere (c=2/5)' });
        } else if (/\b(?:frictionless|gnidningsfri)\b/.test(low) && !/\broll/.test(low) && optVals.has('0')) {
          selects.push({ id: 'rollC', value: '0', label: 'Frictionless (c=0)' });
        }
      }

      // Uniform E-field source & gravity (emSrc, emGrav) & Charged pendulum (cpMode)
      if (f.id === 'emSrc') {
        const hasV = quantities.some(q => q.dim === 'voltage');
        const hasD = quantities.some(q => q.dim === 'pos');
        if ((quantities.some(q => q.dim === 'efield') || (hasV && hasD)) && !quantities.some(q => q.dim === 'sigma') && optVals.has('direct')) {
          selects.push({ id: 'emSrc', value: 'direct', label: 'Direct E_y' });
        } else if (quantities.some(q => q.dim === 'sigma') && /\b(?:parallel\s+plates?|two\s+plates?)\b/.test(low) && optVals.has('plates')) {
          selects.push({ id: 'emSrc', value: 'plates', label: 'Parallel Plates' });
        }
      }
      if (f.id === 'emGrav' && /\b(?:(?:neglect|ignore|disregard)(?:ing)?\s+(?:the\s+)?(?:effects?\s+of\s+)?gravity|gravity\s+(?:is\s+|can\s+be\s+)?(?:negligible|neglected|ignored)|no\s+gravity|uden\s+tyngdekraft\w*|(?:se\s+bort\s+fra|ignorer|negliger)\s+tyngde\w*|tyngde\w*\s+(?:kan\s+)?(?:negligeres|ignoreres|ses\s+bort\s+fra))\b/.test(low) && optVals.has('0')) {
        selects.push({ id: 'emGrav', value: '0', label: 'No gravity' });
      }
      if (f.id === 'cpMode' && /\b(?:gravity|tyngdekraft|horizontal\s+e|both)\b/.test(low) && optVals.has('both')) {
        selects.push({ id: 'cpMode', value: 'both', label: 'E + Gravity' });
      }

      // Magnetic field geometry (bfType)
      if (f.id === 'bfType') {
        if (/\b(?:solenoid|spole)\b/.test(low) && optVals.has('solenoid')) {
          selects.push({ id: 'bfType', value: 'solenoid', label: 'Solenoid' });
        } else if (/\b(?:two\s+parallel\s+wires?|parallel\s+wires?)\b/.test(low) && optVals.has('parallel2')) {
          selects.push({ id: 'bfType', value: 'parallel2', label: 'Two Parallel Wires' });
        } else if (/\b(?:long\s+straight\s+wire|straight\s+wire|lige\s+ledning)\b/.test(low) && optVals.has('wire')) {
          selects.push({ id: 'bfType', value: 'wire', label: 'Long Wire' });
        }
      }

      // Faraday induction mode (farMode)
      if (f.id === 'farMode') {
        const bCount = quantities.filter(q => q.dim === 'bfield').length;
        const hasTime = quantities.some(q => q.dim === 'time' && q.siVal > 0);
        // B(t) = B0 (c + ω t) is linear in t even though it is written with an ω
        if (/\bb\s*\(\s*t\s*\)\s*=\s*[^=;?]{0,40}?\(\s*\d+(?:\.\d+)?\s*\+\s*(?:ω|omega)\s*\*?\s*t\s*\)/.test(low) && optVals.has('lin')) {
          selects.push({ id: 'farMode', value: 'lin', label: 'Linear B(t)' });
        } else if ((quantities.some(q => q.dim === 'dbdt') || (bCount >= 2 && hasTime)) && optVals.has('dbdt')) {
          selects.push({ id: 'farMode', value: 'dbdt', label: 'dB/dt' });
        } else if (quantities.some(q => q.dim === 'vel' && !q.implicit) && (/\b(?:rail|rod|bar|sliding|motional|stang)\b/.test(low) || (/\b(?:conductor|wire|leder(?:en)?)\b/.test(low) && !/\b(?:loop|coil|sløjfe\w*|spole\w*)\b/.test(low))) && optVals.has('rail')) {
          selects.push({ id: 'farMode', value: 'rail', label: 'Motional EMF' });
        } else if (/\b(?:sin\s*\(|cos\s*\(|sinusoid)\w*\b/.test(low) && optVals.has('sin')) {
          selects.push({ id: 'farMode', value: 'sin', label: 'Sinusoidal B(t)' });
        } else if (quantities.some(q => q.dim === 'freq' || q.dim === 'angvel') && /\b(?:ac|generator|rotating|oscillat)\w*\b/.test(low) && optVals.has('ac')) {
          selects.push({ id: 'farMode', value: 'ac', label: 'AC Generator' });
        }
      }

      // Stacked blocks: how many, and which one the force acts on
      if (f.id === 'stkCount') {
        const m = low.match(/\b(two|three|to|tre|2|3)\s+(?:(?:identical|ens)\s+)?(?:blocks|boxes|crates|books|klodser|kasser)\b/);
        const n = m && (/^(?:three|tre|3)$/.test(m[1]) ? '3' : '2');
        if (n && optVals.has(n)) selects.push({ id: 'stkCount', value: n, label: `${n} blocks` });
      }
      if (f.id === 'stkWhich') {
        const WHICH = String.raw`(top|upper|middle|bottom|lower|øverste|midterste|nederste)`;
        const BOX = String.raw`(?:box|block|crate|one|klods\w*|kasse\w*)`;
        const m = low.match(new RegExp(String.raw`\b${WHICH}\s+${BOX}\s+(?:is\s+(?:being\s+)?|bliver\s+)?(?:pulled|pushed|trækkes|skubbes)`)) ||
          low.match(new RegExp(String.raw`(?:pull|push|force\b[^.?]{0,30}?\b(?:on|to)|trækk?es?\s+i|skubbe\w*)\w*\s+(?:on\s+)?(?:the\s+|den\s+)?${WHICH}`));
        const v = m && (/^(?:top|upper|øverste)$/.test(m[1]) ? 'top' : /^(?:middle|midterste)$/.test(m[1]) ? 'middle' : 'bottom');
        if (v && optVals.has(v)) selects.push({ id: 'stkWhich', value: v, label: `F on ${v}` });
      }
      if (f.id === 'graphMode') {
        const overT = q => new RegExp(String.raw`\b(?:${q})\b[^.?!]{0,60}?\b(?:as\s+a\s+function\s+of|versus|vs\.?|against|som\s+funktion\s+af)\s+(?:the\s+)?(?:time|tid(?:en)?)\b|\b(?:${q})[- ](?:time|tid)\b`).test(low);
        if ((overT('velocity|hastighed(?:en)?') || /\bv\s*\(\s*t\s*\)\s*(?:graph|curve|plot|graf)/.test(low)) && optVals.has('vt')) selects.push({ id: 'graphMode', value: 'vt', label: 'v(t)' });
        else if (overT('acceleration(?:en)?') && optVals.has('at')) selects.push({ id: 'graphMode', value: 'at', label: 'a(t)' });
      }
      if (f.id === 'mpMode' && optVals.has('mu') &&
          /(?:\b(?:what|find|determine|calculate|compute)\b[^.?!]{0,50}(?:friction\s+coefficient|coefficient\s+of\s+(?:\w+\s+)?friction|μ)|\b(?:hvad|bestem|beregn|find)\b[^.?!]{0,50}(?:friktionskoefficient|gnidningskoefficient|μ))/.test(low)) {
        selects.push({ id: 'mpMode', value: 'mu', label: 'Friction μ' });
      }

      // Magnetic force mode (mfMode)
      if (f.id === 'mfMode') {
        const hasParticle = (quantities.some(q => q.dim === 'charge') && quantities.some(q => q.dim === 'vel' && !q.implicit)) ||
          /\b(?:electron|elektron|proton|alpha\s+particle|ion|cyclotron|circular\s+(?:path|orbit|trajectory))\b/.test(low);
        if (!hasParticle && quantities.some(q => q.dim === 'current') && quantities.some(q => q.dim === 'area') && optVals.has('dipole')) {
          selects.push({ id: 'mfMode', value: 'dipole', label: 'Magnetic Dipole' });
        } else if (!hasParticle && quantities.some(q => q.dim === 'current') && optVals.has('wire')) {
          selects.push({ id: 'mfMode', value: 'wire', label: 'Wire Force ILB' });
        }
      }

      // Hall / Mass Spec mode (hsMode — actual HTML option value is 'mass')
      if (f.id === 'hsMode' && /\b(?:mass\s+spectrometer|massespektrometer|velocity\s+selector)\b/.test(low) && optVals.has('mass')) {
        selects.push({ id: 'hsMode', value: 'mass', label: 'Mass Spectrometer' });
      }

      // Particle presets (vsPart, ew3Part) when no explicit mass/charge was given
      if ((f.id === 'vsPart' || f.id === 'ew3Part') && !quantities.some(q => q.dim === 'mass')) {
        if (/\b(?:electron|elektron)\b/.test(low) && optVals.has('electron')) selects.push({ id: f.id, value: 'electron', label: 'Electron' });
        else if (/\b(?:proton)\b/.test(low) && optVals.has('proton')) selects.push({ id: f.id, value: 'proton', label: 'Proton' });
        else if (/\b(?:alpha|alfa)\b/.test(low) && optVals.has('alpha')) selects.push({ id: f.id, value: 'alpha', label: 'Alpha' });
      }
    }
    return { selects, revealedIds, hiddenIds };
  }

  // ---- Compatibility scoring between one extracted quantity and one numeric field ----
  function pairScore(q, f, dimOrderIdx, fieldOrderIdx) {
    let dimMatch = q.dim === f.dim;
    let convNote = '';
    if (!dimMatch && q.dim === 'press' && f.dim === 'stress') dimMatch = true;
    if (!dimMatch && q.dim === 'rpm' && f.dim === 'angvel') { dimMatch = true; convNote = 'rpm→rad/s'; }
    if (!dimMatch && q.dim === 'angvel' && f.dim === 'rpm') { dimMatch = true; convNote = 'rad/s→rpm'; }
    if (!dimMatch && q.dim === 'rpm' && f.unitOptions && f.unitOptions.some(o => o.parsed && o.parsed.unitCode === 'rpm')) {
      dimMatch = true;
    }
    if (!dimMatch && q.dim === 'vol' && f.id === 'calM') {
      dimMatch = true; convNote = '1 L=1 kg';
    }
    if (!dimMatch && q.dim === 'pct' && q.roles.has('eff_pct') && f.id === 'engKp') {
      dimMatch = true;
    }
    if (!dimMatch) return null;
    if (f.needsDiameter && !q.roles.has('diameter') && !q.roles.has('radius')) return null;

    let score = 10;

    // Exact case-sensitive symbol match (M vs m, I vs i, R vs r, D vs d) beats case-insensitive match
    if (q.rawSymbol && f.rawSymbols && f.rawSymbols.has(q.rawSymbol)) score += 14;
    else if (q.symbol && f.symbols.has(q.symbol) && !(q.rawSymbol === 'd' && f.rawSymbols && f.rawSymbols.has('D'))) score += 9;

    // Separate object index (index1/index2) from time state (initial/final) when a field has BOTH
    // (e.g. colV2: "Initial speed of m_2" has initial + index2 -> must accept v_2!).
    const fIsObjIndexed = (f.roles.has('index1') || f.roles.has('index2')) && f.roles.has('initial') && !f.roles.has('final');
    if (fIsObjIndexed) {
      if ((q.roles.has('index1') && f.roles.has('index2')) || (q.roles.has('index2') && f.roles.has('index1'))) return null;
      if ((q.roles.has('index1') && f.roles.has('index1')) || (q.roles.has('index2') && f.roles.has('index2'))) score += 8;
    } else {
      const qInit = q.roles.has('initial') || q.roles.has('index1');
      const qFin  = q.roles.has('final')   || q.roles.has('index2');
      const fInit = f.roles.has('initial') || f.roles.has('index1');
      const fFin  = f.roles.has('final')   || f.roles.has('index2');
      if ((qInit && fFin && !qFin) || (qFin && fInit && !qInit)) return null;
      if ((qInit && fInit) || (qFin && fFin)) score += 6;
    }

    // Delta temperature (ΔT) should strongly match ΔT fields and avoid absolute T fields when a ΔT field exists
    if (q.dim === 'temp') {
      if (q.roles.has('delta') && f.roles.has('delta')) score += 10;
      else if (q.roles.has('delta') && !f.roles.has('delta')) score -= 6;
    }

    const conflicts = [['hot', 'cold'], ['static', 'kinetic'], ['sat', 'central'], ['wall', 'floor']];
    for (const [a, b] of conflicts) {
      if ((q.roles.has(a) && f.roles.has(b)) || (q.roles.has(b) && f.roles.has(a))) return null;
      if ((q.roles.has(a) && f.roles.has(a)) || (q.roles.has(b) && f.roles.has(b))) score += 6;
    }
    if (q.roles.has('work_out') && f.roles.has('work_out')) score += 10;
    else if (q.roles.has('work_out') && (f.roles.has('hot') || f.roles.has('cold'))) score -= 8;

    // Pos sub-roles (only apply d/2 when quantity is explicitly diameter and NOT radius!)
    let scaleFactor = 1;
    if (q.dim === 'pos') {
      if (q.roles.has('diameter') && !q.roles.has('radius') && f.roles.has('radius') && !f.roles.has('diameter')) {
        score += 5; scaleFactor = 0.5; convNote = 'd/2';
      } else if (q.roles.has('radius') && !q.roles.has('diameter') && f.roles.has('diameter') && !f.roles.has('radius')) {
        score += 5; scaleFactor = 2; convNote = '2r';
      } else {
        for (const r of ['radius', 'diameter', 'height', 'length', 'distance', 'thickness', 'width']) {
          if (q.roles.has(r) && f.roles.has(r)) score += 5;
        }
      }
    }

    // Prefer explicit numbers over implicit prose zeros
    if (q.implicit) score -= 4;

    // Prefer matching order of appearance for multiple same-dimension fields
    if (dimOrderIdx === fieldOrderIdx) score += 2;
    else score -= Math.abs(dimOrderIdx - fieldOrderIdx) * 0.5;

    // Slightly prefer required fields over optional extras when otherwise tied
    if (f.isOptExtra) score -= 1.5;

    return { score, scaleFactor, convNote };
  }

  // ---- Uncertainty prefilling for errOut (Error Propagation) & cmpOut (Compare Measurements) ----
  function makeVarName(q, used) {
    const GREEK = { 'θ': 'theta', 'φ': 'phi', 'ω': 'omega', 'α': 'alpha', 'γ': 'gamma', 'ρ': 'rho', 'σ': 'sigma', 'μ': 'mu', 'η': 'eta', 'τ': 'tau' };
    let base = null;
    if (q.isGravity) base = 'g';
    else if (q.rawSymbol) {
      base = q.rawSymbol.replace(/[θφωαγρσμητ]/g, c => GREEK[c] || c).replace(/[^A-Za-z0-9_]/g, '');
      if (!/^[A-Za-z]/.test(base)) base = null;
    }
    if (!base) {
      const DIM_NAME = {
        mass: 'm', vel: q.roles && q.roles.has('initial') ? 'v0' : 'v', accel: 'a',
        pos: q.roles && q.roles.has('height') ? 'h' : (q.roles && q.roles.has('radius') ? 'r' : (q.roles && q.roles.has('length') ? 'L' : 'x')),
        time: 't', angle: 'theta', force: 'F', energy: 'E', power: 'P', temp: 'T',
        press: 'p', vol: 'V', mol: 'n', charge: 'q', voltage: 'V', efield: 'E',
        current: 'I', bfield: 'B', resist: 'R', area: 'A', density: 'rho', springk: 'k',
      };
      base = DIM_NAME[q.dim] || 'x';
    }
    // Avoid reserved math function names in errOut's expression parser
    if (/^(?:e|pi|sin|cos|tan|log|ln|exp|sqrt|abs)$/i.test(base)) base = base + '_val';
    let name = base, k = 2;
    while (used.has(name)) name = base + (k++);
    used.add(name);
    return name;
  }

  function extractUnitlessUncs(s) {
    const out = [];
    const re = /(?:([A-Za-zμθφωαγρσ](?:_[A-Za-z0-9]{1,3}|[012])?)\s*(?:=|≈|is)\s*)?(-?\d+(?:\.\d*)?(?:[eE][-+]?\d+)?)\s*±\s*(\d+(?:\.\d*)?(?:[eE][-+]?\d+)?)/g;
    let m;
    while ((m = re.exec(s)) !== null) {
      const val = parseFloat(m[2]), unc = parseFloat(m[3]);
      if (!Number.isFinite(val) || !Number.isFinite(unc)) continue;
      out.push({
        dim: 'any', siVal: val, siUnc: unc, rawVal: val, unc, isGravity: false,
        rawSymbol: m[1] ? m[1].replace(/_/g, '') : null, symbol: m[1] ? m[1].replace(/_/g, '').toLowerCase() : null,
        roles: new Set(), pos: m.index,
      });
    }
    return out;
  }

  // Period from a timed run of N oscillations: "t_20 = 37.1 s for 20 complete oscillations" -> T = t20/20
  function periodSubst(s, varNames) {
    if (varNames.includes('T')) return null;
    const nM = s.match(/\b(\d+)\s+(?:complete\s+|full\s+|hele\s+|fulde\s+)?(?:oscillations?|swings?|periods?|cycles?|svingninger|perioder)\b/i);
    const tVar = varNames.find(v => /^t_?\d+$/.test(v)) || (varNames.includes('t') ? 't' : null);
    return nM && tVar && Number(nM[1]) > 0 ? `${tVar}/${Number(nM[1])}` : null;
  }

  // A formula stated in the text ("using g = 4 pi^2 L / T^2"), rewritten for errOut's parser with explicit '*'.
  // Every identifier must be a measured variable, pi, a constant, a function, or T from a timed run; otherwise null.
  function statedErrFormula(s, varNames) {
    const m = s.match(/\b(?:using|use|from|via|med|formula|formlen|relation(?:en)?)\s+[A-Za-z][A-Za-z0-9_]*\s*=\s*([^=?;:]+?)(?=\s*(?:[.,;?](?:\s|$)|$)|\s+(?:with|where|and|for|when|hvor|og|med|når)\b)/i);
    if (!m) return null;
    const toks = m[1].match(/\d+(?:\.\d+)?(?:e[-+]?\d+)?|[A-Za-z_][A-Za-z0-9_]*|[-+*/^()]|\S/g) || [];
    const FUNCS = new Set(['sqrt', 'sin', 'cos', 'tan', 'ln', 'log', 'exp', 'abs']);
    const CONSTS = new Set(['g', 'G', 'eps0', 'mu0', 'kB', 'NA']); // errOut's evaluator supplies these
    const tSub = periodSubst(s, varNames);
    let out = '', prev = '', prevFunc = false, used = 0;
    for (const t of toks) {
      let tok = t, isFunc = false;
      if (/^[A-Za-z_]/.test(t)) {
        if (varNames.includes(t)) used++;
        else if (t === 'pi' || CONSTS.has(t)) { /* keep */ }
        else if (FUNCS.has(t)) isFunc = true;
        else if (t === 'T' && tSub) { tok = `(${tSub})`; used++; }
        else return null;
      } else if (!/^\d/.test(t) && !/^[-+*/^()]$/.test(t)) return null;
      // Implicit multiplication between adjacent operands ("4 pi^2 L" -> "4 * pi^2 * L")
      if (prev && !prevFunc && /[\dA-Za-z_)]$/.test(prev) && /^[\dA-Za-z_(]/.test(tok)) out += ' *';
      const tight = !prev || prev === '(' || prevFunc || tok === ')' || tok === '^' || prev === '^';
      out += (tight ? '' : ' ') + tok;
      prev = tok; prevFunc = isFunc;
    }
    return used ? out.trim() : null;
  }

  // A formula written as maths, "$R = \rho \frac{l}{A}$" or "F = m a", as { rhs tokens }
  function latexFormulas(raw) {
    const out = [];
    for (const m of String(raw || '').matchAll(/\$([^$]*)\$/g)) {
      let t = m[1];
      for (let i = 0; i < 3; i++) t = t.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, ' (($1)/($2)) ');
      t = t.replace(/\\(?:cdot|times)(?![A-Za-z])/g, ' * ').replace(/\\sqrt\s*\{([^{}]*)\}/g, ' sqrt($1) ')
        .replace(/\\(?:left|right|,|;|!)/g, ' ').replace(/\\(rho|theta|phi|omega|alpha|gamma|sigma|mu|eta|tau|pi)(?![A-Za-z])/g, ' $1 ')
        .replace(/\^\s*\{(\d+)\}/g, '^$1').replace(/_\s*\{?([A-Za-z0-9]+)\}?/g, '$1');
      const f = t.match(/^\s*[A-Za-z]\w*\s*=\s*([A-Za-z0-9_\s+\-*/^().]+?)\s*[.,]?\s*$/);
      if (!f || !/[A-Za-z]/.test(f[1])) continue;
      const toks = f[1].match(/\d+(?:\.\d+)?|[A-Za-z_]\w*|[-+*/^()]/g) || [];
      // "((l)/(A))" -> "(l/A)": drop brackets around a lone symbol
      for (let i = toks.length - 3; i >= 0; i--) if (toks[i] === '(' && toks[i + 2] === ')' && /^\w+$/.test(toks[i + 1])) toks.splice(i, 3, toks[i + 1]);
      out.push(toks);
    }
    return out;
  }
  const ERR_FUNCS = new Set(['sqrt', 'sin', 'cos', 'tan', 'ln', 'log', 'exp', 'abs']);
  const formulaVars = toks => [...new Set(toks.filter(t => /^[A-Za-z_]/.test(t) && t !== 'pi' && !ERR_FUNCS.has(t)))];
  function joinFormula(toks) {
    let out = '', prev = '';
    for (const t of toks) {
      if (prev && !ERR_FUNCS.has(prev) && /[\dA-Za-z_)]$/.test(prev) && /^[\dA-Za-z_(]/.test(t)) { out += ' *'; }
      const tight = !prev || prev === '(' || ERR_FUNCS.has(prev) || t === ')' || t === '^' || prev === '^';
      out += (tight ? '' : ' ') + t;
      prev = t;
    }
    return out;
  }

  // Relative uncertainties given by name: which formula symbol does each percentage belong to?
  const SYMBOL_WORDS = {
    rho: 'resistivity|resistiviteten|density|densiteten', l: 'length|længden?', L: 'length|længden?', A: 'area|arealet|areal', m: 'mass|massen?', M: 'mass|massen?',
    v: 'speed|velocity|farten?|hastigheden?', t: 'time|tiden?', T: 'period|temperature|temperaturen?', r: 'radius|radien', R: 'radius|resistance|radien|resistansen|modstanden', d: 'diameter(?:en)?|distance|thickness',
    h: 'height|højden?', V: 'voltage|volume|spændingen|volumenet', U: 'voltage|spændingen', I: 'current|strømmen', F: 'force|kraften', a: 'acceleration(?:en)?',
  };
  // Returns symbols in the order the percentages appear, or null when any of them is unclear
  function pctSymbols(rawQuestion, vars, count) {
    if (vars.length !== count) return null;
    const s = prepStem(rawQuestion);
    const pos = s.indexOf('%');
    if (pos < 0) return null;
    const sentence = sentenceAt(s, pos);
    const at = vars.map(v => {
      const words = SYMBOL_WORDS[v] ? `(?:${SYMBOL_WORDS[v]})` : null;
      let m = words && sentence.match(new RegExp(String.raw`(?<![A-Za-zæøå])${words}(?![A-Za-zæøå])`, 'i'));
      if (!m) m = sentence.match(new RegExp(String.raw`(?<![A-Za-z])${v}(?![A-Za-z])`));
      return { v, i: m ? m.index : -1 };
    });
    if (at.some(x => x.i < 0) || new Set(at.map(x => x.i)).size !== at.length) return null;
    return at.sort((a, b) => a.i - b.i).map(x => x.v);
  }

  function inferErrFormula(low, varNames, s = low) {
    const has = k => varNames.includes(k);
    const stated = statedErrFormula(s, varNames);
    if (stated) return stated;
    const tSub = periodSubst(s, varNames);
    if (has('m') && has('a') && /\b(?:what|find|determine|calculate|compute|hvad|bestem|beregn)\b[^.?!]{0,60}\b(?:force|kraft\w*)\b/.test(low)) {
      return 'm * a';
    }
    if (has('L') && !has('g') && (has('T') || tSub) && /\b(?:pendul\w*|svingningstid)\b/.test(low)) {
      return has('T') ? '4 * pi^2 * L / T^2' : `4 * pi^2 * L / (${tSub})^2`;
    }
    if (has('L') && has('t') && has('t2') && /\b(?:average\s+velocity|average\s+speed|gennemsnitshastighed)\b/.test(low)) {
      return '0.5 * (L/t + L/t2)';
    }
    if (has('v0') && has('h') && has('g') && /\b(?:hit(?:s)?\s+the\s+ground|landing\s+time|thrown\s+vertically|at\s+what\s+time)\b/.test(low)) {
      return '(v0 + sqrt(v0^2 + 2*g*h)) / g';
    }
    if (has('v0') && has('a') && /\b(?:stopping\s+distance|stop|braking|bremselængde)\b/.test(low)) {
      return 'v0^2 / (2*a)';
    }
    if (has('h') && has('g') && !has('v0') && /\b(?:free\s*fall|dropped|fald|hit\s+the\s+ground)\b/.test(low)) {
      return 'sqrt(2*h / g)';
    }
    if (has('L') && has('g') && /\b(?:pendulum|svingningstid|period)\b/.test(low)) {
      return '2*pi*sqrt(L / g)';
    }
    if (has('V') && has('I') && /\b(?:resistance|modstand)\b/.test(low)) {
      return 'V / I';
    }
    if (has('m') && has('v') && /\b(?:kinetic\s+energy|kinetisk\s+energi)\b/.test(low)) {
      return '0.5 * m * v^2';
    }
    if (has('v') && has('r') && /\b(?:centripetal)\b/.test(low)) {
      return 'v^2 / r';
    }
    if (/\b(?:density|densitet|massefylde)\b/.test(low)) {
      if (has('m') && has('d') && has('h') && /\bcylinder\b/.test(low)) return '4 * m / (pi * d^2 * h)';
      if (has('m') && has('r') && has('h') && /\bcylinder\b/.test(low)) return 'm / (pi * r^2 * h)';
      if (has('m') && has('V')) return 'm / V';
    }
    return null;
  }

  function planUncertaintyPrefill(rawQuestion, card) {
    const s = prepStem(rawQuestion);
    const low = s.toLowerCase();
    const qs = extractQuantities(rawQuestion);
    // Collect all val ± unc quantities (with units first, then unitless fallback)
    const uncQs = qs.filter(q => q.siUnc !== null && q.siUnc > 0);
    if (!uncQs.length) {
      for (const uq of extractUnitlessUncs(s)) uncQs.push(uq);
    }

    if (card.key === 'errOut') {
      const used = new Set();
      const lines = [];
      const varNames = [];
      if (uncQs.length) {
        for (const q of uncQs) {
          const name = makeVarName(q, used);
          varNames.push(name);
          lines.push(`${name} = ${cleanNum(Math.abs(q.siVal))}, ${cleanNum(q.siUnc)}`);
        }
        // Also include exact (zero-uncertainty) explicit numeric givens from the stem (e.g. t = 2 s, t2 = 5 s)
        for (const q of qs) {
          if (q.siUnc !== null || q.implicit || q.isGravity) continue;
          const name = makeVarName(q, used);
          varNames.push(name);
          lines.push(`${name} = ${cleanNum(Math.abs(q.siVal))}, 0`);
        }
      } else {
        // Relative % uncertainties with named variables (e.g. "resistivity rho: 1%, length l: 2%, area A: 2%")
        const pctQs = qs.filter(q => q.dim === 'pct' && q.siVal > 0);
        if (pctQs.length >= 2) {
          const stated = latexFormulas(rawQuestion).find(t => formulaVars(t).length === pctQs.length);
          const named = stated && pctSymbols(rawQuestion, formulaVars(stated), pctQs.length);
          for (const [i, q] of pctQs.entries()) {
            const name = named ? named[i] : makeVarName(q, used);
            varNames.push(name);
            lines.push(`${name} = ?, ${cleanNum(q.siVal)}%`);
          }
        }
      }
      if (!lines.length) {
        return { key: card.key, fills: [], textFills: [], selects: [], clearIds: [], filledCount: 0, totalVars: 0, summary: '' };
      }
      const textFills = [{ id: 'errVars', label: 'Variables', value: lines.join('\n') }];
      const clearIds = [];
      const known = new Set([...varNames, 'g', 'G', 'eps0', 'mu0', 'kB', 'NA']);
      const stated = latexFormulas(rawQuestion).find(t => formulaVars(t).every(v => known.has(v)) && formulaVars(t).some(v => varNames.includes(v)));
      const expr = stated ? joinFormula(stated) : inferErrFormula(low, varNames, s);
      if (expr) textFills.push({ id: 'errExpr', label: 'Formula', value: expr });
      else clearIds.push('errExpr');
      // No formula: say so instead of solving a blank one into a syntax error
      const message = expr ? null : 'No formula was found in your question. Type it in the Formula box using the variable names above, then press Calculate.';
      const filledCount = varNames.length + (expr ? 1 : 0);
      const totalVars = varNames.length + 1; // vars + formula
      const summary = lines.join('; ') + (expr ? ` | f = ${expr}` : '');
      return { key: card.key, fills: [], textFills, selects: [], clearIds, filledCount, totalVars, summary, message };
    }

    if (card.key === 'cmpOut') {
      if (!uncQs.length) {
        return { key: card.key, fills: [], textFills: [], selects: [], clearIds: [], filledCount: 0, totalVars: 0, summary: '' };
      }
      const textFills = [];
      const selects = [];
      const q1 = uncQs[0];
      textFills.push({ id: 'cmpX', label: 'x_meas ± δx', value: `${cleanNum(q1.siVal)}, ${cleanNum(q1.siUnc)}` });
      if (uncQs.length >= 2) {
        const q2 = uncQs[1];
        textFills.push({ id: 'cmpY', label: 'y ± δy', value: `${cleanNum(q2.siVal)}, ${cleanNum(q2.siUnc)}` });
        selects.push({ id: 'cmpMode', value: 'two', label: 'Two Measurements' });
      } else {
        const refQ = qs.find(q => q.siUnc === null && !q.implicit && q.dim === q1.dim);
        if (refQ) {
          textFills.push({ id: 'cmpY', label: 'x_ref', value: cleanNum(refQ.siVal) });
          selects.push({ id: 'cmpMode', value: 'ref', label: 'Single vs Reference' });
        }
      }
      const summary = textFills.map(tf => `${tf.label} = ${tf.value}`).join(', ');
      return { key: card.key, fills: [], textFills, selects, clearIds: [], filledCount: textFills.length, totalVars: 2, summary };
    }
    return null;
  }

  // ---- Natural scales (dimScaleOut): named quantities -> base-variable aliases, asked scale -> target ----
  // Aliases are the solver's DIM_DICT keys; order follows the question.
  const SCALE_VARS = [
    [/\b(?:gravitational\s+acceleration|acceleration\s+(?:due\s+to|of)\s+gravity|tyngdeacceleration\w*)\b/, 'g'],
    [/\b(?:linear\s+drag\s+(?:coefficient|constant)|drag\s+coefficient\s+k(?:_?lin)?)\b/, 'k_lin'],
    [/\b(?:spring\s+constant|fjederkonstant\w*)\b/, 'k'],
    [/\b(?:speed\s+of\s+light)\b/, 'c'],
    [/\b(?:speed|velocity|fart|hastighed)\b/, 'v'],
    [/\b(?:acceleration)\b/, 'a'],
    [/\b(?:mass|masse)\b/, 'm'],
    [/\b(?:length|height|radius|distance|længde|laengde|højde|hoejde)\b/, 'l'],
    [/\b(?:density|densitet)\b/, 'rho'],
    [/\b(?:viscosity|viskositet)\b/, 'eta'],
    [/\b(?:angular\s+(?:frequency|velocity|speed)|vinkelhastighed)\b/, 'omega'],
    [/\b(?:frequency|frekvens)\b/, 'f'],
    [/\b(?:gravitational\s+constant)\b/, 'G'],
    [/\b(?:permeability|mu_?0)\b/, 'mu0'],
    [/\b(?:permittivity|eps(?:ilon)?_?0)\b/, 'eps0'],
    [/\b(?:current|strøm)\b/, 'I'],
    [/\b(?:charge|ladning)\b/, 'q'],
    [/\b(?:force|kraft)\b/, 'F'],
    [/\b(?:energy|energi)\b/, 'E_en'],
    [/\b(?:power|effekt)\b/, 'P'],
    [/\b(?:pressure|tryk)\b/, 'p'],
    [/\b(?:magnetic\s+field|magnetfelt)\b/, 'B'],
  ];
  const SCALE_TARGETS = [
    [/\btime\b|\btids?\b|\btidsskala\b/, '0,0,1,0', 'Time [T]'], [/\blength\b|\blængde\w*|\blaengde\w*/, '0,1,0,0', 'Length [L]'],
    [/\bmass\b|\bmasse\b/, '1,0,0,0', 'Mass [M]'], [/\b(?:speed|velocity)\b/, '0,1,-1,0', 'Velocity [L·T⁻¹]'],
    [/\bforce\b/, '1,1,-2,0', 'Force [M·L·T⁻²]'], [/\benergy\b/, '1,2,-2,0', 'Energy [M·L²·T⁻²]'],
    [/\bmagnetic\s+field\b/, '1,0,-2,-1', 'Magnetic Field [M·T⁻²·I⁻¹]'], [/\bcurrent\b/, '0,0,0,1', 'Current [I]'],
  ];
  function planNaturalScalePrefill(rawQuestion, card) {
    const empty = { key: card.key, fills: [], textFills: [], selects: [], clearIds: [], filledCount: 0, totalVars: 2, summary: '' };
    const low = prepStem(rawQuestion).toLowerCase();
    // The asked scale: "natural time and length scales", "natural scale for time", "a time scale"
    const askM = low.match(/\b(?:natural|characteristic|naturlige?|karakteristiske?)\s+((?:[a-zæø]+\s*(?:,|and|or|og|eller)?\s*){1,4})scales?\b/) ||
      low.match(/\b((?:[a-zæø]+\s*(?:,|and|or|og|eller)?\s*){1,3})scales?\b/) || low.match(/\bscales?\s+(?:for|of)\s+((?:[a-zæø]+\s*(?:,|and|or|og|eller)?\s*){1,4})/);
    const askText = askM ? askM[1] : '';
    // Variables are named in the setup; the ask sentence's dimension words must not become variables
    const setup = askM ? low.slice(0, askM.index) : low;
    const hits = [];
    for (const [re, alias] of SCALE_VARS) {
      const g = new RegExp(re.source, 'g');
      let m;
      while ((m = g.exec(setup)) !== null) {
        if (hits.some(h => m.index < h.end && m.index + m[0].length > h.start)) continue;
        hits.push({ alias, start: m.index, end: m.index + m[0].length });
      }
    }
    // Bare symbols for the two unambiguous ones: "g = 9.82", ", v," (m / l would also match units)
    for (const m of setup.matchAll(/(?:^|[\s(,;])([gv])\s*(?:=|≈|,|\)|\s+(?:and|og)\b)/g)) {
      const at = m.index + m[0].indexOf(m[1]);
      if (!hits.some(h => h.alias === m[1])) hits.push({ alias: m[1], start: at, end: at + 1 });
    }
    const aliases = [...new Set(hits.sort((a, b) => a.start - b.start).map(h => h.alias))];
    if (aliases.length < 2 || aliases.length > 4) return empty;
    const textFills = [{ id: 'dimBases', label: 'Base vars', value: aliases.join(', ') }];
    const selects = [];
    const tgt = SCALE_TARGETS.find(([re]) => re.test(askText));
    if (tgt) selects.push({ id: 'dimTarget', value: tgt[1], label: tgt[2] });
    const summary = `bases = ${aliases.join(', ')}` + (tgt ? `, target = ${tgt[2]}` : '');
    return { key: card.key, fills: [], textFills, selects, clearIds: [], filledCount: 1 + (tgt ? 1 : 0), totalVars: 2, summary };
  }

  // ---- Physical pendulum (ppOut): shape -> I and d, so a ruler is not a 1 m simple pendulum ----
  // Rod/ruler pivoted at one end: I = mL²/3, d = L/2. Bob on a string: I = mL², d = L.
  // Mass cancels in T, so m = 1 kg when none is given. Returns null (generic path) when the period is given.
  function planPhysPendPrefill(rawQuestion, card) {
    const low = prepStem(rawQuestion).toLowerCase();
    const rawLow = String(rawQuestion || '').toLowerCase();
    const rod = /\b(?:ruler|rod|stick|met(?:er|re)\s*stick|bar|beam|lineal\w*|stang\w*|stok\w*)\b/.test(low) &&
      (/\b(?:(?:at|about|around|through|from)\s+(?:one|its|the|an?)\s+(?:end|endpoint)|one\s+end|(?:i|om)\s+(?:den\s+)?ene\s+ende)\b/.test(low) ||
       /3\s*g\s*\}?\s*(?:\/|\{)\s*\(?\s*2\s*l|2\s*l\s*\n\s*3\s*g/.test(rawLow));
    const simple = !rod && (/\b(?:simple\s+pendulum|matematisk\s+pendul\w*|(?:pendulum\s+)?bob|point\s+mass)\b/.test(low) ||
      (/\bpendul\w*/.test(low) && /\b(?:string|thread|cord|snor\w*|tråd\w*)\b/.test(low)));
    if (!rod && !simple) return null;
    const qs = extractQuantities(rawQuestion).filter(q => !q.isGravity);
    if (qs.some(q => q.dim === 'time')) return null;
    const lens = qs.filter(q => q.dim === 'pos');
    if (lens.length !== 1) return null;
    const L = lens[0].siVal;
    if (!(L > 0)) return null;
    const massQ = qs.find(q => q.dim === 'mass');
    const m = massQ ? massQ.siVal : 1;
    const angQ = qs.find(q => q.dim === 'angle');
    const ang = angQ ? (angQ.rawUnit === 'rad' ? angQ.rawVal * 180 / Math.PI : angQ.siVal) : null;
    const num = x => String(+x.toPrecision(10));
    const I = rod ? m * L * L / 3 : m * L * L, d = rod ? L / 2 : L;
    const how = rod ? 'rod about end' : 'point bob';
    const F = (id, label, v, unit, dim, rawText, note, implicit) =>
      ({ id, label, value: num(v), numValue: +num(v), unit, unitSelectId: null, unitSelectVal: null, dim, rawText, implicit, note, isOptExtra: id === 'ppAng' });
    const fills = [
      F('ppI', 'I', I, 'kg·m²', 'moi', rod ? 'mL²/3' : 'mL²', how, true),
      F('ppM', 'm', m, 'kg', 'mass', massQ ? massQ.rawText : 'm = 1 kg (cancels)', massQ ? '' : 'cancels in T', !massQ),
      F('ppD', 'd', d, 'm', 'pos', rod ? 'L/2' : 'L', how, true),
    ];
    if (ang != null && ang > 0 && ang < 180) fills.push(F('ppAng', 'θ0', ang, '°', 'angle', angQ.rawText, '', false));
    const clearIds = ['ppT'].concat(ang != null ? [] : ['ppAng']);
    const gravity = extractGravity(rawQuestion);
    const parts = [rod ? `rod pivoted at end (L = ${num(L)} m): I = mL²/3 = ${num(I)} kg·m², d = L/2 = ${num(d)} m`
      : `simple pendulum (L = ${num(L)} m): I = mL² = ${num(I)} kg·m², d = L = ${num(d)} m`,
      massQ ? `m = ${num(m)} kg` : 'm = 1 kg (cancels)'];
    if (ang != null) parts.push(`θ0 = ${num(ang)}°`);
    if (gravity != null) parts.push(`g = ${gravity} m/s²`);
    return { key: card.key, fills, textFills: [], selects: [], checks: [], clearIds, filledCount: fills.length, totalVars: 5,
      summary: parts.join(', '), gravity, followUp: false };
  }

  // ---- Heating curve (hcOut): the curve is a figure. Fill only what the text states: corner points written
  // as "A (0 min, 0 K)" (figure descriptions), the time unit, and the phase at t = 0. Otherwise keep the card.
  function planHeatCurvePrefill(rawQuestion, card) {
    const raw = String(rawQuestion || '').replace(/[​-‍⁠﻿]/g, '');
    const pts = [], seen = new Set();
    let tu = null;
    const re = /\b([A-H])\s*\$?\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*(?:\\text\s*\{\s*)?(min|s|h)?\s*\}?\s*,\s*(-?\d+(?:[.,]\d+)?)/g;
    for (const m of raw.matchAll(re)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      pts.push(`${m[1]} ${m[2].replace(',', '.')} ${m[4].replace(',', '.')}`);
      if (m[3] && !tu) tu = m[3];
    }
    if (!tu) { const u = raw.match(/\bt\s*(?:=\s*0\s*)?\$?\s*(?:\\text\s*\{\s*)?\(?\s*(min|s|h)\b/); if (u) tu = u[1]; }
    const low = raw.toLowerCase();
    const sent = (low.match(/[^.?!\n]*\b(?:t\s*=\s*0|initial(?:ly)?|at the start|begin|starts?|begyndelse|starten)\b[^.?!\n]*/) || [''])[0];
    const start = /\b(?:solid|fast)\b/.test(sent) ? 'solid' : /\b(?:liquid|væske|vaeske|flydende)\b/.test(sent) ? 'liquid' : /\b(?:gas|vapou?r|steam|damp)\b/.test(sent) ? 'gas' : null;
    const textFills = pts.length >= 3 ? [{ id: 'hcPts', label: 'Points', value: pts.join('; ') }] : [];
    const selects = [];
    if (start) selects.push({ id: 'hcStart', value: start, label: start[0].toUpperCase() + start.slice(1) });
    if (tu) selects.push({ id: 'hcTu', value: { s: '1', min: '60', h: '3600' }[tu], label: tu });
    const parts = [];
    if (textFills.length) parts.push(`points ${pts.join('; ')}`);
    if (start) parts.push(`phase at t = 0: ${start}`);
    if (tu) parts.push(`t in ${tu}`);
    return { key: card.key, fills: [], textFills, selects, clearIds: [], filledCount: textFills.length + selects.length, totalVars: 3, summary: parts.join(', ') };
  }

  // ---- Stage 3: Plan prefill for (question, card) — pure, deterministic, Node-testable ----
  function basePlan(rawQuestion, card) {
    if (!card) {
      return { key: null, fills: [], textFills: [], selects: [], clearIds: [], filledCount: 0, totalVars: 0, summary: '' };
    }
    if (card.key === 'hcOut') {
      return planHeatCurvePrefill(rawQuestion, card);
    }
    if (card.key === 'statOut') return planStatPrefill(rawQuestion, card);
    if (card.key === 'fitOut') return planFitPrefill(rawQuestion, card);
    // Two accelerations in turn: one interval would answer for the first phase only
    if (card.key === 'suvOut' && /acceleration\w*[\s\S]{0,80}\b(?:then|derefter|thereafter|afterwards)\b[\s\S]{0,60}acceleration/i.test(prepStem(rawQuestion))) {
      return { ...emptyPlan(card), message: 'The question has two accelerations in turn, and this card handles one. Use the Piecewise Graph Integrator with a(t) points, or solve one phase at a time.' };
    }
    if (card.key === 'meetOut') {
      const ff = planFreeFallMeet(rawQuestion, card);
      if (ff) return ff;
    }
    if (card.key === 'errOut' || card.key === 'cmpOut') {
      return planUncertaintyPrefill(rawQuestion, card);
    }
    if (card.key === 'dimScaleOut') {
      return planNaturalScalePrefill(rawQuestion, card);
    }
    if (card.key === 'ppOut') {
      const pp = planPhysPendPrefill(rawQuestion, card);
      if (pp) return pp;
    }
    if (!Array.isArray(card.fields) || !card.fields.length) {
      return { key: card.key, fills: [], textFills: [], selects: [], clearIds: [], filledCount: 0, totalVars: 0, summary: '' };
    }

    // Filter out g = 9.82 ± 0.01 m/s² on non-uncertainty cards so g never leaks into acceleration fields!
    // Values listed in a figure description (axis ticks, impact points) are not the throw's data
    const isProj = card.key === 'projOut' || card.key === 'projFamOut';
    const qText = isProj ? stripDiagrams(rawQuestion) : rawQuestion;
    const lists = isProj ? findLists(prepStem(qText)).filter(l => l.dim === 'vel' || l.dim === 'angle') : [];
    const listed = new Set(lists.map(l => l.dim));
    const quantities = extractQuantities(qText).filter(q => !q.isGravity && !listed.has(q.dim));
    const gravity = extractGravity(rawQuestion);
    // Follow-up questions ("the same gas…", "in the previous question") build on values already in the card
    const followUp = /(?:^|[.?!:]\s+)(?:the\s+)?same\s+\w+|\b(?:the\s+)?same\s+(?:gas|setup|situation|system|throw|ball|car|block|bob|yo-?yo|potential|engine|circuit|wire|spring|container|tank)\b|\bprevious\s+(?:question|part)\b|\bas\s+(?:before|above)\b|(?:^|[.?!]\s+)(?:den|det|de)\s+samme\b|\bforrige\b/i.test(rawQuestion);
    const classified = card.fields.map(classifyField).filter(Boolean);
    const { selects, revealedIds, hiddenIds } = planSelects(rawQuestion, classified, quantities);

    const engUnitSel = selects.find(s => s.id === 'engUnit');
    const engUnitCode = engUnitSel ? engUnitSel.value.toLowerCase() : null;
    const pulTypeSel = selects.find(s => s.id === 'pulType');
    const enVuSel = selects.find(s => s.id === 'enVu');
    const farModeSel = selects.find(s => s.id === 'farMode');
    const mfModeSel = selects.find(s => s.id === 'mfMode');
    const emSrcSel = selects.find(s => s.id === 'emSrc');

    // Eligible numeric fields (visible and not hidden by a planned select, or revealed by one)
    const numFields = classified.filter(f => f.isNumeric && !hiddenIds.has(f.id) && (!f.hidden || revealedIds.has(f.id)));

    // Dynamic field-dim remapping driven by planned mode selects
    const entIso = card.key === 'entOut' && selects.some(x => x.id === 'entMode' && x.value === 'iso');
    for (const f of numFields) {
      // With the area given, a rod length must not land in the circle-diameter box
      if (card.key === 'htOut' && f.id === 'htDiam') f.needsDiameter = quantities.some(q => q.dim === 'area');
      // Isothermal reservoir: the first box is the heat Q into the gas
      if (entIso && f.id === 'entA') { f.dim = 'energy'; f.targetUnit = 'j'; f.label = 'Q_sys'; f.symbols = new Set(); f.rawSymbols = new Set(); }
      // Level-ground pull and the height of the higher end are routed to their own field (refineQuantities)
      if (card.key === 'incOut' && f.id === 'incPhi') { f.dim = 'phi'; f.targetUnit = 'deg'; }
      if (card.key === 'enOut' && (f.id === 'enY1' || f.id === 'enY2') && /\b(?:up|uphill|down|downhill|below|lower|op)\b/i.test(rawQuestion)) f.altDim = f.id === 'enY1' ? 'y1' : 'y2';
      if (card.key === 'pulOut' && f.id === 'pulMu') {
        if (!pulTypeSel || pulTypeSel.value !== 'elevator') { f.dim = 'mu'; f.targetUnit = ''; }
      }
      if (card.key === 'enOut' && (f.id === 'enV1' || f.id === 'enV2') && enVuSel && enVuSel.value === 'kmh') {
        f.targetUnit = 'km/h';
      }
      if (card.key === 'engOut' && engUnitCode && (f.id === 'engQh' || f.id === 'engQc' || f.id === 'engW')) {
        if (/^(?:w|kw|mw)$/.test(engUnitCode)) { f.dim = 'power'; f.targetUnit = engUnitCode; }
        else if (/^(?:j|kj|mj)$/.test(engUnitCode)) { f.dim = 'energy'; f.targetUnit = engUnitCode; }
      }
      if (card.key === 'emOut' && f.id === 'emField') {
        if (!emSrcSel || emSrcSel.value !== 'direct') { f.dim = 'sigma'; f.targetUnit = 'uc/m2'; }
        else { f.dim = 'efield'; f.targetUnit = 'v/m'; }
      }
      if (card.key === 'farOut' && farModeSel) {
        if (farModeSel.value === 'rail' && f.id === 'farV') { f.dim = 'vel'; f.targetUnit = 'm/s'; f.label = 'Speed v'; }
        else if (farModeSel.value === 'rail' && f.id === 'farB') { f.dim = 'bfield'; f.targetUnit = 't_bfield'; f.label = 'Field B'; }
        else if (farModeSel.value === 'dbdt' && f.id === 'farB') { f.dim = 'dbdt'; f.targetUnit = 't/s'; }
        else if ((farModeSel.value === 'dbdt' || farModeSel.value === 'sin' || farModeSel.value === 'ac') && f.id === 'farL') { f.dim = 'area'; f.targetUnit = 'm2'; }
      }
      if (card.key === 'mfOut' && mfModeSel) {
        if (mfModeSel.value === 'wire') {
          if (f.id === 'mfA') { f.dim = 'current'; f.targetUnit = 'a'; }
          else if (f.id === 'mfB') { f.dim = 'pos'; f.targetUnit = 'm'; }
        } else if (mfModeSel.value === 'dipole') {
          if (f.id === 'mfA') { f.dim = 'current'; f.targetUnit = 'a'; }
          else if (f.id === 'mfB') { f.dim = 'area'; f.targetUnit = 'm2'; }
          else if (f.id === 'mfExtra') { f.dim = 'count'; f.targetUnit = ''; }
        }
      }
    }
    const fillableFields = numFields.filter(f => f.dim !== null);

    // Special physics ordering: T_H > T_C when a card has both hot & cold temp fields and 2+ unlabelled temps
    const hasHotField = fillableFields.some(f => f.dim === 'temp' && f.roles.has('hot'));
    const hasColdField = fillableFields.some(f => f.dim === 'temp' && f.roles.has('cold'));
    let workQs = quantities.map(q => ({ ...q, roles: new Set(q.roles) }));
    workQs = refineQuantities(card.key, rawQuestion, workQs);
    // The hidden force angle is revealed only when the text gave one
    if (card.key === 'incOut' && workQs.some(q => q.dim === 'phi')) {
      const phiF = classified.find(f => f.id === 'incPhi');
      if (phiF) {
        phiF.dim = 'phi'; phiF.targetUnit = 'deg';
        if (!fillableFields.includes(phiF)) fillableFields.push(phiF);
        if (!numFields.includes(phiF)) numFields.push(phiF);
        revealedIds.add('incPhi');
        const i = selects.findIndex(x => x.id === 'incFMode');
        if (i >= 0) selects.splice(i, 1);
        selects.push({ id: 'incFMode', value: 'custom', label: 'Custom angle φ' });
      }
    }
    if (card.key === 'enOut') {
      for (const f of fillableFields) if (f.altDim && workQs.some(q => q.dim === 'y1' || q.dim === 'y2')) { f.dim = f.altDim; f.targetUnit = 'm'; }
    }
    // Entropy: heat leaving the gas (compression at constant T) is negative; with no clear sign, leave Q blank
    if (entIso) {
      const low = prepStem(rawQuestion).toLowerCase();
      const out = /\b(?:compress\w*|push\w*\s+(?:\w+\s+){0,3}?in\b|work\b[^.?!]{0,30}\bdone\s+on|(?:gives?|given)\s+off|releases?d?|rejects?|removed|sammentryk\w*|sammenpres\w*|afgiv\w*)\b/.test(low);
      const into = /\b(?:expan\w*|absorbs?|absorbed|takes?\s+in|added\s+to|flows?\s+(?:\w+\s+)?into|work\b[^.?!]{0,30}\bdone\s+by|udvid\w*|optag\w*|tilfør\w*)\b/.test(low);
      for (let i = workQs.length - 1; i >= 0; i--) {
        if (workQs[i].dim !== 'energy') continue;
        if (out === into) workQs.splice(i, 1);
        else workQs[i].siVal = (out ? -1 : 1) * Math.abs(workQs[i].siVal);
      }
    }
    // RC circuits: the source emf / V0 is the initial voltage; only a voltage after until/reach/drop/før/indtil is a target V_C
    if (card.key === 'ohmOut' && selects.some(sl => sl.id === 'ohmMode' && sl.value !== 'dc')) {
      const st = prepStem(rawQuestion).toLowerCase();
      for (const q of workQs) {
        if (q.dim !== 'voltage') continue;
        const before = st.slice(Math.max(0, q.pos - 40), q.pos);
        const isTarget = q.symbol === 'vc' || /\b(?:until|before|reach(?:es|ed)?|drop(?:s|ped)?|fall(?:s|en)?|fell|decay(?:s|ed)?|indtil|før|når|nået|faldet|falder)\b[^.?]*$/.test(before);
        q.roles = new Set([isTarget ? 'final' : 'initial']);
      }
    }
    // E-field plates: tell the plate gap (-> H) from the plate length / horizontal distance (-> L)
    if (card.key === 'emOut') {
      const st = prepStem(rawQuestion).toLowerCase();
      for (const q of workQs) {
        if (q.dim !== 'pos' || q.implicit) continue;
        const end = q.pos + q.rawText.length;
        const before = st.slice(Math.max(0, q.pos - 40), q.pos), after = st.slice(end, end + 24);
        const gap = /\b(?:separat\w*|gap|spacing|between\s+(?:the\s+)?plates|afstand(?:en)?\s+mellem|mellem\s+pladerne|pladeafstand\w*)\b/.test(before) || /^\s*(?:apart|fra\s+hinanden)\b/.test(after);
        const len = /\b(?:long|length|horizontal(?:ly)?\s+(?:distance|afstand)|vandret\s+afstand|længde\w*|travels?|after\s+(?:travelling|traveling|moving))\b[^.]{0,12}$/.test(before) || /^\s*(?:long|lange?)\b/.test(after);
        if (gap && !len) q.roles = new Set(['height']);
        else if (len && !gap) q.roles = new Set(['length']);
      }
    }
    if (hasHotField && hasColdField) {
      const temps = workQs.filter(q => q.dim === 'temp' && !q.roles.has('hot') && !q.roles.has('cold') && !q.roles.has('delta'));
      if (temps.length >= 2) {
        const sorted = [...temps].sort((a, b) => b.siVal - a.siVal);
        sorted[0].roles.add('hot');
        sorted[sorted.length - 1].roles.add('cold');
      }
    }

    // ΔT-only cards ("heated from 20 °C to 120 °C"): turn the two absolute temperatures into one ΔT
    const tempFields = fillableFields.filter(f => f.dim === 'temp');
    if (tempFields.length && tempFields.every(f => f.roles.has('delta')) && !workQs.some(q => q.dim === 'temp' && q.roles.has('delta'))) {
      const abs = workQs.filter(q => q.dim === 'temp');
      if (abs.length === 2) {
        const ini = abs.find(q => q.roles.has('initial')) || abs[0];
        const fin = abs.find(q => q !== ini);
        const dT = fin.siVal - ini.siVal;
        for (const q of abs) workQs.splice(workQs.indexOf(q), 1);
        workQs.push({ dim: 'temp', siVal: dT, rawVal: dT, rawUnit: 'k', tempC: null, unc: null, rawSymbol: 'ΔT', symbol: 'δt',
          roles: new Set(['delta']), implicit: false, pos: ini.pos, rawText: `${ini.rawText} → ${fin.rawText}` });
        workQs.sort((a, b) => a.pos - b.pos);
      }
    }

    // Track per-dim appearance index for quantities and fields
    const qDimIdx = new Map(), fDimIdx = new Map();
    const qIdxArr = workQs.map(q => {
      const i = qDimIdx.get(q.dim) || 0;
      qDimIdx.set(q.dim, i + 1);
      return i;
    });
    const fIdxArr = fillableFields.map(f => {
      const i = fDimIdx.get(f.dim) || 0;
      fDimIdx.set(f.dim, i + 1);
      return i;
    });

    // Build all valid candidate pairs and greedily pick highest-scoring 1-to-1 matches
    const pairs = [];
    for (let qi = 0; qi < workQs.length; qi++) {
      for (let fi = 0; fi < fillableFields.length; fi++) {
        const res = pairScore(workQs[qi], fillableFields[fi], qIdxArr[qi], fIdxArr[fi]);
        if (res) pairs.push({ qi, fi, ...res });
      }
    }
    pairs.sort((a, b) => b.score - a.score || a.fi - b.fi || a.qi - b.qi);

    // Check if temperature unit is °C: only when a planned *Tu select is 'C', OR a shared companion *Tu
    // select exists AND all absolute temps are °C (if any temp is K, keep K so mixed K+°C converts consistently!).
    let tempUnitIsC = selects.some(s => s.value === 'C' && /Tu$/i.test(s.id));
    if (!tempUnitIsC) {
      const hasSharedTu = fillableFields.some(f => f.unitSelectId && /Tu$/i.test(f.unitSelectId));
      const absTemps = workQs.filter(q => q.dim === 'temp' && !q.roles.has('delta'));
      if (hasSharedTu && absTemps.length && absTemps.every(q => q.rawUnit === 'degc')) {
        tempUnitIsC = true;
      }
    }

    const usedQ = new Set(), usedF = new Set();
    const fills = [];
    for (const p of pairs) {
      if (usedQ.has(p.qi) || usedF.has(p.fi)) continue;
      usedQ.add(p.qi);
      usedF.add(p.fi);

      const q = workQs[p.qi];
      const f = fillableFields[p.fi];
      let val = q.siVal * p.scaleFactor;
      if (q.dim === 'vol' && f.id === 'calM') val = q.siVal * 1000; // water: 1 m³ = 1000 kg (1 L = 1 kg)
      if (q.dim === 'rpm' && f.dim === 'angvel') val = q.siVal * 2 * Math.PI / 60;
      else if (q.dim === 'angvel' && f.dim === 'rpm') val = q.siVal * 60 / (2 * Math.PI);

      let unitSelectId = null, unitSelectVal = null, displayUnit = f.targetUnit;
      // Special companion select for engKp (engMetricType: kp | kr | e | epct)
      if (f.id === 'engKp' && f.unitSelectId === 'engMetricType') {
        const lowQ = prepStem(rawQuestion).toLowerCase();
        if (q.dim === 'pct' && q.roles.has('eff_pct')) {
          unitSelectId = 'engMetricType'; unitSelectVal = 'epct'; displayUnit = '%';
          selects.push({ id: 'engMetricType', value: 'epct', label: 'Engine e (%)' });
        } else if (q.roles.has('eff_frac')) {
          unitSelectId = 'engMetricType'; unitSelectVal = 'e'; displayUnit = '';
          selects.push({ id: 'engMetricType', value: 'e', label: 'Engine e (0-1)' });
        } else if (copKind(q, lowQ)) {
          const kind = copKind(q, lowQ);
          unitSelectId = 'engMetricType'; unitSelectVal = kind; displayUnit = '';
          if (!selects.some(x => x.id === 'engMetricType')) selects.push({ id: 'engMetricType', value: kind, label: kind === 'kp' ? 'Heat Pump K_P' : 'Fridge K_R' });
        }
      }

      // Prefer selecting a matching companion unit <select> option when available
      if (!unitSelectVal && f.unitSelectId && f.unitOptions.length && p.scaleFactor === 1) {
        const matchOpt = f.unitOptions.find(o => o.parsed && o.parsed.unitCode === q.rawUnit);
        if (matchOpt) {
          unitSelectId = f.unitSelectId;
          unitSelectVal = matchOpt.value;
          val = q.rawVal;
          displayUnit = matchOpt.label;
        }
      }

      // Otherwise convert SI -> field's target unit (and reset companion unitSelectId to match tgtCode
      // so stale non-SI HTML defaults like igPu=atm or gcQu=kJ never mis-scale the converted value!)
      if (!unitSelectVal) {
        const tgtCode = (f.dim === 'temp' && tempUnitIsC && !f.roles.has('delta')) ? 'degc' : f.targetUnit;
        if (f.unitSelectId && f.unitOptions.length) {
          const baseOpt = f.unitOptions.find(o => o.parsed && o.parsed.unitCode === tgtCode);
          if (baseOpt) { unitSelectId = f.unitSelectId; unitSelectVal = baseOpt.value; }
        }
        if (f.dim === 'temp' && (f.roles.has('delta') || q.roles.has('delta'))) {
          // Temperature difference ΔT is identical in K and °C (never subtract/add 273.15)
          displayUnit = PRETTY_UNIT[tgtCode] || 'K';
        } else {
          const conv = FROM_SI[tgtCode] || (v => v);
          val = conv(val);
          displayUnit = PRETTY_UNIT[tgtCode] !== undefined ? PRETTY_UNIT[tgtCode] : tgtCode;
        }
      }

      if (f.absOnly) val = Math.abs(val);
      // 1D Collision speeds are unsigned magnitudes paired with direction selects colV1d / colV2d (+1 / -1)
      if (card.key === 'colOut' && (f.id === 'colV1' || f.id === 'colV2')) {
        selects.push({ id: f.id + 'd', value: val < 0 ? '-1' : '1', label: val < 0 ? '← Left' : '→ Right' });
        val = Math.abs(val);
      }

      const valStr = cleanNum(val);
      fills.push({
        id: f.id,
        label: f.label,
        value: valStr,
        numValue: Number(valStr),
        unit: f.dim === 'y1' || f.dim === 'y2' ? 'm' : f.dim === 'phi' ? '°' : displayUnit,
        unitSelectId,
        unitSelectVal,
        dim: f.dim,
        rawText: q.rawText,
        implicit: q.implicit,
        note: p.convNote,
        isOptExtra: f.isOptExtra,
        sameUnit: f.sameUnit,
        q,
      });
    }

    // RC: "charged to 90 % of the emf" -> target V_C = 0.90 ε
    if (card.key === 'ohmOut' && selects.some(sl => sl.id === 'ohmMode' && sl.value !== 'dc')) {
      // A lone voltage ("charged to 12 V") is the emf / V0, never a target without a source
      const vcOnly = fills.find(x => x.id === 'ohmVc');
      if (vcOnly && !fills.some(x => x.id === 'ohmV')) { vcOnly.id = 'ohmV'; vcOnly.label = 'Voltage V'; vcOnly.isOptExtra = false; }
      const vFill = fills.find(x => x.id === 'ohmV');
      const pQ = quantities.find(q => q.dim === 'pct' && q.siVal > 0 && q.siVal < 100);
      if (vFill && pQ && !fills.some(x => x.id === 'ohmVc')) {
        const valStr = cleanNum(vFill.numValue * pQ.siVal / 100);
        fills.push({ id: 'ohmVc', label: 'Target V_C', value: valStr, numValue: Number(valStr), unit: 'V', unitSelectId: null, unitSelectVal: null, dim: 'voltage', rawText: pQ.rawText, implicit: false, note: `${cleanNum(pQ.siVal)} % of V`, isOptExtra: true });
      }
    }

    // Hinged beam: replace the generic pairing with the sentence-by-object assignment
    if (card.key === 'eqOut' && selects.some(sl => sl.id === 'eqMode' && sl.value === 'hinge')) {
      const hb = planHingeBeam(rawQuestion, quantities);
      const MAP = [['L', 'eqL', 'Length L', 'm', 'pos'], ['mb', 'eqMb', 'Beam mass', 'kg', 'mass'], ['d', 'eqHd', 'Cable at d', 'm', 'pos'],
        ['th', 'eqHth', 'Cable angle θ', '°', 'angle'], ['m', 'eqHm', 'Load mass', 'kg', 'mass'], ['x', 'eqHx', 'Load at x', 'm', 'pos'], ['beta', 'eqHb', 'Beam angle β', '°', 'angle']];
      const ids = new Set(MAP.map(r => r[1]));
      for (let i = fills.length - 1; i >= 0; i--) if (ids.has(fills[i].id)) fills.splice(i, 1);
      for (const [key, id, label, unit, dim] of MAP) {
        if (!hb[key]) continue;
        const valStr = cleanNum(hb[key].val);
        fills.push({ id, label, value: valStr, numValue: Number(valStr), unit, unitSelectId: null, unitSelectVal: null, dim, rawText: hb[key].rawText, implicit: !!hb[key].note && !hb[key].rawText, note: hb[key].note, isOptExtra: id === 'eqHd' || id === 'eqHb' });
      }
    }

    // Combined gas law with a held-constant state variable the question never numbers: p1/V1/T1 = p2/V2/T2
    // only needs the ratio, so fill both sides with the same placeholder instead of leaving two blanks.
    if (card.key === 'cgOut') {
      const lowQ = prepStem(rawQuestion).toLowerCase();
      const have = new Set(fills.map(x => x.id));
      const pairs = [
        [/\b(?:rigid|sealed|closed\s+(?:rigid\s+)?(?:tank|container|vessel|cylinder)|constant\s+volume|isochoric|fixed\s+volume)\b/, 'vol', 'cgV1', 'cgV2', '1', 'V₁ = V₂ (constant volume)'],
        [/\b(?:constant\s+pressure|isobaric|free(?:ly)?\s+moving\s+piston)\b/, 'press', 'cgP1', 'cgP2', '1', 'p₁ = p₂ (constant pressure)'],
        [/\b(?:constant\s+temperature|isothermal(?:ly)?)\b/, 'temp', 'cgT1', 'cgT2', '300', 'T₁ = T₂ (constant temperature)'],
      ];
      for (const [re, dim, a, b, v, why] of pairs) {
        if (!re.test(lowQ) || quantities.some(q => q.dim === dim) || have.has(a) || have.has(b)) continue;
        for (const id of [a, b]) fills.push({ id, label: id.replace('cg', ''), value: v, numValue: Number(v), unit: '', unitSelectId: null, unitSelectVal: null, dim, rawText: why, implicit: true, note: '', isOptExtra: false });
      }
    }

    // Fields that share a sibling's temperature unit select ("same unit as T1") follow its chosen unit
    const tempSel = fills.find(fl => fl.dim === 'temp' && fl.unitSelectId && fl.unitSelectVal !== null);
    for (const fl of fills) {
      if (!fl.sameUnit || !fl.q || fl.q.roles.has('delta')) continue;
      const toC = tempSel ? /°?c$/i.test(String(tempSel.unit)) : tempUnitIsC;
      const v = toC ? fl.q.siVal - 273.15 : fl.q.siVal;
      fl.value = cleanNum(v); fl.numValue = Number(fl.value); fl.unit = toC ? '°C' : 'K';
    }
    for (const fl of fills) { delete fl.q; delete fl.sameUnit; }

    // Calorimetry smart defaults: heater (not freezer/fridge/COP) -> COP = 1; boil -> T_final = 100 °C; freeze -> T_final = 0 °C
    if (card.key === 'calOut' && fills.length > 0) {
      const filledIdSet = new Set(fills.map(x => x.id));
      const calPhaseSel = selects.find(s => s.id === 'calPhase');
      if (!filledIdSet.has('calCop') && !/\b(?:freezer|fridge|refrigerator|heat\s+pump|cop|k_?[rp]|fryser|køleskab|varmepumpe)\b/i.test(rawQuestion)) {
        fills.push({ id: 'calCop', label: 'COP / K_R', value: '1', numValue: 1, unit: '', unitSelectId: null, unitSelectVal: null, dim: 'cop', rawText: 'heater (COP=1)', implicit: true, note: '', isOptExtra: false });
      }
      // A Danish + English paste states the start temperature twice; heating to the start value is no process
      const t1 = fills.find(x => x.id === 'calT1'), t2 = fills.findIndex(x => x.id === 'calT2');
      if (calPhaseSel && t1 && t2 >= 0 && fills[t2].numValue === t1.numValue) { fills.splice(t2, 1); filledIdSet.delete('calT2'); }
      if (!filledIdSet.has('calT2') && calPhaseSel) {
        if (calPhaseSel.value === 'boil' || calPhaseSel.label === 'Heat to 100 °C') fills.push({ id: 'calT2', label: 'T_final', value: '100', numValue: 100, unit: '°C', unitSelectId: null, unitSelectVal: null, dim: 'temp', rawText: 'boil (100 °C)', implicit: true, note: '', isOptExtra: false });
        else if (calPhaseSel.value === 'freeze') fills.push({ id: 'calT2', label: 'T_final', value: '0', numValue: 0, unit: '°C', unitSelectId: null, unitSelectVal: null, dim: 'temp', rawText: 'freeze (0 °C)', implicit: true, note: '', isOptExtra: false });
      }
    }

    // Rolling down incline: convert slope distance d to vertical drop height h = d * sin(theta)
    if (card.key === 'rollOut') {
      const hFill = fills.find(x => x.id === 'rollH');
      const angFill = fills.find(x => x.id === 'rollAng');
      if (hFill && angFill && angFill.numValue > 0 && angFill.numValue < 90) {
        const srcQ = workQs.find(q => q.rawText === hFill.rawText);
        if (srcQ && (srcQ.roles.has('distance') || srcQ.roles.has('length')) && !srcQ.roles.has('height')) {
          const hVal = hFill.numValue * Math.sin(angFill.numValue * Math.PI / 180);
          hFill.value = cleanNum(hVal);
          hFill.numValue = Number(hFill.value);
          hFill.note = 'd·sinθ';
        }
      }
    }

    // Uniform E-field plates: derive E_y = ±V/d, and y0 = H/2 only when the question says the particle starts midway
    if (card.key === 'emOut') {
      const filledIdSet = new Set(fills.map(x => x.id));
      const hFill = fills.find(x => x.id === 'emH');
      // hFill.numValue is in emH's display unit; V/d needs metres, so take d from the source quantity
      const hSrc = hFill ? workQs.find(q => q.dim === 'pos' && q.rawText === hFill.rawText) : null;
      const hSI = hSrc ? hSrc.siVal : (hFill ? hFill.numValue : NaN);
      if (!filledIdSet.has('emField') && emSrcSel && emSrcSel.value === 'direct' && hFill && hSI > 0) {
        const vQ = quantities.find(q => q.dim === 'voltage');
        if (vQ) {
          const negE = /\b(?:upper|top)\s+plate\s+(?:is\s+)?(?:at\s+(?:the\s+)?)?(?:higher\s+potential|positive)\b/i.test(rawQuestion);
          const Ey = (negE ? -1 : 1) * (vQ.siVal / hSI);
          const valStr = cleanNum(Ey);
          fills.push({ id: 'emField', label: 'E_y', value: valStr, numValue: Number(valStr), unit: 'V/m', unitSelectId: null, unitSelectVal: null, dim: 'efield', rawText: 'V/d', implicit: false, note: 'V/d', isOptExtra: false });
        }
      }
      // Named particle without its own mass/charge: use the m_e / m_p and e unit options, not the 50 g demo particle
      const lowEm = prepStem(rawQuestion).toLowerCase();
      const part = /\b(?:electrons?|elektron(?:en|er)?)\b/.test(lowEm) ? { m: '9.1093837e-31', mLab: 'm_e', q: '-1' }
        : /\b(?:protons?|proton(?:en|er)?)\b/.test(lowEm) ? { m: '1.6726219e-27', mLab: 'm_p', q: '1' } : null;
      if (part && !filledIdSet.has('emM')) {
        fills.push({ id: 'emM', label: 'Mass m', value: '1', numValue: 1, unit: part.mLab, unitSelectId: 'emMu', unitSelectVal: part.m, dim: 'mass', rawText: part.mLab, implicit: true, note: part.mLab, isOptExtra: false });
      }
      if (part && !filledIdSet.has('emQ')) {
        fills.push({ id: 'emQ', label: 'Charge q', value: part.q, numValue: Number(part.q), unit: 'e', unitSelectId: 'emQu', unitSelectVal: '1.602176634e-19', dim: 'charge', rawText: `${part.q} e`, implicit: true, note: `${part.q} e`, isOptExtra: false });
      }
      if (!filledIdSet.has('emY0') && hFill && hFill.numValue > 0 &&
          /\b(?:midway|middle|halfway|cent(?:er|re)|midtvejs|midt\s+(?:i)?mellem)\b/i.test(prepStem(rawQuestion))) {
        // y0 shares emH's input row and unit, so halve the displayed value and keep its unit
        const y0Str = cleanNum(hFill.numValue / 2);
        fills.push({ id: 'emY0', label: 'Start y_0', value: y0Str, numValue: Number(y0Str), unit: hFill.unit, unitSelectId: null, unitSelectVal: null, dim: 'pos', rawText: 'H/2', implicit: true, note: 'midway', isOptExtra: false });
      }
    }

    // Faraday Direct dB/dt mode: derive dB/dt = (B2 - B1)/dt and circular area A = pi*r^2
    if (card.key === 'farOut' && farModeSel && farModeSel.value === 'dbdt') {
      const filledIdSet = new Set(fills.map(x => x.id));
      if (!filledIdSet.has('farB')) {
        const bQs = quantities.filter(q => q.dim === 'bfield');
        const tQ = quantities.find(q => q.dim === 'time' && q.siVal > 0);
        if (bQs.length >= 2 && tQ) {
          const dbdt = (bQs[bQs.length - 1].siVal - bQs[0].siVal) / tQ.siVal;
          const valStr = cleanNum(dbdt);
          fills.push({ id: 'farB', label: 'dB/dt', value: valStr, numValue: Number(valStr), unit: 'T/s', unitSelectId: null, unitSelectVal: null, dim: 'dbdt', rawText: 'ΔB/Δt', implicit: false, note: 'ΔB/Δt', isOptExtra: false });
        }
      }
      if (!filledIdSet.has('farL')) {
        const rQ = quantities.find(q => q.dim === 'pos' && (q.roles.has('radius') || q.roles.has('diameter')));
        if (rQ && rQ.siVal > 0) {
          const r = rQ.roles.has('diameter') ? rQ.siVal / 2 : rQ.siVal;
          const A = Math.PI * r * r;
          const valStr = cleanNum(A);
          fills.push({ id: 'farL', label: 'Area A', value: valStr, numValue: Number(valStr), unit: 'm²', unitSelectId: null, unitSelectVal: null, dim: 'area', rawText: 'πr²', implicit: false, note: 'πr²', isOptExtra: false });
        }
      }
    }

    const putFill = (id, label, v, dim, note, extra) => {
      const i = fills.findIndex(x => x.id === id);
      const fl = { id, label, value: cleanNum(v), numValue: Number(cleanNum(v)), unit: '', unitSelectId: null, unitSelectVal: null, dim, rawText: note, implicit: true, note, isOptExtra: false, ...extra };
      if (i >= 0) fills[i] = fl; else fills.push(fl);
    };
    // "the cylinder has the same mass as the block"
    if (card.key === 'hrOut' && /\b(?:same\s+mass\s+as|samme\s+masse\s+som)\b/i.test(rawQuestion)) {
      const m = fills.find(x => x.id === 'hrm') || fills.find(x => x.id === 'hrM');
      if (m) for (const id of ['hrm', 'hrM']) if (id !== m.id) putFill(id, id === 'hrM' ? 'M' : 'm', m.numValue, 'mass', 'same mass', { unit: 'kg' });
    }
    const forceClear = [];
    if (card.key === 'srOut') {
      const parts = decayMasses(rawQuestion);
      if (parts && parts.length === 2) {
        putFill('srMA', `m_A (${parts[0].name})`, parts[0].A, 'mass', 'mass number', { unit: 'u', unitSelectId: 'srMu', unitSelectVal: 'u' });
        putFill('srMB', `m_B (${parts[1].name})`, parts[1].A, 'mass', 'mass number', { unit: 'u' });
      } else if (parts) forceClear.push(...['srMA', 'srMB'].filter(id => !fills.some(x => x.id === id)));
    }
    // A listed value is a set of candidates, not the single input
    if (card.key === 'projOut') {
      if (listed.has('vel')) forceClear.push('projV0');
      if (listed.has('angle')) forceClear.push('projAng');
    }
    const textFills = [];
    if (card.key === 'projFamOut') {
      for (const [dim, id, label] of [['vel', 'projMultiV0', 'v₀ list'], ['angle', 'projMultiAng', 'θ₀ list']]) {
        const l = lists.find(x => x.dim === dim);
        if (l) textFills.push({ id, label, value: l.values.join(', ') });
      }
    }
    if (entIso && !fills.some(x => x.id === 'entA')) forceClear.push('entA');
    // The graph itself cannot be read from text: the example vertices must not pass for the question's graph
    if (card.key === 'graphOut' && (fills.length || selects.length)) forceClear.push('graphPts');

    // Checkbox controls (e.g. Carnot / Reversible on engOut)
    const checks = [];
    if (card.key === 'engOut') {
      const isCarnot = /\b(?:carnot|reversible|reversibel|ideal\s+(?:heat\s+engine|refrigerator|heat\s+pump)|max(?:imum)?\s+(?:possible\s+)?efficiency)\b/i.test(rawQuestion);
      // Only ever tick the box: an unticked plan would undo a box the user set
      // "compared to a Carnot refrigerator" asks about a real machine: two measured flows must not be forced reversible
      const compares = /\b(?:compar\w*|relative\s+to|sammenlign\w*|i\s+forhold\s+til)\b/i.test(rawQuestion) &&
        fills.filter(x => x.id === 'engQh' || x.id === 'engQc' || x.id === 'engW').length >= 2;
      if (isCarnot && !compares) checks.push({ id: 'engCarnot', checked: true, label: 'Carnot' });
    }

    // Count denominator Y ("Fills X of Y vars"):
    const reqNumCount = numFields.filter(f => !f.isOptExtra).length;
    const filledOptCount = fills.filter(fl => fl.isOptExtra).length;
    const totalVars = Math.max(fills.length + textFills.length, reqNumCount + filledOptCount);
    const filledCount = fills.length + textFills.length;

    // Clear unfilled blank-by-default fields on ALL cards so a leftover preset/previous value never hijacks
    // the solver; also clear unfilled demo defaults on blank-to-solve cards and conditional inverse targets.
    const filledIds = new Set(fills.map(x => x.id));
    const clearIds = filledCount > 0
      ? numFields
          .filter(f => !filledIds.has(f.id) && !KEEP_DEFAULT_IDS.has(f.id) &&
            (CLEAR_UNFILLED_CARDS.has(card.key) || f.defaultVal === null))
          .map(f => f.id)
      : [];
    if (card.key === 'incOut' && filledIds.has('incTargetA') && !filledIds.has('incF')) clearIds.push('incF');
    if (card.key === 'wrOut' && filledIds.has('wrRtarget') && !filledIds.has('wrDT')) clearIds.push('wrDT');
    // An example value must not contradict the question's own numbers: leave out what they already determine
    const drop = (...ids) => ids.forEach(id => { if (!filledIds.has(id) && !clearIds.includes(id)) clearIds.push(id); });
    const got = (...ids) => ids.every(id => filledIds.has(id));
    if (card.key === 'tpOut' && got('tpV1', 'tpT1')) {
      if (!got('tpP1')) drop('tpP1');
      else if (!got('tpN')) {
        const f = id => fills.find(x => x.id === id), T = f('tpT1');
        const TK = /C/.test(T.unitSelectVal || T.unit) ? T.numValue + 273.15 : T.numValue;
        const n = Number((f('tpP1').numValue * f('tpV1').numValue / (8.314462618 * TK)).toPrecision(8));
        if (n > 0 && Number.isFinite(n)) {
          fills.push({ id: 'tpN', label: 'Moles n', value: String(n), numValue: n, unit: 'mol', unitSelectId: null, unitSelectVal: null, dim: 'mol', rawText: 'n = p₁V₁/(RT₁)', implicit: true, note: '', isOptExtra: false });
          filledIds.add('tpN');
        }
      }
    }
    if (card.key === 'sprOut') {
      if (got('sprF') && (got('sprK') || got('sprDx'))) drop('sprK', 'sprDx');
      else if (got('sprM') && got('sprK') !== got('sprDx')) drop('sprK', 'sprDx');
    }
    if (card.key === 'mfpOut') {
      if (got('mfpLam')) drop('mfpT', 'mfpP', 'mfpR');
      if (got('mfpVrms')) { if (got('mfpM')) drop('mfpT'); else if (got('mfpT')) drop('mfpM'); }
    }
    if (card.key === 'graphOut' && got('graphFinal')) drop('graphInit');
    if (card.key === 'htOut' && got('htP')) {
      drop('htK', 'htD', ...(got('htDiam') ? [] : ['htA']));
      if (!got('htTh') || !got('htTc')) drop('htTh', 'htTc');
    }
    // Hinged beam: demo cable angle and load must not stand in for values the question never gave
    if (card.key === 'eqOut' && selects.some(sl => sl.id === 'eqMode' && sl.value === 'hinge')) {
      for (const id of ['eqHth', 'eqHm', 'eqHx']) if (!filledIds.has(id) && !clearIds.includes(id)) clearIds.push(id);
    }
    // Ratio-only adiabatic: demo n and p1 would print a work and pressure for a gas the question never gave
    if (card.key === 'tpOut' && selects.some(sl => sl.id === 'tpType' && sl.value === 'adiab_ratio')) {
      for (const id of ['tpN', 'tpP1']) if (!filledIds.has(id) && !clearIds.includes(id)) clearIds.push(id);
    }
    // A new plate gap H makes the old start height meaningless; leave y0 blank for the user when the text gives none
    if (card.key === 'emOut' && filledIds.has('emH') && !filledIds.has('emY0')) clearIds.push('emY0');
    if (card.key === 'enOut' && filledCount >= 2) {
      const spring = /\b(?:spring|fjeder)\b/i.test(rawQuestion);
      for (const id of ['enY1', 'enV1', 'enV2', ...(spring ? ['enK'] : []), 'enFd', 'enD']) {
        if (!filledIds.has(id) && !clearIds.includes(id)) clearIds.push(id);
      }
    }

    for (const id of forceClear) if (!clearIds.includes(id)) clearIds.push(id);

    // Blank-to-solve: the quantity the question ASKS for must be empty, even if the card ships a demo
    // default there (e.g. mbOut mass 0.05 kg would otherwise block "what mass can it hold?").
    const askT = askTarget(rawQuestion);
    // Only on blank-to-solve cards (a required field ships empty, or a label says "blank"); cards that
    // always compute their outputs (e.g. the yo-yo's critical angle) must keep their inputs.
    const blankToSolve = CLEAR_UNFILLED_CARDS.has(card.key) ||
      numFields.some(f => !f.isOptExtra && f.defaultVal === null) || numFields.some(f => /\bblank\b/i.test(f.label));
    // Both ends of the motion are known and the work is asked: the other-work box is the unknown
    if (card.key === 'enOut' && askT && askT.dim === 'energy' && ['enV1', 'enV2', 'enY1', 'enY2'].every(id => filledIds.has(id)) &&
        !filledIds.has('enW') && /\b(?:work|arbejde)\b/i.test(rawQuestion)) clearIds.push('enW');
    if (askT && filledCount > 0 && blankToSolve) {
      const cand = numFields.filter(f => f.dim === askT.dim && !filledIds.has(f.id) && !f.isOptExtra);
      const isEnd = f => f.roles.has('final') || f.roles.has('index2');
      const best = cand.find(f => askT.role && f.roles.has(askT.role) && isEnd(f)) || cand.find(f => askT.role && f.roles.has(askT.role)) ||
        (cand.length === 1 && askT.dim !== 'pos' && !(askT.role === 'final' && (cand[0].roles.has('initial') || cand[0].roles.has('index1'))) ? cand[0] : null);
      if (best && !clearIds.includes(best.id)) clearIds.push(best.id);
      // Energy card asked for a height with no start height given: measure from the start (y₁ = 0)
      if (card.key === 'enOut' && askT.dim === 'pos' && best && best.id === 'enY2' && !filledIds.has('enY1')) {
        fills.push({ id: 'enY1', label: 'y₁', value: '0', numValue: 0, unit: 'm', unitSelectId: null, unitSelectVal: null, dim: 'pos', rawText: 'start height (y₁ = 0)', implicit: true, note: '', isOptExtra: false });
        const k = clearIds.indexOf('enY1'); if (k >= 0) clearIds.splice(k, 1);
      }
    }

    const summary = [...fills.map(fl => `${fl.label.split('(')[0].trim()} = ${fl.value}${fl.unit ? ' ' + fl.unit : ''}`),
      ...textFills.map(t => `${t.label} = ${t.value}`)].join(', ');
    return {
      key: card.key,
      fills,
      textFills,
      selects,
      checks,
      clearIds,
      filledCount,
      totalVars,
      summary: gravity != null ? (summary ? summary + ', ' : '') + `g = ${gravity} m/s²` : summary,
      gravity,
      followUp,
    };
  }

  // ---- Card-specific corrections for cards where generic unit/role matching gives believable wrong values ----
  const lastAt = (re, t) => { let i = -1; for (const m of t.matchAll(new RegExp(re.source, 'g'))) i = m.index; return i; };
  function textCtx(rawQuestion) {
    const s = prepStem(rawQuestion), low = s.toLowerCase();
    const qs = extractQuantities(rawQuestion).filter(q => !q.isGravity && !q.implicit);
    const end = q => q.pos + q.rawText.length;
    const before = (q, n = 60) => low.slice(Math.max(0, q.pos - n), q.pos);
    const after = (q, n = 60) => low.slice(end(q), end(q) + n);
    // The part of the text around q up to the nearest boundary on each side
    const span = (q, re) => {
      let a = 0, b = low.length;
      for (const m of low.matchAll(re)) {
        if (m.index + m[0].length <= q.pos) a = m.index + m[0].length;
        else if (m.index >= end(q)) { b = m.index; break; }
      }
      return [low.slice(a, q.pos), low.slice(end(q), b)];
    };
    const sentence = q => span(q, /[.?!;](?=\s|$)/g);
    const clause = q => span(q, /[.,;?!](?=\s|$)|\b(?:and|while|whereas|when|but|mens|og|men|samtidig)\b/g);
    return { s, low, qs, of: (...dims) => qs.filter(q => dims.includes(q.dim)), before, after, sentence, clause };
  }
  const mkFill = (id, label, v, unit, dim, rawText, note = '') => ({ id, label, value: cleanNum(v), numValue: Number(cleanNum(v)), unit,
    unitSelectId: null, unitSelectVal: null, dim, rawText, implicit: !!note, note, isOptExtra: false });
  function finishPlan(p) {
    const textFills = p.textFills || [];
    const filledCount = p.fills.length + textFills.length;
    const summary = [...p.fills.map(f => `${f.label.split('(')[0].trim()} = ${f.value}${f.unit ? ' ' + f.unit : ''}`),
      ...textFills.map(t => `${t.label} = ${t.value}`)].join(', ') + (p.gravity != null ? `, g = ${p.gravity} m/s²` : '');
    const ids = new Set([...p.fills, ...textFills].map(f => f.id));
    return { ...p, textFills, filledCount, totalVars: Math.max(filledCount, p.totalVars || 0),
      clearIds: [...new Set(p.clearIds)].filter(id => !ids.has(id)), summary };
  }
  // A card planned from scratch: every input it lists is either filled or blank
  function ownPlan(rawQuestion, card, inputs, fills, selects = [], textFills = []) {
    const any = fills.length + textFills.length > 0;
    return finishPlan({ key: card.key, fills, textFills, selects: any ? selects : [], checks: [], clearIds: any ? inputs : [],
      totalVars: fills.length + textFills.length, gravity: extractGravity(rawQuestion), followUp: false });
  }
  // Change one fill of a base plan: v = null leaves the box blank
  function setFill(p, id, v, label, unit, dim, rawText, note) {
    p.fills = p.fills.filter(f => f.id !== id);
    p.clearIds = p.clearIds.filter(x => x !== id);
    if (v == null) p.clearIds.push(id);
    else p.fills.push(mkFill(id, label, v, unit, dim, rawText, note));
  }
  const setSelect = (p, id, value, label) => {
    p.selects = p.selects.filter(x => x.id !== id);
    if (value != null) p.selects.push({ id, value, label });
  };

  // ---- First law (flOut): process, and the signs "Q into the gas" / "W done BY the gas" ----
  const FL_PROC = [
    ['isochoric', /\b(?:isochoric\w*|isovolumetric\w*|isokor\w*|constant[\s-]+volume|volume\s+(?:is\s+|remains?\s+|stays?\s+|held\s+|kept\s+)*(?:constant|fixed|unchanged)|konstant\s+(?:volumen|rumfang)|(?:volumen|rumfang)(?:et)?\s+(?:er\s+|holdes\s+)?konstant|rigid|sealed\s+(?:steel\s+)?(?:tank|container)|stiv\s+beholder)\b/],
    ['isobaric', /\b(?:isobar\w*|constant[\s-]+pressure|pressure\s+(?:is\s+|remains?\s+|stays?\s+|held\s+|kept\s+)*(?:constant|fixed|unchanged)|konstant\s+tryk|tryk(?:ket)?\s+(?:er\s+|holdes\s+)?konstant)\b/],
    ['isothermal', /\b(?:isotherm\w*|isoterm\w*|constant[\s-]+temperature|temperature\s+(?:is\s+|remains?\s+|stays?\s+|held\s+|kept\s+)*(?:constant|unchanged)|konstant\s+temperatur|temperaturen\s+(?:er\s+|holdes\s+)?konstant)\b/],
    ['adiabatic', /\b(?:adiabat\w*|thermally\s+(?:insulated|isolated)|no\s+heat\s+(?:is\s+)?(?:exchanged|transferred|flows)|varmeisoleret|uden\s+varmeudveksling)\b/],
    ['cycle', /\b(?:cycle|cyclic|kredsproces\w*)\b/],
  ];
  const FL_INPUTS = ['flCv', 'flN', 'flT1', 'flT2', 'flDT', 'flP1', 'flP2', 'flV1', 'flV2', 'flR', 'flM', 'flVrms', 'flQ', 'flW', 'flDU'];
  function flEnergy(c, q) {
    const [pre, post] = c.clause(q), t = `${pre} # ${post}`;
    const sym = (q.rawSymbol || '').toLowerCase();
    const [sPre, sPost] = c.sentence(q);
    let kind = sym === 'q' ? 'flQ' : sym === 'w' ? 'flW' : /^(?:δu|Δu|deltau)$/i.test(sym) ? 'flDU' : null;
    if (kind) return { kind, v: q.siVal };
    if (/\b(?:internal\s+energy|indre\s+energi)\b/.test(t)) kind = 'flDU';
    else if (/\b(?:work|arbejde\w*)\b/.test(t)) kind = 'flW';
    else if (/\b(?:heat\w*|varme\w*|absorb\w*|supplied|added|tilfør\w*|optag\w*|afgiv\w*)\b/.test(t)) kind = 'flQ';
    else return null;
    let pos, neg;
    if (kind === 'flDU') {
      pos = /\b(?:increase\w*|rises?|gains?|stiger|øges|vokser)\b/.test(t);
      neg = /\b(?:decrease\w*|drops?|falls?|loses?|reduced|falder|aftager|mindskes)\b/.test(t);
    } else if (kind === 'flW') {
      const tiers = [
        [/\bon\s+(?:the\s+(?:\w+\s+)?gas|it)\b|\bpå\s+(?:gassen|den)\b/, /\bby\s+(?:the\s+(?:\w+\s+)?gas|it)\b|\baf\s+gassen\b|\budfører\s+(?:gassen|den)\b/],
        [/\bcompress\w*|\bkomprimer\w*|\bsammen(?:tryk|pres)\w*/, /\bexpan\w*|\budvid\w*|\bdoes\b|\bperforms\b|\budfører\b/],
      ];
      for (const s of [t, `${sPre} ${sPost}`]) {
        for (const [on, by] of tiers) {
          neg = on.test(s); pos = by.test(s);
          if (neg || pos) break;
        }
        if (neg || pos) break;
      }
    } else {
      neg = /\b(?:removed?|releas\w*|gives?\s+(?:off|up|away)|given\s+off|rejects?|rejected|loses?|lost|extract\w*|leav\w*|out\s+of|flows?\s+out|transferred\s+from\s+the\s+gas|afgiv\w*|fjern\w*|bortføre\w*|bortled\w*|taber|mister)\b/.test(t);
      pos = /\b(?:add\w*|absorb\w*|suppli\w*|receiv\w*|takes?\s+in|into|transferred\s+to|given\s+to|delivered\s+to|heated|tilfør\w*|optag\w*|modtag\w*|opvarm\w*)\b/.test(t);
    }
    if (pos === neg) return { kind, v: null };
    return { kind, v: (neg ? -1 : 1) * Math.abs(q.siVal) };
  }
  function fixFirstLaw(rawQuestion, card, p) {
    const c = textCtx(rawQuestion);
    const energies = c.of('energy').map(q => ({ q, r: flEnergy(c, q) }));
    for (const id of ['flQ', 'flW', 'flDU']) {
      const hits = energies.filter(e => e.r && e.r.kind === id);
      const v = hits.length === 1 ? hits[0].r.v : null;
      p.fills = p.fills.filter(f => f.id !== id);
      if (v != null) p.fills.push(mkFill(id, { flQ: 'Q into gas', flW: 'W by gas', flDU: 'ΔU' }[id], v, 'J', 'energy', hits[0].q.rawText));
    }
    // All three boxes share one unit select: they are filled in J
    if (p.fills.some(f => /^fl(?:Q|W|DU)$/.test(f.id))) setSelect(p, 'flEu', '1', 'J');
    // The gas is compressed or expands to a multiple of its volume
    const mult = c.low.match(/\b(?:to|til)\s+(twice|double|three\s+times|thrice|det\s+dobbelte|det\s+tredobbelte)\b[^.?]{0,25}?(?:volume|volumen|rumfang)/);
    if (mult && !p.fills.some(f => f.id === 'flR')) p.fills.push(mkFill('flR', 'V₂/V₁', /three|thrice|tredobbelte/.test(mult[1]) ? 3 : 2, '', 'vratio', mult[0]));
    if (!p.fills.length) return p;
    p.clearIds = [...FL_INPUTS];
    const found = FL_PROC.filter(([, re]) => re.test(c.low)).map(([v]) => v);
    const two = p.fills.filter(f => /^fl(?:Q|W|DU)$/.test(f.id)).length >= 2;
    const proc = found.length === 1 ? found[0] : (!found.length && two ? 'general' : null);
    setSelect(p, 'flProc', proc, proc);
    // At constant pressure the split into W and ΔU depends on the gas, and an adiabat needs γ
    const needsGas = proc === 'isobaric' && !two || proc === 'adiabatic' && !p.fills.some(f => /^fl(?:W|DU)$/.test(f.id));
    if (needsGas && !p.selects.some(x => x.id === 'flD') && !p.fills.some(f => f.id === 'flCv')) p.message = 'The question does not say if the gas is monatomic or diatomic: pick it in the Gas box, then press Solve.';
    if (!proc) p.message = 'Process not recognised from the question: pick it in the Process box, then press Solve.';
    return p;
  }

  // ---- Flux change (flxOut) ----
  const FLX_INPUTS = ['flxN', 'flxR', 'flxDt', 'flxB1', 'flxB2', 'flxS1', 'flxS2', 'flxTh1', 'flxTh2'];
  function planFluxPrefill(rawQuestion, card) {
    const c = textCtx(rawQuestion), low = c.low;
    const fills = [], selects = [];
    const put = (id, label, v, unit, dim, raw, note) => fills.push(mkFill(id, label, v, unit, dim, raw, note));
    const one = (dim, id, label, unit) => { const l = c.of(dim); if (l.length === 1) put(id, label, l[0].siVal, unit, dim, l[0].rawText); };
    one('count', 'flxN', 'N', '');
    one('resist', 'flxR', 'R', 'Ω');
    one('time', 'flxDt', 'Δt', 's');

    const areas = c.of('area'), lens = c.of('pos');
    let shape = null, sizes = [];
    if (areas.length) { shape = 'area'; sizes = areas.map(q => q.siVal); }
    else if (lens.length === 2 && /^\s*(?:by|x|\*|gange)\s*$/.test(c.s.slice(lens[0].pos + lens[0].rawText.length, lens[1].pos))) { shape = 'area'; sizes = [lens[0].siVal * lens[1].siVal]; }
    else if (/\b(?:radius|diameter|radien)\b/.test(low)) { shape = 'circle'; sizes = lens.map(q => q.siVal * 100 / (/\bdiameter\b/.test(low) ? 2 : 1)); }
    else if (/\b(?:square|side|sides|kvadrat\w*|sidelængde\w*|side\s*længde)\b/.test(low)) { shape = 'square'; sizes = lens.map(q => q.siVal * 100); }
    const sizeChanges = /\b(?:area|radius|side)\b[^.?]{0,25}\b(?:shrinks?|grows?|halved|doubled|increas\w*|decreas\w*|collaps\w*)|\b(?:stretched|squeezed|collapsed)\b/.test(low);
    if (shape && (sizes.length === 2 || (sizes.length === 1 && !sizeChanges))) {
      const unit = shape === 'area' ? 'm²' : 'cm';
      put('flxS1', `${shape === 'area' ? 'A' : shape === 'circle' ? 'r' : 'side'} before`, sizes[0], unit, 'pos', 'size');
      put('flxS2', `${shape === 'area' ? 'A' : shape === 'circle' ? 'r' : 'side'} after`, sizes[sizes.length - 1], unit, 'pos', 'size');
      selects.push({ id: 'flxShape', value: shape, label: shape }, shape === 'area' ? { id: 'flxAu', value: '1', label: 'm²' } : { id: 'flxLu', value: '0.01', label: 'cm' });
    }

    const bs = c.of('bfield').map(q => q.siVal);
    const toZero = /\b(?:removed?\s+(?:\w+\s+){0,2}?from|pulled\s+(?:\w+\s+){0,2}?(?:out|from)|taken\s+out|withdrawn|leaves\s+the\s+field|out\s+of\s+the\s+(?:magnetic\s+)?field|switched\s+off|turned\s+off|(?:drops?|falls?|decreases?|reduced|goes?|ramped\s+down)\b(?:[^.?]|\.\d){0,30}?\bto\s+(?:zero|0(?![.\d]))|fjernes|trækkes\s+(?:helt\s+)?ud|slukkes|til\s+nul)\b/.test(low);
    const fromZero = /\b(?:from\s+(?:zero|0(?![.\d]))|switched\s+on|turned\s+on|fra\s+nul|tændes)\b/.test(low);
    const rotated = /\b(?:flip\w*|rotat\w*|(?<!\d )turn(?:ed|s)\b|turned\s+over|quarter[\s-]+turn|half[\s-]+turn|drej\w*|roter\w*|vendes|vendt)\b/.test(low);
    const fieldReversed = /\b(?:field|b)\b[^.?]{0,20}\b(?:is\s+)?revers\w*|\bfeltet\b[^.?]{0,20}\bvendes/.test(low);
    let B1 = null, B2 = null;
    if (bs.length === 2) [B1, B2] = bs;
    else if (bs.length === 1) {
      if (toZero) [B1, B2] = [bs[0], 0];
      else if (fromZero) [B1, B2] = [0, bs[0]];
      else if (fieldReversed) [B1, B2] = [bs[0], -bs[0]];
      else { B1 = bs[0]; if (rotated || sizeChanges) B2 = bs[0]; }
    }
    if (B1 != null) put('flxB1', 'B before', B1, 'T', 'bfield', 'B');
    if (B2 != null) put('flxB2', 'B after', B2, 'T', 'bfield', 'B');

    // θ is measured between B and the loop normal
    const angles = c.of('angle');
    const ORIENT = [
      [0, /\b(?:plane\b[^.,?]{0,30}?perpendicular\s+to|(?:lies|is|held|starts?|initially)\s+perpendicular\s+to|normal\b[^.,?]{0,30}?parallel\s+(?:to|with)|planet?\b[^.,?]{0,30}?vinkelret\s+på|(?:ligger|står)\s+vinkelret\s+på|with\s+its\s+plane\s+perpendicular)/g],
      [90, /\b(?:plane\b[^.,?]{0,30}?parallel\s+(?:to|with)|(?:lies|is|held|initially)\s+parallel\s+(?:to|with)|normal\b[^.,?]{0,30}?perpendicular\s+to|planet?\b[^.,?]{0,30}?parallelt?\s+med)/g],
    ];
    let start = null, stop = null;
    for (const [th, re] of ORIENT) for (const m of low.matchAll(re)) {
      if (/(?:until|so\s+that|such\s+that|ends?\b|final\w*|indtil|så\b|til\s+at)[^.?]{0,30}$/.test(low.slice(Math.max(0, m.index - 45), m.index)) || /\bbliver\b/.test(m[0])) stop = th;
      else start = th;
    }
    let rot = null;
    const flips = /\b(?:flip\w*|turned\s+over|half[\s-]+(?:turn|revolution)|vendes|vendt)\b/.test(low);
    if (angles.length === 2 && /\b(?:from|fra)\b/.test(c.before(angles[0], 40))) { start = angles[0].siVal; stop = angles[1].siVal; }
    else if (rotated && angles.length === 1 && !/\b(?:angle|vinkel\w*)\b/.test(c.before(angles[0], 25))) rot = angles[0].siVal;
    else if (rotated && !angles.length) rot = flips ? 180 : /\bquarter[\s-]+(?:turn|revolution)\b/.test(low) ? 90 : null;
    else if (angles.length === 1) start = angles[0].siVal;
    const unread = start == null && /\b(?:parallel\w*|perpendicular|vinkelret|normal|angle|vinkel\w*)\b/.test(low.replace(/\b(?:average|perpendicular\s+distance)\b/g, ''));
    let th1 = start, th2 = stop, assumed = '';
    if (th1 == null && !unread && angles.length < 2 && (rot != null || toZero || fromZero || bs.length === 2)) { th1 = 0; assumed = 'assumed: field straight through at start'; }
    if (th1 != null && th2 == null) th2 = rot != null ? th1 + rot : rotated ? null : th1;
    if (th1 != null) put('flxTh1', assumed ? 'θ before, assumed' : 'θ before', th1, '°', 'angle', 'θ', assumed);
    if (th2 != null) put('flxTh2', 'θ after', th2, '°', 'angle', 'θ');
    if (fills.some(f => /flxB/.test(f.id))) selects.push({ id: 'flxBu', value: '1', label: 'T' });
    selects.push({ id: 'flxTu', value: '1', label: 's' });
    return ownPlan(rawQuestion, card, FLX_INPUTS, fills, selects);
  }

  // ---- Swinging rigid body (swgOut) ----
  const SWG_INPUTS = ['swgM', 'swgL', 'swgD', 'swgI', 'swgVal', 'swgTh'];
  function planSwingPrefill(rawQuestion, card) {
    const c = textCtx(rawQuestion), low = c.low;
    const fills = [];
    const put = (id, label, v, unit, dim, raw, note) => fills.push(mkFill(id, label, v, unit, dim, raw, note));
    let lens = c.of('pos');
    const isHeight = q => /\b(?:height|højde\w*)\b[^.\d]{0,30}$/.test(c.before(q)) || /^\s*(?:(?:vertically\s+)?(?:above|higher)|over\b|højere)/.test(c.after(q));
    const hq = lens.find(isHeight);
    lens = lens.filter(q => q !== hq);
    const masses = c.of('mass'), moi = c.of('moi');
    if (masses.length === 1) put('swgM', 'M', masses[0].siVal, 'kg', 'mass', masses[0].rawText);

    const rod = /\b(?:rod|stick|ruler|bar|beam|stang\w*|lineal\w*)\b/.test(low);
    const disk = /\b(?:disk|disc|skive\w*)\b/.test(low);
    const extra = rod && /\b(?:ball|sphere|bob|disk|disc|point\s+mass|kugle\w*|lod\b)/.test(low);
    const endRe = /\b(?:(?:at|about|around|through|from)\s+(?:one|its|the|an?)\s+(?:\w+\s+)?end(?:point)?\b|one\s+end|(?:i|om|ved|omkring)\s+(?:den\s+|sin\s+)?ene\s+ende)/;
    const offEnd = lens.find(q => /^\s*(?:from|fra)\s+(?:(?:its|one|the|an?|den\s+ene)\s+)?(?:end|ende)/.test(c.after(q)));
    const offCm = lens.find(q => /^\s*(?:from|fra)\s+(?:(?:its|the)\s+)?(?:cent(?:er|re)|cm\b|midt\w*|massemidt\w*|tyngdepunkt\w*)/.test(c.after(q)));
    const length = lens.find(q => q !== offEnd && q !== offCm);
    let body = 'custom';
    if (!extra && rod && (offEnd || offCm)) {
      const d = offCm ? offCm.siVal : length ? Math.abs(length.siVal / 2 - offEnd.siVal) : null;
      body = 'rod';
      if (length) put('swgL', 'L', length.siVal, 'm', 'pos', length.rawText);
      if (d != null) put('swgD', 'd', d, 'm', 'pos', (offCm || offEnd).rawText, offCm ? '' : '|L/2 − x|');
    } else if (!extra && rod && endRe.test(low)) {
      body = 'rodEnd';
      if (length) put('swgL', 'L', length.siVal, 'm', 'pos', length.rawText);
    } else if (!extra && disk && /\b(?:rim|edge|circumference|periphery|kant\w*|periferi\w*)\b/.test(low)) {
      body = 'disk';
      if (lens.length === 1) put('swgL', 'R', lens[0].siVal * (/\bdiameter\b/.test(low) ? 0.5 : 1), 'm', 'pos', lens[0].rawText);
    } else if (!rod && !disk && /\b(?:simple\s+pendulum|matematisk\s+pendul\w*|bob|point\s+mass|string|thread|snor\w*)\b/.test(low)) {
      body = 'point';
      if (lens.length === 1) put('swgL', 'L', lens[0].siVal, 'm', 'pos', lens[0].rawText);
    } else {
      if (moi.length === 1) put('swgI', 'I', moi[0].siVal, 'kg·m²', 'moi', moi[0].rawText);
      const dq = offCm || (lens.length === 1 && /\b(?:pivot|axis|cm|cent(?:er|re)|d\s*=|omdrejning\w*|massemidt\w*)\b/.test(c.sentence(lens[0]).join(' ')) ? lens[0] : null);
      if (dq) put('swgD', 'd', dq.siVal, 'm', 'pos', dq.rawText);
    }

    const angles = c.of('angle');
    const evalQ = angles.find(q => /(?:\bwhen\b|\bnår\b|at\s+the\s+(?:instant|moment)|θ\s*=)[^.]{0,30}$/.test(c.before(q, 45)) && !/\breleas\w*|slippes/.test(c.before(q, 45)));
    const rel = angles.filter(q => q !== evalQ);
    let mode = null, ref = 'down';
    if (hq) { mode = 'h'; put('swgVal', 'h', hq.siVal, 'm', 'pos', hq.rawText); }
    else if (rel.length === 1) {
      const t = c.sentence(rel[0]).join(' ');
      if (!/\b(?:horizontal|vandret)\b/.test(t)) {
        mode = 'th';
        if (/\b(?:upward\s+vertical|upright|inverted|opadgående\s+lodret)\b/.test(t)) ref = 'up';
        put('swgVal', 'θ₀', rel[0].siVal, '°', 'angle', rel[0].rawText);
      }
    } else if (!rel.length && /\b(?:released|let\s+go|slippes|starts?)\b[^.?]{0,40}\b(?:horizontal(?:ly)?|vandret)\b/.test(low)) {
      mode = 'th';
      put('swgVal', 'θ₀', 90, '°', 'angle', 'horizontal', 'horizontal');
    }
    if (evalQ) put('swgTh', 'θ', evalQ.siVal, '°', 'angle', evalQ.rawText);
    const selects = [{ id: 'swgBody', value: body, label: body }, { id: 'swgRef', value: ref, label: ref }];
    if (mode) selects.push({ id: 'swgMode', value: mode, label: mode });
    return ownPlan(rawQuestion, card, SWG_INPUTS, fills, selects);
  }

  // ---- Rod on an off-centre pivot (rodOut): distances are from end A ----
  const ROD_INPUTS = ['rodL', 'rodM', 'rodA', 'rodB', 'rodF', 'rodGam', 'rodBeta', 'rodW'];
  function planRodPrefill(rawQuestion, card) {
    const c = textCtx(rawQuestion), low = c.low;
    const fills = [];
    const put = (id, label, v, unit, dim, raw, note) => fills.push(mkFill(id, label, v, unit, dim, raw, note));
    const PIVOT = /\b(?:pivot\w*|hinge\w*|support\w*|knife|axle|axis|drej\w*|understøt\w*|ophæng\w*|aksel|akse)\b/;
    const FORCE = /\b(?:force|push\w*|pull\w*|appli\w*|acts?|kraft\w*|skub\w*|træk\w*)\b/;
    const FROM_END = /^\s*(?:away\s+)?(?:from|fra)\s+(?:(end|point|ende)\s+([ab])\b|(?:(?:its|one|the|an?|den\s+ene|dens)\s+)?(?:(left|right|other|far)\s+)?(?:end\b|ende))/;
    const lens = c.of('pos');
    const fromEnd = q => c.after(q).match(FROM_END);
    const Lq = lens.filter(q => !fromEnd(q)).find(q => /^\s*(?:long\b|lang\b|(?:uniform\s+|homogen\w*\s+|thin\s+)*(?:rod|bar|beam|stang))/.test(c.after(q)) || /\b(?:length|længde\w*|l\s*=)\b[^.\d]{0,12}$/.test(c.before(q)));
    const L = Lq ? Lq.siVal : null;
    if (L != null) put('rodL', 'L', L, 'm', 'pos', Lq.rawText);
    const masses = c.of('mass'), forces = c.of('force');
    if (masses.length === 1) put('rodM', 'm', masses[0].siVal, 'kg', 'mass', masses[0].rawText);
    if (forces.length === 1) put('rodF', 'F', forces[0].siVal, 'N', 'force', forces[0].rawText);
    let a = null, b = null, aRaw = 'pivot', bRaw = 'force';
    for (const q of lens) {
      const m = fromEnd(q);
      if (!m) continue;
      const fromB = m[2] === 'b' || m[3] === 'right' || m[3] === 'other' || m[3] === 'far';
      const x = fromB ? (L != null ? L - q.siVal : null) : q.siVal;
      const pre = c.before(q);
      if (lastAt(PIVOT, pre) > lastAt(FORCE, pre)) { a = x; aRaw = q.rawText; }
      else if (lastAt(FORCE, pre) >= 0) { b = x; bRaw = q.rawText; }
    }
    if (a == null && L != null && /\b(?:pivot\w*|hinge\w*|drejes?)\s+(?:\w+\s+){0,2}?(?:at|about|in|i|om)\s+(?:its\s+|the\s+)?(?:cent(?:er|re)|middle|midpoint|midte\w*)/.test(low)) a = L / 2;
    if (b == null) {
      const at = low.match(/\b(?:force|push\w*|pull\w*|acts?|appli\w*|kraft\w*|skub\w*|træk\w*)\b[^.?]{0,45}?\b(?:at|on|to|i|på|ved)\s+(?:the\s+)?(end\s+[ab]\b|ende\s+[ab]\b|(?:other|far|opposite)\s+end\b|anden\s+ende\b|modsatte\s+ende\b)/) ||
        low.match(/\bat\s+(end\s+[ab])\b[^.?]{0,40}?\b(?:force|push\w*|pull\w*|acts?|kraft\w*)\b/);
      if (at) b = /\sa$/.test(at[1]) ? 0 : L;
    }
    if (a != null) put('rodA', 'a from A', a, 'm', 'pos', aRaw);
    if (b != null) put('rodB', 'b from A', b, 'm', 'pos', bRaw);
    const dirs = [[-90, /\b(?:downwards?|straight\s+down|vertically\s+down|pushes\s+down|pulls\s+down|nedad|lodret\s+ned)\b/], [90, /\b(?:upwards?|straight\s+up|vertically\s+up|pushes\s+up|pulls\s+up|opad|lodret\s+op)\b/]].filter(([, re]) => re.test(low));
    if (dirs.length === 1) put('rodGam', 'force direction', dirs[0][0], '°', 'angle', 'direction');
    if (!c.of('angle').length && /\b(?:rod|bar|beam)\s+(?:is\s+)?(?:\w+\s+)?horizontal\b|\bhorizontal\s+(?:\w+\s+)?(?:rod|bar|beam)\b|\b(?:held|is)\s+horizontal\b|\bvandret\b/.test(low)) put('rodBeta', 'rod direction', 0, '°', 'angle', 'horizontal', 'horizontal, A on the left');
    const w = c.of('angvel');
    if (w.length === 1) put('rodW', 'ω', w[0].siVal, 'rad/s', 'angvel', w[0].rawText);
    return ownPlan(rawQuestion, card, ROD_INPUTS, fills);
  }

  // ---- Two cables / rod held by a horizontal force (tcbOut) ----
  const TCB_INPUTS = ['tcbM', 'tcbTh1', 'tcbTh2', 'tcbTh', 'tcbL', 'tcbD'];
  function planCablePrefill(rawQuestion, card) {
    const c = textCtx(rawQuestion), low = c.low;
    const fills = [];
    const put = (id, label, v, unit, dim, raw, note) => fills.push(mkFill(id, label, v, unit, dim, raw, note));
    const rodMode = /\b(?:rod|bar|stang\w*)\b/.test(low) && /\bhing\w*|\bhængsel\w*|\bhængslet/.test(low) && /\b(?:horizontal|vandret)\w*\s+(?:force|kraft)\b/.test(low);
    const masses = c.of('mass');
    if (masses.length === 1) put('tcbM', 'm', masses[0].siVal, 'kg', 'mass', masses[0].rawText);
    const H = /\b(?:horizontal\w*|vandret\w*|ceiling|loft\w*)\b/, V = /\b(?:vertical\w*|lodret\w*|wall|væg\w*)\b/;
    const refOf = q => {
      for (const t of [c.after(q, 45).split(/[.?;,]/)[0], c.sentence(q).join(' '), low]) {
        if (H.test(t) !== V.test(t)) return H.test(t) ? 'h' : 'v';
      }
      return null;
    };
    const angles = c.of('angle');
    if (rodMode) {
      if (angles.length === 1 && refOf(angles[0])) put('tcbTh', 'θ from vertical', refOf(angles[0]) === 'v' ? angles[0].siVal : 90 - angles[0].siVal, '°', 'angle', angles[0].rawText);
      const lens = c.of('pos');
      const Lq = lens.find(q => /^\s*long\b|^\s*lang\b/.test(c.after(q)) || /\b(?:length|længde\w*)\b[^.\d]{0,12}$/.test(c.before(q)));
      if (Lq) put('tcbL', 'L', Lq.siVal, 'm', 'pos', Lq.rawText);
      const dq = lens.find(q => q !== Lq && /^\s*(?:from|fra)\s+(?:the\s+)?(?:hinge|hængsl\w*)/.test(c.after(q)));
      if (dq) put('tcbD', 'd', dq.siVal, 'm', 'pos', dq.rawText);
    } else {
      const between = angles.length === 1 && /\bbetween\s+(?:the\s+)?(?:two\s+)?(?:cables|ropes|strings|wires|them)\b|\bmellem\s+(?:de\s+to\s+)?(?:snor|kab|tov|wire)\w*/.test(c.sentence(angles[0]).join(' '));
      const th = q => between ? 90 - q.siVal / 2 : refOf(q) === 'h' ? q.siVal : refOf(q) === 'v' ? 90 - q.siVal : null;
      const flat = /\bother\s+(?:\w+\s+)?(?:is\s+)?horizontal\b|\banden\s+(?:\w+\s+)?(?:er\s+)?vandret\b/.test(low);
      let t1 = null, t2 = null;
      if (angles.length === 2) [t1, t2] = angles.map(th);
      else if (angles.length === 1) {
        t1 = th(angles[0]);
        const sym = between || /\bsymmetr\w*/.test(low) || /\b(?:each|both|either|hver|begge)\b[^.?]{0,60}$/.test(c.before(angles[0], 80)) ||
          /^[^.?]{0,30}\b(?:each|hver)\b/.test(c.after(angles[0]));
        t2 = sym ? t1 : flat ? 0 : null;
      }
      if (t1 != null) put('tcbTh1', 'θ₁ from horizontal', t1, '°', 'angle', angles[0].rawText);
      if (t2 != null) put('tcbTh2', 'θ₂ from horizontal', t2, '°', 'angle', (angles[1] || angles[0]).rawText);
    }
    const mode = rodMode ? 'rod' : 'cables';
    return ownPlan(rawQuestion, card, TCB_INPUTS, fills, [{ id: 'tcbMode', value: mode, label: mode }]);
  }

  // ---- Accelerate from rest, then brake to rest (abOut): both accelerations are magnitudes ----
  const AB_INPUTS = ['abA1', 'abA2', 'abVal'];
  function planAccelBrakePrefill(rawQuestion, card) {
    const c = textCtx(rawQuestion), low = c.low;
    const fills = [], selects = [];
    const put = (id, label, v, unit, dim, raw) => fills.push(mkFill(id, label, v, unit, dim, raw));
    const UP = /\b(?:accelerat\w*|speeds?\s+up|accelerer\w*)\b/, DOWN = /\b(?:decelerat\w*|brak\w*|retard\w*|slow\w*|brems\w*|opbrems\w*|deceleration\w*)\b/;
    const a1 = [], a2 = [];
    for (const q of c.of('accel')) {
      const pre = c.before(q, 70), up = lastAt(UP, pre), down = lastAt(DOWN, pre);
      (q.siVal < 0 || down > up ? a2 : up >= 0 ? a1 : []).push(q);
    }
    if (a1.length === 1) put('abA1', 'a₁', Math.abs(a1[0].siVal), 'm/s²', 'accel', a1[0].rawText);
    if (a2.length === 1) put('abA2', 'a₂ (braking)', Math.abs(a2[0].siVal), 'm/s²', 'accel', a2[0].rawText);
    const TOTAL = /\b(?:total\w*|whole|entire|in\s+all|altogether|overall|i\s+alt|samlet|samlede|hele)\b/;
    const known = [
      ...c.of('time').filter(q => TOTAL.test(c.sentence(q).join(' ')) || /\b(?:takes?|lasts?|tager|varer)\s+$/.test(c.before(q, 12))).map(q => ['T', q, 'total time', 's']),
      ...c.of('pos').filter(q => TOTAL.test(c.sentence(q).join(' ')) || /\b(?:travels?|covers?|distance|kører|afstand\w*)\b[^.\d]{0,35}$/.test(c.before(q))).map(q => ['D', q, 'total distance', 'm']),
      ...c.of('vel').filter(q => q.siVal > 0 && /\b(?:max\w*|top|highest|peak|reach\w*|højeste|topfart\w*)\b/.test(c.sentence(q).join(' '))).map(q => ['v', q, 'max speed', 'm/s']),
    ];
    const coasts = /\b(?:constant\s+(?:speed|velocity)|coasts?|cruis\w*|konstant\s+(?:fart|hastighed))\b/.test(low);
    if (coasts) return ownPlan(rawQuestion, card, AB_INPUTS, []);
    if (known.length === 1) {
      const [mode, q, label, unit] = known[0];
      put('abVal', label, q.siVal, unit, q.dim, q.rawText);
      selects.push({ id: 'abKnown', value: mode, label });
    }
    return ownPlan(rawQuestion, card, AB_INPUTS, fills, selects);
  }

  // ---- Derivative card (dfOut): copy x(t) = … / θ(t) = … from the question, or leave the box blank ----
  const DF_INPUTS = ['dfF', 'dfY', 'dfT', 'dfR', 'dfN', 'dfTa', 'dfTb'];
  const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
  function mathText(raw) {
    return String(raw || '').slice(0, MAX_CHARS).replace(/[\u{1D400}-\u{1D7FF}]/gu, ch => ch.normalize('NFKC'))
      .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
      .replace(/\\theta\b/g, 'θ').replace(/\\(?:Phi|phi|varphi)\b/g, 'φ').replace(/\\(?:cdot|times)(?![A-Za-z])/g, '*')
      .replace(/\\(?:left|right|quad|,|;|!)/g, ' ').replace(/\\(sin|cos|tan|exp|ln|sqrt|pi)(?![A-Za-z])/g, ' $1 ')
      .replace(/\$|\\\(|\\\)|\\\[|\\\]/g, ' ').replace(/[−–]/g, '-').replace(/[·⋅×]/g, '*').replace(/π/g, ' pi ')
      .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^(' + [...m].map(ch => SUP[ch]).join('') + ')')
      .replace(/\^\s*\{([^{}]*)\}/g, '^($1)').replace(/\^\((\d+)\)/g, '^$1')
      .replace(/(\d),(\d)/g, '$1.$2');
  }
  // Reads an expression in t starting at s[from]; null unless it is complete and followed by ordinary text
  function readFormula(s, from) {
    const TOK = /(\s*)(\d+(?:\.\d+)?|(?:sin|cos|tan|exp|sqrt|ln)(?=\s*\()|pi(?![A-Za-z])|[et](?![A-Za-z])|[-+*/^()])/y;
    TOK.lastIndex = from;
    let out = '', prev = '', end = from, depth = 0, m;
    const operand = t => /^(?:\d|pi$|e$|t$|\))/.test(t);
    while ((m = TOK.exec(s)) !== null) {
      const [, gap, tok] = m;
      const starts = /^(?:\d|pi$|e$|t$|\(|sin|cos|tan|exp|sqrt|ln)/.test(tok);
      if (operand(prev) && starts) {
        // "3 t" is a product; "t^2 t in seconds" is the formula followed by prose
        if (gap && !/^\d/.test(prev) && prev !== ')') break;
        if (/^\d/.test(tok) && /^\d/.test(prev)) break;
        out += '*';
      }
      if (tok === '(') depth++;
      if (tok === ')' && --depth < 0) break;
      const unary = tok === '-' && (!prev || /^[-+*/(^]$/.test(prev));
      if (unary && prev === '^') return null;
      out += unary ? '-1*' : /^[-+]$/.test(tok) ? ` ${tok} ` : tok;
      prev = tok;
      end = TOK.lastIndex;
    }
    const rest = s.slice(end);
    const boundary = /^\s*$|^\s*[.,;:?!](?!\d)|^\s*(?:m|rad|meters?|metres?|cm|wb)(?![A-Za-z^*/])(?!\s*(?:[-+*/^(]|t\b))|^\s+t\s+(?:in|is|i|er)\b|^\s+(?!(?:omega|tau|alpha|beta|log|sin|cos|tan|exp|sqrt)\b)[A-Za-zæøå]{2,}(?![A-Za-zæøå^*(])/;
    if (depth !== 0 || !operand(prev) || !/(?<![a-z])t(?![a-z])/.test(out) || !boundary.test(rest)) return null;
    return { expr: out, end };
  }
  function planDerivPrefill(rawQuestion, card) {
    let s = mathText(rawQuestion);
    const found = new Map();
    const spans = [];
    let bad = false;
    for (const m of s.matchAll(/(?<![A-Za-z])(x|y|s|f|θ|theta|φ|Φ|phi|Phi)\s*\(\s*t\s*\)\s*=\s*/g)) {
      const name = m[1].replace(/^theta$/, 'θ').replace(/^(?:Φ|phi|Phi)$/, 'φ');
      const r = readFormula(s, m.index + m[0].length);
      if (!r || (found.has(name) && found.get(name) !== r.expr)) bad = true;
      else { found.set(name, r.expr); spans.push([m.index, r.end]); }
    }
    for (const [a, b] of spans.reverse()) s = s.slice(0, a) + ' ' + s.slice(b);
    const fills = [], selects = [], textFills = [];
    const main = [...found.keys()].filter(k => k !== 'y' || found.size === 1);
    if (!bad && main.length === 1) {
      const name = main[0];
      const kind = name === 'θ' ? 'theta' : name === 'φ' ? 'phi' : name === 'f' ? 'f' : 'x';
      textFills.push({ id: 'dfF', label: 'f(t)', value: found.get(name) });
      if (name !== 'y' && found.has('y')) textFills.push({ id: 'dfY', label: 'y(t)', value: found.get('y') });
      selects.push({ id: 'dfKind', value: kind, label: kind });
    }
    const times = new Set();
    for (const m of s.matchAll(/(?<![A-Za-z_])t\s*=\s*(\d+(?:\.\d+)?)(?!\s*(?:ms|min)\b)/g)) times.add(Number(m[1]));
    for (const m of s.matchAll(/\b(?:at|after|efter|ved|til|to)\s+(?:the\s+)?(?:(?:time|tiden|tidspunktet)\s+)?(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?|sek|sekunder)\b/gi)) times.add(Number(m[1]));
    if (times.size === 1) fills.push(mkFill('dfT', 't', [...times][0], 's', 'time', 't'));
    const qs = extractQuantities(rawQuestion).filter(q => !q.implicit);
    const radius = qs.filter(q => q.dim === 'pos');
    if (/\bradius|\bradien/i.test(rawQuestion) && radius.length === 1) fills.push(mkFill('dfR', 'R', radius[0].siVal, 'm', 'pos', radius[0].rawText));
    const turns = qs.filter(q => q.dim === 'count');
    if (turns.length === 1) fills.push(mkFill('dfN', 'N', turns[0].siVal, '', 'count', turns[0].rawText));
    return ownPlan(rawQuestion, card, DF_INPUTS, fills, selects, textFills);
  }

  // ---- Conical pendulum (conOut): with T or v given, θ is the unknown ----
  function fixConical(rawQuestion, card, p) {
    const c = textCtx(rawQuestion);
    // A rotor / drum question has no string: its angle box is not an unknown
    const rotor = /\b(?:rotor|drum|tromle|wall|væg\w*)\b/.test(c.low) && !/\b(?:string|pendul\w*|cord|rope|thread|snor\w*|tråd\w*)\b/.test(c.low);
    if (rotor || !p.fills.length || p.fills.some(f => f.id === 'conAng')) return p;
    const T = c.of('force').filter(q => /\b(?:tension|snorkraft\w*|spændkraft\w*|snorspænding\w*|trækkraft\w*|string\s+force)\b/.test(c.sentence(q).join(' ')));
    const v = c.of('vel').filter(q => q.siVal > 0);
    setFill(p, 'conAng', null);
    setFill(p, 'conT', T.length === 1 ? T[0].siVal : null, 'T', 'N', 'force', T.length === 1 ? T[0].rawText : '');
    setFill(p, 'conV', v.length === 1 ? v[0].siVal : null, 'v', 'm/s', 'vel', v.length === 1 ? v[0].rawText : '');
    // Turns per second fix the angle through the tension: T = mω²L
    const f = c.of('freq', 'rpm', 'angvel'), m = c.of('mass'), L = p.fills.find(x => x.id === 'conL');
    if (f.length === 1 && m.length === 1 && L && !T.length && !v.length) {
      const w = f[0].dim === 'freq' ? 2 * Math.PI * f[0].siVal : f[0].dim === 'rpm' ? f[0].siVal * Math.PI / 30 : f[0].siVal;
      setFill(p, 'conT', m[0].siVal * w * w * L.numValue, 'T', 'N', 'force', f[0].rawText, 'mω²L');
    }
    return p;
  }

  // ---- Particle hits a disk / cylinder (rcOut): the particle is m, the body is M_disk ----
  const RC_BODY = /\b(?:cylinder\w*|disk|disc|skive\w*|merry[\s-]?go[\s-]?round|karrusel\w*)\b/, RC_PART = /\b(?:bullet|projectile|particle|pellet|ball|clay|putty|lump|child|person|\w*kugle\w*|projektil\w*|partikel\w*|klump\w*|barn\w*)\b/;
  function fixRotColl(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), low = c.low;
    if (!RC_BODY.test(low) || !RC_PART.test(low)) return p;
    const role = q => {
      // "10 g bullet", "120 kg merry-go-round disk": the noun right after the number
      const next = c.after(q, 45).match(/^\s*(?:[a-zæøå-]+\s+){0,2}[a-zæøå-]+/);
      const noun = next ? next[0].split(/\b(?:into|onto|hits?|strikes?|rammer|ind|by|and|og)\b/)[0] : '';
      if (RC_BODY.test(noun)) return 'body';
      if (RC_PART.test(noun)) return 'part';
      const pre = c.before(q, 80), b = lastAt(RC_BODY, pre), m = lastAt(RC_PART, pre);
      return b > m ? 'body' : m > b ? 'part' : null;
    };
    const masses = c.of('mass'), body = masses.filter(q => role(q) === 'body'), part = masses.filter(q => role(q) === 'part');
    const lens = c.of('pos'), diam = q => /\bdiameter\w*\b[^.\d]{0,12}$/.test(c.before(q));
    const offAxis = q => /^\s*(?:from|fra)\s+(?:(?:the|its)\s+)?(?:axis|cent(?:er|re)|axle|aksen|centrum)/.test(c.after(q));
    const rad = lens.filter(q => !offAxis(q) && (diam(q) || /\b(?:radius|radien|r\s*=)\b[^.\d]{0,12}$/.test(c.before(q)) || RC_BODY.test(c.sentence(q).join(' '))));
    const R = rad.length === 1 ? rad[0].siVal * (diam(rad[0]) ? 0.5 : 1) : null;
    const M = body.length === 1 ? body[0] : null, m = part.length === 1 ? part[0] : null;
    for (const id of ['rcM', 'rcMtot', 'rcDcm', 'rcDiskM', 'rcDiskR', 'rcI']) p.fills = p.fills.filter(f => f.id !== id);
    p.clearIds.push('rcM', 'rcMtot', 'rcDcm', 'rcR', 'rcV', 'rcWf', 'rcDiskM', 'rcDiskR');
    if (m) setFill(p, 'rcM', m.siVal, 'm', 'kg', 'mass', m.rawText);
    if (M && R != null) {
      setFill(p, 'rcDiskM', M.siVal, 'M_disk', 'kg', 'mass', M.rawText);
      setFill(p, 'rcDiskR', R, 'R_disk', 'm', 'pos', rad[0].rawText);
    } else if (M) p.clearIds.push('rcI');
    const off = lens.find(offAxis);
    const rim = /\b(?:rim|edge|circumference|periphery|kant\w*|periferi\w*)\b/.test(low);
    setFill(p, 'rcR', off ? off.siVal : rim && R != null ? R : null, 'R⊥', 'm', 'pos', off ? off.rawText : 'at the rim');
    // ω right after the hit is the result; the particle speed is then the unknown
    const after = c.of('angvel').filter(q => /\b(?:after|following|efter)\b[^.]{0,60}$|\b(?:sammenstød\w*|system\w*)\b[^.]{0,60}$/.test(c.before(q, 110)));
    const v = c.of('vel');
    if (v.length === 1) setFill(p, 'rcV', v[0].siVal, 'v', 'm/s', 'vel', v[0].rawText);
    else {
      p.fills = p.fills.filter(f => f.id !== 'rcV');
      if (after.length === 1) {
        setFill(p, 'rcWf', after[0].siVal, 'ω_f', 'rad/s', 'angvel', after[0].rawText);
        p.fills = p.fills.filter(f => f.id !== 'rcW0');
      }
    }
    return p;
  }

  // ---- Conduction (htOut): a diameter only when named; a two-material rod needs both layers ----
  const MATERIAL = /\b(?:copper|kobber\w*|alumini?um\w*|steel|stål\w*|iron|jern\w*|brass|messing\w*|silver|sølv\w*|gold|guld\w*|glass|glas|wood|træ|brick|mursten\w*|concrete|beton\w*|insulation|isolering\w*|foam|skum|plastic|plast)\b/g;
  const matName = w => w.replace(/^kobber.*/, 'copper').replace(/^alumini.*/, 'aluminium').replace(/^stål.*/, 'steel').replace(/^jern.*/, 'iron').replace(/^messing.*/, 'brass').replace(/^sølv.*/, 'silver');
  function fixHeat(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), low = c.low;
    if (p.fills.some(f => f.id === 'htDiam') && !/\b(?:diameter\w*|radius|radien)\b/.test(low)) setFill(p, 'htDiam', null);
    const mats = [...low.matchAll(MATERIAL)].map(m => ({ name: matName(m[0]), at: m.index, end: m.index + m[0].length }));
    const ks = c.of('thermcond');
    const layered = ks.length >= 2 || new Set(mats.map(m => m.name)).size >= 2 ||
      /\b(?:two|to)\s+(?:\w+\s+)?(?:layers|materials|pieces|sections|parts|lag|materialer|stykker|dele)\b/.test(low);
    for (const [dim, id, label, unit, k] of [['time', 'htTime', 't', 's', 1], ['latent', 'htLatent', 'L', 'kJ/kg', 1e-3]]) {
      const l = c.of(dim);
      if (l.length === 1) setFill(p, id, l[0].siVal * k, label, unit, dim, l[0].rawText);
    }
    if (!layered) return p;
    const blank = () => { for (const id of ['htK', 'htD', 'htK2']) setFill(p, id, null); return p; };
    const lens = c.of('pos');
    if (ks.length !== 2 || lens.length !== 2) return blank();
    // Material of a thickness: "0.50 m of copper", else the closest one named before it in the sentence
    const matOf = q => {
      const next = c.after(q, 30).match(/^\s*(?:(?:thick|long|layer|lag|tyk\w*|lang\w*)\s+)?(?:(?:of|af)\s+)?([a-zæøå]+)/);
      const hit = next && [...next[1].matchAll(MATERIAL)][0];
      if (hit) return matName(hit[0]);
      const pre = [...c.sentence(q)[0].matchAll(MATERIAL)].pop();
      return pre ? matName(pre[0]) : null;
    };
    const kMat = q => { const pre = [...c.sentence(q)[0].matchAll(MATERIAL)].pop(); return pre ? matName(pre[0]) : null; };
    let layers = lens.map(q => ({ d: q.siVal, mat: matOf(q), dq: q }));
    const resp = /\b(?:respectively|henholdsvis)\b/.test(c.sentence(ks[0]).join(' '));
    if (!mats.length) layers.forEach((l, i) => { l.k = ks[i].siVal; });
    else {
      let order;
      if (resp) {
        const [a, b] = c.sentence(ks[0]), start = low.indexOf(a + ks[0].rawText.toLowerCase());
        order = [...new Set([...low.slice(start, start + a.length + ks[0].rawText.length + b.length).matchAll(MATERIAL)].map(m => matName(m[0])))];
      } else order = ks.map(kMat);
      if (order.length !== 2 || layers[0].mat === layers[1].mat) return blank();
      for (const l of layers) {
        const i = order.indexOf(l.mat);
        if (i < 0) return blank();
        l.k = ks[i].siVal;
      }
    }
    // Layer 1 is the one on the hot side (it sets the junction temperature)
    const temps = c.of('temp');
    const hot = temps.length === 2 ? Math.max(temps[0].siVal, temps[1].siVal) : null;
    let known = false;
    for (const q of temps) {
      const [a, b] = c.sentence(q), end = [...`${a} ${b}`.matchAll(/([a-zæøå]+?)(?:\s+(?:end|side)\b|-?enden?\b|s?enden\b)/g)];
      const name = end.length === 1 && [...end[0][1].matchAll(MATERIAL)][0];
      if (!name || hot == null) continue;
      const i = layers.findIndex(l => l.mat === matName(name[0]));
      if (i < 0) continue;
      if ((q.siVal === hot) !== (i === 0)) layers = [layers[1], layers[0]];
      known = true;
      break;
    }
    if (!known && /\b(?:junction|interface|joint|samling\w*|grænse\w*|overgang\w*)\b/.test(low)) return blank();
    setFill(p, 'htK', layers[0].k, 'k₁', 'W/(m·K)', 'thermcond', ks[0].rawText);
    setFill(p, 'htD', layers[0].d, 'd₁', 'm', 'pos', layers[0].dq.rawText);
    p.clearIds = p.clearIds.filter(id => id !== 'htK2');
    p.textFills = [...(p.textFills || []), { id: 'htK2', label: 'k₂, d₂', value: `${cleanNum(layers[1].k)}, ${cleanNum(layers[1].d)}` }];
    return p;
  }

  // ---- Elliptical orbit (ellOut): only an astronomical mass is the central body ----
  function fixEllipse(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), low = c.low;
    p.fills = p.fills.filter(f => f.id !== 'ellM');
    p.clearIds = p.clearIds.filter(id => id !== 'ellM');
    if (/\b(?:altitudes?|above\s+(?:the\s+)?(?:\w+'?s?\s+)?(?:surface|ground)|højde\w*|over\s+(?:\w+\s+)?overfladen)\b/.test(low)) {
      setFill(p, 'ellRp', null); setFill(p, 'ellRa', null);
    }
    const big = c.of('mass').filter(q => q.siVal > 1e10);
    const sun = /\b(?:the\s+sun(?!-)|solen)\b|\b(?:around|about|omkring|om)\s+(?:the\s+)?sun\b/.test(low);
    const earth = /\b(?:earth(?:'s)?|jorden\w*)\b/.test(low);
    if (big.length === 1) {
      setSelect(p, 'ellBody', 'custom', 'Custom M');
      p.fills.push(mkFill('ellM', 'M', big[0].siVal, 'kg', 'mass', big[0].rawText));
    } else if (!big.length && sun) setSelect(p, 'ellBody', 'sun', 'Sun');
    else if (!(!big.length && earth)) p.clearIds.push('ellM');
    return p;
  }

  // ---- Stacked blocks (stkOut): top block tied to the wall; which mass is on top ----
  function fixStack(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), low = c.low;
    const TOP = /(?<![a-zæøå])(?:top|upper|øverste|øvre)\b/, BOTTOM = /\b(?:bottom|lower|nederste|nedre|underste)\b/;
    const tied = /(?<![a-zæøå])(?:top|upper|øverste|øvre)\b(?:[^.?]|\.\d){0,60}\b(?:tied|attached|fastened|anchored|connected|held|fixed|bundet|fastgjort|fastholdt|holdes)\b(?:[^.?]|\.\d){0,50}\b(?:wall|væg\w*)\b|\b(?:wall|væg\w*)\b(?:[^.?]|\.\d){0,40}\b(?:tied|attached|connected|bundet|fastgjort)\b(?:[^.?]|\.\d){0,30}(?<![a-zæøå])(?:top|upper|øverste|øvre)\b/.test(low);
    // "a 2 kg block tied to a wall rests on a 5 kg block": the tied block is the one resting on the other
    const W = String.raw`(?:[^.?]|\.\d)`;
    const rests = new RegExp(String.raw`\b(?:tied|attached|fastened|connected|bundet|fastgjort)\b${W}{0,30}\b(?:wall|væg\w*)\b${W}{0,50}\b(?:rests?|sits?|lies|is\s+placed|stands|hviler|ligger|står)\s+(?:on|oven\s*på|på)(?![a-zæøå])`).test(low) && !BOTTOM.test(low.split(/\b(?:tied|attached|fastened|connected|bundet|fastgjort)\b/)[0]);
    // A wall tie on the lower block (or one not understood) is a setup this card cannot solve
    if (!tied && !rests && /\b(?:tied|attached|fastened|anchored|bundet|fastgjort)\b(?:[^.?]|\.\d){0,40}\b(?:wall|væg\w*)\b/.test(low)) return emptyPlan(card);
    if (tied || rests) {
      // One coefficient "at both surfaces" is also the floor's; the example values must not stand in for it
      const mus = p.fills.find(f => f.id === 'stkMus' || f.id === 'stkMuk'), all = /\b(?:both|all|each|every|begge|alle)\s+(?:\w+\s+)?(?:surfaces?|contacts?|interfaces?|overflader|flader|kontaktflader)\b/.test(low);
      if (mus && all) for (const [id, label] of [['stkMus', 'μ_s'], ['stkMuk', 'μ_k'], ['stkMuf', 'μ floor']]) if (!p.fills.some(f => f.id === id)) setFill(p, id, mus.numValue, label, '', 'mu', mus.rawText, 'same coefficient');
      setSelect(p, 'stkCount', '2', '2 blocks');
      setSelect(p, 'stkWhich', 'tied', 'top tied to wall');
    }
    // "frictionless floor" is about the floor when the blocks have their own coefficient
    const mus = c.of('mu'), sOnly = mus.find(q => q.roles.has('static')), kOnly = mus.find(q => q.roles.has('kinetic')), any = mus.find(q => !q.roles.has('static') && !q.roles.has('kinetic'));
    if (mus.length && !tied && !rests && /\b(?:frictionless|smooth|glat|gnidningsfri\w*|friktionsfri\w*)\b/.test(low)) {
      const st = sOnly || any || kOnly, ki = kOnly || any || sOnly;
      setFill(p, 'stkMus', st.siVal, 'μ_s', '', 'mu', st.rawText);
      setFill(p, 'stkMuk', ki.siVal, 'μ_k', '', 'mu', ki.rawText);
      setFill(p, 'stkMuf', 0, 'μ floor', '', 'mu', '', 'frictionless floor');
    }
    const masses = c.of('mass');
    if (masses.length !== 2 || p.selects.some(s => s.id === 'stkCount' && s.value === '3')) return p;
    // "Block A ... sits on (top of) block B", with the force on A or B
    const NAME = String.raw`(?:[Bb]lock|[Bb]ox|[Cc]rate|[Bb]ody|[Kk]lods|[Kk]asse|[Ll]egeme)\s+([A-Z])(?![A-Za-zæøå])`;
    const on = c.s.match(new RegExp(NAME + String.raw`(?:[^.?]|\.\d){0,40}?(?:sits|rests|lies|stands|is\s+(?:placed|put)|on\s+top|ligger|står|hviler|placeret|placeres)(?:[^.?]|\.\d){0,20}?\b(?:on|på|of|oven\s*på)\s+(?:block\s+|box\s+|klods\s+|kasse\s+|body\s+)?([A-Z])(?![A-Za-zæøå])`));
    if (on && on[1] !== on[2]) {
      const owner = q => { let n = null; for (const m of c.s.slice(0, q.pos).matchAll(new RegExp(NAME + String.raw`|\bm_?([AB])\b`, 'g'))) n = m[1] || m[2]; return n; };
      const top = masses.find(q => owner(q) === on[1]), bottom = masses.find(q => owner(q) === on[2]);
      if (top && bottom && top !== bottom) {
        setFill(p, 'stkMt', top.siVal, 'm₁ (top)', 'kg', 'mass', top.rawText);
        setFill(p, 'stkMb', bottom.siVal, 'm₃ (bottom)', 'kg', 'mass', bottom.rawText);
        const pull = c.s.match(/\b(?:pulls?|pushes|pulled|(?:acts?|applied|exerted|virker)\s+(?:on|to|på)|trækker\s+i|skubber\s+(?:på|til))\s+(?:block\s+|box\s+|klods\s+|kasse\s+)?([A-Z])(?![A-Za-zæøå])/);
        if (pull && (pull[1] === on[1] || pull[1] === on[2])) setSelect(p, 'stkWhich', pull[1] === on[1] ? 'top' : 'bottom', `F on ${pull[1]}`);
        return p;
      }
    }
    const role = q => {
      if (/^\s*(?:\w+\s+){0,3}?(?:on\s+top\s+of|oven\s*på)\b/.test(c.after(q))) return 'top';
      const pre = c.clause(q)[0], t = lastAt(TOP, pre), b = lastAt(BOTTOM, pre);
      return t > b ? 'top' : b > t ? 'bottom' : null;
    };
    const roles = masses.map(role);
    // "2 kg on top of 5 kg": the second one is underneath
    if (/^\s*(?:\w+\s+){0,3}?(?:on\s+top\s+of|oven\s*på)\b/.test(c.after(masses[0]))) roles.splice(0, 2, 'top', 'bottom');
    if (!roles.some(Boolean)) return p;
    const top = roles[0] === 'top' || roles[1] === 'bottom' ? 0 : 1;
    const clash = roles[0] && roles[0] === roles[1];
    setFill(p, 'stkMt', clash ? null : masses[top].siVal, 'm₁ (top)', 'kg', 'mass', masses[top].rawText);
    setFill(p, 'stkMb', clash ? null : masses[1 - top].siVal, 'm₃ (bottom)', 'kg', 'mass', masses[1 - top].rawText);
    return p;
  }

  // ---- Elevator (pulOut): cabin is m1, person is m2, a scale reading goes in its own box ----
  function fixElevator(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), low = c.low;
    if (!p.selects.some(s => s.id === 'pulType' && s.value === 'elevator')) return p;
    const aFill = p.fills.find(f => f.id === 'pulMu');
    if (aFill) aFill.label = 'a (+ = up)';
    const PERSON = /\b(?:person\w*|man|woman|child|boy|girl|student|passenger\w*|you|mand\w*|kvinde\w*|dreng\w*|pige\w*|barn\w*|passager\w*|du|your|din|dit)\b/;
    const CAB = /\b(?:elevator\w*|lift\w*|cab|cabin|kabine\w*)\b/;
    const SCALE = /\b(?:scale|reads?|reading|shows?|badevægt\w*|vægten|viser)\b/;
    const readings = c.of('force', 'mass').filter(q => SCALE.test(c.clause(q)[0]) && !/\b(?:mass|masse\w*|weighs|vejer)\b[^.\d]{0,12}$/.test(c.before(q)));
    const scale = readings.filter(q => q.dim === 'force');
    const masses = c.of('mass').filter(q => !readings.includes(q));
    const role = q => {
      const next = c.after(q, 25).match(/^\s*([a-zæøå]+)/);
      if (next && PERSON.test(next[1])) return 'person';
      if (next && CAB.test(next[1])) return 'cab';
      const pre = c.before(q, 70), a = lastAt(PERSON, pre), b = lastAt(CAB, pre);
      return a > b ? 'person' : b > a ? 'cab' : null;
    };
    const person = masses.filter(q => role(q) === 'person'), cab = masses.filter(q => role(q) === 'cab');
    const needsTension = /\b(?:tension|cable|wire|kabel\w*|snor\w*|wiren)\b/.test(low);
    if (person.length === 1 || cab.length === 1) {
      setFill(p, 'pulM2', person.length === 1 ? person[0].siVal : null, 'm (person)', 'kg', 'mass', person.length === 1 ? person[0].rawText : '');
      if (cab.length === 1) setFill(p, 'pulM1', cab[0].siVal, 'M (cabin)', 'kg', 'mass', cab[0].rawText);
      else if (!needsTension) setFill(p, 'pulM1', 0, 'M cabin not stated, set to', 'kg', 'mass', 'not given', 'not given: ignore the tensions');
      else setFill(p, 'pulM1', null);
    }
    if (scale.length === 1) setFill(p, 'pulScale', scale[0].siVal, 'scale N', 'N', 'force', scale[0].rawText);
    else if (readings.length) {
      p.clearIds.push('pulScale');
      p.message = 'Enter the scale reading in newtons (a reading in kg times g).';
    }
    return p;
  }

  const g0 = rawQuestion => { const g = extractGravity(rawQuestion); return g != null ? g : typeof PHYS !== 'undefined' ? PHYS.g : 9.82; };
  const planNothing = (p, message) => ({ ...p, fills: [], textFills: [], selects: [], checks: [], clearIds: [], message });

  // ---- Several resistors (ohmOut has one R box): put in the equivalent resistance ----
  const parallelR = rs => 1 / rs.reduce((a, q) => a + 1 / q.siVal, 0), seriesR = rs => rs.reduce((a, q) => a + q.siVal, 0);
  function fixOhm(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), rs = c.of('resist').filter(q => q.siVal > 0);
    if (rs.length < 2 || !p.fills.some(f => f.id === 'ohmR')) return p;
    const par = /\bparallel\w*/.test(c.low), ser = /\b(?:series|serie(?:n|forbind\w*|kobl\w*)?|internal\s+resistance|indre\s+(?:modstand|resistans))\b/.test(c.low);
    const text = rs.map(q => q.rawText).join(par ? ' ∥ ' : ' + ');
    if (!par && !ser) return p; // the unused-number warning names the others
    if (par && ser) {
      setFill(p, 'ohmR', null);
      p.message = 'The question has several resistors. Work out the equivalent resistance and enter it as R.';
    } else setFill(p, 'ohmR', par ? parallelR(rs) : seriesR(rs), par ? 'R parallel' : 'R in series', 'Ω', 'resist', text, text);
    return p;
  }
  function planResNet(rawQuestion, card) {
    const rs = textCtx(rawQuestion).of('resist').filter(q => q.siVal > 0);
    return ownPlan(rawQuestion, card, [], [], [], rs.length ? [{ id: 'resList', label: 'Resistors', value: rs.map(q => cleanNum(q.siVal)).join(', ') }] : []);
  }

  // Put q in box `id`, keeping the unit the base plan chose for it ("72 km/h" stays 72 km/h)
  function placeFill(p, q, id, label, unit) {
    const f = p.fills.find(x => x.rawText === q.rawText && !x.implicit);
    if (f && f.id === id) return;
    if (!f) { setFill(p, id, q.siVal, label, unit, q.dim, q.rawText); return; }
    p.fills = p.fills.filter(x => x !== f && x.id !== id);
    p.clearIds = p.clearIds.filter(x => x !== id);
    p.fills.push({ ...f, id, label, unitSelectId: f.unitSelectId ? id + 'u' : null });
  }

  // ---- Constant acceleration (suvOut): a distance is a displacement, "stops" is v = 0, a dropped body falls with g ----
  const TO_REST = /\b(?:(?:to|til)\s+(?:a\s+|full\s+|complete\s+)*(?:rest|stop|halt|standstill|hvile|stilstand|standsning)|stops|until\s+it\s+stops|comes?\s+to\s+(?:a\s+)?(?:rest|stop|halt)|stopping\s+(?:distance|time)|(?:den|det|bilen|toget)?\s*(?:står\s+stille|standser|stopper)|bremselængde\w*)\b/;
  const FROM_REST = /\b(?:(?:from|fra)\s+(?:rest|hvile|stilstand)|(?:is|starts?|was|er|initially)\s+(?:initially\s+)?(?:at|i)\s+(?:rest|hvile)|starts?\s+at\s+rest)\b/;
  const DROPPED = /\b(?:dropped|drops|falls\s+(?:freely|from)|free(?:ly)?\s+fall\w*|let\s+go|released|slippes|slipper|tabes|falder\s+(?:frit|fra|ned)|frit\s+fald)\b/;
  function fixSuvat(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), low = c.low, pos = c.of('pos'), vel = c.of('vel'), acc = c.of('accel');
    if (pos.some(q => q.roles.has('radius') || q.roles.has('diameter'))) { p.fills = p.fills.filter(f => f.id !== 'suvX0' && f.id !== 'suvX'); return p; }
    if (!p.fills.length || pos.length > 1 || vel.length > 2 || acc.length > 1 || c.of('angle').length) return p;
    const start = pos.length && (/^x_?0$/i.test(pos[0].rawSymbol || '') || /\b(?:initial\s+position|starts?\s+(?:at|from)\s+(?:the\s+)?(?:position|x|a\s+position)|begyndelsesposition\w*|startposition\w*|ahead|foran|head\s*start)\b/.test(low));
    const drop = DROPPED.test(low) && !/\b(?:thrown|kastes|incline\w*|ramp|slope|spring|acceleration\s+of)\b|skråplan/.test(low) && !acc.length && !c.of('force').length;
    if (pos.length && !start) {
      placeFill(p, pos[0], 'suvX', 'x', 'm');
      setFill(p, 'suvX0', 0, 'x₀', 'm', 'pos', '', 'start');
    }
    if (drop) {
      p.fills = p.fills.filter(f => f.id !== 'suvA');
      p.fills.push({ ...mkFill('suvA', 'a', g0(rawQuestion), 'm/s²', 'accel', '', 'free fall, down is positive'), useG: extractGravity(rawQuestion) == null ? 1 : 0 });
      if (!vel.length || !/\b(?:initial|with\s+a\s+(?:speed|velocity)|begyndelses\w*|fart\s+på)\b/.test(low)) setFill(p, 'suvV0', 0, 'v₀', 'm/s', 'vel', '', 'dropped');
    }
    // Straight up: the speed is 0 at the top
    if (!pos.length && vel.length === 1 && !acc.length && !c.of('time').length && /\b(?:thrown|shot|launched|fired|kicked|tossed|throws|jumps?|kastes|kastet|skydes)\b[^.?]{0,40}\b(?:vertically|straight\s+up\w*|upwards?|lodret)\b/.test(low) &&
        /\b(?:how\s+high|(?:max\w*|greatest|highest)\s+(?:height|point|altitude)|hvor\s+højt?|(?:maksimal\w*|største)\s+højde|højeste\s+punkt)(?![a-zæøå])/.test(low)) {
      placeFill(p, vel[0], 'suvV0', 'v₀', 'm/s');
      setFill(p, 'suvV', 0, 'v', 'm/s', 'vel', '', 'at the top');
      p.fills.push({ ...mkFill('suvA', 'a', -g0(rawQuestion), 'm/s²', 'accel', '', 'gravity, up is positive'), useG: extractGravity(rawQuestion) == null ? true : 0 });
      p.clearIds = p.clearIds.filter(x => x !== 'suvA');
      return p;
    }
    const from = FROM_REST.test(low), to = TO_REST.test(low.replace(new RegExp(FROM_REST.source, 'g'), ' '));
    if (to && !from && vel.length === 1) {
      placeFill(p, vel[0], 'suvV0', 'v₀', 'm/s');
      setFill(p, 'suvV', 0, 'v', 'm/s', 'vel', '', 'comes to rest');
    } else if (from && !to && !vel.some(q => q.siVal === 0)) {
      if (vel.length === 1) placeFill(p, vel[0], 'suvV', 'v', 'm/s');
      setFill(p, 'suvV0', 0, 'v₀', 'm/s', 'vel', '', 'from rest');
    } else if (!from && !to && !drop && vel.length === 1 && !acc.length && !c.of('force', 'mass').length && pos.length + c.of('time').length === 1 &&
        !/\b(?:accelerat\w*|decelerat\w*|speeds?\s+up|slows?|brak\w*|thrown|kastes|brems\w*|accelerer\w*)\b/.test(low)) {
      setFill(p, 'suvA', 0, 'a', 'm/s²', 'accel', '', 'constant speed');
    }
    return p;
  }

  // ---- Energy card (enOut): only a height may land in y₁ / y₂ ----
  function fixEnergy(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), low = c.low, pos = c.of('pos'), ang = c.of('angle'), vel = c.of('vel');
    const inY = p.fills.filter(f => (f.id === 'enY1' || f.id === 'enY2') && !f.implicit);
    const src = f => pos.find(q => q.rawText === f.rawText);
    const HIGH = /\b(?:heights?|high|altitude|above|below|higher|lower|drops?|dropped|falls?|fell|falling|lift\w*|rais\w*|rise\w*|climb\w*|uphill|downhill|up|down|vertical\w*|tall|top|cliff|tower|deep|lodret\w*|op|ned|over|under|dyb\w*|top\w*)\b|højde|højt|høj|hæve|falde|slippes/;
    if (inY.length === 1 && src(inY[0])) {
      const f = inY[0], q = src(f), pre = c.before(q, 45), post = c.after(q, 30);
      const isLen = !q.roles.has('height') && !/^\s*(?:high|tall|høj|above|vertical|up\b|down\b)/.test(post);
      const slope = /\b(?:inclined?|slope|ramp|slide|hill|rampe\w*|bakke\w*)\b|skråplan|skråning/.test(low);
      const pend = /\bpendul\w*|\bswing\w*|\bsvinger\b/.test(low);
      if (isLen && pend && (q.roles.has('length') || /\b(?:long|length|lang|længde\w*|string|rope|snor\w*)\b/.test(pre + post))) {
        const a = ang.length === 1 && /\b(?:vertical|lodret)\b/.test(low) && !/\bhorizontal\b|\bvandret\b/.test(low) ? ang[0] : null;
        if (a) setFill(p, 'enY1', q.siVal * (1 - Math.cos(a.siVal * Math.PI / 180)), 'y₁', 'm', 'pos', `${q.rawText} ${a.rawText}`, 'L(1 − cosθ)');
        else setFill(p, f.id, null);
      } else if (isLen && slope && ang.length === 1 && (q.roles.has('length') || q.roles.has('distance') || /\b(?:down|up|along|long|length|slides?|ned|op|langs|længde\w*)\b/.test(pre + post))) {
        const h = q.siVal * Math.sin(ang[0].siVal * Math.PI / 180), up = /\b(?:up|op\s+ad)\s+(?:the|a|an|et|en)?\s*(?:\w+\s+)?(?:incline|slope|ramp|hill|skråplan\w*|bakke\w*)/.test(low);
        setFill(p, up ? 'enY1' : 'enY2', 0, up ? 'y₁' : 'y₂', 'm', 'pos', '', 'lowest point');
        setFill(p, up ? 'enY2' : 'enY1', h, up ? 'y₂' : 'y₁', 'm', 'pos', `${q.rawText} ${ang[0].rawText}`, 'L·sinθ');
      } else if (/\b(?:spring|fjeder\w*)\b/.test(low) && /\b(?:amplitude\w*|compress\w*|stretch\w*|extend\w*|displaced|sammentryk\w*|sammenpres\w*|strækkes|strakt|udsving\w*|trækkes)\b[^.]{0,30}$/.test(pre) && !p.fills.some(x => x.id === 'enX1' || x.id === 'enX2')) {
        setFill(p, f.id, null);
        setFill(p, 'enX1', q.siVal, 'x₁', 'm', 'pos', q.rawText);
        setFill(p, 'enY1', 0, 'y₁', 'm', 'pos', '', 'same height');
      } else if (isLen && !HIGH.test(c.sentence(q).join(' '))) {
        setFill(p, f.id, null);
        p.message = q.roles.has('radius') || q.roles.has('diameter') ? 'For a turning body, enter its moment of inertia I (a solid disk has ½mr²).'
          : `${q.rawText} is not stated as a height, so no height was filled in.`;
      }
    }
    // Kinetic energy alone: K = ½mv² with both heights equal
    const E = c.of('energy'), kin = /\b(?:kinetic\s+energy|kinetisk\w*\s+energi\w*|bevægelsesenergi\w*)\b/.test(low);
    if (kin && !pos.length && c.of('mass').length === 1 && !/\b(?:spring|fjeder\w*|friction|work|arbejde|gnidning\w*|heat|varme)\b/.test(low)) {
      const flat = () => { setFill(p, 'enY1', 0, 'y₁', 'm', 'pos', '', 'same height'); setFill(p, 'enY2', 0, 'y₂', 'm', 'pos', '', 'same height'); };
      if (vel.length === 1 && !E.length) {
        flat(); setFill(p, 'enV1', vel[0].siVal, 'v₁', 'm/s', 'vel', vel[0].rawText); setFill(p, 'enV2', null); setSelect(p, 'enVu', null);
        setFill(p, 'enW', 0, 'W_other', 'J', 'energy', '', 'none');
      } else if (E.length === 1 && !vel.length) {
        flat(); setFill(p, 'enV1', 0, 'v₁', 'm/s', 'vel', '', 'from rest'); setFill(p, 'enV2', null);
        setFill(p, 'enW', E[0].siVal, 'W_other', 'J', 'energy', E[0].rawText, 'K gained from rest');
      }
    }
    return p;
  }

  // ---- Projectile (projOut): straight up is 90° ----
  function fixProj(rawQuestion, card, p) {
    const c = textCtx(rawQuestion);
    if (!c.of('angle').length && !p.fills.some(f => f.id === 'projAng') &&
        /\b(?:thrown|shot|launched|fired|kicked|tossed|throws|kastes|kastet|skydes|affyres)\b[^.?]{0,40}\b(?:vertically|straight\s+up\w*|lodret\s+op\w*|lodret)\b(?!\s+down)/.test(c.low)) setFill(p, 'projAng', 90, 'θ₀', '°', 'angle', '', 'straight up');
    return p;
  }
  // ---- Two objects meeting: a question about one object is another card's ----
  function fixMeet(rawQuestion, card, p) {
    const second = p.fills.some(f => /^m2(?:X0|V0|A)$/.test(f.id));
    return p.fills.length && !second ? planNothing(p, 'This card compares two moving objects. The question describes one: use the constant-acceleration or projectile card.') : p;
  }

  // ---- Work and power (wpOut): lifting at constant speed takes F = mg along the motion ----
  function fixWork(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), m = c.of('mass');
    if (m.length !== 1 || c.of('force', 'accel').length || !/\b(?:lift\w*|raise[sd]?|hoist\w*|climb\w*|gains?|elevator|crane|løfte\w*|løftes|kran\w*|klatre\w*|trapp\w*)\b|hæve/.test(c.low)) return p;
    setFill(p, 'wpF', m[0].siVal * g0(rawQuestion), 'F', 'N', 'force', m[0].rawText, 'mg');
    setFill(p, 'wpAng', 0, 'φ', '°', 'angle', '', 'along the motion');
    return p;
  }

  // ---- "A ball at rest is struck by a 0.30 kg ball": the moving one is object 1 ----
  function fixCollision(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), m = c.of('mass').filter((q, i, all) => all.findIndex(x => x.siVal === q.siVal) === i), v = c.of('vel');
    // One speed written twice, with the other body at rest: the repeat is not the second body's speed
    const f1 = p.fills.find(f => f.id === 'colV1'), f2 = p.fills.find(f => f.id === 'colV2');
    if (f1 && f2 && f1.numValue && f1.numValue === f2.numValue && /\b(?:at\s+rest|stationary|i\s+hvile|stillestående)\b/.test(c.low) && new Set(v.map(q => Math.abs(q.siVal)).filter(Boolean)).size === 1) {
      setFill(p, 'colV2', 0, 'v₂', 'm/s', 'vel', '', 'at rest');
      return p;
    }
    if (m.length !== 2 || v.length !== 1 || !/\b(?:(?:at\s+rest|stationary)\b[^.;?]{0,30}\b(?:struck|hit)\s+(?:\w+\s+){0,3}?by|(?:i\s+hvile|stillestående)\b[^.;?]{0,30}\brammes\s+(?:\w+\s+){0,3}?af)\b/.test(c.low) || !(m[0].pos < v[0].pos && m[1].pos < v[0].pos)) return p;
    setFill(p, 'colM1', m[1].siVal, 'm₁ (moving)', 'kg', 'mass', m[1].rawText);
    setFill(p, 'colM2', m[0].siVal, 'm₂ (at rest)', 'kg', 'mass', m[0].rawText);
    setFill(p, 'colV1', Math.abs(v[0].siVal), 'v₁', 'm/s', 'vel', v[0].rawText);
    setFill(p, 'colV2', 0, 'v₂', 'm/s', 'vel', '', 'at rest');
    return p;
  }

  // ---- Moment of inertia (moiOut): pick the shape; the card's example parts are cleared first ----
  function fixInertia(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), low = c.low;
    const rod = /\b(?:rod|stick|bar|beam|stang\w*|stav\w*|bjælke\w*)\b/.test(low), end = /\b(?:about|at|around|round|through|from|om|i|gennem)\s+(?:(?:one|its|the|an|en|den|sin)\s+){0,2}?(?:ene\s+)?end(?:e|en)?\b/.test(low);
    const kinds = [[/\b(?:hollow\s+sphere|spherical\s+shell|kugleskal\w*|hul\s+kugle)\b/, 'shell', 'Spherical shell'], [/\b(?:sphere|ball|kugle\w*)\b/, 'sphere', 'Solid sphere'],
      [/\b(?:hoop|thin\s+ring|ring\w*|tynd\w*\s+cylinder\w*)\b/, 'hoop', 'Thin hoop'], [/\b(?:disk|disc|cylinder\w*|skive\w*)\b/, 'disk', 'Solid disk']].filter(([re]) => re.test(low));
    const shape = rod && !kinds.length ? [null, end ? 'rod_e' : 'rod_c', end ? 'Rod about its end' : 'Rod about its center'] : !rod && kinds.length && (kinds.length === 1 || kinds[0][1] === 'shell') ? kinds[0] : null;
    if (!shape || c.of('mass').length !== 1 || c.of('pos').length !== 1) return p;
    setSelect(p, 'moiShape', shape[1], shape[2]);
    p.resetParts = true;
    return p;
  }

  // ---- Beam on two supports at its ends: loads go in the list, not in the support boxes ----
  function fixBeam(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), low = c.low;
    const ends = /\b(?:supports?|supported|pillars?|trestles?|understøtte\w*)\b[^.]{0,40}\b(?:(?:at|in)\s+(?:its|both|the|each)\s+(?:two\s+)?ends?|i\s+(?:begge|hver)\s+ende\w*)\b|\bsupported\s+at\s+(?:its|both|the)\s+ends\b/.test(low);
    if (!ends || p.selects.some(x => x.id === 'eqMode')) return p;
    const L = c.of('pos').find(q => q.roles.has('length') || /^\s*(?:long|lang|uniform|homogen|beam|plank|bjælke)/.test(c.after(q)));
    const at = c.of('pos').filter(q => q !== L && /^\s*(?:from|fra)\s+(?:the\s+|its\s+|den\s+)?(left|right|venstre|højre)\b/.test(c.after(q)));
    const loads = c.of('force', 'mass').filter(q => !/\b(?:beam|plank|bjælke\w*)\b[^.]{0,30}$/.test(c.sentence(q)[0]));
    if (!L || !at.length || at.length !== loads.length) {
      for (const id of ['eqXa', 'eqXb']) p.fills = p.fills.filter(f => f.id !== id);
      return p;
    }
    setFill(p, 'eqL', L.siVal, 'L', 'm', 'pos', L.rawText);
    setFill(p, 'eqXa', 0, 'x_A', 'm', 'pos', '', 'left end');
    setFill(p, 'eqXb', L.siVal, 'x_B', 'm', 'pos', '', 'right end');
    const g = g0(rawQuestion);
    p.textFills = [...(p.textFills || []), { id: 'eqLoads', label: 'Loads (N, m)', value: loads.map((q, i) => {
      const x = /^\s*(?:from|fra)\s+(?:the\s+|its\s+|den\s+)?(?:right|højre)/.test(c.after(at[i])) ? L.siVal - at[i].siVal : at[i].siVal;
      return `${cleanNum(q.dim === 'mass' ? q.siVal * g : q.siVal)}, ${cleanNum(x)}`;
    }).join('\n') }];
    return p;
  }

  // ---- Hot and cold water (mixOut): both bodies have water's specific heat ----
  function fixMixing(rawQuestion, card, p) {
    const c = textCtx(rawQuestion);
    if (c.of('specheat').length || c.of('mass').length !== 2 || p.selects.some(x => x.id === 'mixMode') || !/\b(?:water|vand)\b/.test(c.low) || /\b(?:metal\w*|block|klods|unknown|ukendt|oil|olie|coffee|tea|milk)\b/.test(c.low) || MATERIAL.test(c.low)) return p;
    setFill(p, 'mixC1', 4186, 'c₁', 'J/(kg·K)', 'specheat', '', 'water');
    setFill(p, 'mixC2', 4186, 'c₂', 'J/(kg·K)', 'specheat', '', 'water');
    return p;
  }

  // ---- Orbit height above a planet: r = R + h ----
  function fixOrbit(rawQuestion, card, p) {
    const c = textCtx(rawQuestion), pos = c.of('pos').filter(q => q.siVal > 1e3);
    const h = pos.find(q => /^\s*(?:above|over|up)\b/.test(c.after(q)) || /\b(?:height|altitude|højde\w*)\b[^.,;]{0,25}$/.test(c.before(q)));
    const R = pos.find(q => q !== h && q.siVal !== (h || {}).siVal && /\b(?:radius)\b[^.;]{0,25}$/.test(c.before(q)));
    if (h && R) {
      setFill(p, 'oiR', (R.siVal + h.siVal) / 1e3, 'r = R + h', 'km', 'pos', `${R.rawText} ${h.rawText}`, `${R.rawText} + ${h.rawText}`);
      Object.assign(p.fills[p.fills.length - 1], { unitSelectId: 'oiRu', unitSelectVal: '1e3' });
    }
    else if (h && p.fills.some(f => f.id === 'oiR' && f.rawText === h.rawText)) { setFill(p, 'oiR', null); p.message = 'The question gives the height above the surface. Enter r = planet radius + height.'; }
    return p;
  }

  // ---- bfOut is a loop / solenoid: a straight wire has another formula ----
  function fixLoopField(rawQuestion, card, p) {
    const low = textCtx(rawQuestion).low;
    return /\b(?:straight|lang\w*\s+lige|lige|retlinet)\s+(?:\w+\s+)?(?:wire|conductor|leder|ledning)\b/.test(low) && !/\b(?:loop|coil|ring|solenoid\w*|spole\w*|sløjfe\w*|circular)\b/.test(low)
      ? planNothing(p, 'This section is for loops and solenoids. For a straight wire use B = μ₀I/(2πr) in the solve-any card.') : p;
  }

  const OWN_PLANNERS = { resNetOut: planResNet, flxOut: planFluxPrefill, swgOut: planSwingPrefill, rodOut: planRodPrefill, tcbOut: planCablePrefill,
    abOut: planAccelBrakePrefill, dfOut: planDerivPrefill };
  const PLAN_FIXES = { flOut: fixFirstLaw, conOut: fixConical, rcOut: fixRotColl, htOut: fixHeat, ellOut: fixEllipse, stkOut: fixStack, pulOut: fixElevator,
    ohmOut: fixOhm, suvOut: fixSuvat, enOut: fixEnergy, projOut: fixProj, meetOut: fixMeet, wpOut: fixWork, colOut: fixCollision, moiOut: fixInertia, eqOut: fixBeam, oiOut: fixOrbit, bfOut: fixLoopField, mixOut: fixMixing };
  function planPrefill(rawQuestion, card) {
    const p = planCard(rawQuestion, card);
    if (p && card) { p.unused = unusedNumbers(rawQuestion, p); p.decimals = p.filledCount > 0 ? readAsDecimal(rawQuestion) : []; }
    return p;
  }
  function planCard(rawQuestion, card) {
    if (card && OWN_PLANNERS[card.key]) return OWN_PLANNERS[card.key](rawQuestion, card);
    const p = basePlan(rawQuestion, card);
    if (!card || !PLAN_FIXES[card.key]) return p;
    return finishPlan(PLAN_FIXES[card.key](rawQuestion, card, { ...p, fills: [...p.fills], selects: [...p.selects], clearIds: [...p.clearIds] }));
  }

  // ---- Numbers in the question that the plan did not use ----
  // A dropped number ("6 Ω and 3 Ω in parallel" filled as R = 6 Ω) is what makes a wrong answer look right.
  const CONST_UNITS = /^\s*(?:J\s*\/|N\s*\*?\s*m\^2|m\^3|C\^2|F\s*\/\s*m|T\s*\*?\s*m\s*\/)/;
  function unusedNumbers(rawQuestion, plan) {
    if (!plan || !(plan.filledCount > 0)) return [];
    const s = prepStem(stripDiagrams(rawQuestion));
    const qs = extractQuantities(stripDiagrams(rawQuestion)).filter(q => !q.implicit);
    const fills = plan.fills || [];
    const text = (plan.textFills || []).map(t => ` ${t.value} `).join(' ') + fills.map(f => ` ${f.rawText || ''} `).join(' ');
    const same = (a, b) => Math.abs(a - b) <= 1e-3 * Math.max(Math.abs(a), Math.abs(b));
    // The fill may show the value in another unit, as a radius for a diameter, or as Celsius
    const usedValue = v => fills.some(f => {
      const n = Number(f.numValue);
      if (!Number.isFinite(n)) return false;
      if (same(n, v) || same(-n, v)) return true;
      // A fill that names its number in the text accounts for that number only
      if (!n || !v || /\d/.test(f.rawText || '')) return false;
      const r = Math.abs(n / v), k = Math.log10(r);
      return Math.abs(k - Math.round(k)) < 4e-4 || [2, 0.5, 3.6, 1 / 3.6, 60, 1 / 60, 3600, 1 / 3600, Math.PI / 180, 180 / Math.PI, Math.PI / 30, 30 / Math.PI].some(x => same(r, x));
    });
    const listed = (plan.textFills || []).flatMap(t => (String(t.value).match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi) || []).map(Number));
    // e, u, m_e, m_p, G, ε₀, c and R are listed as constants; the cards have their own
    const CONSTS = [1.602e-19, 1.661e-27, 9.109e-31, 1.673e-27, 1.675e-27, 6.674e-11, 8.854e-12, 2.998e8, 8.314, 1.381e-23, 6.022e23, 5.67e-8];
    const known = v => v === 0 || listed.some(n => same(n, v)) || CONSTS.some(c => Math.abs(Math.abs(v) / c - 1) < 4e-3);
    const inText = t => text.includes(` ${t} `) || (t.length > 2 && text.includes(t));
    const out = [], spans = [];
    for (const q of qs) {
      spans.push([q.pos, q.pos + q.rawText.length]);
      if (inText(q.rawText) || usedValue(q.siVal) || usedValue(q.rawVal) || known(q.siVal) || known(q.rawVal) || (q.tempC != null && usedValue(q.tempC)) || q.isGravity) continue;
      out.push({ pos: q.pos, text: q.rawText });
    }
    // Bare numbers: only the ones written as a value ("is 0.40", "= 3"), not "Question 5" or "2 blocks"
    for (const m of s.matchAll(/(?<![\w.^\-])(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)(?![\w^]|\.\d)/g)) {
      const at = m.index, before = s.slice(Math.max(0, at - 30), at);
      if (spans.some(([a, b]) => at < b && at + m[0].length > a)) continue;
      if (!/\./.test(m[1]) && !/(?:=|\bis|\ber|\bof|\bpå|\baf)\s*$/i.test(before)) continue;
      if (/(?:^|[\s(,;])(?:g|G|c|e|h|k_?[BCe]|N_?A|R|μ_?0|ε_?0|σ)\s*(?:=|≈|is|er)\s*$/.test(before) || CONST_UNITS.test(s.slice(at + m[0].length))) continue;
      const v = Number(m[1]);
      if (usedValue(v) || known(v) || inText(m[1])) continue;
      out.push({ pos: at, text: m[1] });
    }
    // "twice that speed" changes the number it refers to
    const times = s.match(/\b(?:twice|doubled|halved|tripled|dobbelt\s+så(?![a-zæøå])|fordobles|halveres|halvdelen\s+af|half\s+(?:of\s+)?(?:its|the)\s+(?:initial|original))(?![\wæøå])/i);
    if (times && !fills.some(f => `${f.rawText} ${f.note}`.includes(times[0])) && !/^(?:tpOut|saOut|cgOut)$/.test(plan.key)) out.push({ pos: times.index, text: `“${times[0]}”` });
    return [...new Set(out.sort((a, b) => a.pos - b.pos).map(x => x.text.replace(/\s+/g, ' ').replace(/\^2\b/g, '²').replace(/\^3\b/g, '³').replace(/ \* /g, '·')))];
  }

  // ---- Undo: snapshot the controls a plan writes, and restore them on request ----
  function planTouchedIds(plan) {
    const ids = new Set();
    if (!plan) return [];
    for (const sel of (plan.selects || [])) ids.add(sel.id);
    for (const chk of (plan.checks || [])) ids.add(chk.id);
    for (const id of (plan.clearIds || [])) ids.add(id);
    for (const fl of (plan.fills || [])) { ids.add(fl.id); if (fl.unitSelectId) ids.add(fl.unitSelectId); }
    for (const tf of (plan.textFills || [])) ids.add(tf.id);
    return [...ids];
  }

  function snapshotFields(ids, getEl) {
    const snap = [];
    for (const id of ids) {
      const el = getEl(id);
      if (!el) continue;
      snap.push(el.type === 'checkbox' ? { id, checked: !!el.checked } : { id, value: el.value });
    }
    return snap;
  }

  // Selects and checkboxes fire change first so conditional fields reappear; values are written again
  // afterwards in case a change handler loaded its own defaults, then inputs fire input.
  function restoreSnapshot(snap, getEl) {
    const isToggle = el => el.tagName === 'SELECT' || el.type === 'checkbox';
    const pairs = snap.map(s => [s, getEl(s.id)]).filter(([, el]) => el);
    const write = ([s, el]) => { if ('checked' in s) el.checked = s.checked; else el.value = s.value; };
    pairs.forEach(write);
    for (const [, el] of pairs) {
      if (el.classList) el.classList.remove('qr-prefilled');
      if (isToggle(el)) el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    for (const pair of pairs) {
      if (isToggle(pair[1])) continue;
      write(pair);
      pair[1].dispatchEvent(new Event('input', { bubbles: true }));
    }
    return pairs.length;
  }

  // What the question asks for -> { dim, role } (last question sentence; first matching cue wins)
  const ASK_CUES = [
    [/\bhow\s+(?:high|tall)\b|\b(?:maximum|max)\s+height\b|\bheight\b/, 'pos', 'height'],
    [/\bhow\s+far\b|\bdistance\b|\brange\b|\bstretch(?:es)?\b|\bcompress(?:ion|ed)?\b|\bextension\b/, 'pos', 'distance'],
    [/\bhow\s+long\b(?!\s+(?:is|a)\b)|\btime\b|\bperiod\b/, 'time', null],
    [/\bhow\s+fast\b|\bspeed\b|\bvelocity\b/, 'vel', 'final'],
    [/\bacceleration\b/, 'accel', null],
    [/\bmass\b|\bhow\s+heavy\b/, 'mass', null],
    [/\btension\b|\bforce\b|\bweight\b|\bthrust\b/, 'force', null],
    [/\btemperature\b/, 'temp', 'final'],
    [/\bpressure\b/, 'press', 'final'],
    [/\bvolume\b/, 'vol', 'final'],
    [/\bcurrent\b/, 'current', null],
    [/(?<!\b(?:air|wind|drag)\s)\bresistance\b/, 'resist', null],
    [/\bvoltage\b|\bpotential\s+difference\b|\bemf\b/, 'voltage', null],
    [/\bcharge\b/, 'charge', null],
    [/\bmagnetic\s+field\b|\bfield\s+strength\b/, 'bfield', null],
    [/\bpower\b/, 'power', null],
    [/\bwork\b|\benergy\b|\bheat\b/, 'energy', null],
    [/\bangle\b/, 'angle', null],
    [/\bspring\s+constant\b|\bstiffness\b/, 'springk', null],
    [/\blength\b|\bhow\s+long\s+(?:is|a)\b/, 'pos', 'length'],
    [/\bradius\b/, 'pos', 'radius'],
  ];
  function askTarget(rawQuestion) {
    const s = prepStem(rawQuestion);
    const sents = s.split(/(?<=[.?!])\s+/).filter(Boolean);
    const ask = (sents.filter(x => /\?\s*$|^(?:what|find|how|calculate|determine|compute|estimate|hvad|hvor|beregn)\b/i.test(x)).pop() || '').toLowerCase();
    if (!ask) return null;
    for (const [re, dim, role] of ASK_CUES) if (re.test(ask)) return { dim, role };
    return null;
  }

  // Explicit gravity in the question: "take g = 10 m/s²", "use g = 9.8", "g ≈ 9.81 m/s^2", "assume g is 10"
  function extractGravity(rawQuestion) {
    const s = prepStem(rawQuestion);
    const m = s.match(/(?:^|[\s(,;])g\s*(?:=|≈|~|:|\bis\b|\bas\b)\s*(\d+(?:[.,]\d+)?)\s*(?:m\s*\/\s*s\s*(?:\^?\s*2|²)|n\s*\/\s*kg)?(?![\w.])/i);
    if (!m) return null;
    const v = parseFloat(m[1].replace(',', '.'));
    return v >= 1 && v <= 30 ? v : null;
  }

  function setGlobalG(gSel, v) {
    const opt = [...gSel.options].find(o => o.value !== 'custom' && Math.abs(parseFloat(o.value) - v) < 1e-9);
    if (opt) gSel.value = opt.value;
    else {
      gSel.value = 'custom';
      const cust = document.getElementById('globalGCustom');
      if (cust) cust.value = String(v);
    }
    gSel.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // Page-load state of every control (taken after the init scripts ran, so JS-set demo values count too)
  const INIT_STATE = new WeakMap();
  function snapshotControls() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('input, select, textarea').forEach(el => {
      if (!INIT_STATE.has(el)) INIT_STATE.set(el, (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value);
    });
  }
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'complete') snapshotControls();
    else window.addEventListener('load', snapshotControls);
  }

  // Short name for a field, from its label source: the first $symbol$, else the label without unit hints
  const TEX_GREEK = { mu: 'μ', theta: 'θ', phi: 'φ', omega: 'ω', alpha: 'α', gamma: 'γ', rho: 'ρ', sigma: 'σ', eta: 'η', tau: 'τ', Delta: 'Δ', varepsilon: 'ε', delta: 'δ', lambda: 'λ', chi: 'χ' };
  function shortFieldLabel(src) {
    const m = String(src || '').match(/\$([^$]+)\$/);
    if (!m) return String(src || '').replace(/\([^)]*\)/g, ' ').replace(/[:→].*$/, '').replace(/\s+/g, ' ').trim().slice(0, 24);
    return m[1].replace(/\\(?:text|mathrm|mathbf|vec|hat)\s*\{([^}]*)\}/g, '$1')
      .replace(/\\([A-Za-z]+)/g, (all, n) => TEX_GREEK[n] || '')
      .replace(/\\[,;!|]|\|/g, '')
      .replace(/_\{?([0-9]+)\}?/g, (all, d) => [...d].map(c => '₀₁₂₃₄₅₆₇₈₉'[c]).join(''))
      .replace(/[{}\\]/g, '').replace(/\s+/g, ' ').trim();
  }
  function labelList(labels, max = 6) {
    const u = [...new Set(labels.filter(Boolean))];
    return u.slice(0, max).join(', ') + (u.length > max ? `, +${u.length - max} more` : '');
  }

  // Visible inputs of the section that still hold their page-load value (i.e. the card's example)
  function exampleLabels(scope, filled) {
    const shown = (el, root) => {
      for (let p = el; p && p !== root.parentElement; p = p.parentElement) if (getComputedStyle(p).display === 'none') return false;
      return true;
    };
    const found = [];
    for (const root of scope) {
      if (!root.querySelectorAll) continue;
      root.querySelectorAll('input[id], textarea[id]').forEach(el => {
        if (filled.has(el.id) || /^(?:checkbox|radio|button|submit)$/.test(el.type)) return;
        if (String(el.value).trim() === '' || el.value !== INIT_STATE.get(el) || !shown(el, root)) return;
        const lab = (el.closest('.field') || el.parentElement).querySelector('label');
        if (!lab) return;
        const c = lab.cloneNode(true);
        c.querySelectorAll('.unit').forEach(n => n.remove());
        c.querySelectorAll('.katex').forEach(k => { const a = k.querySelector('annotation'); k.replaceWith(a ? `$${a.textContent}$` : k.textContent); });
        found.push({ label: shortFieldLabel(c.textContent), zero: Number(el.value) === 0 });
      });
    }
    // Non-zero examples are the ones that can pass for an answer: name them first
    return found.sort((a, b) => a.zero - b.zero).map(f => f.label);
  }

  // ---- DOM Glue: apply a planned prefill to the live card & trigger calculation ----
  function applyPrefill(target, plan) {
    if (typeof document === 'undefined' || !target || !plan) return;
    const getEl = id => document.getElementById(id);
    snapshotControls();
    // Highlights & banners from an earlier prefill (on any card) describe a different question
    document.querySelectorAll('.qr-prefilled').forEach(el => el.classList.remove('qr-prefilled'));
    document.querySelectorAll('.qr-prefill-bar').forEach(n => n.remove());

    // 0. Reset the section to its page-load state so values/modes left over from an earlier
    //    prefill (or manual typing) can't leak into this solve. Follow-up questions keep them.
    //    Undo snapshots everything the reset or the plan may touch (incl. global g) first.
    const scope = plan.followUp ? [] : (target.els && target.els.length) ? target.els : (target.card ? [target.card] : []);
    const scopeIds = [];
    for (const root of scope) if (root.querySelectorAll) root.querySelectorAll('input[id], select[id], textarea[id]').forEach(el => scopeIds.push(el.id));
    const snapshot = snapshotFields([...new Set([...planTouchedIds(plan), ...scopeIds, 'globalG', 'globalGCustom'])], getEl);
    for (const root of scope) {
      if (!root.querySelectorAll) continue;
      root.querySelectorAll('input, textarea').forEach(el => {
        const init = INIT_STATE.get(el);
        if (el.type === 'checkbox' || el.type === 'radio') el.checked = init !== undefined ? init : el.defaultChecked;
        else if (el.type !== 'button' && el.type !== 'submit') el.value = init !== undefined ? init : el.defaultValue;
        el.classList.remove('qr-prefilled');
      });
      root.querySelectorAll('select').forEach(el => {
        const init = INIT_STATE.get(el);
        const def = init !== undefined ? init : ([...el.options].find(o => o.defaultSelected) || el.options[0] || {}).value;
        if (def !== undefined && el.value !== def) {
          el.value = def;
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    }

    // 0b. Gravity: a question that states g (e.g. "take g = 10 m/s²") sets the global g select for
    //     this solve; the user's own choice is restored on the next prefill that doesn't state g.
    const gSel = document.getElementById('globalG');
    if (gSel) {
      if (plan.gravity != null) {
        if (applyPrefill._savedG == null) applyPrefill._savedG = { sel: gSel.value, custom: (document.getElementById('globalGCustom') || {}).value };
        setGlobalG(gSel, plan.gravity);
      } else if (applyPrefill._savedG != null) {
        const s = applyPrefill._savedG;
        applyPrefill._savedG = null;
        const cust = document.getElementById('globalGCustom');
        if (cust && s.custom != null) cust.value = s.custom;
        gSel.value = s.sel;
        gSel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    // 1. Apply mode/gas/unit <select> switches & checkboxes first so conditional fields unhide
    for (const sel of (plan.selects || [])) {
      const el = document.getElementById(sel.id);
      if (!el) continue;
      el.value = sel.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    for (const chk of (plan.checks || [])) {
      const el = document.getElementById(chk.id);
      if (el && el.type === 'checkbox') {
        el.checked = !!chk.checked;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    // 2. Clear stale demo/optional defaults
    for (const id of (plan.followUp ? [] : plan.clearIds || [])) {
      const el = document.getElementById(id);
      if (el) { el.value = ''; el.classList.remove('qr-prefilled'); }
    }

    // The inertia card adds parts to a list: its example parts must not be summed with the question's body
    if (plan.resetParts && typeof clearMoi === 'function') clearMoi();

    // 3. Fill matched numeric inputs + companion unit selects
    for (const fl of (plan.fills || [])) {
      // free fall with no g in the question follows the global g selector
      if (fl.useG && typeof PHYS !== 'undefined') fl.value = String(fl.useG === 1 ? PHYS.g : -PHYS.g);
      if (fl.unitSelectId && fl.unitSelectVal !== null) {
        const uEl = document.getElementById(fl.unitSelectId);
        if (uEl) uEl.value = fl.unitSelectVal;
      }
      const el = document.getElementById(fl.id);
      if (!el) continue;
      el.value = fl.value;
      el.classList.add('qr-prefilled');
      el.addEventListener('input', () => el.classList.remove('qr-prefilled'), { once: true });
    }

    // 3b. Fill matched text/textarea fields (e.g. errVars, errExpr, cmpX, cmpY)
    for (const tf of (plan.textFills || [])) {
      const el = document.getElementById(tf.id);
      if (!el) continue;
      el.value = tf.value;
      el.classList.add('qr-prefilled');
      el.addEventListener('input', () => el.classList.remove('qr-prefilled'), { once: true });
    }

    // 4. The section's primary solve button (run after filling and after Undo)
    const btn = (target.els || []).map(e => (e.matches && e.matches('button.btn-primary') ? e : e.querySelector && e.querySelector('button.btn-primary'))).find(Boolean);
    const solve = () => { if (btn && typeof btn.click === 'function') btn.click(); };

    // 5. Solve so output updates immediately (or say what is missing)
    const solveOrSay = () => {
      const out = plan.message && getEl(plan.key);
      if (out) { out.textContent = plan.message; out.className = 'out-box warn'; out.style.display = 'block'; } else solve();
    };
    solveOrSay();

    // 6. Banner: what was filled, and which numbers are still the card's example
    const host = target.card;
    if (!host) return;
    host.querySelectorAll('.qr-prefill-bar').forEach(n => n.remove());
    const filled = new Set([...(plan.fills || []), ...(plan.textFills || [])].map(f => f.id));
    const roots = (target.els && target.els.length) ? target.els : [host];
    const examples = exampleLabels(roots, filled);
    const hasInputs = roots.some(r => r.querySelector && (r.matches('input, textarea') || r.querySelector('input, textarea')));
    // The formula picker has only a select, but must still say the question was not used
    if (!plan.filledCount && !hasInputs && plan.key !== 'saOut') return;
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const text = plan.filledCount > 0
      ? `<strong>Auto-filled ${plan.filledCount} of ${plan.totalVars} ${plan.totalVars === 1 ? 'var' : 'vars'}:</strong> ${esc(plan.summary)}` +
        ((plan.unused || []).length ? `<span class="qr-prefill-ex">Not used from your question: ${esc(labelList(plan.unused))}</span>` : '') +
        ((plan.decimals || []).length ? `<span class="qr-prefill-ex">${esc(labelList(plan.decimals))} was read with a decimal point. If the dot separates thousands, correct the field.</span>` : '') +
        (examples.length ? `<span class="qr-prefill-ex">Still example values: ${esc(labelList(examples))}</span>` : '')
      : plan.followUp ? '<strong>Nothing was filled in from your question.</strong> The numbers shown are the ones already in this card, not your answer.'
        : "<strong>Nothing was filled in from your question.</strong> The numbers shown are this card's example, not your answer.";
    const bar = document.createElement('div');
    bar.className = 'qr-prefill-bar' + (plan.filledCount > 0 ? '' : ' qr-prefill-none');
    bar.innerHTML = `<span>${text}</span>` +
      `<span style="display:flex; gap:4px; align-items:center; flex-shrink:0">` +
      `<button class="btn btn-sm qr-prefill-undo" type="button" title="Restore the values this card had before auto-fill">Undo</button>` +
      `<button class="qr-prefill-close" type="button" title="Dismiss">&times;</button></span>`;
    bar.querySelector('.qr-prefill-close').addEventListener('click', () => bar.remove());
    bar.querySelector('.qr-prefill-undo').addEventListener('click', () => {
      restoreSnapshot(snapshot, getEl);
      bar.remove();
      solve();
    });
    // A sub-calculator's banner sits above its own section, not at the top of a long card
    const first = target.sub && target.els && target.els[0];
    const head = host.querySelector('.card-head');
    if (first && first.parentNode) first.parentNode.insertBefore(bar, first);
    else if (head && head.nextSibling) head.parentNode.insertBefore(bar, head.nextSibling);
    else host.prepend(bar);
  }

  return { prepStem, readAsDecimal, unusedNumbers, extractQuantities, classifyField, planPrefill, applyPrefill, shortFieldLabel, labelList, findLists, planTouchedIds, snapshotFields, restoreSnapshot };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = QRPrefill;
