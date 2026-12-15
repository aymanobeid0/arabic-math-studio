(function () {
  'use strict';

  var AMATH_ALT_PREFIX = 'AMATH_EQ_V1:';
  var booted = false;
  var listenerRegistered = false;
  var ignoreSelectionUntil = 0;
  var debounceTimer = null;

  var state = {
    inWordHost: false,
    listenerActive: false,
    autoOpenOnSelect: true,
    busy: false,
    latex: '\\sqrt{x + 4}',
    numeralSystem: 'eastern',
    fontSizePt: 13,
    isEditingSelected: false,
    statusText: 'جاري التهيئة...',
    statusType: 'info'
  };

  var ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

  var VAR_MAP = {
    x: 'س',
    y: 'ص',
    z: 'ع',
    a: 'أ',
    b: 'ب',
    c: 'ج',
    d: 'د',
    n: 'ن',
    m: 'م',
    k: 'ك',
    r: 'نق',
    f: 'د',
    g: 'ق',
    h: 'هـ',
    t: 'ز',
    v: 'ع'
  };

  var CMD_MAP = {
    sin: 'جا',
    cos: 'جتا',
    tan: 'ظا',
    cot: 'ظتا',
    sec: 'قا',
    csc: 'قتا',
    log: 'لو',
    ln: 'لط',
    lim: 'نها',
    sum: '∑',
    int: '∫',
    pi: 'ط',
    theta: 'هـ',
    alpha: 'أ',
    beta: 'ب',
    gamma: 'ج',
    infty: '∞',
    times: '×',
    cdot: '·',
    div: '÷',
    pm: '±',
    mp: '∓',
    neq: '≠',
    le: '≤',
    leq: '≤',
    ge: '≥',
    geq: '≥',
    approx: '≈',
    equiv: '≡',
    angle: '∠',
    triangle: '△',
    circ: '°',
    degree: '°',
    to: '←',
    rightarrow: '←',
    leftarrow: '→',
    perp: '⊥',
    parallel: '∥',
    in: '∈',
    notin: '∉',
    subset: '⊂',
    cup: '∪',
    cap: '∩',
    emptyset: '∅',
    therefore: '∴',
    because: '∵'
  };

  function trimStr(s) {
    return String(s || '').replace(/^\s+|\s+$/g, '');
  }

  function toArabicDigits(str, numeralSystem) {
    if (numeralSystem !== 'eastern') return str;
    return str.replace(/[0-9]/g, function (d) {
      return ARABIC_DIGITS[parseInt(d, 10)] || d;
    });
  }

  function decodeMathAltText(altText) {
    if (!altText) return null;
    var idx = altText.indexOf(AMATH_ALT_PREFIX);
    if (idx === -1) return null;
    var jsonPart = trimStr(altText.slice(idx + AMATH_ALT_PREFIX.length));
    if (!jsonPart) return null;
    try {
      var parsed = JSON.parse(jsonPart);
      if (!parsed || typeof parsed.latex !== 'string') return null;
      return {
        latex: parsed.latex,
        notationMode: parsed.notationMode === 'latin' ? 'latin' : 'arabic',
        numeralSystem: parsed.numeralSystem === 'western' ? 'western' : 'eastern',
        displayMode: Boolean(parsed.displayMode),
        fontSizePt:
          typeof parsed.fontSizePt === 'number' && isFinite(parsed.fontSizePt)
            ? parsed.fontSizePt
            : 13
      };
    } catch (e) {
      return null;
    }
  }

  function encodeMathAltText(meta) {
    return AMATH_ALT_PREFIX + JSON.stringify(meta);
  }

  function normalizePlainMathInput(raw) {
    var out = String(raw || '');
    // Convert Arabic shorthand جذر(...) or √(...) -> \sqrt{...}
    out = out.replace(/جذر\s*\(([^()]*)\)/g, '\\sqrt{$1}');
    out = out.replace(/√\s*\(([^()]*)\)/g, '\\sqrt{$1}');
    out = out.replace(/√\s*([^\s+\-*/=()^_{}]+)/g, '\\sqrt{$1}');
    return out;
  }

  // ---- Recursive-descent LaTeX parser (ES5) ----
  function parseLatex(src) {
    var input = normalizePlainMathInput(src);
    var pos = 0;
    var len = input.length;

    function skipSpaces() {
      while (pos < len && /\s/.test(input.charAt(pos))) {
        pos += 1;
      }
    }

    function readBracedGroup() {
      skipSpaces();
      if (pos >= len) return [];
      if (input.charAt(pos) === '{') {
        pos += 1;
        var inner = parseSequence(true);
        if (pos < len && input.charAt(pos) === '}') {
          pos += 1;
        }
        return inner;
      }
      var atom = parseAtom();
      return atom ? [atom] : [];
    }

    function readBracketGroup() {
      skipSpaces();
      if (pos >= len || input.charAt(pos) !== '[') return null;
      pos += 1;
      var buf = '';
      var depth = 1;
      while (pos < len && depth > 0) {
        var ch = input.charAt(pos);
        if (ch === '[') depth += 1;
        else if (ch === ']') depth -= 1;
        if (depth > 0) buf += ch;
        pos += 1;
      }
      return parseLatex(buf);
    }

    function isArabicChar(ch) {
      var code = ch.charCodeAt(0);
      return code >= 0x0600 && code <= 0x06ff;
    }

    function isAsciiDigit(ch) {
      return ch >= '0' && ch <= '9';
    }

    function isEasternDigit(ch) {
      return ch >= '٠' && ch <= '٩';
    }

    function parseAtom() {
      skipSpaces();
      if (pos >= len) return null;
      var ch = input.charAt(pos);

      if (ch === '}' || ch === '{') {
        if (ch === '{') {
          return { type: 'group', children: readBracedGroup() };
        }
        return null;
      }

      if (ch === '\\') {
        pos += 1;
        if (pos >= len) return { type: 'op', text: '\\' };
        var nextCh = input.charAt(pos);
        if (!/[a-zA-Z]/.test(nextCh)) {
          pos += 1;
          if (nextCh === '{' || nextCh === '}') {
            return { type: 'op', text: nextCh === '{' ? '}' : '{' };
          }
          if (nextCh === ',' || nextCh === ';' || nextCh === ':') {
            return { type: 'space', widthFactor: 0.25 };
          }
          return { type: 'op', text: nextCh };
        }

        var cmd = '';
        while (pos < len && /[a-zA-Z]/.test(input.charAt(pos))) {
          cmd += input.charAt(pos);
          pos += 1;
        }

        if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
          var num = readBracedGroup();
          var den = readBracedGroup();
          return { type: 'frac', num: num, den: den };
        }

        if (cmd === 'sqrt') {
          var rootIdx = readBracketGroup();
          var body = readBracedGroup();
          return { type: 'sqrt', index: rootIdx, body: body };
        }

        if (cmd === 'text' || cmd === 'mathrm' || cmd === 'mathbf') {
          var txtSeq = readBracedGroup();
          return { type: 'group', children: txtSeq };
        }

        if (cmd === 'left' || cmd === 'right') {
          skipSpaces();
          if (pos < len) {
            var delim = input.charAt(pos);
            pos += 1;
            if (delim === '.') return { type: 'space', widthFactor: 0.05 };
            if (delim === '(') return { type: 'op', text: ')' };
            if (delim === ')') return { type: 'op', text: '(' };
            if (delim === '[') return { type: 'op', text: ']' };
            if (delim === ']') return { type: 'op', text: '[' };
            return { type: 'op', text: delim };
          }
          return null;
        }

        if (CMD_MAP.hasOwnProperty(cmd)) {
          return { type: 'op', text: CMD_MAP[cmd] };
        }
        return { type: 'op', text: cmd };
      }

      // Contiguous number token (keeps 144 / ١٤٤ in LTR digit order)
      if (isAsciiDigit(ch) || isEasternDigit(ch)) {
        var numStr = '';
        while (pos < len) {
          var c = input.charAt(pos);
          if (isAsciiDigit(c) || isEasternDigit(c) || c === '.' || c === '٫') {
            numStr += c;
            pos += 1;
          } else {
            break;
          }
        }
        return { type: 'num', text: numStr };
      }

      // Contiguous Arabic word (letters without whitespace)
      if (isArabicChar(ch)) {
        var word = '';
        while (pos < len) {
          var ac = input.charAt(pos);
          if (isArabicChar(ac) && !isEasternDigit(ac) && ac !== '،' && ac !== '؟') {
            word += ac;
            pos += 1;
          } else {
            break;
          }
        }
        return { type: 'ar', text: word };
      }

      // Single ASCII variable
      if (/[a-zA-Z]/.test(ch)) {
        pos += 1;
        return { type: 'op', text: VAR_MAP[ch] || ch };
      }

      // Parentheses mirrored for RTL
      pos += 1;
      if (ch === '(') return { type: 'op', text: ')' };
      if (ch === ')') return { type: 'op', text: '(' };
      if (ch === '[') return { type: 'op', text: ']' };
      if (ch === ']') return { type: 'op', text: '[' };
      if (ch === '-') return { type: 'op', text: '−' };
      if (ch === '*') return { type: 'op', text: '×' };
      return { type: 'op', text: ch };
    }

    function parseSequence(stopOnCloseBrace) {
      var items = [];
      while (pos < len) {
        skipSpaces();
        if (pos >= len) break;
        if (stopOnCloseBrace && input.charAt(pos) === '}') {
          break;
        }
        if (input.charAt(pos) === '^' || input.charAt(pos) === '_') {
          // Stray script without base: attach to dummy empty atom
          var orphan = { type: 'space', widthFactor: 0.1 };
          while (pos < len && (input.charAt(pos) === '^' || input.charAt(pos) === '_')) {
            var kind = input.charAt(pos);
            pos += 1;
            if (kind === '^') orphan.sup = readBracedGroup();
            else orphan.sub = readBracedGroup();
          }
          items.push(orphan);
          continue;
        }

        var atom = parseAtom();
        if (!atom) break;

        skipSpaces();
        while (pos < len && (input.charAt(pos) === '^' || input.charAt(pos) === '_')) {
          var scriptType = input.charAt(pos);
          pos += 1;
          if (scriptType === '^') {
            atom.sup = readBracedGroup();
          } else {
            atom.sub = readBracedGroup();
          }
          skipSpaces();
        }
        items.push(atom);
      }
      return items;
    }

    return parseSequence(false);
  }

  // ---- Pure Canvas 2D RTL Math Layout & Drawing Engine ----
  function makeFont(fontSizePx) {
    return (
      Math.max(8, Math.round(fontSizePx)) +
      "px 'Traditional Arabic', 'Amiri', 'Segoe UI', Tahoma, serif"
    );
  }

  function isOperatorText(txt) {
    return (
      txt === '+' ||
      txt === '−' ||
      txt === '-' ||
      txt === '×' ||
      txt === '÷' ||
      txt === '=' ||
      txt === '≠' ||
      txt === '≤' ||
      txt === '≥' ||
      txt === '<' ||
      txt === '>' ||
      txt === '±' ||
      txt === '≈'
    );
  }

  function measureSequence(ctx, nodes, fontSizePx, numeralSystem) {
    if (!nodes || nodes.length === 0) {
      return {
        kind: 'seq',
        children: [],
        w: Math.max(6, fontSizePx * 0.4),
        ascent: fontSizePx * 0.72,
        descent: fontSizePx * 0.28,
        h: fontSizePx
      };
    }

    var children = [];
    var totalW = 0;
    var maxAscent = fontSizePx * 0.68;
    var maxDescent = fontSizePx * 0.28;
    var gap = Math.max(1.5, fontSizePx * 0.08);

    for (var i = 0; i < nodes.length; i++) {
      var box = measureNode(ctx, nodes[i], fontSizePx, numeralSystem);
      children.push(box);
      totalW += box.w;
      if (i > 0) totalW += gap;
      if (box.ascent > maxAscent) maxAscent = box.ascent;
      if (box.descent > maxDescent) maxDescent = box.descent;
    }

    return {
      kind: 'seq',
      children: children,
      gap: gap,
      w: totalW,
      ascent: maxAscent,
      descent: maxDescent,
      h: maxAscent + maxDescent
    };
  }

  function measureBaseAtom(ctx, node, fontSizePx, numeralSystem) {
    if (node.type === 'space') {
      return {
        kind: 'space',
        w: fontSizePx * (node.widthFactor || 0.25),
        ascent: fontSizePx * 0.65,
        descent: fontSizePx * 0.25,
        h: fontSizePx * 0.9
      };
    }

    if (node.type === 'group') {
      return measureSequence(ctx, node.children, fontSizePx, numeralSystem);
    }

    if (node.type === 'frac') {
      var subSize = Math.max(10, fontSizePx * 0.84);
      var numBox = measureSequence(ctx, node.num, subSize, numeralSystem);
      var denBox = measureSequence(ctx, node.den, subSize, numeralSystem);
      var innerW = Math.max(numBox.w, denBox.w) + Math.max(10, fontSizePx * 0.45);
      var barThickness = Math.max(1.4, fontSizePx * 0.07);
      var vPad = Math.max(3, fontSizePx * 0.16);
      var midOffset = fontSizePx * 0.24;
      var ascent = midOffset + vPad + numBox.h;
      var descent = Math.max(0, vPad + denBox.h - midOffset);
      return {
        kind: 'frac',
        numBox: numBox,
        denBox: denBox,
        barThickness: barThickness,
        vPad: vPad,
        midOffset: midOffset,
        w: innerW,
        ascent: ascent,
        descent: descent,
        h: ascent + descent
      };
    }

    if (node.type === 'sqrt') {
      var bodyBox = measureSequence(ctx, node.body, fontSizePx, numeralSystem);
      var idxBox = node.index
        ? measureSequence(ctx, node.index, Math.max(8, fontSizePx * 0.58), numeralSystem)
        : null;
      var hookW = Math.max(10, Math.round(fontSizePx * 0.52));
      var topPad = Math.max(4, fontSizePx * 0.22);
      var leftPad = Math.max(3, fontSizePx * 0.14);
      var idxExtraW = idxBox ? Math.max(0, idxBox.w - hookW * 0.35) : 0;
      var ascent = bodyBox.ascent + topPad + (idxBox ? Math.max(0, idxBox.h * 0.35) : 0);
      var descent = bodyBox.descent + 2;
      return {
        kind: 'sqrt',
        bodyBox: bodyBox,
        idxBox: idxBox,
        hookW: hookW,
        topPad: topPad,
        leftPad: leftPad,
        idxExtraW: idxExtraW,
        lineW: Math.max(1.4, fontSizePx * 0.075),
        w: leftPad + bodyBox.w + hookW + idxExtraW,
        ascent: ascent,
        descent: descent,
        h: ascent + descent
      };
    }

    // Text / number / Arabic word / operator
    var txt = node.text || '';
    if (node.type === 'num') {
      txt = toArabicDigits(txt, numeralSystem);
    }
    var padX = isOperatorText(txt) ? fontSizePx * 0.16 : 0;
    ctx.font = makeFont(fontSizePx);
    var metrics = ctx.measureText(txt);
    var w = Math.max(4, metrics.width) + padX * 2;
    return {
      kind: 'text',
      text: txt,
      padX: padX,
      fontSizePx: fontSizePx,
      w: w,
      ascent: fontSizePx * 0.72,
      descent: fontSizePx * 0.28,
      h: fontSizePx
    };
  }

  function measureNode(ctx, node, fontSizePx, numeralSystem) {
    var baseBox = measureBaseAtom(ctx, node, fontSizePx, numeralSystem);
    if (!node.sup && !node.sub) {
      return baseBox;
    }

    var scriptSize = Math.max(8, fontSizePx * 0.66);
    var supBox = node.sup ? measureSequence(ctx, node.sup, scriptSize, numeralSystem) : null;
    var subBox = node.sub ? measureSequence(ctx, node.sub, scriptSize, numeralSystem) : null;
    var scriptW = Math.max(supBox ? supBox.w : 0, subBox ? subBox.w : 0);
    var gap = Math.max(1, fontSizePx * 0.05);

    var supRise = supBox ? Math.max(baseBox.ascent, fontSizePx * 0.42 + supBox.h) : baseBox.ascent;
    var subDrop = subBox ? Math.max(baseBox.descent, fontSizePx * 0.22 + subBox.descent) : baseBox.descent;

    return {
      kind: 'script',
      baseBox: baseBox,
      supBox: supBox,
      subBox: subBox,
      scriptW: scriptW,
      gap: gap,
      fontSizePx: fontSizePx,
      w: baseBox.w + gap + scriptW,
      ascent: supRise,
      descent: subDrop,
      h: supRise + subDrop
    };
  }

  function drawBox(ctx, box, rightX, baselineY) {
    if (!box) return;

    if (box.kind === 'space') {
      return;
    }

    if (box.kind === 'text') {
      ctx.font = makeFont(box.fontSizePx);
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(box.text, rightX - box.padX, baselineY);
      return;
    }

    if (box.kind === 'seq') {
      var cursorRight = rightX;
      for (var i = 0; i < box.children.length; i++) {
        var child = box.children[i];
        drawBox(ctx, child, cursorRight, baselineY);
        cursorRight -= child.w + (box.gap || 0);
      }
      return;
    }

    if (box.kind === 'script') {
      drawBox(ctx, box.baseBox, rightX, baselineY);
      var scriptRight = rightX - box.baseBox.w - box.gap;
      if (box.supBox) {
        var supBaseline = baselineY - box.fontSizePx * 0.42 - box.supBox.descent;
        drawBox(ctx, box.supBox, scriptRight, supBaseline);
      }
      if (box.subBox) {
        var subBaseline = baselineY + box.fontSizePx * 0.24;
        drawBox(ctx, box.subBox, scriptRight, subBaseline);
      }
      return;
    }

    if (box.kind === 'frac') {
      var leftX = rightX - box.w;
      var centerX = (leftX + rightX) / 2;
      var barY = baselineY - box.midOffset;

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = box.barThickness;
      ctx.beginPath();
      ctx.moveTo(leftX + 2, barY);
      ctx.lineTo(rightX - 2, barY);
      ctx.stroke();

      var numRight = centerX + box.numBox.w / 2;
      var numBase = barY - box.vPad - box.numBox.descent;
      drawBox(ctx, box.numBox, numRight, numBase);

      var denRight = centerX + box.denBox.w / 2;
      var denBase = barY + box.vPad + box.denBox.ascent;
      drawBox(ctx, box.denBox, denRight, denBase);
      return;
    }

    if (box.kind === 'sqrt') {
      var bodyRight = rightX - box.hookW - box.idxExtraW;
      var bodyLeft = bodyRight - box.bodyBox.w - box.leftPad;
      drawBox(ctx, box.bodyBox, bodyRight - 1, baselineY);

      var topY = baselineY - box.bodyBox.ascent - box.topPad * 0.55;
      var bottomY = baselineY + box.bodyBox.descent;
      var hookStart = rightX - box.idxExtraW;

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = box.lineW;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      // Horizontal vinculum from left of radicand to top of radical
      ctx.moveTo(bodyLeft, topY);
      ctx.lineTo(bodyRight + 1, topY);
      // Downstroke into radical bottom vertex
      ctx.lineTo(bodyRight + box.hookW * 0.5, bottomY);
      // Rightward tick
      ctx.lineTo(hookStart - 1, bottomY - (bottomY - topY) * 0.42);
      ctx.stroke();

      if (box.idxBox) {
        var idxBase = topY + box.idxBox.descent + 1;
        drawBox(ctx, box.idxBox, rightX, idxBase);
      }
    }
  }

  function renderLatexToCanvas(canvas, latex, opts) {
    var fontSizePt = opts.fontSizePt || 13;
    var scale = opts.scale || 1;
    var numeralSystem = opts.numeralSystem || 'eastern';
    var pxSize = Math.max(12, Math.round((fontSizePt * 96) / 72));
    var padX = opts.padX || 8;
    var padY = opts.padY || 5;

    var ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D unsupported');
    }

    var ast = parseLatex(latex);
    var rootBox = measureSequence(ctx, ast, pxSize, numeralSystem);

    var widthPx = Math.max(20, Math.ceil(rootBox.w + padX * 2));
    var heightPx = Math.max(20, Math.ceil(rootBox.h + padY * 2));

    canvas.width = Math.round(widthPx * scale);
    canvas.height = Math.round(heightPx * scale);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.scale(scale, scale);
    var rightEdge = widthPx - padX;
    var baselineY = padY + rootBox.ascent;
    drawBox(ctx, rootBox, rightEdge, baselineY);

    return { widthPx: widthPx, heightPx: heightPx };
  }

  // ---- Word 2016 Office.js Bridge ----
  function inspectSelectionInWord(onDone, onError) {
    if (!window.Word || !window.Word.run) {
      onDone({ status: 'no-host' });
      return;
    }

    window.Word.run(function (context) {
      var selection = context.document.getSelection();
      selection.inlinePictures.load('altTextDescription,altTextTitle');
      return context.sync().then(function () {
        var items = selection.inlinePictures.items || [];
        if (items.length === 0) {
          return { status: 'no-picture' };
        }
        for (var i = 0; i < items.length; i++) {
          var pic = items[i];
          var meta =
            decodeMathAltText(pic.altTextDescription) ||
            decodeMathAltText(pic.altTextTitle);
          if (meta) {
            return { status: 'equation', meta: meta };
          }
        }
        return { status: 'non-math-picture' };
      });
    })
      .then(function (result) {
        onDone(result);
      })
      ['catch'](function (err) {
        if (onError) onError(err);
      });
  }

  function applySelectionResult(result, fromManual) {
    if (result.status === 'equation') {
      var meta = result.meta;
      state.latex = meta.latex;
      state.numeralSystem = meta.numeralSystem;
      state.fontSizePt = meta.fontSizePt;
      state.isEditingSelected = true;
      state.statusType = 'info';
      state.statusText = 'تم تحميل المعادلة المحددة من المستند. عدّلها ثم اضغط حفظ.';
      syncControlsFromState();
      updateLivePreview();
      return;
    }

    if (result.status === 'non-math-picture') {
      if (fromManual) {
        setStatus(
          'الصورة المحددة لا تحتوي على بيانات معادلة من استوديو الرياضيات.',
          'warn'
        );
      }
      return;
    }

    if (fromManual) {
      setStatus(
        'لم يتم تحديد صورة معادلة — انقر على معادلة عربية مُصدّرة من البرنامج أولاً.',
        'warn'
      );
    }
  }

  function handleReadSelected() {
    if (!state.inWordHost) {
      setStatus('هذه الميزة تعمل عند فتح اللوحة داخل Microsoft Word.', 'warn');
      return;
    }
    setBusy(true);
    inspectSelectionInWord(
      function (res) {
        setBusy(false);
        applySelectionResult(res, true);
      },
      function (err) {
        setBusy(false);
        setStatus(
          err && err.message ? err.message : 'تعذر قراءة المعادلة المحددة.',
          'error'
        );
      }
    );
  }

  function handleSaveToWord() {
    var trimmed = trimStr(state.latex);
    if (!trimmed) {
      setStatus('أدخل صيغة المعادلة أولاً قبل الحفظ.', 'warn');
      return;
    }
    if (!window.Word || !window.Word.run) {
      setStatus('افتح اللوحة داخل Microsoft Word لإدراج المعادلة.', 'warn');
      return;
    }

    setBusy(true);
    ignoreSelectionUntil = new Date().getTime() + 1400;

    try {
      var exportCanvas = document.createElement('canvas');
      var dims = renderLatexToCanvas(exportCanvas, trimmed, {
        fontSizePt: state.fontSizePt,
        numeralSystem: state.numeralSystem,
        scale: 4,
        padX: 6,
        padY: 4
      });

      var dataUrl = exportCanvas.toDataURL('image/png');
      var commaIdx = dataUrl.indexOf(',');
      var base64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : '';
      if (!base64) {
        throw new Error('تعذر توليد صورة PNG للمعادلة.');
      }

      var widthPt = Math.max(12, Math.round(dims.widthPx * 0.78));
      var heightPt = Math.max(12, Math.round(dims.heightPx * 0.78));
      var altDesc = encodeMathAltText({
        latex: trimmed,
        notationMode: 'arabic',
        numeralSystem: state.numeralSystem,
        displayMode: false,
        fontSizePt: state.fontSizePt
      });

      window.Word.run(function (context) {
        var selection = context.document.getSelection();
        var inserted = selection.insertInlinePictureFromBase64(base64, 'Replace');
        inserted.width = widthPt;
        inserted.height = heightPt;
        inserted.altTextTitle = 'Arabic Math Studio Equation';
        inserted.altTextDescription = altDesc;
        return context.sync();
      })
        .then(function () {
          ignoreSelectionUntil = new Date().getTime() + 1400;
          setBusy(false);
          setStatus(
            state.isEditingSelected
              ? 'تم تحديث المعادلة داخل مستند Word بنجاح.'
              : 'تم إدراج المعادلة العربية داخل Word بنجاح.',
            'success'
          );
        })
        ['catch'](function (err) {
          setBusy(false);
          setStatus(
            err && err.message ? err.message : 'فشل إدراج الصورة في Word.',
            'error'
          );
        });
    } catch (e) {
      setBusy(false);
      setStatus(e && e.message ? e.message : 'تعذر معالجة المعادلة.', 'error');
    }
  }

  function registerSelectionHandler() {
    if (listenerRegistered) return;
    if (
      !window.Office ||
      !window.Office.EventType ||
      !window.Office.EventType.DocumentSelectionChanged ||
      !window.Office.context ||
      !window.Office.context.document ||
      !window.Office.context.document.addHandlerAsync
    ) {
      return;
    }

    listenerRegistered = true;
    var eventType = window.Office.EventType.DocumentSelectionChanged;

    var onSelectionChanged = function () {
      if (!state.autoOpenOnSelect || state.busy) return;
      if (new Date().getTime() < ignoreSelectionUntil) return;

      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }

      debounceTimer = window.setTimeout(function () {
        debounceTimer = null;
        if (!state.autoOpenOnSelect || state.busy) return;
        if (new Date().getTime() < ignoreSelectionUntil) return;

        inspectSelectionInWord(function (res) {
          applySelectionResult(res, false);
        });
      }, 160);
    };

    window.Office.context.document.addHandlerAsync(
      eventType,
      onSelectionChanged,
      function (asyncResult) {
        if (asyncResult && asyncResult.status === 'succeeded') {
          state.listenerActive = true;
          updateConnectionBadge();
        }
      }
    );
  }

  // ---- DOM UI for Word 2016 IE11 ----
  function injectStyles() {
    if (document.getElementById('amath-ie11-styles')) return;
    var css = [
      '*{box-sizing:border-box;}',
      'html,body{margin:0;padding:0;background:#f8fafc;color:#0f172a;font-family:"Segoe UI",Tahoma,Arial,sans-serif;direction:rtl;}',
      '.ams-wrap{padding:10px;}',
      '.ams-head{display:flex;align-items:center;border-bottom:1px solid #cbd5e1;padding-bottom:8px;margin-bottom:10px;}',
      '.ams-badge{width:28px;height:28px;background:#1d4ed8;color:#fff;font-weight:700;font-size:15px;line-height:28px;text-align:center;border-radius:4px;margin-left:8px;flex-shrink:0;}',
      '.ams-title{font-size:13px;font-weight:700;margin:0;color:#0f172a;}',
      '.ams-sub{font-size:10.5px;color:#475569;margin:2px 0 0 0;}',
      '.ams-row{display:table;width:100%;table-layout:fixed;margin-bottom:8px;}',
      '.ams-cell{display:table-cell;padding:0 2px;}',
      '.ams-btn{display:block;width:100%;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;padding:7px 8px;font-size:12px;font-weight:700;cursor:pointer;border-radius:4px;font-family:inherit;}',
      '.ams-btn:hover{background:#f1f5f9;}',
      '.ams-btn:disabled{opacity:0.55;cursor:wait;}',
      '.ams-btn-primary{background:#1d4ed8;border-color:#1e40af;color:#ffffff;}',
      '.ams-btn-primary:hover{background:#1e40af;}',
      '.ams-btn-save{background:#0f766e;border-color:#115e59;color:#ffffff;padding:9px 10px;font-size:12.5px;}',
      '.ams-btn-save:hover{background:#115e59;}',
      '.ams-card{background:#ffffff;border:1px solid #cbd5e1;border-radius:4px;padding:8px;margin-bottom:8px;}',
      '.ams-label{display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:5px;}',
      '.ams-preview-box{min-height:58px;border:1px solid #bfdbfe;background:#eff6ff;border-radius:4px;padding:8px;text-align:center;overflow-x:auto;}',
      '.ams-preview-canvas{max-width:100%;height:auto;vertical-align:middle;}',
      '.ams-chips{margin-bottom:4px;}',
      '.ams-chip{display:inline-block;margin:2px;padding:4px 7px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;font-size:11.5px;font-weight:700;border-radius:3px;cursor:pointer;font-family:inherit;}',
      '.ams-chip:hover{background:#e2e8f0;border-color:#1d4ed8;}',
      '.ams-chip-struct{background:#eff6ff;border-color:#93c5fd;color:#1e3a8a;}',
      '.ams-input{width:100%;padding:7px 8px;border:1px solid #94a3b8;border-radius:4px;font-size:12.5px;font-family:Consolas,"Courier New",monospace;direction:ltr;text-align:left;background:#fff;color:#0f172a;}',
      '.ams-check{display:block;font-size:11.5px;font-weight:700;color:#334155;cursor:pointer;}',
      '.ams-check input{vertical-align:middle;margin-left:5px;}',
      '.ams-seg{display:table;width:100%;table-layout:fixed;border:1px solid #cbd5e1;border-radius:3px;overflow:hidden;margin-bottom:6px;}',
      '.ams-seg button{display:table-cell;width:50%;border:0;padding:5px;font-size:11px;font-weight:700;cursor:pointer;background:#f8fafc;color:#334155;font-family:inherit;}',
      '.ams-seg button.active{background:#1d4ed8;color:#ffffff;}',
      '.ams-select{padding:4px 6px;border:1px solid #94a3b8;border-radius:3px;font-size:11.5px;font-weight:700;background:#fff;color:#0f172a;}',
      '.ams-status{padding:7px 9px;border-radius:4px;font-size:11px;font-weight:700;margin-bottom:8px;border:1px solid #bfdbfe;background:#eff6ff;color:#1e3a8a;}',
      '.ams-status.success{border-color:#99f6e4;background:#f0fdfa;color:#115e59;}',
      '.ams-status.warn{border-color:#fde68a;background:#fffbeb;color:#92400e;}',
      '.ams-status.error{border-color:#fecaca;background:#fef2f2;color:#991b1b;}',
      '.ams-hint{font-size:10.5px;line-height:1.5;color:#64748b;margin:4px 0 0 0;}'
    ].join('\n');

    var styleEl = document.createElement('style');
    styleEl.id = 'amath-ie11-styles';
    styleEl.type = 'text/css';
    if (styleEl.styleSheet) {
      styleEl.styleSheet.cssText = css;
    } else {
      styleEl.appendChild(document.createTextNode(css));
    }
    document.getElementsByTagName('head')[0].appendChild(styleEl);
  }

  function el(id) {
    return document.getElementById(id);
  }

  function setStatus(msg, kind) {
    state.statusText = msg;
    state.statusType = kind || 'info';
    var box = el('ams-status-box');
    if (!box) return;
    box.className = 'ams-status ' + state.statusType;
    box.innerText = state.statusText;
  }

  function setBusy(isBusy) {
    state.busy = isBusy;
    var ids = ['ams-btn-read', 'ams-btn-save', 'ams-btn-new'];
    for (var i = 0; i < ids.length; i++) {
      var b = el(ids[i]);
      if (b) b.disabled = isBusy;
    }
  }

  function updateConnectionBadge() {
    var sub = el('ams-conn-sub');
    if (!sub) return;
    if (!state.inWordHost) {
      sub.innerText = 'وضع المعاينة (Word 2016 Fallback)';
    } else if (state.listenerActive) {
      sub.innerText = 'متصل بـ Word • الالتقاط التلقائي مفعّل';
    } else {
      sub.innerText = 'متصل بمستند Word';
    }
  }

  function syncControlsFromState() {
    var inp = el('ams-latex-input');
    if (inp) inp.value = state.latex;

    var eastBtn = el('ams-num-eastern');
    var westBtn = el('ams-num-western');
    if (eastBtn && westBtn) {
      eastBtn.className = state.numeralSystem === 'eastern' ? 'active' : '';
      westBtn.className = state.numeralSystem === 'western' ? 'active' : '';
    }

    var sel = el('ams-font-select');
    if (sel) sel.value = String(state.fontSizePt);

    var saveBtn = el('ams-btn-save');
    if (saveBtn) {
      saveBtn.innerText = state.isEditingSelected
        ? 'تحديث المعادلة المحددة في Word'
        : 'إدراج المعادلة في مستند Word';
    }
  }

  function updateLivePreview() {
    var canvas = el('ams-preview-canvas');
    if (!canvas) return;
    try {
      renderLatexToCanvas(canvas, state.latex || ' ', {
        fontSizePt: Math.max(14, state.fontSizePt),
        numeralSystem: state.numeralSystem,
        scale: 1.5,
        padX: 10,
        padY: 6
      });
    } catch (e) {
      // Ignore transient typing parse issues
    }
  }

  function insertAtCursor(snippet, cursorOffsetFromEnd) {
    var inp = el('ams-latex-input');
    if (!inp) return;
    var val = inp.value || '';
    var start = typeof inp.selectionStart === 'number' ? inp.selectionStart : val.length;
    var end = typeof inp.selectionEnd === 'number' ? inp.selectionEnd : val.length;
    var next = val.slice(0, start) + snippet + val.slice(end);
    inp.value = next;
    state.latex = next;
    updateLivePreview();
    inp.focus();
    var pos = start + snippet.length - (cursorOffsetFromEnd || 0);
    if (typeof inp.setSelectionRange === 'function') {
      inp.setSelectionRange(pos, pos);
    }
  }

  function buildUi() {
    injectStyles();
    var root = el('root');
    if (!root) return;

    root.innerHTML = [
      '<div class="ams-wrap">',
      '  <div class="ams-head">',
      '    <div class="ams-badge">√</div>',
      '    <div>',
      '      <h1 class="ams-title">محرر المعادلات العربية لـ Word</h1>',
      '      <p id="ams-conn-sub" class="ams-sub">جاري الاتصال بـ Word...</p>',
      '    </div>',
      '  </div>',

      '  <div class="ams-row">',
      '    <div class="ams-cell"><button id="ams-btn-read" type="button" class="ams-btn ams-btn-primary">قراءة المعادلة المحددة</button></div>',
      '    <div class="ams-cell"><button id="ams-btn-new" type="button" class="ams-btn">معادلة جديدة</button></div>',
      '  </div>',

      '  <div class="ams-card">',
      '    <label class="ams-check"><input id="ams-auto-check" type="checkbox" checked />فتح/التقاط المعادلة تلقائياً عند النقر عليها في Word</label>',
      '  </div>',

      '  <div id="ams-status-box" class="ams-status info">انقر على أي معادلة عربية في المستند أو اكتب معادلة جديدة أدناه.</div>',

      '  <div class="ams-card">',
      '    <span class="ams-label">المعاينة الحية:</span>',
      '    <div class="ams-preview-box"><canvas id="ams-preview-canvas" class="ams-preview-canvas"></canvas></div>',
      '  </div>',

      '  <div class="ams-card">',
      '    <span class="ams-label">تراكيب جاهزة:</span>',
      '    <div id="ams-struct-chips" class="ams-chips"></div>',
      '    <span class="ams-label" style="margin-top:6px;">رموز سريعة:</span>',
      '    <div id="ams-sym-chips" class="ams-chips"></div>',
      '    <span class="ams-label" style="margin-top:6px;">صيغة المعادلة:</span>',
      '    <input id="ams-latex-input" type="text" class="ams-input" />',
      '  </div>',

      '  <div class="ams-card">',
      '    <span class="ams-label">الأرقام والحجم:</span>',
      '    <div class="ams-seg">',
      '      <button id="ams-num-eastern" type="button" class="active">هندية (١٢٣)</button>',
      '      <button id="ams-num-western" type="button">عربية (123)</button>',
      '    </div>',
      '    <div style="display:flex;align-items:center;justify-content:space-between;">',
      '      <span style="font-size:11.5px;font-weight:700;color:#475569;">حجم الخط (pt):</span>',
      '      <select id="ams-font-select" class="ams-select">',
      '        <option value="10">10pt</option>',
      '        <option value="11">11pt</option>',
      '        <option value="12">12pt</option>',
      '        <option value="13" selected>13pt</option>',
      '        <option value="14">14pt</option>',
      '        <option value="16">16pt</option>',
      '        <option value="18">18pt</option>',
      '        <option value="20">20pt</option>',
      '      </select>',
      '    </div>',
      '  </div>',

      '  <button id="ams-btn-save" type="button" class="ams-btn ams-btn-save">إدراج المعادلة في مستند Word</button>',
      '  <p class="ams-hint">ملاحظة: يمكن تعديل المعادلات العربية المُصدّرة من النسخة الجديدة في استوديو الرياضيات عبر النقر عليها ثم الحفظ.</p>',
      '</div>'
    ].join('\n');

    var structs = [
      { label: 'كسر', code: '\\frac{}{}', back: 3 },
      { label: 'جذر √', code: '\\sqrt{}', back: 1 },
      { label: 'جذر نوني', code: '\\sqrt[3]{}', back: 1 },
      { label: 'أس ²', code: '^{2}', back: 0 },
      { label: 'س^ن', code: '^{}', back: 1 },
      { label: 'جا', code: '\\sin()', back: 1 },
      { label: 'جتا', code: '\\cos()', back: 1 },
      { label: 'ظا', code: '\\tan()', back: 1 }
    ];

    var structContainer = el('ams-struct-chips');
    for (var i = 0; i < structs.length; i++) {
      (function (item) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ams-chip ams-chip-struct';
        b.innerText = item.label;
        b.onclick = function () {
          insertAtCursor(item.code, item.back);
        };
        structContainer.appendChild(b);
      })(structs[i]);
    }

    var syms = [
      { label: 'س', code: 'x' },
      { label: 'ص', code: 'y' },
      { label: 'ع', code: 'z' },
      { label: '+', code: ' + ' },
      { label: '−', code: ' - ' },
      { label: '×', code: ' \\times ' },
      { label: '÷', code: ' \\div ' },
      { label: '=', code: ' = ' },
      { label: '(', code: '(' },
      { label: ')', code: ')' },
      { label: 'π', code: '\\pi' },
      { label: '°', code: '^{\\circ}' },
      { label: '∞', code: '\\infty' },
      { label: '≤', code: ' \\le ' },
      { label: '≥', code: ' \\ge ' }
    ];

    var symContainer = el('ams-sym-chips');
    for (var j = 0; j < syms.length; j++) {
      (function (sym) {
        var sb = document.createElement('button');
        sb.type = 'button';
        sb.className = 'ams-chip';
        sb.innerText = sym.label;
        sb.onclick = function () {
          insertAtCursor(sym.code, 0);
        };
        symContainer.appendChild(sb);
      })(syms[j]);
    }

    el('ams-btn-read').onclick = handleReadSelected;
    el('ams-btn-save').onclick = handleSaveToWord;
    el('ams-btn-new').onclick = function () {
      state.latex = '';
      state.isEditingSelected = false;
      syncControlsFromState();
      updateLivePreview();
      setStatus('اكتب المعادلة الجديدة أو استخدم الأزرار أعلاه ثم اضغط إدراج.', 'info');
      var inp = el('ams-latex-input');
      if (inp) inp.focus();
    };

    el('ams-auto-check').onchange = function (e) {
      var target = e.target || window.event.srcElement;
      state.autoOpenOnSelect = Boolean(target.checked);
    };

    var latexInp = el('ams-latex-input');
    latexInp.oninput = function () {
      state.latex = latexInp.value;
      updateLivePreview();
    };
    latexInp.onkeyup = function () {
      if (state.latex !== latexInp.value) {
        state.latex = latexInp.value;
        updateLivePreview();
      }
    };

    el('ams-num-eastern').onclick = function () {
      state.numeralSystem = 'eastern';
      syncControlsFromState();
      updateLivePreview();
    };

    el('ams-num-western').onclick = function () {
      state.numeralSystem = 'western';
      syncControlsFromState();
      updateLivePreview();
    };

    el('ams-font-select').onchange = function () {
      state.fontSizePt = parseInt(el('ams-font-select').value, 10) || 13;
      updateLivePreview();
    };

    syncControlsFromState();
    updateConnectionBadge();
    updateLivePreview();
  }

  function startApp(inWord) {
    if (booted) {
      if (inWord && !state.inWordHost) {
        state.inWordHost = true;
        updateConnectionBadge();
        registerSelectionHandler();
      }
      return;
    }
    booted = true;
    state.inWordHost = Boolean(inWord);
    buildUi();
    if (state.inWordHost) {
      registerSelectionHandler();
    }
  }

  function initOfficeBridge() {
    if (window.Office) {
      var prevInit = window.Office.initialize;
      window.Office.initialize = function (reason) {
        if (typeof prevInit === 'function') {
          try {
            prevInit(reason);
          } catch (e) {}
        }
        startApp(Boolean(window.Word));
      };

      if (typeof window.Office.onReady === 'function') {
        try {
          window.Office.onReady(function (info) {
            startApp(Boolean(window.Word && info && info.host));
          });
        } catch (e) {}
      }
    }

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      window.setTimeout(function () {
        if (!booted) {
          startApp(Boolean(window.Word));
        }
      }, 600);
    } else if (window.addEventListener) {
      window.addEventListener('DOMContentLoaded', function () {
        window.setTimeout(function () {
          if (!booted) {
            startApp(Boolean(window.Word));
          }
        }, 600);
      });
    }
  }

  initOfficeBridge();
})();
