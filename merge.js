let pdfFiles = [];
let pdfData = [];

const uploadSection = document.querySelector('.upload-section');
const fileInput = document.getElementById('fileInput');

uploadSection.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadSection.classList.add('dragover');
});

uploadSection.addEventListener('dragleave', () => {
    uploadSection.classList.remove('dragover');
});

uploadSection.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadSection.classList.remove('dragover');
    const files = Array.from(e.dataTransfer.files).filter(file => file.type === 'application/pdf');
    handleFiles(files);
});

fileInput.addEventListener('change', (e) => {
    handleFiles(Array.from(e.target.files));
});

async function handleFiles(files) {
    showStatus('Loading PDFs...', 'info');

    for (const file of files) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdfDoc = await PDFLib.PDFDocument.load(arrayBuffer);
            const pageCount = pdfDoc.getPageCount();

            const pdfInfo = {
                name: file.name,
                file: file,
                doc: pdfDoc,
                pageCount: pageCount,
                selectedPages: []
            };

            pdfFiles.push(pdfInfo);
            pdfData.push(arrayBuffer);
        } catch (error) {
            showStatus(`Error loading ${file.name}: ${error.message}`, 'error');
        }
    }

    renderPDFList();
    updateMergeButton();
    showStatus(`${files.length} PDF(s) loaded successfully!`, 'success');
}

function renderPDFList() {
    const pdfList = document.getElementById('pdfList');
    pdfList.innerHTML = '';

    pdfFiles.forEach((pdf, index) => {
        const pdfItem = document.createElement('div');
        pdfItem.className = 'pdf-item';

        pdfItem.innerHTML = `
            <div class="pdf-header">
                <div class="pdf-name">
                    <span class="pdf-icon">📋</span>
                    ${pdf.name} (${pdf.pageCount} pages)
                </div>
                <button class="remove-btn" onclick="removePDF(${index})">Remove</button>
            </div>
            <div class="page-selection">
                ${Array.from({length: pdf.pageCount}, (_, i) => `
                    <label class="page-checkbox">
                        <input type="checkbox" onchange="togglePage(${index}, ${i + 1})">
                        Page ${i + 1}
                    </label>
                `).join('')}
            </div>
        `;

        pdfList.appendChild(pdfItem);
    });
}

function togglePage(pdfIndex, pageNumber) {
    const pdf = pdfFiles[pdfIndex];
    const pageIndex = pdf.selectedPages.indexOf(pageNumber);

    if (pageIndex === -1) {
        pdf.selectedPages.push(pageNumber);
    } else {
        pdf.selectedPages.splice(pageIndex, 1);
    }

    updateMergeButton();
}

function removePDF(index) {
    pdfFiles.splice(index, 1);
    pdfData.splice(index, 1);
    renderPDFList();
    updateMergeButton();

    if (pdfFiles.length === 0) {
        showStatus('', '');
    }
}

function selectAllPages() {
    pdfFiles.forEach((pdf) => {
        pdf.selectedPages = Array.from({ length: pdf.pageCount }, (_, i) => i + 1);
    });
    renderPDFList();
    updateMergeButton();
}

function deselectAllPages() {
    pdfFiles.forEach(pdf => {
        pdf.selectedPages = [];
    });
    renderPDFList();
    updateMergeButton();
}

function clearAllFiles() {
    pdfFiles = [];
    pdfData = [];
    renderPDFList();
    updateMergeButton();
    showStatus('', '');
    fileInput.value = '';
}

function updateMergeButton() {
    const mergeBtn = document.getElementById('mergeBtn');
    const hasSelectedPages = pdfFiles.some(pdf => pdf.selectedPages.length > 0);
    mergeBtn.disabled = !hasSelectedPages;
}

async function mergePDFs() {
    const selectedPages = pdfFiles.filter(pdf => pdf.selectedPages.length > 0);

    if (selectedPages.length === 0) {
        showStatus('Please select at least one page to merge.', 'error');
        return;
    }

    try {
        showStatus('Merging PDFs...', 'info');
        showProgress(true);

        const mergedPdf = await PDFLib.PDFDocument.create();
        let processedPages = 0;
        let totalPages = selectedPages.reduce((sum, pdf) => sum + pdf.selectedPages.length, 0);

        for (const pdf of selectedPages) {
            const sortedPages = [...pdf.selectedPages].sort((a, b) => a - b);

            for (const pageNum of sortedPages) {
                const [copiedPage] = await mergedPdf.copyPages(pdf.doc, [pageNum - 1]);
                mergedPdf.addPage(copiedPage);

                processedPages++;
                updateProgress((processedPages / totalPages) * 100);
            }
        }

        const pdfBytes = await mergedPdf.save();
        downloadPDF(pdfBytes, 'merged_document.pdf');

        showProgress(false);
        showStatus(`Successfully merged ${totalPages} pages from ${selectedPages.length} PDF(s)!`, 'success');
    } catch (error) {
        showProgress(false);
        showStatus(`Error merging PDFs: ${error.message}`, 'error');
    }
}

function downloadPDF(pdfBytes, filename) {
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    URL.revokeObjectURL(url);
}

function showProgress(show) {
    const progress = document.getElementById('progress');
    progress.style.display = show ? 'block' : 'none';
    if (!show) {
        updateProgress(0);
    }
}

function updateProgress(percentage) {
    const progressBar = document.getElementById('progressBar');
    progressBar.style.width = percentage + '%';
}

function showStatus(message, type) {
    const status = document.getElementById('status');
    status.textContent = message;
    status.className = `status ${type}`;
    status.style.display = message ? 'block' : 'none';
}
