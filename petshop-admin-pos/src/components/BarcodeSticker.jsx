import React, { useRef, useState } from 'react';
import Barcode from 'react-barcode';
import { Printer, Info } from 'lucide-react';

export default function BarcodeSticker({ productTitle, price, barcode }) {
  const barcodeContainerRef = useRef(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const [showDriverGuide, setShowDriverGuide] = useState(false);

  const cleanBarcode = barcode ? String(barcode).trim() : '';
  const safeTitle = productTitle ? String(productTitle).trim() : 'NOM DU PRODUIT';
  const numericPrice = parseFloat(price || 0);
  const formattedPrice = numericPrice > 0 ? numericPrice.toFixed(2) : (price ? String(price) : '0.00');

  /**
   * Converts the rendered Barcode SVG or Canvas to a high-resolution PNG Data URL
   */
  const getBarcodeDataUrl = () => {
    return new Promise((resolve) => {
      if (!barcodeContainerRef.current) {
        return resolve('');
      }

      const canvasEl = barcodeContainerRef.current.querySelector('canvas');
      if (canvasEl) {
        return resolve(canvasEl.toDataURL('image/png'));
      }

      const svgEl = barcodeContainerRef.current.querySelector('svg');
      if (!svgEl) {
        return resolve('');
      }

      try {
        const serializer = new XMLSerializer();
        const svgStr = serializer.serializeToString(svgEl);
        const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const blobUrl = URL.createObjectURL(svgBlob);

        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = 3; // High DPI for thermal printer crispness
          const width = (svgEl.getBoundingClientRect().width || 180) * scale;
          const height = (svgEl.getBoundingClientRect().height || 45) * scale;
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          URL.revokeObjectURL(blobUrl);
          resolve(canvas.toDataURL('image/png'));
        };

        img.onerror = () => {
          URL.revokeObjectURL(blobUrl);
          // Fallback: direct SVG Data URI
          resolve(`data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgStr)))}`);
        };

        img.src = blobUrl;
      } catch (err) {
        console.error('Erreur conversion SVG:', err);
        resolve('');
      }
    });
  };

  /**
   * Dedicated Print Handler using isolated temporary iframe
   * Enforces exact 65mm × 30mm Landscape thermal printing (1 label = 1 page)
   */
  const handlePrint = async () => {
    if (!cleanBarcode) {
      alert('Aucun code-barres valide à imprimer.');
      return;
    }

    setIsPrinting(true);

    try {
      // 1. Generate clean Data URL from barcode graphic
      const barcodeDataUrl = await getBarcodeDataUrl();

      // 2. Create isolated hidden iframe
      const printFrame = document.createElement('iframe');
      printFrame.style.position = 'fixed';
      printFrame.style.right = '0';
      printFrame.style.bottom = '0';
      printFrame.style.width = '0';
      printFrame.style.height = '0';
      printFrame.style.border = '0';
      printFrame.setAttribute('title', 'StickerPrintDocument');

      document.body.appendChild(printFrame);

      const printDocument = printFrame.contentDocument || printFrame.contentWindow?.document;
      if (!printDocument) {
        throw new Error("Impossible d'accéder au document d'impression.");
      }

      // 3. Write exact 65mm × 30mm document with empty title
      printDocument.open();
      printDocument.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="UTF-8" />
            <title></title>
            <style>
              @page {
                size: 65mm 30mm;
                margin: 0;
              }

              * {
                box-sizing: border-box;
              }

              html,
              body {
                width: 65mm !important;
                height: 30mm !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: hidden !important;
                background: white !important;
                color: black !important;
                font-family: Arial, Helvetica, sans-serif;
              }

              .print-sticker {
                box-sizing: border-box !important;
                width: 65mm !important;
                height: 30mm !important;
                min-width: 65mm !important;
                min-height: 30mm !important;
                max-width: 65mm !important;
                max-height: 30mm !important;
                margin: 0 !important;
                padding: 1.5mm 3mm !important;
                overflow: hidden !important;

                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: center !important;

                break-inside: avoid !important;
                page-break-inside: avoid !important;
                page-break-before: avoid !important;
                page-break-after: avoid !important;
              }

              .product-name {
                margin: 0 0 1mm;
                font-size: 8pt;
                line-height: 3.5mm;
                text-align: center;
                max-width: 60mm;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                font-weight: bold;
              }

              .barcode {
                display: block;
                width: 48mm;
                height: 12mm;
                margin: 0 auto;
                object-fit: fill;
              }

              .barcode-number {
                margin: 0.5mm 0 0;
                font-size: 7pt;
                line-height: 3mm;
                text-align: center;
                font-weight: 600;
                letter-spacing: 0.5px;
              }

              .product-price {
                margin: 1mm 0 0;
                font-size: 10pt;
                line-height: 4mm;
                font-weight: bold;
                text-align: center;
              }
            </style>
          </head>

          <body>
            <div class="print-sticker">
              <div class="product-name">${safeTitle}</div>
              <img class="barcode" id="barcodeImg" src="${barcodeDataUrl}" alt="" />
              <div class="barcode-number">${cleanBarcode}</div>
              <div class="product-price">${formattedPrice} DH</div>
            </div>
          </body>
        </html>
      `);
      printDocument.close();

      // 4. Safely trigger print once the barcode image is loaded
      const triggerPrint = () => {
        setTimeout(() => {
          try {
            printFrame.contentWindow?.focus();
            printFrame.contentWindow?.print();
          } catch (err) {
            console.error("Erreur lors de l'impression:", err);
          } finally {
            setIsPrinting(false);
            if (printFrame.contentWindow) {
              printFrame.contentWindow.onafterprint = () => {
                if (printFrame.parentNode) {
                  document.body.removeChild(printFrame);
                }
              };
            }
            setTimeout(() => {
              if (printFrame.parentNode) {
                document.body.removeChild(printFrame);
              }
            }, 60000);
          }
        }, 150);
      };

      const barcodeImg = printDocument.getElementById('barcodeImg');
      if (barcodeImg && !barcodeImg.complete) {
        barcodeImg.onload = triggerPrint;
        barcodeImg.onerror = triggerPrint;
      } else {
        triggerPrint();
      }
    } catch (err) {
      console.error('Erreur handlePrint:', err);
      setIsPrinting(false);
    }
  };

  return (
    <div className="flex flex-col items-center p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
      
      {/* Screen Preview of the Physical 65mm × 30mm Sticker */}
      <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col items-center">
        <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 mb-2">
          Aperçu Réel • 65mm × 30mm (1 Étiquette Physique)
        </span>

        {/* Landscape Sticker Frame (65mm x 30mm proportion) */}
        <div 
          style={{ width: '260px', height: '120px' }}
          className="bg-white text-black p-2.5 rounded-xl border-2 border-dashed border-slate-300 shadow-sm flex flex-col items-center justify-center text-center select-none"
        >
          {/* Product Name */}
          <h4 className="font-bold text-[11px] uppercase tracking-tight line-clamp-1 w-full text-black mb-1">
            {safeTitle}
          </h4>

          {/* Barcode Graphic */}
          <div ref={barcodeContainerRef} className="w-full flex items-center justify-center overflow-hidden">
            {cleanBarcode ? (
              <Barcode 
                value={cleanBarcode} 
                format="CODE128"
                width={1.5} 
                height={36} 
                displayValue={false}
                margin={0}
                background="transparent"
              />
            ) : (
              <div className="text-xs text-slate-400 py-2 font-semibold">Aucun code-barres</div>
            )}
          </div>

          {/* Barcode Number */}
          {cleanBarcode && (
            <div className="text-[9px] font-mono font-bold text-black tracking-wider mt-0.5">
              {cleanBarcode}
            </div>
          )}

          {/* Product Price */}
          <div className="font-extrabold text-xs text-black tracking-tight mt-1">
            {formattedPrice} DH
          </div>
        </div>
      </div>

      {/* Print Action & Driver Guide */}
      <div className="w-full flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={handlePrint}
          disabled={!cleanBarcode || isPrinting}
          className="w-full py-3 px-5 bg-slate-900 hover:bg-black disabled:bg-slate-300 dark:bg-purple-600 dark:hover:bg-purple-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-md disabled:cursor-not-allowed"
        >
          <Printer className="w-4 h-4" />
          <span>{isPrinting ? 'Génération...' : "🖨️ Imprimer L'Étiquette (65mm × 30mm)"}</span>
        </button>

        {/* Configuration Guide Button */}
        <button
          type="button"
          onClick={() => setShowDriverGuide(!showDriverGuide)}
          className="text-[11px] font-semibold text-slate-500 hover:text-purple-600 dark:hover:text-purple-400 flex items-center gap-1 transition cursor-pointer"
        >
          <Info className="w-3.5 h-3.5" />
          <span>{showDriverGuide ? 'Masquer le guide' : 'Guide réglage Windows & Pilote WD8230 (65×30mm)'}</span>
        </button>

        {showDriverGuide && (
          <div className="w-full p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl text-[11px] text-amber-950 dark:text-amber-200 space-y-2 animate-in fade-in duration-150 text-left">
            <p className="font-bold text-xs">⚙️ Réglages pour l'imprimante WD8230 (65mm × 30mm) :</p>
            
            <div className="space-y-1">
              <p className="font-semibold text-amber-900 dark:text-amber-300">1. Boîte d'impression Chrome / Edge :</p>
              <ul className="list-disc pl-4 space-y-0.5 font-medium">
                <li><strong>Destination :</strong> 4 inch Barcode WD8230</li>
                <li><strong>Format du papier :</strong> <u>Sticker 65x30</u> (ou 65mm × 30mm)</li>
                <li><strong>Marges :</strong> <u>Aucune (None)</u></li>
                <li><strong>En-têtes et pieds de page :</strong> <u>DÉCOCHÉ (Off)</u></li>
                <li><strong>Échelle :</strong> 100%</li>
              </ul>
            </div>

            <div className="space-y-1 pt-1 border-t border-amber-200 dark:border-amber-800">
              <p className="font-semibold text-amber-900 dark:text-amber-300">2. Configuration du pilote d'étiquettes dans Windows :</p>
              <ol className="list-decimal pl-4 space-y-0.5 font-medium">
                <li>Ouvrez <strong>Panneau de configuration</strong> &gt; <strong>Périphériques et imprimantes</strong>.</li>
                <li>Clic droit sur <strong>4 inch Barcode WD8230</strong> &gt; <strong>Options d'impression</strong>.</li>
                <li>Sous l'onglet <strong>Page Setup / Stock</strong>, créez ou sélectionnez <code>Sticker 65x30</code> (Largeur: 65.0 mm, Hauteur: 30.0 mm).</li>
                <li>Type de capteur : <strong>Labels with gaps (Étiquettes avec intervalle)</strong>.</li>
              </ol>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
