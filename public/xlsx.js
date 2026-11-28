/* IMPULZ - escritor mínimo de Excel (.xlsx), sin librerías ni Internet.
   Genera un libro con una hoja por gráfico: tabla con formato + gráfico nativo de Excel (líneas, columnas, barras, circular).

   window.XLSX_LITE.download(nombreArchivo, hojas)   -> descarga el archivo
   window.XLSX_LITE.build(hojas)                     -> Blob

   hoja = {
     name:  'Tendencia',                      // máx. 31 caracteres
     title: 'Tendencia de ventas',            // celda A1 (opcional)
     notes: ['Periodo: ...'],                 // líneas bajo el título (opcional)
     head:  [{ t: 'Fecha', f: 'date' }, { t: 'Ingresos', f: 'money' }],   // f: text | date | money | int | dec | pct
     rows:  [['2026-11-01', 120], ...],
     chart: { type: 'line' | 'col' | 'stack' | 'bar' | 'pie', title: '...', cat: 0, ser: [1, 2] }   // opcional
   }
*/
(function () {
  const enc = new TextEncoder();
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const COLORS = ['16A078', 'F4B942', '2F6FD0', '2DD4A3', 'C8553D', '8B5CF6', '687789'];

  const xml = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const col = (n) => { let s = ''; for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  const ref = (c, r) => col(c) + (r + 1);
  const serial = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5) : null; };
  const sheetName = (n, used) => {
    let b = String(n || 'Hoja').replace(/[\[\]:*?\/\\]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Hoja', s = b, i = 2;
    while (used.has(s.toLowerCase())) { const x = ' ' + i++; s = b.slice(0, 31 - x.length) + x; }
    used.add(s.toLowerCase()); return s;
  };

  /* ---------- estilos ---------- */
  // índices de cellXfs
  const XF = { text: 0, head: 1, money: 2, int: 3, pct: 4, date: 5, title: 6, note: 7, dec: 8 };
  const STYLES = HEAD + `<styleSheet ${NS}>
<numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;S/ &quot;#,##0.00"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="166" formatCode="0.0%"/></numFmts>
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF142B45"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF687789"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF142B45"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFDCE3EB"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="9">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  /* ---------- hoja ---------- */
  function sheetXml(h, hasChart) {
    const notes = h.notes || [], headRow = 1 + notes.length + 1, rows = [], widths = h.head.map((c) => Math.max(10, String(c.t).length + 3));
    const cell = (c, r, v, s, kind) => {
      if (v === null || v === undefined || v === '') return `<c r="${ref(c, r)}" s="${s}"/>`;
      if (kind === 'date') { const n = serial(v); if (n !== null) return `<c r="${ref(c, r)}" s="${s}"><v>${n}</v></c>`; }
      if (kind !== 'text' && kind !== 'date' && Number.isFinite(Number(v))) return `<c r="${ref(c, r)}" s="${s}"><v>${Number(v)}</v></c>`;
      return `<c r="${ref(c, r)}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
    };
    if (h.title) rows.push(`<row r="1" ht="24" customHeight="1">${cell(0, 0, h.title, XF.title, 'text')}</row>`);
    notes.forEach((n, i) => rows.push(`<row r="${i + 2}">${cell(0, i + 1, n, XF.note, 'text')}</row>`));
    rows.push(`<row r="${headRow}" ht="22" customHeight="1">${h.head.map((c, i) => cell(i, headRow - 1, c.t, XF.head, 'text')).join('')}</row>`);
    h.rows.forEach((row, ri) => {
      const r = headRow + ri;
      rows.push(`<row r="${r + 1}">${h.head.map((c, i) => {
        const v = row[i], f = c.f || 'text';
        if (String(v ?? '').length + 2 > widths[i]) widths[i] = Math.min(60, String(v ?? '').length + 2);
        return cell(i, r, v, XF[f] ?? 0, f);
      }).join('')}</row>`);
    });
    const last = headRow + h.rows.length, ncol = h.head.length;
    return HEAD + `<worksheet ${NS} xmlns:r="${REL}"><dimension ref="A1:${ref(ncol - 1, Math.max(0, last - 1))}"/>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${headRow}" topLeftCell="A${headRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${rows.join('')}</sheetData>
${h.rows.length ? `<autoFilter ref="A${headRow}:${ref(ncol - 1, headRow - 1 + h.rows.length)}"/>` : ''}
${hasChart ? '<drawing r:id="rId1"/>' : ''}</worksheet>`;
  }

  /* ---------- gráfico nativo ---------- */
  function chartXml(h, sheet) {
    const c = h.chart, headRow = 1 + (h.notes || []).length + 1, n = h.rows.length, q = `'${sheet.replace(/'/g, "''")}'`;
    const r0 = headRow + 1, r1 = headRow + n; // filas (1-based) de datos
    const range = (ci) => `${q}!$${col(ci)}$${r0}:$${col(ci)}$${r1}`;
    const strCache = (arr) => `<c:strCache><c:ptCount val="${arr.length}"/>${arr.map((v, i) => `<c:pt idx="${i}"><c:v>${xml(v)}</c:v></c:pt>`).join('')}</c:strCache>`;
    const numCache = (arr) => `<c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${arr.length}"/>${arr.map((v, i) => `<c:pt idx="${i}"><c:v>${Number(v) || 0}</c:v></c:pt>`).join('')}</c:numCache>`;
    const cats = h.rows.map((r) => r[c.cat]), isDate = h.head[c.cat].f === 'date';
    const fill = (i) => `<c:spPr><a:solidFill><a:srgbClr val="${COLORS[i % COLORS.length]}"/></a:solidFill></c:spPr>`;
    const stroke = (i) => `<c:spPr><a:ln w="31750" cap="rnd"><a:solidFill><a:srgbClr val="${COLORS[i % COLORS.length]}"/></a:solidFill><a:round/></a:ln></c:spPr>`;
    const ser = c.ser.map((si, k) => {
      const name = `<c:tx><c:strRef><c:f>${q}!$${col(si)}$${headRow}</c:f>${strCache([h.head[si].t])}</c:strRef></c:tx>`;
      const cat = isDate ? `<c:cat><c:numRef><c:f>${range(c.cat)}</c:f><c:numCache><c:formatCode>yyyy\\-mm\\-dd</c:formatCode><c:ptCount val="${n}"/>${cats.map((v, i) => `<c:pt idx="${i}"><c:v>${serial(v) || 0}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:cat>`
        : `<c:cat><c:strRef><c:f>${range(c.cat)}</c:f>${strCache(cats)}</c:strRef></c:cat>`;
      const val = `<c:val><c:numRef><c:f>${range(si)}</c:f>${numCache(h.rows.map((r) => r[si]))}</c:numRef></c:val>`;
      if (c.type === 'line') return `<c:ser><c:idx val="${k}"/><c:order val="${k}"/>${name}${stroke(k)}<c:marker><c:symbol val="none"/></c:marker>${cat}${val}<c:smooth val="0"/></c:ser>`;
      if (c.type === 'pie') return `<c:ser><c:idx val="${k}"/><c:order val="${k}"/>${name}${cats.map((_, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/>${fill(i)}</c:dPt>`).join('')}<c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:showLeaderLines val="1"/></c:dLbls>${cat}${val}</c:ser>`;
      return `<c:ser><c:idx val="${k}"/><c:order val="${k}"/>${name}${fill(k)}<c:invertIfNegative val="0"/>${cat}${val}</c:ser>`;
    }).join('');
    const axes = '<c:axId val="111111"/><c:axId val="222222"/>';
    let plot;
    if (c.type === 'line') plot = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${ser}<c:marker val="1"/>${axes}</c:lineChart>`;
    else if (c.type === 'pie') plot = `<c:doughnutChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/><c:holeSize val="55"/></c:doughnutChart>`;
    else {
      const horiz = c.type === 'bar', stacked = c.type === 'stack';
      plot = `<c:barChart><c:barDir val="${horiz ? 'bar' : 'col'}"/><c:grouping val="${stacked ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>${ser}<c:gapWidth val="60"/>${stacked ? '<c:overlap val="100"/>' : ''}${axes}</c:barChart>`;
    }
    const horiz = c.type === 'bar', txPr = '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"><a:solidFill><a:srgbClr val="687789"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="es-PE"/></a:p></c:txPr>';
    const grid = '<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="DCE3EB"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>';
    const axisXml = c.type === 'pie' ? '' :
      `<c:catAx><c:axId val="111111"/><c:scaling><c:orientation val="${horiz ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${horiz ? 'l' : 'b'}"/><c:numFmt formatCode="${isDate ? 'yyyy\\-mm\\-dd' : 'General'}" sourceLinked="${isDate ? 1 : 0}"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${txPr}<c:crossAx val="222222"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>` +
      `<c:valAx><c:axId val="222222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${horiz ? 'b' : 'l'}"/>${grid}<c:numFmt formatCode="General" sourceLinked="1"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${txPr}<c:crossAx val="111111"/><c:crosses val="${horiz ? 'max' : 'autoZero'}"/><c:crossBetween val="between"/></c:valAx>`;
    const title = `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1300" b="1"/></a:pPr><a:r><a:rPr lang="es-PE" sz="1300" b="1"/><a:t>${xml(c.title || h.title || h.name)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
    return HEAD + `<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}"><c:roundedCorners val="0"/><c:chart>${title}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}${axisXml}</c:plotArea><c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="DCE3EB"/></a:solidFill></a:ln></c:spPr></c:chartSpace>`;
  }
  function drawingXml(h) {
    const c0 = h.head.length + 1, r0 = 1 + (h.notes || []).length;
    return HEAD + `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:twoCellAnchor><xdr:from><xdr:col>${c0}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r0}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${c0 + 9}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r0 + 22}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Gráfico"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="${REL}" r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`;
  }

  /* ---------- ZIP (sin compresión) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [], central = []; let off = 0;
    files.forEach(([name, text]) => {
      const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, nb, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, off, true);
      central.push(ch.buffer, nb);
      off += 30 + nb.length + data.length;
    });
    const csize = central.reduce((t, p) => t + p.byteLength, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /* ---------- libro ---------- */
  function build(sheets) {
    const list = sheets.filter((h) => h && h.head && h.head.length);
    if (!list.length) throw new Error('No hay datos para exportar');
    const used = new Set(), files = [], ct = [], wbSheets = [], wbRels = []; let nChart = 0;
    list.forEach((h, i) => {
      const n = i + 1, name = sheetName(h.name, used), hasChart = !!(h.chart && h.rows.length && h.chart.ser && h.chart.ser.length);
      files.push([`xl/worksheets/sheet${n}.xml`, sheetXml(h, hasChart)]);
      ct.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
      wbSheets.push(`<sheet name="${xml(name)}" sheetId="${n}" r:id="rId${n}"/>`);
      wbRels.push(`<Relationship Id="rId${n}" Type="${REL}/worksheet" Target="worksheets/sheet${n}.xml"/>`);
      if (hasChart) {
        const k = ++nChart;
        files.push([`xl/worksheets/_rels/sheet${n}.xml.rels`, HEAD + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/drawing" Target="../drawings/drawing${k}.xml"/></Relationships>`]);
        files.push([`xl/drawings/drawing${k}.xml`, drawingXml(h)]);
        files.push([`xl/drawings/_rels/drawing${k}.xml.rels`, HEAD + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/chart" Target="../charts/chart${k}.xml"/></Relationships>`]);
        files.push([`xl/charts/chart${k}.xml`, chartXml(h, name)]);
        ct.push(`<Override PartName="/xl/drawings/drawing${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/charts/chart${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
      }
    });
    const sid = list.length + 1;
    wbRels.push(`<Relationship Id="rId${sid}" Type="${REL}/styles" Target="styles.xml"/>`);
    const head = [
      ['[Content_Types].xml', HEAD + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ct.join('')}</Types>`],
      ['_rels/.rels', HEAD + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', HEAD + `<workbook ${NS} xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets>${wbSheets.join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', HEAD + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels.join('')}</Relationships>`],
      ['xl/styles.xml', STYLES]
    ];
    return zip(head.concat(files));
  }

  function download(filename, sheets) {
    const blob = build(sheets), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  window.XLSX_LITE = { build, download };
})();
