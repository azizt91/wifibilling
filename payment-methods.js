// payment-methods.js - Payment Methods Management (CRUD)
import { supabase } from './supabase-client.js';
import { requireRole, initLogout } from './auth.js';

export default class PaymentMethodsManager {
    constructor() {
        this.currentMethod = null; // For edit mode
        this.appSettingsId = null;
        this.init();
    }

    init() {
        initLogout('desktop-logout-btn');
        this.initializeEventListeners();
        this.loadQrisSettings();
        this.loadPaymentMethods(); // Load immediately on page load
    }

    initializeEventListeners() {
        // Back button from list view - go to app-settings.html
        document.getElementById('payment-methods-back-btn')?.addEventListener('click', () => {
            window.location.href = 'app-settings.html';
        });

        // Back button from form view - go back to list view
        document.getElementById('payment-form-back-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.hideFormView();
        });
        document.getElementById('desktop-payment-form-back-btn')?.addEventListener('click', () => {
            this.hideFormView();
        });

        // Add new payment method
        document.getElementById('add-payment-btn')?.addEventListener('click', () => {
            this.showAddForm();
        });
        document.getElementById('desktop-add-payment-btn')?.addEventListener('click', () => {
            this.showAddForm();
        });

        // Save button
        document.getElementById('pm-save-btn')?.addEventListener('click', () => {
            this.savePaymentMethod();
        });

        // Cancel button
        document.getElementById('pm-cancel-btn')?.addEventListener('click', () => {
            this.hideFormView();
        });

        // Delete button
        document.getElementById('pm-delete-btn')?.addEventListener('click', () => {
            this.deletePaymentMethod();
        });

        // QRIS Toggle
        document.getElementById('show-qris-input')?.addEventListener('change', (e) => {
            this.toggleQris(e.target.checked);
        });

        // QRIS Upload
        document.getElementById('qris-upload')?.addEventListener('change', (e) => {
            this.handleQrisUpload(e);
        });

        // Listen for settings loaded from apply-settings.js (sync)
        window.addEventListener('settings-loaded', (e) => {
            const settings = e.detail;
            if (settings) {
                if (settings.id) this.appSettingsId = settings.id;
                this.renderQrisPreview(settings.qris_image_url, settings.show_qris);
            }
        });
    }

    // ===============================================
    // View Management
    // ===============================================
    // View management for separate page
    showPaymentMethodsView() {
        document.getElementById('payment-methods-view')?.classList.remove('hidden');
        document.getElementById('payment-method-form-view')?.classList.add('hidden');
        // Toggle headers
        document.getElementById('payment-methods-header')?.classList.remove('hidden');
        document.getElementById('payment-form-header')?.classList.add('hidden');
    }

    hidePaymentMethodsView() {
        // Not needed on separate page - just navigate
        window.location.href = 'app-settings.html';
    }

    showAddForm() {
        // Reset form
        this.resetForm();
        
        // Set title to "Tambah"
        const titleMobile = document.getElementById('payment-form-title');
        const titleDesktop = document.getElementById('desktop-payment-form-title');
        if (titleMobile) titleMobile.textContent = 'Tambah Bank Baru';
        if (titleDesktop) titleDesktop.textContent = 'Tambah Bank Baru';
        
        // Hide delete button (add mode)
        document.getElementById('pm-delete-btn')?.classList.add('hidden');
        
        // Hide list view, show form view
        document.getElementById('payment-methods-view')?.classList.add('hidden');
        document.getElementById('payment-method-form-view')?.classList.remove('hidden');
        // Toggle headers
        document.getElementById('payment-methods-header')?.classList.add('hidden');
        document.getElementById('payment-form-header')?.classList.remove('hidden');
    }

    showEditForm(method) {
        // Store current method for editing
        this.currentMethod = method;
        
        // Populate form
        document.getElementById('pm-id').value = method.id;
        document.getElementById('pm-bank-name').value = method.bank_name;
        document.getElementById('pm-account-number').value = method.account_number;
        document.getElementById('pm-account-holder').value = method.account_holder;
        document.getElementById('pm-sort-order').value = method.sort_order || '';
        document.getElementById('pm-is-active').checked = method.is_active;
        
        // Set title to "Edit"
        const titleMobile = document.getElementById('payment-form-title');
        const titleDesktop = document.getElementById('desktop-payment-form-title');
        if (titleMobile) titleMobile.textContent = 'Edit Rekening Bank';
        if (titleDesktop) titleDesktop.textContent = 'Edit Rekening Bank';
        
        // Show delete button (edit mode)
        document.getElementById('pm-delete-btn')?.classList.remove('hidden');
        
        // Hide list view, show form view
        document.getElementById('payment-methods-view').classList.add('hidden');
        document.getElementById('payment-method-form-view').classList.remove('hidden');
        // Toggle headers
        document.getElementById('payment-methods-header')?.classList.add('hidden');
        document.getElementById('payment-form-header')?.classList.remove('hidden');
    }

    hideFormView() {
        // Hide form, show list
        document.getElementById('payment-method-form-view').classList.add('hidden');
        document.getElementById('payment-methods-view').classList.remove('hidden');
        // Toggle headers
        document.getElementById('payment-methods-header')?.classList.remove('hidden');
        document.getElementById('payment-form-header')?.classList.add('hidden');
        
        // Reset form
        this.resetForm();
    }

    resetForm() {
        document.getElementById('pm-id').value = '';
        document.getElementById('pm-bank-name').value = '';
        document.getElementById('pm-account-number').value = '';
        document.getElementById('pm-account-holder').value = '';
        document.getElementById('pm-sort-order').value = '';
        document.getElementById('pm-is-active').checked = true;
        this.currentMethod = null;
    }

    // ===============================================
    // CRUD Operations
    // ===============================================
    async loadPaymentMethods() {
        const container = document.getElementById('payment-methods-list');
        if (container) {
            container.innerHTML = Array(2).fill(0).map(() => `
                <div class="col-span-12 sm:col-span-6">
                    <div class="card card--stat"><div class="card__body">
                        <div class="selinggo-skeleton" style="width: 50%; height: 1.25rem;"></div>
                        <div class="selinggo-skeleton" style="width: 75%; height: 1.5rem;"></div>
                        <div class="selinggo-skeleton" style="width: 40%; height: 0.875rem;"></div>
                    </div></div>
                </div>
            `).join('');
        }
        try {
            // Fetch all payment methods (including inactive for admin)
            const { data, error } = await supabase
                .from('payment_methods')
                .select('*')
                .order('sort_order', { ascending: true });

            if (error) throw error;

            // Render list
            this.renderPaymentMethodsList(data || []);
        } catch (error) {
            console.error('Error loading payment methods:', error);
            this.showToast('Gagal memuat data payment methods', 'error');
        }
    }

    renderPaymentMethodsList(methods) {
        const container = document.getElementById('payment-methods-list');

        if (methods.length === 0) {
            container.innerHTML = `
                <div class="col-span-12">
                    <div class="selinggo-empty">
                        <span class="icon-box icon-box--neutral icon-box--lg">
                            <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="currentColor" d="M2 12c0-3.771 0-5.657 1.172-6.828S6.229 4 10 4h4c3.771 0 5.657 0 6.828 1.172S22 8.229 22 12s0 5.657-1.172 6.828S17.771 20 14 20h-4c-3.771 0-5.657 0-6.828-1.172S2 15.771 2 12" opacity=".5"/><path fill="currentColor" d="M2 10h20V8.5H2zm4 6.75a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75"/></svg>
                        </span>
                        <h3 class="selinggo-empty__title">Belum ada metode pembayaran</h3>
                        <p class="selinggo-empty__desc">Klik "Tambah Bank Baru" untuk menambahkan rekening atau e-wallet.</p>
                    </div>
                </div>
            `;
            return;
        }

        container.innerHTML = methods.map((method) => `
            <div class="col-span-12 sm:col-span-6">
                <div class="card card--stat card--clickable" onclick="window.paymentMethodsManager.showEditForm(${JSON.stringify(method).replace(/"/g, '&quot;')})">
                    <div class="card__body">
                        <div class="flex items-center justify-between gap-2">
                            <span class="icon-box ${method.is_active ? 'icon-box--primary' : 'icon-box--neutral'} icon-box--lg">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="currentColor" d="M2 12c0-3.771 0-5.657 1.172-6.828S6.229 4 10 4h4c3.771 0 5.657 0 6.828 1.172S22 8.229 22 12s0 5.657-1.172 6.828S17.771 20 14 20h-4c-3.771 0-5.657 0-6.828-1.172S2 15.771 2 12" opacity=".5"/><path fill="currentColor" d="M2 10h20V8.5H2zm4 6.75a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75"/></svg>
                            </span>
                            <span class="badge badge--soft ${method.is_active ? 'badge--success' : 'badge--neutral'}">${method.is_active ? 'Aktif' : 'Nonaktif'}</span>
                        </div>
                        <div class="stat">
                            <div class="text-base font-semibold">${method.bank_name}</div>
                            <div class="text-lg font-bold selinggo-num">${method.account_number}</div>
                            <div class="text-xs text-muted-foreground">a.n. ${method.account_holder}</div>
                        </div>
                        <div class="stat-card-footer">
                            <span>Urutan: ${method.sort_order || '-'}</span>
                            <span class="stat-card-footer__link">Edit →</span>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    async savePaymentMethod() {
        try {
            // Validate inputs
            const bankName = document.getElementById('pm-bank-name').value.trim();
            const accountNumber = document.getElementById('pm-account-number').value.trim();
            const accountHolder = document.getElementById('pm-account-holder').value.trim();
            const sortOrder = parseInt(document.getElementById('pm-sort-order').value) || 0;
            const isActive = document.getElementById('pm-is-active').checked;
            const methodId = document.getElementById('pm-id').value;

            if (!bankName || !accountNumber || !accountHolder) {
                this.showToast('Mohon lengkapi semua field yang diperlukan', 'error');
                return;
            }

            // Show loading
            const saveBtn = document.getElementById('pm-save-btn');
            const originalText = saveBtn.textContent;
            saveBtn.textContent = 'MENYIMPAN...';
            saveBtn.disabled = true;

            const paymentData = {
                bank_name: bankName,
                account_number: accountNumber,
                account_holder: accountHolder,
                sort_order: sortOrder,
                is_active: isActive,
                updated_at: new Date().toISOString()
            };

            let result;
            if (methodId) {
                // Update existing
                result = await supabase
                    .from('payment_methods')
                    .update(paymentData)
                    .eq('id', methodId);
            } else {
                // Insert new
                result = await supabase
                    .from('payment_methods')
                    .insert([paymentData]);
            }

            if (result.error) throw result.error;

            this.showToast(`✅ Payment method berhasil ${methodId ? 'diupdate' : 'ditambahkan'}!`, 'success');
            
            // Back to list and reload
            this.hideFormView();
            await this.loadPaymentMethods();

        } catch (error) {
            console.error('Error saving payment method:', error);
            this.showToast('❌ Gagal menyimpan: ' + error.message, 'error');
        } finally {
            // Reset button
            const saveBtn = document.getElementById('pm-save-btn');
            saveBtn.textContent = 'SIMPAN';
            saveBtn.disabled = false;
        }
    }

    async deletePaymentMethod() {
        if (!this.currentMethod) return;

        const confirmDelete = confirm(
            `Hapus ${this.currentMethod.bank_name}?\n\n` +
            `Nomor: ${this.currentMethod.account_number}\n` +
            `Pemilik: ${this.currentMethod.account_holder}\n\n` +
            `Data akan dihapus permanen!`
        );

        if (!confirmDelete) return;

        try {
            // Show loading
            const deleteBtn = document.getElementById('pm-delete-btn');
            const originalText = deleteBtn.textContent;
            deleteBtn.textContent = 'MENGHAPUS...';
            deleteBtn.disabled = true;

            const { error } = await supabase
                .from('payment_methods')
                .delete()
                .eq('id', this.currentMethod.id);

            if (error) throw error;

            this.showToast('✅ Payment method berhasil dihapus!', 'success');
            
            // Back to list and reload
            this.hideFormView();
            await this.loadPaymentMethods();

        } catch (error) {
            console.error('Error deleting payment method:', error);
            this.showToast('❌ Gagal menghapus: ' + error.message, 'error');
            
            // Reset button
            const deleteBtn = document.getElementById('pm-delete-btn');
            deleteBtn.textContent = 'HAPUS BANK';
            deleteBtn.disabled = false;
        }
    }

    // ===============================================
    // QRIS Management
    // ===============================================
    renderQrisPreview(imageUrl, showQris) {
        const defaultQris = 'assets/qris-placeholder.svg';
        const isOldQris = !imageUrl || imageUrl === 'assets/qris.jpeg';
        const previewEl = document.getElementById('qris-preview');
        if (previewEl) {
            previewEl.src = isOldQris ? defaultQris : imageUrl;
        }

        const showInput = document.getElementById('show-qris-input');
        if (showInput && showQris !== undefined) {
            showInput.checked = showQris !== false;
        }
    }

    async loadQrisSettings() {
        // 1. Coba muat dari localStorage terlebih dahulu (instant zero-flicker)
        try {
            const cached = JSON.parse(localStorage.getItem('app_settings') || '{}');
            if (cached && (cached.qris_image_url || cached.show_qris !== undefined)) {
                if (cached.id) this.appSettingsId = cached.id;
                this.renderQrisPreview(cached.qris_image_url, cached.show_qris);
            }
        } catch (e) {}

        // 2. Ambil data terbaru dari Supabase
        try {
            const { data, error } = await supabase
                .from('app_settings')
                .select('id, qris_image_url, show_qris')
                .limit(1)
                .maybeSingle();

            if (error) {
                console.error('[PaymentMethods] Error loading QRIS settings:', error);
                return;
            }

            if (data) {
                this.appSettingsId = data.id;
                this.renderQrisPreview(data.qris_image_url, data.show_qris);

                // Sinkronkan ke cache localStorage
                try {
                    const local = JSON.parse(localStorage.getItem('app_settings') || '{}');
                    local.id = data.id;
                    local.qris_image_url = data.qris_image_url;
                    local.show_qris = data.show_qris;
                    localStorage.setItem('app_settings', JSON.stringify(local));
                } catch (e) {}
            }
        } catch (e) {
            console.error('[PaymentMethods] Failed to load QRIS settings:', e);
        }
    }

    async toggleQris(enabled) {
        try {
            const updatePayload = {
                show_qris: enabled,
                updated_at: new Date().toISOString()
            };

            let res;
            if (this.appSettingsId) {
                res = await supabase
                    .from('app_settings')
                    .update(updatePayload)
                    .eq('id', this.appSettingsId);
            } else {
                res = await supabase
                    .from('app_settings')
                    .upsert([updatePayload]);
            }

            if (res.error) throw res.error;

            // Update local storage
            try {
                const local = JSON.parse(localStorage.getItem('app_settings') || '{}');
                local.show_qris = enabled;
                localStorage.setItem('app_settings', JSON.stringify(local));
            } catch (e) {}

            this.showToast(`QRIS ${enabled ? 'diaktifkan' : 'dinonaktifkan'}`, 'success');
        } catch (err) {
            console.error('Error updating QRIS toggle:', err);
            this.showToast('Gagal mengubah status QRIS', 'error');
            const showInput = document.getElementById('show-qris-input');
            if (showInput) showInput.checked = !enabled;
        }
    }

    async handleQrisUpload(event) {
        const file = event.target?.files?.[0];
        if (!file) return;

        const validTypes = ['image/png', 'image/jpeg', 'image/jpg'];
        if (!validTypes.includes(file.type)) {
            this.showToast('Format file tidak valid. Gunakan PNG atau JPG', 'error');
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            this.showToast('Ukuran file terlalu besar. Maksimal 2MB', 'error');
            return;
        }

        // Preview immediately
        const reader = new FileReader();
        reader.onload = (e) => {
            const previewEl = document.getElementById('qris-preview');
            if (previewEl) previewEl.src = e.target.result;
        };
        reader.readAsDataURL(file);

        this.showToast('Mengupload QRIS...', 'info');

        try {
            let publicUrl = null;

            // 1. Coba upload ke Supabase Storage (bucket avatars)
            try {
                const fileExt = file.name.split('.').pop();
                const fileName = `qris-${Date.now()}.${fileExt}`;
                const filePath = `qris/${fileName}`;

                const { error: uploadError } = await supabase.storage
                    .from('avatars')
                    .upload(filePath, file, {
                        cacheControl: '3600',
                        upsert: true
                    });

                if (!uploadError) {
                    const { data: urlData } = supabase.storage
                        .from('avatars')
                        .getPublicUrl(filePath);
                    if (urlData?.publicUrl) publicUrl = urlData.publicUrl;
                }
            } catch (storageErr) {
                console.warn('Storage QRIS upload warning, fallback to compressed image:', storageErr);
            }

            // 2. Fallback jika storage gagal / offline / RLS
            if (!publicUrl) {
                publicUrl = await new Promise((resolve) => {
                    const r = new FileReader();
                    r.onload = (ev) => {
                        const img = new Image();
                        img.onload = () => {
                            const canvas = document.createElement('canvas');
                            let w = img.width, h = img.height;
                            const maxDim = 600;
                            if (w > maxDim || h > maxDim) {
                                if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                                else { w = Math.round((w * maxDim) / h); h = maxDim; }
                            }
                            canvas.width = w; canvas.height = h;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, w, h);
                            resolve(canvas.toDataURL('image/jpeg', 0.85));
                        };
                        img.onerror = () => resolve(ev.target.result);
                        img.src = ev.target.result;
                    };
                    r.onerror = () => resolve(null);
                    r.readAsDataURL(file);
                });
            }

            if (!publicUrl) throw new Error('Gagal memproses gambar QRIS.');

            const updatePayload = {
                qris_image_url: publicUrl,
                updated_at: new Date().toISOString()
            };

            let res;
            if (this.appSettingsId) {
                res = await supabase
                    .from('app_settings')
                    .update(updatePayload)
                    .eq('id', this.appSettingsId);
            } else {
                res = await supabase
                    .from('app_settings')
                    .upsert([updatePayload]);
            }

            if (res.error) throw res.error;

            // Update local storage
            try {
                const local = JSON.parse(localStorage.getItem('app_settings') || '{}');
                local.qris_image_url = publicUrl;
                local.show_qris = document.getElementById('show-qris-input')?.checked !== false;
                localStorage.setItem('app_settings', JSON.stringify(local));
            } catch (e) {}

            this.showToast('QRIS berhasil diupload dan disimpan!', 'success');
        } catch (err) {
            console.error('Error uploading QRIS:', err);
            this.showToast('Gagal upload QRIS: ' + err.message, 'error');
            this.loadQrisSettings();
        }
    }

    // ===============================================
    // Helper Functions
    // ===============================================
    showToast(message, type = 'info') {
        let toast = document.getElementById('pm-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'pm-toast';
            document.body.appendChild(toast);
        }

        const variant = type === 'success' ? 'selinggo-toast--success' : type === 'error' ? 'selinggo-toast--danger' : 'selinggo-toast--info';
        toast.className = `selinggo-toast ${variant}`;
        toast.textContent = message;

        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => {
            toast.classList.add('hidden');
        }, 3000);
    }
}

// Initialize Payment Methods Manager on page load
document.addEventListener('DOMContentLoaded', async () => {
    console.log('[PaymentMethods] Initializing on payment-methods.html');
    try {
        await requireRole('ADMIN');
    } catch (e) {
        console.warn('[PaymentMethods] requireRole check error:', e);
    }
    window.paymentMethodsManager = new PaymentMethodsManager();
});
