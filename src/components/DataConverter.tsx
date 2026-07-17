import React, { useState } from 'react';
import { Copy, Download, AlertCircle } from 'lucide-react';

export const DataConverter: React.FC = () => {
  const [activeMode, setActiveMode] = useState<'csv-to-json' | 'json-to-csv'>('csv-to-json');
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const resetFields = () => {
    setInputText('');
    setOutputText('');
    setErrorMessage(null);
    setCopied(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, mode: 'csv' | 'json') => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        setInputText(text);
        if (mode === 'csv') {
          convertCsvToJson(text);
        } else {
          convertJsonToCsv(text);
        }
      };
      reader.readAsText(file);
    }
  };

  // Parsing CSV to JSON Array
  const convertCsvToJson = (csv: string) => {
    setErrorMessage(null);
    if (!csv.trim()) {
      setOutputText('');
      return;
    }
    
    try {
      const lines = csv.split(/\r?\n/).filter(line => line.trim() !== '');
      if (lines.length === 0) {
        throw new Error('CSV is empty');
      }

      // Simple CSV parser (accounts for commas inside quotes optionally, but basic for client-side speed)
      const parseCsvLine = (text: string) => {
        const result: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < text.length; i++) {
          const char = text[i];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            result.push(cur.trim());
            cur = '';
          } else {
            cur += char;
          }
        }
        result.push(cur.trim());
        return result;
      };

      const headers = parseCsvLine(lines[0]);
      const jsonArr = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const obj: { [key: string]: string } = {};
        headers.forEach((header, idx) => {
          obj[header] = cols[idx] !== undefined ? cols[idx] : '';
        });
        jsonArr.push(obj);
      }

      setOutputText(JSON.stringify(jsonArr, null, 2));
    } catch (err: any) {
      setErrorMessage(err.message || 'Malformed CSV content');
      setOutputText('');
    }
  };

  // Parsing JSON Array to CSV spreadsheet
  const convertJsonToCsv = (jsonStr: string) => {
    setErrorMessage(null);
    if (!jsonStr.trim()) {
      setOutputText('');
      return;
    }

    try {
      const parsed = JSON.parse(jsonStr);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      if (arr.length === 0) {
        throw new Error('Empty JSON array');
      }

      // Collect headers
      const headers = Object.keys(arr[0]);
      const csvRows = [];
      
      // Header row
      csvRows.push(headers.join(','));

      // Value rows
      arr.forEach(row => {
        const values = headers.map(header => {
          const val = row[header] !== undefined ? String(row[header]) : '';
          // Wrap in quotes if it contains commas or double quotes
          if (val.includes(',') || val.includes('"') || val.includes('\n')) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        });
        csvRows.push(values.join(','));
      });

      setOutputText(csvRows.join('\n'));
    } catch (err: any) {
      setErrorMessage('Malformed JSON array string. Expected format: [{"key": "val"}, ...]');
      setOutputText('');
    }
  };

  const copyToClipboard = () => {
    if (!outputText) return;
    navigator.clipboard.writeText(outputText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadFile = () => {
    if (!outputText) return;
    const blob = new Blob([outputText], { type: activeMode === 'csv-to-json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeMode === 'csv-to-json' ? 'converted.json' : 'converted.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Mode Select */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Data Converters</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Format spreadsheets to data scripts in seconds.</p>
        </div>

        <div style={{ display: 'flex', border: '1px solid var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
          <button
            type="button"
            className="tab-btn"
            style={{
              borderBottom: 'none',
              backgroundColor: activeMode === 'csv-to-json' ? 'var(--text-primary)' : 'transparent',
              color: activeMode === 'csv-to-json' ? 'var(--bg-primary)' : 'var(--text-primary)',
              padding: '8px 16px',
              fontWeight: 600,
              fontSize: '0.85rem'
            }}
            onClick={() => { setActiveMode('csv-to-json'); resetFields(); }}
          >
            CSV to JSON
          </button>
          <button
            type="button"
            className="tab-btn"
            style={{
              borderBottom: 'none',
              backgroundColor: activeMode === 'json-to-csv' ? 'var(--text-primary)' : 'transparent',
              color: activeMode === 'json-to-csv' ? 'var(--bg-primary)' : 'var(--text-primary)',
              padding: '8px 16px',
              fontWeight: 600,
              fontSize: '0.85rem'
            }}
            onClick={() => { setActiveMode('json-to-csv'); resetFields(); }}
          >
            JSON to CSV
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="alert alert-error" style={{ margin: 0 }}>
          <AlertCircle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Editor Layout */}
      <div className="data-editor-layout">
        
        {/* Input area */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
              Source {activeMode === 'csv-to-json' ? 'CSV' : 'JSON'} Data
            </span>
            
            <label className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem', cursor: 'pointer' }}>
              Import File
              <input 
                type="file" 
                accept={activeMode === 'csv-to-json' ? '.csv,.txt' : '.json,.txt'}
                style={{ display: 'none' }}
                onChange={(e) => handleFileUpload(e, activeMode === 'csv-to-json' ? 'csv' : 'json')}
              />
            </label>
          </div>

          <textarea
            className="markdown-textarea"
            style={{ minHeight: '350px' }}
            placeholder={activeMode === 'csv-to-json' 
              ? 'name,age,city\nJohn Doe,30,New York\nJane Smith,25,San Francisco'
              : '[\n  {\n    "name": "John Doe",\n    "age": 30,\n    "city": "New York"\n  }\n]'
            }
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (activeMode === 'csv-to-json') {
                convertCsvToJson(e.target.value);
              } else {
                convertJsonToCsv(e.target.value);
              }
            }}
          />
        </div>

        {/* Output Area */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
              Output Result
            </span>

            {outputText && (
              <div style={{ display: 'flex', gap: '10px' }}>
                <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={copyToClipboard}>
                  <Copy size={12} /> {copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={downloadFile}>
                  <Download size={12} /> Download
                </button>
              </div>
            )}
          </div>

          <div style={{ position: 'relative', flexGrow: 1 }}>
            <textarea
              className="markdown-textarea"
              style={{ minHeight: '350px', backgroundColor: 'var(--bg-primary)', cursor: 'default' }}
              readOnly
              placeholder="Output will render here..."
              value={outputText}
            />
          </div>
        </div>

      </div>

    </div>
  );
};
