// Unified Stisla v3 Meridian Alert, Confirm & Toast System
// Theme-aware (Light & Dark) replacement for native window.alert / window.confirm and legacy inline toasts.

const ICONS = {
    success: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    danger: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    warning: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    info: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
};

const DEFAULT_TITLES = {
    success: 'Berhasil',
    danger: 'Terjadi Kesalahan',
    warning: 'Peringatan',
    info: 'Informasi',
};

function ensureDialogStyles() {
    if (document.getElementById('selinggo-dialog-styles')) return;
    const style = document.createElement('style');
    style.id = 'selinggo-dialog-styles';
    style.textContent = `
        .selinggo-toast-region {
            position: fixed;
            top: 1rem;
            right: 1rem;
            z-index: 10050;
            display: flex;
            flex-direction: column;
            gap: 0.625rem;
            max-width: min(24rem, calc(100vw - 2rem));
            width: 100%;
            pointer-events: none;
        }
        .selinggo-toast-item {
            pointer-events: auto;
            display: flex;
            align-items: flex-start;
            gap: 0.75rem;
            padding: 0.875rem 1rem;
            border-radius: var(--radius-lg, 0.75rem);
            background-color: var(--color-surface, #ffffff);
            color: var(--color-foreground, #1e293b);
            border: 1px solid var(--color-border, #e2e8f0);
            border-inline-start-width: 4px;
            box-shadow: var(--shadow-lg, 0 12px 32px rgba(0, 0, 0, 0.22));
            font-family: var(--font-sans, Inter, system-ui, sans-serif);
            font-size: 0.875rem;
            line-height: 1.45;
            opacity: 0;
            transform: translateY(-8px) scale(0.98);
            transition: opacity 0.18s ease, transform 0.18s ease;
        }
        .selinggo-toast-item.is-visible {
            opacity: 1;
            transform: translateY(0) scale(1);
        }
        .selinggo-toast-item--success { border-inline-start-color: var(--color-success, #16a34a); }
        .selinggo-toast-item--danger  { border-inline-start-color: var(--color-danger, #dc2626); }
        .selinggo-toast-item--warning { border-inline-start-color: var(--color-warning, #d97706); }
        .selinggo-toast-item--info    { border-inline-start-color: var(--color-info, #0284c7); }

        .selinggo-dialog-icon {
            width: 2rem;
            height: 2rem;
            border-radius: 9999px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }
        .selinggo-dialog-icon--sm {
            width: 1.75rem;
            height: 1.75rem;
        }
        .selinggo-dialog-icon--success {
            background: color-mix(in oklch, var(--color-success, #16a34a) 15%, transparent);
            color: var(--color-success, #16a34a);
        }
        .selinggo-dialog-icon--danger {
            background: color-mix(in oklch, var(--color-danger, #dc2626) 15%, transparent);
            color: var(--color-danger, #dc2626);
        }
        .selinggo-dialog-icon--warning {
            background: color-mix(in oklch, var(--color-warning, #d97706) 15%, transparent);
            color: var(--color-warning, #d97706);
        }
        .selinggo-dialog-icon--info,
        .selinggo-dialog-icon--primary {
            background: color-mix(in oklch, var(--color-primary, #2563eb) 15%, transparent);
            color: var(--color-primary, #2563eb);
        }

        .selinggo-toast-msg {
            flex: 1 1 auto;
            min-width: 0;
            white-space: pre-line;
            word-break: break-word;
            padding-top: 0.1rem;
        }
        .selinggo-toast-close {
            background: transparent;
            border: 0;
            color: var(--color-muted-foreground, #64748b);
            cursor: pointer;
            font-size: 1.15rem;
            line-height: 1;
            padding: 0.1rem 0.25rem;
            border-radius: 0.375rem;
            flex-shrink: 0;
        }
        .selinggo-toast-close:hover {
            color: var(--color-foreground, #1e293b);
            background-color: var(--color-surface-2, #f1f5f9);
        }

        .selinggo-dialog-backdrop {
            position: fixed;
            inset: 0;
            z-index: 10060;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 1rem;
            background-color: rgba(0, 0, 0, 0.58);
            backdrop-filter: blur(5px);
            -webkit-backdrop-filter: blur(5px);
        }
        .selinggo-dialog-card {
            width: 100%;
            max-width: 27rem;
            max-height: 90dvh;
            display: flex;
            flex-direction: column;
            background-color: var(--color-surface, #ffffff);
            color: var(--color-foreground, #1e293b);
            border: 1px solid var(--color-border, #e2e8f0);
            border-radius: var(--radius-xl, 1rem);
            box-shadow: var(--shadow-xl, 0 20px 44px -12px rgba(0, 0, 0, 0.38));
            overflow: hidden;
            font-family: var(--font-sans, Inter, system-ui, sans-serif);
        }
        .selinggo-dialog-header {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            padding: 1.125rem 1.25rem 0.75rem;
        }
        .selinggo-dialog-title {
            margin: 0;
            font-size: 1rem;
            font-weight: 600;
            color: var(--color-foreground, #1e293b);
            line-height: 1.35;
        }
        .selinggo-dialog-body {
            padding: 0 1.25rem 1.125rem;
            overflow-y: auto;
            font-size: 0.875rem;
            line-height: 1.55;
            color: var(--color-muted-foreground, #475569);
            white-space: pre-line;
            word-break: break-word;
        }
        .selinggo-dialog-footer {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 0.5rem;
            padding: 0.875rem 1.25rem;
            border-top: 1px solid var(--color-border, #e2e8f0);
            background-color: var(--color-surface-2, #f8fafc);
        }
        .selinggo-dialog-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 2.35rem;
            padding: 0.45rem 1rem;
            border-radius: var(--radius-md, 0.5rem);
            font-size: 0.875rem;
            font-weight: 500;
            cursor: pointer;
            border: 1px solid transparent;
            transition: opacity 0.15s ease, background-color 0.15s ease;
        }
        .selinggo-dialog-btn:hover { opacity: 0.92; }
        .selinggo-dialog-btn--neutral {
            background-color: transparent;
            color: var(--color-foreground, #1e293b);
            border-color: var(--color-border-strong, #cbd5e1);
        }
        .selinggo-dialog-btn--primary {
            background-color: var(--color-primary, #2563eb);
            color: var(--color-primary-foreground, #ffffff);
        }
        .selinggo-dialog-btn--danger {
            background-color: var(--color-danger, #dc2626);
            color: var(--color-danger-foreground, #ffffff);
        }
    `;
    document.head.appendChild(style);
}

function normalizeVariant(variant, message = '') {
    if (variant === 'error') return 'danger';
    if (variant === 'success' || variant === 'danger' || variant === 'warning' || variant === 'info' || variant === 'primary') {
        return variant;
    }
    const text = String(message || '').trim();
    if (/^(✅|✓)/.test(text) || /berhasil/i.test(text)) return 'success';
    if (/^(❌|✖)/.test(text) || /(gagal|error|salah|tidak valid|ditolak)/i.test(text)) return 'danger';
    if (/^(⚠️|⚠)/.test(text) || /(peringatan|perhatian|maksimal|belum)/i.test(text)) return 'warning';
    return 'info';
}

function cleanMessagePrefix(message) {
    return String(message ?? '').replace(/^\s*(?:✅|❌|⚠️|⚠|✓|🔔|🎉)\s*/u, '').trim();
}

function getToastRegion() {
    let region = document.getElementById('selinggo-toast-region');
    if (!region) {
        region = document.createElement('div');
        region.id = 'selinggo-toast-region';
        region.className = 'selinggo-toast-region';
        region.setAttribute('aria-live', 'polite');
        document.body.appendChild(region);
    }
    return region;
}

/**
 * Displays a non-blocking Stisla toast notification matching light/dark mode.
 */
export function showToast(message, variant = 'info', duration = 3500) {
    ensureDialogStyles();
    const resolvedVariant = normalizeVariant(variant, message);
    const cleanText = cleanMessagePrefix(message);
    const region = getToastRegion();

    const toast = document.createElement('div');
    toast.className = `selinggo-toast-item selinggo-toast-item--${resolvedVariant}`;
    toast.setAttribute('role', resolvedVariant === 'danger' ? 'alert' : 'status');

    const iconWrap = document.createElement('span');
    iconWrap.className = `selinggo-dialog-icon selinggo-dialog-icon--sm selinggo-dialog-icon--${resolvedVariant}`;
    iconWrap.innerHTML = ICONS[resolvedVariant] || ICONS.info;

    const msgEl = document.createElement('div');
    msgEl.className = 'selinggo-toast-msg';
    msgEl.textContent = cleanText || String(message ?? '');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'selinggo-toast-close';
    closeBtn.setAttribute('aria-label', 'Tutup notifikasi');
    closeBtn.innerHTML = '&times;';

    toast.appendChild(iconWrap);
    toast.appendChild(msgEl);
    toast.appendChild(closeBtn);
    region.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('is-visible'));

    const dismiss = () => {
        toast.classList.remove('is-visible');
        setTimeout(() => toast.remove(), 200);
    };

    const timer = duration > 0 ? setTimeout(dismiss, duration) : null;
    closeBtn.addEventListener('click', () => {
        if (timer) clearTimeout(timer);
        dismiss();
    });
}

function openDialog({ title, message, variant, confirmText, cancelText, isConfirm }) {
    ensureDialogStyles();
    const resolvedVariant = normalizeVariant(variant, message);
    const resolvedTitle = title || (isConfirm ? 'Konfirmasi' : (DEFAULT_TITLES[resolvedVariant] || 'Informasi'));
    const cleanText = cleanMessagePrefix(message);
    const iconKey = ICONS[resolvedVariant] ? resolvedVariant : 'info';

    return new Promise((resolve) => {
        const backdrop = document.createElement('div');
        backdrop.className = 'selinggo-dialog-backdrop';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');

        const card = document.createElement('div');
        card.className = 'selinggo-dialog-card';

        const header = document.createElement('div');
        header.className = 'selinggo-dialog-header';

        const iconWrap = document.createElement('span');
        iconWrap.className = `selinggo-dialog-icon selinggo-dialog-icon--${resolvedVariant}`;
        iconWrap.innerHTML = ICONS[iconKey];

        const titleEl = document.createElement('h3');
        titleEl.className = 'selinggo-dialog-title';
        titleEl.textContent = resolvedTitle;

        header.appendChild(iconWrap);
        header.appendChild(titleEl);

        const body = document.createElement('div');
        body.className = 'selinggo-dialog-body';
        body.textContent = cleanText || String(message ?? '');

        const footer = document.createElement('div');
        footer.className = 'selinggo-dialog-footer';

        let cancelBtn = null;
        if (isConfirm) {
            cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'selinggo-dialog-btn selinggo-dialog-btn--neutral';
            cancelBtn.textContent = cancelText || 'Batal';
            footer.appendChild(cancelBtn);
        }

        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        const btnVariantClass = resolvedVariant === 'danger' ? 'selinggo-dialog-btn--danger' : 'selinggo-dialog-btn--primary';
        confirmBtn.className = `selinggo-dialog-btn ${btnVariantClass}`;
        confirmBtn.textContent = confirmText || (isConfirm ? 'Ya, Lanjutkan' : 'Mengerti');
        footer.appendChild(confirmBtn);

        card.appendChild(header);
        card.appendChild(body);
        card.appendChild(footer);
        backdrop.appendChild(card);
        document.body.appendChild(backdrop);

        let settled = false;
        const finish = (result) => {
            if (settled) return;
            settled = true;
            document.removeEventListener('keydown', onKeyDown);
            backdrop.remove();
            resolve(result);
        };

        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                finish(isConfirm ? false : undefined);
            }
        };

        document.addEventListener('keydown', onKeyDown);
        confirmBtn.addEventListener('click', () => finish(isConfirm ? true : undefined));
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => finish(false));
        }
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) finish(isConfirm ? false : undefined);
        });

        requestAnimationFrame(() => confirmBtn.focus());
    });
}

/**
 * Displays a Stisla modal alert dialog replacing native window.alert().
 */
export function showAlert(message, options = {}) {
    return openDialog({ ...options, message, isConfirm: false });
}

/**
 * Displays a Stisla modal confirmation dialog replacing native window.confirm().
 */
export function showConfirm(message, options = {}) {
    return openDialog({ ...options, message, isConfirm: true });
}
