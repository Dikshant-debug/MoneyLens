"use strict";
/* Tiny .xlsx writer: sheets with styles, formulas, freeze panes, filters, data bars and native Excel charts.
   No libraries, no DOM: returns a Uint8Array (a stored zip). Works offline, in any browser. */
const XL_STYLES = {
  // name: [font, fill, border, numFmt, align]
  default: [0, 0, 0, 0, ""],
  h: [2, 2, 0, 0, 'horizontal="center" vertical="center" wrapText="1"'],
  title: [3, 0, 0, 0, 'vertical="center"'],
  sub: [4, 0, 0, 0, ""],
  sec: [7, 0, 0, 0, ""],
  txt: [0, 0, 1, 0, ""],
  wrap: [0, 0, 1, 0, 'vertical="top" wrapText="1"'],
  m0: [0, 0, 1, 164, ""],
  m2: [0, 0, 1, 165, ""],
  pct: [0, 0, 1, 9, ""],
  date: [0, 0, 1, 167, 'horizontal="left"'],
  bold: [1, 0, 1, 0, ""],
  tot: [1, 3, 2, 0, ""],
  totm: [1, 3, 2, 164, ""],
  totp: [1, 3, 2, 9, ""],
  kl_green: [6, 4, 0, 0, 'horizontal="center" vertical="center"'],
  kl_red: [6, 5, 0, 0, 'horizontal="center" vertical="center"'],
  kl_blue: [6, 6, 0, 0, 'horizontal="center" vertical="center"'],
  kl_amber: [6, 7, 0, 0, 'horizontal="center" vertical="center"'],
  kl_purple: [6, 3, 0, 0, 'horizontal="center" vertical="center"'],
  kv_green: [5, 4, 0, 164, 'horizontal="center" vertical="center"'],
  kv_red: [5, 5, 0, 164, 'horizontal="center" vertical="center"'],
  kv_blue: [5, 6, 0, 164, 'horizontal="center" vertical="center"'],
  kv_amber: [5, 7, 0, 164, 'horizontal="center" vertical="center"'],
  kv_purple: [5, 3, 0, 164, 'horizontal="center" vertical="center"'],
};
const XL_NAMES = Object.keys(XL_STYLES);
const xlEsc = s =>
  String(s).replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
const xlCol = i => {
  let s = "";
  for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
};
const xlRef = (r, c) => xlCol(c) + (r + 1);
const xlDate = iso =>
  (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5;
const xlQ = n => (/^[A-Za-z0-9_]+$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`);

function xlStylesXml() {
  const fonts = [
    '<font><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/></font>',
    '<font><b/><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/></font>',
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>',
    '<font><b/><sz val="20"/><color rgb="FF4C1D95"/><name val="Calibri"/></font>',
    '<font><i/><sz val="10"/><color rgb="FF6B7280"/><name val="Calibri"/></font>',
    '<font><b/><sz val="18"/><color rgb="FF1F2937"/><name val="Calibri"/></font>',
    '<font><b/><sz val="10"/><color rgb="FF4B5563"/><name val="Calibri"/></font>',
    '<font><b/><sz val="13"/><color rgb="FF7C3AED"/><name val="Calibri"/></font>',
  ];
  const fill = c =>
    `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const fills = [
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    fill("7C3AED"),
    fill("F3E8FF"),
    fill("DCFCE7"),
    fill("FEE2E2"),
    fill("DBEAFE"),
    fill("FEF3C7"),
  ];
  const borders = [
    "<border><left/><right/><top/><bottom/><diagonal/></border>",
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FFE5E7EB"/></bottom><diagonal/></border>',
    '<border><left/><right/><top style="thin"><color rgb="FF7C3AED"/></top><bottom style="thin"><color rgb="FF7C3AED"/></bottom><diagonal/></border>',
  ];
  const xfs = XL_NAMES.map(n => {
    const [f, fi, b, nf, al] = XL_STYLES[n];
    return `<xf numFmtId="${nf}" fontId="${f}" fillId="${fi}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1"${nf ? ' applyNumberFormat="1"' : ""}${al ? ` applyAlignment="1"><alignment ${al}/></xf>` : "/>"}`;
  });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;₹&quot;#,##0"/><numFmt numFmtId="165" formatCode="&quot;₹&quot;#,##0.00"/><numFmt numFmtId="167" formatCode="dd\\ mmm\\ yyyy"/></numFmts><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}

function xlSheetXml(sh, hasDrawing) {
  const rows = sh.rows || [];
  let maxC = 0;
  const rx = rows
    .map((row, r) => {
      const cells = (row || [])
        .map((cell, c) => {
          if (cell === null || cell === undefined) return "";
          maxC = Math.max(maxC, c + 1);
          const o = typeof cell === "object" ? cell : { v: cell };
          const si = Math.max(0, XL_NAMES.indexOf(o.s || "default")),
            ref = xlRef(r, c);
          if (o.f !== undefined)
            return `<c r="${ref}" s="${si}"><f>${xlEsc(o.f)}</f>${typeof o.v === "number" ? `<v>${o.v}</v>` : ""}</c>`;
          if (typeof o.v === "number" && isFinite(o.v)) return `<c r="${ref}" s="${si}"><v>${o.v}</v></c>`;
          if (o.v === "" || o.v === null || o.v === undefined) return `<c r="${ref}" s="${si}"/>`;
          return `<c r="${ref}" s="${si}" t="inlineStr"><is><t xml:space="preserve">${xlEsc(o.v)}</t></is></c>`;
        })
        .join("");
      const ht = sh.heights && sh.heights[r];
      return `<row r="${r + 1}"${ht ? ` ht="${ht}" customHeight="1"` : ""}>${cells}</row>`;
    })
    .join("");
  const cols = sh.widths
    ? `<cols>${sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`
    : "";
  const fz = sh.freeze
    ? `<pane ${sh.freeze.cols ? `xSplit="${sh.freeze.cols}" ` : ""}${sh.freeze.rows ? `ySplit="${sh.freeze.rows}" ` : ""}topLeftCell="${xlRef(sh.freeze.rows || 0, sh.freeze.cols || 0)}" activePane="${sh.freeze.rows && sh.freeze.cols ? "bottomRight" : sh.freeze.rows ? "bottomLeft" : "topRight"}" state="frozen"/>`
    : "";
  const bars = (sh.bars || [])
    .map(
      (b, i) =>
        `<conditionalFormatting sqref="${b.ref}"><cfRule type="dataBar" priority="${i + 1}"><dataBar><cfvo type="min"/><cfvo type="max"/><color rgb="FF${b.color || "A78BFA"}"/></dataBar></cfRule></conditionalFormatting>`
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr>${sh.tab ? `<tabColor rgb="FF${sh.tab}"/>` : ""}</sheetPr><sheetViews><sheetView workbookViewId="0"${sh.grid === false ? ' showGridLines="0"' : ""}${sh.first ? ' tabSelected="1"' : ""}>${fz}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/>${cols}<sheetData>${rx}</sheetData>${sh.filter ? `<autoFilter ref="${sh.filter}"/>` : ""}${(sh.merges || []).length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map(m => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}${bars}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>${hasDrawing ? '<drawing r:id="rId1"/>' : ""}</worksheet>`;
}

const XL_PALETTE = [
  "8B5CF6",
  "EC4899",
  "F59E0B",
  "10B981",
  "3B82F6",
  "EF4444",
  "14B8A6",
  "F97316",
  "A855F7",
  "84CC16",
];
function xlChartXml(ch) {
  const ser = ch.series
    .map((s, i) => {
      const col = s.color || XL_PALETTE[i % XL_PALETTE.length];
      const sp = `<c:spPr>${ch.type === "line" ? `<a:ln w="31750" cap="rnd"><a:solidFill><a:srgbClr val="${col}"/></a:solidFill><a:round/></a:ln>` : `<a:solidFill><a:srgbClr val="${col}"/></a:solidFill>`}</c:spPr>`;
      const tx = s.name ? `<c:tx><c:strRef><c:f>${xlEsc(s.name)}</c:f></c:strRef></c:tx>` : "";
      const cat = `<c:cat><c:strRef><c:f>${xlEsc(ch.cats)}</c:f></c:strRef></c:cat>`;
      const val = `<c:val><c:numRef><c:f>${xlEsc(s.ref)}</c:f></c:numRef></c:val>`;
      if (ch.type === "pie") {
        const dpt = (s.colors || [])
          .map(
            (c, k) =>
              `<c:dPt><c:idx val="${k}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${c}"/></a:solidFill><a:ln w="19050"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:dPt>`
          )
          .join("");
        return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/>${tx}${dpt}<c:dLbls><c:numFmt formatCode="0%" sourceLinked="0"/><c:spPr><a:noFill/></c:spPr><c:txPr><a:bodyPr/><a:p><a:pPr><a:defRPr sz="900" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:showLeaderLines val="0"/></c:dLbls>${cat}${val}</c:ser>`;
      }
      if (ch.type === "line")
        return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/>${tx}${sp}<c:marker><c:symbol val="circle"/><c:size val="7"/><c:spPr><a:solidFill><a:srgbClr val="${col}"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:marker>${cat}${val}<c:smooth val="0"/></c:ser>`;
      return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/>${tx}${sp}<c:invertIfNegative val="0"/>${cat}${val}</c:ser>`;
    })
    .join("");
  const horiz = ch.type === "bar";
  const axes = `<c:catAx><c:axId val="111"/><c:scaling><c:orientation val="${horiz ? "maxMin" : "minMax"}"/></c:scaling><c:delete val="0"/><c:axPos val="${horiz ? "l" : "b"}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="D1D5DB"/></a:solidFill></a:ln></c:spPr><c:crossAx val="222"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx><c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${horiz ? "t" : "l"}"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E5E7EB"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="&quot;₹&quot;#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr><c:crossAx val="111"/><c:crosses val="${horiz ? "max" : "autoZero"}"/><c:crossBetween val="between"/></c:valAx>`;
  let plot;
  if (ch.type === "pie")
    plot = `<c:doughnutChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/><c:holeSize val="55"/></c:doughnutChart>`;
  else if (ch.type === "line")
    plot = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${ser}<c:marker val="1"/><c:axId val="111"/><c:axId val="222"/></c:lineChart>${axes}`;
  else
    plot = `<c:barChart><c:barDir val="${horiz ? "bar" : "col"}"/><c:grouping val="${ch.stacked ? "stacked" : "clustered"}"/><c:varyColors val="0"/>${ser}<c:gapWidth val="${ch.stacked ? 60 : 70}"/>${ch.stacked ? '<c:overlap val="100"/>' : ""}<c:axId val="111"/><c:axId val="222"/></c:barChart>${axes}`;
  const legend =
    ch.legend === false
      ? ""
      : `<c:legend><c:legendPos val="${ch.type === "pie" ? "r" : "b"}"/><c:overlay val="0"/></c:legend>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1300" b="1"/></a:pPr><a:r><a:rPr lang="en-US" sz="1300" b="1"><a:solidFill><a:srgbClr val="4C1D95"/></a:solidFill></a:rPr><a:t>${xlEsc(ch.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}</c:plotArea>${legend}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="E5E7EB"/></a:solidFill></a:ln></c:spPr></c:chartSpace>`;
}
function xlDrawingXml(charts) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">${charts
    .map(
      (c, i) =>
        `<xdr:twoCellAnchor><xdr:from><xdr:col>${c.at[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.at[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${c.at[2]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.at[3]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Chart ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`
    )
    .join("")}</xdr:wsDr>`;
}

/* ---- stored zip ---- */
const XL_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function xlCrc(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = XL_CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function xlZip(files) {
  const enc = new TextEncoder(),
    parts = [],
    central = [];
  let off = 0;
  const u16 = n => [n & 255, (n >>> 8) & 255],
    u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
  for (const [name, text] of files) {
    const nb = enc.encode(name),
      data = enc.encode(text),
      crc = xlCrc(data);
    const head = [
      ...u32(0x04034b50),
      ...u16(20),
      ...u16(0x0800),
      ...u16(0),
      ...u16(0),
      ...u16(33),
      ...u32(crc),
      ...u32(data.length),
      ...u32(data.length),
      ...u16(nb.length),
      ...u16(0),
    ];
    parts.push(new Uint8Array(head), nb, data);
    central.push(
      new Uint8Array([
        ...u32(0x02014b50),
        ...u16(20),
        ...u16(20),
        ...u16(0x0800),
        ...u16(0),
        ...u16(0),
        ...u16(33),
        ...u32(crc),
        ...u32(data.length),
        ...u32(data.length),
        ...u16(nb.length),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u32(0),
        ...u32(off),
      ]),
      nb
    );
    off += head.length + nb.length + data.length;
  }
  const cdSize = central.reduce((a, p) => a + p.length, 0);
  const end = new Uint8Array([
    ...u32(0x06054b50),
    ...u16(0),
    ...u16(0),
    ...u16(files.length),
    ...u16(files.length),
    ...u32(cdSize),
    ...u32(off),
    ...u16(0),
  ]);
  const all = [...parts, ...central, end],
    out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
  let p = 0;
  for (const a of all) {
    out.set(a, p);
    p += a.length;
  }
  return out;
}

/* sheets: [{name, rows, widths, heights, freeze, filter, merges, bars, tab, grid, first, charts:[{type,title,cats,series,at,stacked}]}] */
function xlsxBuild(sheets) {
  const files = [];
  const ct = [
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
  ];
  let chartN = 0,
    drawN = 0;
  const wbSheets = [],
    wbRels = [];
  sheets.forEach((sh, i) => {
    const n = i + 1,
      hasCh = sh.charts && sh.charts.length;
    files.push([`xl/worksheets/sheet${n}.xml`, xlSheetXml({ ...sh, first: i === 0 }, hasCh)]);
    ct.push(
      `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    );
    wbSheets.push(`<sheet name="${xlEsc(sh.name)}" sheetId="${n}" r:id="rId${n}"/>`);
    wbRels.push(
      `<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`
    );
    if (hasCh) {
      drawN++;
      files.push([
        `xl/worksheets/_rels/sheet${n}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawN}.xml"/></Relationships>`,
      ]);
      files.push([`xl/drawings/drawing${drawN}.xml`, xlDrawingXml(sh.charts)]);
      ct.push(
        `<Override PartName="/xl/drawings/drawing${drawN}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`
      );
      const rels = sh.charts.map((c, k) => {
        chartN++;
        files.push([`xl/charts/chart${chartN}.xml`, xlChartXml(c)]);
        ct.push(
          `<Override PartName="/xl/charts/chart${chartN}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`
        );
        return `<Relationship Id="rId${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartN}.xml"/>`;
      });
      files.push([
        `xl/drawings/_rels/drawing${drawN}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`,
      ]);
    }
  });
  wbRels.push(
    `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
  );
  files.unshift(
    [
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${ct.join("")}</Types>`,
    ],
    [
      "_rels/.rels",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ],
    [
      "xl/workbook.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${wbSheets.join("")}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels.join("")}</Relationships>`,
    ],
    ["xl/styles.xml", xlStylesXml()]
  );
  return xlZip(files);
}
