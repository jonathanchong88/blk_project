import React, { useState, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import * as XLSX from 'xlsx';
import { 
  UploadCloud, 
  FileText, 
  X, 
  Search, 
  Download, 
  ChevronLeft, 
  ChevronRight, 
  BarChart3,
  Trash2
} from 'lucide-react';
import './ImportFile.css';

function ImportFile() {
  const { t } = useTranslation();
  const [dragActive, setDragActive] = useState(false);
  const [fileData, setFileData] = useState(null);
  
  // Search & Pagination states
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  // Sheet states
  const [currentSheetName, setCurrentSheetName] = useState('');
  const [sheetNames, setSheetNames] = useState([]);
  
  // Workbook data structure: { sheetName: { headers: [], rows: [] } }
  const [parsedSheets, setParsedSheets] = useState({});
  const fileInputRef = useRef(null);

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const processFile = (file) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        
        const sheetsData = {};
        const sheets = workbook.SheetNames;

        sheets.forEach(sheetName => {
          const worksheet = workbook.Sheets[sheetName];
          // Use header: 1 to get a 2D array representation
          const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
          
          if (rawRows.length > 0) {
            // Find max column count to pad row cells if necessary
            let maxCols = 0;
            rawRows.forEach(row => {
              if (row.length > maxCols) maxCols = row.length;
            });

            // Extract headers or generate defaults
            const rawHeaders = rawRows[0] || [];
            const headers = Array.from({ length: maxCols }).map((_, idx) => {
              const val = rawHeaders[idx];
              if (val !== undefined && val !== null && String(val).trim() !== '') {
                return String(val);
              }
              return `Column ${idx + 1}`;
            });

            // Extract rows and ensure they match max columns length
            const rows = rawRows.slice(1).map(row => {
              const paddedRow = [...row];
              while (paddedRow.length < maxCols) {
                paddedRow.push('');
              }
              return paddedRow;
            });

            sheetsData[sheetName] = { headers, rows };
          } else {
            sheetsData[sheetName] = { headers: [], rows: [] };
          }
        });

        setParsedSheets(sheetsData);
        setSheetNames(sheets);
        setFileData({
          name: file.name,
          size: file.size,
          type: file.name.split('.').pop().toLowerCase()
        });
        setCurrentSheetName(sheets[0] || '');
        setCurrentPage(1);
        setSearchQuery('');
      } catch (err) {
        console.error('Error parsing file:', err);
        alert('Failed to parse file. Please verify that the file format is valid.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Drag and Drop Handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const ext = file.name.split('.').pop().toLowerCase();
      if (['csv', 'xlsx', 'xls'].includes(ext)) {
        processFile(file);
      } else {
        alert('Unsupported file format. Please upload a .csv, .xlsx, or .xls file.');
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleButtonClick = () => {
    fileInputRef.current.click();
  };

  const clearFile = () => {
    setFileData(null);
    setParsedSheets({});
    setSheetNames([]);
    setCurrentSheetName('');
    setSearchQuery('');
    setCurrentPage(1);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Current Sheet Data
  const activeSheet = useMemo(() => {
    return parsedSheets[currentSheetName] || { headers: [], rows: [] };
  }, [parsedSheets, currentSheetName]);

  // Global Search Filter Logic
  const filteredRows = useMemo(() => {
    if (!searchQuery.trim()) return activeSheet.rows;

    const query = searchQuery.toLowerCase();
    return activeSheet.rows.filter(row => 
      row.some(cell => String(cell).toLowerCase().includes(query))
    );
  }, [activeSheet.rows, searchQuery]);

  // Pagination Logic
  const totalRows = filteredRows.length;
  const totalPages = Math.ceil(totalRows / rowsPerPage) || 1;
  const paginatedRows = useMemo(() => {
    const startIndex = (currentPage - 1) * rowsPerPage;
    return filteredRows.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredRows, currentPage, rowsPerPage]);

  // Column Analysis / Type Estimation
  const columnAnalysis = useMemo(() => {
    const { headers, rows } = activeSheet;
    if (!headers.length || !rows.length) return [];

    return headers.map((header, colIdx) => {
      let emptyCount = 0;
      let types = new Set();

      rows.forEach(row => {
        const val = row[colIdx];
        if (val === undefined || val === null || String(val).trim() === '') {
          emptyCount++;
        } else if (typeof val === 'number') {
          types.add('number');
        } else if (typeof val === 'boolean') {
          types.add('boolean');
        } else if (val instanceof Date) {
          types.add('date');
        } else {
          // Check if string can be parsed to date or number
          const strVal = String(val).trim();
          if (!isNaN(strVal) && !isNaN(parseFloat(strVal))) {
            types.add('number');
          } else if (strVal.toLowerCase() === 'true' || strVal.toLowerCase() === 'false') {
            types.add('boolean');
          } else if (Date.parse(strVal) && isNaN(strVal)) {
            types.add('date');
          } else {
            types.add('string');
          }
        }
      });

      let estimatedType = 'empty';
      if (types.size === 1) {
        estimatedType = Array.from(types)[0];
      } else if (types.size > 1) {
        estimatedType = 'mixed';
      }

      return {
        name: header,
        type: estimatedType,
        emptyCount
      };
    });
  }, [activeSheet]);

  // Exports
  const handleExportJSON = () => {
    if (!activeSheet.headers.length || !filteredRows.length) return;
    
    // Map rows array back into objects with header keys
    const jsonObjects = filteredRows.map(row => {
      const obj = {};
      activeSheet.headers.forEach((header, idx) => {
        obj[header] = row[idx];
      });
      return obj;
    });

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(jsonObjects, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    
    const baseName = fileData ? fileData.name.substring(0, fileData.name.lastIndexOf('.')) : 'export';
    downloadAnchor.setAttribute("download", `${baseName}_${currentSheetName}_filtered.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleExportCSV = () => {
    if (!activeSheet.headers.length || !filteredRows.length) return;

    // Build worksheet with AOA (Array of Arrays)
    const ws = XLSX.utils.aoa_to_sheet([activeSheet.headers, ...filteredRows]);
    const csvOutput = XLSX.utils.sheet_to_csv(ws);
    
    const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", url);
    const baseName = fileData ? fileData.name.substring(0, fileData.name.lastIndexOf('.')) : 'export';
    downloadAnchor.setAttribute("download", `${baseName}_${currentSheetName}_filtered.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    
    document.body.removeChild(downloadAnchor);
    URL.revokeObjectURL(url);
  };

  // Pagination Pages Helper
  const getPageNumbers = () => {
    const pageNumbers = [];
    const maxVisiblePages = 5;
    
    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pageNumbers.push(i);
      }
    } else {
      let start = Math.max(1, currentPage - 2);
      let end = Math.min(totalPages, currentPage + 2);
      
      if (start === 1) {
        end = maxVisiblePages;
      } else if (end === totalPages) {
        start = totalPages - maxVisiblePages + 1;
      }
      
      for (let i = start; i <= end; i++) {
        pageNumbers.push(i);
      }
    }
    return pageNumbers;
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  return (
    <div className="import-container">
      <div className="import-header-section">
        <h2>{t('import.title')}</h2>
        <p>{t('import.subtitle')}</p>
      </div>

      {!fileData ? (
        /* Upload Area */
        <div 
          className={`import-dropzone ${dragActive ? 'drag-active' : ''}`}
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={handleButtonClick}
        >
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv, .xlsx, .xls"
            style={{ display: 'none' }}
          />
          <UploadCloud size={64} className="dropzone-icon" />
          <div className="dropzone-text">
            <h3>{t('import.drag_drop')}</h3>
            <p>{t('import.supported_formats')}</p>
          </div>
        </div>
      ) : (
        /* Preview Dashboard */
        <>
          {/* File Metadata & Sheet Selector */}
          <div className="file-info-card">
            <div className="file-info-row">
              <div className="file-meta">
                <div className="file-icon-wrapper">
                  <FileText size={28} color="#000" />
                </div>
                <div className="file-details-text">
                  <h4>{fileData.name}</h4>
                  <p>{t('import.file_size')}: {formatFileSize(fileData.size)}</p>
                </div>
              </div>
              <button className="clear-btn" onClick={clearFile}>
                <Trash2 size={16} />
                {t('import.clear')}
              </button>
            </div>

            {/* Workbook Sheets Tabs */}
            {sheetNames.length > 1 && (
              <div className="sheet-tabs-container">
                <span className="sheet-tabs-label">{t('import.sheets')}</span>
                <div className="sheet-tabs">
                  {sheetNames.map(name => (
                    <button
                      key={name}
                      className={`sheet-tab ${currentSheetName === name ? 'active' : ''}`}
                      onClick={() => {
                        setCurrentSheetName(name);
                        setCurrentPage(1);
                        setSearchQuery('');
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Stats & Column Analysis Grid */}
          <div className="import-stats-grid">
            <div className="stats-card">
              <span className="stats-card-header">Records Summary</span>
              <div className="stats-card-value">{activeSheet.rows.length}</div>
              <span className="stats-card-sub">Total parsed data rows in "{currentSheetName || 'Sheet'}"</span>
            </div>
            
            <div className="stats-card">
              <span className="stats-card-header">{t('import.stats')}</span>
              <div className="analysis-table-wrapper">
                <table className="analysis-table">
                  <thead>
                    <tr>
                      <th>{t('import.column_name')}</th>
                      <th>{t('import.column_type')}</th>
                      <th>{t('import.column_empty')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {columnAnalysis.map((col, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 'bold' }}>{col.name}</td>
                        <td>
                          <span className={`badge-type ${col.type}`}>
                            {col.type}
                          </span>
                        </td>
                        <td style={{ color: col.emptyCount > 0 ? '#dc3545' : '#666' }}>
                          {col.emptyCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Controls Strip (Search, Export, PerPage) */}
          <div className="table-controls-strip">
            <div className="search-filter-group">
              <div className="search-input-wrapper">
                <Search size={18} className="search-icon-svg" />
                <input 
                  type="text"
                  placeholder={t('import.search_placeholder')}
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>
            </div>

            <div className="actions-group">
              {totalRows > 0 && (
                <>
                  <button className="export-btn" onClick={handleExportCSV}>
                    <Download size={16} />
                    {t('import.export_csv')}
                  </button>
                  <button className="export-btn" onClick={handleExportJSON}>
                    <Download size={16} />
                    {t('import.export_json')}
                  </button>
                </>
              )}
              
              <div className="items-per-page-select">
                <span>{t('import.items_per_page')}:</span>
                <select 
                  value={rowsPerPage} 
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>
          </div>

          {/* Main Data Table */}
          <div className="grid-table-container">
            {activeSheet.headers.length > 0 ? (
              <div className="table-scroll-wrapper">
                <table className="data-grid-table">
                  <thead>
                    <tr>
                      <th className="index-col">#</th>
                      {activeSheet.headers.map((header, idx) => (
                        <th key={idx}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedRows.length > 0 ? (
                      paginatedRows.map((row, rowIdx) => {
                        const globalIndex = (currentPage - 1) * rowsPerPage + rowIdx + 1;
                        return (
                          <tr key={rowIdx}>
                            <td className="index-col">{globalIndex}</td>
                            {row.map((cell, cellIdx) => (
                              <td key={cellIdx} title={String(cell)}>
                                {cell instanceof Date 
                                  ? cell.toLocaleDateString()
                                  : String(cell)
                                }
                              </td>
                            ))}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={activeSheet.headers.length + 1}>
                          <div className="empty-table-state">
                            <Search size={48} />
                            <p>{t('import.no_data')}</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-table-state">
                <p>No worksheet headers found. The sheet may be empty.</p>
              </div>
            )}

            {/* Table Footer Pagination */}
            {totalRows > 0 && (
              <div className="table-pagination-footer">
                <div className="footer-info-text">
                  {t('import.rows_showing', {
                    start: (currentPage - 1) * rowsPerPage + 1,
                    end: Math.min(currentPage * rowsPerPage, totalRows),
                    total: totalRows
                  })}
                  {searchQuery.trim() && ` ${t('import.rows_filtered', { filtered: activeSheet.rows.length })}`}
                </div>

                {totalPages > 1 && (
                  <div className="pagination-controls">
                    <button 
                      className="pagination-btn"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    
                    {/* Ellipses pagination buttons */}
                    {getPageNumbers().map((pageNum, idx, arr) => {
                      const buttons = [];
                      if (idx === 0 && pageNum > 1) {
                        buttons.push(
                          <button 
                            key={1} 
                            className={`pagination-btn ${currentPage === 1 ? 'active-page' : ''}`}
                            onClick={() => handlePageChange(1)}
                          >
                            1
                          </button>
                        );
                        if (pageNum > 2) {
                          buttons.push(<span key="ell-start" className="pagination-ellipsis">...</span>);
                        }
                      }
                      
                      buttons.push(
                        <button 
                          key={pageNum}
                          className={`pagination-btn ${currentPage === pageNum ? 'active-page' : ''}`}
                          onClick={() => handlePageChange(pageNum)}
                        >
                          {pageNum}
                        </button>
                      );
                      
                      if (idx === arr.length - 1 && pageNum < totalPages) {
                        if (pageNum < totalPages - 1) {
                          buttons.push(<span key="ell-end" className="pagination-ellipsis">...</span>);
                        }
                        buttons.push(
                          <button 
                            key={totalPages}
                            className={`pagination-btn ${currentPage === totalPages ? 'active-page' : ''}`}
                            onClick={() => handlePageChange(totalPages)}
                          >
                            {totalPages}
                          </button>
                        );
                      }
                      
                      return buttons;
                    })}

                    <button 
                      className="pagination-btn"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === totalPages}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default ImportFile;
