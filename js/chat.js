async function kirimPesan(idPengirim, idPenerima, teksPesan, idTransaksi = null, idKendaraan = null) {
    if (!teksPesan.trim()) return;

    const dataPayload = {
        id_pengirim: idPengirim,
        id_penerima: idPenerima,
        pesan: teksPesan,
        id_transaksi: idTransaksi,
        id_kendaraan: idKendaraan
    };

    const { error } = await supabase.from('chat').insert([dataPayload]);
    if (error) {
        console.error('Gagal mengirim pesan:', error.message);
    }
}

async function muatRiwayatChat(idUser1, idUser2, idTransaksi = null, idKendaraan = null) {
    let query = supabase.from('chat').select('*');

    if (idTransaksi) {
        query = query.eq('id_transaksi', idTransaksi);
    } else if (idKendaraan) {
        query = query.eq('id_kendaraan', idKendaraan)
            .or(`and(id_pengirim.eq.${idUser1},id_penerima.eq.${idUser2}),and(id_pengirim.eq.${idUser2},id_penerima.eq.${idUser1})`);
    } else {
        query = query.is('id_transaksi', null)
            .or(`and(id_pengirim.eq.${idUser1},id_penerima.eq.${idUser2}),and(id_pengirim.eq.${idUser2},id_penerima.eq.${idUser1})`);
    }

    const { data: semuaPesan, error } = await query.order('created_at', { ascending: true });
    if (error) {
        console.error('Gagal memuat chat:', error.message);
        return;
    }

    tampilkanKeLayar(semuaPesan, idUser1);
}

function buatElemenBalonChat(pesan, idUserAktif) {
    const balonChat = document.createElement('div');
    const apakahSaya = pesan.id_pengirim === idUserAktif;

    balonChat.style.display = 'flex';
    balonChat.style.justifyContent = apakahSaya ? 'flex-end' : 'flex-start';
    balonChat.style.marginBottom = '0.45rem';

    const waktu = pesan.created_at
        ? new Date(pesan.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
        : '';

    balonChat.innerHTML = `
        <div style="background: ${apakahSaya ? '#6366F1' : '#1F2937'};
                    color: #F8FAFC;
                    border: ${apakahSaya ? 'none' : '1px solid #374151'};
                    padding: 0.65rem 1rem;
                    border-radius: ${apakahSaya ? '14px 14px 4px 14px' : '14px 14px 14px 4px'};
                    max-width: 75%;
                    font-size: 0.9rem;
                    line-height: 1.45;
                    word-break: break-word;">
            <div>${pesan.pesan}</div>
            ${waktu ? `<span style="display:block; font-size:0.65rem; opacity:0.75; margin-top:4px; text-align:right;">${waktu}</span>` : ''}
        </div>
    `;
    return balonChat;
}

function tampilkanKeLayar(daftarPesan, idUserAktif) {
    const chatContainer = document.getElementById('konten-chat');
    if (!chatContainer) return;

    chatContainer.innerHTML = '';

    if (!daftarPesan || daftarPesan.length === 0) {
        chatContainer.innerHTML = `<p style="text-align: center; color: #94A3B8; margin-top: 4rem; font-size: 0.88rem;">Belum ada percakapan. Mulai obrolan sekarang!</p>`;
        return;
    }

    daftarPesan.forEach(pesan => {
        chatContainer.appendChild(buatElemenBalonChat(pesan, idUserAktif));
    });
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

let chatSubscription = null;
function dengarkanChatRealtime(idUserAktif, idLawanBicara, idTransaksi = null, idKendaraan = null) {
    if (chatSubscription) {
        supabase.removeChannel(chatSubscription);
    }

    chatSubscription = supabase
        .channel(`chat-room-${idTransaksi || idKendaraan || idLawanBicara}`)
        .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'chat' },
            (payload) => {
                const pesanBaru = payload.new;
                let tampilkanPesan = false;

                if (idTransaksi && String(pesanBaru.id_transaksi) === String(idTransaksi)) {
                    tampilkanPesan = true;
                } else if (idKendaraan && String(pesanBaru.id_kendaraan) === String(idKendaraan)) {
                    const validP2P = (pesanBaru.id_pengirim === idLawanBicara && pesanBaru.id_penerima === idUserAktif) ||
                                     (pesanBaru.id_pengirim === idUserAktif && pesanBaru.id_penerima === idLawanBicara);
                    if (validP2P) tampilkanPesan = true;
                } else if (!idTransaksi && !idKendaraan && !pesanBaru.id_transaksi) {
                    const validP2P = (pesanBaru.id_pengirim === idLawanBicara && pesanBaru.id_penerima === idUserAktif) ||
                                     (pesanBaru.id_pengirim === idUserAktif && pesanBaru.id_penerima === idLawanBicara);
                    if (validP2P) tampilkanPesan = true;
                }

                if (tampilkanPesan) {
                    tambahkanSatuPesanKeLayar(pesanBaru, idUserAktif);
                }
            }
        )
        .subscribe();
}

function tambahkanSatuPesanKeLayar(pesan, idUserAktif) {
    const chatContainer = document.getElementById('konten-chat');
    if (!chatContainer) return;

    if (chatContainer.innerText.includes('Belum ada percakapan')) {
        chatContainer.innerHTML = '';
    }

    chatContainer.appendChild(buatElemenBalonChat(pesan, idUserAktif));
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

async function inisialisasiFiturChat(idUserLogin, idLawanBicaraAwal, idTransaksi = null, idKendaraan = null) {
    const btnKirim = document.getElementById('btn-kirim');
    const inputPesan = document.getElementById('input-pesan');
    let idLawanBicara = idLawanBicaraAwal;

    if (!btnKirim || !inputPesan) return;

    if (idTransaksi) {
        try {
            const { data: trx, error: trxErr } = await supabase
                .from('transaksi')
                .select('id_staff')
                .eq('id', idTransaksi)
                .single();

            if (!trxErr && trx) {
                if (trx.id_staff) {
                    idLawanBicara = trx.id_staff;
                } else {
                    const { data: agenList } = await supabase
                        .from('profil_staff')
                        .select('id')
                        .eq('role', 'agen')
                        .limit(1);

                    if (agenList && agenList.length > 0) {
                        idLawanBicara = agenList[0].id;
                        await supabase
                            .from('transaksi')
                            .update({ id_staff: idLawanBicara })
                            .eq('id', idTransaksi);
                    }
                }
            }
        } catch (err) {
            console.error("Gagal menjalankan auto-assign agen:", err);
        }
    }

    muatRiwayatChat(idUserLogin, idLawanBicara, idTransaksi, idKendaraan);
    dengarkanChatRealtime(idUserLogin, idLawanBicara, idTransaksi, idKendaraan);

    const btnBaru = btnKirim.cloneNode(true);
    btnKirim.parentNode.replaceChild(btnBaru, btnKirim);

    const inputBaru = inputPesan.cloneNode(true);
    inputPesan.parentNode.replaceChild(inputBaru, inputPesan);

    const eksekusiKirim = async () => {
        const isiPesan = inputBaru.value;
        if (!isiPesan.trim()) return;
        inputBaru.value = '';
        await kirimPesan(idUserLogin, idLawanBicara, isiPesan, idTransaksi, idKendaraan);
    };

    btnBaru.addEventListener('click', eksekusiKirim);
    inputBaru.addEventListener('keypress', async (e) => {
        if (e.key === 'Enter') {
            await eksekusiKirim();
        }
    });
}
