import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Menangani preflight request CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { orderId, amount } = await req.json()

    if (!orderId || !amount) {
      throw new Error("Parameter orderId dan amount wajib diisi.");
    }

    // Mengambil Midtrans Server Key dari Supabase Secrets (aman untuk GitHub)
    const SERVER_KEY = Deno.env.get("MIDTRANS_SERVER_KEY");

    if (!SERVER_KEY) {
      throw new Error("Konfigurasi MIDTRANS_SERVER_KEY belum dipasang di Supabase.");
    }

    // Proses enkripsi Basic Auth yang benar untuk Deno
    const encodedKey = btoa(`${SERVER_KEY}:`);

    // Request ke API Midtrans Snap
    const midtransResponse = await fetch("https://app.sandbox.midtrans.com/snap/v1/transactions", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Authorization": `Basic ${encodedKey}`
      },
      body: JSON.stringify({
        transaction_details: {
          // Mengambil 8 karakter pertama UUID ditambah timestamp pendek agar unik dan di bawah 50 karakter
          order_id: `TRX-${orderId.substring(0, 8)}-${Math.floor(Date.now() / 1000)}`, 
          gross_amount: Number(amount)
        }
      })
    })

    const midtransData = await midtransResponse.json()

    if (!midtransResponse.ok) {
      // Menangkap alasan kenapa Midtrans menolak (misal: format salah / key salah)
      throw new Error(midtransData.error_messages ? midtransData.error_messages.join(", ") : "Ditolak oleh Midtrans");
    }

    // Mengembalikan token ke frontend jika sukses
    return new Response(
      JSON.stringify({ token: midtransData.token }),
      { 
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200 
      }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400 
      }
    )
  }
})