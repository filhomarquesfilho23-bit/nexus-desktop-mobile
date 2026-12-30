import React, {useMemo, useRef, useState} from 'react';
import * as XLSX from 'xlsx';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CloudUpload,
  DollarSign,
  Download,
  FileSpreadsheet,
  Italic,
  Percent,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {useGoogleAuth} from '../../services/googleAuth';
import {
  createGoogleSpreadsheet,
  updateGoogleSpreadsheetValues,
  WorkspaceAuthError,
} from '../../services/googleWorkspace';
import {ConfirmActionModal} from '../os/ConfirmActionModal';
import {
  cellKey,
  CellStyle,
  colIndexToLetter,
  createDefaultBudgetSheet,
  evaluateCell,
  formatCellDisplay,
  matrixToSheetCells,
  SheetTab,
  sheetToCsv,
  sheetToMatrix,
} from '../../utils/spreadsheet';

interface SpreadsheetAppProps {
  initialSheetData?: {
    title: string;
    rows: string[][];
    googleSpreadsheetId?: string;
    googleSheetTitle?: string;
  };
}

const STORAGE_KEY = 'nexus_excel_workbook_v1';

function loadSavedSheets(): SheetTab[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createDefaultBudgetSheet()];
    const parsed = JSON.parse(raw) as SheetTab[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore corrupted storage
  }
  return [createDefaultBudgetSheet()];
}

export const SpreadsheetApp: React.FC<SpreadsheetAppProps> = ({initialSheetData}) => {
  const {createFileAction, addDownload, showToast, openApp} = useOS();
  const {accessToken, needsAuth, handleTokenExpired} = useGoogleAuth();

  const [workbookName, setWorkbookName] = useState(
    initialSheetData?.title ?? 'Planilha NEXUS'
  );
  const [googleLink, setGoogleLink] = useState<{id: string; sheetTitle: string} | null>(
    initialSheetData?.googleSpreadsheetId
      ? {
          id: initialSheetData.googleSpreadsheetId,
          sheetTitle: initialSheetData.googleSheetTitle ?? 'Página1',
        }
      : null
  );

  const [sheets, setSheets] = useState<SheetTab[]>(() => {
    if (initialSheetData?.rows) {
      const converted = matrixToSheetCells(initialSheetData.rows);
      return [
        {
          id: 'sheet-google',
          name: initialSheetData.googleSheetTitle ?? 'Planilha 1',
          rows: converted.rows,
          cols: converted.cols,
          cells: converted.cells,
          styles: {},
        },
      ];
    }
    return loadSavedSheets();
  });

  const [activeSheetId, setActiveSheetId] = useState<string>(() => sheets[0]?.id ?? 'sheet-1');
  const [selectedCell, setSelectedCell] = useState<string>('B7');
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [syncConfirmOpen, setSyncConfirmOpen] = useState(false);
  const [syncingGoogle, setSyncingGoogle] = useState(false);

  const importRef = useRef<HTMLInputElement>(null);

  const activeSheet = useMemo(
    () => sheets.find((s) => s.id === activeSheetId) ?? sheets[0],
    [sheets, activeSheetId]
  );

  const persistSheets = (next: SheetTab[]) => {
    setSheets(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // storage quota guard
    }
  };

  const updateActiveSheet = (updater: (sheet: SheetTab) => SheetTab) => {
    const next = sheets.map((s) => (s.id === activeSheet.id ? updater(s) : s));
    persistSheets(next);
  };

  const setCellValue = (key: string, value: string) => {
    updateActiveSheet((sheet) => {
      const nextCells = {...sheet.cells};
      if (value === '') {
        delete nextCells[key];
      } else {
        nextCells[key] = value;
      }
      return {...sheet, cells: nextCells};
    });
  };

  const toggleStyle = (patch: Partial<CellStyle>) => {
    updateActiveSheet((sheet) => {
      const current = sheet.styles[selectedCell] ?? {};
      return {
        ...sheet,
        styles: {
          ...sheet.styles,
          [selectedCell]: {...current, ...patch},
        },
      };
    });
  };

  const selectedRaw = activeSheet.cells[selectedCell] ?? '';
  const selectedStyle = activeSheet.styles[selectedCell] ?? {};

  const handleAddRow = () => {
    updateActiveSheet((sheet) => ({...sheet, rows: Math.min(60, sheet.rows + 4)}));
  };

  const handleAddCol = () => {
    updateActiveSheet((sheet) => ({...sheet, cols: Math.min(20, sheet.cols + 2)}));
  };

  const handleAddSheet = () => {
    const id = `sheet-${Date.now()}`;
    const newSheet: SheetTab = {
      id,
      name: `Planilha ${sheets.length + 1}`,
      rows: 16,
      cols: 8,
      cells: {},
      styles: {},
    };
    persistSheets([...sheets, newSheet]);
    setActiveSheetId(id);
    setSelectedCell('A1');
  };

  const handleClearSheet = () => {
    updateActiveSheet((sheet) => ({...sheet, cells: {}, styles: {}}));
    showToast(`Aba "${activeSheet.name}" limpa.`, 'info');
  };

  const handleInsertSum = () => {
    // Auto-insert =SOMA of cells above selected cell
    const match = /^([A-Z]+)(\d+)$/.exec(selectedCell);
    if (!match) return;
    const col = match[1];
    const rowNum = parseInt(match[2], 10);
    if (rowNum <= 2) {
      setCellValue(selectedCell, '=SOMA(B2:B6)');
    } else {
      setCellValue(selectedCell, `=SOMA(${col}2:${col}${rowNum - 1})`);
    }
  };

  const handleExportXlsx = () => {
    const wb = XLSX.utils.book_new();
    for (const tab of sheets) {
      const matrix = sheetToMatrix(tab, true);
      const ws = XLSX.utils.aoa_to_sheet(matrix);
      XLSX.utils.book_append_sheet(wb, ws, tab.name.slice(0, 31));
    }
    const safeName = `${workbookName.trim() || 'Planilha_NEXUS'}.xlsx`;
    const arrayBuf = XLSX.write(wb, {bookType: 'xlsx', type: 'array'}) as ArrayBuffer;
    const blob = new Blob([arrayBuf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    addDownload({
      filename: safeName,
      source: 'NEXUS Planilhas (Excel)',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      sizeBytes: blob.size,
      status: 'completed',
    });
    showToast(`Arquivo Excel "${safeName}" exportado.`, 'success');
  };

  const handleSaveCsvToDocs = () => {
    const csv = sheetToCsv(activeSheet);
    const baseName = workbookName.trim() || 'Planilha';
    const filename = `${baseName}_${Date.now().toString().slice(-4)}.csv`;
    const res = createFileAction(ROOT_FOLDER_IDS.DOCUMENTS, filename, 'text', {
      content: csv,
      mimeType: 'text/csv',
    });
    if (res.error || !res.created) {
      showToast(res.error ?? 'Erro ao salvar CSV.', 'error');
      return;
    }
    addDownload({
      filename: res.created.name,
      source: 'NEXUS Planilhas (CSV)',
      mimeType: 'text/csv',
      sizeBytes: res.created.sizeBytes,
      status: 'completed',
      fileId: res.created.id,
    });
    showToast(`Salvo em Documentos como "${res.created.name}".`, 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, {type: 'array'});
      const importedTabs: SheetTab[] = wb.SheetNames.map((sheetName, idx) => {
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json<string[]>(ws, {
          header: 1,
          raw: false,
          defval: '',
        });
        const converted = matrixToSheetCells(rows);
        return {
          id: `imp-${Date.now()}-${idx}`,
          name: sheetName,
          rows: converted.rows,
          cols: converted.cols,
          cells: converted.cells,
          styles: {},
        };
      });
      if (importedTabs.length > 0) {
        persistSheets(importedTabs);
        setActiveSheetId(importedTabs[0].id);
        setWorkbookName(file.name.replace(/\.(xlsx|xls|csv)$/i, ''));
        setGoogleLink(null);
        setSelectedCell('A1');
        showToast(`Planilha "${file.name}" importada com sucesso.`, 'success');
      }
    } catch {
      showToast('Não foi possível ler este arquivo de planilha.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmGoogleSync = async () => {
    if (!accessToken) {
      setSyncConfirmOpen(false);
      openApp('google-suite', {googleTab: 'sheets'});
      return;
    }
    setSyncingGoogle(true);
    try {
      const matrix = sheetToMatrix(activeSheet, false);
      if (googleLink) {
        await updateGoogleSpreadsheetValues(
          accessToken,
          googleLink.id,
          googleLink.sheetTitle,
          matrix
        );
        showToast(`Google Sheets "${workbookName}" atualizado.`, 'success');
      } else {
        const created = await createGoogleSpreadsheet(
          accessToken,
          workbookName.trim() || 'Planilha NEXUS',
          matrix
        );
        setGoogleLink({id: created.spreadsheetId, sheetTitle: created.sheetTitle});
        showToast(`Planilha enviada ao Google Sheets com sucesso.`, 'success');
      }
      setSyncConfirmOpen(false);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        handleTokenExpired();
        showToast('Sessão do Google expirada. Faça login novamente no Google Suite.', 'error');
      } else {
        showToast(
          err instanceof Error ? err.message : 'Erro ao sincronizar com Google Sheets.',
          'error'
        );
      }
      setSyncConfirmOpen(false);
    } finally {
      setSyncingGoogle(false);
    }
  };

  const colsArray = useMemo(
    () => Array.from({length: activeSheet.cols}, (_, i) => i),
    [activeSheet.cols]
  );
  const rowsArray = useMemo(
    () => Array.from({length: activeSheet.rows}, (_, i) => i),
    [activeSheet.rows]
  );

  return (
    <div className="relative h-full flex flex-col bg-slate-50 dark:bg-[#070B13] text-slate-900 dark:text-slate-100">
      {/* Ribbon Header */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 min-w-[160px] flex-1">
          <FileSpreadsheet size={18} className="text-emerald-400 shrink-0" />
          <input
            type="text"
            value={workbookName}
            onChange={(e) => setWorkbookName(e.target.value)}
            aria-label="Nome da planilha"
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-[#060A13] border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-emerald-400 w-full max-w-[220px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => toggleStyle({bold: !selectedStyle.bold})}
            aria-label="Negrito"
            className={`w-8 h-8 rounded-lg flex items-center justify-center border text-xs ${
              selectedStyle.bold
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-400'
                : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            onClick={() => toggleStyle({italic: !selectedStyle.italic})}
            aria-label="Itálico"
            className={`w-8 h-8 rounded-lg flex items-center justify-center border text-xs ${
              selectedStyle.italic
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-400'
                : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            onClick={() => toggleStyle({align: 'left'})}
            aria-label="Alinhar à esquerda"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <AlignLeft size={14} />
          </button>
          <button
            type="button"
            onClick={() => toggleStyle({align: 'center'})}
            aria-label="Centralizar"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <AlignCenter size={14} />
          </button>
          <button
            type="button"
            onClick={() => toggleStyle({align: 'right'})}
            aria-label="Alinhar à direita"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <AlignRight size={14} />
          </button>
          <button
            type="button"
            onClick={() =>
              toggleStyle({
                format: selectedStyle.format === 'currency' ? 'general' : 'currency',
              })
            }
            aria-label="Formato moeda R$"
            className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
              selectedStyle.format === 'currency'
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-400'
                : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <DollarSign size={14} />
          </button>
          <button
            type="button"
            onClick={() =>
              toggleStyle({
                format: selectedStyle.format === 'percent' ? 'general' : 'percent',
              })
            }
            aria-label="Formato porcentagem"
            className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
              selectedStyle.format === 'percent'
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-400'
                : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <Percent size={14} />
          </button>
          <button
            type="button"
            onClick={handleInsertSum}
            className="px-2.5 h-8 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            Σ AutoSoma
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={importRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="px-2.5 h-8 rounded-lg text-xs font-medium bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15 inline-flex items-center gap-1.5"
          >
            <Upload size={13} />
            Importar
          </button>
          <button
            type="button"
            onClick={handleExportXlsx}
            className="px-2.5 h-8 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1.5"
          >
            <Download size={13} />
            Exportar .XLSX
          </button>
          <button
            type="button"
            onClick={handleSaveCsvToDocs}
            className="px-2.5 h-8 rounded-lg text-xs font-medium bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15 inline-flex items-center gap-1.5"
          >
            <Save size={13} />
            Salvar CSV
          </button>
          <button
            type="button"
            onClick={() => {
              if (needsAuth) {
                openApp('google-suite', {googleTab: 'sheets'});
                showToast('Entre com sua conta Google no Google Suite para sincronizar.', 'info');
              } else {
                setSyncConfirmOpen(true);
              }
            }}
            className="px-2.5 h-8 rounded-lg text-xs font-medium nexus-accent-soft nexus-accent-text border nexus-accent-border inline-flex items-center gap-1.5"
          >
            <CloudUpload size={13} />
            Google Sheets
          </button>
        </div>
      </div>

      {/* Formula Bar */}
      <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#090F1C] flex items-center gap-2">
        <span className="px-2.5 py-1 rounded-md text-xs font-mono font-semibold bg-white dark:bg-[#0E1728] border border-slate-300 dark:border-slate-700 min-w-[54px] text-center">
          {selectedCell}
        </span>
        <span className="text-xs font-mono font-bold text-emerald-500 dark:text-emerald-400">fx</span>
        <input
          type="text"
          value={selectedRaw}
          onChange={(e) => setCellValue(selectedCell, e.target.value)}
          aria-label="Barra de fórmulas"
          placeholder="Digite um valor ou fórmula (ex: =SOMA(B2:B6), =MEDIA(C2:C6), =B2*1.1)"
          className="flex-1 h-8 px-2.5 rounded-lg text-xs font-mono bg-white dark:bg-[#060A13] border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-emerald-400"
        />
        <button
          type="button"
          onClick={handleClearSheet}
          aria-label="Limpar aba atual"
          className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {/* Spreadsheet Grid */}
      <div className="flex-1 overflow-auto nexus-scroll">
        <table className="border-collapse w-full text-xs">
          <thead className="sticky top-0 z-10 bg-slate-200 dark:bg-[#0F172A]">
            <tr>
              <th className="w-10 min-w-[40px] h-7 border border-slate-300 dark:border-slate-800 text-center text-[11px] font-mono text-slate-500" />
              {colsArray.map((c) => (
                <th
                  key={c}
                  className="min-w-[112px] h-7 border border-slate-300 dark:border-slate-800 text-center text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300"
                >
                  {colIndexToLetter(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsArray.map((r) => (
              <tr key={r}>
                <td className="h-8 border border-slate-300 dark:border-slate-800 bg-slate-100 dark:bg-[#0C1322] text-center text-[11px] font-mono text-slate-500 select-none">
                  {r + 1}
                </td>
                {colsArray.map((c) => {
                  const key = cellKey(c, r);
                  const isSelected = selectedCell === key;
                  const isEditing = editingCell === key;
                  const st = activeSheet.styles[key];
                  const evaluated = evaluateCell(activeSheet.cells, key);
                  const displayText = formatCellDisplay(evaluated, st);
                  const alignClass =
                    st?.align === 'right'
                      ? 'text-right'
                      : st?.align === 'center'
                      ? 'text-center'
                      : typeof evaluated === 'number'
                      ? 'text-right'
                      : 'text-left';

                  return (
                    <td
                      key={key}
                      onClick={() => {
                        setSelectedCell(key);
                        setEditingCell(null);
                      }}
                      onDoubleClick={() => {
                        setSelectedCell(key);
                        setEditingCell(key);
                      }}
                      className={`h-8 border border-slate-200 dark:border-slate-800/90 px-2 cursor-cell transition-colors ${
                        isSelected
                          ? 'ring-2 ring-inset ring-emerald-400 bg-emerald-500/10'
                          : 'bg-white dark:bg-[#070B13] hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                      }`}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={activeSheet.cells[key] ?? ''}
                          onChange={(e) => setCellValue(key, e.target.value)}
                          onBlur={() => setEditingCell(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              setEditingCell(null);
                              setSelectedCell(cellKey(c, Math.min(activeSheet.rows - 1, r + 1)));
                            } else if (e.key === 'Escape') {
                              setEditingCell(null);
                            }
                          }}
                          className="w-full h-full bg-transparent focus:outline-none text-xs font-mono"
                        />
                      ) : (
                        <div
                          className={`truncate ${alignClass} ${st?.bold ? 'font-bold' : ''} ${
                            st?.italic ? 'italic' : ''
                          } ${
                            typeof displayText === 'string' && displayText.startsWith('#')
                              ? 'text-red-400 font-mono'
                              : ''
                          }`}
                        >
                          {displayText}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom Sheet Tabs & Grid Expansion */}
      <div className="px-3 py-1.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {sheets.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveSheetId(tab.id);
                setSelectedCell('A1');
                setEditingCell(null);
              }}
              className={`px-3 h-7 rounded-lg text-xs font-medium transition-colors ${
                tab.id === activeSheet.id
                  ? 'bg-emerald-500/20 text-emerald-500 dark:text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              {tab.name}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddSheet}
            aria-label="Adicionar nova aba de planilha"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <Plus size={14} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={handleAddRow}
            className="px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-white/10"
          >
            + Linhas
          </button>
          <button
            type="button"
            onClick={handleAddCol}
            className="px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-white/10"
          >
            + Colunas
          </button>
          <span className="hidden sm:inline font-mono">
            {activeSheet.rows}×{activeSheet.cols}
          </span>
        </div>
      </div>

      <ConfirmActionModal
        open={syncConfirmOpen}
        title={googleLink ? 'Atualizar Google Sheets?' : 'Criar planilha no Google Sheets?'}
        description={
          googleLink
            ? `Isso sobrescreverá os valores da aba "${googleLink.sheetTitle}" na planilha conectada do seu Google Drive.`
            : `Uma nova planilha chamada "${workbookName.trim() || 'Planilha NEXUS'}" será criada no seu Google Drive com os dados da aba "${activeSheet.name}".`
        }
        confirmLabel={googleLink ? 'Atualizar Planilha' : 'Criar no Google Sheets'}
        busy={syncingGoogle}
        onCancel={() => setSyncConfirmOpen(false)}
        onConfirm={handleConfirmGoogleSync}
      />
    </div>
  );
};
