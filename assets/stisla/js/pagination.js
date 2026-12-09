// Shared Client-Side Stisla v3 Pagination Helper
// Reused across Pelanggan, Tagihan, and Pengeluaran without changing backend APIs.

export const DEFAULT_PAGE_SIZE = 20;

/**
 * Slices an array for the requested 1-based page and page size.
 * Automatically clamps out-of-range pages when filters shrink the dataset.
 * @param {Array} items
 * @param {number} page
 * @param {number|string} pageSize Numeric page size or 'all'
 */
export function paginateArray(items, page = 1, pageSize = DEFAULT_PAGE_SIZE) {
    const safeItems = Array.isArray(items) ? items : [];
    const totalItems = safeItems.length;
    const isAll = pageSize === 'all' || Number(pageSize) <= 0;
    const numericSize = isAll ? Math.max(1, totalItems) : (Number(pageSize) || DEFAULT_PAGE_SIZE);

    const totalPages = totalItems === 0 ? 1 : Math.max(1, Math.ceil(totalItems / numericSize));
    const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const startIdx = isAll ? 0 : (currentPage - 1) * numericSize;
    const endIdx = isAll ? totalItems : Math.min(startIdx + numericSize, totalItems);

    return {
        slice: safeItems.slice(startIdx, endIdx),
        currentPage,
        totalPages,
        totalItems,
        startItem: totalItems === 0 ? 0 : startIdx + 1,
        endItem: endIdx,
        pageSize: isAll ? 'all' : numericSize,
    };
}

function buildPageNumbers(currentPage, totalPages) {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }

    const pages = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    if (start > 2) pages.push('...');
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push('...');
    pages.push(totalPages);

    return pages;
}

/**
 * Appends a Stisla v3 .pagination bar + per-page selector to the target container.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof paginateArray>} meta
 * @param {{ onPageChange: (page: number) => void, onPageSizeChange: (size: number|string) => void, itemLabel?: string }} options
 */
export function renderPaginationBar(container, meta, options) {
    if (!container || !meta || meta.totalItems === 0) return;

    const { onPageChange, onPageSizeChange, itemLabel = 'data' } = options || {};
    const bar = document.createElement('div');
    bar.className = 'selinggo-pagination-bar';

    const infoSide = document.createElement('div');
    infoSide.className = 'selinggo-pagination-info';

    const rangeText = document.createElement('span');
    rangeText.className = 'text-xs text-muted-foreground selinggo-num';
    rangeText.textContent = `Menampilkan ${meta.startItem}–${meta.endItem} dari ${meta.totalItems} ${itemLabel}`;

    const sizeWrap = document.createElement('label');
    sizeWrap.className = 'selinggo-pagination-size';
    sizeWrap.innerHTML = `<span class="text-xs text-muted-foreground">Per halaman</span>`;

    const sizeSelect = document.createElement('select');
    sizeSelect.className = 'select select--sm selinggo-pagination-select';
    sizeSelect.setAttribute('aria-label', 'Jumlah baris per halaman');
    [
        { value: '20', label: '20' },
        { value: '50', label: '50' },
        { value: '100', label: '100' },
        { value: 'all', label: 'Semua' },
    ].forEach((opt) => {
        const optionEl = document.createElement('option');
        optionEl.value = opt.value;
        optionEl.textContent = opt.label;
        if (String(meta.pageSize) === opt.value) optionEl.selected = true;
        sizeSelect.appendChild(optionEl);
    });

    sizeSelect.addEventListener('change', (e) => {
        const val = e.target.value === 'all' ? 'all' : Number(e.target.value);
        if (typeof onPageSizeChange === 'function') onPageSizeChange(val);
    });

    sizeWrap.appendChild(sizeSelect);
    infoSide.appendChild(rangeText);
    infoSide.appendChild(sizeWrap);
    bar.appendChild(infoSide);

    if (meta.totalPages > 1) {
        const nav = document.createElement('nav');
        nav.setAttribute('aria-label', 'Navigasi halaman');

        const ul = document.createElement('ul');
        ul.className = 'pagination pagination--sm';

        const createButton = (label, targetPage, { disabled = false, active = false, ariaLabel = '' } = {}) => {
            const li = document.createElement('li');
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pagination__button';
            btn.textContent = label;
            if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);
            if (disabled) {
                btn.disabled = true;
                btn.setAttribute('aria-disabled', 'true');
            }
            if (active) {
                btn.setAttribute('aria-current', 'page');
                btn.setAttribute('data-state', 'active');
            }
            if (!disabled && !active) {
                btn.addEventListener('click', () => {
                    if (typeof onPageChange === 'function') onPageChange(targetPage);
                });
            }
            li.appendChild(btn);
            return li;
        };

        ul.appendChild(createButton('‹', meta.currentPage - 1, {
            disabled: meta.currentPage <= 1,
            ariaLabel: 'Halaman sebelumnya',
        }));

        buildPageNumbers(meta.currentPage, meta.totalPages).forEach((entry) => {
            if (entry === '...') {
                const li = document.createElement('li');
                li.className = 'pagination__ellipsis';
                li.setAttribute('aria-hidden', 'true');
                li.textContent = '…';
                ul.appendChild(li);
            } else {
                ul.appendChild(createButton(String(entry), entry, {
                    active: entry === meta.currentPage,
                    ariaLabel: `Halaman ${entry}`,
                }));
            }
        });

        ul.appendChild(createButton('›', meta.currentPage + 1, {
            disabled: meta.currentPage >= meta.totalPages,
            ariaLabel: 'Halaman berikutnya',
        }));

        nav.appendChild(ul);
        bar.appendChild(nav);
    }

    container.appendChild(bar);
}
