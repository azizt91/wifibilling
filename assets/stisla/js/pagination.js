// Shared Client-Side Stisla v3 Pagination Helper
// Reused across Pelanggan, Tagihan, and Pengeluaran without changing backend APIs.

export const DEFAULT_PAGE_SIZE = 10;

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
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }

    if (currentPage <= 2) {
        const end = currentPage === 1 ? 2 : 3;
        return [...Array.from({ length: end }, (_, i) => i + 1), '...', totalPages];
    }

    if (currentPage >= totalPages - 1) {
        const start = currentPage === totalPages ? totalPages - 1 : totalPages - 2;
        return [1, '...', ...Array.from({ length: totalPages - start + 1 }, (_, i) => start + i)];
    }

    return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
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
    rangeText.innerHTML = `Menampilkan <strong class="selinggo-pagination-strong">${meta.startItem}&ndash;${meta.endItem}</strong> dari <strong class="selinggo-pagination-strong">${meta.totalItems}</strong> ${itemLabel}`;

    const sizeWrap = document.createElement('label');
    sizeWrap.className = 'selinggo-pagination-size';
    sizeWrap.innerHTML = `<span class="text-xs text-muted-foreground">Per halaman</span>`;

    const sizeSelect = document.createElement('select');
    sizeSelect.className = 'select select--sm selinggo-pagination-select';
    sizeSelect.setAttribute('aria-label', 'Jumlah baris per halaman');
    [
        { value: '10', label: '10' },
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

    if (meta.totalPages >= 1) {
        const nav = document.createElement('nav');
        nav.setAttribute('aria-label', 'Navigasi halaman');

        const ul = document.createElement('ul');
        ul.className = 'pagination pagination--sm';

        const prevChevron = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
        const nextChevron = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;

        const createButton = (htmlContent, targetPage, { disabled = false, active = false, ariaLabel = '', isNav = false } = {}) => {
            const li = document.createElement('li');
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `pagination__button ${isNav ? 'selinggo-pagination-nav' : 'selinggo-pagination-page'}`;
            btn.innerHTML = htmlContent;
            if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);
            if (disabled) {
                btn.disabled = true;
                btn.setAttribute('aria-disabled', 'true');
            }
            if (active) {
                btn.classList.add('is-active');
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

        ul.appendChild(createButton(`${prevChevron}<span>Sebelumnya</span>`, meta.currentPage - 1, {
            disabled: meta.currentPage <= 1,
            ariaLabel: 'Halaman sebelumnya',
            isNav: true,
        }));

        buildPageNumbers(meta.currentPage, meta.totalPages).forEach((entry) => {
            if (entry === '...') {
                const li = document.createElement('li');
                li.className = 'pagination__ellipsis';
                li.setAttribute('aria-hidden', 'true');
                li.textContent = '...';
                ul.appendChild(li);
            } else {
                ul.appendChild(createButton(String(entry), entry, {
                    active: entry === meta.currentPage,
                    ariaLabel: `Halaman ${entry}`,
                }));
            }
        });

        ul.appendChild(createButton(`<span>Berikutnya</span>${nextChevron}`, meta.currentPage + 1, {
            disabled: meta.currentPage >= meta.totalPages,
            ariaLabel: 'Halaman berikutnya',
            isNav: true,
        }));

        nav.appendChild(ul);
        bar.appendChild(nav);
    }

    container.appendChild(bar);
}
