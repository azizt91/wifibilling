import { supabase } from './supabase-client.js';
import { requireRole, initLogout } from './auth.js?v=6';
import { showAlert, showConfirm, showToast } from './assets/stisla/js/dialog.js';

// Extended App Settings Module with Logo, WhatsApp, PWA settings
export default class AppSettings {
    constructor() {
        this.uploadedFiles = {
            logo: null,
            favicon: null,
            icon192: null,
            icon512: null
        };
        this.rawSettings = null;
        this.currentTenantId = null;
        this.init();
    }

    async getTenantId() {
        if (this.currentTenantId) return this.currentTenantId;
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('tenant_id')
                    .eq('id', user.id)
                    .maybeSingle();
                if (profile?.tenant_id) {
                    this.currentTenantId = profile.tenant_id;
                    return this.currentTenantId;
                }
            }
        } catch (e) {
            console.warn('Error fetching tenant_id in AppSettings:', e);
        }
        return null;
    }

    async init() {
        try {
            await requireRole('ADMIN');
            initLogout('desktop-logout-btn');
        } catch (e) {
            console.warn('Auth check in AppSettings:', e);
        }
        this.initializeEventListeners();
        this.loadCurrentSettings();
    }

    initializeEventListeners() {
        // Back button - navigate to profile.html
        document.getElementById('settings-back-btn')?.addEventListener('click', () => {
            window.location.href = 'profile.html';
        });

        // Cancel buttons - navigate to profile.html
        document.getElementById('settings-cancel-btn')?.addEventListener('click', () => {
            window.location.href = 'profile.html';
        });
        document.getElementById('desktop-cancel-btn')?.addEventListener('click', () => {
            window.location.href = 'profile.html';
        });

        // Save buttons
        document.getElementById('settings-save-btn')?.addEventListener('click', () => {
            this.saveSettings();
        });
        document.getElementById('desktop-save-btn')?.addEventListener('click', () => {
            this.saveSettings();
        });

        // Logo upload
        document.getElementById('logo-upload')?.addEventListener('change', (e) => {
            this.handleImageUpload(e, 'logo', 'logo-preview');
        });

        // Favicon upload
        document.getElementById('favicon-upload')?.addEventListener('change', (e) => {
            this.handleImageUpload(e, 'favicon', 'favicon-preview');
        });

        // Icon 192 upload
        document.getElementById('icon-192-upload')?.addEventListener('change', (e) => {
            this.handleImageUpload(e, 'icon192', 'icon-192-preview');
        });

        // Icon 512 upload
        document.getElementById('icon-512-upload')?.addEventListener('change', (e) => {
            this.handleImageUpload(e, 'icon512', 'icon-512-preview');
        });

        // Color pickers sync with text inputs
        document.getElementById('theme-color-input')?.addEventListener('input', (e) => {
            document.getElementById('theme-color-text').value = e.target.value;
        });

        document.getElementById('theme-color-text')?.addEventListener('input', (e) => {
            document.getElementById('theme-color-input').value = e.target.value;
        });

        document.getElementById('bg-color-input')?.addEventListener('input', (e) => {
            document.getElementById('bg-color-text').value = e.target.value;
        });

        document.getElementById('bg-color-text')?.addEventListener('input', (e) => {
            document.getElementById('bg-color-input').value = e.target.value;
        });

        // WhatsApp Settings - Reset to Default
        document.getElementById('reset-whatsapp-templates-btn')?.addEventListener('click', () => {
            this.resetWhatsAppTemplates();
        });

        // Toggle Fonnte Token visibility
        document.getElementById('toggle-fonnte-token')?.addEventListener('click', () => {
            const input = document.getElementById('fonnte-token-input');
            input.type = input.type === 'password' ? 'text' : 'password';
        });

        // Toggle GenieACS Password visibility
        document.getElementById('toggle-genieacs-password')?.addEventListener('click', () => {
            const input = document.getElementById('genieacs-password-input');
            input.type = input.type === 'password' ? 'text' : 'password';
        });
    }

    // View management methods removed - now using separate page

    async loadCurrentSettings() {
        try {
            const tenantId = await this.getTenantId();
            let query = supabase.from('app_settings').select('*');
            if (tenantId) {
                query = query.eq('tenant_id', tenantId);
            }
            const { data, error } = await query.maybeSingle();

            if (data) {
                this.rawSettings = data;
                this.populateForm(data);
                // Also save to localStorage
                this.saveLocalSettings(data);
            } else {
                // Try localStorage fallback
                const localSettings = this.getLocalSettings();
                if (localSettings) {
                    this.rawSettings = localSettings;
                    this.populateForm(localSettings);
                } else {
                    // Load defaults
                    const def = this.getDefaultSettings();
                    this.rawSettings = def;
                    this.populateForm(def);
                }
            }
        } catch (error) {
            console.error('Error loading settings:', error);
            // Use localStorage fallback
            const localSettings = this.getLocalSettings();
            if (localSettings) {
                this.populateForm(localSettings);
            } else {
                this.populateForm(this.getDefaultSettings());
            }
        }

        // Load WhatsApp settings separately
        await this.loadWhatsAppSettings();

        // Load GenieACS settings separately
        await this.loadGenieACSSettings();

        // Load receipt footer
        await this.loadReceiptFooter();
    }

    async loadReceiptFooter() {
        try {
            const tenantId = await this.getTenantId();
            let query = supabase
                .from('whatsapp_settings')
                .select('setting_value')
                .eq('setting_key', 'receipt_footer');
            if (tenantId) query = query.eq('tenant_id', tenantId);
            const { data } = await query.maybeSingle();

            if (data && data.setting_value !== undefined && data.setting_value !== null) {
                const footerInput = document.getElementById('receipt-footer-input');
                if (footerInput) footerInput.value = data.setting_value;
                localStorage.setItem('receipt_footer', data.setting_value);
                return;
            }
        } catch (e) {
            console.warn('Error fetching receipt_footer from DB:', e);
        }

        const localFooter = localStorage.getItem('receipt_footer');
        if (localFooter) {
            const footerInput = document.getElementById('receipt-footer-input');
            if (footerInput) footerInput.value = localFooter;
        }
    }

    async saveReceiptFooter() {
        const footerInput = document.getElementById('receipt-footer-input');
        if (!footerInput) return;
        const footerVal = footerInput.value.trim();
        try {
            localStorage.setItem('receipt_footer', footerVal);
            const tenantId = await this.getTenantId();
            const payload = {
                setting_key: 'receipt_footer',
                setting_value: footerVal,
                is_enabled: true,
                updated_at: new Date().toISOString()
            };
            if (tenantId) payload.tenant_id = tenantId;

            await supabase
                .from('whatsapp_settings')
                .upsert(payload, { onConflict: tenantId ? 'tenant_id, setting_key' : 'setting_key' });
        } catch (e) {
            console.warn('Error saving receipt_footer to DB:', e);
        }
    }

    getDefaultTemplatePaymentFull() {
        return `Konfirmasi Pembayaran LUNAS

Hai Bapak/Ibu {nama_pelanggan},
ID Pelanggan: {idpl}

✅ *TAGIHAN TELAH LUNAS!*

*Detail Pembayaran:*
• Periode: *{periode}*
• Total Tagihan: *{total_tagihan}*
• Metode: {metode_pembayaran}
• Status: *LUNAS*

Terima kasih atas pembayaran Anda.

Login di:
*{app_url}*
*- Email:* {email_pelanggan}
*- Password:* password

_____________________________
*Pesan otomatis dari WiFi Billing System*`;
    }

    getDefaultTemplateInstallment() {
        return `Konfirmasi Pembayaran Cicilan

Hai Bapak/Ibu {nama_pelanggan},
ID Pelanggan: {idpl}

✅ *Pembayaran cicilan diterima!*

*Detail Pembayaran:*
• Periode: *{periode}*
• Jumlah Dibayar: *{jumlah_dibayar}*
• Metode: {metode_pembayaran}
• Sisa Tagihan: *{sisa_tagihan}*

Login di:
*{app_url}*
*- Email:* {email_pelanggan}
*- Password:* password

_____________________________
*Pesan otomatis dari WiFi Billing System*`;
    }

    getDefaultWhatsAppTemplate() {
        return `Informasi Tagihan WiFi Anda

Hai Bapak/Ibu {nama_pelanggan},
ID Pelanggan: {idpl}

Informasi tagihan Bapak/Ibu bulan ini adalah:
Jumlah Tagihan: {total_tagihan}
Periode Tagihan: {periode}

Metode Pembayaran:
{metode_pembayaran}

Terima kasih atas kepercayaan Anda menggunakan layanan kami.
_____________________________
*Ini adalah pesan otomatis. Jika telah membayar tagihan, abaikan pesan ini.*`;
    }

    populateWhatsAppForm(settings) {
        if (!settings) return;
        if (settings.auto_notification_enabled !== undefined) {
            const isEnabled = settings.auto_notification_enabled === 'true' || settings.auto_notification_enabled === true;
            const toggle = document.getElementById('auto-notification-toggle');
            if (toggle) toggle.checked = isEnabled;
        }
        if (settings.fonnte_token !== undefined) {
            const input = document.getElementById('fonnte-token-input');
            if (input && settings.fonnte_token) input.value = settings.fonnte_token;
        }
        if (settings.app_url !== undefined) {
            const input = document.getElementById('app-url-input');
            if (input && settings.app_url) input.value = settings.app_url;
        }
        if (settings.template_payment_full !== undefined) {
            const input = document.getElementById('template-payment-full');
            if (input && settings.template_payment_full) input.value = settings.template_payment_full;
        }
        if (settings.template_payment_installment !== undefined) {
            const input = document.getElementById('template-payment-installment');
            if (input && settings.template_payment_installment) input.value = settings.template_payment_installment;
        }
        if (settings.template_custom_message !== undefined) {
            const input = document.getElementById('template-custom-message');
            if (input && settings.template_custom_message) input.value = settings.template_custom_message;
        }
    }

    async loadWhatsAppSettings() {
        // 1. Tampilkan dari localStorage terlebih dahulu (instant)
        const localWa = this.getLocalWhatsAppSettings();
        if (localWa) {
            this.populateWhatsAppForm(localWa);
        }

        // Pastikan template textarea tidak kosong jika belum ada data sama sekali
        const tFull = document.getElementById('template-payment-full');
        if (tFull && !tFull.value.trim()) {
            tFull.value = this.getDefaultTemplatePaymentFull();
        }

        const tInstallment = document.getElementById('template-payment-installment');
        if (tInstallment && !tInstallment.value.trim()) {
            tInstallment.value = this.getDefaultTemplateInstallment();
        }

        const tCustom = document.getElementById('template-custom-message');
        if (tCustom && !tCustom.value.trim()) {
            tCustom.value = this.getDefaultWhatsAppTemplate();
        }

        // 2. Ambil data terbaru dari Supabase
        try {
            const tenantId = await this.getTenantId();
            let query = supabase.from('whatsapp_settings').select('*');
            if (tenantId) query = query.eq('tenant_id', tenantId);
            const { data, error } = await query;

            if (error) {
                console.warn('Warning fetching whatsapp_settings from DB (menggunakan fallback):', error.message);
                return;
            }

            if (data && data.length > 0) {
                const settingsObj = {};
                data.forEach(setting => {
                    settingsObj[setting.setting_key] = setting.setting_value;
                });
                this.populateWhatsAppForm(settingsObj);
                this.saveLocalWhatsAppSettings(settingsObj);
            }
        } catch (error) {
            console.error('Error loading WhatsApp settings from Supabase:', error);
        }
    }

    async loadGenieACSSettings() {
        try {
            const tenantId = await this.getTenantId();
            let query = supabase.from('genieacs_settings').select('*');
            if (tenantId) query = query.eq('tenant_id', tenantId);
            const { data, error } = await query;

            if (error) throw error;

            if (data && data.length > 0) {
                data.forEach(setting => {
                    if (setting.setting_key === 'genieacs_enabled') {
                        const isEnabled = setting.setting_value === 'true';
                        const toggle = document.getElementById('genieacs-enabled-toggle');
                        if (toggle) toggle.checked = isEnabled;
                    } else if (setting.setting_key === 'genieacs_url') {
                        const input = document.getElementById('genieacs-url-input');
                        if (input) input.value = setting.setting_value || '';
                    } else if (setting.setting_key === 'genieacs_username') {
                        const input = document.getElementById('genieacs-username-input');
                        if (input) input.value = setting.setting_value || '';
                    } else if (setting.setting_key === 'genieacs_password') {
                        const input = document.getElementById('genieacs-password-input');
                        if (input) input.value = setting.setting_value || '';
                    }
                });
            }
        } catch (error) {
            console.error('Error loading GenieACS settings:', error);
        }
    }

    getDefaultSettings() {
        return {
            app_name: 'WiFi Billing System',
            app_short_name: 'WiFi Billing System',
            app_description: 'Sistem manajemen pelanggan ISP',
            app_tagline: 'Kelola pelanggan dengan mudah',
            logo_url: 'assets/logo_wifi.png',
            favicon_url: 'assets/logo_192x192.png',
            icon_192_url: 'assets/logo_192x192.png',
            icon_512_url: 'assets/logo_512x512.png',
            whatsapp_number: '',
            support_email: 'support@yourisp.com',
            office_address: '',
            offline_payment_name: '',
            offline_payment_address: '',
            qris_image_url: '',
            show_qris: true,
            theme_color: '#6a5acd',
            background_color: '#f8f9fe'
        };
    }

    populateForm(settings) {
        // App Info
        document.getElementById('app-name-input').value = settings.app_name || '';
        document.getElementById('app-short-name-input').value = settings.app_short_name || '';
        document.getElementById('app-description-input').value = settings.app_description || '';
        document.getElementById('app-tagline-input').value = settings.app_tagline || '';

        // Images
        const cb = '?v=2';
        document.getElementById('logo-preview').src = (settings.logo_url || 'assets/logo_192x192.png') + cb;
        document.getElementById('favicon-preview').src = (settings.favicon_url || 'assets/logo_192x192.png') + cb;
        document.getElementById('icon-192-preview').src = (settings.icon_192_url || 'assets/logo_192x192.png') + cb;
        document.getElementById('icon-512-preview').src = (settings.icon_512_url || 'assets/logo_512x512.png') + cb;

        // Contact
        document.getElementById('whatsapp-input').value = settings.whatsapp_number || '';
        document.getElementById('email-input').value = settings.support_email || '';
        document.getElementById('address-input').value = settings.office_address || '';

        // Offline Payment (jika elemen tersedia di form)
        const offlineNameInput = document.getElementById('offline-name-input');
        if (offlineNameInput) offlineNameInput.value = settings.offline_payment_name || '';
        const offlineAddressInput = document.getElementById('offline-address-input');
        if (offlineAddressInput) offlineAddressInput.value = settings.offline_payment_address || '';

        // Theme
        document.getElementById('theme-color-input').value = settings.theme_color || '#6a5acd';
        document.getElementById('theme-color-text').value = settings.theme_color || '#6a5acd';
        document.getElementById('bg-color-input').value = settings.background_color || '#f8f9fe';
        document.getElementById('bg-color-text').value = settings.background_color || '#f8f9fe';
    }

    handleImageUpload(event, type, previewId) {
        const file = event.target.files[0];
        if (!file) return;

        // Validate file
        const validTypes = ['image/png', 'image/jpeg', 'image/x-icon'];
        if (!validTypes.includes(file.type)) {
            showToast('Format file tidak valid. Gunakan PNG, JPG, atau ICO', 'warning');
            return;
        }

        // Check file size (max 2MB)
        if (file.size > 2 * 1024 * 1024) {
            showToast('Ukuran file terlalu besar. Maksimal 2MB', 'warning');
            return;
        }

        // Preview
        const reader = new FileReader();
        reader.onload = (e) => {
            document.getElementById(previewId).src = e.target.result;
        };
        reader.readAsDataURL(file);

        // Store file for upload
        this.uploadedFiles[type] = file;
    }

    async saveSettings() {
        const appName = document.getElementById('app-name-input').value.trim();
        const whatsapp = document.getElementById('whatsapp-input').value.trim();

        if (!appName) {
            showToast('Nama aplikasi tidak boleh kosong', 'warning');
            return;
        }

        // Show loading
        const saveBtn = document.getElementById('settings-save-btn');
        const desktopSaveBtn = document.getElementById('desktop-save-btn');
        const originalText = saveBtn ? saveBtn.textContent : 'SIMPAN';
        const originalDesktopHtml = desktopSaveBtn ? desktopSaveBtn.innerHTML : 'Simpan Perubahan';

        if (saveBtn) {
            saveBtn.textContent = 'MENYIMPAN...';
            saveBtn.disabled = true;
        }
        if (desktopSaveBtn) {
            desktopSaveBtn.textContent = 'Menyimpan...';
            desktopSaveBtn.disabled = true;
        }

        try {
            // Upload all images if changed
            const logoUrl = this.uploadedFiles.logo
                ? await this.uploadImage(this.uploadedFiles.logo, 'logos', 512)
                : document.getElementById('logo-preview').src;

            const faviconUrl = this.uploadedFiles.favicon
                ? await this.uploadImage(this.uploadedFiles.favicon, 'favicons', 64)
                : document.getElementById('favicon-preview').src;

            const icon192Url = this.uploadedFiles.icon192
                ? await this.uploadImage(this.uploadedFiles.icon192, 'icons', 192)
                : document.getElementById('icon-192-preview').src;

            const icon512Url = this.uploadedFiles.icon512
                ? await this.uploadImage(this.uploadedFiles.icon512, 'icons', 512)
                : document.getElementById('icon-512-preview').src;

            const tenantId = await this.getTenantId();

            // Fetch existing row for THIS tenant to get ID (to prevent updating wrong tenant)
            let existingQuery = supabase
                .from('app_settings')
                .select('id, tenant_id, qris_image_url, show_qris');
            if (tenantId) {
                existingQuery = existingQuery.eq('tenant_id', tenantId);
            }
            const { data: existingData } = await existingQuery.limit(1).maybeSingle();

            const existingQrisUrl = existingData?.qris_image_url ?? this.rawSettings?.qris_image_url ?? '';
            const existingShowQris = existingData?.show_qris !== undefined ? existingData.show_qris : (this.rawSettings?.show_qris !== false);

            // Collect all settings
            const settings = {
                app_name: appName,
                app_short_name: document.getElementById('app-short-name-input').value.trim(),
                app_description: document.getElementById('app-description-input').value.trim(),
                app_tagline: document.getElementById('app-tagline-input').value.trim(),
                logo_url: logoUrl,
                favicon_url: faviconUrl,
                icon_192_url: icon192Url,
                icon_512_url: icon512Url,
                whatsapp_number: whatsapp,
                support_email: document.getElementById('email-input').value.trim(),
                office_address: document.getElementById('address-input').value.trim(),
                offline_payment_name: document.getElementById('offline-name-input')?.value.trim() ?? (existingData?.offline_payment_name ?? this.rawSettings?.offline_payment_name ?? ''),
                offline_payment_address: document.getElementById('offline-address-input')?.value.trim() ?? (existingData?.offline_payment_address ?? this.rawSettings?.offline_payment_address ?? ''),
                qris_image_url: existingQrisUrl,
                show_qris: existingShowQris,
                theme_color: document.getElementById('theme-color-text').value.trim(),
                background_color: document.getElementById('bg-color-text').value.trim(),
                updated_at: new Date().toISOString()
            };

            if (tenantId) {
                settings.tenant_id = tenantId;
            }

            // Save to Supabase: jika baris tenant ini sudah ada, gunakan update; jika baru, gunakan upsert
            let saveRes;
            if (existingData?.id) {
                settings.id = existingData.id;
                saveRes = await supabase
                    .from('app_settings')
                    .update(settings)
                    .eq('id', existingData.id);
            } else {
                saveRes = await supabase
                    .from('app_settings')
                    .upsert(settings, { onConflict: tenantId ? 'tenant_id' : 'id' });
            }

            if (saveRes.error) throw saveRes.error;

            // Save to localStorage as fallback
            this.saveLocalSettings(settings);

            // Apply settings immediately
            this.applySettings(settings);

            // Update manifest.json
            await this.updateManifest(settings);

            // Save WhatsApp settings
            await this.saveWhatsAppSettings();

            // Save GenieACS settings
            await this.saveGenieACSSettings();

            // Save receipt footer
            await this.saveReceiptFooter();

            await showAlert('Pengaturan berhasil disimpan!\n\nRefresh browser (F5) untuk melihat semua perubahan.', {
                title: 'Pengaturan Tersimpan',
                variant: 'success',
                confirmText: 'Lanjutkan',
            });
            window.location.href = 'profile.html';

            // Reset uploaded files
            this.uploadedFiles = { logo: null, favicon: null, icon192: null, icon512: null };

        } catch (error) {
            console.error('Error saving settings:', error);
            await showAlert('Gagal menyimpan pengaturan: ' + error.message, { variant: 'danger' });
        } finally {
            if (saveBtn) {
                saveBtn.textContent = originalText;
                saveBtn.disabled = false;
            }
            if (desktopSaveBtn) {
                desktopSaveBtn.innerHTML = originalDesktopHtml;
                desktopSaveBtn.disabled = false;
            }
        }
    }

    compressImage(file, maxDimension = 512, quality = 0.85) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let w = img.width;
                    let h = img.height;
                    if (w > h) {
                        if (w > maxDimension) {
                            h = Math.round((h * maxDimension) / w);
                            w = maxDimension;
                        }
                    } else {
                        if (h > maxDimension) {
                            w = Math.round((w * maxDimension) / h);
                            h = maxDimension;
                        }
                    }
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);

                    const mimeType = (file.type === 'image/png') ? 'image/png' : 'image/jpeg';
                    try {
                        const dataUrl = canvas.toDataURL(mimeType, quality);
                        resolve(dataUrl);
                    } catch (err) {
                        resolve(e.target.result);
                    }
                };
                img.onerror = () => resolve(e.target.result);
                img.src = e.target.result;
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
        });
    }

    async uploadImage(file, folder, maxDimension = 512) {
        // 1. Siapkan fallback data URL terkompresi terlebih dahulu
        const fallbackDataUrl = await this.compressImage(file, maxDimension);

        try {
            const fileExt = (file.name || 'image.png').split('.').pop().toLowerCase();
            const fileName = `${folder}-${Date.now()}.${fileExt}`;
            const filePath = `${folder}/${fileName}`;

            // Coba upload ke Supabase Storage (menggunakan bucket 'avatars')
            const { data, error } = await supabase.storage
                .from('avatars')
                .upload(filePath, file, {
                    cacheControl: '3600',
                    upsert: true
                });

            if (!error) {
                // Ambil URL publik
                const { data: urlData } = supabase.storage
                    .from('avatars')
                    .getPublicUrl(filePath);

                if (urlData?.publicUrl) {
                    return urlData.publicUrl;
                }
            } else {
                console.warn('Supabase Storage upload warning, fallback ke compressed data URL:', error);
            }
        } catch (error) {
            console.warn('Gagal upload ke storage bucket, fallback ke compressed data URL:', error);
        }

        // 2. Fallback kompresi langsung (Data URL) jika Supabase Storage gagal / RLS / network / cors
        if (fallbackDataUrl) {
            return fallbackDataUrl;
        }

        throw new Error('Gagal memproses file gambar. Pastikan format file PNG atau JPG.');
    }

    async updateManifest(settings) {
        try {
            // Update manifest dinamis via localStorage
            // Service worker akan membaca ini
            const manifestData = {
                name: settings.app_name,
                short_name: settings.app_short_name,
                description: settings.app_description,
                theme_color: settings.theme_color,
                background_color: settings.background_color,
                icons: [
                    {
                        src: settings.icon_192_url,
                        sizes: "192x192",
                        type: "image/png",
                        purpose: "any"
                    },
                    {
                        src: settings.icon_512_url,
                        sizes: "512x512",
                        type: "image/png",
                        purpose: "maskable"
                    }
                ]
            };

            localStorage.setItem('pwa_manifest', JSON.stringify(manifestData));
        } catch (error) {
            console.error('Error updating manifest:', error);
        }
    }

    applySettings(settings) {
        // Update title
        const appName = settings.app_name || 'WiFi Billing System';
        document.title = `Pengaturan Aplikasi - ${appName}`;

        // Update favicon
        this.updateFavicon(settings.favicon_url || 'assets/logo_512x512.png');

        // Update theme color
        this.updateThemeColor(settings.theme_color);
    }

    updateFavicon(url) {
        // Update all favicon links
        const faviconLinks = document.querySelectorAll('link[rel*="icon"]');
        faviconLinks.forEach(link => {
            link.href = url;
        });

        // If no favicon link exists, create one
        if (faviconLinks.length === 0) {
            const link = document.createElement('link');
            link.rel = 'icon';
            link.type = 'image/png';
            link.href = url;
            document.head.appendChild(link);
        }
    }

    updateThemeColor(color) {
        // Update theme-color meta tag
        let themeColorMeta = document.querySelector('meta[name="theme-color"]');
        if (themeColorMeta) {
            themeColorMeta.setAttribute('content', color);
        } else {
            themeColorMeta = document.createElement('meta');
            themeColorMeta.setAttribute('name', 'theme-color');
            themeColorMeta.setAttribute('content', color);
            document.head.appendChild(themeColorMeta);
        }
    }

    saveLocalSettings(settings) {
        localStorage.setItem('app_settings', JSON.stringify(settings));
    }

    getLocalSettings() {
        const settings = localStorage.getItem('app_settings');
        return settings ? JSON.parse(settings) : null;
    }

    saveLocalWhatsAppSettings(settings) {
        localStorage.setItem('whatsapp_settings', JSON.stringify(settings));
    }

    getLocalWhatsAppSettings() {
        const settings = localStorage.getItem('whatsapp_settings');
        return settings ? JSON.parse(settings) : null;
    }

    async saveWhatsAppSettings() {
        try {
            const templateFullVal = document.getElementById('template-payment-full')?.value || '';
            const templateInstallmentVal = document.getElementById('template-payment-installment')?.value || '';
            const templateCustomVal = document.getElementById('template-custom-message')?.value || '';
            const appUrlVal = document.getElementById('app-url-input')?.value.trim() || '';
            const fonnteTokenVal = document.getElementById('fonnte-token-input')?.value.trim() || '';
            const autoNotifVal = document.getElementById('auto-notification-toggle')?.checked ? 'true' : 'false';

            const whatsappSettings = [
                {
                    setting_key: 'auto_notification_enabled',
                    setting_value: autoNotifVal
                },
                {
                    setting_key: 'fonnte_token',
                    setting_value: fonnteTokenVal
                },
                {
                    setting_key: 'app_url',
                    setting_value: appUrlVal
                },
                {
                    setting_key: 'template_payment_full',
                    setting_value: templateFullVal
                },
                {
                    setting_key: 'template_payment_installment',
                    setting_value: templateInstallmentVal
                },
                {
                    setting_key: 'template_custom_message',
                    setting_value: templateCustomVal
                }
            ];

            // 1. Selalu simpan ke localStorage sebagai backup pasti
            const localMap = this.getLocalWhatsAppSettings() || {};
            whatsappSettings.forEach(s => localMap[s.setting_key] = s.setting_value);
            this.saveLocalWhatsAppSettings(localMap);

            // 2. Simpan ke database Supabase
            const tenantId = await this.getTenantId();
            for (const setting of whatsappSettings) {
                const payload = {
                    setting_key: setting.setting_key,
                    setting_value: setting.setting_value,
                    updated_at: new Date().toISOString()
                };
                if (tenantId) payload.tenant_id = tenantId;

                const conflictTarget = tenantId ? 'tenant_id, setting_key' : 'setting_key';
                const { error: upsertErr } = await supabase
                    .from('whatsapp_settings')
                    .upsert(payload, { onConflict: conflictTarget });

                if (upsertErr) {
                    console.warn(`Upsert gagal untuk ${setting.setting_key}, mencoba update fallback:`, upsertErr.message);

                    // Fallback ke UPDATE jika baris sudah ada atau RLS membatasi INSERT
                    let updateQuery = supabase
                        .from('whatsapp_settings')
                        .update({
                            setting_value: setting.setting_value,
                            updated_at: new Date().toISOString()
                        })
                        .eq('setting_key', setting.setting_key);
                    if (tenantId) updateQuery = updateQuery.eq('tenant_id', tenantId);
                    const { error: updateErr } = await updateQuery;

                    if (updateErr) {
                        console.error(`Error updating ${setting.setting_key}:`, updateErr);
                    }
                }
            }

            console.log('✅ WhatsApp settings saved successfully to LocalStorage & Supabase');
        } catch (error) {
            console.error('Error saving WhatsApp settings:', error);
            // Tetap jangan throw error fatal agar simpan pengaturan umum tidak gagal total
        }
    }

    async resetWhatsAppTemplates() {
        const confirmed = await showConfirm(
            'Reset semua template WhatsApp ke format default?\n\nPerubahan belum disimpan ke server sebelum Anda mengklik tombol SIMPAN.',
            { title: 'Reset Template WhatsApp', variant: 'warning', confirmText: 'Ya, Reset' }
        );
        if (!confirmed) {
            return;
        }

        try {
            const defFull = this.getDefaultTemplatePaymentFull();
            const defInstallment = this.getDefaultTemplateInstallment();
            const defCustom = this.getDefaultWhatsAppTemplate();

            // Update templates in form
            const inputFull = document.getElementById('template-payment-full');
            if (inputFull) inputFull.value = defFull;

            const inputInstallment = document.getElementById('template-payment-installment');
            if (inputInstallment) inputInstallment.value = defInstallment;

            const inputCustom = document.getElementById('template-custom-message');
            if (inputCustom) inputCustom.value = defCustom;

            // Simpan ke local cache juga
            const localWa = this.getLocalWhatsAppSettings() || {};
            localWa.template_payment_full = defFull;
            localWa.template_payment_installment = defInstallment;
            localWa.template_custom_message = defCustom;
            this.saveLocalWhatsAppSettings(localWa);

            showToast('Semua template direset ke default. Klik Simpan Pengaturan untuk menyimpan permanen.', 'success');
        } catch (error) {
            console.error('Error resetting templates:', error);
            await showAlert('Gagal reset template: ' + error.message, { variant: 'danger' });
        }
    }

    async saveGenieACSSettings() {
        try {
            const genieacsSettings = [
                {
                    setting_key: 'genieacs_enabled',
                    setting_value: document.getElementById('genieacs-enabled-toggle').checked ? 'true' : 'false'
                },
                {
                    setting_key: 'genieacs_url',
                    setting_value: document.getElementById('genieacs-url-input').value.trim()
                },
                {
                    setting_key: 'genieacs_username',
                    setting_value: document.getElementById('genieacs-username-input').value.trim()
                },
                {
                    setting_key: 'genieacs_password',
                    setting_value: document.getElementById('genieacs-password-input').value.trim()
                }
            ];

            const tenantId = await this.getTenantId();
            // Update each setting with upsert fallback
            for (const setting of genieacsSettings) {
                const payload = {
                    setting_key: setting.setting_key,
                    setting_value: setting.setting_value,
                    updated_at: new Date().toISOString()
                };
                if (tenantId) payload.tenant_id = tenantId;

                const conflictTarget = tenantId ? 'tenant_id, setting_key' : 'setting_key';
                const { error: upsertErr } = await supabase
                    .from('genieacs_settings')
                    .upsert(payload, { onConflict: conflictTarget });

                if (upsertErr) {
                    let updateQuery = supabase
                        .from('genieacs_settings')
                        .update({
                            setting_value: setting.setting_value,
                            updated_at: new Date().toISOString()
                        })
                        .eq('setting_key', setting.setting_key);
                    if (tenantId) updateQuery = updateQuery.eq('tenant_id', tenantId);
                    const { error } = await updateQuery;

                    if (error) {
                        console.error(`Error updating ${setting.setting_key}:`, error);
                    }
                }
            }

            console.log('✅ GenieACS settings saved successfully');
        } catch (error) {
            console.error('Error saving GenieACS settings:', error);
        }
    }
}

// Initialize App Settings on page load
document.addEventListener('DOMContentLoaded', () => {
    console.log('[AppSettings] Initializing on app-settings.html');
    new AppSettings();
});
