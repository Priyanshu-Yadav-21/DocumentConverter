import React, { useState, useEffect } from 'react';
import { Download, Copy } from 'lucide-react';
import { jsPDF } from 'jspdf';

export const MarkdownConverter: React.FC = () => {
  const [markdown, setMarkdown] = useState(
    `# DocumentConvert Markdown Editor\n\n` +
    `Welcome to the **DC** live Markdown editor! Write markdown on the left, and view the formatted output instantly on the right.\n\n` +
    `## Features:\n` +
    `- **Bold text** and *italicized text*\n` +
    `- Clean bullet point lists\n` +
    `- Structured headers (H1, H2, H3)\n` +
    `- Styled blockquotes\n` +
    `- Inline \`code\` and pre-formatted code blocks:\n\n` +
    `\`\`\`\n` +
    `// JavaScript Example\n` +
    `const greeting = "Hello, DocumentConvert!";\n` +
    `console.log(greeting);\n` +
    `\`\`\`\n\n` +
    `> Make your documents look elegant and professional with our monochrome styles.`
  );
  
  const [htmlPreview, setHtmlPreview] = useState('');
  const [copied, setCopied] = useState(false);

  // Simple client-side regex Markdown parser
  const parseMarkdown = (md: string) => {
    let html = md;

    // Escapes HTML tags to prevent XSS
    html = html
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Code Blocks
    html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');

    // Inline Code
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Headers
    html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');
    html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
    html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');

    // Bold
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // Italics
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    // Blockquotes
    html = html.replace(/^\> (.*?)$/gm, '<blockquote>$1</blockquote>');

    // Unordered Lists
    html = html.replace(/^\- (.*?)$/gm, '<li>$1</li>');
    // Wrap consecutive list items in <ul>
    html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
    // Clean nested tags that result from general line splitting
    html = html.replace(/<\/ul>\s*<ul>/g, '');

    // Paragraphs (surround non-tag lines with p)
    const lines = html.split('\n');
    const processedLines = lines.map(line => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      // If it doesn't start with an HTML block tag, wrap it in <p>
      if (/^<(h1|h2|h3|pre|code|blockquote|ul|li|strong|em)/i.test(trimmed)) {
        return line;
      }
      return `<p>${line}</p>`;
    });
    
    html = processedLines.join('\n');

    return html;
  };

  useEffect(() => {
    setHtmlPreview(parseMarkdown(markdown));
  }, [markdown]);

  const copyHtml = () => {
    navigator.clipboard.writeText(htmlPreview);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const exportHtml = () => {
    const blob = new Blob([
      `<!DOCTYPE html><html><head><title>DocumentConvert Export</title>` +
      `<style>body{font-family:sans-serif;line-height:1.6;max-width:800px;margin:40px auto;padding:0 20px;}code{background:#f4f4f4;padding:2px 6px;border-radius:4px;}pre{background:#f4f4f4;padding:15px;border-radius:6px;overflow-x:auto;}blockquote{border-left:4px solid #000;padding-left:15px;font-style:italic;margin-left:0;}</style>` +
      `</head><body>${htmlPreview}</body></html>`
    ], { type: 'text/html' });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'markdown_export.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4'
    });

    // Write text layout line by line in PDF
    const textLines = markdown.split('\n');
    let y = 40;
    const margin = 40;
    const pageHeight = doc.internal.pageSize.getHeight();

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(10);

    textLines.forEach((line) => {
      if (y > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }

      if (line.startsWith('# ')) {
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(20);
        doc.text(line.replace('# ', ''), margin, y);
        y += 28;
      } else if (line.startsWith('## ')) {
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(15);
        doc.text(line.replace('## ', ''), margin, y);
        y += 24;
      } else if (line.startsWith('### ')) {
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(12);
        doc.text(line.replace('### ', ''), margin, y);
        y += 20;
      } else {
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(10.5);
        
        // Strip markdown styling for simple pdf text output
        const cleanLine = line
          .replace(/\*\*([^*]+)\*\*/g, '$1')
          .replace(/\*([^*]+)\*/g, '$1')
          .replace(/`([^`]+)`/g, '$1');
          
        const splitText = doc.splitTextToSize(cleanLine, doc.internal.pageSize.getWidth() - (margin * 2));
        splitText.forEach((textRow: string) => {
          if (y > pageHeight - margin) {
            doc.addPage();
            y = margin;
          }
          doc.text(textRow, margin, y);
          y += 16;
        });
        
        if (splitText.length === 0 || line === '') {
          y += 8;
        }
      }
    });

    doc.save('markdown_document.pdf');
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Editor Menu */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Markdown Workspace</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Format styled files and compile them into PDF or HTML.</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '0.8rem' }} onClick={copyHtml}>
            <Copy size={14} /> {copied ? 'Copied HTML' : 'Copy HTML'}
          </button>
          <button type="button" className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '0.8rem' }} onClick={exportHtml}>
            <Download size={14} /> Export HTML
          </button>
          <button type="button" className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.8rem' }} onClick={exportPdf}>
            <Download size={14} /> Compile PDF
          </button>
        </div>
      </div>

      {/* Editor Grid Layout */}
      <div className="markdown-editor-layout">
        
        {/* Input */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
            Markdown Input
          </span>
          <textarea
            className="markdown-textarea"
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder="Type your markdown here..."
          />
        </div>

        {/* Live Preview */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
            Live Rendered Preview
          </span>
          <div 
            className="markdown-preview" 
            dangerouslySetInnerHTML={{ __html: htmlPreview }}
            style={{ height: '100%', minHeight: '500px' }}
          />
        </div>

      </div>

    </div>
  );
};
