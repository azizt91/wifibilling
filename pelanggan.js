// pelanggan.js (Supabase Version - FINAL & COMPLETE with Event Delegation)
import { supabase } from './supabase-client.js';
import { requireRole, initLogout } from './auth.js?v=6';
import { initializeCSVImport } from './csv-import.js?v=2.2';
import { paginateArray, renderPaginationBar, DEFAULT_PAGE_SIZE } from './assets/stisla/js/pagination.js?v=4';
import { showAlert, showConfirm, showToast } from './assets/stisla/js/dialog.js';

document.addEventListener('DOMContentLoaded', async () => {
    await requireRole('ADMIN');
    initLogout('desktop-logout-btn');

    // State Management
    let allPackages = [];
    let currentEditingProfileId = null;
    let currentAddIdpl = null;
    let lastView = 'list';
    let currentFilter = 'all';
    let currentCustomers = [];
    let currentPage = 1;
    let pageSize = DEFAULT_PAGE_SIZE;
    const mobileMq = window.matchMedia('(max-width: 47.99rem)');
    mobileMq.addEventListener('change', () => renderCustomerList(currentCustomers));

    // DOM Selectors
    const views = { list: document.getElementById('list-view'), detail: document.getElementById('detail-view'), form: document.getElementById('form-view') };
    const customerList = document.getElementById('customer-list');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    const filterButtons = { all: document.getElementById('filter-all'), active: document.getElementById('filter-active'), inactive: document.getElementById('filter-inactive') };
    const customerForm = document.getElementById('customer-form');
    const modalTitle = document.getElementById('modal-title');
    const saveBtnText = document.getElementById('save-btn-text');
    const newUserFields = document.getElementById('new-user-fields');
    const editUserFields = document.getElementById('edit-user-fields');

    // Initial Setup
    initializeEventListeners();
    initializeStickyHeader(); // Initialize sticky header behavior
    initLocationPicker();
    checkURLParameters(); // Check for URL parameters first
    fetchInitialData();

    // Initialize CSV Import
    initializeCSVImport(fetchData);

    // URL Parameter Handler
    function checkURLParameters() {
        const urlParams = new URLSearchParams(window.location.search);
        const statusParam = urlParams.get('status');

        if (statusParam) {
            // Map status parameter to filter
            if (statusParam === 'AKTIF') {
                currentFilter = 'active';
                setActiveFilterButton('active');
            } else if (statusParam === 'NONAKTIF') {
                currentFilter = 'inactive';
                setActiveFilterButton('inactive');
            }

            // Remove URL parameter after processing (optional)
            // window.history.replaceState({}, document.title, window.location.pathname);
        }
    }

    // Helper function to set active filter button (Stisla .selinggo-tab)
    function setActiveFilterButton(filterType) {
        Object.values(filterButtons).forEach(btn => {
            if (!btn) return;
            btn.classList.remove('is-active');
        });
        const activeButton = filterButtons[filterType];
        if (activeButton) {
            activeButton.classList.add('is-active');
        }
    }

    // Sticky Header Management
    function initializeStickyHeader() {
        const stickyElement = document.querySelector('.search-filter-sticky');
        if (!stickyElement) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.intersectionRatio < 1) {
                    stickyElement.classList.add('is-sticky');
                } else {
                    stickyElement.classList.remove('is-sticky');
                }
            },
            { threshold: [1], rootMargin: '-1px 0px 0px 0px' }
        );

        observer.observe(stickyElement);
    }

    // View Management
    function switchView(viewName) {
        Object.values(views).forEach(view => view.classList.add('hidden'));
        if (views[viewName]) views[viewName].classList.remove('hidden');
        window.scrollTo(0, 0);
    }

    // FAB Menu Toggle
    function toggleFABMenu() {
        const fabExpandedMenu = document.getElementById('fab-expanded-menu');
        const fabBackdrop = document.getElementById('fab-backdrop');
        const fabInfoIcon = document.getElementById('fab-info-icon');
        const fabCloseIcon = document.getElementById('fab-close-icon');
        const fabMainBtn = document.getElementById('fab-main-btn');

        if (!fabExpandedMenu || !fabBackdrop || !fabInfoIcon || !fabCloseIcon || !fabMainBtn) {
            console.error('FAB Menu elements not found!');
            return;
        }

        const isExpanded = !fabExpandedMenu.classList.contains('hidden');

        if (isExpanded) {
            // Collapse menu
            fabExpandedMenu.classList.add('hidden');
            fabBackdrop.classList.add('hidden');
            fabInfoIcon.style.display = 'block';
            fabCloseIcon.style.display = 'none';
            // HAPUS BARIS INI: fabMainBtn.classList.remove('rotate-45');
        } else {
            // Expand menu
            fabExpandedMenu.classList.remove('hidden');
            fabBackdrop.classList.remove('hidden');
            fabInfoIcon.style.display = 'none';
            fabCloseIcon.style.display = 'block';
            // HAPUS BARIS INI: fabMainBtn.classList.add('rotate-45');
        }
    }

    // Helper: Close FAB Menu
    function closeFABMenu() {
        const fabExpandedMenu = document.getElementById('fab-expanded-menu');
        const fabBackdrop = document.getElementById('fab-backdrop');
        const fabInfoIcon = document.getElementById('fab-info-icon');
        const fabCloseIcon = document.getElementById('fab-close-icon');
        const fabMainBtn = document.getElementById('fab-main-btn');

        if (!fabExpandedMenu || fabExpandedMenu.classList.contains('hidden')) return;

        fabExpandedMenu.classList.add('hidden');
        fabBackdrop.classList.add('hidden');
        fabInfoIcon.style.display = 'block';
        fabCloseIcon.style.display = 'none';
        // HAPUS BARIS INI: fabMainBtn.classList.remove('rotate-45');
    }


    // Event Listeners using Event Delegation
    function initializeEventListeners() {
        document.body.addEventListener('click', async (event) => {
            const button = event.target.closest('button');
            if (!button) return;

            const id = button.id;

            if (id === 'back-from-form' || id === 'cancel-btn' || id === 'back-from-detail') {
                if (id !== 'back-from-detail') {
                    const confirmed = await showConfirm('Yakin ingin kembali? Perubahan yang belum disimpan akan hilang.', {
                        title: 'Batalkan Perubahan',
                        variant: 'warning',
                        confirmText: 'Ya, Kembali',
                    });
                    if (confirmed) switchView(lastView);
                } else {
                    switchView('list');
                }
                return;
            }

            if (id === 'edit-customer-icon-btn') {
                handleEditFromDetailView();
                return;
            }

            if (id === 'delete-customer-icon-btn') {
                handleDeleteCustomer();
                return;
            }

            if (id === 'add-customer-btn' || id === 'desktop-add-customer-btn') {
                closeFABMenu(); // Close FAB menu if open
                openAddForm();
                return;
            }

            if (id === 'import-csv-btn' || id === 'desktop-import-csv-btn') {
                closeFABMenu(); // Close FAB menu if open
                const modal = document.getElementById('csv-import-modal');
                if (modal) modal.classList.remove('hidden');
                return;
            }

            if (id === 'export-csv-btn' || id === 'desktop-export-csv-btn') {
                closeFABMenu(); // Close FAB menu if open
                handleExportCSV();
                return;
            }

            if (id === 'fab-main-btn') {
                toggleFABMenu();
                return;
            }

            if (id === 'fab-backdrop') {
                toggleFABMenu();
                return;
            }
        });

        // Listeners for non-button elements or form submissions
        searchInput.addEventListener('input', () => {
            currentPage = 1;
            fetchData();
        });
        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = ''; // Kosongkan input
            currentPage = 1;
            fetchData();            // Panggil ulang fetchData untuk mereset daftar
            searchInput.focus();    // (Opsional) Fokuskan kembali ke input
        });
        customerForm.addEventListener('submit', handleFormSubmit);

        // Churn Date Logic - Show/Hide based on status
        document.getElementById('customer-status').addEventListener('change', function () {
            const churnDateContainer = document.getElementById('churn-date-container');
            if (this.value === 'NONAKTIF') {
                churnDateContainer.classList.remove('hidden');
            } else {
                churnDateContainer.classList.add('hidden');
            }
        });
        document.getElementById('customer-package').addEventListener('change', handlePaketChange);


        // Filter buttons (Stisla .selinggo-tab)
        Object.keys(filterButtons).forEach(key => {
            if (!filterButtons[key]) return;
            filterButtons[key].addEventListener('click', () => {
                currentFilter = key;
                currentPage = 1;
                setActiveFilterButton(key);
                fetchData();
            });
        });

    }

    // Data Fetching
    async function fetchInitialData() {
        showLoading();
        await fetchPackages();
        await fetchData();

        // Only set "Semua" as active if no URL parameter was processed
        if (currentFilter === 'all') {
            setActiveFilterButton('all');
        }
    }

    async function fetchPackages() {
        const { data, error } = await supabase.from('packages').select('*').order('price', { ascending: true });
        if (error) {
            console.error('Error fetching packages:', error);
            return;
        }
        allPackages = data;
        populatePaketDropdown();
    }

    async function fetchData() {
        showLoading();

        // Tambahkan logika ini di awal fungsi fetchData
        if (searchInput.value.length > 0) {
            clearSearchBtn.classList.remove('hidden');
        } else {
            clearSearchBtn.classList.add('hidden');
        }

        const { data, error } = await supabase.rpc('get_all_customers', {
            p_filter: currentFilter,
            p_search_term: searchInput.value
        });

        if (error) {
            console.error('Error fetching profiles:', error);
            customerList.innerHTML = `<p class="text-center text-red-500 p-4">Gagal memuat data: ${error.message}</p>`;
            return;
        }
        renderCustomerList(data);
    }

    function getCustomerAvatar(profile) {
        if (!profile) return 'assets/avatar_male.svg';
        const url = profile.photo_url;
        if (url && (url.startsWith('data:') || url.startsWith('assets/') || (url.startsWith('http') && !url.includes('sb-admin-pro.startbootstrap.com')))) {
            return url;
        }
        return 'assets/avatar_male.svg';
    }

    function renderCustomerList(data) {
        currentCustomers = Array.isArray(data) ? data : [];
        const desktopBadge = document.getElementById('desktop-customer-count-badge');
        if (desktopBadge) {
            desktopBadge.textContent = `${currentCustomers.length} Pelanggan`;
        }

        customerList.innerHTML = '';
        if (currentCustomers.length === 0) {
            customerList.innerHTML = `
                <div class="selinggo-empty">
                    <span class="icon-box icon-box--neutral icon-box--lg">
                        <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><circle cx="12" cy="6" r="4" fill="none" stroke="currentColor" stroke-width="1.5"/><path fill="none" stroke="currentColor" stroke-width="1.5" d="M20 17.5c0 2.485 0 4.5-8 4.5s-8-2.015-8-4.5S7.582 13 12 13s8 2.015 8 4.5Z"/></svg>
                    </span>
                    <h3 class="selinggo-empty__title">Tidak ada pelanggan ditemukan</h3>
                    <p class="selinggo-empty__desc">Coba ubah filter status atau kata kunci pencarian.</p>
                </div>
            `;
            return;
        }

        const pageMeta = paginateArray(currentCustomers, currentPage, pageSize);
        currentPage = pageMeta.currentPage;

        const buildCustomerMeta = (profile) => {
            const isAktif = profile.status === 'AKTIF';
            const statusBadge = isAktif
                ? '<span class="badge badge--soft badge--success">Aktif</span>'
                : '<span class="badge badge--soft badge--danger">Cabut</span>';

            let dateInfo;
            if (!isAktif) {
                const churnDate = profile.churn_date
                    ? new Date(profile.churn_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                    : 'Belum diatur';
                dateInfo = `Cabut: ${churnDate}`;
            } else {
                const installDate = profile.installation_date
                    ? new Date(profile.installation_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                    : '-';
                dateInfo = `Pasang: ${installDate}`;
            }

            const avatarUrl = getCustomerAvatar(profile);
            const initials = (profile.full_name || 'P').charAt(0).toUpperCase();
            return { statusBadge, dateInfo, avatarUrl, initials };
        };

        if (mobileMq.matches) {
            const mobileList = document.createElement('div');
            mobileList.className = 'selinggo-mobile-list';

            pageMeta.slice.forEach((profile) => {
                const { statusBadge, dateInfo, avatarUrl, initials } = buildCustomerMeta(profile);
                const card = document.createElement('div');
                card.className = 'selinggo-mobile-card selinggo-mobile-card--interactive';
                card.innerHTML = `
                    <div class="selinggo-mobile-card__top">
                        <div class="selinggo-mobile-card__identity">
                            <span class="avatar avatar--sm avatar--circle shrink-0">
                                <img class="avatar__image" src="${avatarUrl}" alt="" onerror="this.style.display='none'" />
                                <span class="avatar__fallback">${initials}</span>
                            </span>
                            <div class="min-w-0">
                                <div class="font-semibold text-sm">${profile.full_name || '-'}</div>
                                <div class="text-xs text-muted-foreground mt-0.5"><code>${profile.idpl || '-'}</code></div>
                            </div>
                        </div>
                        ${statusBadge}
                    </div>
                    ${profile.address ? `<p class="text-xs text-muted-foreground">${profile.address}</p>` : ''}
                    <div class="selinggo-mobile-card__meta">
                        <span class="text-xs text-muted-foreground selinggo-num">${dateInfo}</span>
                        <span class="stat-card-footer__link text-xs">Detail →</span>
                    </div>
                `;
                card.addEventListener('click', () => openDetailView(profile.id));
                mobileList.appendChild(card);
            });

            customerList.appendChild(mobileList);
        } else {
            const wrapper = document.createElement('div');
            wrapper.className = 'table-responsive';
            wrapper.innerHTML = `
                <table class="table table--hover table--align-middle">
                    <thead class="table__head--alt">
                        <tr>
                            <th scope="col">Pelanggan</th>
                            <th scope="col">IDPL</th>
                            <th scope="col">Tanggal</th>
                            <th scope="col">Status</th>
                            <th scope="col" class="text-end">Aksi</th>
                        </tr>
                    </thead>
                    <tbody id="customer-table-body"></tbody>
                </table>
            `;
            customerList.appendChild(wrapper);
            const tbody = wrapper.querySelector('#customer-table-body');

            pageMeta.slice.forEach((profile) => {
                const { statusBadge, dateInfo, avatarUrl, initials } = buildCustomerMeta(profile);
                const row = document.createElement('tr');
                row.style.cursor = 'pointer';
                row.innerHTML = `
                    <td>
                        <div class="flex items-center gap-3">
                            <span class="avatar avatar--sm avatar--circle">
                                <img class="avatar__image" src="${avatarUrl}" alt="" onerror="this.style.display='none'" />
                                <span class="avatar__fallback">${initials}</span>
                            </span>
                            <div class="min-w-0">
                                <div class="font-medium">${profile.full_name || '-'}</div>
                                ${profile.address ? `<div class="text-xs text-muted-foreground">${profile.address}</div>` : ''}
                            </div>
                        </div>
                    </td>
                    <td class="text-xs text-muted-foreground"><code>${profile.idpl || '-'}</code></td>
                    <td class="text-xs text-muted-foreground selinggo-num">${dateInfo}</td>
                    <td>${statusBadge}</td>
                    <td class="text-end"><span class="stat-card-footer__link">Detail →</span></td>
                `;
                row.addEventListener('click', () => openDetailView(profile.id));
                tbody.appendChild(row);
            });
        }

        renderPaginationBar(customerList, pageMeta, {
            itemLabel: 'pelanggan',
            onPageChange: (nextPage) => {
                currentPage = nextPage;
                renderCustomerList(currentCustomers);
                customerList.closest('.card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            },
            onPageSizeChange: (nextSize) => {
                pageSize = nextSize;
                currentPage = 1;
                renderCustomerList(currentCustomers);
            },
        });
    }

    // Form & Detail View Logic
    function populatePaketDropdown() {
        const paketSelect = document.getElementById('customer-package');
        paketSelect.innerHTML = '<option value="">-- Pilih Paket --</option>';
        allPackages.forEach(pkg => {
            paketSelect.innerHTML += `<option value="${pkg.id}" data-price="${pkg.price}">${pkg.package_name} - ${pkg.speed_mbps} Mbps</option>`;
        });
    }

    function handlePaketChange(event) {
        const selectedOption = event.target.options[event.target.selectedIndex];
        const price = selectedOption.dataset.price || '0';
        document.getElementById('customer-bill').value = price;
    }

    // function openAddForm() {
    //     customerForm.reset();
    //     currentEditingProfileId = null;
    //     modalTitle.textContent = 'Tambah Pelanggan';
    //     saveBtnText.textContent = 'Simpan';
    //     newUserFields.classList.remove('hidden');
    //     editUserFields.classList.add('hidden');
    //     document.getElementById('customer-email').required = true;
    //     document.getElementById('customer-password').required = true;
    //     lastView = 'list';
    //     switchView('form');
    // }

    /**
     * Generator ID Pelanggan Acak 5 Karakter: 2 Huruf Kapital + 3 Angka (contoh: UD417)
     */
    async function generateCustomerIdpl() {
        const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // 24 huruf tanpa I & O
        const getRandomCode = () => {
            const l1 = letters.charAt(Math.floor(Math.random() * letters.length));
            const l2 = letters.charAt(Math.floor(Math.random() * letters.length));
            const num = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
            return `${l1}${l2}${num}`;
        };

        try {
            const { data: existingProfiles, error } = await supabase
                .from('profiles')
                .select('idpl');

            const existingSet = new Set((existingProfiles || []).map(p => p.idpl).filter(Boolean));

            for (let i = 0; i < 50; i++) {
                const candidate = getRandomCode();
                if (!existingSet.has(candidate)) {
                    return candidate;
                }
            }
        } catch (err) {
            console.warn('Gagal cek keunikan IDPL, gunakan generator acak langsung:', err);
        }

        return getRandomCode();
    }

    async function openAddForm() {
        customerForm.reset();
        currentEditingProfileId = null;
        modalTitle.textContent = 'Tambah Pelanggan';
        saveBtnText.textContent = 'Simpan';
        newUserFields.classList.remove('hidden');
        editUserFields.classList.add('hidden');

        const emailInput = document.getElementById('customer-email');
        const passInput = document.getElementById('customer-password');
        emailInput.required = true;
        passInput.required = true;

        // Reset location input & preview
        const quickInput = document.getElementById('quick-location-input');
        if (quickInput) quickInput.value = '';
        const smartFeedback = document.getElementById('smart-loc-feedback');
        if (smartFeedback) smartFeedback.className = 'text-[11px] mt-1 hidden font-medium';
        updateLocationPreview();

        lastView = 'list';
        switchView('form');

        emailInput.placeholder = 'Memuat...';
        passInput.placeholder = 'Memuat...';

        // Auto-generate email unik berbasis ID Pelanggan dan password
        try {
            currentAddIdpl = await generateCustomerIdpl();
            emailInput.value = `${currentAddIdpl.toLowerCase()}@wifi.id`;
            passInput.value = '123456';
        } catch (e) {
            console.error('Error auto-generating credentials:', e);
            currentAddIdpl = await generateCustomerIdpl();
            emailInput.value = `${currentAddIdpl.toLowerCase()}@wifi.id`;
            passInput.value = '123456';
        }
    }


    async function openEditForm(profile) {
        customerForm.reset();
        currentEditingProfileId = profile.id;
        modalTitle.textContent = 'Edit Pelanggan';
        saveBtnText.textContent = 'Update';
        newUserFields.classList.add('hidden');
        editUserFields.classList.remove('hidden');
        document.getElementById('customer-email').required = false;
        document.getElementById('customer-password').required = false;

        // Get user email for editing
        const { data: userEmail } = await supabase.rpc('get_user_email', { user_id: profile.id });

        document.getElementById('customer-name').value = profile.full_name || '';
        document.getElementById('customer-address').value = profile.address || '';
        document.getElementById('customer-whatsapp').value = profile.whatsapp_number || '';
        document.getElementById('customer-status').value = profile.status || 'AKTIF';
        document.getElementById('customer-device').value = profile.device_type || '';
        document.getElementById('customer-ip').value = profile.ip_static_pppoe || '';

        // Populate installation date (convert ISO string to YYYY-MM-DD)
        if (profile.installation_date) {
            const installDate = new Date(profile.installation_date);
            const formattedDate = installDate.toISOString().split('T')[0];
            document.getElementById('customer-installation-date').value = formattedDate;
        } else {
            document.getElementById('customer-installation-date').value = '';
        }

        document.getElementById('customer-latitude').value = profile.latitude || '';
        document.getElementById('customer-longitude').value = profile.longitude || '';
        document.getElementById('edit-customer-email').value = userEmail || '';
        document.getElementById('edit-customer-password').value = '';

        // Reset quick input & update location preview
        const quickInput = document.getElementById('quick-location-input');
        if (quickInput) quickInput.value = '';
        const smartFeedback = document.getElementById('smart-loc-feedback');
        if (smartFeedback) smartFeedback.className = 'text-[11px] mt-1 hidden font-medium';
        updateLocationPreview();

        // Churn Date Logic - Show/Hide and populate based on status
        const churnDateContainer = document.getElementById('churn-date-container');
        const churnDateInput = document.getElementById('customer-churn-date');

        if (profile.status === 'NONAKTIF') {
            churnDateContainer.classList.remove('hidden');
        } else {
            churnDateContainer.classList.add('hidden');
        }

        // Fill churn_date if exists
        churnDateInput.value = profile.churn_date || '';

        const { data: invoice } = await supabase.from('invoices').select('package_id, packages(price)').eq('customer_id', profile.id).order('invoice_period', { ascending: false }).limit(1).single();
        if (invoice) {
            document.getElementById('customer-package').value = invoice.package_id;
            document.getElementById('customer-bill').value = invoice.packages ? invoice.packages.price : '0';
        }

        lastView = 'detail';
        switchView('form');
    }

    async function handleEditFromDetailView() {
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', currentEditingProfileId).single();
        if (profile) openEditForm(profile);
    }

    async function handleDeleteCustomer() {
        if (!currentEditingProfileId) {
            showToast('Data pelanggan tidak ditemukan', 'danger');
            return;
        }

        // Fetch customer data for confirmation
        const { data: profile, error: fetchError } = await supabase
            .from('profiles')
            .select('full_name, idpl')
            .eq('id', currentEditingProfileId)
            .single();

        if (fetchError || !profile) {
            showToast('Gagal mengambil data pelanggan', 'danger');
            return;
        }

        // Confirmation dialog
        const confirmMessage =
            `Nama: ${profile.full_name}\n` +
            `ID: ${profile.idpl}\n\n` +
            `Tindakan ini akan menghapus:\n` +
            `• Akun login (Supabase Auth)\n` +
            `• Data profil pelanggan\n` +
            `• Semua riwayat tagihan\n\n` +
            `Data yang dihapus TIDAK DAPAT dikembalikan!\n\n` +
            `Apakah Anda yakin ingin menghapus pelanggan ini?`;

        if (!await showConfirm(confirmMessage, { title: 'Hapus Pelanggan', variant: 'danger', confirmText: 'Lanjutkan' })) {
            return;
        }

        // Double confirmation for safety
        const finalConfirm = await showConfirm('Konfirmasi terakhir: Yakin ingin melanjutkan penghapusan permanen?', {
            title: 'Konfirmasi Terakhir',
            variant: 'danger',
            confirmText: 'Ya, Hapus Permanen',
        });
        if (!finalConfirm) {
            return;
        }

        try {
            // Show loading state
            const deleteBtn = document.getElementById('delete-customer-icon-btn');
            if (deleteBtn) deleteBtn.disabled = true;

            // Step 1: Delete all invoices (cascade)
            const { error: invoicesError } = await supabase
                .from('invoices')
                .delete()
                .eq('customer_id', currentEditingProfileId);

            if (invoicesError) {
                throw new Error(`Gagal menghapus tagihan: ${invoicesError.message}`);
            }

            // Step 2: Delete profile
            const { error: profileError } = await supabase
                .from('profiles')
                .delete()
                .eq('id', currentEditingProfileId);

            if (profileError) {
                throw new Error(`Gagal menghapus profil: ${profileError.message}`);
            }

            // Step 3: Delete from Supabase Auth (using Edge Function)
            try {
                const { error: authError } = await supabase.functions.invoke('delete-user', {
                    body: { user_id: currentEditingProfileId }
                });

                if (authError) {
                    console.warn('Warning: Gagal menghapus dari Auth (user mungkin sudah terhapus):', authError);
                }
            } catch (authDeleteError) {
                console.warn('Warning: Auth delete error (continuing):', authDeleteError);
                // Continue even if auth delete fails (user might not exist)
            }

            // Success notification
            await showAlert(
                `Pelanggan "${profile.full_name}" berhasil dihapus!\n\nData yang dihapus:\n- Akun login\n- Profil pelanggan\n- Riwayat tagihan`,
                { title: 'Pelanggan Dihapus', variant: 'success' }
            );

            // Reset state and refresh
            currentEditingProfileId = null;
            await fetchData();
            switchView('list');

        } catch (error) {
            console.error('Error deleting customer:', error);
            await showAlert(`Gagal menghapus pelanggan:\n${error.message}`, { title: 'Gagal Menghapus', variant: 'danger' });

            // Re-enable button
            const deleteBtn = document.getElementById('delete-customer-icon-btn');
            if (deleteBtn) deleteBtn.disabled = false;
        }
    }

    async function openDetailView(profileId) {
        lastView = 'list';
        switchView('detail');

        // Tampilkan status loading
        const profileImage = document.getElementById('detail-profile-image');
        const customerName = document.getElementById('detail-customer-name');
        const customerId = document.getElementById('detail-customer-id');

        if (customerName) customerName.textContent = 'Memuat...';
        if (customerId) customerId.textContent = 'Memuat...';

        // 1. Ambil data profil pelanggan
        const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', profileId).single();

        if (error || !profile) {
            console.error('Error fetching profile detail:', error);
            if (customerName) customerName.textContent = 'Gagal memuat data';
            if (customerId) customerId.textContent = 'Error';
            return;
        }

        currentEditingProfileId = profile.id;

        // ==========================================================
        // === PERBAIKAN DIMULAI DI SINI ===
        // ==========================================================

        // 2. Ambil data paket berdasarkan 'package_id' dari profil (SUMBER DATA YANG BENAR)
        let customerPackage = null;
        if (profile.package_id) {
            const { data: packageData, error: packageError } = await supabase
                .from('packages')
                .select('*')
                .eq('id', profile.package_id)
                .single();
            if (!packageError) {
                customerPackage = packageData;
            } else {
                console.error('Error fetching package details:', packageError);
            }
        }

        // 3. Ambil email pengguna
        const { data: userEmail, error: emailError } = await supabase.rpc('get_user_email', { user_id: profile.id });
        if (emailError) console.error('Gagal mengambil email:', emailError);

        // ==========================================================
        // === PERBAIKAN SELESAI ===
        // ==========================================================

        // Update UI dengan data yang sudah benar
        if (profileImage) {
            profileImage.style.backgroundImage = `url('${getCustomerAvatar(profile)}')`;
        }
        if (customerName) customerName.textContent = profile.full_name || '-';
        if (customerId) customerId.textContent = profile.idpl || '-';

        // Update detail elemen menggunakan data paket dari profil
        const detailElements = {
            'detail-idpl': profile.idpl,
            'detail-nama': profile.full_name,
            'detail-alamat': profile.address,
            'detail-whatsapp': profile.whatsapp_number,
            'detail-email': userEmail || '-',
            'detail-paket': customerPackage ? customerPackage.package_name : 'Belum diatur',
            'detail-tagihan': customerPackage ?
                new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(customerPackage.price) :
                'N/A',
            'detail-status': profile.status,
            'detail-tanggal-pasang': (() => {
                if (profile.status === 'NONAKTIF') {
                    return profile.churn_date ? new Date(profile.churn_date).toLocaleDateString('id-ID') : 'Belum diset';
                } else {
                    return profile.installation_date ? new Date(profile.installation_date).toLocaleDateString('id-ID') : '-';
                }
            })(),
            'detail-jenis-perangkat': profile.device_type,
            'detail-ip-static': profile.ip_static_pppoe
        };

        Object.entries(detailElements).forEach(([elementId, value]) => {
            const element = document.getElementById(elementId);
            if (element) {
                element.textContent = value || '-';
            }
        });

        // Handle Location Section
        const locationSection = document.getElementById('location-section');
        const detailLocation = document.getElementById('detail-location');
        const openMapsBtn = document.getElementById('open-maps-btn');

        if (profile.latitude && profile.longitude) {
            locationSection?.classList.remove('hidden');
            if (detailLocation) {
                detailLocation.textContent = `${profile.latitude}, ${profile.longitude}`;
            }
            if (openMapsBtn) {
                const mapsUrl = `https://www.google.com/maps?q=${profile.latitude},${profile.longitude}`;
                openMapsBtn.href = mapsUrl;
                openMapsBtn.classList.remove('hidden');
            }
        } else {
            locationSection?.classList.add('hidden');
        }

        // Update label tanggal (tetap sama)
        const tanggalPasangLabel = document.evaluate("//p[contains(text(), 'TANGGAL PASANG') or contains(text(), 'TANGGAL CABUT')]", document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
        if (tanggalPasangLabel) {
            tanggalPasangLabel.textContent = profile.status === 'NONAKTIF' ? 'TANGGAL CABUT' : 'TANGGAL PASANG';
        }

        // Load tagihan belum lunas (tetap sama)
        const unpaidBillsSection = document.getElementById('unpaid-bills-section');
        if (unpaidBillsSection) {
            unpaidBillsSection.classList.remove('hidden');
        }

        loadUnpaidBills(profile.id);
    }

    async function handleFormSubmit(event) {
        event.preventDefault();
        const saveBtn = document.getElementById('save-customer-btn');
        const isEditing = !!currentEditingProfileId;

        if (isEditing) {
            const confirmed = await showConfirm('Yakin ingin menyimpan perubahan data pelanggan?', {
                title: 'Simpan Perubahan',
                variant: 'primary',
                confirmText: 'Ya, Simpan',
            });
            if (!confirmed) return;
            setButtonLoading(saveBtn, true, 'Update');

            const statusValue = document.getElementById('customer-status').value;
            const churnDateValue = document.getElementById('customer-churn-date').value;
            const gender = 'LAKI-LAKI';
            const photoUrl = 'assets/avatar_male.svg';

            // Get latitude/longitude
            const latitudeValue = document.getElementById('customer-latitude').value.trim();
            const longitudeValue = document.getElementById('customer-longitude').value.trim();

            // Get installation date
            const installationDateInput = document.getElementById('customer-installation-date').value;
            let installationDate = null;
            if (installationDateInput) {
                installationDate = new Date(installationDateInput).toISOString();
            }

            const profileData = {
                full_name: document.getElementById('customer-name').value,
                address: document.getElementById('customer-address').value,
                whatsapp_number: document.getElementById('customer-whatsapp').value,
                gender: gender,
                status: statusValue,
                device_type: document.getElementById('customer-device').value,
                ip_static_pppoe: document.getElementById('customer-ip').value,
                photo_url: photoUrl,
                installation_date: installationDate,
                latitude: latitudeValue ? parseFloat(latitudeValue) : null,
                longitude: longitudeValue ? parseFloat(longitudeValue) : null,
                // Churn Date Logic sesuai saran Gemini AI
                churn_date: statusValue === 'NONAKTIF' ? (churnDateValue || new Date().toISOString().split('T')[0]) : null
            };

            // Update profile data
            const { error: profileError } = await supabase.from('profiles').update(profileData).eq('id', currentEditingProfileId);

            if (profileError) {
                showErrorNotification(profileError.message);
                setButtonLoading(saveBtn, false, 'Update');
                return;
            }

            // Update package if changed
            const newPackageId = document.getElementById('customer-package').value;
            const newAmount = document.getElementById('customer-bill').value;

            // if (newPackageId && newAmount) {
            //     // Get current month invoice period
            //     const now = new Date();
            //     const currentMonthName = new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(now);
            //     const currentYear = now.getFullYear();
            //     const currentPeriod = `${currentMonthName} ${currentYear}`;

            //     // Update current month invoice if exists, or create new one
            //     const { data: existingInvoice } = await supabase
            //         .from('invoices')
            //         .select('id')
            //         .eq('customer_id', currentEditingProfileId)
            //         .eq('invoice_period', currentPeriod)
            //         .single();

            //     if (existingInvoice) {
            //         // Update existing invoice
            //         const { error: invoiceUpdateError } = await supabase
            //             .from('invoices')
            //             .update({
            //                 package_id: parseInt(newPackageId),
            //                 amount: parseFloat(newAmount),
            //                 total_due: parseFloat(newAmount) // TAMBAHAN: total_due sama dengan amount
            //             })
            //             .eq('id', existingInvoice.id);

            //         if (invoiceUpdateError) {
            //             console.error('Error updating invoice:', invoiceUpdateError);
            //         }
            //     } else {
            //         // Create new invoice for current month
            //         const { error: invoiceCreateError } = await supabase
            //             .from('invoices')
            //             .insert({
            //                 customer_id: currentEditingProfileId,
            //                 package_id: parseInt(newPackageId),
            //                 invoice_period: currentPeriod,
            //                 amount: parseFloat(newAmount),
            //                 total_due: parseFloat(newAmount), // TAMBAHAN: total_due sama dengan amount
            //                 status: 'unpaid'
            //             });

            //         if (invoiceCreateError) {
            //             console.error('Error creating invoice:', invoiceCreateError);
            //         }
            //     }
            // }

            if (newPackageId && newAmount) {
                // 1. Update package_id di tabel profiles
                const { error: packageUpdateError } = await supabase
                    .from('profiles')
                    .update({ package_id: parseInt(newPackageId) })
                    .eq('id', currentEditingProfileId);

                if (packageUpdateError) {
                    console.error('Error updating package in profile:', packageUpdateError);
                    showErrorNotification('Gagal memperbarui paket pelanggan: ' + packageUpdateError.message);
                    // Lanjutkan proses meskipun gagal update di profile, karena update invoice lebih penting
                }

                // 2. Update tagihan bulan ini (jika ada)
                const now = new Date();
                const currentMonthName = new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(now);
                const currentYear = now.getFullYear();
                const currentPeriod = `${currentMonthName} ${currentYear}`;

                const { error: invoiceUpdateError } = await supabase
                    .from('invoices')
                    .update({
                        package_id: parseInt(newPackageId),
                        amount: parseFloat(newAmount), // Sisa tagihan
                        total_due: parseFloat(newAmount) // Total tagihan
                    })
                    .eq('customer_id', currentEditingProfileId)
                    .eq('invoice_period', currentPeriod)
                    .eq('status', 'unpaid'); // Hanya update jika belum dibayar

                if (invoiceUpdateError) {
                    console.error('Error updating this month invoice:', invoiceUpdateError);
                    // Tidak perlu menampilkan error jika invoice bulan ini tidak ada
                }
            }

            // Update email and password if provided
            const newEmail = document.getElementById('edit-customer-email').value;
            const newPassword = document.getElementById('edit-customer-password').value;

            if (newEmail || newPassword) {
                const updateData = {};
                if (newEmail) updateData.email = newEmail;
                if (newPassword) updateData.password = newPassword;

                const { data, error: functionError } = await supabase.functions.invoke('update-user-auth', {
                    body: {
                        user_id: currentEditingProfileId,
                        update_data: updateData
                    }
                });

                if (functionError) {
                    showErrorNotification('Data pelanggan diperbarui, tapi gagal mengubah email/password: ' + functionError.message);
                } else if (data && !data.success) {
                    showErrorNotification('Gagal mengubah email/password: ' + data.message);
                } else {
                    showSuccessNotification('Data pelanggan dan kredensial berhasil diperbarui!');
                }
            } else {
                showSuccessNotification('Data pelanggan berhasil diperbarui!');
            }

            await fetchData();
            openDetailView(currentEditingProfileId);
            setButtonLoading(saveBtn, false, 'Update');

        } else {
            // Add Logic
            const gender = 'LAKI-LAKI';
            const photoUrl = 'assets/avatar_male.svg';

            // Gunakan ID Pelanggan yang sinkron dengan email, atau generate baru
            let idpl = currentAddIdpl;
            const emailVal = document.getElementById('customer-email').value.trim();
            const matchWifi = emailVal.match(/^([a-z0-9]+)@wifi\.id$/i);
            if (matchWifi) {
                idpl = matchWifi[1].toUpperCase();
            } else if (!idpl) {
                idpl = await generateCustomerIdpl();
            }
            currentAddIdpl = null;
            console.log('Final IDPL for Customer:', idpl);

            // Get latitude/longitude
            const latitudeValue = document.getElementById('customer-latitude').value.trim();
            const longitudeValue = document.getElementById('customer-longitude').value.trim();

            // Get installation date (use input value or default to today)
            const installationDateInput = document.getElementById('customer-installation-date').value;
            let installationDate;
            if (installationDateInput) {
                // Convert from YYYY-MM-DD to ISO string
                installationDate = new Date(installationDateInput).toISOString();
            } else {
                // Default to today
                installationDate = new Date().toISOString();
            }

            const customerData = {
                email: document.getElementById('customer-email').value,
                password: document.getElementById('customer-password').value,
                full_name: document.getElementById('customer-name').value,
                address: document.getElementById('customer-address').value,
                whatsapp_number: document.getElementById('customer-whatsapp').value,
                gender: gender,
                status: document.getElementById('customer-status').value,
                device_type: document.getElementById('customer-device').value,
                ip_static_pppoe: document.getElementById('customer-ip').value,
                photo_url: photoUrl,
                idpl: idpl,
                installation_date: installationDate,
                package_id: parseInt(document.getElementById('customer-package').value),
                amount: parseFloat(document.getElementById('customer-bill').value),
                latitude: latitudeValue ? parseFloat(latitudeValue) : null,
                longitude: longitudeValue ? parseFloat(longitudeValue) : null
            };

            if (!customerData.email || !customerData.password || !customerData.package_id) {
                showErrorNotification("Email, Password, dan Paket harus diisi.");
                return;
            }
            if (isNaN(customerData.package_id) || customerData.package_id <= 0) {
                showErrorNotification("Paket harus dipilih dengan benar.");
                return;
            }
            if (isNaN(customerData.amount) || customerData.amount <= 0) {
                showErrorNotification("Tagihan bulanan harus berupa angka yang valid.");
                return;
            }
            if (customerData.password.length < 6) {
                showErrorNotification("Password harus terdiri dari minimal 6 karakter.");
                return;
            }

            setButtonLoading(saveBtn, true, 'Simpan');

            // Debug: Log data yang akan dikirim
            console.log('Customer data to be sent:', customerData);

            const { data, error } = await supabase.functions.invoke('create-customer', { body: customerData });

            // Debug: Log response
            console.log('Supabase function response:', { data, error });

            if (error) {
                console.error('Supabase function error:', error);
                showErrorNotification(`Error: ${error.message}`);
            } else if (data && data.error) {
                console.error('Function returned error:', data.error);
                showErrorNotification(`Error: ${data.error}`);
            } else {
                showSuccessNotification(data?.message || 'Pelanggan berhasil ditambahkan!');
                await fetchData();
                switchView('list');
            }
            setButtonLoading(saveBtn, false, 'Simpan');
        }
    }

    // UI Helpers (Native Stisla v3)
    function showLoading() {
        customerList.innerHTML = `
            <div class="p-4 flex flex-col gap-3">
                ${Array(5).fill('').map(() => `
                    <div class="flex items-center gap-3 py-2">
                        <div class="selinggo-skeleton" style="width: 2.25rem; height: 2.25rem; border-radius: 9999px; flex-shrink: 0;"></div>
                        <div class="flex-1 flex flex-col gap-2">
                            <div class="selinggo-skeleton" style="width: 40%; height: 0.875rem;"></div>
                            <div class="selinggo-skeleton" style="width: 24%; height: 0.7rem;"></div>
                        </div>
                        <div class="selinggo-skeleton" style="width: 4rem; height: 1.4rem; border-radius: 9999px;"></div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    async function loadUnpaidBills(profileId) {
        const unpaidBillsList = document.getElementById('unpaid-bills-list');
        unpaidBillsList.innerHTML = '<p class="text-sm text-muted-foreground">Memuat tagihan...</p>';

        const { data, error } = await supabase.from('invoices').select('*, profiles!inner(*), packages(price)').eq('customer_id', profileId).eq('status', 'unpaid');

        if (error) {
            unpaidBillsList.innerHTML = `<p class="text-sm" style="color: var(--color-danger);">Gagal memuat tagihan.</p>`;
            return;
        }

        if (data.length > 0) {
            unpaidBillsList.innerHTML = '';
            data.forEach(bill => {
                unpaidBillsList.innerHTML += `
                    <div class="selinggo-list-item">
                        <div>
                            <div class="font-medium text-sm">${bill.profiles.full_name || '-'}</div>
                            <div class="text-xs text-muted-foreground">${bill.invoice_period || '-'}</div>
                        </div>
                        <span class="badge badge--soft badge--warning selinggo-num">${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(bill.packages ? bill.packages.price : bill.amount)}</span>
                    </div>`;
            });
        } else {
            unpaidBillsList.innerHTML = '<p class="text-sm text-muted-foreground">Tidak ada tagihan yang belum dibayar.</p>';
        }
    }

    function setButtonLoading(button, isLoading, originalText) {
        const span = button.querySelector('span');
        if (span) {
            button.disabled = isLoading;
            span.textContent = isLoading ? 'Memproses...' : originalText;
        }
    }

    function showSuccessNotification(message) { showToast(message, 'success'); }
    function showErrorNotification(message) { showToast(message, 'danger'); }

    async function handleExportCSV() {
        try {
            // 1. Fetch all customer profiles with package details
            const { data: profiles, error } = await supabase
                .from('profiles')
                .select('*, packages(price)')
                .eq('role', 'USER')
                .order('created_at', { ascending: true });

            if (error) throw error;

            if (!profiles || profiles.length === 0) {
                showToast('Tidak ada data pelanggan untuk diexport.', 'info');
                return;
            }

            // 2. Fetch user emails gracefully with Promise.allSettled
            const emailResults = await Promise.allSettled(
                profiles.map(p =>
                    supabase.rpc('get_user_email', { user_id: p.id })
                        .then(res => res.data || '')
                        .catch(() => '')
                )
            );
            const emails = emailResults.map(r => (r.status === 'fulfilled' && r.value) ? r.value : '');

            // 3. Header columns (tanpa gender)
            const headers = [
                'email', 'password', 'full_name', 'address', 'whatsapp_number',
                'status', 'package_id', 'amount', 'installation_date',
                'latitude', 'longitude', 'device_type', 'ip_static_pppoe'
            ];

            // 4. Map profiles to rows
            const rows = profiles.map((p, idx) => {
                const email = emails[idx] || '';
                const password = ''; // Passwords stored as hashes in DB, exported as empty string
                const fullName = p.full_name || '';
                const address = p.address || '';
                const whatsapp = p.whatsapp_number || '';
                const status = p.status || 'AKTIF';
                const packageId = p.package_id || '';
                const amount = p.packages ? p.packages.price : (p.amount || '');
                const installDate = p.installation_date ? new Date(p.installation_date).toISOString().split('T')[0] : '';
                const lat = p.latitude || '';
                const lng = p.longitude || '';
                const device = p.device_type || '';
                const ip = p.ip_static_pppoe || '';

                return [
                    email, password, fullName, address, whatsapp,
                    status, packageId, amount, installDate,
                    lat, lng, device, ip
                ];
            });

            // 5. Build CSV text with proper escaping
            const csvRows = [
                headers.join(','),
                ...rows.map(row =>
                    row.map(field => {
                        const str = String(field ?? '');
                        if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
                            return `"${str.replace(/"/g, '""')}"`;
                        }
                        return str;
                    }).join(',')
                )
            ];

            const csvString = csvRows.join('\r\n');

            // 6. Download CSV file with UTF-8 BOM
            const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const now = new Date();
            const dateStr = now.toISOString().split('T')[0];

            link.href = url;
            link.download = `data_pelanggan_${dateStr}.csv`;
            document.body.appendChild(link);
            link.click();
            setTimeout(() => {
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            }, 200);

        } catch (err) {
            console.error('Error exporting CSV:', err);
            showToast('Gagal mengeksport data CSV: ' + err.message, 'danger');
        }
    }

    // ==========================================
    // Fitur Lokasi Otomatis & Interactive Map Picker
    // ==========================================
    let leafletMap = null;
    let mapMarker = null;

    function showLocationToast(message, type = 'success') {
        const variant = type === 'error' ? 'danger' : (type === 'success' ? 'success' : 'info');
        showToast(message, variant, 3200);
    }

    function parseLocationInput(text) {
        if (!text || typeof text !== 'string') return null;
        text = text.trim();
        if (!text) return null;

        // 1. Format @lat,lng (contoh URL desktop Google Maps)
        const atMatch = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
        if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };

        // 2. Query parameter q=lat,lng atau ll=lat,lng
        const qMatch = text.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/);
        if (qMatch) return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };

        // 3. Format koordinat biasa: "-6.9174639, 107.6191228" atau "-6.9174639 107.6191228"
        const coordMatch = text.match(/(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/);
        if (coordMatch) return { lat: parseFloat(coordMatch[1]), lng: parseFloat(coordMatch[2]) };

        return null;
    }

    function updateLocationPreview() {
        const latInput = document.getElementById('customer-latitude');
        const lngInput = document.getElementById('customer-longitude');
        const previewLink = document.getElementById('btn-view-gmaps');
        const statusText = document.getElementById('loc-status-text');

        const latVal = latInput?.value?.trim();
        const lngVal = lngInput?.value?.trim();

        if (latVal && lngVal && !isNaN(parseFloat(latVal)) && !isNaN(parseFloat(lngVal))) {
            const url = `https://www.google.com/maps?q=${latVal},${lngVal}`;
            if (previewLink) {
                previewLink.href = url;
                previewLink.classList.remove('hidden');
            }
            if (statusText) {
                statusText.textContent = `📍 Titik: ${parseFloat(latVal).toFixed(5)}, ${parseFloat(lngVal).toFixed(5)}`;
                statusText.className = 'text-xs text-emerald-600 font-semibold';
            }
        } else {
            if (previewLink) previewLink.classList.add('hidden');
            if (statusText) {
                statusText.textContent = 'Otomatis GPS atau ketik manual';
                statusText.className = 'text-xs text-gray-500';
            }
        }
    }

    function initLocationPicker() {
        const btnGetLoc = document.getElementById('btn-get-current-loc');
        const btnOpenMap = document.getElementById('btn-open-map-picker');
        const quickInput = document.getElementById('quick-location-input');
        const btnPaste = document.getElementById('btn-paste-smart-loc');
        const feedback = document.getElementById('smart-loc-feedback');
        const latInput = document.getElementById('customer-latitude');
        const lngInput = document.getElementById('customer-longitude');

        // Listener input lat/lng manual
        latInput?.addEventListener('input', updateLocationPreview);
        lngInput?.addEventListener('input', updateLocationPreview);

        // 1. Ambil Lokasi GPS (1-Klik)
        btnGetLoc?.addEventListener('click', () => {
            if (!navigator.geolocation) {
                showLocationToast('Browser tidak mendukung GPS Geolocation.', 'error');
                return;
            }

            const btnText = document.getElementById('btn-get-loc-text');
            const originalText = btnText ? btnText.textContent : '';
            if (btnText) btnText.textContent = 'Mencari GPS...';
            btnGetLoc.disabled = true;

            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    btnGetLoc.disabled = false;
                    if (btnText) btnText.textContent = originalText;

                    const lat = pos.coords.latitude.toFixed(7);
                    const lng = pos.coords.longitude.toFixed(7);
                    if (latInput) latInput.value = lat;
                    if (lngInput) lngInput.value = lng;
                    updateLocationPreview();

                    showLocationToast(`📍 Lokasi GPS berhasil didapatkan! (Akurasi: ±${pos.coords.accuracy.toFixed(1)}m)`, 'success');
                },
                (err) => {
                    btnGetLoc.disabled = false;
                    if (btnText) btnText.textContent = originalText;
                    let msg = 'Gagal mengakses GPS: ' + err.message;
                    if (err.code === 1) msg = 'Izin akses lokasi ditolak oleh browser/pengguna.';
                    else if (err.code === 2) msg = 'Posisi GPS tidak ditemukan. Pastikan GPS aktif.';
                    else if (err.code === 3) msg = 'Waktu permintaan GPS habis (timeout).';
                    showLocationToast(msg, 'error');
                },
                { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
            );
        });

        // 2. Smart Paste Handler
        function handleSmartParse(text) {
            const result = parseLocationInput(text);
            if (result) {
                if (latInput) latInput.value = result.lat.toFixed(7);
                if (lngInput) lngInput.value = result.lng.toFixed(7);
                updateLocationPreview();

                if (feedback) {
                    feedback.textContent = `✓ Koordinat berhasil dideteksi: ${result.lat}, ${result.lng}`;
                    feedback.className = 'text-[11px] mt-1 text-emerald-600 font-semibold block';
                }
                showLocationToast('Koordinat berhasil diekstrak!', 'success');
                return true;
            } else {
                if (feedback) {
                    feedback.textContent = '✗ Format link / koordinat tidak dikenali';
                    feedback.className = 'text-[11px] mt-1 text-red-500 font-medium block';
                }
                return false;
            }
        }

        quickInput?.addEventListener('input', (e) => {
            const val = e.target.value.trim();
            if (val.length > 5) handleSmartParse(val);
        });

        quickInput?.addEventListener('paste', (e) => {
            setTimeout(() => {
                const val = quickInput.value.trim();
                if (val) handleSmartParse(val);
            }, 50);
        });

        btnPaste?.addEventListener('click', async () => {
            try {
                if (navigator.clipboard && navigator.clipboard.readText) {
                    const text = await navigator.clipboard.readText();
                    if (text) {
                        if (quickInput) quickInput.value = text;
                        handleSmartParse(text);
                        return;
                    }
                }
            } catch (_) {}

            const val = quickInput?.value?.trim();
            if (val) {
                handleSmartParse(val);
            } else {
                showLocationToast('Silakan ketik atau tempel link/koordinat di kotak.', 'info');
                quickInput?.focus();
            }
        });

        // 3. Map Picker Modal (Leaflet)
        const mapModal = document.getElementById('map-picker-modal');
        const btnCloseMap = document.getElementById('btn-close-map-modal');
        const btnConfirmMap = document.getElementById('btn-confirm-map-loc');
        const btnModalMyLoc = document.getElementById('btn-modal-my-loc');
        const modalCoordsDisplay = document.getElementById('modal-coords-display');

        let selectedLat = null;
        let selectedLng = null;

        function setMapSelection(lat, lng, updateMap = false) {
            selectedLat = lat;
            selectedLng = lng;

            if (modalCoordsDisplay) {
                modalCoordsDisplay.textContent = `📍 ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
            }

            if (window.L && leafletMap) {
                if (!mapMarker) {
                    mapMarker = L.marker([lat, lng], { draggable: true }).addTo(leafletMap);
                    mapMarker.on('dragend', (e) => {
                        const pos = e.target.getLatLng();
                        setMapSelection(pos.lat, pos.lng, false);
                    });
                } else {
                    mapMarker.setLatLng([lat, lng]);
                }

                if (updateMap) {
                    leafletMap.setView([lat, lng], 16);
                }
            }
        }

        btnOpenMap?.addEventListener('click', () => {
            if (!mapModal) return;
            mapModal.classList.remove('hidden');

            const currentLat = parseFloat(latInput?.value);
            const currentLng = parseFloat(lngInput?.value);

            const hasValidCoords = !isNaN(currentLat) && !isNaN(currentLng);
            const initLat = hasValidCoords ? currentLat : -6.2088;
            const initLng = hasValidCoords ? currentLng : 106.8456;
            const initZoom = hasValidCoords ? 16 : 12;

            setTimeout(() => {
                if (window.L) {
                    if (!leafletMap) {
                        leafletMap = L.map('leaflet-map-container').setView([initLat, initLng], initZoom);
                        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                            maxZoom: 19,
                            attribution: '© OpenStreetMap contributors'
                        }).addTo(leafletMap);

                        leafletMap.on('click', (e) => {
                            setMapSelection(e.latlng.lat, e.latlng.lng, false);
                        });
                    } else {
                        leafletMap.invalidateSize();
                        leafletMap.setView([initLat, initLng], initZoom);
                    }

                    if (hasValidCoords) {
                        setMapSelection(initLat, initLng, true);
                    } else {
                        // Coba ambil GPS user untuk memusatkan peta
                        if (navigator.geolocation) {
                            navigator.geolocation.getCurrentPosition(
                                (pos) => {
                                    setMapSelection(pos.coords.latitude, pos.coords.longitude, true);
                                },
                                () => {
                                    setMapSelection(initLat, initLng, false);
                                },
                                { timeout: 5000 }
                            );
                        } else {
                            setMapSelection(initLat, initLng, false);
                        }
                    }
                } else {
                    showLocationToast('Library Peta sedang dimuat, mohon tunggu sebentar...', 'info');
                }
            }, 150);
        });

        btnCloseMap?.addEventListener('click', () => {
            mapModal?.classList.add('hidden');
        });

        btnModalMyLoc?.addEventListener('click', () => {
            if (!navigator.geolocation) return;
            btnModalMyLoc.textContent = 'Mencari...';
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    btnModalMyLoc.textContent = '📍 Lokasi Saya';
                    setMapSelection(pos.coords.latitude, pos.coords.longitude, true);
                },
                (err) => {
                    btnModalMyLoc.textContent = '📍 Lokasi Saya';
                    showLocationToast('Gagal mengambil lokasi GPS: ' + err.message, 'error');
                },
                { enableHighAccuracy: true, timeout: 10000 }
            );
        });

        btnConfirmMap?.addEventListener('click', () => {
            if (selectedLat != null && selectedLng != null) {
                if (latInput) latInput.value = selectedLat.toFixed(7);
                if (lngInput) lngInput.value = selectedLng.toFixed(7);
                updateLocationPreview();
                mapModal?.classList.add('hidden');
                showLocationToast('Titik lokasi berhasil diterapkan!', 'success');
            } else {
                showLocationToast('Silakan klik di peta terlebih dahulu untuk memilih titik.', 'error');
            }
        });
    }
});
