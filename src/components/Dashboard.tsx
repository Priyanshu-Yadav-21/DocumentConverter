import React, { useState, useRef } from 'react';
import { UploadCloud, Image, FileText, Database, FileCode, ArrowRight } from 'lucide-react';

interface DashboardProps {
  onFileImport: (files: FileList, targetTab: string) => void;
  setActiveTab: (tab: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onFileImport, setActiveTab }) => {
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFiles(e.target.files);
    }
  };

  const onButtonClick = () => {
    inputRef.current?.click();
  };

  const processFiles = (files: FileList) => {
    const file = files[0];
    const extension = file.name.split('.').pop()?.toLowerCase();
    
    let targetTab = 'image';
    if (extension === 'pdf') {
      targetTab = 'pdf';
    } else if (extension === 'csv' || extension === 'json') {
      targetTab = 'data';
    } else if (extension === 'md') {
      targetTab = 'markdown';
    }
    
    onFileImport(files, targetTab);
  };

  const quickTools = [
    {
      title: "Image Converter",
      desc: "Convert JPG, PNG, WEBP. Adjust sizes, compress, rotate & watermark.",
      icon: <Image size={24} />,
      tab: "image"
    },
    {
      title: "PDF & Document Suite",
      desc: "Images to PDF, PDF to Images, rotate/delete pages, or convert PDF to DOCX.",
      icon: <FileText size={24} />,
      tab: "pdf"
    },
    {
      title: "Data Formatter",
      desc: "Convert CSV spreadsheets to JSON arrays and JSON back to CSV.",
      icon: <Database size={24} />,
      tab: "data"
    },
    {
      title: "Markdown Previewer",
      desc: "Write formatted Markdown text and export to HTML, PDF, or TXT.",
      icon: <FileCode size={24} />,
      tab: "markdown"
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
      <section className="card" style={{ padding: '40px' }}>
        <form 
          onDragEnter={handleDrag} 
          onDragOver={handleDrag} 
          onDragLeave={handleDrag} 
          onDrop={handleDrop}
          onSubmit={(e) => e.preventDefault()}
          className={`dropzone ${dragActive ? 'drag-active' : ''}`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            onChange={handleChange}
            style={{ display: 'none' }}
            accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.pdf,.csv,.json,.md"
          />
          
          <div className="dropzone-icon">
            <UploadCloud size={48} strokeWidth={1.5} />
          </div>
          
          <h3>Drag and drop your files here</h3>
          <p>Supports Images (JPG, PNG, WEBP), PDFs, spreadsheets (CSV, JSON), and Markdown (.md)</p>
          
          <button type="button" className="btn btn-primary" onClick={onButtonClick}>
            Browse Local Files
          </button>
        </form>
      </section>

      <div>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '20px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Quick Navigation
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
          {quickTools.map((tool, idx) => (
            <div 
              key={idx} 
              className="card" 
              onClick={() => setActiveTab(tool.tab)}
              style={{ 
                cursor: 'pointer', 
                padding: '24px', 
                display: 'flex', 
                flexDirection: 'column', 
                justifyContent: 'space-between',
                minHeight: '180px'
              }}
            >
              <div>
                <div style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>
                  {tool.icon}
                </div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '8px' }}>
                  {tool.title}
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {tool.desc}
                </p>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', marginTop: '20px', color: 'var(--text-primary)' }}>
                Open Tool <ArrowRight size={14} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
