import { useState, useEffect } from 'react';
import { Home, Image, FileText, Database, FileCode, CheckCircle, Info, HelpCircle } from 'lucide-react';
import { Dashboard } from './components/Dashboard';
import { ImageConverter } from './components/ImageConverter';
import { PdfSuite } from './components/PdfSuite';
import { DataConverter } from './components/DataConverter';
import { MarkdownConverter } from './components/MarkdownConverter';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [importedFiles, setImportedFiles] = useState<FileList | null>(null);
  
  // Drag and drop overlay state
  const [dragOverActive, setDragOverActive] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Welcome & Help Modals
  const [showWelcome, setShowWelcome] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  // Check if first visit
  useEffect(() => {
    const hasVisited = localStorage.getItem('dc_visited');
    if (!hasVisited) {
      setShowWelcome(true);
      localStorage.setItem('dc_visited', 'true');
    }
  }, []);

  // Global drag listeners
  useEffect(() => {
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      setDragOverActive(true);
    };

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      if (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight) {
        setDragOverActive(false);
      }
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      setDragOverActive(false);

      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0];
        const extension = file.name.split('.').pop()?.toLowerCase();
        
        let targetTab = 'image';
        if (extension === 'pdf') {
          targetTab = 'pdf';
        } else if (extension === 'csv' || extension === 'json') {
          targetTab = 'data';
        } else if (extension === 'md') {
          targetTab = 'markdown';
        }
        
        setImportedFiles(e.dataTransfer.files);
        setActiveTab(targetTab);
        showToast(`Imported ${file.name}`);
      }
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);

  const handleFileImport = (files: FileList, targetTab: string) => {
    setImportedFiles(files);
    setActiveTab(targetTab);
    showToast(`Loaded ${files.length} file(s) into ${targetTab.toUpperCase()} converter`);
  };

  const clearImportedFiles = () => {
    setImportedFiles(null);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Heading helper
  const getTabMetadata = () => {
    switch (activeTab) {
      case 'dashboard':
        return { title: 'Dashboard', subtitle: 'Start by dragging files here or select a quick action.' };
      case 'image':
        return { title: 'Image Converter & Compressor', subtitle: 'Format conversions, resizing, visual adjustments, watermarking.' };
      case 'pdf':
        return { title: 'PDF & Doc Suite', subtitle: 'Reorder, merge, rotate, convert to images, extract text to DOCX.' };
      case 'data':
        return { title: 'Data Formatter', subtitle: 'Convert spreadsheets to structured code arrays client-side.' };
      case 'markdown':
        return { title: 'Markdown Workspace', subtitle: 'Live editing workspace with HTML and PDF compilation engines.' };
      default:
        return { title: 'DocumentConvert', subtitle: 'Professional Client-Side Converters' };
    }
  };

  const metadata = getTabMetadata();

  return (
    <div className="app-container">
      
      {/* Global Drag Overlay */}
      <div className={`global-drag-overlay ${dragOverActive ? 'active' : ''}`}>
        <FileText className="global-drag-icon" size={64} />
        <h2 style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--text-primary)' }}>Drop Files Anywhere</h2>
        <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>DC will automatically open the appropriate converter suite</p>
      </div>

      {/* Notification Toast */}
      <div className={`toast ${toastMessage ? 'show' : ''}`}>
        <CheckCircle size={16} />
        <span>{toastMessage}</span>
      </div>

      {/* Welcome & Help Modal Overlays */}
      {(showWelcome || showHelp) && (
        <div 
          className="modal-overlay"
          onClick={() => { setShowWelcome(false); setShowHelp(false); }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(4px)',
            zIndex: 11000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div 
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '650px',
              width: '100%',
              maxHeight: '85vh',
              overflowY: 'auto',
              border: '2px solid var(--text-primary)',
              boxShadow: '0 10px 30px rgba(0,0,0,0.8)',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              position: 'relative'
            }}
          >
            {/* Close Button */}
            <button 
              type="button" 
              onClick={() => { setShowWelcome(false); setShowHelp(false); }}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: '1.5rem',
                cursor: 'pointer',
                lineHeight: 1
              }}
            >
              ×
            </button>

            {showWelcome ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div className="dc-logo" style={{ width: '40px', height: '40px', fontSize: '1.3rem' }}>DC</div>
                  <div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 700, letterSpacing: '0.04em' }}>DocumentConvert (DC)</h2>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>File & Media Suite</p>
                  </div>
                </div>

                <div style={{ borderLeft: '3px solid var(--text-primary)', paddingLeft: '12px', margin: '8px 0' }}>
                  <strong style={{ color: 'var(--success)', display: 'block', marginBottom: '4px' }}>✓ 100% Client-Side & Private</strong>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    All operations happen inside your browser. No files are uploaded to any servers. Your data never leaves your device.
                  </p>
                </div>

                <div>
                  <h4 style={{ fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', marginBottom: '8px' }}>Highlights</h4>
                  <ul style={{ paddingLeft: '18px', fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '6px', lineHeight: 1.4 }}>
                    <li><strong>Image suite</strong>: Compress, upscale, enhance sharpness, watermark, and convert extensions.</li>
                    <li><strong>PDF & Doc Suite</strong>: Merge documents, compress to target file sizes, organize pages, and compile text to DOCX.</li>
                    <li><strong>Data Formatter</strong>: Instant spreadsheet CSV to JSON / JSON to CSV converter.</li>
                    <li><strong>Markdown workspace</strong>: Write styled docs with real-time renders and export to HTML or PDF.</li>
                  </ul>
                </div>

                <button 
                  type="button" 
                  className="btn btn-primary" 
                  style={{ width: '100%', marginTop: '10px' }}
                  onClick={() => setShowWelcome(false)}
                >
                  Get Started
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <HelpCircle size={24} />
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Help Center & Manual</h2>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  
                  <div>
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                      1. Image Converter & Enhancer
                    </h3>
                    <p>
                      Import your images in the queue, select the operation (Compress vs. Decompress/Upscale). You can sharpen edges (using convolution matrices) and boost contrast/saturation in the Enhancements panel. Adjust quality or specify a target file size budget in KB.
                    </p>
                  </div>

                  <div>
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                      2. PDF & Document Suite
                    </h3>
                    <p style={{ paddingLeft: '8px' }}>
                      • <strong>PDF Merger</strong>: Combine multiple PDF files natively (preserving vectors and selectable text).<br />
                      • <strong>Page Organizer</strong>: Rotate, delete, or rearrange pages. Click "Process & Download" to compile.<br />
                      • <strong>Images to PDF</strong>: Upload multiple images, drag and drop the preview cards to reorder, and compile them into a single PDF document.<br />
                      • <strong>PDF Compressor</strong>: Target a resolution (DPI) and quality percentage, or input a target file size (e.g. 200 KB). If the original PDF is already smaller, the compressor keeps the original file to avoid layout bloating.
                    </p>
                  </div>

                  <div>
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                      3. Data Formatter
                    </h3>
                    <p>
                      Quickly parse CSV text to JSON format or convert JSON back to CSV sheets. Drag and drop file to load, or type/paste in the editor directly.
                    </p>
                  </div>

                  <div>
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                      4. Markdown Workspace
                    </h3>
                    <p>
                      Write documents using standard Markdown formatting. The right-hand column parses and displays a live rendered preview. Export as styled HTML or PDF sheets instantly.
                    </p>
                  </div>

                </div>

                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  style={{ width: '100%', marginTop: '10px' }}
                  onClick={() => setShowHelp(false)}
                >
                  Close Help
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Sidebar navigation */}
      <aside className="sidebar">
        <div className="logo-container" onClick={() => setActiveTab('dashboard')}>
          <div className="dc-logo">DC</div>
          <div>
            <span className="logo-text">DocumentConvert</span>
            <span className="logo-sub">File & Media Suite</span>
          </div>
        </div>

        <nav style={{ flexGrow: 1 }}>
          <ul className="nav-menu">
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'dashboard' ? 'active' : ''}`}
                onClick={() => setActiveTab('dashboard')}
              >
                <Home size={18} />
                Dashboard
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'image' ? 'active' : ''}`}
                onClick={() => setActiveTab('image')}
              >
                <Image size={18} />
                Image Converter
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'pdf' ? 'active' : ''}`}
                onClick={() => setActiveTab('pdf')}
              >
                <FileText size={18} />
                PDF & Doc Suite
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'data' ? 'active' : ''}`}
                onClick={() => setActiveTab('data')}
              >
                <Database size={18} />
                Data Formatter
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'markdown' ? 'active' : ''}`}
                onClick={() => setActiveTab('markdown')}
              >
                <FileCode size={18} />
                Markdown Workspace
              </button>
            </li>
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Info size={12} />
            <span>Privacy Secure</span>
          </div>
          <span style={{ fontSize: '0.65rem' }}>100% Client-Side Engine v1.0.0</span>
        </div>
      </aside>

      {/* Main Viewport Container */}
      <main className="main-viewport">
        <header className="main-header">
          <div className="header-title">
            <h1>{metadata.title}</h1>
            <p>{metadata.subtitle}</p>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            <button 
              type="button"
              onClick={() => setShowHelp(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'inherit', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.85rem', fontFamily: 'var(--font-sans)', padding: 0 }}
            >
              <HelpCircle size={16} /> Help
            </button>
          </div>
        </header>

        <div className="main-content">
          {activeTab === 'dashboard' && (
            <Dashboard 
              onFileImport={handleFileImport}
              setActiveTab={setActiveTab}
            />
          )}
          {activeTab === 'image' && (
            <ImageConverter 
              importedFiles={importedFiles}
              clearImportedFiles={clearImportedFiles}
            />
          )}
          {activeTab === 'pdf' && (
            <PdfSuite 
              importedFiles={importedFiles}
              clearImportedFiles={clearImportedFiles}
            />
          )}
          {activeTab === 'data' && (
            <DataConverter />
          )}
          {activeTab === 'markdown' && (
            <MarkdownConverter />
          )}
        </div>
      </main>

    </div>
  );
}

export default App;
