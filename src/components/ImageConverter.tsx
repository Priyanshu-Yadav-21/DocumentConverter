import React, { useState, useEffect, useRef } from 'react';
import { Image as ImageIcon, RefreshCw, Download, Layers, ShieldAlert, Sparkles } from 'lucide-react';

interface ImageFile {
  id: string;
  file: File;
  previewUrl: string;
  originalWidth: number;
  originalHeight: number;
  aspectRatio: number;
  
  // Settings
  width: number;
  height: number;
  format: string;
  quality: number;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  filterGrayscale: number;
  filterSepia: number;
  filterInvert: number;
  filterBlur: number;
  filterBrightness: number;
  watermarkText: string;
  watermarkOpacity: number;
  watermarkSize: number;
  watermarkColor: string;
  watermarkPosition: string;
  
  // Enhancements
  enhanceAmount: number; // 0-100 (contrast/saturation)
  sharpnessAmount: number; // 0-100 (sharpen kernel)
  
  // Upscaling settings
  upscaleFactor: '1' | '2' | '4' | 'custom';
  customUpscaleWidth: number;
  
  // Status
  status: 'idle' | 'processing' | 'done' | 'error';
  progress: number;
  outputSize?: number;
  outputBlob?: Blob;
}

interface ImageConverterProps {
  importedFiles: FileList | null;
  clearImportedFiles: () => void;
}

export const ImageConverter: React.FC<ImageConverterProps> = ({ importedFiles, clearImportedFiles }) => {
  const [activeSubTab, setActiveSubTab] = useState<'convert' | 'decompress'>('convert');
  const [files, setFiles] = useState<ImageFile[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  
  // Image Compression Mode split states
  const [imgCompressMode, setImgCompressMode] = useState<'manual' | 'target'>('manual');
  const [imgSizePreset, setImgSizePreset] = useState<string>('100'); // '50', '100', '200', 'custom'
  const [customImgSize, setCustomImgSize] = useState<number>(150); // Default 150 KB
  
  // Global settings
  const [globalFormat, setGlobalFormat] = useState('original');
  const [globalQuality, setGlobalQuality] = useState(85);
  const [globalWatermark, setGlobalWatermark] = useState('');
  const [globalUpscale, setGlobalUpscale] = useState<'1' | '2' | '4' | 'custom'>('2');
  const [globalDecompressFormat, setGlobalDecompressFormat] = useState('png');
  
  // Global Enhancer states
  const [globalEnhance, setGlobalEnhance] = useState<number>(0);
  const [globalSharpness, setGlobalSharpness] = useState<number>(0);
  
  const [isProcessingAll, setIsProcessingAll] = useState(false);
  const [globalProgress, setGlobalProgress] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedFile = files.find(f => f.id === selectedFileId);

  // Load imported files if any
  useEffect(() => {
    if (importedFiles) {
      handleFiles(importedFiles);
      clearImportedFiles();
    }
  }, [importedFiles]);

  const handleFiles = (fileList: FileList) => {
    const newFilesPromises = Array.from(fileList)
      .filter(file => file.type.startsWith('image/'))
      .map(file => {
        return new Promise<ImageFile>((resolve) => {
          const id = Math.random().toString(36).substring(2, 9);
          const previewUrl = URL.createObjectURL(file);
          
          const img = new Image();
          img.onload = () => {
            const aspect = img.width / img.height;
            resolve({
              id,
              file,
              previewUrl,
              originalWidth: img.width,
              originalHeight: img.height,
              aspectRatio: aspect,
              width: img.width,
              height: img.height,
              format: activeSubTab === 'convert' ? globalFormat : globalDecompressFormat,
              quality: globalQuality,
              rotation: 0,
              flipH: false,
              flipV: false,
              filterGrayscale: 0,
              filterSepia: 0,
              filterInvert: 0,
              filterBlur: 0,
              filterBrightness: 100,
              watermarkText: globalWatermark,
              watermarkOpacity: 0.4,
              watermarkSize: Math.max(16, Math.floor(img.width / 20)),
              watermarkColor: 'white',
              watermarkPosition: 'center',
              enhanceAmount: globalEnhance,
              sharpnessAmount: globalSharpness,
              upscaleFactor: globalUpscale,
              customUpscaleWidth: img.width * 2,
              status: 'idle',
              progress: 0
            });
          };
          img.onerror = () => {
            resolve({
              id,
              file,
              previewUrl,
              originalWidth: 800,
              originalHeight: 600,
              aspectRatio: 4/3,
              width: 800,
              height: 600,
              format: activeSubTab === 'convert' ? globalFormat : globalDecompressFormat,
              quality: globalQuality,
              rotation: 0,
              flipH: false,
              flipV: false,
              filterGrayscale: 0,
              filterSepia: 0,
              filterInvert: 0,
              filterBlur: 0,
              filterBrightness: 100,
              watermarkText: globalWatermark,
              watermarkOpacity: 0.4,
              watermarkSize: 32,
              watermarkColor: 'white',
              watermarkPosition: 'center',
              enhanceAmount: globalEnhance,
              sharpnessAmount: globalSharpness,
              upscaleFactor: globalUpscale,
              customUpscaleWidth: 1600,
              status: 'idle',
              progress: 0
            });
          };
          img.src = previewUrl;
        });
      });

    Promise.all(newFilesPromises).then(newFiles => {
      setFiles(prev => {
        const updated = [...prev, ...newFiles];
        if (updated.length > 0 && !selectedFileId) {
          setSelectedFileId(updated[0].id);
        }
        return updated;
      });
    });
  };

  const removeFile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFiles(prev => {
      const filtered = prev.filter(f => f.id !== id);
      if (selectedFileId === id) {
        setSelectedFileId(filtered.length > 0 ? filtered[0].id : null);
      }
      return filtered;
    });
    const fileToRemove = files.find(f => f.id === id);
    if (fileToRemove) {
      URL.revokeObjectURL(fileToRemove.previewUrl);
    }
  };

  const updateSelectedFile = (updater: (file: ImageFile) => ImageFile) => {
    if (!selectedFileId) return;
    setFiles(prev => prev.map(f => f.id === selectedFileId ? updater(f) : f));
  };

  // Synced Global updates
  const applyGlobalFormat = (format: string) => {
    if (activeSubTab === 'convert') {
      setGlobalFormat(format);
      setFiles(prev => prev.map(f => ({ ...f, format, status: 'idle' })));
    } else {
      setGlobalDecompressFormat(format);
      setFiles(prev => prev.map(f => ({ ...f, format, status: 'idle' })));
    }
  };

  const applyGlobalQuality = (quality: number) => {
    setGlobalQuality(quality);
    setFiles(prev => prev.map(f => ({ ...f, quality, status: 'idle' })));
  };

  const applyGlobalWatermark = (text: string) => {
    setGlobalWatermark(text);
    setFiles(prev => prev.map(f => ({ ...f, watermarkText: text, status: 'idle' })));
  };

  const applyGlobalUpscale = (upscaleFactor: '1' | '2' | '4' | 'custom') => {
    setGlobalUpscale(upscaleFactor);
    setFiles(prev => prev.map(f => ({ ...f, upscaleFactor, status: 'idle' })));
  };

  const applyGlobalEnhancer = (amount: number) => {
    setGlobalEnhance(amount);
    setFiles(prev => prev.map(f => ({ ...f, enhanceAmount: amount, status: 'idle' })));
  };

  const applyGlobalSharpness = (amount: number) => {
    setGlobalSharpness(amount);
    setFiles(prev => prev.map(f => ({ ...f, sharpnessAmount: amount, status: 'idle' })));
  };

  // 2D Convolution Sharpening helper
  const applyConvolutionSharpen = (canvas: HTMLCanvasElement, amount: number) => {
    const ctx = canvas.getContext('2d');
    if (!ctx || amount <= 0) return;
    const width = canvas.width;
    const height = canvas.height;
    const imageData = ctx.getImageData(0, 0, width, height);
    const pixels = imageData.data;
    const outputData = ctx.createImageData(width, height);
    const outputPixels = outputData.data;

    // Sharpen Weights Kernel Map
    const a = amount / 100;
    const weights = [
       0, -a,  0,
      -a, 1 + 4 * a, -a,
       0, -a,  0
    ];

    const side = 3;
    const halfSide = 1;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dstOff = (y * width + x) * 4;
        
        let r = 0, g = 0, b = 0;
        for (let cy = 0; cy < side; cy++) {
          for (let cx = 0; cx < side; cx++) {
            const scy = y + cy - halfSide;
            const scx = x + cx - halfSide;
            if (scy >= 0 && scy < height && scx >= 0 && scx < width) {
              const srcOff = (scy * width + scx) * 4;
              const wt = weights[cy * side + cx];
              r += pixels[srcOff] * wt;
              g += pixels[srcOff + 1] * wt;
              b += pixels[srcOff + 2] * wt;
            }
          }
        }
        
        outputPixels[dstOff] = Math.min(255, Math.max(0, r));
        outputPixels[dstOff + 1] = Math.min(255, Math.max(0, g));
        outputPixels[dstOff + 2] = Math.min(255, Math.max(0, b));
        outputPixels[dstOff + 3] = pixels[dstOff + 3];
      }
    }
    
    ctx.putImageData(outputData, 0, 0);
  };

  // self-tuning image compression algorithm to hit target KB sizes
  const compressToTargetKb = (img: HTMLImageElement, imgFile: ImageFile, targetKb: number): Promise<{ blob: Blob; width: number; height: number }> => {
    return new Promise(async (resolve) => {
      const targetBytes = targetKb * 1024;
      
      let mimeType = 'image/jpeg';
      if (imgFile.format === 'webp') mimeType = 'image/webp';
      else if (imgFile.format === 'png') mimeType = 'image/png';

      let scale = 1.0;
      let quality = 0.85;
      let outputBlob: Blob | null = null;
      let finalW = img.width;
      let finalH = img.height;

      for (let iter = 0; iter < 4; iter++) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) break;

        finalW = Math.round(img.width * scale);
        finalH = Math.round(img.height * scale);
        canvas.width = finalW;
        canvas.height = finalH;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        
        // Apply Enhancements during target scaling
        if (imgFile.enhanceAmount > 0) {
          const contrastBoost = 100 + imgFile.enhanceAmount * 0.3;
          const saturateBoost = 100 + imgFile.enhanceAmount * 0.4;
          ctx.filter = `contrast(${contrastBoost}%) saturate(${saturateBoost}%)`;
        }

        ctx.drawImage(img, 0, 0, finalW, finalH);

        // Apply pixel sharp convolution
        if (imgFile.sharpnessAmount > 0) {
          applyConvolutionSharpen(canvas, imgFile.sharpnessAmount);
        }

        const blob: Blob = await new Promise((res) => {
          canvas.toBlob((b) => res(b || new Blob()), mimeType, mimeType === 'image/png' ? undefined : quality);
        });

        outputBlob = blob;

        if (blob.size <= targetBytes && blob.size >= targetBytes * 0.85) {
          break;
        }

        if (blob.size > targetBytes) {
          if (mimeType === 'image/png') {
            scale *= Math.sqrt(targetBytes / blob.size);
          } else {
            if (quality > 0.3) {
              quality *= (targetBytes / blob.size);
              quality = Math.max(0.15, quality);
            } else {
              scale *= Math.sqrt(targetBytes / blob.size);
              scale = Math.max(0.3, scale);
            }
          }
        } else {
          if (mimeType !== 'image/png' && quality < 0.9) {
            quality = Math.min(0.95, quality * 1.1);
          } else {
            break;
          }
        }
      }

      resolve({
        blob: outputBlob || new Blob(),
        width: finalW,
        height: finalH
      });
    });
  };

  // Primary image canvas worker
  const processImage = (imgFile: ImageFile): Promise<ImageFile> => {
    return new Promise((resolve) => {
      setFiles(prev => prev.map(f => f.id === imgFile.id ? { ...f, status: 'processing', progress: 30 } : f));

      const img = new Image();
      img.onload = async () => {
        // If "Original Format" & "Same Quality" (no adjustments), bypass canvas completely!
        const isOriginalFormat = imgFile.format === 'original';
        const isOriginalSize = imgFile.width === imgFile.originalWidth && imgFile.height === imgFile.originalHeight;
        const hasNoAdjustments = imgFile.rotation === 0 && !imgFile.flipH && !imgFile.flipV &&
          imgFile.filterGrayscale === 0 && imgFile.filterSepia === 0 && imgFile.filterInvert === 0 &&
          imgFile.filterBlur === 0 && imgFile.filterBrightness === 100 &&
          imgFile.enhanceAmount === 0 && imgFile.sharpnessAmount === 0 &&
          imgFile.watermarkText.trim() === '';

        if (activeSubTab === 'convert' && imgCompressMode === 'manual' && isOriginalFormat && isOriginalSize && hasNoAdjustments && imgFile.quality === 100) {
          resolve({
            ...imgFile,
            status: 'done',
            progress: 100,
            outputSize: imgFile.file.size,
            outputBlob: imgFile.file
          });
          return;
        }

        const targetKb = imgSizePreset === 'custom' ? customImgSize : parseInt(imgSizePreset);

        // Target size check
        if (activeSubTab === 'convert' && imgCompressMode === 'target' && imgFile.file.size <= (targetKb * 1024)) {
          resolve({
            ...imgFile,
            status: 'done',
            progress: 100,
            outputSize: imgFile.file.size,
            outputBlob: imgFile.file
          });
          return;
        }

        if (activeSubTab === 'convert' && imgCompressMode === 'target') {
          setFiles(prev => prev.map(f => f.id === imgFile.id ? { ...f, progress: 50 } : f));
          const result = await compressToTargetKb(img, imgFile, targetKb);
          resolve({
            ...imgFile,
            status: 'done',
            progress: 100,
            width: result.width,
            height: result.height,
            outputSize: result.blob.size,
            outputBlob: result.blob
          });
          return;
        }

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        if (!ctx) {
          resolve({ ...imgFile, status: 'error' });
          return;
        }

        let targetWidth = imgFile.width;
        let targetHeight = imgFile.height;

        if (activeSubTab === 'decompress') {
          if (imgFile.upscaleFactor === 'custom') {
            targetWidth = imgFile.customUpscaleWidth;
            targetHeight = Math.round(imgFile.customUpscaleWidth / imgFile.aspectRatio);
          } else {
            const factor = parseInt(imgFile.upscaleFactor);
            targetWidth = imgFile.originalWidth * factor;
            targetHeight = imgFile.originalHeight * factor;
          }
        }

        const isRotated90or270 = imgFile.rotation === 90 || imgFile.rotation === 270;
        canvas.width = isRotated90or270 ? targetHeight : targetWidth;
        canvas.height = isRotated90or270 ? targetWidth : targetHeight;

        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        
        if (imgFile.rotation !== 0) {
          ctx.rotate((imgFile.rotation * Math.PI) / 180);
        }
        
        const scaleX = imgFile.flipH ? -1 : 1;
        const scaleY = imgFile.flipV ? -1 : 1;
        if (imgFile.flipH || imgFile.flipV) {
          ctx.scale(scaleX, scaleY);
        }

        // Apply filters & contrast/saturate adjustments
        const grayscale = activeSubTab === 'convert' ? imgFile.filterGrayscale : 0;
        const sepia = activeSubTab === 'convert' ? imgFile.filterSepia : 0;
        const invert = activeSubTab === 'convert' ? imgFile.filterInvert : 0;
        const blur = activeSubTab === 'convert' ? imgFile.filterBlur : 0;
        const brightness = activeSubTab === 'convert' ? imgFile.filterBrightness : 100;
        
        const contrastBoost = 100 + imgFile.enhanceAmount * 0.35;
        const saturateBoost = 100 + imgFile.enhanceAmount * 0.45;

        const filterString = `
          grayscale(${grayscale}%)
          sepia(${sepia}%)
          invert(${invert}%)
          blur(${blur}px)
          brightness(${brightness}%)
          contrast(${contrastBoost}%)
          saturate(${saturateBoost}%)
        `.trim().replace(/\s+/g, ' ');
        ctx.filter = filterString;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, -targetWidth / 2, -targetHeight / 2, targetWidth, targetHeight);
        ctx.restore();

        // Apply pixel sharp convolution
        if (imgFile.sharpnessAmount > 0) {
          applyConvolutionSharpen(canvas, imgFile.sharpnessAmount);
        }

        // Watermark
        if (activeSubTab === 'convert' && imgFile.watermarkText.trim() !== '') {
          ctx.save();
          ctx.font = `bold ${imgFile.watermarkSize}px Outfit, sans-serif`;
          ctx.fillStyle = imgFile.watermarkColor === 'white' 
            ? `rgba(255, 255, 255, ${imgFile.watermarkOpacity})` 
            : `rgba(0, 0, 0, ${imgFile.watermarkOpacity})`;
          
          ctx.strokeStyle = imgFile.watermarkColor === 'white'
            ? `rgba(0, 0, 0, ${imgFile.watermarkOpacity * 0.5})`
            : `rgba(255, 255, 255, ${imgFile.watermarkOpacity * 0.5})`;
          ctx.lineWidth = Math.max(1, Math.floor(imgFile.watermarkSize / 10));

          const margin = 20;
          let x = canvas.width / 2;
          let y = canvas.height / 2;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          if (imgFile.watermarkPosition === 'top-left') {
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            x = margin;
            y = margin;
          } else if (imgFile.watermarkPosition === 'top-right') {
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            x = canvas.width - margin;
            y = margin;
          } else if (imgFile.watermarkPosition === 'bottom-left') {
            ctx.textAlign = 'left';
            ctx.textBaseline = 'bottom';
            x = margin;
            y = canvas.height - margin;
          } else if (imgFile.watermarkPosition === 'bottom-right') {
            ctx.textAlign = 'right';
            ctx.textBaseline = 'bottom';
            x = canvas.width - margin;
            y = canvas.height - margin;
          }

          ctx.strokeText(imgFile.watermarkText, x, y);
          ctx.fillText(imgFile.watermarkText, x, y);
          ctx.restore();
        }

        let mimeType = 'image/png';
        let fileFormat = imgFile.format;
        const isLosslessJpg = fileFormat === 'jpg_lossless' || fileFormat === 'jpeg_lossless';
        
        if (fileFormat === 'original') {
          const ext = imgFile.file.name.split('.').pop()?.toLowerCase() || 'png';
          fileFormat = (ext === 'jpg' || ext === 'jpeg') ? 'jpeg' : ext;
        }
        
        if (fileFormat === 'jpg' || fileFormat === 'jpeg' || isLosslessJpg) {
          mimeType = 'image/jpeg';
        } else if (fileFormat === 'webp') {
          mimeType = 'image/webp';
        } else if (fileFormat === 'bmp') {
          mimeType = 'image/bmp';
        }

        setFiles(prev => prev.map(f => f.id === imgFile.id ? { ...f, progress: 70 } : f));

        const finalQuality = isLosslessJpg 
          ? 1.0 
          : (activeSubTab === 'convert' ? imgFile.quality / 100 : 1.0);

        canvas.toBlob((blob) => {
          if (blob) {
            resolve({
              ...imgFile,
              status: 'done',
              progress: 100,
              outputSize: blob.size,
              outputBlob: blob
            });
          } else {
            resolve({ ...imgFile, status: 'error' });
          }
        }, mimeType, finalQuality);
      };
      
      img.onerror = () => resolve({ ...imgFile, status: 'error' });
      img.src = imgFile.previewUrl;
    });
  };

  const handleConvertSingle = async (id: string) => {
    const fileToProc = files.find(f => f.id === id);
    if (!fileToProc) return;

    const result = await processImage(fileToProc);
    setFiles(prev => prev.map(f => f.id === id ? result : f));

    if (result.outputBlob) {
      downloadBlob(result.outputBlob, result.file.name, result.format);
    }
  };

  const handleConvertAll = async () => {
    if (files.length === 0) return;
    setIsProcessingAll(true);
    setGlobalProgress(0);

    for (let i = 0; i < files.length; i++) {
      const fileToProc = files[i];
      const result = await processImage(fileToProc);
      
      setFiles(prev => prev.map(f => f.id === fileToProc.id ? result : f));
      setGlobalProgress(Math.round(((i + 1) / files.length) * 100));

      if (result.outputBlob) {
        downloadBlob(result.outputBlob, result.file.name, result.format);
        await new Promise(resolve => setTimeout(resolve, 300));
      }
    }

    setIsProcessingAll(false);
  };

  const downloadBlob = (blob: Blob, originalName: string, format: string) => {
    const baseName = originalName.substring(0, originalName.lastIndexOf('.')) || originalName;
    let finalExt = format;
    if (format === 'original') {
      finalExt = originalName.split('.').pop()?.toLowerCase() || 'png';
    } else if (format === 'jpg_lossless') {
      finalExt = 'jpg';
    } else if (format === 'jpeg_lossless') {
      finalExt = 'jpeg';
    } else if (format === 'png_compressed') {
      finalExt = 'png';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}_converted.${finalExt}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const formatSize = (bytes?: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const changeSubTab = (tab: 'convert' | 'decompress') => {
    setActiveSubTab(tab);
    setFiles(prev => prev.map(f => ({
      ...f,
      status: 'idle',
      format: tab === 'convert' ? globalFormat : globalDecompressFormat
    })));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
      
      {/* Tabs list */}
      <div className="tabs-header" style={{ marginBottom: '10px' }}>
        <button 
          className={`tab-btn ${activeSubTab === 'convert' ? 'active' : ''}`}
          onClick={() => changeSubTab('convert')}
        >
          Image Compressor & Enhancer
        </button>
        <button 
          className={`tab-btn ${activeSubTab === 'decompress' ? 'active' : ''}`}
          onClick={() => changeSubTab('decompress')}
        >
          Image Decompresser & Upscaler
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '30px', alignItems: 'start' }}>
        
        {/* LEFT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* File Queue */}
          <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Files Queue ({files.length})
              </h3>
              {files.length > 0 && (
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                  onClick={() => setFiles([])}
                >
                  Clear
                </button>
              )}
            </div>

            <button 
              type="button" 
              className="btn btn-secondary" 
              onClick={() => fileInputRef.current?.click()}
              style={{ width: '100%' }}
            >
              Add Images
            </button>
            <input 
              ref={fileInputRef}
              type="file" 
              multiple 
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '200px', overflowY: 'auto' }}>
              {files.map(f => (
                <div 
                  key={f.id} 
                  onClick={() => setSelectedFileId(f.id)}
                  className="file-card"
                  style={{ 
                    flexDirection: 'row', 
                    alignItems: 'center', 
                    cursor: 'pointer',
                    padding: '8px 12px',
                    borderColor: selectedFileId === f.id ? 'var(--text-primary)' : 'var(--border-color)',
                    backgroundColor: selectedFileId === f.id ? 'var(--bg-card-hover)' : 'var(--bg-card)',
                    margin: 0
                  }}
                >
                  <div style={{ width: '36px', height: '36px', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <img src={f.previewUrl} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                  </div>
                  <div style={{ flexGrow: 1, minWidth: 0, paddingLeft: '10px' }}>
                    <p className="file-name" style={{ fontSize: '0.8rem', margin: 0 }}>{f.file.name}</p>
                    <p className="file-size" style={{ fontSize: '0.7rem', margin: 0, color: 'var(--text-secondary)' }}>
                      {formatSize(f.file.size)} → <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{f.format.toUpperCase()}</span>
                    </p>
                  </div>
                  <button 
                    className="file-remove-btn" 
                    onClick={(e) => removeFile(f.id, e)}
                    style={{ position: 'static', width: '20px', height: '20px', fontSize: '0.9rem' }}
                  >
                    ×
                  </button>
                </div>
              ))}
              {files.length === 0 && (
                <p style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)', padding: '20px 0' }}>
                  Queue is empty
                </p>
              )}
            </div>
          </div>

          {/* Operation Configuration Panel */}
          {files.length > 0 && (
            <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <h3 style={{ fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Configuration Settings
              </h3>

              {activeSubTab === 'convert' ? (
                <>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Compression Mode</label>
                    <div style={{ display: 'flex', border: '1px solid var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
                      <button
                        type="button"
                        className="tab-btn"
                        style={{
                          flexGrow: 1,
                          borderBottom: 'none',
                          backgroundColor: imgCompressMode === 'manual' ? 'var(--text-primary)' : 'transparent',
                          color: imgCompressMode === 'manual' ? 'var(--bg-primary)' : 'var(--text-primary)',
                          padding: '8px 12px',
                          fontWeight: 600,
                          fontSize: '0.8rem'
                        }}
                        onClick={() => setImgCompressMode('manual')}
                      >
                        Quality & Size
                      </button>
                      <button
                        type="button"
                        className="tab-btn"
                        style={{
                          flexGrow: 1,
                          borderBottom: 'none',
                          backgroundColor: imgCompressMode === 'target' ? 'var(--text-primary)' : 'transparent',
                          color: imgCompressMode === 'target' ? 'var(--bg-primary)' : 'var(--text-primary)',
                          padding: '8px 12px',
                          fontWeight: 600,
                          fontSize: '0.8rem'
                        }}
                        onClick={() => setImgCompressMode('target')}
                      >
                        Target KB Size
                      </button>
                    </div>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Output Format</label>
                    <select 
                      className="select-input" 
                      value={globalFormat}
                      onChange={(e) => applyGlobalFormat(e.target.value)}
                    >
                      <option value="original">Original Format (Same as Source)</option>
                      <option value="png">PNG (Lossless)</option>
                      <option value="png_compressed">PNG (Compressed - Fast Web)</option>
                      <option value="jpg_lossless">JPG (Lossless - 100% Quality)</option>
                      <option value="jpeg_lossless">JPEG (Lossless - 100% Quality)</option>
                      <option value="jpg">JPG (Compressed)</option>
                      <option value="jpeg">JPEG (Compressed)</option>
                      <option value="webp">WEBP (Modern/Web)</option>
                      <option value="bmp">BMP (Lossless / Raw)</option>
                    </select>
                  </div>

                  {imgCompressMode === 'manual' ? (
                    <div className="form-group" style={{ margin: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <label className="form-label" style={{ fontSize: '0.75rem', margin: 0 }}>Global Quality</label>
                        <span className="slider-val" style={{ fontSize: '0.75rem' }}>{globalQuality}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="5" 
                        max="100" 
                        className="range-slider" 
                        value={globalQuality} 
                        onChange={(e) => applyGlobalQuality(parseInt(e.target.value))}
                      />
                    </div>
                  ) : (
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.75rem' }}>Target File Size</label>
                      <select 
                        className="select-input"
                        value={imgSizePreset}
                        onChange={(e) => setImgSizePreset(e.target.value)}
                        style={{ marginBottom: '10px' }}
                      >
                        <option value="50">Under 50 KB</option>
                        <option value="100">Under 100 KB</option>
                        <option value="200">Under 200 KB</option>
                        <option value="300">Under 300 KB</option>
                        <option value="custom">Custom Size...</option>
                      </select>
                      {imgSizePreset === 'custom' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="number"
                            className="input-text"
                            placeholder="Target size"
                            value={customImgSize}
                            style={{ flexGrow: 1 }}
                            onChange={(e) => setCustomImgSize(Math.max(10, parseInt(e.target.value) || 0))}
                          />
                          <span style={{ fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }}>KB</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Image Enhancer Global Controls */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                    <h4 style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                      Global Enhancer
                    </h4>
                    
                    <div className="form-group" style={{ margin: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <label className="form-label" style={{ fontSize: '0.7rem', margin: 0 }}>Auto Contrast & Saturation</label>
                        <span className="slider-val" style={{ fontSize: '0.7rem' }}>{globalEnhance}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" 
                        max="100" 
                        className="range-slider" 
                        value={globalEnhance} 
                        onChange={(e) => applyGlobalEnhancer(parseInt(e.target.value))}
                      />
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <label className="form-label" style={{ fontSize: '0.7rem', margin: 0 }}>Edge Sharpness (Kernel)</label>
                        <span className="slider-val" style={{ fontSize: '0.7rem' }}>{globalSharpness}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" 
                        max="100" 
                        className="range-slider" 
                        value={globalSharpness} 
                        onChange={(e) => applyGlobalSharpness(parseInt(e.target.value))}
                      />
                    </div>
                  </div>

                  <div className="form-group" style={{ margin: 0, borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Global Watermark</label>
                    <input 
                      type="text" 
                      className="input-text" 
                      placeholder="e.g. DC DRAFT" 
                      value={globalWatermark}
                      onChange={(e) => applyGlobalWatermark(e.target.value)}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Decompress Format</label>
                    <select 
                      className="select-input" 
                      value={globalDecompressFormat}
                      onChange={(e) => applyGlobalFormat(e.target.value)}
                    >
                      <option value="png">Lossless PNG</option>
                      <option value="jpg">Lossless JPG (100% Quality)</option>
                      <option value="jpeg">Lossless JPEG (100% Quality)</option>
                      <option value="webp">Lossless WEBP</option>
                      <option value="bmp">Lossless BMP (Raw)</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Upscale Factor</label>
                    <select 
                      className="select-input" 
                      value={globalUpscale}
                      onChange={(e) => applyGlobalUpscale(e.target.value as any)}
                      style={{ marginBottom: '10px' }}
                    >
                      <option value="1">1x (Original Size Lossless)</option>
                      <option value="2">2x (Double Resolution)</option>
                      <option value="4">4x (Ultra Resolution)</option>
                      <option value="custom">Custom upscale width...</option>
                    </select>

                    {globalUpscale === 'custom' && selectedFile && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="number"
                            className="input-text"
                            placeholder="Target Width"
                            style={{ flexGrow: 1 }}
                            min={selectedFile.originalWidth}
                            value={selectedFile.customUpscaleWidth}
                            onChange={(e) => {
                              const val = Math.max(selectedFile.originalWidth, parseInt(e.target.value) || selectedFile.originalWidth);
                              updateSelectedFile(f => ({ ...f, customUpscaleWidth: val }));
                            }}
                          />
                          <span style={{ fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }}>px</span>
                        </div>
                        <p style={{ fontSize: '0.7rem', color: 'var(--warning)', margin: 0 }}>
                          Enforced minimum width: {selectedFile.originalWidth} px (upscaling only, no downscaling).
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}

              <button 
                type="button" 
                className="btn btn-primary" 
                onClick={handleConvertAll}
                disabled={isProcessingAll || files.length === 0}
                style={{ width: '100%', marginTop: '10px' }}
              >
                {isProcessingAll ? `Processing (${globalProgress}%)` : `Download All Individually (${files.length})`}
              </button>
            </div>
          )}

        </div>

        {/* RIGHT COLUMN */}
        <div style={{ minWidth: 0 }}>
          {selectedFile ? (
            <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
              
              {/* Title Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ fontSize: '1.05rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {selectedFile.file.name}
                  </h2>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Original: {selectedFile.originalWidth}×{selectedFile.originalHeight} px • {formatSize(selectedFile.file.size)}
                  </p>
                </div>
                
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  style={{ padding: '8px 16px', fontSize: '0.8rem' }}
                  onClick={() => handleConvertSingle(selectedFile.id)}
                  disabled={selectedFile.status === 'processing'}
                >
                  <Download size={14} /> Process & Download
                </button>
              </div>

              {/* View Box Grid */}
              <div className="split-preview" style={{ gap: '16px' }}>
                <div className="preview-box" style={{ minHeight: '180px' }}>
                  <img src={selectedFile.previewUrl} alt="" style={{ maxHeight: '140px' }} />
                  <p style={{ fontSize: '0.75rem', marginTop: '8px' }}>Source image</p>
                </div>

                <div className="preview-box" style={{ minHeight: '180px', position: 'relative' }}>
                  {selectedFile.status === 'idle' && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: 'var(--text-muted)' }}>
                      <Layers size={28} />
                      <p style={{ fontSize: '0.75rem', marginTop: '8px' }}>Press download to render preview</p>
                    </div>
                  )}
                  {selectedFile.status === 'processing' && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <RefreshCw className="animate-spin" size={28} />
                      <p style={{ fontSize: '0.75rem', marginTop: '8px', color: 'var(--text-secondary)' }}>Rendering...</p>
                    </div>
                  )}
                  {selectedFile.status === 'done' && selectedFile.outputBlob && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                      <img 
                        src={URL.createObjectURL(selectedFile.outputBlob)} 
                        alt="" 
                        style={{ maxHeight: '120px' }}
                      />
                      <p style={{ fontSize: '0.75rem', color: 'var(--success)', marginTop: '8px', fontWeight: 500 }}>
                        Size: {formatSize(selectedFile.outputSize)} ({Math.round((selectedFile.outputSize || 0) / selectedFile.file.size * 100)}%)
                      </p>
                    </div>
                  )}
                  {selectedFile.status === 'error' && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: 'var(--error)' }}>
                      <ShieldAlert size={28} />
                      <p style={{ fontSize: '0.75rem', marginTop: '8px' }}>Rendering error</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Modifiers panel */}
              {activeSubTab === 'convert' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  
                  {imgCompressMode === 'manual' ? (
                    <>
                      {/* Resizer */}
                      <div>
                        <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>
                          Dimensions Setup
                        </h4>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '12px', alignItems: 'end' }}>
                          <div className="form-group" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.7rem' }}>Width (px)</label>
                            <input 
                              type="number" 
                              className="input-text"
                              value={selectedFile.width}
                              onChange={(e) => {
                                const w = parseInt(e.target.value) || 0;
                                updateSelectedFile(f => ({ ...f, width: w, height: Math.round(w / f.aspectRatio), status: 'idle' }));
                              }}
                            />
                          </div>
                          <div className="form-group" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.7rem' }}>Height (px)</label>
                            <input 
                              type="number" 
                              className="input-text"
                              value={selectedFile.height}
                              onChange={(e) => {
                                const h = parseInt(e.target.value) || 0;
                                updateSelectedFile(f => ({ ...f, height: h, width: Math.round(h * f.aspectRatio), status: 'idle' }));
                              }}
                            />
                          </div>
                          <button 
                            type="button" 
                            className="btn btn-secondary" 
                            style={{ height: '40px', padding: '0 16px', fontSize: '0.8rem' }}
                            onClick={() => updateSelectedFile(f => ({ ...f, width: f.originalWidth, height: f.originalHeight, status: 'idle' }))}
                          >
                            Reset
                          </button>
                        </div>
                      </div>

                      {/* Rotator */}
                      <div>
                        <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>
                          Rotation & Flip
                        </h4>
                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <div style={{ display: 'flex', border: '1px solid var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
                            {[0, 90, 180, 270].map(deg => (
                              <button
                                key={deg}
                                type="button"
                                style={{
                                  backgroundColor: selectedFile.rotation === deg ? 'var(--text-primary)' : 'transparent',
                                  color: selectedFile.rotation === deg ? 'var(--bg-primary)' : 'var(--text-primary)',
                                  border: 'none',
                                  padding: '6px 12px',
                                  cursor: 'pointer',
                                  fontFamily: 'var(--font-mono)',
                                  fontSize: '0.75rem',
                                  fontWeight: 600
                                }}
                                onClick={() => updateSelectedFile(f => ({ ...f, rotation: deg, status: 'idle' }))}
                              >
                                {deg}°
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            className={`btn ${selectedFile.flipH ? 'btn-primary' : 'btn-secondary'}`}
                            style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                            onClick={() => updateSelectedFile(f => ({ ...f, flipH: !f.flipH, status: 'idle' }))}
                          >
                            Flip H
                          </button>
                          <button
                            type="button"
                            className={`btn ${selectedFile.flipV ? 'btn-primary' : 'btn-secondary'}`}
                            style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                            onClick={() => updateSelectedFile(f => ({ ...f, flipV: !f.flipV, status: 'idle' }))}
                          >
                            Flip V
                          </button>
                        </div>
                      </div>

                      {/* Enhancer & Sharpness individual controls */}
                      <div>
                        <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>
                          Image Enhancements & Sharpness
                        </h4>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                              <label className="form-label" style={{ fontSize: '0.7rem', margin: 0 }}>Color Contrast & Saturation</label>
                              <span className="slider-val" style={{ fontSize: '0.7rem' }}>{selectedFile.enhanceAmount}%</span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="100" 
                              className="range-slider"
                              value={selectedFile.enhanceAmount}
                              onChange={(e) => updateSelectedFile(f => ({ ...f, enhanceAmount: parseInt(e.target.value), status: 'idle' }))}
                            />
                          </div>

                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                              <label className="form-label" style={{ fontSize: '0.7rem', margin: 0 }}>Edge Sharpness (Convolution)</label>
                              <span className="slider-val" style={{ fontSize: '0.7rem' }}>{selectedFile.sharpnessAmount}%</span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="100" 
                              className="range-slider"
                              value={selectedFile.sharpnessAmount}
                              onChange={(e) => updateSelectedFile(f => ({ ...f, sharpnessAmount: parseInt(e.target.value), status: 'idle' }))}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Watermark */}
                      <div>
                        <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>
                          Watermark Details
                        </h4>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '12px' }}>
                          <div className="form-group" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.7rem' }}>Text</label>
                            <input 
                              type="text" 
                              className="input-text"
                              value={selectedFile.watermarkText}
                              onChange={(e) => updateSelectedFile(f => ({ ...f, watermarkText: e.target.value, status: 'idle' }))}
                            />
                          </div>
                          <div className="form-group" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.7rem' }}>Color</label>
                            <select 
                              className="select-input"
                              value={selectedFile.watermarkColor}
                              onChange={(e) => updateSelectedFile(f => ({ ...f, watermarkColor: e.target.value, status: 'idle' }))}
                            >
                              <option value="white">White</option>
                              <option value="black">Black</option>
                            </select>
                          </div>
                          <div className="form-group" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.7rem' }}>Position</label>
                            <select 
                              className="select-input"
                              value={selectedFile.watermarkPosition}
                              onChange={(e) => updateSelectedFile(f => ({ ...f, watermarkPosition: e.target.value, status: 'idle' }))}
                            >
                              <option value="center">Center</option>
                              <option value="top-left">Top-L</option>
                              <option value="top-right">Top-R</option>
                              <option value="bottom-left">Bottom-L</option>
                              <option value="bottom-right">Bottom-R</option>
                            </select>
                          </div>
                          <div className="form-group" style={{ margin: 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                              <label className="form-label" style={{ fontSize: '0.7rem', margin: 0 }}>Opacity</label>
                              <span className="slider-val" style={{ fontSize: '0.7rem' }}>{Math.round(selectedFile.watermarkOpacity * 100)}%</span>
                            </div>
                            <input 
                              type="range" 
                              min="10" 
                              max="90" 
                              step="5"
                              className="range-slider"
                              value={selectedFile.watermarkOpacity * 100}
                              onChange={(e) => {
                                const o = parseFloat(e.target.value) / 100;
                                updateSelectedFile(f => ({ ...f, watermarkOpacity: o, status: 'idle' }));
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Filters */}
                      <div>
                        <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>
                          Filters
                        </h4>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                              <label className="form-label" style={{ fontSize: '0.7rem', margin: 0 }}>Grayscale</label>
                              <span className="slider-val" style={{ fontSize: '0.7rem' }}>{selectedFile.filterGrayscale}%</span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="100" 
                              className="range-slider"
                              value={selectedFile.filterGrayscale}
                              onChange={(e) => updateSelectedFile(f => ({ ...f, filterGrayscale: parseInt(e.target.value), status: 'idle' }))}
                            />
                          </div>
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                              <label className="form-label" style={{ fontSize: '0.7rem', margin: 0 }}>Sepia</label>
                              <span className="slider-val" style={{ fontSize: '0.7rem' }}>{selectedFile.filterSepia}%</span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="100" 
                              className="range-slider"
                              value={selectedFile.filterSepia}
                              onChange={(e) => updateSelectedFile(f => ({ ...f, filterSepia: parseInt(e.target.value), status: 'idle' }))}
                            />
                          </div>
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                              <label className="form-label" style={{ fontSize: '0.7rem', margin: 0 }}>Invert</label>
                              <span className="slider-val" style={{ fontSize: '0.7rem' }}>{selectedFile.filterInvert}%</span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="100" 
                              className="range-slider"
                              value={selectedFile.filterInvert}
                              onChange={(e) => updateSelectedFile(f => ({ ...f, filterInvert: parseInt(e.target.value), status: 'idle' }))}
                            />
                          </div>
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                              <label className="form-label" style={{ fontSize: '0.7rem', margin: 0 }}>Brightness</label>
                              <span className="slider-val" style={{ fontSize: '0.7rem' }}>{selectedFile.filterBrightness}%</span>
                            </div>
                            <input 
                              type="range" 
                              min="50" 
                              max="200" 
                              className="range-slider"
                              value={selectedFile.filterBrightness}
                              onChange={(e) => updateSelectedFile(f => ({ ...f, filterBrightness: parseInt(e.target.value), status: 'idle' }))}
                            />
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.8rem', padding: '10px 0' }}>
                      <Sparkles size={14} style={{ color: 'var(--text-primary)' }} />
                      <span>Targeting compression size budget:</span>
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {imgSizePreset === 'custom' ? customImgSize : parseInt(imgSizePreset)} KB
                      </strong>
                    </div>
                  )}

                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Upscale Mode Config
                  </h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                    <Sparkles size={14} style={{ color: 'var(--text-primary)' }} />
                    {selectedFile.upscaleFactor === 'custom' ? (
                      <span>Custom upscaling width set to: <strong style={{ color: 'var(--text-primary)' }}>{selectedFile.customUpscaleWidth} px</strong></span>
                    ) : (
                      <span>Upscaling factor will render the canvas to: <strong style={{ color: 'var(--text-primary)' }}>{selectedFile.originalWidth * parseInt(selectedFile.upscaleFactor)}×{selectedFile.originalHeight * parseInt(selectedFile.upscaleFactor)} px</strong></span>
                    )}
                  </div>
                  
                  {selectedFile.upscaleFactor === 'custom' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input
                          type="number"
                          className="input-text"
                          style={{ maxWidth: '180px' }}
                          min={selectedFile.originalWidth}
                          value={selectedFile.customUpscaleWidth}
                          onChange={(e) => {
                            const val = Math.max(selectedFile.originalWidth, parseInt(e.target.value) || selectedFile.originalWidth);
                            updateSelectedFile(f => ({ ...f, customUpscaleWidth: val }));
                          }}
                        />
                        <span style={{ fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }}>px</span>
                      </div>
                      <p style={{ fontSize: '0.7rem', color: 'var(--warning)', margin: 0 }}>
                        Enforced minimum width: {selectedFile.originalWidth} px.
                      </p>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', border: '1px solid var(--border-color)', borderRadius: '4px', overflow: 'hidden', width: 'fit-content' }}>
                      {['1', '2', '4'].map(factor => (
                        <button
                          key={factor}
                          type="button"
                          style={{
                            backgroundColor: selectedFile.upscaleFactor === factor ? 'var(--text-primary)' : 'transparent',
                            color: selectedFile.upscaleFactor === factor ? 'var(--bg-primary)' : 'var(--text-primary)',
                            border: 'none',
                            padding: '6px 12px',
                            cursor: 'pointer',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.75rem',
                            fontWeight: 600
                          }}
                          onClick={() => updateSelectedFile(f => ({ ...f, upscaleFactor: factor as any, status: 'idle' }))}
                        >
                          {factor}x
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>
          ) : (
            <div className="card" style={{ padding: '60px 40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <ImageIcon size={48} style={{ margin: '0 auto 20px', opacity: 0.3 }} />
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '8px' }}>
                No image selected
              </h3>
              <p style={{ fontSize: '0.85rem' }}>
                Import files via the Dashboard or click "Add Images" to start editing.
              </p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
