import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

export function exportToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number>[],
) {
  const worksheet = XLSX.utils.json_to_sheet(rows)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31))
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`)
}

export function exportToPdf(
  filename: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  orientation: 'portrait' | 'landscape' = 'portrait',
) {
  const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' })

  doc.setFontSize(16)
  doc.setTextColor(15, 23, 42)
  doc.text(title, 40, 44)

  if (subtitle) {
    doc.setFontSize(10)
    doc.setTextColor(100, 116, 139)
    doc.text(subtitle, 40, 62)
  }

  autoTable(doc, {
    startY: subtitle ? 78 : 62,
    head: [headers],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: orientation === 'landscape' ? 7 : 8.5,
      cellPadding: orientation === 'landscape' ? 3 : 5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  })

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`)
}
