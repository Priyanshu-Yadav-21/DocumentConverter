import React, { useState, useRef, useEffect } from 'react';
import { FileText, Image as ImageIcon, Layers, RotateCw, Trash2, RefreshCw, AlertCircle, Check } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { jsPDF } from 'jspdf';
import { Document, Packer, Paragraph, TextRun, PageBreak } from 'docx';
import { PDFDocument, degrees } from 'pdf-lib';

// Dynamic worker resolution matching the npm package version
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

interface PdfPageItem {
  pageNumber: number;
  canvasUrl: string;
  width: number;
  height: number;
  rotation: number; // 0, 90, 180, 270
}

interface ImagePageItem {
  id: string;
  file: File;
  previewUrl: string;
}

export const PdfSuite: React.FC<{ importedFiles: FileList | null; clearImportedFiles: () => void }> = ({ importedFiles, clearImportedFiles }) => {
  const [activeTab, setActiveTab] = useState<'pdf-to-img' | 'img-to-pdf' | 'pdf-organizer' | 'pdf-to-docx' | 'pdf-merge' | 'pdf-compress'>('pdf-to-img');
  
  // Ref for hidden file inputs
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Status & loaders
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 1. PDF to Image states
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPages, setPdfPages] = useState<PdfPageItem[]>([]);
  const [imgFormat, setImgFormat] = useState<'png' | 'jpg'>('png');

  // 2. Image to PDF states
  const [images, setImages] = useState<ImagePageItem[]>([]);
  const [pageSize, setPageSize] = useState<'a4' | 'letter' | 'fit'>('a4');
  const [pageOrientation, setPageOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [pageMargin, setPageMargin] = useState<number>(0);
  const [draggedImgIdx, setDraggedImgIdx] = useState<number | null>(null);

  // 3. PDF Organizer states
  const [organizePdfFile, setOrganizePdfFile] = useState<File | null>(null);
  const [organizePages, setOrganizePages] = useState<PdfPageItem[]>([]);
  const [draggedPageIdx, setDraggedPageIdx] = useState<number | null>(null);

  // 4. PDF to DOCX states
  const [docxPdfFile, setDocxPdfFile] = useState<File | null>(null);
  const [extractedTextSummary, setExtractedTextSummary] = useState<string>('');

  // 5. PDF Merge states
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);

  // 6. PDF Compressor states
  const [compressPdfFile, setCompressPdfFile] = useState<File | null>(null);
  const [compressDpi, setCompressDpi] = useState<72 | 150 | 300>(150);
  const [compressQuality, setCompressQuality] = useState<number>(65);
  const [compressedFileSize, setCompressedFileSize] = useState<number | null>(null);
  const [originalFileSize, setOriginalFileSize] = useState<number | null>(null);
  const [pdfCompressMode, setPdfCompressMode] = useState<'quality' | 'target'>('quality');
  const [pdfSizePreset, setPdfSizePreset] = useState<string>('200'); // '100', '200', '500', '1024', 'custom'
  const [customPdfSize, setCustomPdfSize] = useState<number>(250); // Default 250 KB

  // Sync global drops
  useEffect(() => {
    if (importedFiles && importedFiles.length > 0) {
      const file = importedFiles[0];
      const extension = file.name.split('.').pop()?.toLowerCase();
      
      if (extension === 'pdf') {
        setPdfFile(file);
        setOrganizePdfFile(file);
        setDocxPdfFile(file);
        setCompressPdfFile(file);
        
        if (activeTab === 'pdf-to-img') loadPdf(file);
        else if (activeTab === 'pdf-organizer') loadPdfForOrganization(file);
      } else if (file.type.startsWith('image/')) {
        setActiveTab('img-to-pdf');
        handleImageUpload(importedFiles);
      }
      clearImportedFiles();
    }
  }, [importedFiles]);

  const resetAll = () => {
    setLoading(false);
    setProgress(0);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 4000);
  };

  const readFileAsArrayBuffer = (file: File): Promise<ArrayBuffer> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(file);
    });
  };

  // ==========================================
  // 1. PDF TO IMAGES FUNCTIONALITY (Sequential no-zip download)
  // ==========================================
  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setPdfFile(file);
      loadPdf(file);
    }
  };

  const loadPdf = async (file: File) => {
    resetAll();
    setLoading(true);
    setPdfPages([]);
    
    try {
      const buffer = await readFileAsArrayBuffer(file);
      const loadingTask = pdfjsLib.getDocument({ data: buffer });
      const pdf = await loadingTask.promise;
      const pagesTemp: PdfPageItem[] = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        setProgress(Math.round((i / pdf.numPages) * 100));
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        
        if (context && canvas) {
          await page.render({ canvasContext: context, viewport, canvas }).promise;
          const canvasUrl = canvas.toDataURL('image/png');
          pagesTemp.push({
            pageNumber: i,
            canvasUrl,
            width: viewport.width,
            height: viewport.height,
            rotation: 0
          });
        }
      }
      setPdfPages(pagesTemp);
      showSuccess(`Parsed ${pdf.numPages} pages successfully.`);
    } catch (err) {
      console.error(err);
      setErrorMessage("Could not parse PDF pages. Ensure it is a valid, unencrypted PDF file.");
    } finally {
      setLoading(false);
    }
  };

  const downloadAllImagesIndividually = async () => {
    if (pdfPages.length === 0) return;
    setLoading(true);
    const baseName = pdfFile?.name.replace(/\.[^/.]+$/, "") || "pdf_page";

    for (let i = 0; i < pdfPages.length; i++) {
      setProgress(Math.round(((i + 1) / pdfPages.length) * 100));
      const page = pdfPages[i];
      
      const a = document.createElement('a');
      a.href = page.canvasUrl;
      a.download = `${baseName}_page_${page.pageNumber}.${imgFormat}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      // Delay to avoid download blockages
      await new Promise(resolve => setTimeout(resolve, 350));
    }
    setLoading(false);
    showSuccess(`Downloaded all ${pdfPages.length} images.`);
  };

  const downloadSinglePage = (page: PdfPageItem) => {
    const baseName = pdfFile?.name.replace(/\.[^/.]+$/, "") || "pdf_page";
    const a = document.createElement('a');
    a.href = page.canvasUrl;
    a.download = `${baseName}_page_${page.pageNumber}.${imgFormat}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // ==========================================
  // 2. IMAGES TO PDF (With drag sorting)
  // ==========================================
  const handleImageUpload = (fileList: FileList | null) => {
    if (!fileList) return;
    const newImgs = Array.from(fileList).map(file => ({
      id: Math.random().toString(36).substring(2, 9),
      file,
      previewUrl: URL.createObjectURL(file)
    }));
    setImages(prev => [...prev, ...newImgs]);
  };

  const removeImagePage = (id: string) => {
    setImages(prev => {
      const found = prev.find(img => img.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter(img => img.id !== id);
    });
  };

  // Drag-and-drop sorting for image pages
  const handleImageDragStart = (idx: number) => {
    setDraggedImgIdx(idx);
  };

  const handleImageDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (draggedImgIdx === null || draggedImgIdx === idx) return;

    setImages(prev => {
      const updated = [...prev];
      const draggedItem = updated[draggedImgIdx];
      updated.splice(draggedImgIdx, 1);
      updated.splice(idx, 0, draggedItem);
      return updated;
    });
    setDraggedImgIdx(idx);
  };

  const handleImageDragEnd = () => {
    setDraggedImgIdx(null);
  };

  const compileImagesToPdf = async () => {
    if (images.length === 0) return;
    resetAll();
    setLoading(true);
    setProgress(10);
    
    try {
      const doc = new jsPDF({
        orientation: pageOrientation,
        unit: 'pt',
        format: pageSize === 'fit' ? 'a4' : pageSize
      });

      for (let i = 0; i < images.length; i++) {
        setProgress(Math.round(((i + 1) / images.length) * 100));
        const imgObj = images[i];
        
        const dimensions = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.width, h: img.height });
          img.onerror = () => resolve({ w: 800, h: 600 });
          img.src = imgObj.previewUrl;
        });

        if (i > 0) {
          doc.addPage(pageSize === 'fit' ? [dimensions.w, dimensions.h] : pageSize, pageOrientation);
        }

        const pdfWidth = doc.internal.pageSize.getWidth();
        const pdfHeight = doc.internal.pageSize.getHeight();
        
        const contentWidth = pdfWidth - (pageMargin * 2);
        const contentHeight = pdfHeight - (pageMargin * 2);

        const imgRatio = dimensions.w / dimensions.h;
        const pageRatio = contentWidth / contentHeight;
        
        let printW = contentWidth;
        let printH = contentHeight;
        let x = pageMargin;
        let y = pageMargin;

        if (pageSize !== 'fit') {
          if (imgRatio > pageRatio) {
            printH = contentWidth / imgRatio;
            y = pageMargin + (contentHeight - printH) / 2;
          } else {
            printW = contentHeight * imgRatio;
            x = pageMargin + (contentWidth - printW) / 2;
          }
        } else {
          doc.setPage(i + 1);
          printW = pdfWidth;
          printH = pdfHeight;
          x = 0;
          y = 0;
        }

        doc.addImage(imgObj.previewUrl, 'JPEG', x, y, printW, printH);
      }

      doc.save('documentconvert_compiled.pdf');
      showSuccess(`Compiled ${images.length} images into PDF.`);
    } catch (err) {
      console.error(err);
      setErrorMessage("Failed to compile images to PDF.");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // 3. PDF PAGE ORGANIZER (Native vector pdf-lib)
  // ==========================================
  const handleOrganizePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setOrganizePdfFile(file);
      loadPdfForOrganization(file);
    }
  };

  const loadPdfForOrganization = async (file: File) => {
    resetAll();
    setLoading(true);
    setOrganizePages([]);
    
    try {
      const buffer = await readFileAsArrayBuffer(file);
      const loadingTask = pdfjsLib.getDocument({ data: buffer });
      const pdf = await loadingTask.promise;
      const pagesTemp: PdfPageItem[] = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        setProgress(Math.round((i / pdf.numPages) * 100));
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.0 });
        
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        
        if (context && canvas) {
          await page.render({ canvasContext: context, viewport, canvas }).promise;
          const canvasUrl = canvas.toDataURL('image/png');
          pagesTemp.push({
            pageNumber: i,
            canvasUrl,
            width: viewport.width,
            height: viewport.height,
            rotation: 0
          });
        }
      }
      setOrganizePages(pagesTemp);
      showSuccess(`Loaded ${pdf.numPages} pages.`);
    } catch (err) {
      console.error(err);
      setErrorMessage("Failed to parse PDF pages.");
    } finally {
      setLoading(false);
    }
  };

  const rotateOrganizePage = (index: number) => {
    setOrganizePages(prev => prev.map((p, idx) => 
      idx === index ? { ...p, rotation: (p.rotation + 90) % 360 } : p
    ));
  };

  const deleteOrganizePage = (index: number) => {
    setOrganizePages(prev => prev.filter((_, idx) => idx !== index));
  };

  // Drag-and-drop page sorting
  const handlePageDragStart = (idx: number) => {
    setDraggedPageIdx(idx);
  };

  const handlePageDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (draggedPageIdx === null || draggedPageIdx === idx) return;

    setOrganizePages(prev => {
      const updated = [...prev];
      const draggedItem = updated[draggedPageIdx];
      updated.splice(draggedPageIdx, 1);
      updated.splice(idx, 0, draggedItem);
      return updated;
    });
    setDraggedPageIdx(idx);
  };

  const handlePageDragEnd = () => {
    setDraggedPageIdx(null);
  };

  // Save PDF Natively with pdf-lib (Vector/Text preserved!)
  const saveOrganizedPdf = async () => {
    if (organizePages.length === 0 || !organizePdfFile) return;
    resetAll();
    setLoading(true);
    setProgress(20);

    try {
      const buffer = await readFileAsArrayBuffer(organizePdfFile);
      const originalPdfDoc = await PDFDocument.load(buffer);
      const exportedPdfDoc = await PDFDocument.create();

      setProgress(50);
      for (let i = 0; i < organizePages.length; i++) {
        const pageItem = organizePages[i];
        
        // 0-indexed page extraction
        const [copiedPage] = await exportedPdfDoc.copyPages(originalPdfDoc, [pageItem.pageNumber - 1]);
        
        // Apply rotations natively
        if (pageItem.rotation !== 0) {
          const currentRotation = copiedPage.getRotation().angle;
          copiedPage.setRotation(degrees((currentRotation + pageItem.rotation) % 360));
        }
        
        exportedPdfDoc.addPage(copiedPage);
      }

      setProgress(80);
      const pdfBytes = await exportedPdfDoc.save();
      const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = organizePdfFile.name.replace(/\.[^/.]+$/, "") + "_organized.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      showSuccess("PDF exported successfully with original text selectability.");
    } catch (err) {
      console.error(err);
      setErrorMessage("Could not export PDF. PDF might contain structural limitations.");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // 4. PDF TO DOCX
  // ==========================================
  const handleDocxPdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setDocxPdfFile(e.target.files[0]);
      setExtractedTextSummary('');
    }
  };

  const convertPdfToDocx = async () => {
    if (!docxPdfFile) return;
    resetAll();
    setLoading(true);
    setProgress(10);
    setExtractedTextSummary('');

    try {
      const buffer = await readFileAsArrayBuffer(docxPdfFile);
      const loadingTask = pdfjsLib.getDocument({ data: buffer });
      const pdf = await loadingTask.promise;
      const paragraphs: Paragraph[] = [];
      let fullText = '';

      for (let i = 1; i <= pdf.numPages; i++) {
        setProgress(Math.round((i / pdf.numPages) * 100));
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        
        const lines: { [key: number]: string[] } = {};
        
        textContent.items.forEach((item: any) => {
          if ('str' in item) {
            const y = Math.round(item.transform[5]);
            if (!lines[y]) lines[y] = [];
            lines[y].push(item.str);
          }
        });

        const sortedY = Object.keys(lines).map(Number).sort((a, b) => b - a);
        
        let pageText = `--- Page ${i} ---\n`;
        sortedY.forEach((y) => {
          const lineStr = lines[y].join(' ').trim();
          if (lineStr) {
            pageText += lineStr + '\n';
            paragraphs.push(
              new Paragraph({
                children: [new TextRun(lineStr)]
              })
            );
          }
        });
        
        fullText += pageText + '\n';
        
        if (i < pdf.numPages) {
          paragraphs.push(
            new Paragraph({
              children: [new PageBreak()]
            })
          );
        }
      }

      setExtractedTextSummary(fullText.substring(0, 1000) + (fullText.length > 1000 ? '\n... (Truncated preview)' : ''));

      const doc = new Document({
        sections: [{
          properties: {},
          children: paragraphs
        }]
      });

      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = docxPdfFile.name.replace(/\.[^/.]+$/, "") + ".docx";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      showSuccess("Word document compiled and downloaded.");
    } catch (err) {
      console.error(err);
      setErrorMessage("Could not parse text from PDF. OCR is not supported natively in the browser.");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // 5. PDF MERGER (Native pdf-lib vector merge)
  // ==========================================
  const handleMergeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArr = Array.from(e.target.files).filter(f => f.name.endsWith('.pdf'));
      setMergeFiles(prev => [...prev, ...filesArr]);
    }
  };

  const removeMergeFile = (idx: number) => {
    setMergeFiles(prev => prev.filter((_, i) => i !== idx));
  };

  const processMergePdfs = async () => {
    if (mergeFiles.length < 2) return;
    resetAll();
    setLoading(true);
    setProgress(20);
    
    try {
      // Create a native PDFDocument compiled entirely from files
      const mergedPdf = await PDFDocument.create();

      for (let fIdx = 0; fIdx < mergeFiles.length; fIdx++) {
        setProgress(Math.round(((fIdx + 0.5) / mergeFiles.length) * 100));
        const file = mergeFiles[fIdx];
        const buffer = await readFileAsArrayBuffer(file);
        
        const pdf = await PDFDocument.load(buffer);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }

      setProgress(90);
      const mergedPdfBytes = await mergedPdf.save();
      const blob = new Blob([mergedPdfBytes as any], { type: 'application/pdf' });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = "documentconvert_merged.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      showSuccess(`Merged ${mergeFiles.length} PDF files natively.`);
    } catch (err) {
      console.error(err);
      setErrorMessage("Error merging PDF documents. File metadata may be corrupted or blocked by restrictions.");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // 6. PDF COMPRESSOR (NEW TAB)
  // ==========================================
  const handleCompressPdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setCompressPdfFile(file);
      setOriginalFileSize(file.size);
      setCompressedFileSize(null);
      resetAll();
    }
  };

  const compressPdf = async () => {
    if (!compressPdfFile) return;
    resetAll();
    setLoading(true);
    setProgress(10);

    try {
      const buffer = await readFileAsArrayBuffer(compressPdfFile);
      const loadingTask = pdfjsLib.getDocument({ data: buffer });
      const pdf = await loadingTask.promise;
      const numPages = pdf.numPages;

      // Check if original size already fits the target size budget
      if (pdfCompressMode === 'target') {
        const targetKb = pdfSizePreset === 'custom' ? customPdfSize : parseInt(pdfSizePreset);
        const targetBytes = targetKb * 1024;
        if (compressPdfFile.size <= targetBytes) {
          setCompressedFileSize(compressPdfFile.size);
          const url = URL.createObjectURL(compressPdfFile);
          const a = document.createElement('a');
          a.href = url;
          a.download = compressPdfFile.name.replace(/\.[^/.]+$/, "") + "_compressed.pdf";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          showSuccess("PDF is already smaller than target size! Kept original file for quality.");
          setLoading(false);
          return;
        }
      }

      // Compile compressed pages into new PDF
      const compressedPdfDoc = new jsPDF({
        orientation: 'portrait',
        unit: 'pt'
      });

      let scaleFactor = 1.0; // Default scale 1.0 (72 DPI)
      let jpegQuality = 0.7; // Default 70% quality

      if (pdfCompressMode === 'target') {
        const targetKb = pdfSizePreset === 'custom' ? customPdfSize : parseInt(pdfSizePreset);
        const targetBytes = targetKb * 1024;
        const budgetPerPage = targetBytes / numPages;

        // Test render page 1 to estimate size profile
        const testPage = await pdf.getPage(1);
        const testViewport = testPage.getViewport({ scale: 1.0 });
        const testCanvas = document.createElement('canvas');
        testCanvas.width = testViewport.width;
        testCanvas.height = testViewport.height;
        const testCtx = testCanvas.getContext('2d');

        if (testCtx && testCanvas) {
          await testPage.render({ canvasContext: testCtx, viewport: testViewport, canvas: testCanvas }).promise;
          const testData = testCanvas.toDataURL('image/jpeg', 0.7);
          const estimatedPageBytes = (testData.length - 22) * 0.75;

          if (estimatedPageBytes > budgetPerPage) {
            const ratio = budgetPerPage / estimatedPageBytes;
            scaleFactor = Math.max(0.35, Math.min(1.2, Math.sqrt(ratio)));
            jpegQuality = Math.max(0.15, Math.min(0.8, 0.75 * ratio));
          } else {
            scaleFactor = 1.0;
            jpegQuality = 0.75;
          }
        }
      } else {
        // Manual settings
        scaleFactor = compressDpi / 72;
        jpegQuality = compressQuality / 100;
      }

      for (let i = 1; i <= numPages; i++) {
        setProgress(Math.round((i / numPages) * 100));
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: scaleFactor });
        
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        if (context && canvas) {
          await page.render({ canvasContext: context, viewport, canvas }).promise;
          const compressedImgData = canvas.toDataURL('image/jpeg', jpegQuality);
          
          // Add page with original dimensions scaled
          compressedPdfDoc.addPage([viewport.width / scaleFactor, viewport.height / scaleFactor], viewport.width > viewport.height ? 'landscape' : 'portrait');
          
          const pageWidth = compressedPdfDoc.internal.pageSize.getWidth();
          const pageHeight = compressedPdfDoc.internal.pageSize.getHeight();
          compressedPdfDoc.addImage(compressedImgData, 'JPEG', 0, 0, pageWidth, pageHeight);
        }
      }

      // Delete default page created by jsPDF constructor
      compressedPdfDoc.deletePage(1);

      const compressedOutput = compressedPdfDoc.output('blob');
      setCompressedFileSize(compressedOutput.size);
      
      const url = URL.createObjectURL(compressedOutput);
      const a = document.createElement('a');
      a.href = url;
      a.download = compressPdfFile.name.replace(/\.[^/.]+$/, "") + "_compressed.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      showSuccess("PDF compressed successfully.");
    } catch (err) {
      console.error(err);
      setErrorMessage("Could not compress PDF. Ensure file format is valid.");
    } finally {
      setLoading(false);
    }
  };

  const formatSize = (bytes?: number | null) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
      
      {/* Tabs list */}
      <div className="tabs-header" style={{ marginBottom: '10px', flexWrap: 'wrap' }}>
        <button 
          className={`tab-btn ${activeTab === 'pdf-to-img' ? 'active' : ''}`}
          onClick={() => { setActiveTab('pdf-to-img'); resetAll(); }}
        >
          PDF to Images
        </button>
        <button 
          className={`tab-btn ${activeTab === 'img-to-pdf' ? 'active' : ''}`}
          onClick={() => { setActiveTab('img-to-pdf'); resetAll(); }}
        >
          Images to PDF
        </button>
        <button 
          className={`tab-btn ${activeTab === 'pdf-organizer' ? 'active' : ''}`}
          onClick={() => { setActiveTab('pdf-organizer'); resetAll(); }}
        >
          PDF Organizer
        </button>
        <button 
          className={`tab-btn ${activeTab === 'pdf-to-docx' ? 'active' : ''}`}
          onClick={() => { setActiveTab('pdf-to-docx'); resetAll(); }}
        >
          PDF to Word (DOCX)
        </button>
        <button 
          className={`tab-btn ${activeTab === 'pdf-merge' ? 'active' : ''}`}
          onClick={() => { setActiveTab('pdf-merge'); resetAll(); }}
        >
          PDF Merger
        </button>
        <button 
          className={`tab-btn ${activeTab === 'pdf-compress' ? 'active' : ''}`}
          onClick={() => { setActiveTab('pdf-compress'); resetAll(); }}
        >
          PDF Compressor
        </button>
      </div>

      {/* Notifications */}
      {errorMessage && (
        <div className="alert alert-error" style={{ margin: 0 }}>
          <AlertCircle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div className="alert alert-success" style={{ margin: 0 }}>
          <Check size={18} />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Load progress bar */}
      {loading && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '40px' }}>
          <RefreshCw className="animate-spin" size={32} />
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Processing file... ({progress}%)</p>
          <div className="progress-bar-bg" style={{ width: '250px', margin: '0' }}>
            <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
          </div>
        </div>
      )}

      {!loading && (
        <div>
          {/* 1. PDF TO IMAGES */}
          {activeTab === 'pdf-to-img' && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>PDF to Images</h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Convert document pages into separate PNG/JPG images.</p>
                </div>
                
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '0.8rem' }} onClick={() => fileInputRef.current?.click()}>
                    Upload PDF File
                  </button>
                  <input 
                    ref={fileInputRef}
                    type="file" 
                    accept=".pdf" 
                    style={{ display: 'none' }}
                    onChange={handlePdfUpload}
                  />
                </div>
              </div>

              {pdfFile && pdfPages.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                    <p style={{ fontSize: '0.85rem' }}>
                      File: <strong>{pdfFile.name}</strong> ({pdfPages.length} pages)
                    </p>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <select 
                        className="select-input" 
                        value={imgFormat} 
                        onChange={(e) => setImgFormat(e.target.value as 'png' | 'jpg')}
                        style={{ width: '110px', padding: '6px 12px', fontSize: '0.8rem' }}
                      >
                        <option value="png">PNG format</option>
                        <option value="jpg">JPG format</option>
                      </select>
                      <button className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.8rem' }} onClick={downloadAllImagesIndividually}>
                        Download All Individually
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '16px' }}>
                    {pdfPages.map(page => (
                      <div key={page.pageNumber} className="pdf-page-card" style={{ padding: '8px' }}>
                        <div className="pdf-page-thumbnail" style={{ height: '120px' }}>
                          <img src={page.canvasUrl} alt="" />
                        </div>
                        <span className="pdf-page-number" style={{ fontSize: '0.75rem' }}>Page {page.pageNumber}</span>
                        <div className="pdf-page-actions" style={{ marginTop: '4px' }}>
                          <button 
                            className="pdf-page-action-btn"
                            style={{ fontSize: '0.75rem', padding: '4px' }}
                            onClick={() => downloadSinglePage(page)}
                          >
                            Download
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. IMAGES TO PDF */}
          {activeTab === 'img-to-pdf' && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Images to PDF Compiler</h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Compile images into a PDF. Drag and drop cards to change page order.</p>
                </div>
                {images.length > 0 && (
                  <button 
                    type="button" 
                    className="btn btn-danger" 
                    style={{ padding: '8px 16px', fontSize: '0.8rem' }}
                    onClick={() => setImages([])}
                  >
                    Clear All Images
                  </button>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '30px', alignItems: 'start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    style={{ border: '1px dashed var(--border-color)', borderRadius: '6px', padding: '24px', textAlign: 'center', cursor: 'pointer', backgroundColor: 'var(--bg-secondary)' }}
                  >
                    <ImageIcon size={28} style={{ margin: '0 auto 8px', color: 'var(--text-secondary)' }} />
                    <p style={{ fontSize: '0.8rem', fontWeight: 600 }}>Click to upload images</p>
                    <input 
                      ref={fileInputRef}
                      type="file" 
                      multiple 
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleImageUpload(e.target.files)}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '12px' }}>
                    {images.map((img, idx) => (
                      <div 
                        key={img.id} 
                        className="pdf-page-card" 
                        style={{ padding: '8px', cursor: 'grab', opacity: draggedImgIdx === idx ? 0.5 : 1 }}
                        draggable
                        onDragStart={() => handleImageDragStart(idx)}
                        onDragOver={(e) => handleImageDragOver(e, idx)}
                        onDragEnd={handleImageDragEnd}
                      >
                        <div className="pdf-page-thumbnail" style={{ height: '90px' }}>
                          <img src={img.previewUrl} alt="" />
                        </div>
                        <span className="pdf-page-number" style={{ fontSize: '0.7rem' }}>Page {idx + 1}</span>
                        <div className="pdf-page-actions" style={{ marginTop: '4px' }}>
                          <button className="pdf-page-action-btn delete" style={{ padding: '4px' }} onClick={() => removeImagePage(img.id)}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', borderLeft: '1px solid var(--border-color)', paddingLeft: '30px' }}>
                  <h4 style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Layout Setup</h4>
                  
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Page Dimensions</label>
                    <select className="select-input" value={pageSize} onChange={(e) => setPageSize(e.target.value as any)}>
                      <option value="a4">Standard A4</option>
                      <option value="letter">US Letter</option>
                      <option value="fit">Fit Page to Image</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Orientation</label>
                    <select className="select-input" value={pageOrientation} onChange={(e) => setPageOrientation(e.target.value as any)} disabled={pageSize === 'fit'}>
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Margins</label>
                    <select className="select-input" value={pageMargin} onChange={(e) => setPageMargin(parseInt(e.target.value))} disabled={pageSize === 'fit'}>
                      <option value={0}>Zero Margin</option>
                      <option value={18}>Narrow (18pt)</option>
                      <option value={36}>Wide (36pt)</option>
                    </select>
                  </div>

                  <button 
                    className="btn btn-primary" 
                    style={{ width: '100%', marginTop: '10px' }}
                    onClick={compileImagesToPdf}
                    disabled={images.length === 0}
                  >
                    Compile PDF
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. PDF PAGE ORGANIZER (Native) */}
          {activeTab === 'pdf-organizer' && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>PDF Page Organizer</h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Natively reorder, rotate, or delete pages, preserving vector text elements.</p>
                </div>
                
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '0.8rem' }} onClick={() => fileInputRef.current?.click()}>
                    Upload PDF
                  </button>
                  <input 
                    ref={fileInputRef}
                    type="file" 
                    accept=".pdf" 
                    style={{ display: 'none' }}
                    onChange={handleOrganizePdfUpload}
                  />
                  {organizePages.length > 0 && (
                    <button className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.8rem' }} onClick={saveOrganizedPdf}>
                      Export Natively (.pdf)
                    </button>
                  )}
                </div>
              </div>

              {organizePdfFile && organizePages.length > 0 && (
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                    Drag and drop page cards to reorder. PDF is exported with original vectors.
                  </p>
                  
                  <div className="pdf-organizer-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '16px' }}>
                    {organizePages.map((page, idx) => (
                      <div 
                        key={page.pageNumber} 
                        className="pdf-page-card" 
                        style={{ padding: '8px', cursor: 'grab', opacity: draggedPageIdx === idx ? 0.5 : 1 }}
                        draggable
                        onDragStart={() => handlePageDragStart(idx)}
                        onDragOver={(e) => handlePageDragOver(e, idx)}
                        onDragEnd={handlePageDragEnd}
                      >
                        <div className="pdf-page-thumbnail" style={{ height: '110px' }}>
                          <img 
                            src={page.canvasUrl} 
                            alt="" 
                            style={{ transform: `rotate(${page.rotation}deg)` }}
                          />
                        </div>
                        <span className="pdf-page-number" style={{ fontSize: '0.75rem' }}>
                          Page {page.pageNumber} {page.rotation > 0 ? `(${page.rotation}°)` : ''}
                        </span>
                        <div className="pdf-page-actions" style={{ gap: '4px', marginTop: '4px' }}>
                          <button className="pdf-page-action-btn" style={{ padding: '4px', fontSize: '0.7rem' }} onClick={() => rotateOrganizePage(idx)}>
                            <RotateCw size={10} /> Rotate
                          </button>
                          <button className="pdf-page-action-btn delete" style={{ padding: '4px' }} onClick={() => deleteOrganizePage(idx)}>
                            <Trash2 size={10} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. PDF TO WORD (DOCX) */}
          {activeTab === 'pdf-to-docx' && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '24px' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>PDF to Word (DOCX)</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Extract paragraphs page-by-page into a Word document.</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '30px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    style={{ border: '1px dashed var(--border-color)', borderRadius: '6px', padding: '30px', textAlign: 'center', cursor: 'pointer', backgroundColor: 'var(--bg-secondary)' }}
                  >
                    <FileText size={28} style={{ margin: '0 auto 8px', color: 'var(--text-secondary)' }} />
                    <p style={{ fontSize: '0.8rem' }}>Select PDF to extract text</p>
                    <input 
                      ref={fileInputRef}
                      type="file" 
                      accept=".pdf" 
                      style={{ display: 'none' }}
                      onChange={handleDocxPdfUpload}
                    />
                  </div>

                  {docxPdfFile && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <p style={{ fontSize: '0.8rem' }}>
                        Selected: <strong style={{ fontFamily: 'var(--font-mono)' }}>{docxPdfFile.name}</strong>
                      </p>
                      <button className="btn btn-primary" onClick={convertPdfToDocx}>
                        Parse & Download Word (.docx)
                      </button>
                    </div>
                  )}
                </div>

                <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '16px', minHeight: '150px' }}>
                  <h4 style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                    Text Preview
                  </h4>
                  {extractedTextSummary ? (
                    <pre style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', whiteSpace: 'pre-wrap', maxHeight: '180px', overflowY: 'auto', color: 'var(--text-secondary)' }}>
                      {extractedTextSummary}
                    </pre>
                  ) : (
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Text lines will show here. Images inside PDFs will be skipped.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 5. PDF MERGER (Native) */}
          {activeTab === 'pdf-merge' && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '24px' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>PDF Merger</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Merge multiple PDF documents natively, keeping vectors and text selection.</p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  style={{ border: '1px dashed var(--border-color)', borderRadius: '6px', padding: '24px', textAlign: 'center', cursor: 'pointer', backgroundColor: 'var(--bg-secondary)' }}
                >
                  <Layers size={28} style={{ margin: '0 auto 8px', color: 'var(--text-secondary)' }} />
                  <p style={{ fontSize: '0.8rem' }}>Select PDF files to merge</p>
                  <input 
                    ref={fileInputRef}
                    type="file" 
                    multiple
                    accept=".pdf" 
                    style={{ display: 'none' }}
                    onChange={handleMergeUpload}
                  />
                </div>

                {mergeFiles.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {mergeFiles.map((file, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 16px', border: '1px solid var(--border-color)', borderRadius: '4px', backgroundColor: 'var(--bg-card)' }}>
                          <span style={{ fontSize: '0.8rem', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexGrow: 1 }}>
                            {idx + 1}. {file.name} ({formatSize(file.size)})
                          </span>
                          <button 
                            className="file-remove-btn" 
                            style={{ position: 'static', marginLeft: '12px', width: '20px', height: '20px' }}
                            onClick={() => removeMergeFile(idx)}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>

                    <button 
                      className="btn btn-primary" 
                      onClick={processMergePdfs}
                      disabled={mergeFiles.length < 2}
                      style={{ width: 'fit-content', alignSelf: 'flex-end', padding: '8px 16px', fontSize: '0.8rem' }}
                    >
                      Merge PDF Files
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6. PDF COMPRESSOR (NEW TAB) */}
          {activeTab === 'pdf-compress' && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '24px' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>PDF Compressor</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Compress PDF documents by adjusting DPI resolution and quality settings.</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '30px', alignItems: 'start' }}>
                {/* File selection & trigger */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    style={{ border: '1px dashed var(--border-color)', borderRadius: '6px', padding: '30px', textAlign: 'center', cursor: 'pointer', backgroundColor: 'var(--bg-secondary)' }}
                  >
                    <FileText size={28} style={{ margin: '0 auto 8px', color: 'var(--text-secondary)' }} />
                    <p style={{ fontSize: '0.8rem', fontWeight: 600 }}>Select PDF to Compress</p>
                    <input 
                      ref={fileInputRef}
                      type="file" 
                      accept=".pdf" 
                      style={{ display: 'none' }}
                      onChange={handleCompressPdfUpload}
                    />
                  </div>

                  {compressPdfFile && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <p style={{ fontSize: '0.8rem' }}>
                        Selected: <strong style={{ fontFamily: 'var(--font-mono)' }}>{compressPdfFile.name}</strong>
                      </p>
                      <button className="btn btn-primary" onClick={compressPdf}>
                        Compress & Download PDF
                      </button>
                    </div>
                  )}
                </div>

                {/* Configurations & statistics */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', borderLeft: '1px solid var(--border-color)', paddingLeft: '30px' }}>
                  <h4 style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Compression Setup</h4>
                  
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Compression Mode</label>
                    <div style={{ display: 'flex', border: '1px solid var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
                      <button
                        type="button"
                        className="tab-btn"
                        style={{
                          flexGrow: 1,
                          borderBottom: 'none',
                          backgroundColor: pdfCompressMode === 'quality' ? 'var(--text-primary)' : 'transparent',
                          color: pdfCompressMode === 'quality' ? 'var(--bg-primary)' : 'var(--text-primary)',
                          padding: '6px 12px',
                          fontWeight: 600,
                          fontSize: '0.75rem'
                        }}
                        onClick={() => setPdfCompressMode('quality')}
                      >
                        Quality & DPI
                      </button>
                      <button
                        type="button"
                        className="tab-btn"
                        style={{
                          flexGrow: 1,
                          borderBottom: 'none',
                          backgroundColor: pdfCompressMode === 'target' ? 'var(--text-primary)' : 'transparent',
                          color: pdfCompressMode === 'target' ? 'var(--bg-primary)' : 'var(--text-primary)',
                          padding: '6px 12px',
                          fontWeight: 600,
                          fontSize: '0.75rem'
                        }}
                        onClick={() => setPdfCompressMode('target')}
                      >
                        Target Size (KB)
                      </button>
                    </div>
                  </div>

                  {pdfCompressMode === 'quality' ? (
                    <>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.75rem' }}>Target resolution (DPI)</label>
                        <select className="select-input" value={compressDpi} onChange={(e) => setCompressDpi(parseInt(e.target.value) as any)}>
                          <option value={72}>72 DPI (Web optimization)</option>
                          <option value={150}>150 DPI (Standard quality - Recommended)</option>
                          <option value={300}>300 DPI (High resolution - Heavy)</option>
                        </select>
                      </div>

                      <div className="form-group" style={{ margin: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <label className="form-label" style={{ fontSize: '0.75rem', margin: 0 }}>JPEG Compression Quality</label>
                          <span className="slider-val" style={{ fontSize: '0.75rem' }}>{compressQuality}%</span>
                        </div>
                        <input 
                          type="range" 
                          min="10" 
                          max="90" 
                          className="range-slider" 
                          value={compressQuality} 
                          onChange={(e) => setCompressQuality(parseInt(e.target.value))}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.75rem' }}>Target Size Budget</label>
                      <select 
                        className="select-input"
                        value={pdfSizePreset}
                        onChange={(e) => setPdfSizePreset(e.target.value)}
                        style={{ marginBottom: '10px' }}
                      >
                        <option value="100">Under 100 KB</option>
                        <option value="200">Under 200 KB</option>
                        <option value="500">Under 500 KB</option>
                        <option value="1024">Under 1 MB</option>
                        <option value="custom">Custom target size...</option>
                      </select>
                      {pdfSizePreset === 'custom' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="number"
                            className="input-text"
                            placeholder="Target size"
                            value={customPdfSize}
                            style={{ flexGrow: 1 }}
                            onChange={(e) => setCustomPdfSize(Math.max(20, parseInt(e.target.value) || 0))}
                          />
                          <span style={{ fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }}>KB</span>
                        </div>
                      )}
                    </div>
                  )}

                  {originalFileSize !== null && (
                    <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <h4 style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>File Stats</h4>
                      <p style={{ fontSize: '0.8rem' }}>Original size: <strong>{formatSize(originalFileSize)}</strong></p>
                      {compressedFileSize && (
                        <p style={{ fontSize: '0.8rem', color: 'var(--success)' }}>
                          Compressed size: <strong>{formatSize(compressedFileSize)}</strong> ({Math.round((compressedFileSize / originalFileSize) * 100)}%)
                        </p>
                      )}
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
};
