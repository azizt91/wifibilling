// dashboard.js (Supabase version - Stisla v3 Meridian UI aligned with spreadsheet-selinggonet)
import { supabase } from './supabase-client.js';
import { requireRole, initLogout } from './auth.js?v=6';
import { addNotificationIconToHeader, initNotificationBadge } from './notification-badge.js';

document.addEventListener('DOMContentLoaded', async function () {
    // Ensure the user is an ADMIN, otherwise redirect.
    const user = await requireRole('ADMIN');
    if (!user) return;

    initLogout('dashboard-logout-btn');
    initLogout('sidebar-logout-btn');
    populateUserInfo(user);

    // Inisialisasi ikon notifikasi dan badge
    addNotificationIconToHeader();
    initNotificationBadge(user.id);

    async function populateUserInfo(user) {
        const userGreeting = document.getElementById('user-greeting');
        const userEmail = document.getElementById('user-email');
        const topbarUserName = document.getElementById('topbar-user-name');
        const topbarUserHead = document.getElementById('topbarUserHead');
        const userAvatarImg = document.getElementById('user-avatar-img');
        const userAvatarFallback = document.getElementById('user-avatar-fallback');

        if (userEmail) userEmail.textContent = user.email || '';

        try {
            const { data: profile, error } = await supabase
                .from('profiles')
                .select('full_name, photo_url, role')
                .eq('id', user.id)
                .single();

            if (error) throw error;

            const displayName = (profile && profile.full_name) ? profile.full_name : 'Admin';
            const initials = displayName
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part.charAt(0).toUpperCase())
                .join('') || 'A';

            if (userGreeting) {
                userGreeting.textContent = '';
                userGreeting.appendChild(document.createTextNode('Halo, '));
                const nameSpan = document.createElement('span');
                nameSpan.textContent = displayName;
                userGreeting.appendChild(nameSpan);
                userGreeting.appendChild(document.createTextNode(' 👋'));
            }
            if (topbarUserName) topbarUserName.textContent = displayName;
            if (topbarUserHead) topbarUserHead.textContent = displayName;
            if (userAvatarFallback) userAvatarFallback.textContent = initials;

            if (profile && profile.photo_url && !profile.photo_url.includes('sb-admin-pro.startbootstrap.com') && userAvatarImg) {
                userAvatarImg.src = profile.photo_url;
                userAvatarImg.classList.remove('avatar__image--hidden');
                userAvatarImg.onerror = () => userAvatarImg.classList.add('avatar__image--hidden');
            }
        } catch (error) {
            console.error('Error fetching user profile:', error);
            if (userGreeting) userGreeting.textContent = 'Halo, Admin 👋';
        }
    }

    const filterBulan = document.getElementById('filter-bulan');
    const filterTahun = document.getElementById('filter-tahun');
    const cardsContainer = document.getElementById('cards-container');
    const chartsWrapper = document.getElementById('charts-wrapper');
    const chartsSkeletonContainer = document.getElementById('charts-skeleton-container');

    let nominalVisibility = {
        profit: localStorage.getItem('visibility_profit') !== 'false',
        pendapatan: localStorage.getItem('visibility_pendapatan') !== 'false',
        pengeluaran: localStorage.getItem('visibility_pengeluaran') !== 'false'
    };

    let lastChartsData = null;

    const EYE_OPEN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3.275 15.296C2.425 14.192 2 13.639 2 12c0-1.64.425-2.191 1.275-3.296C4.972 6.5 7.818 4 12 4s7.028 2.5 8.725 4.704C21.575 9.81 22 10.361 22 12c0 1.64-.425 2.191-1.275 3.296C19.028 17.5 16.182 20 12 20s-7.028-2.5-8.725-4.704Z"/><path d="M15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0Z"/></g></svg>`;
    const EYE_CLOSED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M2 12s3.5-7 10-7s10 7 10 7s-3.5 7-10 7s-10-7-10-7Z" opacity=".4"/><path d="m3 3l18 18"/><path d="M10.584 10.587a2 2 0 0 0 2.828 2.83"/></g></svg>`;

    const CARD_ICONS = {
        profit: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path stroke-linecap="round" d="M12 17v1m0-12v1m3 2.5C15 8.12 13.657 7 12 7S9 8.12 9 9.5s1.343 2.5 3 2.5s3 1.12 3 2.5s-1.343 2.5-3 2.5s-3-1.12-3-2.5"/></g></svg>`,
        pendapatan: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 12c0-4.714 0-7.071 1.464-8.536C4.93 2 7.286 2 12 2s7.071 0 8.535 1.464C22 4.93 22 7.286 22 12s0 7.071-1.465 8.535C19.072 22 16.714 22 12 22s-7.071 0-8.536-1.465C2 19.072 2 16.714 2 12Z"/><path stroke-linecap="round" stroke-linejoin="round" d="m7 14l2.293-2.293a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 0 1.414 0L17 10m0 0v2.5m0-2.5h-2.5"/></g></svg>`,
        pengeluaran: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 12c0-4.714 0-7.071 1.464-8.536C4.93 2 7.286 2 12 2s7.071 0 8.535 1.464C22 4.93 22 7.286 22 12s0 7.071-1.465 8.535C19.072 22 16.714 22 12 22s-7.071 0-8.536-1.465C2 19.072 2 16.714 2 12Z"/><path stroke-linecap="round" stroke-linejoin="round" d="m7 10l2.293 2.293a1 1 0 0 0 1.414 0l1.586-1.586a1 1 0 0 1 1.414 0L17 14m0 0v-2.5m0 2.5h-2.5"/></g></svg>`,
        active_customers: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="6" r="4"/><path d="M15 9a3 3 0 1 0 0-6"/><ellipse cx="9" cy="17" rx="7" ry="4"/><path stroke-linecap="round" d="M18 14c1.754.385 3 1.359 3 2.5c0 1.03-1.014 1.923-2.5 2.37"/></g></svg>`,
        inactive_customers: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="6" r="4"/><path stroke-linecap="round" d="M15 20.615c-.91.247-1.926.385-3 .385c-4.418 0-8-1.79-8-4s3.582-4 8-4c1.074 0 2.09.138 3 .385M18 16l3 3m0-3l-3 3"/></g></svg>`,
        unpaid: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l2.5 2.5"/></g></svg>`,
        paid: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path stroke-linecap="round" stroke-linejoin="round" d="m8.5 12.5l2 2l5-5"/></g></svg>`,
        arrowRight: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 12h16m0 0l-6-6m6 6l-6 6"/></svg>`
    };

    populateFilters();
    initializeEventListeners();
    showLoading();
    showChartsLoading();
    fetchDashboardStats();

    function populateFilters() {
        const namaBulan = [
            'Semua Bulan', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
            'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
        ];
        const sekarang = new Date();
        const bulanIni = sekarang.getMonth() + 1;
        const tahunIni = sekarang.getFullYear();

        namaBulan.forEach((bulan, index) => {
            const option = document.createElement('option');
            option.value = index;
            option.textContent = bulan;
            if (index === bulanIni) option.selected = true;
            filterBulan.appendChild(option);
        });

        for (let i = 0; i < 4; i++) {
            const tahun = tahunIni - i;
            const option = document.createElement('option');
            option.value = tahun;
            option.textContent = tahun;
            filterTahun.appendChild(option);
        }
    }

    function initializeEventListeners() {
        filterBulan.addEventListener('change', fetchDashboardStats);
        filterTahun.addEventListener('change', fetchDashboardStats);

        window.addEventListener('stisla:themechange', () => {
            if (lastChartsData) renderCharts(lastChartsData);
        });
    }

    async function fetchDashboardStats() {
        const month_filter = parseInt(filterBulan.value, 10);
        const year_filter = parseInt(filterTahun.value, 10);

        if (!document.querySelector('.skeleton-card')) {
            showLoading();
        }

        try {
            const { data: stats, error } = await supabase.rpc('get_dashboard_stats', {
                p_month: month_filter,
                p_year: year_filter
            });

            if (error) throw new Error(`Supabase RPC Error: ${error.message}`);

            let finalChartsData = null;
            try {
                const { data: rpcData, error: rpcError } = await supabase.rpc('get_dashboard_charts_data', {
                    p_months: 6
                });
                if (!rpcError && rpcData && rpcData.customer_total_chart) {
                    finalChartsData = rpcData;
                } else if (rpcError) {
                    console.warn('RPC charts error (falling back to direct query):', rpcError.message);
                }
            } catch (err) {
                console.warn('RPC charts call exception:', err);
            }

            if (!finalChartsData) {
                finalChartsData = await generateClientChartsData(6);
            }

            hideLoading();
            displayStats(stats[0] || {});

            if (finalChartsData) {
                lastChartsData = finalChartsData;
                renderCharts(finalChartsData);
            }
            hideChartsLoading();
        } catch (error) {
            console.error('Error fetching dashboard stats:', error);
            hideLoading();
            hideChartsLoading();
            cardsContainer.innerHTML = `
                <div class="col-span-12">
                    <div class="card">
                        <div class="card__body text-center py-8">
                            <p class="text-sm" style="color: var(--color-danger);">Gagal memuat data: ${error.message}</p>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    function toggleNominalVisibility(cardType) {
        nominalVisibility[cardType] = !nominalVisibility[cardType];
        localStorage.setItem(`visibility_${cardType}`, nominalVisibility[cardType]);

        const valueElement = document.getElementById(`value-${cardType}`);
        const eyeIcon = document.getElementById(`eye-icon-${cardType}`);

        if (valueElement && eyeIcon) {
            if (nominalVisibility[cardType]) {
                valueElement.textContent = valueElement.dataset.originalValue;
                eyeIcon.innerHTML = EYE_OPEN_SVG;
            } else {
                valueElement.textContent = 'Rp ...';
                eyeIcon.innerHTML = EYE_CLOSED_SVG;
            }
        }
    }

    function displayStats(stats) {
        cardsContainer.innerHTML = '';

        const formatter = new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        });

        const selectedMonth = filterBulan.value;
        const selectedYear = filterTahun.value;

        const unpaidLink = `tagihan.html?status=unpaid&bulan=${selectedMonth}&tahun=${selectedYear}`;
        const paidLink = `tagihan.html?status=paid&bulan=${selectedMonth}&tahun=${selectedYear}`;
        const activeCustomersLink = `pelanggan.html?status=AKTIF`;
        const inactiveCustomersLink = `pelanggan.html?status=NONAKTIF`;

        const activeCount = Number(stats.active_customers || 0);
        const inactiveCount = Number(stats.inactive_customers || 0);
        const totalCustomers = activeCount + inactiveCount;
        const activePct = totalCustomers > 0 ? Math.round((activeCount / totalCustomers) * 100) : 0;
        const inactivePct = totalCustomers > 0 ? Math.round((inactiveCount / totalCustomers) * 100) : 0;

        const unpaidCount = Number(stats.unpaid_invoices_count || 0);
        const paidCount = Number(stats.paid_invoices_count || 0);
        const totalInvoices = unpaidCount + paidCount;
        const paidPct = totalInvoices > 0 ? Math.round((paidCount / totalInvoices) * 100) : 0;
        const unpaidPct = totalInvoices > 0 ? Math.round((unpaidCount / totalInvoices) * 100) : 0;

        const statsCards = [
            {
                label: 'Profit Bersih',
                value: formatter.format(stats.profit || 0),
                icon: CARD_ICONS.profit,
                tone: 'primary',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-4',
                hideToggle: true,
                cardType: 'profit',
                isCurrency: true
            },
            {
                label: 'Total Pendapatan',
                value: formatter.format(stats.total_revenue || 0),
                icon: CARD_ICONS.pendapatan,
                tone: 'success',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-4',
                hideToggle: true,
                cardType: 'pendapatan',
                isCurrency: true
            },
            {
                label: 'Total Pengeluaran',
                value: formatter.format(stats.total_expenses || 0),
                icon: CARD_ICONS.pengeluaran,
                tone: 'danger',
                colClass: 'col-span-12 sm:col-span-12 xl:col-span-4',
                hideToggle: true,
                cardType: 'pengeluaran',
                isCurrency: true
            },
            {
                label: 'Pelanggan Aktif',
                value: activeCount.toLocaleString('id-ID'),
                icon: CARD_ICONS.active_customers,
                tone: 'success',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-3',
                badgeText: `${activePct}%`,
                badgeTone: 'success',
                link: activeCustomersLink,
                footerHint: 'Kelola pelanggan aktif'
            },
            {
                label: 'Pelanggan Tdk Aktif',
                value: inactiveCount.toLocaleString('id-ID'),
                icon: CARD_ICONS.inactive_customers,
                tone: 'warning',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-3',
                badgeText: `${inactivePct}%`,
                badgeTone: 'warning',
                link: inactiveCustomersLink,
                footerHint: 'Lihat pelanggan nonaktif'
            },
            {
                label: 'Belum Dibayar',
                value: unpaidCount.toLocaleString('id-ID'),
                icon: CARD_ICONS.unpaid,
                tone: 'danger',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-3',
                badgeText: `${unpaidPct}%`,
                badgeTone: 'danger',
                link: unpaidLink,
                footerHint: 'Lihat tagihan tertunggak'
            },
            {
                label: 'Lunas Bulan Ini',
                value: paidCount.toLocaleString('id-ID'),
                icon: CARD_ICONS.paid,
                tone: 'info',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-3',
                badgeText: `${paidPct}%`,
                badgeTone: 'info',
                link: paidLink,
                footerHint: 'Lihat tagihan lunas'
            }
        ];

        statsCards.forEach((card) => {
            const colEl = document.createElement('div');
            colEl.className = card.colClass;

            const isVisible = card.hideToggle ? nominalVisibility[card.cardType] : true;
            const displayValue = isVisible ? card.value : 'Rp ...';
            const eyeIconSVG = isVisible ? EYE_OPEN_SVG : EYE_CLOSED_SVG;

            const rightControl = card.hideToggle
                ? `<button type="button" class="button button--ghost button--neutral button--icon-only button--sm" id="eye-btn-${card.cardType}" aria-label="Tampilkan atau sembunyikan nominal" title="Tampilkan / sembunyikan nominal"><span id="eye-icon-${card.cardType}">${eyeIconSVG}</span></button>`
                : (card.badgeText ? `<span class="badge badge--soft badge--${card.badgeTone}">${card.badgeText}</span>` : '');

            const valueClass = card.isCurrency ? 'stat__value--currency' : 'stat__value--count';
            const valueIdAttr = card.cardType ? `id="value-${card.cardType}"` : '';

            colEl.innerHTML = `
                <div class="card card--stat ${card.link ? 'card--clickable' : ''}">
                    <div class="card__body">
                        <div class="flex justify-between items-center">
                            <span class="icon-box icon-box--${card.tone} icon-box--lg">${card.icon}</span>
                            ${rightControl}
                        </div>
                        <div class="stat">
                            <div class="${valueClass}" ${valueIdAttr} data-original-value="${card.value}">${displayValue}</div>
                            <div class="stat__label text-eyebrow">${card.label}</div>
                        </div>
                        ${card.link ? `
                            <div class="stat-card-footer">
                                <span>${card.footerHint}</span>
                                <span class="stat-card-footer__link">Detail ${CARD_ICONS.arrowRight}</span>
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;

            if (card.hideToggle) {
                const eyeBtn = colEl.querySelector(`#eye-btn-${card.cardType}`);
                if (eyeBtn) {
                    eyeBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        toggleNominalVisibility(card.cardType);
                    });
                }
            }

            if (card.link) {
                const cardEl = colEl.querySelector('.card');
                cardEl.addEventListener('click', () => {
                    window.location.href = card.link;
                });
            }

            cardsContainer.appendChild(colEl);
        });
    }

    function showLoading() {
        cardsContainer.innerHTML = '';
        const colClasses = [
            'col-span-12 sm:col-span-6 xl:col-span-4',
            'col-span-12 sm:col-span-6 xl:col-span-4',
            'col-span-12 sm:col-span-12 xl:col-span-4',
            'col-span-12 sm:col-span-6 xl:col-span-3',
            'col-span-12 sm:col-span-6 xl:col-span-3',
            'col-span-12 sm:col-span-6 xl:col-span-3',
            'col-span-12 sm:col-span-6 xl:col-span-3'
        ];

        colClasses.forEach((cls) => {
            const colEl = document.createElement('div');
            colEl.className = `${cls} skeleton-card`;
            colEl.innerHTML = `
                <div class="card card--stat">
                    <div class="card__body">
                        <div class="flex justify-between items-center">
                            <div class="selinggo-skeleton selinggo-skeleton--circle" style="width: 2.75rem; height: 2.75rem;"></div>
                            <div class="selinggo-skeleton" style="width: 3rem; height: 1.5rem;"></div>
                        </div>
                        <div class="stat" style="margin-top: 0.5rem;">
                            <div class="selinggo-skeleton" style="width: 65%; height: 2rem;"></div>
                            <div class="selinggo-skeleton" style="width: 45%; height: 0.875rem; margin-top: 0.35rem;"></div>
                        </div>
                    </div>
                </div>
            `;
            cardsContainer.appendChild(colEl);
        });
    }

    function hideLoading() {
        document.querySelectorAll('.skeleton-card').forEach((card) => card.remove());
    }

    function showChartsLoading() {
        chartsSkeletonContainer.innerHTML = '';
        chartsWrapper.style.display = 'none';
        chartsSkeletonContainer.style.display = 'grid';

        for (let i = 0; i < 4; i++) {
            const col = document.createElement('div');
            col.className = 'col-span-12 lg:col-span-6';
            col.innerHTML = `
                <div class="card">
                    <div class="card__header">
                        <div class="selinggo-skeleton" style="width: 38%; height: 1.1rem;"></div>
                    </div>
                    <div class="card__body">
                        <div class="selinggo-skeleton" style="width: 100%; height: 260px;"></div>
                    </div>
                </div>
            `;
            chartsSkeletonContainer.appendChild(col);
        }
    }

    function hideChartsLoading() {
        chartsSkeletonContainer.style.display = 'none';
        chartsWrapper.style.display = 'grid';
    }

    let revenueChart = null;
    let paymentStatusChart = null;
    let customerGrowthChart = null;
    let customerTotalChart = null;

    async function generateClientChartsData(p_months = 6) {
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        const now = new Date();
        const months = [];

        for (let i = p_months - 1; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const mNum = d.getMonth();
            const yNum = d.getFullYear();
            months.push({
                label: `${monthNames[mNum]} ${yNum}`,
                start: new Date(yNum, mNum, 1),
                end: new Date(yNum, mNum + 1, 1)
            });
        }

        const labels = months.map(m => m.label);

        try {
            const [profilesRes, invoicesRes, expensesRes] = await Promise.all([
                supabase.from('profiles').select('id, status, installation_date, churn_date, created_at, role'),
                supabase.from('invoices').select('id, amount, amount_paid, status, paid_at, last_payment_date, created_at'),
                supabase.from('expenses').select('id, amount, expense_date')
            ]);

            const allProfiles = (profilesRes.data || []).filter(p => {
                const r = (p.role || '').toLowerCase();
                return r === 'user' || r === 'pelanggan' || r === 'customer' || r === '';
            });
            const allInvoices = invoicesRes.data || [];
            const allExpenses = expensesRes.data || [];

            const revenueData = [], expensesData = [], profitData = [], growthNew = [], growthChurn = [], totalActive = [];

            months.forEach(m => {
                let rev = 0;
                allInvoices.forEach(inv => {
                    const payDate = inv.last_payment_date || inv.paid_at || (inv.status === 'paid' ? inv.created_at : null);
                    if (payDate) {
                        const d = new Date(payDate);
                        if (d >= m.start && d < m.end) rev += parseFloat(inv.amount_paid || inv.amount || 0);
                    }
                });
                revenueData.push(rev);

                let exp = 0;
                allExpenses.forEach(e => {
                    if (e.expense_date) {
                        const d = new Date(e.expense_date);
                        if (d >= m.start && d < m.end) exp += parseFloat(e.amount || 0);
                    }
                });
                expensesData.push(exp);
                profitData.push(rev - exp);

                let newCount = 0, churnCount = 0;
                allProfiles.forEach(p => {
                    const instDate = p.installation_date ? new Date(p.installation_date) : new Date(p.created_at);
                    if (instDate >= m.start && instDate < m.end) newCount++;
                    if (p.status === 'NONAKTIF') {
                        const cDate = p.churn_date ? new Date(p.churn_date) : new Date(p.created_at);
                        if (cDate >= m.start && cDate < m.end) churnCount++;
                    }
                });
                growthNew.push(newCount);
                growthChurn.push(churnCount);

                let activeCount = 0;
                allProfiles.forEach(p => {
                    if (p.status === 'AKTIF') {
                        const effectiveDate = p.installation_date ? new Date(p.installation_date) : new Date(p.created_at);
                        if (effectiveDate < m.end) activeCount++;
                    }
                });
                totalActive.push(activeCount);
            });

            let paidCount = 0, partialCount = 0, unpaidCount = 0;
            allInvoices.forEach(inv => {
                if (inv.status === 'paid') paidCount++;
                else if (inv.status === 'partially_paid') partialCount++;
                else unpaidCount++;
            });

            return {
                revenue_chart: {
                    labels,
                    datasets: [
                        { label: 'Pendapatan', data: revenueData, borderColor: '#10B981', backgroundColor: 'rgba(16, 185, 129, 0.1)', tension: 0.4, fill: true },
                        { label: 'Pengeluaran', data: expensesData, borderColor: '#EF4444', backgroundColor: 'rgba(239, 68, 68, 0.1)', tension: 0.4, fill: true },
                        { label: 'Profit', data: profitData, borderColor: '#6366F1', backgroundColor: 'rgba(99, 102, 241, 0.1)', tension: 0.4, fill: true }
                    ]
                },
                payment_status_chart: {
                    labels: ['Lunas', 'Cicilan', 'Belum Bayar'],
                    datasets: [{
                        data: [paidCount, partialCount, unpaidCount],
                        backgroundColor: ['#10B981', '#F59E0B', '#EF4444'],
                        borderColor: ['#059669', '#D97706', '#DC2626'],
                        borderWidth: 2
                    }]
                },
                customer_growth_chart: {
                    labels,
                    datasets: [
                        { label: 'Pelanggan Baru', data: growthNew, backgroundColor: '#10B981', borderColor: '#059669', borderWidth: 2, borderRadius: 4 },
                        { label: 'Pelanggan Berhenti', data: growthChurn, backgroundColor: '#EF4444', borderColor: '#DC2626', borderWidth: 2, borderRadius: 4 }
                    ]
                },
                customer_total_chart: {
                    labels,
                    datasets: [
                        { label: 'Total Pelanggan Aktif', data: totalActive, borderColor: '#6366F1', backgroundColor: 'rgba(99, 102, 241, 0.1)', tension: 0.4, fill: true }
                    ]
                }
            };
        } catch (err) {
            console.error('Error in generateClientChartsData:', err);
            return null;
        }
    }

    function getChartThemeTokens() {
        const isDark = document.documentElement.dataset.theme === 'dark';
        return {
            textColor: isDark ? '#b5b5c0' : '#64748b',
            gridColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.06)',
            tooltipBg: isDark ? '#27272a' : '#18181b'
        };
    }

    function renderCharts(chartsData) {
        try {
            const theme = getChartThemeTokens();

            if (revenueChart) revenueChart.destroy();
            if (paymentStatusChart) paymentStatusChart.destroy();
            if (customerGrowthChart) customerGrowthChart.destroy();
            if (customerTotalChart) customerTotalChart.destroy();

            const revenueCtx = document.getElementById('revenueChart');
            if (revenueCtx && chartsData.revenue_chart) {
                revenueChart = new Chart(revenueCtx, {
                    type: 'line',
                    data: chartsData.revenue_chart,
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'top',
                                labels: { color: theme.textColor, usePointStyle: true, padding: 16, font: { family: 'Inter, sans-serif', size: 12 } }
                            },
                            tooltip: {
                                backgroundColor: theme.tooltipBg,
                                mode: 'index',
                                intersect: false,
                                callbacks: {
                                    label: (ctx) => `${ctx.dataset.label}: Rp ${new Intl.NumberFormat('id-ID').format(ctx.parsed.y)}`
                                }
                            }
                        },
                        scales: {
                            x: { ticks: { color: theme.textColor }, grid: { color: theme.gridColor } },
                            y: {
                                beginAtZero: true,
                                ticks: {
                                    precision: 0,
                                    color: theme.textColor,
                                    callback: (val) => 'Rp ' + new Intl.NumberFormat('id-ID', { notation: 'compact', compactDisplay: 'short' }).format(val)
                                },
                                grid: { color: theme.gridColor }
                            }
                        },
                        interaction: { mode: 'nearest', axis: 'x', intersect: false }
                    }
                });
            }

            const paymentStatusCtx = document.getElementById('paymentStatusChart');
            if (paymentStatusCtx && chartsData.payment_status_chart) {
                paymentStatusChart = new Chart(paymentStatusCtx, {
                    type: 'doughnut',
                    data: chartsData.payment_status_chart,
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: { color: theme.textColor, padding: 16, usePointStyle: true, font: { family: 'Inter, sans-serif', size: 12 } }
                            },
                            tooltip: {
                                backgroundColor: theme.tooltipBg,
                                callbacks: {
                                    label: (ctx) => {
                                        const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                                        const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : '0';
                                        return `${ctx.label}: ${ctx.parsed} (${pct}%)`;
                                    }
                                }
                            }
                        },
                        cutout: '62%'
                    }
                });
            }

            const customerGrowthCtx = document.getElementById('customerGrowthChart');
            if (customerGrowthCtx && chartsData.customer_growth_chart) {
                customerGrowthChart = new Chart(customerGrowthCtx, {
                    type: 'bar',
                    data: chartsData.customer_growth_chart,
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'top',
                                labels: { color: theme.textColor, usePointStyle: true, padding: 16, font: { family: 'Inter, sans-serif', size: 12 } }
                            },
                            tooltip: {
                                backgroundColor: theme.tooltipBg,
                                callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y} pelanggan` }
                            }
                        },
                        scales: {
                            x: { ticks: { color: theme.textColor }, grid: { display: false } },
                            y: { beginAtZero: true, ticks: { color: theme.textColor, stepSize: 1 }, grid: { color: theme.gridColor } }
                        }
                    }
                });
            }

            const customerTotalCtx = document.getElementById('customerTotalChart');
            if (customerTotalCtx && chartsData.customer_total_chart) {
                customerTotalChart = new Chart(customerTotalCtx, {
                    type: 'line',
                    data: chartsData.customer_total_chart,
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { display: false },
                            tooltip: {
                                backgroundColor: theme.tooltipBg,
                                callbacks: { label: (ctx) => `Total Aktif: ${ctx.parsed.y} pelanggan` }
                            }
                        },
                        scales: {
                            x: { ticks: { color: theme.textColor }, grid: { color: theme.gridColor } },
                            y: { beginAtZero: true, ticks: { color: theme.textColor, stepSize: 5 }, grid: { color: theme.gridColor } }
                        },
                        interaction: { mode: 'nearest', axis: 'x', intersect: false }
                    }
                });
            }
        } catch (error) {
            console.error('Error rendering charts:', error);
        }
    }
});
