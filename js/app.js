// Hamburger Menu Toggle
const hamburger = document.getElementById('hamburger');
const navLinks = document.getElementById('nav-links');

if (hamburger) {
    hamburger.addEventListener('click', () => {
        navLinks.classList.toggle('active');
    });
}

// Render Katalog
document.addEventListener('DOMContentLoaded', async () => {
    const grid = document.getElementById('catalog-grid');
    if (!grid) return;

    try {
        const { data: kendaraan, error } = await supabase.from('kendaraan').select('*');
        if (error) throw error;

        grid.innerHTML = '';

        if (kendaraan.length === 0) {
            grid.innerHTML = '<p style="text-align:center; color:#6B7280;">Belum ada kendaraan tersedia.</p>';
            return;
        }

        kendaraan.forEach(car => {
            const isAvailable = car.status === 'Tersedia';
            const card = document.createElement('div');
            card.className = 'car-card';

            const imgSrc = car.image_url || 'https://images.unsplash.com/photo-1549924231-f129b911e442?ixlib=rb-1.2.1&auto=formatformat=crop&w=400&q=80';

            card.innerHTML = `
        <div class="car-image-wrapper">
          <img src="${imgSrc}" alt="${car.nama_kendaraan}" class="car-image">
          <span class="badge-status ${isAvailable ? 'badge-available' : 'badge-unavailable'}">
            <i class='bx ${isAvailable ? 'bx-check-circle' : 'bx-x-circle'}'></i> ${car.status}
          </span>
        </div>
        <div class="car-info">
          <div class="car-header">
            <div>
              <h3 class="car-name">${car.nama_kendaraan}</h3>
              <p class="car-type">${car.jenis}</p>
            </div>
          </div>
          <div class="car-specs">
            <span><i class='bx bx-gas-pump'></i> Bensin</span>
            <span><i class='bx bx-cog'></i> ${car.transisi || 'Manual'}</span>
            <span><i class='bx bx-user'></i> ${car.kursi || 5} Kursi</span>
          </div>
          <div class="car-footer">
            <p class="car-price">Rp ${Number(car.harga_sewa).toLocaleString('id-ID')} <span>/hari</span></p>
            <button class="btn ${isAvailable ? 'btn-accent' : 'btn-disabled'}" 
                    ${!isAvailable ? 'disabled' : ''}
                    onclick="handleBooking('${car.id}', '${car.nama_kendaraan}', ${car.harga_sewa})">
              <i class='bx bx-cart'></i> Booking
            </button>
          </div>
        </div>
      `;
            grid.appendChild(card);
        });
    } catch (err) {
        console.error('Error fetching cars:', err);
        grid.innerHTML = '<p style="color:red; text-align:center;">Gagal memuat data kendaraan.</p>';
    }
});

// Fungsi Perhitungan & Pembuatan Transaksi Berdasarkan Waktu Pickup
async function handleBooking(carId, carName, carPrice) {
    try {
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            alert('Anda harus login terlebih dahulu untuk melakukan booking!');
            window.location.href = 'login.html';
            return;
        }

        // 1. Ambil Input Detil Pengambilan & Pengembalian via Prompt (Bisa diganti Modal Form di HTML nanti)
        const lamaSewaStr = prompt(`Berapa hari Anda ingin menyewa ${carName}?`, "1");
        if (!lamaSewaStr || isNaN(lamaSewaStr) || lamaSewaStr <= 0) return;
        const lamaSewa = parseInt(lamaSewaStr);

        const lokasiPickup = prompt("Masukkan Lokasi Pengambilan (Pickup):", "Kantor Pusat Rental");
        if (!lokasiPickup) return;

        const lokasiDropoff = prompt("Masukkan Lokasi Pengembalian (Drop-off):", "Kantor Pusat Rental");
        if (!lokasiDropoff) return;

        const waktuPickupInput = prompt("Masukkan Tanggal & Waktu Ambil (Format: YYYY-MM-DD HH:MM)", "2026-07-07 12:00");
        if (!waktuPickupInput) return;

        // 2. LOGIKA UTAMA: Hitung Batas Pengembalian Ketat Berdasarkan Waktu Ambil (48 Jam = +2 Hari pas)
        const datePickup = new Date(waktuPickupInput);
        if (isNaN(datePickup.getTime())) {
            alert("Format tanggal/waktu pickup salah!");
            return;
        }

        // Tambah waktu berdasarkan jumlah milidetik dalam 24 jam dikali lama sewa
        const dateKembali = new Date(datePickup.getTime() + (lamaSewa * 24 * 60 * 60 * 1000));
        
        // Format ISO String agar aman masuk database
        const waktuPickupISO = datePickup.toISOString();
        const waktuKembaliISO = dateKembali.toISOString();

        // 3. Tambahan Bukti Legalitas Berkendara (KTP & SIM)
        const nomorKtp = prompt("Masukkan Nomor KTP Anda untuk Verifikasi:");
        if (!nomorKtp) return;
        
        const nomorSim = prompt("Masukkan Nomor SIM A Anda (Wajib Legalitas Mengemudi):");
        if (!nomorSim) return;

        const totalBayar = carPrice * lamaSewa;

        // Konfirmasi Akhir ke User menampilkan detail waktu sejelas-jelasnya
        const konfirmasi = confirm(
            `=== RINGKASAN PEMESANAN ===\n` +
            `Mobil: ${carName}\n` +
            `Durasi: ${lamaSewa} Hari\n\n` +
            `🛫 PICKUP:\n` +
            `- Tempat: ${lokasiPickup}\n` +
            `- Waktu: ${datePickup.toLocaleString('id-ID')}\n\n` +
            `🛬 DROP-OFF:\n` +
            `- Tempat: ${lokasiDropoff}\n` +
            `- Batas Waktu: ${dateKembali.toLocaleString('id-ID')} (Tepat ${lamaSewa * 24} Jam)\n\n` +
            `Total Biaya: Rp ${totalBayar.toLocaleString('id-ID')}\n\n` +
            `Apakah data sudah benar? Lanjutkan Pembookingan?`
        );

        if (!konfirmasi) return;

        // 4. Menyimpan data ke tabel 'transaksi'
        const { error } = await supabase.from('transaksi').insert([
            {
                id_penyewa: session.user.id,
                id_kendaraan: carId,
                tanggal_sewa: new Date().toISOString(), // Waktu mutlak saat transaksi dibuat
                lama_sewa: lamaSewa,
                waktu_pickup: waktuPickupISO,
                waktu_kembali: waktuKembaliISO,
                lokasi_pickup: lokasiPickup,
                lokasi_dropoff: lokasiDropoff,
                nomor_ktp: nomorKtp,
                nomor_sim: nomorSim,
                status_verifikasi_dokumen: 'Menunggu Review', // Agen harus memverifikasi ini secara manual, tidak otomatis!
                status_sewa: 'Menunggu Pembayaran',
                status_pembayaran: 'Belum Bayar'
            }
        ]);

        if (error) {
            alert('Gagal membuat transaksi: ' + error.message);
        } else {
            alert('Booking berhasil dibuat! Silakan buka dashboard untuk mengunggah bukti pembayaran.');
            window.location.href = 'dashboard.html';
        }

    } catch (err) {
        console.error('Error handling booking:', err);
    }
}

/**
 * UTILITY FUNCTION: Ekspor Riwayat Transaksi Ke Format CSV (Excel)
 */
async function eksporRiwayatTransaksi(userId) {
    try {
        const { data: transaksi, error } = await supabase
            .from('transaksi')
            .select(`
                id, tanggal_sewa, lama_sewa, total_bayar, status_sewa,
                kendaraan(nama_kendaraan, nomor_plat)
            `)
            .eq('id_penyewa', userId);

        if (error) throw error;
        if (!transaksi || transaksi.length === 0) {
            alert("Tidak ada riwayat transaksi untuk diekspor.");
            return;
        }

        // Header Tabel CSV
        let csvContent = "data:text/csv;charset=utf-8,ID Transaksi,Tanggal Transaksi,Mobil,Lama Sewa (Hari),Total Bayar,Status\n";

        // Isi Baris
        transaksi.forEach(t => {
            const namaMobil = t.kendaraan ? t.kendaraan.nama_kendaraan : 'N/A';
            csvContent += `"${t.id}","${t.tanggal_sewa}","${namaMobil}",${t.lama_sewa},${t.total_bayar},"${t.status_sewa}"\n`;
        });

        // Trigger Download File dari Browser
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `Riwayat_Rental_${userId.substring(0,6)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

    } catch (err) {
        console.error("Gagal mengekspor data:", err);
        alert("Gagal melakukan ekspor data.");
    }
}
window.eksporRiwayatTransaksi = eksporRiwayatTransaksi;