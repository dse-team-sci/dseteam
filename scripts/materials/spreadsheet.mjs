import { writeZip } from "./zip.mjs";

// sheet: { name, columns, rows, widths? }；单元格为字符串、数字或 null。
const encoder = new TextEncoder();
const namespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

function xml(value) {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function columnName(index) {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + (n - 1) % 26) + name;
  return name;
}

function cell(value, row, column) {
  const address = `${columnName(column)}${row}`;
  const style = row === 1 ? 1 : 0;
  if (typeof value === "number" && Number.isFinite(value)) return `<c r="${address}" s="${style}"><v>${value}</v></c>`;
  const text = String(value ?? "");
  if (text.length > 32767) throw new Error("Excel 单元格超过 32767 字符，请缩短超长表格字段后重新导出。");
  // 所有来源文字都写成字符串，开头的等号不会变成公式。
  return `<c r="${address}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(text)}</t></is></c>`;
}

function worksheet(sheet) {
  const rows = [sheet.columns, ...(sheet.rows.length ? sheet.rows : [["暂无内容"]])];
  const end = `${columnName(Math.max(0, sheet.columns.length - 1))}${rows.length}`;
  const columns = sheet.columns.map((_, index) => `<col min="${index + 1}" max="${index + 1}" width="${sheet.widths?.[index] ?? 24}" customWidth="1"/>`).join("");
  const data = rows.map((values, index) => {
    const lines = Math.max(1, ...values.map((value, column) => {
      const text = String(value ?? "");
      const width = Math.max(10, (sheet.widths?.[column] ?? 24) * 0.9);
      return text.split("\n").reduce((total, line) => total + Math.max(1, Math.ceil(Array.from(line).reduce((count, character) => count + (character.codePointAt(0) >= 0x2e80 ? 2 : 1), 0) / width)), 0);
    }));
    const height = index === 0 ? 30 : Math.min(409, Math.max(25, lines * 16));
    return `<row r="${index + 1}" ht="${height}" customHeight="1">${values.map((value, column) => cell(value, index + 1, column)).join("")}</row>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${namespace}"><dimension ref="A1:${end}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="25"/><cols>${columns}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${end}"/></worksheet>`;
}

const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${namespace}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF284B63"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** 生成仅含文字和数值的 XLSX，不引入额外依赖。 */
export function exportSpreadsheet(sheets, exportedAt = new Date()) {
  const names = new Set();
  const titles = sheets.map((sheet) => {
    const base = Array.from(sheet.name.replace(/[\\/*?:\[\]]/g, "_")).slice(0, 26).join("") || "清单";
    let name = base;
    for (let index = 2; names.has(name.toLowerCase()); index++) name = `${base}_${index}`;
    names.add(name.toLowerCase());
    return name;
  });
  const relationshipType = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
  const types = sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("");
  const entries = [
    { name: "[Content_Types].xml", text: `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${types}</Types>` },
    { name: "_rels/.rels", text: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relationshipType}officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", text: `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${namespace}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${titles.map((name, index) => `<sheet name="${xml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")}</sheets></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", text: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${relationshipType}worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${relationshipType}styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", text: styles },
    ...sheets.map((sheet, index) => ({ name: `xl/worksheets/sheet${index + 1}.xml`, text: worksheet(sheet) })),
  ];
  return writeZip(entries.map(({ name, text }) => ({ name, bytes: encoder.encode(text) })), exportedAt);
}
