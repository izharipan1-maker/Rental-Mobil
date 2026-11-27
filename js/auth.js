document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const showRegister = document.getElementById('show-register');
    const showLogin = document.getElementById('show-login');
    const formTitle = document.getElementById('form-title');
    const formSubtitle = document.getElementById('form-subtitle');
    const messageDiv = document.getElementById('message');

    // Menangani Transisi ke Form Registrasi
    if (showRegister) {
        showRegister.addEventListener('click', (e) => {
            e.preventDefault();
            loginForm.style.style.display = 'none';
            registerForm.style.display = 'block';
            formTitle.innerHTML = `<i class="fa-solid fa-user-plus" style="color: var(--accent);"></i> Buat Akun Baru`;
            if (formSubtitle) formSubtitle.innerText = 'Lengkapi formulir registrasi untuk mulai menyewa armada.';
            messageDiv.style.display = 'none';
            messageDiv.innerText = '';
        });
    }

    // Menangani Transisi ke Form Login
    if (showLogin) {
        showLogin.addEventListener('click', (e) => {
            e.preventDefault();
            registerForm.style.display = 'none';
            loginForm.style.display = 'block';
            formTitle.innerHTML = `<i class="fa-solid fa-shield-halved" style="color: var(--primary);"></i> Selamat Datang`;
            if (formSubtitle) formSubtitle.innerText = 'Silakan masuk menggunakan kredensial akun Anda.';
            messageDiv.style.display = 'none';
            messageDiv.innerText = '';
        });
    }

    // Logika Alur Masuk / Login (Multi-Role System)
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;

            messageDiv.innerText = 'Sedang memproses masuk...';
            messageDiv.className = 'message';
            messageDiv.style.display = 'block';

            const { data, error } = await supabase.auth.signInWithPassword({
                email: email,
                password: password,
            });

            if (error) {
                messageDiv.innerText = "Gagal Masuk: " + error.message;
                messageDiv.className = 'message message-error';
                return;
            }

            const userId = data.user.id;
            const { data: profile, error: dbError } = await supabase
                .from('penyewa')
                .select('role')
                .eq('id', userId)
                .single();

            if (dbError || !profile) {
                console.error('Error fetching role:', dbError);
                messageDiv.innerText = 'Autentikasi berhasil, namun gagal memuat profil peran Anda.';
                messageDiv.className = 'message message-error';
                return;
            }

            // Simpan role ke localStorage untuk verifikasi cepat di sisi client
            localStorage.setItem('user_role', profile.role);

            // Pengalihan Routing Dashboard otomatis
            if (profile.role === 'agen') {
                window.location.href = 'dashboard-agen.html';
            } else if (profile.role === 'mekanik') {
                window.location.href = 'dashboard-mekanik.html';
            } else {
                window.location.href = 'dashboard.html';
            }
        });
    }

    // Logika Alur Pendaftaran / Registrasi Akun Baru
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const nama = document.getElementById('reg-nama').value;
            const role = document.getElementById('reg-role').value;
            const nik = document.getElementById('reg-nik').value;
            const nohp = document.getElementById('reg-nohp').value;
            const alamat = document.getElementById('reg-alamat').value;
            const email = document.getElementById('reg-email').value;
            const password = document.getElementById('reg-password').value;

            messageDiv.innerText = 'Mendaftarkan akun baru ke sistem...';
            messageDiv.className = 'message';
            messageDiv.style.display = 'block';

            const { data, error } = await supabase.auth.signUp({
                email: email,
                password: password,
            });

            if (error) {
                messageDiv.innerText = "Gagal Registrasi: " + error.message;
                messageDiv.className = 'message message-error';
                return;
            }

            const userId = data.user.id;
            const { error: dbError } = await supabase.from('penyewa').insert([
                {
                    id: userId,
                    nama: nama,
                    nik: nik,
                    no_hp: nohp,
                    alamat: alamat,
                    role: role
                }
            ]);

            if (dbError) {
                messageDiv.innerText = 'Akun auth berhasil dibuat, namun gagal menyimpan data baris profil: ' + dbError.message;
                messageDiv.className = 'message message-error';
            } else {
                messageDiv.innerText = 'Pendaftaran sukses! Mengalihkan Anda kembali ke form login...';
                messageDiv.className = 'message message-success';

                setTimeout(() => {
                    if (showLogin) showLogin.click();
                }, 2000);
            }
        });
    }
});

/**
 * UTILITY FUNCTION: Role Guard (Kunci Pintu Halaman)
 * Fungsi ini dipanggil di paling atas file HTML dashboard masing-masing.
 */
async function periksaAksesHalaman(roleYangBolehMasuk) {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    // Ambil data langsung dari DB demi keamanan (mencegah manipulasi localStorage)
    const { data: profile } = await supabase
        .from('penyewa')
        .select('role')
        .eq('id', session.user.id)
        .single();

    if (!profile || profile.role !== roleYangBolehMasuk) {
        alert('Akses Ditolak! Peran Anda tidak diizinkan mengakses halaman ini.');
        
        // Tendang ke kamar yang benar
        if (profile?.role === 'agen') window.location.href = 'dashboard-agen.html';
        else if (profile?.role === 'mekanik') window.location.href = 'dashboard-mekanik.html';
        else window.location.href = 'dashboard.html';
    }
}
// Ekspos fungsi ke global window agar bisa dibaca di file HTML
window.periksaAksesHalaman = periksaAksesHalaman;